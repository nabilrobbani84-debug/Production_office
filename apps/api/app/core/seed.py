from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models.entities import Department, OfficeAgent, OperatorUser, ProjectTemplate

SEED_DEPARTMENTS = [
    {
        "id": "planning",
        "name": "AI Planning Department",
        "room_code": "Room A",
        "description": "Creative direction, topic research, storyboard planning, and script generation.",
        "status": "active",
    },
    {
        "id": "video",
        "name": "Video Production Department",
        "room_code": "Room B",
        "description": "Muse AI video generation, visual composition, and FFmpeg video assembly.",
        "status": "idle",
    },
    {
        "id": "audio",
        "name": "Voice & Audio Department",
        "room_code": "Room C",
        "description": "Local zero-budget text-to-speech synthesis, BGM mastering, and audio ducking.",
        "status": "idle",
    },
    {
        "id": "subtitles",
        "name": "Subtitle Department",
        "room_code": "Room D",
        "description": "Local Whisper transcription, SRT timestamp alignment, and caption styling.",
        "status": "idle",
    },
    {
        "id": "qa",
        "name": "QA Room",
        "room_code": "Room E",
        "description": "FFprobe media validation, silence/subtitle verification, and human approval gate.",
        "status": "active",
    },
    {
        "id": "distribution",
        "name": "Distribution Department",
        "room_code": "Room F",
        "description": "Platform-specific local Playwright uploaders with persistent profiles, content repurposing, and manual confirmation.",
        "status": "idle",
    },
    {
        "id": "trend_lab",
        "name": "Trend & Audience Intelligence Lab",
        "room_code": "Room G",
        "description": "Public trend discovery, audience psychology research, and competitor gap analysis.",
        "status": "active",
    },
    {
        "id": "creative_strategy",
        "name": "Creative Strategy & Hook Room",
        "room_code": "Room H",
        "description": "High-potential content strategy, weighted opportunity scoring, and 10-beat storytelling hooks.",
        "status": "active",
    },
    {
        "id": "research_packaging",
        "name": "Research & Packaging Studio",
        "room_code": "Room I",
        "description": "Source-backed fact checking and high-contrast title & thumbnail packaging concepts.",
        "status": "idle",
    },
    {
        "id": "growth_center",
        "name": "Retention & Growth Analytics Center",
        "room_code": "Room J",
        "description": "Editorial retention pacing review, long-form/short-form analytics, experiments, and community insights.",
        "status": "active",
    },
]

