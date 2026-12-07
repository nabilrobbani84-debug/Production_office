from __future__ import annotations

import json
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

AgentStatus = Literal["active", "idle", "offline", "processing", "error"]
AspectRatio = Literal["9:16", "16:9", "1:1"]
PlatformName = Literal["youtube", "tiktok", "instagram", "facebook"]


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str


class OperatorInfo(BaseModel):
    id: str
    username: str
    role: str


class OfficeAgentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    role: str
    department: str
    status: str
    current_task: str | None = None
    progress: float = 0.0
    position: list[float]
    updated_at: datetime

    @classmethod
    def from_orm_agent(cls, agent: Any) -> "OfficeAgentOut":
        return cls(
            id=agent.id,
            name=agent.name,
            role=agent.role,
            department=agent.department,
            status=agent.status,
            current_task=agent.current_task,
            progress=agent.progress,
            position=[agent.position_x, agent.position_y, agent.position_z],
            updated_at=agent.updated_at,
        )


class OfficeAgentUpdate(BaseModel):
    status: AgentStatus | None = None
    current_task: str | None = Field(default=None, max_length=256)
    progress: float | None = Field(default=None, ge=0.0, le=100.0)


class DepartmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    room_code: str
    description: str
    status: str
    agents: list[OfficeAgentOut] = []


class ProductionAssetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    job_id: str
    asset_type: str
    file_path: str
    mime_type: str
    file_size: int
    created_at: datetime


class ApprovalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    job_id: str
    approval_type: str
    status: str
    notes: str | None = None
    requested_by: str
    decided_by: str | None = None
    requested_at: datetime
    approved_at: datetime | None = None
    rejected_at: datetime | None = None


class ProductionJobCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=2000)
    script: str = Field(default="", max_length=10000)
    target_platforms: list[PlatformName] = Field(default_factory=lambda: ["youtube"])
    aspect_ratio: AspectRatio = "9:16"
    duration_seconds: int = Field(default=8, ge=4, le=180)
    auto_start: bool = False

    @field_validator("target_platforms")
    @classmethod
    def validate_platforms(cls, value: list[PlatformName]) -> list[PlatformName]:
        if not value:
            return ["youtube"]
        return list(dict.fromkeys(value))


class ProductionJobOut(BaseModel):
    id: str
    title: str
    description: str
    script: str
    status: str
    production_stage: str
    target_platforms: list[str]
    aspect_ratio: str
    duration_seconds: int
    progress: float
    qa_report: dict[str, Any] | None = None
    error_message: str | None = None
    regenerate_count: int = 0
    created_at: datetime
    updated_at: datetime
    started_at: datetime | None = None
    completed_at: datetime | None = None
    assets: list[ProductionAssetOut] = []
    approvals: list[ApprovalOut] = []

    @classmethod
    def from_orm_job(cls, job: Any) -> "ProductionJobOut":
        try:
            platforms = json.loads(job.target_platforms) if job.target_platforms else []
        except json.JSONDecodeError:
            platforms = [p.strip() for p in job.target_platforms.split(",") if p.strip()]

        qa_report = None
        if job.qa_report:
            try:
                qa_report = json.loads(job.qa_report)
            except json.JSONDecodeError:
                qa_report = {"raw": job.qa_report}

        return cls(
            id=job.id,
            title=job.title,
            description=job.description,
            script=job.script,
            status=job.status,
            production_stage=job.production_stage,
            target_platforms=platforms,
            aspect_ratio=job.aspect_ratio,
            duration_seconds=job.duration_seconds,
            progress=job.progress,
            qa_report=qa_report,
            error_message=job.error_message,
            regenerate_count=job.regenerate_count,
            created_at=job.created_at,
            updated_at=job.updated_at,
            started_at=job.started_at,
            completed_at=job.completed_at,
            assets=[ProductionAssetOut.model_validate(a) for a in (job.assets or [])],
            approvals=[ApprovalOut.model_validate(ap) for ap in (job.approvals or [])],
        )


class QARequestPayload(BaseModel):
    source: str = Field(default="virtual-office", max_length=64)
    department: str = Field(default="qa", max_length=64)
    notes: str | None = Field(default=None, max_length=1000)


class QADecisionPayload(BaseModel):
    notes: str | None = Field(default=None, max_length=1000)


class DistributionAccountOut(BaseModel):
    platform: str
    adapter: str
    profile_initialized: bool
    auth_status: str
    uploader_mode: str
    notes: str


class DistributionJobCreate(BaseModel):
    production_job_id: str
    platform: PlatformName
    scheduled_at: datetime | None = None


class DistributionJobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    production_job_id: str
    platform: str
    status: str
    scheduled_at: datetime | None = None
    uploaded_at: datetime | None = None
    platform_post_id: str | None = None
    error_message: str | None = None
    created_at: datetime
    updated_at: datetime


class N8NWebhookPayload(BaseModel):
    event: str = Field(min_length=1, max_length=64)
    job_id: str | None = None
    status: str | None = None
    production_stage: str | None = None
    progress: float | None = Field(default=None, ge=0.0, le=100.0)
    agent_id: str | None = None
    agent_status: AgentStatus | None = None
    current_task: str | None = None
    error_message: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
