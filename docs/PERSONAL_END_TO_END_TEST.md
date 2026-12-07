# Personal End-to-End Test Report — Virtual AI Production Office

**Test Mode**: Zero-Budget Local Mock Production (0 Muse AI tokens consumed)  
**Environment**: Windows localhost (`127.0.0.1:8000` FastAPI + `127.0.0.1:5173` Vite R3F)

---

## Automated Test Suites Executed
1. **Backend (`apps/api/.venv/Scripts/pytest.exe -v`)**: **9/9 passed**
   - `test_health_and_seeded_office`: Verified `/api/v1/health`, 6 seeded departments, 12 seeded agents.
   - `test_auth_protects_sensitive_endpoints`: Verified unauthenticated `POST /api/v1/production/jobs` returns `401`.
   - `test_invalid_job_handling`: Verified `404` on nonexistent job and QA request.
   - `test_webhook_secret_validation`: Verified `X-Webhook-Secret` rejects invalid secrets (`401`) and accepts valid secret (`200`).
   - `test_ffmpeg_command_generation_and_windows_escaping`: Verified Windows path escaping for `libass` `subtitles` filter and `sidechaincompress` + `amix`.
   - `test_real_media_pipeline_and_qa_validation`: Executed `MockMuseAIProvider` (0 tokens) -> `MockTTSProvider` -> `MockSubtitleProvider` -> real `FFmpegRenderer` -> real `QAValidator` (FFprobe + `volumedetect` + SRT validation).
   - `test_full_job_lifecycle_qa_approval_gate_and_uploaders`: Verified unapproved job blocked from distribution (`403`), full pipeline to `qa_pending`, duplicate QA request prevention, human approval, and honest `manual_confirmation_required` uploader simulation.
   - `test_rejection_blocks_distribution_and_invalid_webhook_transition`: Verified rejected jobs cannot transition to `published` (`409`) or enter distribution (`403`).
   - `test_uploader_adapters_and_system_endpoints`: Verified profile paths are never exposed and `/api/v1/system/status`, `/gpu`, `/muse-balance` return live telemetry.

2. **Frontend (`apps/web/npm run test` & `npm run build`)**: **6/6 passed**, clean TypeScript + Vite production bundle.

3. **Live Localhost E2E Verification**:
   - Created and ran `Midnight Studio Launch Demo` (`job-1f981398`) on live `:8000` with `Windows SAPI5` spoken WAV (`880 KB`), `FFmpeg` rendered `1080x1920` MP4 (`3.7 MB`), and `FFprobe` QA `passed: true`.
   - Verified Vite proxy (`http://127.0.0.1:5173/`), MP4 streaming (`200 video/mp4`), and WebSocket `/ws/office` snapshot + ping/pong.

---

## Mock vs. Real Muse AI Distinction
- **Mock Mode (`MUSE_PROVIDER=mock`, default)**: Uses `MockMuseAIProvider` to synthesize a real playable H.264 MP4 via local FFmpeg (`0` Muse AI tokens consumed).
- **Real Muse AI Mode (`MUSE_PROVIDER=http`)**: Requires configuring `MUSE_API_BASE_URL` and `MUSE_API_KEY` in `.env` or the **Studio Hub -> Setup Wizard & Settings** UI.
