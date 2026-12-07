# Windows Installation & Local Browser Profile Setup Guide

## Option A — Native Windows Development (Recommended for Local GPU)

### 1. Verify Local Tools
Open PowerShell and confirm:
```powershell
node -v        # v20+ recommended
python --version # or uv --version (Python 3.12 recommended)
ffmpeg -version
ffprobe -version
nvidia-smi     # optional, for NVIDIA GPU monitoring & CUDA
```
If FFmpeg is missing on Windows:
```powershell
winget install Gyan.FFmpeg.Essentials
```

### 2. Configure Environment Variables
1. Copy `.env.example` to `.env` (keep your existing `.env` if already configured).
2. Review key variables in `.env`:
   - `SEED_ADMIN_USERNAME` and `SEED_ADMIN_PASSWORD`: Used to sign into the Operator UI (`Sign In` button in top bar).
   - `JWT_SECRET_KEY` and `N8N_WEBHOOK_SECRET`: Random local secrets.
   - `MUSE_PROVIDER=mock`: Keeps your ~1,700,000 Muse AI token balance safe during local testing. Switch to `http` only when `MUSE_API_BASE_URL` and `MUSE_API_KEY` are configured.
   - `TTS_PROVIDER=sapi5`: Uses built-in offline Windows speech synthesis with zero downloads.
   - `FFMPEG_PATH` / `FFPROBE_PATH`: Path to `ffmpeg.exe` and `ffprobe.exe` (or `ffmpeg`/`ffprobe` if on PATH).

### 3. Install & Run Backend (FastAPI)
```powershell
cd apps\api
uv venv --python 3.12 .venv
uv pip install --python .venv\Scripts\python.exe -r requirements.txt
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 4. Install & Run Frontend (3D Isometric Office)
In a second terminal:
```powershell
cd apps\web
npm install
npm run dev
```
Navigate to `http://127.0.0.1:5173`.

---

## Option B — Docker Compose Infrastructure (Self-Hosted n8n, Optional Postgres & Redis)

Keep GPU-heavy Python/FFmpeg workers native on Windows, and run orchestration infrastructure in Docker:

```powershell
# Start n8n only (uses SQLite in FastAPI)
docker compose up -d n8n

# Optional: also start local PostgreSQL and Redis
docker compose --profile postgres --profile redis up -d
```

Then import `apps/automation/workflows/production_pipeline.json` at `http://127.0.0.1:5678`.

---

## Optional: Local Whisper Setup (Real Offline Transcription)

### Option 1: whisper.cpp (MIT, Ultra-Fast C++)
1. Download a Windows release binary of `whisper-cli.exe` from https://github.com/ggml-org/whisper.cpp/releases and place it in `tools/whisper/whisper-cli.exe`.
2. Download `ggml-tiny.bin` or `ggml-base.bin` into `tools/whisper/`.
3. Set in `.env`:
   ```ini
   WHISPER_PROVIDER=whispercpp
   WHISPER_CPP_BIN=C:\path\to\tools\whisper\whisper-cli.exe
   WHISPER_CPP_MODEL_PATH=C:\path\to\tools\whisper\ggml-tiny.bin
   ```

### Option 2: faster-whisper (MIT, Python CUDA/CPU)
```powershell
cd apps\api
uv pip install --python .venv\Scripts\python.exe faster-whisper
```
Set `WHISPER_PROVIDER=faster_whisper` in `.env`.

---

## Local Persistent Browser Profile Setup (Playwright Distribution)

Browser profiles are stored locally under:
```text
storage/browser_profiles/
  youtube/
  tiktok/
  instagram/
  facebook/
```
They are git-ignored and never exposed over HTTP.

1. Install Playwright and Chromium into the backend venv:
   ```powershell
   cd apps\api
   uv pip install --python .venv\Scripts\python.exe playwright
   .venv\Scripts\playwright.exe install chromium
   ```
2. Launch manual authentication for each platform you intend to use:
   ```powershell
   .venv\Scripts\python.exe scripts\setup_browser_profile.py youtube
   .venv\Scripts\python.exe scripts\setup_browser_profile.py tiktok
   .venv\Scripts\python.exe scripts\setup_browser_profile.py instagram
   .venv\Scripts\python.exe scripts\setup_browser_profile.py facebook
   ```
3. Sign in manually inside the Chromium window (complete any 2FA/CAPTCHA yourself), then close the browser window.
4. Set `DISTRIBUTION_UPLOADER_MODE=playwright` in `.env` when ready to open pre-authenticated studio upload flows with explicit manual publish confirmation.
