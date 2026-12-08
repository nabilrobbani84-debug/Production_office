from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_operator
from app.core.state_machine import can_transition
from app.models.entities import (
    Approval,
    DistributionJob,
    OfficeAgent,
    OperatorUser,
    ProductionAsset,
    ProductionJob,
)
from app.schemas.schemas import (
    ApprovalOut,
    OfficeAgentOut,
    ProductionAssetOut,
    ProductionJobCreate,
    ProductionJobOut,
    QADecisionPayload,
    QARequestPayload,
)
from app.services.collaboration.conversation_manager import emit_qa_decision
from app.services.n8n_client import n8n_client
from app.services.qa.validator import QAValidator
from app.websocket.manager import ws_manager
from app.workers.pipeline import cancel_pipeline_task, schedule_pipeline_job

router = APIRouter(prefix="/api/v1/production", tags=["production"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _load_job(db: Session, job_id: str) -> ProductionJob:
    job = (
        db.query(ProductionJob)
        .options(joinedload(ProductionJob.assets), joinedload(ProductionJob.approvals))
        .filter(ProductionJob.id == job_id)
        .first()
    )
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Production job '{job_id}' not found.",
        )
    return job


@router.get("/jobs", response_model=list[ProductionJobOut])
def list_jobs(db: Session = Depends(get_db)) -> list[ProductionJobOut]:
    jobs = (
        db.query(ProductionJob)
        .options(joinedload(ProductionJob.assets), joinedload(ProductionJob.approvals))
        .order_by(ProductionJob.created_at.desc())
        .all()
    )
    return [ProductionJobOut.from_orm_job(j) for j in jobs]


@router.post("/jobs", response_model=ProductionJobOut, status_code=status.HTTP_201_CREATED)
async def create_job(
    payload: ProductionJobCreate,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> ProductionJobOut:
    job = ProductionJob(
        title=payload.title.strip(),
        description=payload.description.strip(),
        script=payload.script.strip(),
        status="queued",
        production_stage="queued",
        target_platforms=json.dumps(payload.target_platforms),
        aspect_ratio=payload.aspect_ratio,
        duration_seconds=payload.duration_seconds,
        progress=0.0,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    job = _load_job(db, job.id)
    out = ProductionJobOut.from_orm_job(job)
    await ws_manager.broadcast("job_updated", out.model_dump(mode="json"))

    if payload.auto_start:
        settings = get_settings()
        await n8n_client.trigger(
            settings.n8n_production_webhook_path,
            {"event": "production_started", "job_id": job.id, "title": job.title},
        )
        if settings.pipeline_executor.lower() in {"auto", "local"}:
            schedule_pipeline_job(job.id)

    return out


@router.get("/jobs/{job_id}", response_model=ProductionJobOut)
def get_job(job_id: str, db: Session = Depends(get_db)) -> ProductionJobOut:
    return ProductionJobOut.from_orm_job(_load_job(db, job_id))


@router.post("/jobs/{job_id}/start")
async def start_job(
    job_id: str,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    job = _load_job(db, job_id)
    if job.status not in {"queued", "rejected", "failed", "cancelled"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Job '{job_id}' is currently '{job.status}' and cannot be started.",
        )

    job.status = "queued"
    job.production_stage = "queued"
    job.error_message = None
    db.commit()

    settings = get_settings()
    n8n_dispatch = await n8n_client.trigger(
        settings.n8n_production_webhook_path,
        {
            "event": "production_started",
            "job_id": job.id,
            "title": job.title,
            "aspect_ratio": job.aspect_ratio,
            "duration_seconds": job.duration_seconds,
        },
    )

    local_scheduled = False
    if settings.pipeline_executor.lower() == "local" or (
        settings.pipeline_executor.lower() == "auto" and not n8n_dispatch["dispatched"]
    ):
        local_scheduled = schedule_pipeline_job(job.id)

    job = _load_job(db, job_id)
    out = ProductionJobOut.from_orm_job(job)
    await ws_manager.broadcast("job_updated", out.model_dump(mode="json"))

    return {
        "job": out.model_dump(mode="json"),
        "local_worker_scheduled": local_scheduled,
        "n8n_webhook": n8n_dispatch,
    }


@router.post("/jobs/{job_id}/cancel", response_model=ProductionJobOut)
async def cancel_job(
    job_id: str,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> ProductionJobOut:
    job = _load_job(db, job_id)
    if job.status == "published":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Published jobs cannot be cancelled.",
        )

    cancel_pipeline_task(job.id)
    job.status = "cancelled"
    job.production_stage = "cancelled"
    job.error_message = "Cancelled by operator."
    db.commit()

    job = _load_job(db, job_id)
    out = ProductionJobOut.from_orm_job(job)
    await ws_manager.broadcast("job_updated", out.model_dump(mode="json"))
    return out


@router.post("/jobs/{job_id}/qa/request")
async def request_qa_review(
    job_id: str,
    payload: QARequestPayload,
    db: Session = Depends(get_db),
    operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    job = _load_job(db, job_id)
    if job.status in {"cancelled", "published"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot request QA for a job in '{job.status}' state.",
        )

    # Locate latest final_video and subtitles assets if generated
    final_asset = next((a for a in job.assets if a.asset_type == "final_video"), None)
    sub_asset = next((a for a in job.assets if a.asset_type == "subtitles"), None)
    platforms = json.loads(job.target_platforms) if job.target_platforms else ["youtube"]

    validator = QAValidator()
    qa_report = await validator.validate_job_media(
        job_id=job.id,
        video_path=Path(final_asset.file_path) if final_asset else None,
        subtitle_path=Path(sub_asset.file_path) if sub_asset else None,
        aspect_ratio=job.aspect_ratio,
        target_platforms=platforms,
    )
    job.qa_report = json.dumps(qa_report)

    # Prevent duplicate pending approval requests
    pending_approval = (
        db.query(Approval)
        .filter(Approval.job_id == job.id, Approval.status == "pending")
        .first()
    )
    duplicate_prevented = pending_approval is not None
    if pending_approval is None:
        pending_approval = Approval(
            job_id=job.id,
            approval_type="qa_release",
            status="pending",
            notes=payload.notes or f"QA inspection requested from {payload.source} ({payload.department}).",
            requested_by=f"{operator.username}@{payload.source}",
        )
        db.add(pending_approval)

    # Highlight QA Team agent in the 3D office
    qa_agent = db.get(OfficeAgent, "qa-team")
    if qa_agent:
        qa_agent.status = "active" if qa_report["passed"] else "error"
        qa_agent.current_task = (
            f"QA ready for human approval: {job.title}"
            if qa_report["passed"]
            else f"QA issues found on {job.title}"
        )
        qa_agent.progress = 100.0 if qa_report["passed"] else 40.0

    db.commit()
    db.refresh(pending_approval)

    settings = get_settings()
    n8n_dispatch = await n8n_client.trigger(
        settings.n8n_qa_webhook_path,
        {
            "event": "qa_requested",
            "job_id": job.id,
            "approval_id": pending_approval.id,
            "source": payload.source,
            "department": payload.department,
            "qa_passed": qa_report["passed"],
        },
    )

    job = _load_job(db, job_id)
    job_out = ProductionJobOut.from_orm_job(job)
    approval_out = ApprovalOut.model_validate(pending_approval)

    if qa_agent:
        await ws_manager.broadcast(
            "agent_updated",
            OfficeAgentOut.from_orm_agent(qa_agent).model_dump(mode="json"),
        )
    await ws_manager.broadcast("job_updated", job_out.model_dump(mode="json"))
    await ws_manager.broadcast(
        "qa_requested",
        {
            "job_id": job.id,
            "approval": approval_out.model_dump(mode="json"),
            "qa_report": qa_report,
            "source": payload.source,
        },
    )

    return {
        "job": job_out.model_dump(mode="json"),
        "approval": approval_out.model_dump(mode="json"),
        "qa_report": qa_report,
        "duplicate_prevented": duplicate_prevented,
        "n8n_webhook": n8n_dispatch,
    }


@router.post("/jobs/{job_id}/qa/approve")
async def approve_job(
    job_id: str,
    payload: QADecisionPayload,
    db: Session = Depends(get_db),
    operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    job = _load_job(db, job_id)
    if not can_transition(job.status, "approved"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Job in state '{job.status}' cannot be approved. Only 'qa_pending' jobs can be approved.",
        )

    qa_data = json.loads(job.qa_report) if job.qa_report else None
    if not qa_data or not qa_data.get("passed"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot approve a video that has not passed automated FFprobe QA checks.",
        )

    approval = (
        db.query(Approval)
        .filter(Approval.job_id == job.id, Approval.status == "pending")
        .order_by(Approval.requested_at.desc())
        .first()
    )
    if approval is None:
        approval = Approval(
            job_id=job.id,
            approval_type="qa_release",
            status="approved",
            requested_by=operator.username,
        )
        db.add(approval)

    approval.status = "approved"
    approval.decided_by = operator.username
    approval.approved_at = _utcnow()
    if payload.notes:
        approval.notes = payload.notes

    job.status = "approved"
    job.production_stage = "approved"
    job.progress = 94.0

    # Queue distribution jobs for each target platform
    platforms = json.loads(job.target_platforms) if job.target_platforms else ["youtube"]
    created_dist: list[DistributionJob] = []
    for platform in platforms:
        existing_dist = (
            db.query(DistributionJob)
            .filter(
                DistributionJob.production_job_id == job.id,
                DistributionJob.platform == platform,
            )
            .first()
        )
        if existing_dist is None:
            dist = DistributionJob(
                production_job_id=job.id,
                platform=platform,
                status="upload_queued",
            )
            db.add(dist)
            created_dist.append(dist)

    qa_agent = db.get(OfficeAgent, "qa-team")
    if qa_agent:
        qa_agent.status = "active"
        qa_agent.current_task = f"Approved: {job.title}"

    db.commit()
    db.refresh(approval)

    job = _load_job(db, job_id)
    job_out = ProductionJobOut.from_orm_job(job)
    await ws_manager.broadcast("job_updated", job_out.model_dump(mode="json"))
    await ws_manager.broadcast(
        "approval_updated",
        ApprovalOut.model_validate(approval).model_dump(mode="json"),
    )
    if qa_agent:
        await ws_manager.broadcast(
            "agent_updated",
            OfficeAgentOut.from_orm_agent(qa_agent).model_dump(mode="json"),
        )
    await emit_qa_decision(job.id, job.title, approved=True, platforms=platforms, notes=payload.notes)

    return {
        "job": job_out.model_dump(mode="json"),
        "approval": ApprovalOut.model_validate(approval).model_dump(mode="json"),
        "queued_distribution_platforms": platforms,
    }


@router.post("/jobs/{job_id}/qa/reject")
async def reject_job(
    job_id: str,
    payload: QADecisionPayload,
    db: Session = Depends(get_db),
    operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    job = _load_job(db, job_id)
    if not can_transition(job.status, "rejected"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Job in state '{job.status}' cannot be rejected.",
        )

    approval = (
        db.query(Approval)
        .filter(Approval.job_id == job.id, Approval.status == "pending")
        .order_by(Approval.requested_at.desc())
        .first()
    )
    if approval is None:
        approval = Approval(
            job_id=job.id,
            approval_type="qa_release",
            status="rejected",
            requested_by=operator.username,
        )
        db.add(approval)

    approval.status = "rejected"
    approval.decided_by = operator.username
    approval.rejected_at = _utcnow()
    approval.notes = payload.notes or "Rejected during human QA review."

    job.status = "rejected"
    job.production_stage = "rejected"
    job.error_message = approval.notes

    qa_agent = db.get(OfficeAgent, "qa-team")
    if qa_agent:
        qa_agent.status = "idle"
        qa_agent.current_task = f"Rejected: {job.title}"

    db.commit()
    db.refresh(approval)

    job = _load_job(db, job_id)
    job_out = ProductionJobOut.from_orm_job(job)
    await ws_manager.broadcast("job_updated", job_out.model_dump(mode="json"))
    await ws_manager.broadcast(
        "approval_updated",
        ApprovalOut.model_validate(approval).model_dump(mode="json"),
    )
    platforms = json.loads(job.target_platforms) if job.target_platforms else ["youtube"]
    await emit_qa_decision(job.id, job.title, approved=False, platforms=platforms, notes=approval.notes)
    return {
        "job": job_out.model_dump(mode="json"),
        "approval": ApprovalOut.model_validate(approval).model_dump(mode="json"),
    }


@router.post("/jobs/{job_id}/qa/regenerate")
async def regenerate_job(
    job_id: str,
    payload: QADecisionPayload,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    job = _load_job(db, job_id)
    if job.status not in {"qa_pending", "rejected", "failed"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Job in state '{job.status}' cannot be regenerated.",
        )

    job.status = "queued"
    job.production_stage = "queued"
    job.progress = 0.0
    job.error_message = None
    job.qa_report = None
    job.regenerate_count += 1
    if payload.notes:
        job.description = f"{job.description}\n[Regeneration note]: {payload.notes}".strip()
    db.commit()

    schedule_pipeline_job(job.id)
    job = _load_job(db, job_id)
    out = ProductionJobOut.from_orm_job(job)
    await ws_manager.broadcast("job_updated", out.model_dump(mode="json"))
    return {"job": out.model_dump(mode="json"), "regenerating": True}


@router.get("/jobs/{job_id}/assets", response_model=list[ProductionAssetOut])
def list_job_assets(job_id: str, db: Session = Depends(get_db)) -> list[ProductionAssetOut]:
    job = _load_job(db, job_id)
    return [ProductionAssetOut.model_validate(a) for a in job.assets]


@router.get("/jobs/{job_id}/assets/{asset_id}/file")
def download_job_asset(job_id: str, asset_id: str, db: Session = Depends(get_db)) -> FileResponse:
    asset = (
        db.query(ProductionAsset)
        .filter(ProductionAsset.id == asset_id, ProductionAsset.job_id == job_id)
        .first()
    )
    if asset is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found.")

    settings = get_settings()
    resolved = Path(asset.file_path).resolve()
    storage_root = settings.resolved_storage_root.resolve()
    profiles_root = settings.browser_profiles_dir.resolve()

    # Security boundary: only serve files inside storage_root and NEVER browser_profiles
    if storage_root not in resolved.parents or profiles_root in resolved.parents:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access to requested file path is forbidden.")
    if not resolved.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Asset file not found on disk.")

    return FileResponse(path=str(resolved), media_type=asset.mime_type, filename=resolved.name)
