from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session, joinedload

from app.models.entities import (
    Meeting,
    MeetingActionItem,
    MeetingParticipant,
    OfficeAgent,
    ProductionJob,
)
from app.services.collaboration.agent_registry import MEETING_SEATS, get_persona
from app.services.collaboration.conversation_manager import (
    get_or_create_conversation,
    post_message,
    set_agent_social_state,
)
from app.websocket.manager import ws_manager


def serialize_meeting(m: Meeting) -> dict[str, Any]:
    return {
        "id": m.id,
        "conversation_id": m.conversation_id,
        "title": m.title,
        "agenda": m.agenda,
        "status": m.status,
        "started_at": m.started_at.isoformat(),
        "ended_at": m.ended_at.isoformat() if m.ended_at else None,
        "summary": m.summary,
        "participants": [
            {"agent_id": p.agent_id, "attendance_status": p.attendance_status}
            for p in (m.participants or [])
        ],
        "action_items": [
            {
                "id": a.id,
                "assigned_agent_id": a.assigned_agent_id,
                "task_description": a.task_description,
                "status": a.status,
                "deadline": a.deadline.isoformat() if a.deadline else None,
            }
            for a in (m.action_items or [])
        ],
    }


def _agent_meeting_report(agent_id: str, latest_job: ProductionJob | None, agenda: str) -> tuple[str, str]:
    """Return (spoken report, concrete action item) strictly grounded in live DB state."""
    if latest_job is None:
        job_txt = "belum ada job aktif"
        stage = "kosong"
    else:
        job_txt = f"\"{latest_job.title}\""
        stage = latest_job.production_stage

    if agent_id == "script-agent":
        has_script = bool(latest_job and latest_job.script.strip())
        msg = (
            f"Untuk {job_txt}, naskah sudah siap ({len(latest_job.script.split())} kata) dan siap disesuaikan jika ada masukan tone."
            if has_script
            else f"Saat ini {job_txt} belum memiliki draft naskah; saya siap menyusun konsep sesuai agenda \"{agenda}\"."
        )
        return msg, f"Finalisasi struktur hook dan naskah untuk {job_txt}."

    if agent_id == "voice-agent":
        has_audio = bool(latest_job and any(a.asset_type == "voice_audio" for a in latest_job.assets))
        msg = (
            f"Voice-over untuk {job_txt} sudah dirender dengan kualitas audio lokal yang jernih."
            if has_audio
            else f"Audio untuk {job_txt} belum dihasilkan (tahap: `{stage}`). Saya siap memproses begitu naskah dikunci."
        )
        return msg, f"Pastikan intonasi dan kejelasan audio WAV untuk {job_txt}."

    if agent_id == "subtitle-agent":
        has_srt = bool(latest_job and any(a.asset_type == "subtitles" for a in latest_job.assets))
        msg = (
            f"Subtitle SRT untuk {job_txt} sudah tervalidasi tanpa overlap timestamp."
            if has_srt
            else f"Saya menunggu audio final {job_txt} untuk menghasilkan dan memeriksa timing subtitle SRT."
        )
        return msg, f"Verifikasi timing dan ejaan SRT untuk {job_txt}."

    if agent_id in {"video-team", "muse-ai"}:
        has_vid = bool(latest_job and any(a.asset_type == "final_video" for a in latest_job.assets))
        msg = (
            f"Hasil render FFmpeg {job_txt} ({latest_job.aspect_ratio}) sudah siap ditinjau oleh QA Team."
            if has_vid
            else f"Tim Video siap menggabungkan footage, audio, dan subtitle untuk {job_txt} (tahap saat ini: `{stage}`)."
        )
        return msg, f"Render final MP4 dengan BGM ducking dan subtitle untuk {job_txt}."

    if agent_id == "qa-team":
        qa = json.loads(latest_job.qa_report) if (latest_job and latest_job.qa_report) else None
        if qa and qa.get("passed"):
            msg = f"Pemeriksaan FFprobe untuk {job_txt} lulus semua cek. Siap untuk keputusan persetujuan manusia."
        elif qa:
            msg = f"Ditemukan {len(qa.get('errors', []))} catatan QA pada {job_txt} yang wajib diperbaiki sebelum rilis."
        else:
            msg = f"QA Team siap menjalankan verifikasi FFprobe dan loudness begitu render {job_txt} selesai."
        return msg, f"Jalankan validasi FFprobe/SRT dan siapkan gerbang persetujuan untuk {job_txt}."

    if agent_id in {"youtube-bot", "instagram-bot", "tiktok-bot", "facebook-bot"}:
        plat = agent_id.replace("-bot", "").title()
        msg = f"Saluran {plat} siap menyiapkan metadata dan antrean publikasi segera setelah status persetujuan manusia aktif."
        return msg, f"Siapkan paket publikasi {plat} setelah approval {job_txt}."

    return (
        f"{get_persona(agent_id)['display_name']} melaporkan kesiapan penuh mendukung agenda \"{agenda}\".",
        f"Tindak lanjut koordinasi untuk {job_txt}.",
    )