SEED_AGENTS = [
    # Room A — AI Planning Department
    {
        "id": "ai-director",
        "name": "AI Director",
        "role": "Creative & Pipeline Director",
        "department": "planning",
        "status": "active",
        "current_task": "Monitoring production queue",
        "progress": 0.0,
        "position_x": -4.2,
        "position_y": 0.25,
        "position_z": -2.8,
    },
    {
        "id": "script-agent",
        "name": "Script Agent",
        "role": "Scriptwriter & Hook Strategist",
        "department": "planning",
        "status": "idle",
        "current_task": "Standing by for brief",
        "progress": 0.0,
        "position_x": -2.2,
        "position_y": 0.25,
        "position_z": -2.8,
    },
    # Room B — Video Production Department
    {
        "id": "muse-ai",
        "name": "Muse AI",
        "role": "Primary Video Generation Engine",
        "department": "video",
        "status": "idle",
        "current_task": "Adapter ready (mock-safe mode)",
        "progress": 0.0,
        "position_x": 0.1,
        "position_y": 0.25,
        "position_z": -2.8,
    },
    {
        "id": "video-team",
        "name": "Video Team",
        "role": "FFmpeg Renderer & Scene Ops",
        "department": "video",
        "status": "idle",
        "current_task": "Ready for render job",
        "progress": 0.0,
        "position_x": 2.0,
        "position_y": 0.25,
        "position_z": -2.8,
    },
    # Room C — Voice and Audio Department
    {
        "id": "voice-agent",
        "name": "Voice Agent",
        "role": "Local TTS & Audio Mastering",
        "department": "audio",
        "status": "idle",
        "current_task": "Local TTS ready",
        "progress": 0.0,
        "position_x": 4.7,
        "position_y": 0.25,
        "position_z": -2.6,
    },
    # Room D — Subtitle Department
    {
        "id": "subtitle-agent",
        "name": "Subtitle Agent",
        "role": "Local Whisper SRT Engineer",
        "department": "subtitles",
        "status": "idle",
        "current_task": "Waiting for audio track",
        "progress": 0.0,
        "position_x": -3.2,
        "position_y": 0.25,
        "position_z": 2.2,
    },
    # Room E — QA Room
    {
        "id": "qa-team",
        "name": "QA Team",
        "role": "Media QA & Human Approval Gate",
        "department": "qa",
        "status": "active",
        "current_task": "QA computer ready for inspection",
        "progress": 0.0,
        "position_x": 0.1,
        "position_y": 0.25,
        "position_z": 2.3,
    },
    {
        "id": "bot-status",
        "name": "Bot Status",
        "role": "Pipeline Health & Webhook Guard",
        "department": "qa",
        "status": "active",
        "current_task": "Telemetry online",
        "progress": 0.0,
        "position_x": 2.1,
        "position_y": 0.25,
        "position_z": 2.3,
    },
    # Room F — Distribution Department
    {
        "id": "tiktok-bot",
        "name": "TikTok Bot",
        "role": "TikTok Local Uploader",
        "department": "distribution",
        "status": "idle",
        "current_task": "Awaiting approved release",
        "progress": 0.0,
        "position_x": 4.0,
        "position_y": 0.25,
        "position_z": 1.3,
    },
    {
        "id": "youtube-bot",
        "name": "YouTube Bot",
        "role": "YouTube Local Uploader",
        "department": "distribution",
        "status": "idle",
        "current_task": "Awaiting approved release",
        "progress": 0.0,
        "position_x": 5.5,
        "position_y": 0.25,
        "position_z": 1.3,
    },
    {
        "id": "instagram-bot",
        "name": "Instagram Bot",
        "role": "Instagram Local Uploader",
        "department": "distribution",
        "status": "idle",
        "current_task": "Awaiting approved release",
        "progress": 0.0,
        "position_x": 4.0,
        "position_y": 0.25,
        "position_z": 3.0,
    },
    {
        "id": "facebook-bot",
        "name": "Facebook Bot",
        "role": "Facebook Local Uploader",
        "department": "distribution",
        "status": "offline",
        "current_task": "Profile setup required",
        "progress": 0.0,
        "position_x": 5.5,
        "position_y": 0.25,
        "position_z": 3.0,
    },
    {
        "id": "content-repurposer",
        "name": "Content Repurposing",
        "role": "Multi-Platform Short-Form Adapter",
        "department": "distribution",
        "status": "idle",
        "current_task": "Ready to adapt clips for Shorts/Reels/TikTok",
        "progress": 0.0,
        "position_x": 4.75,
        "position_y": 0.25,
        "position_z": 2.15,
    },
    # Room G — Trend & Audience Intelligence Lab
    {
        "id": "trend-scout",
        "name": "Trend Scout",
        "role": "Trend & Cultural Signal Researcher",
        "department": "trend_lab",
        "status": "active",
        "current_task": "Monitoring public trend feeds",
        "progress": 0.0,
        "position_x": 8.6,
        "position_y": 0.25,
        "position_z": -2.8,
    },
    {
        "id": "audience-intel",
        "name": "Audience Intelligence",
        "role": "Audience Psychology & Demand Analyst",
        "department": "trend_lab",
        "status": "active",
        "current_task": "Mapping audience needs & questions",
        "progress": 0.0,
        "position_x": 10.3,
        "position_y": 0.25,
        "position_z": -2.8,
    },
    # Room H — Creative Strategy & Hook Room
    {
        "id": "viral-strategist",
        "name": "Viral Content Strategist",
        "role": "Content Opportunity & Growth Strategist",
        "department": "creative_strategy",
        "status": "active",
        "current_task": "Evaluating content opportunity scores",
        "progress": 0.0,
        "position_x": 12.5,
        "position_y": 0.25,
        "position_z": -2.8,
    },
    {
        "id": "hook-architect",
        "name": "Hook & Storytelling Architect",
        "role": "Opening Hook & 10-Beat Narrative Designer",
        "department": "creative_strategy",
        "status": "idle",
        "current_task": "Ready to craft storytelling blueprints",
        "progress": 0.0,
        "position_x": 14.2,
        "position_y": 0.25,
        "position_z": -2.8,
    },
    # Room I — Research & Packaging Studio
    {
        "id": "fact-checker",
        "name": "Research & Fact Checker",
        "role": "Source Verification & Accuracy Specialist",
        "department": "research_packaging",
        "status": "idle",
        "current_task": "Standing by to verify script claims",
        "progress": 0.0,
        "position_x": 8.6,
        "position_y": 0.25,
        "position_z": 2.1,
    },
    {
        "id": "thumbnail-designer",
        "name": "Thumbnail & Packaging Designer",
        "role": "Visual CTR & Title Packaging Artist",
        "department": "research_packaging",
        "status": "idle",
        "current_task": "Ready to draft 3 packaging concepts",
        "progress": 0.0,
        "position_x": 10.3,
        "position_y": 0.25,
        "position_z": 2.1,
    },
    # Room J — Retention & Growth Analytics Center
    {
        "id": "retention-editor",
        "name": "Audience Retention Editor",
        "role": "Pacing & First-30s Retention Specialist",
        "department": "growth_center",
        "status": "idle",
        "current_task": "Ready for editorial retention review",
        "progress": 0.0,
        "position_x": 12.3,
        "position_y": 0.25,
        "position_z": 1.4,
    },
    {
        "id": "growth-analytics",
        "name": "Growth & Analytics",
        "role": "Cross-Platform Data & Experiments Analyst",
        "department": "growth_center",
        "status": "active",
        "current_task": "Tracking long-form & short-form baselines",
        "progress": 0.0,
        "position_x": 14.2,
        "position_y": 0.25,
        "position_z": 1.4,
    },
    {
        "id": "community-agent",
        "name": "Community & Engagement",
        "role": "Comment Intelligence & FAQ Strategist",
        "department": "growth_center",
        "status": "idle",
        "current_task": "Ready to cluster audience comments",
        "progress": 0.0,
        "position_x": 13.3,
        "position_y": 0.25,
        "position_z": 2.95,
    },
]


