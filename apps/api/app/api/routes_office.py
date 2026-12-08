from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_operator
from app.models.entities import Department, OfficeAgent, OperatorUser
from app.schemas.schemas import DepartmentOut, OfficeAgentOut, OfficeAgentUpdate
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/api/v1", tags=["office"])


@router.get("/health")
def health() -> dict[str, object]:
    settings = get_settings()
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "websocket_clients": ws_manager.connection_count,
    }


@router.get("/agents", response_model=list[OfficeAgentOut])
def list_agents(db: Session = Depends(get_db)) -> list[OfficeAgentOut]:
    agents = db.query(OfficeAgent).order_by(OfficeAgent.department, OfficeAgent.name).all()
    return [OfficeAgentOut.from_orm_agent(a) for a in agents]


@router.get("/agents/{agent_id}", response_model=OfficeAgentOut)
def get_agent(agent_id: str, db: Session = Depends(get_db)) -> OfficeAgentOut:
    agent = db.get(OfficeAgent, agent_id)
    if agent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Agent '{agent_id}' not found.")
    return OfficeAgentOut.from_orm_agent(agent)


@router.patch("/agents/{agent_id}", response_model=OfficeAgentOut)
async def update_agent(
    agent_id: str,
    payload: OfficeAgentUpdate,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> OfficeAgentOut:
    agent = db.get(OfficeAgent, agent_id)
    if agent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Agent '{agent_id}' not found.")

    if payload.status is not None:
        agent.status = payload.status
    if payload.current_task is not None:
        agent.current_task = payload.current_task
    if payload.progress is not None:
        agent.progress = payload.progress

    db.commit()
    db.refresh(agent)
    out = OfficeAgentOut.from_orm_agent(agent)
    await ws_manager.broadcast("agent_updated", out.model_dump(mode="json"))
    return out


@router.get("/departments", response_model=list[DepartmentOut])
def list_departments(db: Session = Depends(get_db)) -> list[DepartmentOut]:
    depts = (
        db.query(Department)
        .options(joinedload(Department.agents))
        .order_by(Department.room_code)
        .all()
    )
    return [
        DepartmentOut(
            id=d.id,
            name=d.name,
            room_code=d.room_code,
            description=d.description,
            status=d.status,
            agents=[OfficeAgentOut.from_orm_agent(a) for a in d.agents],
        )
        for d in depts
    ]


@router.get("/departments/{department_id}", response_model=DepartmentOut)
def get_department(department_id: str, db: Session = Depends(get_db)) -> DepartmentOut:
    dept = (
        db.query(Department)
        .options(joinedload(Department.agents))
        .filter(Department.id == department_id)
        .first()
    )
    if dept is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Department '{department_id}' not found.",
        )
    return DepartmentOut(
        id=dept.id,
        name=dept.name,
        room_code=dept.room_code,
        description=dept.description,
        status=dept.status,
        agents=[OfficeAgentOut.from_orm_agent(a) for a in dept.agents],
    )


@router.get("/agents/{agent_id}/tasks")
def get_agent_tasks(agent_id: str, limit: int = 30, db: Session = Depends(get_db)) -> list[dict[str, object]]:
    agent = db.get(OfficeAgent, agent_id)
    if agent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Agent '{agent_id}' not found.")
    from app.models.growth_entities import AgentTask

    rows = (
        db.query(AgentTask)
        .filter(AgentTask.agent_id == agent_id)
        .order_by(AgentTask.created_at.desc())
        .limit(max(1, min(limit, 100)))
        .all()
    )
    return [
        {
            "id": t.id,
            "agent_id": t.agent_id,
            "project_id": t.project_id,
            "task_type": t.task_type,
            "task_status": t.task_status,
            "input_reference": t.input_reference,
            "output_reference": t.output_reference,
            "created_at": t.created_at.isoformat() if t.created_at else None,
            "completed_at": t.completed_at.isoformat() if t.completed_at else None,
        }
        for t in rows
    ]


@router.get("/agents/{agent_id}/conversations")
def get_agent_conversations(agent_id: str, limit: int = 30, db: Session = Depends(get_db)) -> list[dict[str, object]]:
    agent = db.get(OfficeAgent, agent_id)
    if agent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Agent '{agent_id}' not found.")
    from sqlalchemy import or_

    from app.models.entities import Message
    from app.services.collaboration.conversation_manager import serialize_message

    msgs = (
        db.query(Message)
        .filter(or_(Message.sender_id == agent_id, Message.receiver_id == agent_id))
        .order_by(Message.created_at.desc())
        .limit(max(1, min(limit, 100)))
        .all()
    )
    return [serialize_message(m) for m in reversed(msgs)]
