from __future__ import annotations

import asyncio
import json
import time
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.entities import (
    AgentActivity,
    Conversation,
    ConversationParticipant,
    DistributionJob,
    Message,
    OfficeAgent,
    ProductionJob,
)
from app.services.collaboration.agent_registry import get_persona
from app.websocket.manager import ws_manager

MESSAGE_TYPES = {
    "general",
    "work_discussion",
    "task_assignment",
    "progress_update",
    "request_for_assistance",
    "question",
    "answer",
    "feedback",
    "revision_request",
    "approval_request",
    "approval_response",
    "problem_notification",
    "completion_notification",
    "production_announcement",
}

# Event deduplication cache: dedup_key -> monotonic timestamp
_dedup_cache: dict[str, float] = {}
_ambient_enabled: bool = True

# Live social states tracked in memory for instant 3D snapshot synchronization
_agent_social_states: dict[str, dict[str, Any]] = {}


def is_ambient_enabled() -> bool:
    return _ambient_enabled


def set_ambient_enabled(enabled: bool) -> None:
    global _ambient_enabled
    _ambient_enabled = bool(enabled)


def get_all_social_states() -> dict[str, dict[str, Any]]:
    return dict(_agent_social_states)


def _should_skip_duplicate(dedup_key: str | None, window_seconds: float = 12.0) -> bool:
    if not dedup_key:
        return False
    now = time.monotonic()
    # Prune old keys
    expired = [k for k, ts in _dedup_cache.items() if now - ts > 60.0]
    for k in expired:
        _dedup_cache.pop(k, None)
    last = _dedup_cache.get(dedup_key)
    if last is not None and (now - last) < window_seconds:
        return True
    _dedup_cache[dedup_key] = now
    return False


def serialize_message(msg: Message) -> dict[str, Any]:
    sender_info = (
        {"display_name": "Anda (Operator)", "department": "director", "color": "#fbbf24"}
        if msg.sender_id == "user"
        else get_persona(msg.sender_id)
    )
    receiver_info = (
        get_persona(msg.receiver_id)
        if msg.receiver_id and msg.receiver_id not in {"all", "user"}
        else None
    )
    return {
        "id": msg.id,
        "conversation_id": msg.conversation_id,
        "sender_id": msg.sender_id,
        "sender_name": sender_info["display_name"],
        "sender_color": sender_info.get("color", "#38bdf8"),
        "receiver_id": msg.receiver_id,
        "receiver_name": receiver_info["display_name"] if receiver_info else msg.receiver_id,
        "department_id": msg.department_id or sender_info.get("department"),
        "message_type": msg.message_type,
        "content": msg.content,
        "related_task_id": msg.related_task_id,
        "context_ref": msg.context_ref,
        "status": msg.status,
        "priority": msg.priority,
        "source_kind": msg.source_kind,
        "created_at": msg.created_at.isoformat(),
    }


def serialize_conversation(conv: Conversation, latest_msg: Message | None = None, message_count: int = 0) -> dict[str, Any]:
    return {
        "id": conv.id,
        "conversation_type": conv.conversation_type,
        "title": conv.title,
        "related_task_id": conv.related_task_id,
        "source_kind": conv.source_kind,
        "participants": [p.agent_id for p in (conv.participants or [])],
        "message_count": message_count,
        "last_message": serialize_message(latest_msg) if latest_msg else None,
        "created_at": conv.created_at.isoformat(),
        "updated_at": conv.updated_at.isoformat(),
    }


async def set_agent_social_state(
    agent_id: str,
    social_state: str,
    target_agent_id: str | None = None,
    target_position: list[float] | None = None,
    speech_text: str | None = None,
    conversation_id: str | None = None,
    source_kind: str = "confirmed_production",
    ws_event: str | None = None,
) -> None:
    payload: dict[str, Any] = {
        "agent_id": agent_id,
        "social_state": social_state,
        "target_agent_id": target_agent_id,
        "target_position": target_position,
        "speech_text": speech_text,
        "conversation_id": conversation_id,
        "source_kind": source_kind,
    }
    _agent_social_states[agent_id] = payload
    event_name = ws_event or (
        "AGENT_TALKING"
        if social_state in {"TALKING", "PRESENTING"}
        else "AGENT_LISTENING"
        if social_state == "LISTENING"
        else "AGENT_TYPING"
        if social_state == "TYPING"
        else "AGENT_SOCIAL_STATE"
    )
    await ws_manager.broadcast(event_name, payload)


