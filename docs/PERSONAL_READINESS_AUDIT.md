# Personal Readiness Audit — Virtual AI Production Office

**Audit Date**: 2026-12-07  
**Target**: Daily personal use on Windows (`localhost`)

---

## 1. What Already Works
- **Interactive 3D Isometric Office (`apps/web`)**: React Three Fiber + Three.js `OrthographicCamera` scene with floating island, 6 cutaway rooms (Rooms A–F), animated swimming pool, instanced trees/bushes/rocks, streetlamps, night lighting, 12 backend-driven low-poly agent avatars, floating HTML status tags, and clickable **QA Computer** in Room E.
- **FastAPI Backend (`apps/api`)**: Modular REST API (`/api/v1/*`), SQLite + SQLAlchemy 2.0 + Alembic migrations, JWT operator authentication, `X-Webhook-Secret` verification, and live WebSocket (`/ws/office`) broadcasting.
- **Local FFmpeg Renderer & FFprobe QA**: Verified end-to-end rendering of `9:16`, `16:9`, and `1:1` MP4s with sidechain-ducked BGM and Windows-escaped hardcoded `.srt` subtitles, plus real FFprobe + `volumedetect` + SRT validation.
- **Human Approval Gate**: Strict state machine blocking unapproved or rejected jobs from entering distribution.
- **Local TTS (`Windows SAPI5`)**: Produces real offline spoken WAV files on Windows.
- **Hardware Monitoring**: Live CPU, RAM, Disk, and NVIDIA GPU (`GTX 1650`, `4096 MiB VRAM`) telemetry with `GPUWorkloadSlot` concurrency semaphore.

## 2. What Is Partially Implemented
- **Personal Configuration & Settings**: Currently relies on `.env` and `config/*.yaml`. There is no persistent database-backed settings store, no first-run Setup Wizard, and no UI to edit Muse AI, TTS, Whisper, FFmpeg, or Distribution settings without touching `.env`.
- **New Video Project Wizard & Templates**: `CreateJobModal.tsx` supports basic title, brief, script, aspect ratio, duration, and platforms, but lacks reusable editable templates (Educational Shorts, AI Motivation Shorts, etc.), audience/tone/category fields, and per-stage toggle flags.
- **Asset Organization & Media Library**: Assets are currently stored in flat `storage/generated_videos/`, `storage/audio/`, `storage/subtitles/`, `storage/final_videos/` folders rather than dedicated per-job `storage/projects/<job_id>/` directories, and there is no dedicated Media Library view for searching, filtering, copying paths, or exporting metadata.
- **Distribution & Content Packaging**: `YouTubeUploader`, `TikTokUploader`, `InstagramUploader`, `FacebookUploader` exist with persistent Playwright profile support, but there is no UI for editing social media title, description, hashtags, category, or scheduling publication.
- **Job Reliability**: No startup recovery hook to detect jobs interrupted mid-pipeline if the backend/PC restarts, and no idempotency/reconciliation guard for Muse AI requests.

## 3. What Is Mocked
- **Muse AI Video Generation**: Defaults to `MUSE_PROVIDER=mock` (synthesizes real local MP4 via FFmpeg, 0 tokens spent) to protect the ~1.7M token balance until `MUSE_API_BASE_URL` and `MUSE_API_KEY` are configured.
- **Gemini 4 Neon Planning**: Falls back to `LocalDeterministicPlanningAdapter` when `GEMINI_API_KEY` is empty.
- **Local Whisper Subtitles**: Falls back to duration-aligned SRT generation in development when `whisper-cli.exe` or `faster-whisper` is not installed.
- **Distribution Uploaders**: Default to `simulation` mode (`manual_confirmation_required`) until `DISTRIBUTION_UPLOADER_MODE=playwright` and manual browser login are completed.

## 4. What Is Missing Before Daily Personal Use
1. **One-Click Windows Batch Scripts**: `START_VIRTUAL_OFFICE.bat`, `STOP_VIRTUAL_OFFICE.bat`, `CHECK_SYSTEM.bat`, `UPDATE_DEPENDENCIES.bat` with port checks and PID tracking.
2. **First-Run Setup Wizard & Persistent Personal Settings**: Database-backed settings + secret masking + validation + reset-to-default.
3. **Muse AI Token Budget & Usage Tracking**: `MuseUsageLog` table, daily/job/total budget limits, cost estimation, and confirmation gate before high-cost runs.
4. **Durable Job Recovery & Personal Scheduler**: Startup recovery for interrupted jobs + persistent DB-backed scheduler for production and publication.
5. **Media Library, Backup/Restore, and Centralized Diagnostics**: Structured logging (`logs/vaipo.log`), local ZIP backup/restore, and secret-free diagnostic export.

## 5. What Requires External Credentials / Manual Setup
- **Muse AI**: `MUSE_API_BASE_URL`, `MUSE_API_KEY`, `MUSE_VIDEO_MODEL` for live video generation.
- **Gemini 4 Neon**: `GEMINI_API_KEY` for live LLM planning (optional; local deterministic planner works offline).
- **Social Platforms**: Manual Chromium login via `setup_browser_profile.py <platform>` for persistent Playwright profiles.