def seed_initial_data(db: Session) -> None:
    settings = get_settings()

    # Seed local operator account from environment (never hardcoded secret)
    admin = db.query(OperatorUser).filter(OperatorUser.username == settings.seed_admin_username).first()
    if admin is None:
        db.add(
            OperatorUser(
                username=settings.seed_admin_username,
                password_hash=hash_password(settings.seed_admin_password),
                role="admin",
            )
        )

    for dept_data in SEED_DEPARTMENTS:
        existing = db.get(Department, dept_data["id"])
        if existing is None:
            db.add(Department(**dept_data))

    db.flush()

    for agent_data in SEED_AGENTS:
        existing = db.get(OfficeAgent, agent_data["id"])
        if existing is None:
            db.add(OfficeAgent(**agent_data))

    seed_templates = [
        {
            "id": "tpl-educational-shorts",
            "name": "Educational Shorts",
            "category": "educational",
            "description": "Fast-paced 3-beat explainer with clear hook, core insight, and takeaway.",
            "target_audience": "Curious learners & tech enthusiasts",
            "tone": "clear and informative",
            "language": "en",
            "aspect_ratio": "9:16",
            "duration_seconds": 12,
            "target_platforms": '["youtube","tiktok"]',
            "subtitle_style": "bold_yellow",
        },
        {
            "id": "tpl-ai-motivation",
            "name": "AI Motivation Shorts",
            "category": "motivation",
            "description": "High-impact motivational narration with atmospheric visuals and ducked BGM.",
            "target_audience": "Builders, founders, and creators",
            "tone": "inspiring",
            "language": "en",
            "aspect_ratio": "9:16",
            "duration_seconds": 10,
            "target_platforms": '["tiktok","instagram","youtube"]',
            "subtitle_style": "clean_white",
        },
        {
            "id": "tpl-storytelling",
            "name": "Storytelling Shorts",
            "category": "storytelling",
            "description": "Narrative mini-story with strong opening curiosity gap and twist ending.",
            "target_audience": "General short-form viewers",
            "tone": "dramatic",
            "language": "en",
            "aspect_ratio": "9:16",
            "duration_seconds": 15,
            "target_platforms": '["youtube","tiktok","facebook"]',
            "subtitle_style": "clean_white",
        },
        {
            "id": "tpl-product-promo",
            "name": "Product Promotion",
            "category": "marketing",
            "description": "Problem-solution-CTA showcase tailored for product launches.",
            "target_audience": "Prospective customers",
            "tone": "persuasive",
            "language": "en",
            "aspect_ratio": "1:1",
            "duration_seconds": 12,
            "target_platforms": '["instagram","facebook"]',
            "subtitle_style": "high_contrast",
        },
        {
            "id": "tpl-cinematic",
            "name": "Cinematic Shorts",
            "category": "cinematic",
            "description": "Widescreen or vertical atmospheric showcase with minimal narration.",
            "target_audience": "Visual & film enthusiasts",
            "tone": "cinematic",
            "language": "en",
            "aspect_ratio": "16:9",
            "duration_seconds": 15,
            "target_platforms": '["youtube"]',
            "subtitle_style": "minimal_bottom",
        },
        {
            "id": "tpl-kids-animation",
            "name": "Kids Animation",
            "category": "kids",
            "description": "Playful, friendly, easy-to-follow story for younger audiences.",
            "target_audience": "Kids & families",
            "tone": "cheerful",
            "language": "en",
            "aspect_ratio": "16:9",
            "duration_seconds": 12,
            "target_platforms": '["youtube"]',
            "subtitle_style": "large_rounded",
        },
    ]
    for tpl in seed_templates:
        if db.get(ProjectTemplate, tpl["id"]) is None:
            db.add(ProjectTemplate(**tpl))

    db.commit()

    from app.services.collaboration.agent_registry import seed_agent_profiles

    seed_agent_profiles(db)