def get_or_create_conversation(
    db: Session,
    title: str,
    conversation_type: str = "team",
    participant_ids: list[str] | None = None,
    related_task_id: str | None = None,
    source_kind: str = "confirmed_production",
) -> Conversation:
    q = db.query(Conversation).filter(Conversation.conversation_type == conversation_type)
    if related_task_id:
        existing = q.filter(Conversation.related_task_id == related_task_id).first()
    else:
        existing = q.filter(Conversation.title == title).first()

    if existing is not None:
        existing_ids = {p.agent_id for p in existing.participants}
        for pid in participant_ids or []:
            if pid not in existing_ids:
                db.add(ConversationParticipant(conversation_id=existing.id, agent_id=pid))
        db.commit()
        db.refresh(existing)
        return existing

    conv = Conversation(
        conversation_type=conversation_type,
        title=title,
        related_task_id=related_task_id,
        source_kind=source_kind,
    )
    db.add(conv)
    db.flush()
    for pid in dict.fromkeys(participant_ids or []):
        db.add(ConversationParticipant(conversation_id=conv.id, agent_id=pid))
    db.commit()
    db.refresh(conv)
    return conv


async def post_message(
    db: Session,
    conversation: Conversation,
    sender_id: str,
    content: str,
    receiver_id: str | None = None,
    message_type: str = "work_discussion",
    related_task_id: str | None = None,
    context_ref: str | None = None,
    priority: str = "normal",
    source_kind: str = "confirmed_production",
    dedup_key: str | None = None,
    animate_3d: bool = True,
) -> dict[str, Any] | None:
    if _should_skip_duplicate(dedup_key):
        return None

    mtype = message_type if message_type in MESSAGE_TYPES else "work_discussion"
    persona = get_persona(sender_id) if sender_id != "user" else {"department": "director"}

    if animate_3d and sender_id != "user":
        await set_agent_social_state(
            sender_id,
            "TYPING",
            target_agent_id=receiver_id,
            conversation_id=conversation.id,
            source_kind=source_kind,
            ws_event="AGENT_TYPING",
        )
        await asyncio.sleep(0.18)

    msg = Message(
        conversation_id=conversation.id,
        sender_id=sender_id,
        receiver_id=receiver_id,
        department_id=persona.get("department"),
        message_type=mtype,
        content=content.strip(),
        related_task_id=related_task_id or conversation.related_task_id,
        context_ref=context_ref,
        status="delivered",
        priority=priority,
        source_kind=source_kind,
    )
    db.add(msg)
    conversation.updated_at = datetime.now(timezone.utc)

    # Record activity log for real agents
    if sender_id != "user":
        db.add(
            AgentActivity(
                agent_id=sender_id,
                activity_type="TALKING" if receiver_id else "ANNOUNCEMENT",
                related_task_id=msg.related_task_id,
                description=content[:180],
            )
        )

    db.commit()
    db.refresh(msg)
    serialized = serialize_message(msg)

    await ws_manager.broadcast("AGENT_MESSAGE_SENT", serialized)
    if receiver_id and receiver_id not in {"all", "user"}:
        await ws_manager.broadcast("AGENT_MESSAGE_RECEIVED", serialized)

    if animate_3d and sender_id != "user":
        await set_agent_social_state(
            sender_id,
            "TALKING",
            target_agent_id=receiver_id,
            speech_text=content.strip(),
            conversation_id=conversation.id,
            source_kind=source_kind,
            ws_event="AGENT_TALKING",
        )
        if receiver_id and receiver_id not in {"all", "user"}:
            await set_agent_social_state(
                receiver_id,
                "LISTENING",
                target_agent_id=sender_id,
                conversation_id=conversation.id,
                source_kind=source_kind,
                ws_event="AGENT_LISTENING",
            )

    return serialized


