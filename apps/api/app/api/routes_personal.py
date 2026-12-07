from __future__ import annotations

import json
import shutil
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import REPO_ROOT, get_settings
from app.core.database import get_db
from app.core.logging_config import get_recent_logs, setup_structured_logging
from app.core.security import get_current_operator
from app.models.entities import (
    MuseUsageLog,
    OperatorUser,
    PersonalSetting,
    ProductionJob,
    ProjectTemplate,
    ScheduledTask,
)
from app.services.ffmpeg.renderer import FFmpegRenderer
from app.services.monitoring.hardware import collect_system_metrics
from app.services.n8n_client import n8n_client

router = APIRouter(prefix="/api/v1", tags=["personal"])
logger = setup_structured_logging()

DEFAULT_PERSONAL_SETTINGS: dict[str, Any] = {
    "setup_completed": False,
    "app_name": "Virtual AI Production Office",
    "default_language": "en",
    "default_video_language": "en",
    "default_timezone": "Asia/Jakarta",
    "default_output_format": "mp4",
    "muse_provider": "mock",
    "muse_api_base_url": "",
    "muse_api_key": "",
    "muse_video_model": "",
    "muse_request_timeout_seconds": 60,
    "muse_poll_interval_seconds": 5,
    "muse_max_job_budget": 50000,
    "muse_max_daily_budget": 200000,
    "muse_max_concurrent_jobs": 1,
    "muse_require_confirmation_for_high_cost": True,
    "tts_provider": "sapi5",
    "tts_default_voice": "Microsoft Zira Desktop",
    "whisper_provider": "whispercpp",
    "whisper_model": "tiny",
    "whisper_use_gpu": False,
    "default_aspect_ratio": "9:16",
    "default_duration_seconds": 12,
    "default_fps": 24,
    "default_subtitle_style": "clean_white",
    "enabled_platforms": ["youtube", "tiktok", "instagram", "facebook"],
    "distribution_uploader_mode": "simulation",
    "require_manual_approval": True,
}

SECRET_KEYS = {"muse_api_key", "gemini_api_key"}


def _mask_secret(val: str) -> str:
    if not val:
        return ""
    if len(val) <= 6:
        return "***"
    return f"{val[:2]}***{val[-2:]}"


def _read_all_settings(db: Session) -> dict[str, Any]:
    merged = dict(DEFAULT_PERSONAL_SETTINGS)
    rows = db.query(PersonalSetting).all()
    for row in rows:
        try:
            val = json.loads(row.value_json)
        except json.JSONDecodeError:
            val = row.value_json
        if row.is_secret and isinstance(val, str):
            merged[row.key] = _mask_secret(val)
            merged[f"{row.key}_configured"] = bool(val)
        else:
            merged[row.key] = val
    return merged


@router.get("/settings")
def get_personal_settings(db: Session = Depends(get_db)) -> dict[str, Any]:
    return _read_all_settings(db)


