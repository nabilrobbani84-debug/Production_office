# System Architecture — Virtual AI Production Office

## High-Level Data Flow

```text
React + React Three Fiber 3D Isometric Office (apps/web)
        |
        |  Click QA Computer / Room / Agent / Control Dock
        v
FastAPI Backend + SQLite + WebSocket Hub (apps/api)
        |  - Authoritative state store (SQLAlchemy + Alembic)
        |  - JWT Operator Auth + X-Webhook-Secret validation
        |  - Strict 15-stage production & approval state machine
        |  - GPU concurrency semaphore (prevents local VRAM OOM)
        |
        +---> Self-Hosted n8n Webhook (apps/automation/workflows/production_pipeline.json)
        |
        +---> Local Production Pipeline Worker
                |-- Gemini 4 Neon Adapter (or Local Deterministic Fallback)
                |-- Muse AI Video Adapter (Mock-safe FFmpeg test generator by default)
                |-- Local TTS (Windows SAPI5 / Kokoro-82M / Piper / Mock)
                |-- Local Whisper Subtitles (whisper.cpp / faster-whisper)
                |-- Local FFmpeg Renderer (sidechain BGM ducking + libass SRT burn-in)
                |-- Local FFprobe + Audio Volume + SRT QA Validator
                |-- Human Approval Gate (strictly required before distribution)
                `-- Modular Playwright Local Uploaders (persistent profiles, manual fallback)
```

## Security Boundaries
1. **No Frontend Command Execution**: Clicking objects in Three.js sends typed HTTP requests to FastAPI; all local subprocesses (FFmpeg, FFprobe, SAPI5, whisper.cpp) use fixed Python argument lists (`create_subprocess_exec`) with zero `shell=True`.
2. **Backend Authority**: n8n never bypasses FastAPI's state machine. Inbound n8n callbacks require a constant-time verified `X-Webhook-Secret`.
3. **Browser Profile Isolation**: Persistent Chromium profiles reside in `storage/browser_profiles/<platform>`, are listed in `.gitignore`, and are explicitly blocked from FastAPI's asset file download route (`403 Forbidden`).
4. **Strict Approval Gate**: `DistributionJob` creation and upload execution verify both `ProductionJob.status` and an active `approved` `Approval` record. Rejected or QA-failed jobs cannot be published.
5. **No Anti-Bot / Fingerprint Evasion**: Upload adapters never solve CAPTCHAs, never bypass 2FA, never spoof browser fingerprints, and honestly report `manual_confirmation_required` or `login_required` whenever user confirmation is needed.

## Licensing & Zero-Budget Compliance
Every selected runtime component was audited prior to integration:
- **TTS Selection**: ChatTTS (`2noise/ChatTTS`) weights carry **CC BY-NC 4.0** (non-commercial) and Coqui XTTS v2 (`coqui-ai/TTS`, company closed Jan 2024) carries **CPML** (non-commercial). Therefore, the default local Windows engine uses built-in offline **Windows SAPI5**, with commercial-safe open-weight **Kokoro-82M** (Apache-2.0, `hexgrad/kokoro`) and **Piper** (GPL-3.0 engine, `OHF-Voice/piper1-gpl`) as first-class optional neural adapters.
- **Subtitles Selection**: `ggml-org/whisper.cpp` (MIT) and `SYSTRAN/faster-whisper` (MIT).
- **Distribution Selection**: `huyangnl/VidiBot` relies on browser fingerprinting environments and was excluded in favor of official `microsoft/playwright` (Apache-2.0) persistent profiles with manual confirmation.