# ---------------- Context-Aware Pipeline Event Hooks ----------------
async def emit_pipeline_briefing(job_id: str, job_title: str) -> None:
    db = SessionLocal()
    try:
        conv = get_or_create_conversation(
            db,
            title=f"Produksi: {job_title}",
            conversation_type="task",
            participant_ids=["ai-director", "script-agent", "voice-agent", "subtitle-agent", "video-team", "qa-team"],
            related_task_id=job_id,
            source_kind="confirmed_production",
        )
        await ws_manager.broadcast("TASK_DISCUSSION_STARTED", {"conversation_id": conv.id, "job_id": job_id, "title": job_title})
        await post_message(
            db,
            conv,
            sender_id="ai-director",
            receiver_id="script-agent",
            message_type="task_assignment",
            content=f"Tim, kita memulai produksi baru \"{job_title}\". Script Agent, silakan susun konsep dan draft naskah terlebih dahulu.",
            related_task_id=job_id,
            context_ref="stage:planning",
            priority="high",
            dedup_key=f"brief:{job_id}",
        )
        await post_message(
            db,
            conv,
            sender_id="script-agent",
            receiver_id="ai-director",
            message_type="progress_update",
            content=f"Siap AI Director. Saya mulai merancang hook dan draft naskah untuk \"{job_title}\".",
            related_task_id=job_id,
            context_ref="stage:script_generation",
            dedup_key=f"brief_ack:{job_id}",
        )
    finally:
        db.close()


async def emit_script_completed(job_id: str, job_title: str, word_count: int) -> None:
    db = SessionLocal()
    try:
        conv = get_or_create_conversation(
            db,
            title=f"Produksi: {job_title}",
            conversation_type="task",
            participant_ids=["script-agent", "voice-agent", "subtitle-agent"],
            related_task_id=job_id,
            source_kind="confirmed_production",
        )
        await post_message(
            db,
            conv,
            sender_id="script-agent",
            receiver_id="voice-agent",
            message_type="feedback",
            content=f"Voice Agent, draft naskah \"{job_title}\" ({word_count} kata) sudah selesai. Mohon pastikan ritme kalimatnya nyaman untuk voice-over.",
            related_task_id=job_id,
            context_ref="event:SCRIPT_COMPLETED",
            dedup_key=f"script_done:{job_id}",
        )
        await post_message(
            db,
            conv,
            sender_id="voice-agent",
            receiver_id="script-agent",
            message_type="answer",
            content="Naskah sudah saya cek, strukturnya jelas dan natural. Saya lanjutkan proses sintesis voice-over sekarang.",
            related_task_id=job_id,
            context_ref="stage:voice_generation",
            dedup_key=f"voice_ack:{job_id}",
        )
    finally:
        db.close()


async def emit_voice_and_subtitle_handoff(job_id: str, job_title: str) -> None:
    db = SessionLocal()
    try:
        conv = get_or_create_conversation(
            db,
            title=f"Produksi: {job_title}",
            conversation_type="task",
            participant_ids=["voice-agent", "subtitle-agent", "video-team"],
            related_task_id=job_id,
            source_kind="confirmed_production",
        )
        await post_message(
            db,
            conv,
            sender_id="voice-agent",
            receiver_id="video-team",
            message_type="completion_notification",
            content=f"Video Team, file voice-over untuk \"{job_title}\" sudah siap. Subtitle Agent juga sudah menerima audio untuk sinkronisasi SRT.",
            related_task_id=job_id,
            context_ref="event:VOICE_COMPLETED",
            dedup_key=f"voice_done:{job_id}",
        )
        await post_message(
            db,
            conv,
            sender_id="subtitle-agent",
            receiver_id="video-team",
            message_type="completion_notification",
            content="File subtitle SRT sudah tersinkronisasi dengan timing audio. Silakan gabungkan ke timeline FFmpeg.",
            related_task_id=job_id,
            context_ref="event:SUBTITLE_COMPLETED",
            dedup_key=f"sub_done:{job_id}",
        )
    finally:
        db.close()


