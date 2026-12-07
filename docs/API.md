# Backend REST & WebSocket API Reference

Base URL: `http://127.0.0.1:8000`
Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

## Authentication
- `POST /api/v1/auth/login` — Body `{ "username": "admin", "password": "..." }` -> returns `{ "access_token", "token_type": "bearer", "username", "role" }`.
- `GET /api/v1/auth/me` — Requires `Authorization: Bearer <token>`.
- Sensitive write endpoints require a valid operator JWT Bearer token.
- Inbound n8n callbacks (`POST /api/v1/webhooks/n8n`) require `X-Webhook-Secret: <N8N_WEBHOOK_SECRET>`.

## Endpoints

### Health & Office Entities
- `GET /api/v1/health` — Service health and active WebSocket client count.
- `GET /api/v1/agents` — List all 12 virtual office agents with live status and 3D coordinates.
- `GET /api/v1/agents/{agent_id}` — Fetch single agent.
- `PATCH /api/v1/agents/{agent_id}` *(Auth)* — Update agent status, current task, or progress (broadcasts `agent_updated`).
- `GET /api/v1/departments` — List Rooms A–F with assigned agents.
- `GET /api/v1/departments/{department_id}` — Fetch single department.

### Production Jobs & QA Approval Gate
- `GET /api/v1/production/jobs` — List all jobs with assets, QA reports, and approvals.
- `POST /api/v1/production/jobs` *(Auth)* — Create a production job (optional `auto_start: true`).
- `GET /api/v1/production/jobs/{job_id}` — Detailed job state.
- `POST /api/v1/production/jobs/{job_id}/start` *(Auth)* — Trigger n8n production webhook and/or local pipeline worker.
- `POST /api/v1/production/jobs/{job_id}/cancel` *(Auth)* — Cancel active pipeline execution.
- `POST /api/v1/production/jobs/{job_id}/qa/request` *(Auth)* — Triggered by clicking the 3D QA Computer; runs real FFprobe + SRT + audio QA validation, prevents duplicate open approval requests, highlights QA Team, and dispatches n8n QA webhook.
- `POST /api/v1/production/jobs/{job_id}/qa/approve` *(Auth)* — Strictly validates job is `qa_pending` AND `qa_report.passed === true`, records approval, and creates `DistributionJob` entries.
- `POST /api/v1/production/jobs/{job_id}/qa/reject` *(Auth)* — Marks job `rejected` and blocks distribution.
- `POST /api/v1/production/jobs/{job_id}/qa/regenerate` *(Auth)* — Increments regenerate counter and re-runs local pipeline.
- `GET /api/v1/production/jobs/{job_id}/assets` — List generated assets (script, raw_video, voice_audio, subtitles, final_video).
- `GET /api/v1/production/jobs/{job_id}/assets/{asset_id}/file` — Streams local media file safely within `storage/` (explicitly blocks `browser_profiles/`).

### Distribution & Uploaders
- `GET /api/v1/distribution/accounts` — Profile initialization & uploader mode for YouTube, TikTok, Instagram, Facebook (never exposes local filesystem paths or cookies).
- `GET /api/v1/distribution/jobs` — List distribution queue items.
- `POST /api/v1/distribution/jobs` *(Auth)* — Enqueue upload (strictly returns `403 Forbidden` unless parent job is human-approved).
- `POST /api/v1/distribution/jobs/{job_id}/upload` *(Auth)* — Runs platform adapter (verifies approval gate again; returns honest `manual_confirmation_required` or `login_required` when manual action is required).

### System Telemetry & Webhooks
- `GET /api/v1/system/status` — CPU, RAM, Disk, GPU, FFmpeg filter verification, n8n connectivity, active providers.
- `GET /api/v1/system/gpu` — NVIDIA GPU name, utilization, VRAM used/total, active GPU concurrency tasks.
- `GET /api/v1/system/muse-balance` — Muse AI token balance (live when configured, estimate in mock mode).
- `POST /api/v1/webhooks/n8n` *(X-Webhook-Secret)* — Authenticated state transition & agent status sync from n8n.

### Live WebSocket (`WS /ws/office`)
Emits JSON events:
- `office_snapshot` (on connect)
- `agent_updated`
- `job_updated`
- `qa_requested`
- `approval_updated`
- `distribution_updated`
- `notification`
