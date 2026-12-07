from __future__ import annotations

PRODUCTION_STAGES: tuple[str, ...] = (
    "queued",
    "planning",
    "script_generation",
    "video_generation",
    "voice_generation",
    "subtitle_generation",
    "rendering",
    "qa_pending",
    "approved",
    "rejected",
    "upload_queued",
    "uploading",
    "published",
    "failed",
    "cancelled",
)

STAGE_PROGRESS: dict[str, float] = {
    "queued": 0.0,
    "planning": 10.0,
    "script_generation": 22.0,
    "video_generation": 42.0,
    "voice_generation": 58.0,
    "subtitle_generation": 70.0,
    "rendering": 84.0,
    "qa_pending": 90.0,
    "approved": 94.0,
    "rejected": 90.0,
    "upload_queued": 96.0,
    "uploading": 98.0,
    "published": 100.0,
    "failed": 0.0,
    "cancelled": 0.0,
}

# Strict transition table enforcing QA & Human Approval gate:
# - Rejected jobs can NEVER transition directly to upload_queued/uploading/published.
# - Unapproved jobs can NEVER transition directly to upload_queued/uploading/published.
VALID_TRANSITIONS: dict[str, set[str]] = {
    "queued": {"planning", "cancelled", "failed"},
    "planning": {"script_generation", "cancelled", "failed"},
    "script_generation": {"video_generation", "cancelled", "failed"},
    "video_generation": {"voice_generation", "cancelled", "failed"},
    "voice_generation": {"subtitle_generation", "cancelled", "failed"},
    "subtitle_generation": {"rendering", "cancelled", "failed"},
    "rendering": {"qa_pending", "cancelled", "failed"},
    "qa_pending": {"approved", "rejected", "cancelled", "failed"},
    "approved": {"upload_queued", "uploading", "cancelled"},
    "rejected": {"queued", "planning", "cancelled"},
    "upload_queued": {"uploading", "failed", "cancelled"},
    "uploading": {"published", "upload_queued", "failed", "cancelled"},
    "published": set(),
    "failed": {"queued", "planning", "cancelled"},
    "cancelled": {"queued"},
}

STAGE_TO_AGENTS: dict[str, list[str]] = {
    "planning": ["ai-director"],
    "script_generation": ["ai-director", "script-agent"],
    "video_generation": ["muse-ai", "video-team"],
    "voice_generation": ["voice-agent"],
    "subtitle_generation": ["subtitle-agent"],
    "rendering": ["video-team"],
    "qa_pending": ["qa-team", "bot-status"],
    "upload_queued": ["bot-status"],
    "uploading": ["tiktok-bot", "youtube-bot", "instagram-bot", "facebook-bot"],
}


def can_transition(current_status: str, next_status: str) -> bool:
    if next_status not in PRODUCTION_STAGES:
        return False
    if current_status == next_status:
        return True
    return next_status in VALID_TRANSITIONS.get(current_status, set())
