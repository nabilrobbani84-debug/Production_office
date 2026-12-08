from __future__ import annotations

import asyncio

from fastapi.testclient import TestClient

from app.workers.pipeline import run_production_pipeline


def test_01_script_agent_requests_subtitle_agent_help(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/collaboration/discussions",
        json={
            "sender_id": "script-agent",
            "receiver_id": "subtitle-agent",
            "topic": "pembagian segmen naskah dan timing caption",
        },
    )
    assert resp.status_code == 200, resp.text
    msgs = resp.json()["messages"]
    assert len(msgs) == 2
    assert msgs[0]["sender_id"] == "script-agent"
    assert msgs[0]["receiver_id"] == "subtitle-agent"
    assert msgs[0]["message_type"] == "request_for_assistance"
    assert msgs[1]["sender_id"] == "subtitle-agent"


def test_02_voice_agent_gives_feedback_to_script_agent(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/collaboration/discussions",
        json={
            "sender_id": "voice-agent",
            "receiver_id": "script-agent",
            "topic": "kalimat pembuka untuk voice-over natural",
        },
    )
    assert resp.status_code == 200
    msgs = resp.json()["messages"]
    assert msgs[0]["sender_id"] == "voice-agent"
    assert msgs[0]["message_type"] == "feedback"
    assert msgs[1]["sender_id"] == "script-agent"


def test_03_video_team_requests_audio_from_voice_agent(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/collaboration/discussions",
        json={
            "sender_id": "video-team",
            "receiver_id": "voice-agent",
            "topic": "kesiapan file audio WAV untuk timeline",
        },
    )
    assert resp.status_code == 200
    msgs = resp.json()["messages"]
    assert msgs[0]["sender_id"] == "video-team"
    assert msgs[0]["receiver_id"] == "voice-agent"
    assert msgs[1]["sender_id"] == "voice-agent"


def test_04_qa_team_requests_revision_from_video_team(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/collaboration/discussions",
        json={
            "sender_id": "qa-team",
            "receiver_id": "video-team",
            "topic": "ketidaksesuaian timing subtitle awal",
        },
    )
    assert resp.status_code == 200
    msgs = resp.json()["messages"]
    assert msgs[0]["sender_id"] == "qa-team"
    assert msgs[0]["message_type"] == "revision_request"
    assert msgs[1]["sender_id"] == "video-team"


def test_05_ai_director_conducts_meeting_with_summary_and_action_items(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/collaboration/meetings/start",
        json={
            "title": "Rapat Evaluasi Produksi Mingguan",
            "agenda": "Review progres naskah, voice-over, render FFmpeg, dan kualitas QA",
            "participant_ids": ["ai-director", "script-agent", "voice-agent", "video-team", "qa-team"],
            "fast_mode": True,
        },
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    meeting = data["meeting"]
    assert meeting["status"] == "completed"
    assert meeting["summary"]
    assert len(meeting["participants"]) == 5
    assert len(meeting["action_items"]) == 4
    # Opening + 4 specialists + closing = 6 sequential turn-taking messages
    assert len(data["messages"]) == 6
    assert data["messages"][0]["sender_id"] == "ai-director"
    assert data["messages"][-1]["sender_id"] == "ai-director"

    history = client.get("/api/v1/collaboration/meetings")
    assert history.status_code == 200
    assert any(m["id"] == meeting["id"] for m in history.json())


def test_06_user_sends_instruction_and_gets_db_grounded_reply(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/collaboration/chat",
        json={
            "target_agent_id": "ai-director",
            "content": "AI Director, bagaimana progres produksi video hari ini?",
        },
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["user_message"]["sender_id"] == "user"
    assert data["agent_reply"]["sender_id"] == "ai-director"
    assert data["agent_reply"]["source_kind"] == "user_directed"
    assert len(data["agent_reply"]["content"]) > 20


def test_07_task_completion_triggers_real_pipeline_team_handoffs(
    client: TestClient,
    auth_headers: dict[str, str],
) -> None:
    job = client.post(
        "/api/v1/production/jobs",
        json={
            "title": "Kolaborasi Pipeline AI Test",
            "target_platforms": ["youtube", "instagram"],
            "aspect_ratio": "9:16",
            "duration_seconds": 4,
            "auto_start": False,
        },
        headers=auth_headers,
    ).json()
    job_id = job["id"]

    asyncio.run(run_production_pipeline(job_id))

    msgs = client.get("/api/v1/collaboration/messages", params={"limit": 100}).json()
    job_msgs = [m for m in msgs if m["related_task_id"] == job_id]
    senders = {m["sender_id"] for m in job_msgs}
    assert {"ai-director", "script-agent", "voice-agent", "subtitle-agent", "video-team", "qa-team"}.issubset(
        senders
    )
    assert all(m["source_kind"] == "confirmed_production" for m in job_msgs)

    # Approve and confirm AI Director triggers Distribution bots
    app_res = client.post(
        f"/api/v1/production/jobs/{job_id}/qa/approve",
        json={"notes": "Approved in collaboration test"},
        headers=auth_headers,
    )
    assert app_res.status_code == 200
    after_msgs = [
        m for m in client.get("/api/v1/collaboration/messages", params={"limit": 120}).json()
        if m["related_task_id"] == job_id
    ]
    assert any(m["sender_id"] == "youtube-bot" for m in after_msgs)
    assert any(m["sender_id"] == "instagram-bot" for m in after_msgs)


def test_08_websocket_reconnect_receives_snapshot_and_messages(client: TestClient) -> None:
    with client.websocket_connect("/ws/office") as ws1:
        snap1 = ws1.receive_json()
        assert snap1["type"] == "office_snapshot"
        assert "messages" in snap1["payload"]
        assert "social_states" in snap1["payload"]

    # Simulate disconnect & clean reconnect
    with client.websocket_connect("/ws/office") as ws2:
        snap2 = ws2.receive_json()
        assert snap2["type"] == "office_snapshot"
        ws2.send_text("ping")
        assert ws2.receive_json()["type"] == "pong"


def test_09_two_discussions_in_different_departments_and_ambient_toggle(client: TestClient) -> None:
    r1 = client.post(
        "/api/v1/collaboration/discussions",
        json={
            "sender_id": "script-agent",
            "receiver_id": "subtitle-agent",
            "topic": "sinkronisasi segmen departemen planning-subtitle",
        },
    )
    r2 = client.post(
        "/api/v1/collaboration/discussions",
        json={
            "sender_id": "youtube-bot",
            "receiver_id": "instagram-bot",
            "topic": "penyelarasan jadwal distribusi",
        },
    )
    assert r1.status_code == 200 and r2.status_code == 200
    assert r1.json()["conversation"]["id"] != r2.json()["conversation"]["id"]

    # Verify ambient toggle works cleanly
    off = client.put("/api/v1/collaboration/settings", json={"ambient_enabled": False})
    assert off.json()["ambient_enabled"] is False
    pulse_blocked = client.post("/api/v1/collaboration/ambient/pulse").json()
    assert pulse_blocked["triggered"] is False

    client.put("/api/v1/collaboration/settings", json={"ambient_enabled": True})
    pulse_ok = client.post("/api/v1/collaboration/ambient/pulse").json()
    assert pulse_ok["triggered"] is True
    assert pulse_ok["messages"][0]["source_kind"] == "ambient"
