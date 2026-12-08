from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.models.entities import (
    AgentActivity,
    AgentProfile,
    Conversation,
    Meeting,
    Message,
    ProductionJob,
)
from app.services.collaboration.conversation_manager import (
    get_all_social_states,
    handle_user_chat,
    is_ambient_enabled,
    run_agent_discussion,
    serialize_conversation,
    serialize_message,
    set_ambient_enabled,
)
from app.services.collaboration.meeting_manager import conduct_meeting, serialize_meeting

router = APIRouter(prefix="/api/v1/collaboration", tags=["collaboration"])


class UserChatRequest(BaseModel):
    target_agent_id: str = Field(default="ai-director", min_length=2, max_length=64)
    content: str = Field(min_length=1, max_length=2000)
    related_task_id: str | None = None


class AgentDiscussionRequest(BaseModel):
    sender_id: str = Field(min_length=2, max_length=64)
    receiver_id: str = Field(min_length=2, max_length=64)
    topic: str = Field(min_length=2, max_length=300)
    related_task_id: str | None = None
    source_kind: str = Field(default="ai_discussion", pattern="^(ai_discussion|ambient|user_directed|confirmed_production)$")


class StartMeetingRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    agenda: str = Field(default="Sinkronisasi progres dan kualitas produksi", max_length=1000)
    participant_ids: list[str] = Field(
        default_factory=lambda: ["ai-director", "script-agent", "voice-agent", "video-team", "qa-team"]
    )
    related_task_id: str | None = None
    fast_mode: bool = False


class CollabSettingsUpdate(BaseModel):
    ambient_enabled: bool