async def emit_render_ready_for_qa(job_id: str, job_title: str, qa_passed: bool, errors: list[str]) -> None:
    db = SessionLocal()
    try:
        conv = get_or_create_conversation(
            db,
            title=f"Produksi: {job_title}",
            conversation_type="task",
            participant_ids=["video-team", "qa-team", "ai-director"],
            related_task_id=job_id,
            source_kind="confirmed_production",
        )
        await post_message(
            db,
            conv,
            sender_id="video-team",
            receiver_id="qa-team",
            message_type="approval_request",
            content=f"QA Team, video final \"{job_title}\" sudah selesai dirender. Mohon lakukan pemeriksaan kualitas audio, resolusi, dan subtitle.",
            related_task_id=job_id,
            context_ref="event:RENDER_COMPLETED",
            dedup_key=f"render_done:{job_id}",
        )
        if qa_passed:
            await post_message(
                db,
                conv,
                sender_id="qa-team",
                receiver_id="ai-director",
                message_type="approval_response",
                content=f"AI Director, pemeriksaan FFprobe dan SRT untuk \"{job_title}\" lulus semua kriteria. Siap menunggu persetujuan manusia di Komputer QA.",
                related_task_id=job_id,
                context_ref="event:QA_PASSED",
                priority="high",
                dedup_key=f"qa_pass:{job_id}",
            )
            await ws_manager.broadcast("TASK_COMPLETED", {"job_id": job_id, "stage": "qa_pending"})
        else:
            err_summary = "; ".join(errors[:2]) or "temuan validasi media"
            await ws_manager.broadcast(
                "QA_REVISION_REQUESTED",
                {"job_id": job_id, "errors": errors, "responsible_agent": "video-team"},
            )
            await post_message(
                db,
                conv,
                sender_id="qa-team",
                receiver_id="video-team",
                message_type="revision_request",
                content=f"Video Team, hasil pemeriksaan \"{job_title}\" belum lulus QA ({err_summary}). Mohon lakukan revisi sebelum masuk persetujuan.",
                related_task_id=job_id,
                context_ref="event:QA_REVISION_REQUESTED",
                priority="high",
                dedup_key=f"qa_fail:{job_id}",
            )
    finally:
        db.close()


async def emit_qa_decision(job_id: str, job_title: str, approved: bool, platforms: list[str], notes: str | None = None) -> None:
    db = SessionLocal()
    try:
        conv = get_or_create_conversation(
            db,
            title=f"Produksi: {job_title}",
            conversation_type="task",
            participant_ids=["qa-team", "ai-director", "video-team", "youtube-bot", "instagram-bot", "tiktok-bot"],
            related_task_id=job_id,
            source_kind="confirmed_production",
        )
        if approved:
            plat_str = ", ".join(p.title() for p in platforms)
            await post_message(
                db,
                conv,
                sender_id="ai-director",
                receiver_id="youtube-bot",
                message_type="task_assignment",
                content=f"Persetujuan manusia diterima untuk \"{job_title}\". Tim Distribusi ({plat_str}), silakan siapkan metadata dan antrean unggah.",
                related_task_id=job_id,
                context_ref="event:QA_APPROVED",
                priority="high",
                dedup_key=f"approved_dir:{job_id}",
            )
            if "youtube" in platforms:
                await post_message(
                    db,
                    conv,
                    sender_id="youtube-bot",
                    receiver_id="ai-director",
                    message_type="progress_update",
                    content=f"Siap AI Director. Metadata YouTube untuk \"{job_title}\" masuk antrean distribusi dan menunggu konfirmasi unggah.",
                    related_task_id=job_id,
                    dedup_key=f"approved_yt:{job_id}",
                )
            if "instagram" in platforms or "tiktok" in platforms:
                bot = "instagram-bot" if "instagram" in platforms else "tiktok-bot"
                await post_message(
                    db,
                    conv,
                    sender_id=bot,
                    receiver_id="youtube-bot",
                    message_type="work_discussion",
                    content=f"YouTube Bot, paket vertikal untuk \"{job_title}\" sudah masuk antrean. Mari kita selaraskan jadwal publikasinya.",
                    related_task_id=job_id,
                    dedup_key=f"approved_social:{job_id}",
                )
        else:
            reason = notes or "membutuhkan revisi tambahan sesuai catatan reviewer"
            await ws_manager.broadcast(
                "QA_REVISION_REQUESTED",
                {"job_id": job_id, "notes": reason, "responsible_agent": "video-team"},
            )
            await post_message(
                db,
                conv,
                sender_id="qa-team",
                receiver_id="video-team",
                message_type="revision_request",
                content=f"Video Team, \"{job_title}\" ditolak pada tahap persetujuan ({reason}). Mohon siapkan regenerasi setelah perbaikan.",
                related_task_id=job_id,
                context_ref="event:QA_REJECTED",
                priority="high",
                dedup_key=f"rejected:{job_id}",
            )
            await post_message(
                db,
                conv,
                sender_id="video-team",
                receiver_id="qa-team",
                message_type="answer",
                content="Baik QA Team, catatan revisi sudah kami terima dan siap dijalankan ulang saat diminta.",
                related_task_id=job_id,
                dedup_key=f"rejected_ack:{job_id}",
            )
    finally:
        db.close()


