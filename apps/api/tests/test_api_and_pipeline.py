from __future__ import annotations

import asyncio
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.services.ffmpeg.renderer import FFmpegRenderer, RenderConfig, escape_ffmpeg_subtitle_path
from app.services.muse.provider import MockMuseAIProvider
from app.services.qa.validator import QAValidator
from app.services.tts.provider import MockTTSProvider
from app.services.uploaders.platforms import (
    FacebookUploader,
    InstagramUploader,
    TikTokUploader,
    YouTubeUploader,
)
from app.services.whisper.provider import MockSubtitleProvider, validate_srt_file
from app.workers.pipeline import run_production_pipeline


def test_health_and_seeded_office(client: TestClient) -> None:
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    depts = client.get("/api/v1/departments")
    assert depts.status_code == 200
    assert len(depts.json()) == 10

    agents = client.get("/api/v1/agents")
    assert agents.status_code == 200
    agent_names = {a["name"] for a in agents.json()}
    for required in [
        "AI Director",
        "Script Agent",
        "Muse AI",
        "Video Team",
        "Voice Agent",
        "Subtitle Agent",
        "QA Team",
        "Bot Status",
        "TikTok Bot",
        "YouTube Bot",
        "Instagram Bot",
        "Facebook Bot",
    ]:
        assert required in agent_names


def test_auth_protects_sensitive_endpoints(client: TestClient) -> None:
    unauth = client.post(
        "/api/v1/production/jobs",
        json={"title": "Blocked Job", "target_platforms": ["youtube"]},
    )
    assert unauth.status_code == 401


def test_invalid_job_handling(client: TestClient, auth_headers: dict[str, str]) -> None:
    resp = client.get("/api/v1/production/jobs/job-does-not-exist")
    assert resp.status_code == 404

    qa_resp = client.post(
        "/api/v1/production/jobs/job-does-not-exist/qa/request",
        json={"source": "virtual-office", "department": "qa"},
        headers=auth_headers,
    )
    assert qa_resp.status_code == 404


def test_webhook_secret_validation(client: TestClient) -> None:
    bad = client.post(
        "/api/v1/webhooks/n8n",
        json={"event": "stage_ping"},
        headers={"X-Webhook-Secret": "wrong-secret"},
    )
    assert bad.status_code == 401

    good = client.post(
        "/api/v1/webhooks/n8n",
        json={"event": "stage_ping", "agent_id": "qa-team", "agent_status": "active"},
        headers={"X-Webhook-Secret": "test-webhook-secret-123"},
    )
    assert good.status_code == 200
    assert good.json()["accepted"] is True


def test_ffmpeg_command_generation_and_windows_escaping(tmp_path: Path) -> None:
    video = tmp_path / "muse video.mp4"
    voice = tmp_path / "voice track.wav"
    srt = tmp_path / "sub's track.srt"
    out = tmp_path / "final output.mp4"
    bgm = tmp_path / "bgm.wav"
    for p in (video, voice, srt, bgm):
        p.write_bytes(b"test")

    escaped = escape_ffmpeg_subtitle_path(srt)
    assert "\\" not in escaped.replace("\\:", "").replace("\\'", "").replace("\\[", "").replace("\\]", "")

    renderer = FFmpegRenderer()
    cmd = renderer.build_command(
        RenderConfig(
            video_path=video,
            voice_path=voice,
            subtitle_path=srt,
            output_path=out,
            bgm_path=bgm,
            aspect_ratio="9:16",
        )
    )
    assert isinstance(cmd, list)
    assert "-filter_complex" in cmd
    fc = cmd[cmd.index("-filter_complex") + 1]
    assert "sidechaincompress" in fc
    assert "amix" in fc
    assert "subtitles=" in fc
    assert "1080:1920" in fc


@pytest.mark.asyncio
async def test_real_media_pipeline_and_qa_validation(tmp_path: Path) -> None:
    muse = MockMuseAIProvider()
    video_path = tmp_path / "muse.mp4"
    muse_res = await muse.generate_video(
        prompt="Isometric studio night view",
        duration=4,
        aspect_ratio="16:9",
        output_path=str(video_path),
    )
    assert muse_res["tokens_consumed"] == 0
    assert video_path.exists()

    tts = MockTTSProvider()
    voice_path = tmp_path / "voice.wav"
    await tts.generate_speech("Virtual AI Production Office automated QA test.", str(voice_path))
    assert voice_path.exists() and voice_path.stat().st_size > 1000

    sub_provider = MockSubtitleProvider()
    srt_path = tmp_path / "subs.srt"
    await sub_provider.generate_srt(
        str(voice_path),
        str(srt_path),
        script_hint="Virtual AI Production Office automated QA test.",
    )
    srt_check = validate_srt_file(srt_path)
    assert srt_check["valid"] is True

    final_path = tmp_path / "final.mp4"
    renderer = FFmpegRenderer()
    render_res = await renderer.render(
        RenderConfig(
            video_path=video_path,
            voice_path=voice_path,
            subtitle_path=srt_path,
            output_path=final_path,
            aspect_ratio="16:9",
        )
    )
    assert final_path.exists()
    assert render_res["file_size"] > 5000

    qa = QAValidator()
    report = await qa.validate_job_media(
        job_id="job-media-test",
        video_path=final_path,
        subtitle_path=srt_path,
        aspect_ratio="16:9",
        target_platforms=["youtube"],
    )
    assert report["passed"] is True, report
    assert report["checks"]["video_playable"] is True
    assert report["checks"]["audio_not_silent"] is True
    assert report["checks"]["subtitles_valid"] is True
    assert report["checks"]["resolution_valid"] is True