async def conduct_meeting(
    db: Session,
    title: str,
    agenda: str,
    participant_ids: list[str],
    related_task_id: str | None = None,
    fast_mode: bool = False,
) -> dict[str, Any]:
    # Ensure AI Director leads the meeting, deduplicate participants, cap at 6 seats
    ordered = ["ai-director"] + [p for p in participant_ids if p != "ai-director"]
    ordered = list(dict.fromkeys(ordered))[:6]

    latest_job = db.get(ProductionJob, related_task_id) if related_task_id else (
        db.query(ProductionJob).order_by(ProductionJob.updated_at.desc()).first()
    )

    conv = get_or_create_conversation(
        db,
        title=f"Meeting: {title}",
        conversation_type="meeting",
        participant_ids=ordered,
        related_task_id=latest_job.id if latest_job else None,
        source_kind="meeting",
    )

    meeting = Meeting(
        conversation_id=conv.id,
        title=title.strip(),
        agenda=agenda.strip() or "Evaluasi progres produksi dan koordinasi lintas departemen.",
        status="in_progress",
    )
    db.add(meeting)
    db.flush()

    for pid in ordered:
        db.add(MeetingParticipant(meeting_id=meeting.id, agent_id=pid, attendance_status="attending"))
    db.commit()
    db.refresh(meeting)

    # 1. Move invited agents smoothly to Room A conference seats in 3D
    seat_assignments: dict[str, list[float]] = {}
    for idx, pid in enumerate(ordered):
        seat = MEETING_SEATS[idx % len(MEETING_SEATS)]
        seat_assignments[pid] = seat
        await set_agent_social_state(
            pid,
            "WALKING",
            target_position=seat,
            conversation_id=conv.id,
            source_kind="meeting",
            ws_event="AGENT_SOCIAL_STATE",
        )

    await ws_manager.broadcast(
        "MEETING_STARTED",
        {
            "meeting_id": meeting.id,
            "conversation_id": conv.id,
            "title": meeting.title,
            "agenda": meeting.agenda,
            "participants": ordered,
            "seat_assignments": seat_assignments,
        },
    )

    pause = 0.05 if fast_mode else 0.45
    await asyncio.sleep(pause)

    # 2. AI Director opens the meeting sequentially (never speaking simultaneously!)
    messages_out: list[dict[str, Any]] = []
    open_msg = await post_message(
        db,
        conv,
        sender_id="ai-director",
        receiver_id="all",
        message_type="production_announcement",
        content=f"Rapat \"{meeting.title}\" dimulai. Agenda utama: {meeting.agenda}. Mari setiap perwakilan menyampaikan status aktual.",
        related_task_id=latest_job.id if latest_job else None,
        context_ref=f"meeting:{meeting.id}",
        priority="high",
        source_kind="meeting",
    )
    if open_msg:
        messages_out.append(open_msg)
    await asyncio.sleep(pause)

    # 3. Sequential turns for each invited specialist + generate real Action Items
    highlights: list[str] = []
    for pid in ordered:
        if pid == "ai-director":
            continue
        spoken, action_desc = _agent_meeting_report(pid, latest_job, meeting.agenda)
        # Active speaker presents while peers listen
        for peer in ordered:
            if peer != pid:
                await set_agent_social_state(
                    peer,
                    "LISTENING",
                    target_agent_id=pid,
                    target_position=seat_assignments[peer],
                    conversation_id=conv.id,
                    source_kind="meeting",
                    ws_event="AGENT_LISTENING",
                )
        msg = await post_message(
            db,
            conv,
            sender_id=pid,
            receiver_id="ai-director",
            message_type="progress_update",
            content=spoken,
            related_task_id=latest_job.id if latest_job else None,
            context_ref=f"meeting:{meeting.id}",
            source_kind="meeting",
        )
        if msg:
            messages_out.append(msg)
        highlights.append(f"{get_persona(pid)['display_name']}: {action_desc}")
        db.add(
            MeetingActionItem(
                meeting_id=meeting.id,
                assigned_agent_id=pid,
                task_description=action_desc,
                status="open",
            )
        )
        db.commit()
        await asyncio.sleep(pause)

    # 4. AI Director concludes with summary & decision
    summary_text = (
        f"Keputusan rapat \"{meeting.title}\": seluruh departemen fokus menjaga kualitas pada "
        f"{'proyek ' + latest_job.title if latest_job else 'antrean produksi berikutnya'} "
        f"dengan {len(highlights)} tindak lanjut terukur tanpa melewati gerbang persetujuan QA."
    )
    close_msg = await post_message(
        db,
        conv,
        sender_id="ai-director",
        receiver_id="all",
        message_type="completion_notification",
        content=summary_text,
        related_task_id=latest_job.id if latest_job else None,
        context_ref=f"meeting:{meeting.id}",
        priority="high",
        source_kind="meeting",
    )
    if close_msg:
        messages_out.append(close_msg)

    meeting.status = "completed"
    meeting.ended_at = datetime.now(timezone.utc)
    meeting.summary = summary_text
    db.commit()

    # 5. Return agents cleanly back to their workstations in 3D
    for pid in ordered:
        agent = db.get(OfficeAgent, pid)
        home_pos = [agent.position_x, agent.position_y, agent.position_z] if agent else None
        await set_agent_social_state(
            pid,
            "IDLE",
            target_position=home_pos,
            conversation_id=None,
            source_kind="meeting",
            ws_event="AGENT_SOCIAL_STATE",
        )

    loaded = (
        db.query(Meeting)
        .options(joinedload(Meeting.participants), joinedload(Meeting.action_items))
        .filter(Meeting.id == meeting.id)
        .first()
    )
    serialized = serialize_meeting(loaded or meeting)
    await ws_manager.broadcast("MEETING_ENDED", serialized)
    return {"meeting": serialized, "messages": messages_out}
