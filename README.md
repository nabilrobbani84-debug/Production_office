# Virtual AI Production Office

**Interactive Isometric 3D Office + Automated Zero-Budget Local AI Video Production System**

Virtual AI Production Office turns an AI video production studio into a live, interactive nighttime 3D isometric floating island built with **React Three Fiber / Three.js**, backed by **FastAPI + SQLite + WebSocket**, **local FFmpeg / FFprobe**, **local TTS**, **local Whisper**, **self-hosted n8n**, and **modular local Playwright uploaders**.

The 3D office is the primary user interface: every production department is a cutaway room, every AI agent and virtual employee has a live status tag synced over WebSocket, and clicking the **QA Computer** in Room E triggers a real authenticated FastAPI QA inspection (`POST /api/v1/production/jobs/{job_id}/qa/request`) and opens the Human Approval Gate.

> **Primary Visual Reference**: Place the supplied reference image at `docs/reference/office-isometric.webp` (see `docs/reference/README.md`).

---

## Quick Start (Windows Localhost — Option A)

### Prerequisites
- **Node.js 20+** (verified on Node v22.20.0)
- **Python 3.12+** (or `uv`)
- **FFmpeg & FFprobe** with `libass` (`subtitles`), `sidechaincompress`, and `amix` filters (verified on FFmpeg 9.0.1 Essentials)
- Optional: **Docker Desktop** for self-hosted n8n (`docker compose up -d n8n`)

### 1. Configure Environment
Copy `.env.example` to `.env` if you do not already have one, and set your local secrets (`JWT_SECRET_KEY`, `SEED_ADMIN_PASSWORD`, `N8N_WEBHOOK_SECRET`). Never commit `.env`.

### 2. Start the FastAPI Backend (`http://127.0.0.1:8000`)
```powershell
cd apps\api
uv venv --python 3.12 .venv
uv pip install --python .venv\Scripts\python.exe -r requirements.txt
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Start the 3D Isometric Frontend (`http://127.0.0.1:5173`)
```powershell
cd apps\web
npm install
npm run dev
```

Open **`http://127.0.0.1:5173`** in Chrome or Edge.

### 4. (Optional) Start Self-Hosted n8n (`http://127.0.0.1:5678`)
```powershell
docker compose up -d n8n
```
Import `apps/automation/workflows/production_pipeline.json` in n8n (see `apps/automation/README.md`).

---

## Feature Implementation Status (Honest Capability Matrix)

| Capability | Status | Notes |
| --- | --- | --- |
| Interactive 3D Isometric Office (floating island, 6 cutaway rooms, pool, trees, lamps, night lighting, floating HTML tags, low-poly avatars) | **Implemented** | Real Three.js / React Three Fiber OrthographicCamera scene with live WebSocket sync |
| Clickable QA Computer (`POST /api/v1/production/jobs/{job_id}/qa/request`) | **Implemented** | Authenticated POST, duplicate prevention, visual monitor state change, toast feedback, opens QA panel |
| FastAPI Backend, SQLite + Alembic Migrations, JWT Auth, WebSocket Hub | **Implemented** | All required `/api/v1/*` routes and `/ws/office` live sync |
| Local FFmpeg Renderer (9:16, 16:9, 1:1, sidechain BGM ducking, Windows-escaped hardcoded `.srt` subtitles) | **Implemented** | Tested end-to-end generating real playable H.264/AAC MP4 files |
| Automated FFprobe + Volume + SRT QA Validation | **Implemented** | Verifies playability, resolution, duration, non-silent audio, valid SRT timestamps, file size |
| Human Approval Gate (Video preview, SRT viewer, Approve / Reject / Regenerate) | **Implemented** | Strict backend state machine prevents unapproved or rejected jobs from entering distribution |
| Hardware & GPU Monitoring (`psutil` + `nvidia-smi` + GPU concurrency semaphore) | **Implemented** | Displays live CPU, RAM, Disk, NVIDIA GPU name & VRAM |
| Local TTS (`Windows SAPI5` offline built-in, plus adapters for `Kokoro-82M` and `Piper`) | **Implemented** | `sapi5` produces real offline spoken WAV on Windows; `mock` used in headless tests; `kokoro`/`piper` require installing optional models |
| Planning & Script Adapter (`Gemini 4 Neon` + local deterministic fallback) | **Requires Configuration / Fallback Implemented** | Uses deterministic local planner until `GEMINI_API_KEY` and valid endpoint/model access are configured |
| Muse AI Video Generation Adapter (`MuseAIProvider`) | **Mocked by Default / Requires Configuration** | Defaults to `MUSE_PROVIDER=mock` (synthesizes real local MP4 via FFmpeg) to protect your ~1,700,000 token balance until official `MUSE_API_BASE_URL` + `MUSE_API_KEY` are configured |
| Local Whisper Subtitles (`whisper.cpp` / `faster-whisper`) | **Requires Local Binary or Package / Dev Aligned Fallback** | Adapters implemented; install `whisper-cli.exe` + `ggml-*.bin` or `faster-whisper` for real transcription. Mock alignment is blocked when `APP_ENV=production` |
| n8n Workflow Orchestration (`production_pipeline.json`) | **Implemented / Requires Running n8n** | Importable 16-node JSON workflow + authenticated `/api/v1/webhooks/n8n`; falls back cleanly to local FastAPI pipeline when Docker/n8n is stopped |
| Social Distribution Uploaders (YouTube, TikTok, Instagram, Facebook via Playwright) | **Requires External Account Authentication** | Persistent profiles under `storage/browser_profiles/<platform>`; runs honestly in `simulation` or `playwright` manual-confirmation mode and NEVER falsely reports `published` |

