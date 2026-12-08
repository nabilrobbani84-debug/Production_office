from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import joinedload

from app.api.routes_auth import router as auth_router
from app.api.routes_collaboration import router as collaboration_router
from app.api.routes_distribution import router as distribution_router
from app.api.routes_growth import router as growth_router
from app.api.routes_office import router as office_router
from app.api.routes_personal import router as personal_router
from app.api.routes_production import router as production_router
from app.api.routes_system import router as system_router
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.logging_config import setup_structured_logging
from app.core.seed import seed_initial_data
from app.models import growth_entities as _growth_entities  # noqa: F401
from app.models.entities import OfficeAgent, ProductionJob
from app.schemas.schemas import OfficeAgentOut, ProductionJobOut
from app.websocket.manager import ws_manager


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    settings.ensure_storage_dirs()
    logger = setup_structured_logging()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
        # Durable job recovery: mark any mid-flight jobs interrupted by a prior shutdown/crash
        interrupted_stages = [
            "planning",
            "script_generation",
            "video_generation",
            "voice_generation",
            "subtitle_generation",
            "rendering",
            "uploading",
        ]
        interrupted = db.query(ProductionJob).filter(ProductionJob.status.in_(interrupted_stages)).all()
        for job in interrupted:
            job.status = "failed"
            job.error_message = (
                f"Interrupted during '{job.production_stage}' when backend stopped. "
                "Click Start/Regenerate to resume safely."
            )
        if interrupted:
            db.commit()
            logger.warning(f"Recovered {len(interrupted)} interrupted job(s) on startup.")
    finally:
        db.close()
    logger.info("Virtual AI Production Office backend started.")
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="Backend API for the Virtual AI Production Office — interactive 3D studio + zero-budget local AI video production pipeline.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth_router)
    app.include_router(office_router)
    app.include_router(collaboration_router)
    app.include_router(growth_router)
    app.include_router(personal_router)
    app.include_router(production_router)
    app.include_router(distribution_router)
    app.include_router(system_router)

    @app.websocket("/ws/office")
    async def office_websocket(websocket: WebSocket) -> None:
        await ws_manager.connect(websocket)
        # Send immediate office snapshot on connect
        db = SessionLocal()
        try:
            agents = db.query(OfficeAgent).all()
            jobs = (
                db.query(ProductionJob)
                .options(joinedload(ProductionJob.assets), joinedload(ProductionJob.approvals))
                .order_by(ProductionJob.created_at.desc())
                .limit(20)
                .all()
            )
            from app.models.entities import Message
            from app.services.collaboration.conversation_manager import (
                get_all_social_states,
                serialize_message,
            )

            recent_msgs = db.query(Message).order_by(Message.created_at.desc()).limit(30).all()
            await websocket.send_json(
                {
                    "type": "office_snapshot",
                    "payload": {
                        "agents": [OfficeAgentOut.from_orm_agent(a).model_dump(mode="json") for a in agents],
                        "jobs": [ProductionJobOut.from_orm_job(j).model_dump(mode="json") for j in jobs],
                        "messages": [serialize_message(m) for m in reversed(recent_msgs)],
                        "social_states": get_all_social_states(),
                    },
                }
            )
        finally:
            db.close()

        try:
            while True:
                data = await websocket.receive_text()
                if data.strip().lower() == "ping":
                    await websocket.send_json({"type": "pong", "payload": {}})
        except WebSocketDisconnect:
            await ws_manager.disconnect(websocket)
        except Exception:
            await ws_manager.disconnect(websocket)

    return app


app = create_app()
