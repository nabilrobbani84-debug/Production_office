from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.state_machine import STAGE_PROGRESS, STAGE_TO_AGENTS
from app.models.entities import (
    Approval,
    Department,
    OfficeAgent,
    ProductionAsset,
    ProductionJob,
)
from app.schemas.schemas import OfficeAgentOut, ProductionJobOut
from app.services.collaboration.conversation_manager import (
    emit_pipeline_briefing,
    emit_render_ready_for_qa,
    emit_script_completed,
    emit_voice_and_subtitle_handoff,
)
from app.services.ffmpeg.renderer import FFmpegRenderer, RenderConfig
from app.services.gemini.adapter import get_planning_provider
from app.services.monitoring.hardware import GPUWorkloadSlot
from app.services.muse.provider import get_muse_provider
from app.services.n8n_client import n8n_client
from app.services.qa.validator import QAValidator
from app.services.tts.provider import get_tts_provider
from app.services.whisper.provider import get_subtitle_provider
from app.websocket.manager import ws_manager

_running_tasks: dict[str, asyncio.Task[Any]] = {}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _upsert_asset(
    db: Session,
    job_id: str,
    asset_type: str,
    file_path: Path,
    mime_type: str,
) -> ProductionAsset:
    existing = (
        db.query(ProductionAsset)
        .filter(ProductionAsset.job_id == job_id, ProductionAsset.asset_type == asset_type)
        .first()
    )
    size = file_path.stat().st_size if file_path.exists() else 0
    if existing:
        existing.file_path = str(file_path)
        existing.mime_type = mime_type
        existing.file_size = size
        db.commit()
        db.refresh(existing)
        return existing

    asset = ProductionAsset(
        job_id=job_id,
        asset_type=asset_type,
        file_path=str(file_path),
        mime_type=mime_type,
        file_size=size,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return asset


async def _set_agents_for_stage(
    db: Session,
    stage: str,
    task_label: str,
    progress: float,
    status_override: str = "processing",
) -> None:
    active_ids = set(STAGE_TO_AGENTS.get(stage, []))
    agents = db.query(OfficeAgent).all()
    active_departments: set[str] = set()

    for agent in agents:
        if agent.id in active_ids:
            agent.status = status_override
            agent.current_task = task_label
            agent.progress = progress
            active_departments.add(agent.department)
        elif agent.status == "processing":
            agent.status = "idle"
            agent.current_task = "Standing by"
            agent.progress = 0.0

    for dept in db.query(Department).all():
        if dept.id in active_departments:
            dept.status = "processing"
        elif dept.status == "processing":
            dept.status = "idle"

    db.commit()

    for agent in agents:
        await ws_manager.broadcast(
            "agent_updated",
            OfficeAgentOut.from_orm_agent(agent).model_dump(mode="json"),
        )


async def _update_job_stage(
    db: Session,
    job: ProductionJob,
    stage: str,
    task_label: str,
    agent_status: str = "processing",
    error_message: str | None = None,
) -> None:
    job.status = stage
    job.production_stage = stage
    job.progress = STAGE_PROGRESS.get(stage, job.progress)
    if error_message is not None:
        job.error_message = error_message
    db.commit()
    db.refresh(job)

    await _set_agents_for_stage(db, stage, task_label, job.progress, status_override=agent_status)
    await ws_manager.broadcast(
        "job_updated",
        ProductionJobOut.from_orm_job(job).model_dump(mode="json"),
    )


def _check_cancelled(db: Session, job_id: str) -> bool:
    db.expire_all()
    job = db.get(ProductionJob, job_id)
    return job is None or job.status == "cancelled"


async def run_production_pipeline(job_id: str) -> None:
    """
    Execute the end-to-end zero-budget local media pipeline for a ProductionJob:
    planning -> script_generation -> video_generation -> voice_generation ->
    subtitle_generation -> rendering -> qa_pending (waits for explicit human approval!).
    """
    settings = get_settings()
    storage = settings.resolved_storage_root
    db = SessionLocal()

    try:
        job = db.get(ProductionJob, job_id)
        if job is None:
            return

        job.started_at = _utcnow()
        job.error_message = None
        db.commit()

        platforms = json.loads(job.target_platforms) if job.target_platforms else ["youtube"]

        # 1. Planning
        if _check_cancelled(db, job_id):
            return
        await _update_job_stage(db, job, "planning", f"Planning '{job.title}'")
        await emit_pipeline_briefing(job.id, job.title)
        planner = get_planning_provider()
        plan_result = await planner.create_plan_and_script(
            title=job.title,
            description=job.description,
            target_platforms=platforms,
            duration_seconds=job.duration_seconds,
            aspect_ratio=job.aspect_ratio,
            existing_script=job.script,
        )
        await asyncio.sleep(0.2)

        # 2. Script Generation
        if _check_cancelled(db, job_id):
            return
        await _update_job_stage(db, job, "script_generation", f"Writing script for '{job.title}'")
        job.script = plan_result["script"]
        db.commit()
        script_path = storage / "subtitles" / f"{job.id}_script.txt"
        script_path.write_text(job.script, encoding="utf-8")
        _upsert_asset(db, job.id, "script", script_path, "text/plain")
        await emit_script_completed(job.id, job.title, len(job.script.split()))
        await asyncio.sleep(0.2)

        # 3. Muse AI Video Generation (mock-safe by default)
        if _check_cancelled(db, job_id):
            return
        await _update_job_stage(db, job, "video_generation", f"Generating base video ({job.aspect_ratio})")
        muse = get_muse_provider()
        raw_video_path = storage / "generated_videos" / f"{job.id}_muse.mp4"
        async with GPUWorkloadSlot():
            await muse.generate_video(
                prompt=plan_result["visual_prompt"],
                duration=job.duration_seconds,
                aspect_ratio=job.aspect_ratio,
                output_path=str(raw_video_path),
            )
        _upsert_asset(db, job.id, "raw_video", raw_video_path, "video/mp4")

        # 4. Local TTS Voice Generation
        if _check_cancelled(db, job_id):
            return
        await _update_job_stage(db, job, "voice_generation", f"Synthesizing local TTS audio")
        tts = get_tts_provider()
        voice_path = storage / "audio" / f"{job.id}_voice.wav"
        async with GPUWorkloadSlot():
            await tts.generate_speech(
                text=job.script,
                output_path=str(voice_path),
                language=settings.whisper_language,
                speed=settings.tts_default_speed,
            )
        _upsert_asset(db, job.id, "voice_audio", voice_path, "audio/wav")

        # 5. Local Whisper Subtitle Generation
        if _check_cancelled(db, job_id):
            return
        await _update_job_stage(db, job, "subtitle_generation", f"Generating SRT subtitles")
        sub_provider = get_subtitle_provider()
        subtitle_path = storage / "subtitles" / f"{job.id}.srt"
        async with GPUWorkloadSlot():
            generated_srt = await sub_provider.generate_srt(
                audio_path=str(voice_path),
                output_path=str(subtitle_path),
                language=settings.whisper_language,
                script_hint=job.script,
            )
        subtitle_path = Path(generated_srt)
        _upsert_asset(db, job.id, "subtitles", subtitle_path, "application/x-subrip")
        await emit_voice_and_subtitle_handoff(job.id, job.title)

        # 6. FFmpeg Rendering (Video + Voice + Ducked BGM + Burned-in SRT)
        if _check_cancelled(db, job_id):
            return
        await _update_job_stage(db, job, "rendering", f"FFmpeg mastering ({job.aspect_ratio})")
        renderer = FFmpegRenderer()
        final_video_path = storage / "final_videos" / f"{job.id}_final.mp4"
        async with GPUWorkloadSlot():
            await renderer.render(
                RenderConfig(
                    video_path=raw_video_path,
                    voice_path=voice_path,
                    subtitle_path=subtitle_path,
                    output_path=final_video_path,
                    aspect_ratio=job.aspect_ratio,
                )
            )
        _upsert_asset(db, job.id, "final_video", final_video_path, "video/mp4")

        # 7. Real FFprobe + Audio + SRT QA Validation
        if _check_cancelled(db, job_id):
            return
        validator = QAValidator()
        qa_report = await validator.validate_job_media(
            job_id=job.id,
            video_path=final_video_path,
            subtitle_path=subtitle_path,
            aspect_ratio=job.aspect_ratio,
            target_platforms=platforms,
        )
        job.qa_report = json.dumps(qa_report)
        await emit_render_ready_for_qa(job.id, job.title, bool(qa_report["passed"]), qa_report.get("errors", []))

        if not qa_report["passed"]:
            job.error_message = "; ".join(qa_report["errors"]) or "QA validation failed."
            await _update_job_stage(
                db,
                job,
                "failed",
                f"QA failed for '{job.title}'",
                agent_status="error",
                error_message=job.error_message,
            )
            return

        # Create pending Human Approval record — NEVER auto-approve!
        existing_pending = (
            db.query(Approval)
            .filter(Approval.job_id == job.id, Approval.status == "pending")
            .first()
        )
        if existing_pending is None:
            db.add(
                Approval(
                    job_id=job.id,
                    approval_type="qa_release",
                    status="pending",
                    requested_by="production-pipeline",
                    notes="Automated FFprobe QA checks passed. Click the QA Computer to review and approve.",
                )
            )
            db.commit()

        await _update_job_stage(
            db,
            job,
            "qa_pending",
            f"Awaiting human QA approval: '{job.title}'",
            agent_status="active",
        )
        await ws_manager.broadcast(
            "notification",
            {
                "level": "info",
                "title": "Ready for QA Review",
                "message": f"'{job.title}' passed automated FFprobe checks. Click the QA Computer in Room E to review and approve.",
                "job_id": job.id,
            },
        )
        await n8n_client.trigger(
            settings.n8n_qa_webhook_path,
            {"event": "qa_ready", "job_id": job.id, "qa_report": qa_report},
        )

    except Exception as exc:
        db.rollback()
        job = db.get(ProductionJob, job_id)
        if job is not None and job.status != "cancelled":
            await _update_job_stage(
                db,
                job,
                "failed",
                f"Error in '{job.title}'",
                agent_status="error",
                error_message=str(exc),
            )
            await ws_manager.broadcast(
                "notification",
                {
                    "level": "error",
                    "title": "Production Pipeline Error",
                    "message": str(exc),
                    "job_id": job.id,
                },
            )
    finally:
        db.close()
        _running_tasks.pop(job_id, None)


def schedule_pipeline_job(job_id: str) -> bool:
    existing = _running_tasks.get(job_id)
    if existing is not None and not existing.done():
        return False
    task = asyncio.create_task(run_production_pipeline(job_id), name=f"pipeline-{job_id}")
    _running_tasks[job_id] = task
    return True


def cancel_pipeline_task(job_id: str) -> None:
    task = _running_tasks.get(job_id)
    if task is not None and not task.done():
        task.cancel()