# ---------------- Cross-Agent Collaborative Discussion ----------------
async def run_agent_discussion(
    db: Session,
    sender_id: str,
    receiver_id: str,
    topic: str,
    related_task_id: str | None = None,
    source_kind: str = "ai_discussion",
) -> dict[str, Any]:
    job = db.get(ProductionJob, related_task_id) if related_task_id else (
        db.query(ProductionJob).order_by(ProductionJob.updated_at.desc()).first()
    )
    job_label = f"\"{job.title}\" (status: {job.status})" if job else "antrean produksi saat ini"
    sender_p = get_persona(sender_id)
    receiver_p = get_persona(receiver_id)

    conv = get_or_create_conversation(
        db,
        title=f"Diskusi: {sender_p['display_name']} & {receiver_p['display_name']}",
        conversation_type="department" if sender_p["department"] == receiver_p["department"] else "team",
        participant_ids=[sender_id, receiver_id],
        related_task_id=job.id if job else related_task_id,
        source_kind=source_kind,
    )

    await ws_manager.broadcast(
        "AGENT_DISCUSSION_STARTED",
        {
            "conversation_id": conv.id,
            "sender_id": sender_id,
            "receiver_id": receiver_id,
            "topic": topic,
            "related_task_id": job.id if job else None,
        },
    )

    # Craft role-accurate Indonesian dialogue grounded in actual DB job context
    pair = (sender_id, receiver_id)
    if pair == ("script-agent", "subtitle-agent"):
        m1 = f"Subtitle Agent, terkait {job_label} — apakah pembagian segmen kalimat pada topik \"{topic}\" sudah ideal untuk timing caption?"
        m2 = f"Script Agent, saya sudah memeriksa strukturnya. Pemenggalan per 6–8 kata akan membuat subtitle lebih nyaman dibaca saat dirender."
        mtype1, mtype2 = "request_for_assistance", "feedback"
    elif pair == ("voice-agent", "script-agent"):
        m1 = f"Script Agent, untuk {job_label} ({topic}), saya sarankan mempersingkat kalimat pembuka agar intonasi voice-over terdengar lebih natural."
        m2 = "Terima kasih masukannya, Voice Agent. Saya catat agar kalimat hook lebih padat dan mudah diucapkan."
        mtype1, mtype2 = "feedback", "answer"
    elif pair == ("video-team", "voice-agent"):
        has_voice = bool(job and any(a.asset_type == "voice_audio" for a in job.assets))
        m1 = f"Voice Agent, bagaimana kesiapan file audio untuk {job_label}? Kami perlu sinkronisasi ducking BGM di timeline."
        m2 = (
            "File WAV voice-over sudah tersimpan dan siap ditarik ke timeline FFmpeg, Video Team."
            if has_voice
            else "Audio belum selesai dirender untuk job ini; begitu tahap voice_generation tuntas akan langsung saya kirimkan."
        )
        mtype1, mtype2 = "question", "answer"
    elif pair == ("qa-team", "video-team"):
        qa_info = json.loads(job.qa_report) if (job and job.qa_report) else None
        if qa_info and not qa_info.get("passed"):
            issues = ", ".join(qa_info.get("errors", [])[:2]) or "temuan validasi"
            m1 = f"Video Team, pada {job_label} ditemukan isu QA ({issues}). Mohon periksa sebelum kita ajukan ke persetujuan."
        else:
            m1 = f"Video Team, untuk {job_label} ({topic}), mohon pastikan sinkronisasi subtitle awal dan level audio tidak terlalu rendah."
        m2 = "Siap QA Team, kami periksa parameter FFmpeg dan timing subtitle sesuai standar QA."
        mtype1, mtype2 = "revision_request", "answer"
    elif pair in {("youtube-bot", "instagram-bot"), ("instagram-bot", "youtube-bot")}:
        m1 = f"{receiver_p['display_name']}, untuk {job_label}, mari kita selaraskan jadwal publikasi begitu status persetujuan manusia dikonfirmasi."
        m2 = f"Setuju {sender_p['display_name']}. Format rasio dan metadata masing-masing platform akan kita jaga konsisten tanpa melewati gerbang approval."
        mtype1, mtype2 = "work_discussion", "answer"
    else:
        m1 = f"{receiver_p['display_name']}, mohon koordinasi terkait \"{topic}\" pada {job_label}."
        m2 = f"Siap {sender_p['display_name']}, saya pantau sesuai peran {receiver_p['role']} dan akan segera melaporkan progres aktualnya."
        mtype1, mtype2 = "work_discussion", "answer"

    msg1 = await post_message(
        db,
        conv,
        sender_id=sender_id,
        receiver_id=receiver_id,
        message_type=mtype1,
        content=m1,
        related_task_id=job.id if job else None,
        context_ref=topic[:120],
        source_kind=source_kind,
    )
    msg2 = await post_message(
        db,
        conv,
        sender_id=receiver_id,
        receiver_id=sender_id,
        message_type=mtype2,
        content=m2,
        related_task_id=job.id if job else None,
        context_ref=topic[:120],
        source_kind=source_kind,
    )

    await ws_manager.broadcast(
        "AGENT_DISCUSSION_ENDED",
        {"conversation_id": conv.id, "sender_id": sender_id, "receiver_id": receiver_id},
    )
    return {
        "conversation": serialize_conversation(conv, latest_msg=None, message_count=2),
        "messages": [m for m in (msg1, msg2) if m],
    }


