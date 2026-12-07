from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import verify_n8n_webhook_secret
from app.core.state_machine import STAGE_PROGRESS, can_transition
from app.models.entities import OfficeAgent, ProductionJob
from app.schemas.schemas import N8NWebhookPayload, OfficeAgentOut, ProductionJobOut
from app.services.ffmpeg.renderer import FFmpegRenderer
from app.services.monitoring.hardware import collect_system_metrics, query_nvidia_gpu
from app.services.muse.provider import get_muse_provider
from app.services.n8n_client import n8n_client
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/api/v1", tags=["system"])


@router.get("/system/status")
async def get_system_status(db: Session = Depends(get_db)) -> dict[str, Any]:
    settings = get_settings()
    active_jobs = (
        db.query(ProductionJob)
        .filter(
            ProductionJob.status.in_(
                [
                    "queued",
                    "planning",
                    "script_generation",
                    "video_generation",
                    "voice_generation",
                    "subtitle_generation",
                    "rendering",
                    "uploading",
                ]
            )
        )
        .count()
    )
    pending_qa = db.query(ProductionJob).filter(ProductionJob.status == "qa_pending").count()
    metrics = collect_system_metrics(active_production_jobs=active_jobs)
    n8n_online = await n8n_client.check_health()
    ffmpeg_caps = await FFmpegRenderer().check_capabilities()

    return {
        "status": "operational",
        "environment": settings.app_env,
        "websocket_clients": ws_manager.connection_count,
        "pending_qa_jobs": pending_qa,
        "n8n_online": n8n_online,
        "ffmpeg": ffmpeg_caps,
        "providers": {
            "planning": "gemini_api" if settings.gemini_api_key else "local_deterministic",
            "video": settings.muse_provider,
            "tts": settings.tts_provider,
            "whisper": settings.whisper_provider,
            "distribution": settings.distribution_uploader_mode,
        },
        "hardware": metrics,
    }


@router.get("/system/gpu")
def get_gpu_status() -> dict[str, Any]:
    return query_nvidia_gpu()


@router.get("/system/muse-balance")
async def get_muse_balance() -> dict[str, Any]:
    return await get_muse_provider().get_balance()


@router.post("/webhooks/n8n")
async def receive_n8n_webhook(
    payload: N8NWebhookPayload,
    db: Session = Depends(get_db),
    _verified: None = Depends(verify_n8n_webhook_secret),
) -> dict[str, Any]:
    """Authenticated inbound webhook for self-hosted n8n workflow status updates."""
    updated_job: dict[str, Any] | None = None
    updated_agent: dict[str, Any] | None = None

    if payload.job_id:
        job = (
            db.query(ProductionJob)
            .options(joinedload(ProductionJob.assets), joinedload(ProductionJob.approvals))
            .filter(ProductionJob.id == payload.job_id)
            .first()
        )
        if job is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Job '{payload.job_id}' not found.",
            )

        if payload.status:
            if not can_transition(job.status, payload.status):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Invalid job transition from '{job.status}' to '{payload.status}'.",
                )
            job.status = payload.status
            job.production_stage = payload.production_stage or payload.status
            job.progress = (
                payload.progress
                if payload.progress is not None
                else STAGE_PROGRESS.get(payload.status, job.progress)
            )
        if payload.error_message is not None:
            job.error_message = payload.error_message
        db.commit()
        db.refresh(job)
        job_out = ProductionJobOut.from_orm_job(job)
        updated_job = job_out.model_dump(mode="json")
        await ws_manager.broadcast("job_updated", updated_job)

    if payload.agent_id:
        agent = db.get(OfficeAgent, payload.agent_id)
        if agent is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Agent '{payload.agent_id}' not found.",
            )
        if payload.agent_status:
            agent.status = payload.agent_status
        if payload.current_task is not None:
            agent.current_task = payload.current_task
        if payload.progress is not None:
            agent.progress = payload.progress
        db.commit()
        db.refresh(agent)
        agent_out = OfficeAgentOut.from_orm_agent(agent)
        updated_agent = agent_out.model_dump(mode="json")
        await ws_manager.broadcast("agent_updated", updated_agent)

    return {
        "accepted": True,
        "event": payload.event,
        "job": updated_job,
        "agent": updated_agent,
    }