@router.put("/settings")
def update_personal_settings(
    payload: dict[str, Any],
    db: Session = Depends(get_db),
    operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    for key, val in payload.items():
        if key not in DEFAULT_PERSONAL_SETTINGS and not key.endswith("_configured"):
            continue
        if key.endswith("_configured"):
            continue
        is_secret = 1 if key in SECRET_KEYS else 0
        # Do not overwrite existing secret if masked placeholder is sent back
        if is_secret and isinstance(val, str) and "***" in val:
            continue
        existing = db.get(PersonalSetting, key)
        encoded = json.dumps(val)
        if existing:
            existing.value_json = encoded
            existing.is_secret = is_secret
        else:
            db.add(PersonalSetting(key=key, value_json=encoded, is_secret=is_secret))
    db.commit()
    logger.info(f"Personal settings updated by {operator.username}")
    return _read_all_settings(db)


@router.post("/settings/reset")
def reset_personal_settings(
    db: Session = Depends(get_db),
    operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    db.query(PersonalSetting).delete()
    db.commit()
    logger.info(f"Personal settings reset to defaults by {operator.username}")
    return _read_all_settings(db)


# ---------------- Templates ----------------
class TemplatePayload(BaseModel):
    name: str = Field(min_length=2, max_length=128)
    category: str = Field(default="educational", max_length=64)
    description: str = Field(default="", max_length=1000)
    target_audience: str = Field(default="General audience", max_length=128)
    tone: str = Field(default="engaging", max_length=64)
    language: str = Field(default="en", max_length=16)
    aspect_ratio: str = Field(default="9:16", max_length=16)
    duration_seconds: int = Field(default=12, ge=4, le=180)
    target_platforms: list[str] = Field(default_factory=lambda: ["youtube", "tiktok"])
    subtitle_style: str = Field(default="clean_white", max_length=64)


def _serialize_template(t: ProjectTemplate) -> dict[str, Any]:
    try:
        platforms = json.loads(t.target_platforms)
    except json.JSONDecodeError:
        platforms = ["youtube"]
    return {
        "id": t.id,
        "name": t.name,
        "category": t.category,
        "description": t.description,
        "target_audience": t.target_audience,
        "tone": t.tone,
        "language": t.language,
        "aspect_ratio": t.aspect_ratio,
        "duration_seconds": t.duration_seconds,
        "target_platforms": platforms,
        "subtitle_style": t.subtitle_style,
    }


@router.get("/templates")
def list_templates(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(ProjectTemplate).order_by(ProjectTemplate.name).all()
    return [_serialize_template(r) for r in rows]


@router.post("/templates", status_code=status.HTTP_201_CREATED)
def create_template(
    payload: TemplatePayload,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    tpl = ProjectTemplate(
        name=payload.name.strip(),
        category=payload.category,
        description=payload.description,
        target_audience=payload.target_audience,
        tone=payload.tone,
        language=payload.language,
        aspect_ratio=payload.aspect_ratio,
        duration_seconds=payload.duration_seconds,
        target_platforms=json.dumps(payload.target_platforms),
        subtitle_style=payload.subtitle_style,
    )
    db.add(tpl)
    db.commit()
    db.refresh(tpl)
    return _serialize_template(tpl)


@router.delete("/templates/{template_id}")
def delete_template(
    template_id: str,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, bool]:
    tpl = db.get(ProjectTemplate, template_id)
    if tpl is None:
        raise HTTPException(status_code=404, detail="Template not found.")
    db.delete(tpl)
    db.commit()
    return {"deleted": True}


# ---------------- Muse AI Token Usage & Budget ----------------
@router.get("/muse/usage")
def get_muse_usage(db: Session = Depends(get_db)) -> dict[str, Any]:
    settings = get_settings()
    personal = _read_all_settings(db)
    logs = db.query(MuseUsageLog).order_by(MuseUsageLog.created_at.desc()).limit(50).all()

    today_utc = datetime.now(timezone.utc).date()
    daily_tokens = 0
    total_tokens = 0
    for log in logs:
        used = log.actual_tokens if log.actual_tokens is not None else log.estimated_tokens
        if log.provider_mode != "mock":
            total_tokens += used
            if log.created_at.date() == today_utc:
                daily_tokens += used

    return {
        "initial_balance_tokens": settings.muse_initial_balance_tokens,
        "estimated_remaining_tokens": max(0, settings.muse_initial_balance_tokens - total_tokens),
        "daily_tokens_used": daily_tokens,
        "total_tokens_used": total_tokens,
        "max_job_budget": personal.get("muse_max_job_budget", 50000),
        "max_daily_budget": personal.get("muse_max_daily_budget", 200000),
        "provider_mode": personal.get("muse_provider", settings.muse_provider),
        "recent_logs": [
            {
                "id": l.id,
                "job_id": l.job_id,
                "provider_mode": l.provider_mode,
                "estimated_tokens": l.estimated_tokens,
                "actual_tokens": l.actual_tokens,
                "status": l.status,
                "note": l.note,
                "created_at": l.created_at.isoformat(),
            }
            for l in logs
        ],
    }


# ---------------- Personal Scheduler ----------------
class ScheduleCreate(BaseModel):
    task_type: str = Field(default="production", pattern="^(production|publication)$")
    target_id: str = Field(min_length=2, max_length=64)
    title: str = Field(min_length=2, max_length=200)
    run_at: datetime


@router.get("/scheduler/tasks")
def list_scheduled_tasks(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(ScheduledTask).order_by(ScheduledTask.run_at.asc()).all()
    return [
        {
            "id": r.id,
            "task_type": r.task_type,
            "target_id": r.target_id,
            "title": r.title,
            "run_at": r.run_at.isoformat(),
            "status": r.status,
            "error_message": r.error_message,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/scheduler/tasks", status_code=status.HTTP_201_CREATED)
def create_scheduled_task(
    payload: ScheduleCreate,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    if payload.task_type == "production":
        job = db.get(ProductionJob, payload.target_id)
        if job is None:
            raise HTTPException(status_code=404, detail="Target production job not found.")
    elif payload.task_type == "publication":
        job = db.get(ProductionJob, payload.target_id)
        if job is None or job.status not in {"approved", "upload_queued"}:
            raise HTTPException(
                status_code=403,
                detail="Scheduled publication requires an approved production job.",
            )

    task = ScheduledTask(
        task_type=payload.task_type,
        target_id=payload.target_id,
        title=payload.title,
        run_at=payload.run_at,
        status="scheduled",
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return {
        "id": task.id,
        "task_type": task.task_type,
        "target_id": task.target_id,
        "title": task.title,
        "run_at": task.run_at.isoformat(),
        "status": task.status,
    }


@router.post("/scheduler/tasks/{task_id}/pause")
def pause_scheduled_task(
    task_id: str,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, str]:
    task = db.get(ScheduledTask, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Scheduled task not found.")
    task.status = "paused"
    db.commit()
    return {"id": task.id, "status": task.status}


@router.post("/scheduler/tasks/{task_id}/resume")
def resume_scheduled_task(
    task_id: str,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, str]:
    task = db.get(ScheduledTask, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Scheduled task not found.")
    task.status = "scheduled"
    db.commit()
    return {"id": task.id, "status": task.status}


@router.delete("/scheduler/tasks/{task_id}")
def cancel_scheduled_task(
    task_id: str,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, bool]:
    task = db.get(ScheduledTask, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Scheduled task not found.")
    db.delete(task)
    db.commit()
    return {"deleted": True}


# ---------------- Backup & Restore ----------------
def _backups_dir() -> Path:
    d = get_settings().resolved_storage_root / "backups"
    d.mkdir(parents=True, exist_ok=True)
    return d


@router.get("/backups")
def list_backups() -> list[dict[str, Any]]:
    bdir = _backups_dir()
    items = []
    for f in sorted(bdir.glob("vaipo_backup_*.zip"), reverse=True):
        st = f.stat()
        items.append(
            {
                "filename": f.name,
                "size_bytes": st.st_size,
                "created_at": datetime.fromtimestamp(st.st_mtime, tz=timezone.utc).isoformat(),
            }
        )
    return items


@router.post("/backups", status_code=status.HTTP_201_CREATED)
def create_backup(
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    bdir = _backups_dir()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    zip_path = bdir / f"vaipo_backup_{stamp}.zip"
    db_path = REPO_ROOT / "apps" / "api" / "vaipo.db"

    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        if db_path.exists():
            zf.write(db_path, arcname="vaipo.db")
        for cfg_name in ("app.yaml", "providers.yaml"):
            cfg = REPO_ROOT / "config" / cfg_name
            if cfg.exists():
                zf.write(cfg, arcname=f"config/{cfg_name}")
        storage = get_settings().resolved_storage_root
        for sub in ("subtitles", "projects"):
            sub_dir = storage / sub
            if sub_dir.exists():
                for file in sub_dir.rglob("*"):
                    if file.is_file() and file.suffix.lower() in {".json", ".txt", ".srt"}:
                        zf.write(file, arcname=f"storage/{sub}/{file.relative_to(sub_dir).as_posix()}")

    logger.info(f"Created local backup: {zip_path.name}")
    return {"filename": zip_path.name, "size_bytes": zip_path.stat().st_size}


@router.post("/backups/{filename}/restore")
def restore_backup(
    filename: str,
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    if "/" in filename or "\\" in filename or not filename.endswith(".zip"):
        raise HTTPException(status_code=400, detail="Invalid backup filename.")
    zip_path = _backups_dir() / filename
    if not zip_path.exists():
        raise HTTPException(status_code=404, detail="Backup file not found.")

    with zipfile.ZipFile(zip_path, "r") as zf:
        names = zf.namelist()
        if "vaipo.db" not in names:
            raise HTTPException(status_code=400, detail="Invalid backup archive: missing vaipo.db.")
        db_target = REPO_ROOT / "apps" / "api" / "vaipo.db"
        with zf.open("vaipo.db") as src, open(db_target, "wb") as dst:
            shutil.copyfileobj(src, dst)

    logger.info(f"Restored database from backup: {filename}")
    return {"restored": True, "filename": filename}


@router.delete("/backups/{filename}")
def delete_backup(
    filename: str,
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, bool]:
    if "/" in filename or "\\" in filename or not filename.endswith(".zip"):
        raise HTTPException(status_code=400, detail="Invalid backup filename.")
    zip_path = _backups_dir() / filename
    if not zip_path.exists():
        raise HTTPException(status_code=404, detail="Backup file not found.")
    zip_path.unlink()
    return {"deleted": True}


# ---------------- Diagnostics & Structured Logs ----------------
@router.get("/diagnostics")
async def get_diagnostics(db: Session = Depends(get_db)) -> dict[str, Any]:
    settings = get_settings()
    active_jobs = db.query(ProductionJob).filter(ProductionJob.status != "published").count()
    metrics = collect_system_metrics(active_production_jobs=active_jobs)
    n8n_ok = await n8n_client.check_health()
    ffmpeg_caps = await FFmpegRenderer().check_capabilities()

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "backend": "online",
        "database": "sqlite_ok",
        "n8n": "online" if n8n_ok else "offline",
        "ffmpeg": ffmpeg_caps,
        "tts": {"provider": settings.tts_provider, "voice": settings.tts_default_voice},
        "whisper": {"provider": settings.whisper_provider, "model": settings.whisper_model},
        "hardware": metrics,
        "recent_logs": get_recent_logs(80),
    }