# ---------------- Direct User-to-Agent Intelligent Response ----------------
async def handle_user_chat(
    db: Session,
    target_agent_id: str,
    content: str,
    related_task_id: str | None = None,
) -> dict[str, Any]:
    target = db.get(OfficeAgent, target_agent_id)
    if target is None:
        target_agent_id = "ai-director"
        target = db.get(OfficeAgent, "ai-director")

    persona = get_persona(target_agent_id)
    conv = get_or_create_conversation(
        db,
        title=f"Direct: Operator & {persona['display_name']}",
        conversation_type="direct",
        participant_ids=["user", target_agent_id],
        related_task_id=related_task_id,
        source_kind="user_directed",
    )

    user_msg = await post_message(
        db,
        conv,
        sender_id="user",
        receiver_id=target_agent_id,
        message_type="question" if "?" in content else "task_assignment",
        content=content,
        related_task_id=related_task_id,
        source_kind="user_directed",
        animate_3d=False,
    )

    # Read ACTUAL database facts so agents NEVER fabricate status!
    jobs = db.query(ProductionJob).order_by(ProductionJob.updated_at.desc()).limit(10).all()
    latest_job = db.get(ProductionJob, related_task_id) if related_task_id else (jobs[0] if jobs else None)
    dist_jobs = db.query(DistributionJob).order_by(DistributionJob.updated_at.desc()).limit(10).all()

    lower = content.lower()
    triggered_followup: dict[str, Any] | None = None

    if not jobs:
        reply = (
            f"Saat ini belum ada proyek produksi di database, sehingga progres video belum tersedia. "
            f"Silakan buat proyek melalui tombol '+ New Job' agar saya ({persona['display_name']}) dan tim bisa mulai bekerja."
        )
    elif target_agent_id == "ai-director":
        pending_qa = [j for j in jobs if j.status == "qa_pending"]
        approved = [j for j in jobs if j.status == "approved"]
        running = [j for j in jobs if j.status in {"planning", "script_generation", "video_generation", "voice_generation", "subtitle_generation", "rendering"}]
        reply = (
            f"Laporan aktual produksi saat ini: tercatat {len(jobs)} proyek. "
            f"Proyek terbaru \"{latest_job.title}\" berada di tahap `{latest_job.production_stage}` ({int(latest_job.progress)}%). "
            f"Ringkasan antrean: {len(running)} sedang berjalan, {len(pending_qa)} menunggu persetujuan QA, dan {len(approved)} sudah disetujui."
        )
        if any(k in lower for k in ("diskusi", "koordinasi", "bantu", "subtitle", "voice")):
            triggered_followup = await run_agent_discussion(
                db,
                sender_id="script-agent",
                receiver_id="subtitle-agent",
                topic=content[:100],
                related_task_id=latest_job.id,
                source_kind="user_directed",
            )
            reply += " Saya juga sudah meminta Script Agent dan Subtitle Agent langsung berkoordinasi."
    elif target_agent_id == "qa-team":
        qa_data = json.loads(latest_job.qa_report) if (latest_job and latest_job.qa_report) else None
        if qa_data:
            verdict = "LULUS seluruh cek FFprobe/SRT" if qa_data.get("passed") else f"BELUM LULUS ({len(qa_data.get('errors', []))} temuan)"
            reply = (
                f"Status QA aktual untuk \"{latest_job.title}\": {verdict}. "
                f"Keputusan akhir tetap menunggu persetujuan manusia di Komputer QA (status job: `{latest_job.status}`)."
            )
        else:
            reply = f"Belum ada laporan pemeriksaan QA untuk \"{latest_job.title}\" (tahap saat ini: `{latest_job.production_stage}`)."
    elif target_agent_id == "script-agent":
        has_script = bool(latest_job and latest_job.script.strip())
        reply = (
            f"Naskah untuk \"{latest_job.title}\" sudah tersedia ({len(latest_job.script.split())} kata). "
            f"Jika Anda ingin revisi gaya bahasa atau hook, beri tahu arahan spesifiknya."
            if has_script
            else f"Draft naskah untuk \"{latest_job.title}\" belum dibuat (status: `{latest_job.status}`)."
        )
    elif target_agent_id == "voice-agent":
        has_wav = bool(latest_job and any(a.asset_type == "voice_audio" for a in latest_job.assets))
        reply = (
            f"Audio voice-over untuk \"{latest_job.title}\" sudah tersedia di penyimpanan lokal."
            if has_wav
            else f"Voice-over untuk \"{latest_job.title}\" belum dihasilkan (tahap saat ini: `{latest_job.production_stage}`)."
        )
    elif target_agent_id == "subtitle-agent":
        has_srt = bool(latest_job and any(a.asset_type == "subtitles" for a in latest_job.assets))
        reply = (
            f"File subtitle SRT untuk \"{latest_job.title}\" sudah selesai dan tervalidasi."
            if has_srt
            else f"Subtitle SRT untuk \"{latest_job.title}\" belum tersedia; saya siap memproses setelah audio selesai."
        )
    elif target_agent_id in {"video-team", "muse-ai"}:
        has_final = bool(latest_job and any(a.asset_type == "final_video" for a in latest_job.assets))
        reply = (
            f"Video final \"{latest_job.title}\" ({latest_job.aspect_ratio}) sudah dirender FFmpeg dan siap ditinjau QA."
            if has_final
            else f"Render final untuk \"{latest_job.title}\" belum selesai (tahap aktual: `{latest_job.production_stage}`)."
        )
    else:
        plat = target_agent_id.replace("-bot", "")
        plat_jobs = [d for d in dist_jobs if d.platform == plat]
        if plat_jobs:
            reply = (
                f"Status distribusi {plat.title()}: terdapat {len(plat_jobs)} antrean, terbaru berstatus `{plat_jobs[0].status}`. "
                f"Publikasi tidak akan melewati persetujuan manusia."
            )
        else:
            reply = f"Belum ada antrean unggah untuk {plat.title()}. Konten baru dapat masuk distribusi setelah disetujui pada tahap QA."

    reply_msg = await post_message(
        db,
        conv,
        sender_id=target_agent_id,
        receiver_id="user",
        message_type="answer",
        content=reply,
        related_task_id=latest_job.id if latest_job else None,
        source_kind="user_directed",
    )

    return {
        "conversation_id": conv.id,
        "user_message": user_msg,
        "agent_reply": reply_msg,
        "followup_discussion": triggered_followup,
    }