---

## Verified Open-Source Repositories & License Audit

| Component | Verified Official Repository | License | Commercial-Safe Local Use |
| --- | --- | --- | --- |
| React Three Fiber | https://github.com/pmndrs/react-three-fiber | MIT | Yes |
| Drei | https://github.com/pmndrs/drei | MIT | Yes |
| Three.js | https://github.com/mrdoob/three.js | MIT | Yes |
| FastAPI | https://github.com/fastapi/fastapi | MIT | Yes |
| n8n | https://github.com/n8n-io/n8n | Sustainable Use License | Self-hosted internal use free |
| FFmpeg | https://github.com/FFmpeg/FFmpeg | LGPL / GPL | Yes (local CLI) |
| Playwright | https://github.com/microsoft/playwright | Apache-2.0 | Yes |
| whisper.cpp | https://github.com/ggml-org/whisper.cpp | MIT | Yes |
| faster-whisper | https://github.com/SYSTRAN/faster-whisper | MIT | Yes |
| OpenAI Whisper | https://github.com/openai/whisper | MIT | Yes |
| Kokoro-82M (Local TTS) | https://github.com/hexgrad/kokoro | Apache-2.0 (code + weights) | Yes |
| Piper (Local TTS) | https://github.com/OHF-Voice/piper1-gpl | GPL-3.0 (verify voice license) | Yes (check per-voice dataset) |
| ChatTTS *(not default)* | https://github.com/2noise/ChatTTS | AGPLv3 code / **CC BY-NC 4.0 weights** | **No** (model weights non-commercial) |
| Coqui TTS *(not default)* | https://github.com/coqui-ai/TTS (fork: https://github.com/idiap/coqui-ai-TTS) | MPL-2.0 code / **CPML XTTS weights** | **No** (XTTS v2 weights non-commercial; org shut down Jan 2024) |
| VidiBot *(audited & excluded)* | https://github.com/huyangnl/VidiBot | Third-party | **Excluded** (uses fingerprint spoofing; replaced by Playwright persistent profiles) |

---

## Running Tests

### Backend Tests (Pytest — real FFmpeg + FFprobe + API + QA + Approval Gate)
```powershell
cd apps\api
.venv\Scripts\pytest.exe -v
```

### Frontend Tests (Vitest + TypeScript Build)
```powershell
cd apps\web
npm run build
npm run test
```

---

## Documentation
- [Architecture & Dependency Audit](docs/ARCHITECTURE.md)
- [Windows Setup & Local Browser Profiles](docs/SETUP.md)
- [Backend REST & WebSocket API Reference](docs/API.md)
- [Production Pipeline & n8n Workflows](docs/WORKFLOWS.md)
- [Hardware & GPU Configuration Guide](docs/HARDWARE.md)
