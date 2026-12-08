# Phase 1 — Repository Audit & AI Viral Content Production Company Upgrade Plan

**Repository**: `https://github.com/nabilrobbani84-debug/Production_office`  
**Audit Date**: 2026-12-08

## 1. Existing Inventory (Inspected from Source Code)
- **Backend (`apps/api`)**: FastAPI + SQLAlchemy 2.0 + SQLite + Alembic (`0001`–`0003`), JWT auth, WebSocket `/ws/office`, local media pipeline (`workers/pipeline.py`: Gemini/local planner, Muse AI mock/HTTP, Windows SAPI5/Kokoro/Piper TTS, whisper.cpp/faster-whisper SRT, FFmpeg renderer, FFprobe QA, Playwright uploaders), collaboration engine (`services/collaboration/`).
- **Existing Departments (6)**: `planning` (Room A), `video` (Room B), `audio` (Room C), `subtitles` (Room D), `qa` (Room E), `distribution` (Room F).
- **Existing Agents (12)**: `ai-director`, `script-agent`, `muse-ai`, `video-team`, `voice-agent`, `subtitle-agent`, `qa-team`, `bot-status`, `tiktok-bot`, `youtube-bot`, `instagram-bot`, `facebook-bot`.
- **Existing API Routers**: `routes_auth`, `routes_office`, `routes_production`, `routes_distribution`, `routes_system`, `routes_personal`, `routes_collaboration`.
- **Existing Frontend (`apps/web`)**: React 18 + TypeScript + R3F v8.18 + Three r170 + Drei v9.122 + Postprocessing + Zustand + TanStack Query + Framer Motion + Tailwind CSS. Photorealistic PBR 3D isometric office with rigged GLB `robot_agent.glb`, speech bubbles, Team Chat Panel, Personal Studio Hub.

## 2. Integration Gap Analysis & Upgrade Plan
1. **No Pre-Production Intelligence Layer**: Missing Trend Scout, Audience Intelligence, Competitor Gap Analysis, Research & Fact Checker, Viral Content Strategist, Hook & Storytelling Architect, Thumbnail & Packaging Designer, and weighted Content Opportunity Scoring Engine.
2. **No Post-Production Growth Loop**: Missing Audience Retention Editor, Growth & Analytics (multi-platform authorized metrics + historical baseline), Content Repurposing, Community & Engagement Intelligence, and Strategy Experiments.
3. **Database Expansion (`0004_viral_content_company`)**: Add 16 normalized tables (`content_projects`, `trend_reports`, `audience_insights`, `competitor_analyses`, `content_ideas`, `opportunity_scores`, `fact_checks`, `packaging_variants`, `retention_reviews`, `platform_analytics`, `community_insights`, `repurposed_packages`, `strategy_experiments`, `agent_tasks`, `prompt_versions`, `model_usage_logs`) while reusing existing `conversations` and `messages` tables without duplication.
4. **3D Office Expansion**: Extend the floating island cleanly eastward to add **Rooms G–J** (`Trend Intelligence Lab`, `Creative Strategy Room`, `Research & Packaging Studio`, `Growth Intelligence Center`) + place `Content Repurposing` inside existing Room F, bringing total to **10 rooms and 22 live agents** without shrinking Rooms A–F.
5. **Executive Growth Dashboard**: Add a modern Apple-inspired dark/light SaaS Growth HQ workspace connected directly to all new FastAPI endpoints while keeping the 3D office as the primary interface.

---

## Verification & Implementation Summary

- **Database & Migrations**: Added 16 normalized SQLAlchemy tables in `apps/api/app/models/growth_entities.py` and Alembic migration `0004_viral_content_company.py` (upgraded cleanly to `head`).
- **Agents & 3D Virtual Office**: Expanded from 12 -> **22 live AI agents** and 6 -> **10 departments (Rooms A–J)** by extending the floating island eastward with a glazed connector corridor and Rooms G–J (`Trend & Audience Lab`, `Creative Strategy & Hook Room`, `Research & Packaging Studio`, `Retention & Growth Analytics Center`) without altering Rooms A–F.
- **Growth & Intelligence Services**:
  - `intelligence_service.py`: Public trend scanner (Hacker News Algolia API with timeout/retry/cache and honest `is_incomplete=True` offline fallback), Audience Intelligence with sensitive-attribute privacy guard, Competitor gap analysis, and source-backed Fact Checker (explicitly flags unverified claims without fabricating citations).
  - `strategy_service.py`: Multi-angle Viral Content Strategist (>= 3 angles), exact 8-weight Opportunity Scoring Engine (`20/15/15/15/15/10/5/5`) with conservative missing-evidence handling, 10-beat Hook & Storytelling Architect, 3-variant Thumbnail & Packaging Designer (`ab_test_status="not_executed"`), and clean `Approve -> ProductionJob` handoff to `Script Agent`.
  - `growth_analytics_service.py`: Editorial Retention Editor (0:00–0:30 pacing), Multi-platform Content Repurposing, Growth & Analytics (separate long-form & short-form baselines, `None` vs `0` distinction, honest `credentials_required` when API tokens are not configured), Community comment clustering (human-approval draft actions), and Strategy Experiments.
- **Modern UI**: Added **Growth HQ** (`GrowthStudioDashboard.tsx`) with Dark & Light mode toggle, 16-section navigation, and real FastAPI integration.
- **Automated Test Verification**:
  - Backend `pytest`: **38 / 38 PASSED** (9 core API/pipeline + 9 collaboration + 20 new viral company tests).
  - Frontend `vitest`: **7 / 7 PASSED**.
  - Frontend `tsc -b && vite build`: **0 errors**, clean production bundle.
- **External Platform Analytics Credentials (Optional)**:
  - Set `YOUTUBE_ANALYTICS_ACCESS_TOKEN`, `TIKTOK_API_ACCESS_TOKEN`, `INSTAGRAM_GRAPH_ACCESS_TOKEN`, or `FACEBOOK_GRAPH_ACCESS_TOKEN` in `.env` when ready to sync official platform APIs; until then, the system honestly reports `credentials_required` and supports authorized manual metric import via `POST /api/v1/growth/analytics/sync`.