def test_full_job_lifecycle_qa_approval_gate_and_uploaders(
    client: TestClient,
    auth_headers: dict[str, str],
) -> None:
    # 1. Create job
    create = client.post(
        "/api/v1/production/jobs",
        json={
            "title": "Night Studio Launch",
            "description": "Showcase the isometric 3D production pipeline.",
            "target_platforms": ["youtube", "tiktok"],
            "aspect_ratio": "9:16",
            "duration_seconds": 4,
            "auto_start": False,
        },
        headers=auth_headers,
    )
    assert create.status_code == 201, create.text
    job_id = create.json()["id"]

    # 2. Unapproved job MUST be blocked from entering distribution
    blocked_dist = client.post(
        "/api/v1/distribution/jobs",
        json={"production_job_id": job_id, "platform": "youtube"},
        headers=auth_headers,
    )
    assert blocked_dist.status_code == 403

    # 3. Run real local production pipeline (mock Muse -> mock TTS -> aligned SRT -> real FFmpeg -> real FFprobe QA)
    asyncio.run(run_production_pipeline(job_id))

    job_after = client.get(f"/api/v1/production/jobs/{job_id}").json()
    assert job_after["status"] == "qa_pending", job_after
    assert job_after["qa_report"]["passed"] is True

    # 4. Click QA Computer -> POST /qa/request (duplicate prevention verified)
    qa_req_1 = client.post(
        f"/api/v1/production/jobs/{job_id}/qa/request",
        json={"source": "virtual-office", "department": "qa"},
        headers=auth_headers,
    )
    assert qa_req_1.status_code == 200
    assert qa_req_1.json()["qa_report"]["passed"] is True

    qa_req_2 = client.post(
        f"/api/v1/production/jobs/{job_id}/qa/request",
        json={"source": "virtual-office", "department": "qa"},
        headers=auth_headers,
    )
    assert qa_req_2.status_code == 200
    assert qa_req_2.json()["duplicate_prevented"] is True

    # 5. Human Approval
    approve = client.post(
        f"/api/v1/production/jobs/{job_id}/qa/approve",
        json={"notes": "Looks great! Approved for distribution."},
        headers=auth_headers,
    )
    assert approve.status_code == 200, approve.text
    assert approve.json()["job"]["status"] == "approved"

    # 6. Execute upload simulation — must NOT falsely report published!
    dist_jobs = client.get("/api/v1/distribution/jobs").json()
    job_dists = [d for d in dist_jobs if d["production_job_id"] == job_id]
    assert len(job_dists) == 2

    upload = client.post(
        f"/api/v1/distribution/jobs/{job_dists[0]['id']}/upload",
        headers=auth_headers,
    )
    assert upload.status_code == 200, upload.text
    upload_data = upload.json()
    assert upload_data["confirmed"] is False
    assert upload_data["requires_manual_action"] is True
    assert upload_data["distribution_job"]["status"] == "manual_confirmation_required"


def test_rejection_blocks_distribution_and_invalid_webhook_transition(
    client: TestClient,
    auth_headers: dict[str, str],
) -> None:
    create = client.post(
        "/api/v1/production/jobs",
        json={
            "title": "Rejected Draft Test",
            "target_platforms": ["instagram"],
            "aspect_ratio": "9:16",
            "duration_seconds": 4,
        },
        headers=auth_headers,
    )
    job_id = create.json()["id"]
    asyncio.run(run_production_pipeline(job_id))

    reject = client.post(
        f"/api/v1/production/jobs/{job_id}/qa/reject",
        json={"notes": "Needs stronger opening hook."},
        headers=auth_headers,
    )
    assert reject.status_code == 200
    assert reject.json()["job"]["status"] == "rejected"

    # Webhook cannot bypass approval gate to mark rejected job as published
    bad_transition = client.post(
        "/api/v1/webhooks/n8n",
        json={"event": "force_publish", "job_id": job_id, "status": "published"},
        headers={"X-Webhook-Secret": "test-webhook-secret-123"},
    )
    assert bad_transition.status_code == 409

    # Distribution creation blocked for rejected job
    dist_blocked = client.post(
        "/api/v1/distribution/jobs",
        json={"production_job_id": job_id, "platform": "instagram"},
        headers=auth_headers,
    )
    assert dist_blocked.status_code == 403


def test_uploader_adapters_and_system_endpoints(client: TestClient) -> None:
    for cls in (TikTokUploader, YouTubeUploader, InstagramUploader, FacebookUploader):
        status_info = cls().account_status()
        assert "platform" in status_info
        # Never expose raw profile filesystem path via account_status!
        assert "profile_dir" not in status_info

    sys_status = client.get("/api/v1/system/status")
    assert sys_status.status_code == 200
    assert sys_status.json()["ffmpeg"]["ok"] is True

    gpu = client.get("/api/v1/system/gpu")
    assert gpu.status_code == 200

    balance = client.get("/api/v1/system/muse-balance")
    assert balance.status_code == 200
    assert balance.json()["balance_tokens"] == get_settings().muse_initial_balance_tokens