@router.get("/profiles")
def list_agent_profiles(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(AgentProfile).order_by(AgentProfile.department, AgentProfile.display_name).all()
    return [
        {
            "id": r.id,
            "agent_id": r.agent_id,
            "display_name": r.display_name,
            "department": r.department,
            "role": r.role,
            "personality_config": json.loads(r.personality_config) if r.personality_config else {},
            "avatar_url": r.avatar_url,
            "is_active": bool(r.is_active),
        }
        for r in rows
    ]


@router.get("/conversations")
def list_conversations(
    conversation_type: str | None = Query(default=None),
    agent_id: str | None = Query(default=None),
    q: str | None = Query(default=None),
    limit: int = Query(default=40, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    query = db.query(Conversation).options(joinedload(Conversation.participants))
    if conversation_type:
        query = query.filter(Conversation.conversation_type == conversation_type)
    if q:
        query = query.filter(Conversation.title.ilike(f"%{q}%"))
    convs = query.order_by(Conversation.updated_at.desc()).limit(limit).all()

    results = []
    for conv in convs:
        if agent_id and agent_id not in {p.agent_id for p in conv.participants}:
            continue
        latest = (
            db.query(Message)
            .filter(Message.conversation_id == conv.id)
            .order_by(Message.created_at.desc())
            .first()
        )
        count = db.query(Message).filter(Message.conversation_id == conv.id).count()
        results.append(serialize_conversation(conv, latest_msg=latest, message_count=count))
    return results


@router.get("/conversations/{conversation_id}/messages")
def list_conversation_messages(
    conversation_id: str,
    limit: int = Query(default=80, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    conv = db.get(Conversation, conversation_id)
    if conv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [serialize_message(m) for m in msgs]


@router.get("/messages")
def search_messages(
    q: str | None = Query(default=None),
    agent_id: str | None = Query(default=None),
    department_id: str | None = Query(default=None),
    source_kind: str | None = Query(default=None),
    limit: int = Query(default=60, ge=1, le=200),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    query = db.query(Message)
    if q:
        query = query.filter(Message.content.ilike(f"%{q}%"))
    if agent_id:
        query = query.filter((Message.sender_id == agent_id) | (Message.receiver_id == agent_id))
    if department_id:
        query = query.filter(Message.department_id == department_id)
    if source_kind:
        query = query.filter(Message.source_kind == source_kind)
    rows = query.order_by(Message.created_at.desc()).limit(limit).all()
    return [serialize_message(m) for m in reversed(rows)]


@router.post("/chat")
async def send_user_chat(payload: UserChatRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    return await handle_user_chat(
        db=db,
        target_agent_id=payload.target_agent_id,
        content=payload.content,
        related_task_id=payload.related_task_id,
    )


@router.post("/discussions")
async def create_agent_discussion(
    payload: AgentDiscussionRequest,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if payload.sender_id == payload.receiver_id:
        raise HTTPException(status_code=400, detail="Sender and receiver must be different agents.")
    return await run_agent_discussion(
        db=db,
        sender_id=payload.sender_id,
        receiver_id=payload.receiver_id,
        topic=payload.topic,
        related_task_id=payload.related_task_id,
        source_kind=payload.source_kind,
    )


@router.get("/meetings")
def list_meetings(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = (
        db.query(Meeting)
        .options(joinedload(Meeting.participants), joinedload(Meeting.action_items))
        .order_by(Meeting.started_at.desc())
        .limit(25)
        .all()
    )
    return [serialize_meeting(m) for m in rows]


@router.post("/meetings/start", status_code=status.HTTP_201_CREATED)
async def start_office_meeting(
    payload: StartMeetingRequest,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return await conduct_meeting(
        db=db,
        title=payload.title,
        agenda=payload.agenda,
        participant_ids=payload.participant_ids,
        related_task_id=payload.related_task_id,
        fast_mode=payload.fast_mode,
    )


@router.get("/meetings/{meeting_id}")
def get_meeting_detail(meeting_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    meeting = (
        db.query(Meeting)
        .options(joinedload(Meeting.participants), joinedload(Meeting.action_items))
        .filter(Meeting.id == meeting_id)
        .first()
    )
    if meeting is None:
        raise HTTPException(status_code=404, detail="Meeting not found.")
    return serialize_meeting(meeting)


@router.get("/activities")
def list_agent_activities(
    agent_id: str | None = Query(default=None),
    limit: int = Query(default=40, ge=1, le=150),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    q = db.query(AgentActivity)
    if agent_id:
        q = q.filter(AgentActivity.agent_id == agent_id)
    rows = q.order_by(AgentActivity.started_at.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "agent_id": r.agent_id,
            "activity_type": r.activity_type,
            "related_task_id": r.related_task_id,
            "description": r.description,
            "started_at": r.started_at.isoformat(),
            "ended_at": r.ended_at.isoformat() if r.ended_at else None,
        }
        for r in rows
    ]


@router.get("/social-states")
def get_social_states() -> dict[str, Any]:
    return {"states": get_all_social_states()}


@router.get("/settings")
def get_collab_settings() -> dict[str, bool]:
    return {"ambient_enabled": is_ambient_enabled()}


@router.put("/settings")
def update_collab_settings(payload: CollabSettingsUpdate) -> dict[str, bool]:
    set_ambient_enabled(payload.ambient_enabled)
    return {"ambient_enabled": is_ambient_enabled()}


@router.post("/ambient/pulse")
async def trigger_ambient_pulse(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Low-frequency work-relevant ambient chatter clearly marked source_kind='ambient'."""
    if not is_ambient_enabled():
        return {"triggered": False, "reason": "Ambient office dialogue is disabled."}

    latest_job = db.query(ProductionJob).order_by(ProductionJob.updated_at.desc()).first()
    pairs = [
        ("script-agent", "subtitle-agent", "penyelarasan panjang kalimat subtitle"),
        ("voice-agent", "script-agent", "pengecekan intonasi pembukaan"),
        ("video-team", "voice-agent", "sinkronisasi ducking BGM & audio"),
        ("youtube-bot", "instagram-bot", "penyelarasan jadwal distribusi lintas platform"),
    ]
    count = db.query(Message).count()
    sender_id, receiver_id, topic = pairs[count % len(pairs)]
    res = await run_agent_discussion(
        db=db,
        sender_id=sender_id,
        receiver_id=receiver_id,
        topic=topic,
        related_task_id=latest_job.id if latest_job else None,
        source_kind="ambient",
    )
    return {"triggered": True, **res}
