from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_operator
from app.models.entities import (
    DistributionJob,
    OfficeAgent,
    OperatorUser,
    ProductionJob,
)
from app.schemas.schemas import (
    DistributionAccountOut,
    DistributionJobCreate,
    DistributionJobOut,
    OfficeAgentOut,
    ProductionJobOut,
)
from app.services.uploaders.platforms import get_uploader, list_all_account_statuses
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/api/v1/distribution", tags=["distribution"])

PLATFORM_TO_AGENT = {
    "tiktok": "tiktok-bot",
    "youtube": "youtube-bot",
    "instagram": "instagram-bot",
    "facebook": "facebook-bot",
}


@router.get("/accounts", response_model=list[DistributionAccountOut])
def list_distribution_accounts() -> list[DistributionAccountOut]:
    return [DistributionAccountOut(**item) for item in list_all_account_statuses()]


@router.get("/jobs", response_model=list[DistributionJobOut])
def list_distribution_jobs(db: Session = Depends(get_db)) -> list[DistributionJobOut]:
    items = db.query(DistributionJob).order_by(DistributionJob.created_at.desc()).all()
    return [DistributionJobOut.model_validate(item) for item in items]


@router.post("/jobs", response_model=DistributionJobOut, status_code=status.HTTP_201_CREATED)
async def create_distribution_job(
    payload: DistributionJobCreate,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> DistributionJobOut:
    prod_job = db.get(ProductionJob, payload.production_job_id)
    if prod_job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Production job '{payload.production_job_id}' not found.",
        )

    # STRICT APPROVAL GATE: Only approved (or already upload_queued/uploading) jobs may enter distribution!
    if prod_job.status not in {"approved", "upload_queued", "uploading"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Production job '{prod_job.id}' is in state '{prod_job.status}'. "
                "Human QA approval is strictly required before distribution."
            ),
        )

    dist = DistributionJob(
        production_job_id=prod_job.id,
        platform=payload.platform,
        status="upload_queued",
        scheduled_at=payload.scheduled_at,
    )
    db.add(dist)
    db.commit()
    db.refresh(dist)

    out = DistributionJobOut.model_validate(dist)
    await ws_manager.broadcast("distribution_updated", out.model_dump(mode="json"))
    return out


@router.post("/jobs/{job_id}/upload")
async def execute_distribution_upload(
    job_id: str,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    dist = db.get(DistributionJob, job_id)
    if dist is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Distribution job '{job_id}' not found.",
        )

    prod_job = (
        db.query(ProductionJob)
        .options(joinedload(ProductionJob.assets), joinedload(ProductionJob.approvals))
        .filter(ProductionJob.id == dist.production_job_id)
        .first()
    )
    if prod_job is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Parent production job not found.")

    # Enforce approval gate at upload time as well — NEVER upload rejected or unapproved jobs!
    has_approved = any(ap.status == "approved" for ap in prod_job.approvals)
    if prod_job.status in {"rejected", "failed", "cancelled", "queued", "qa_pending"} or not has_approved:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Upload blocked: production job does not have an active human approval.",
        )

    final_asset = next((a for a in prod_job.assets if a.asset_type == "final_video"), None)
    if final_asset is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot upload: no rendered final_video asset attached to this job.",
        )

    agent_id = PLATFORM_TO_AGENT.get(dist.platform)
    bot_agent = db.get(OfficeAgent, agent_id) if agent_id else None
    if bot_agent:
        bot_agent.status = "processing"
        bot_agent.current_task = f"Preparing upload: {prod_job.title}"
        bot_agent.progress = 50.0
        db.commit()
        await ws_manager.broadcast(
            "agent_updated",
            OfficeAgentOut.from_orm_agent(bot_agent).model_dump(mode="json"),
        )

    dist.status = "uploading"
    prod_job.status = "uploading"
    prod_job.production_stage = "uploading"
    db.commit()

    uploader = get_uploader(dist.platform)
    result = await uploader.upload(
        video_path=Path(final_asset.file_path),
        title=prod_job.title,
        description=prod_job.description or prod_job.script[:200],
    )

    dist.status = result.status
    dist.platform_post_id = result.platform_post_id
    dist.error_message = None if result.confirmed else result.message
    if result.confirmed:
        dist.uploaded_at = datetime.now(timezone.utc)
        prod_job.status = "published"
        prod_job.production_stage = "published"
        prod_job.progress = 100.0
        prod_job.completed_at = datetime.now(timezone.utc)
    else:
        # Honest pending status — NEVER falsely mark production job as published!
        prod_job.status = "upload_queued"
        prod_job.production_stage = "upload_queued"

    if bot_agent:
        bot_agent.status = "active" if result.confirmed else "idle"
        bot_agent.current_task = result.message[:200]
        bot_agent.progress = 100.0 if result.confirmed else 0.0

    db.commit()
    db.refresh(dist)

    dist_out = DistributionJobOut.model_validate(dist)
    job_out = ProductionJobOut.from_orm_job(prod_job)
    await ws_manager.broadcast("distribution_updated", dist_out.model_dump(mode="json"))
    await ws_manager.broadcast("job_updated", job_out.model_dump(mode="json"))
    if bot_agent:
        await ws_manager.broadcast(
            "agent_updated",
            OfficeAgentOut.from_orm_agent(bot_agent).model_dump(mode="json"),
        )

    return {
        "distribution_job": dist_out.model_dump(mode="json"),
        "confirmed": result.confirmed,
        "requires_manual_action": result.requires_manual_action,
        "message": result.message,
    }
