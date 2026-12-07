# n8n Production Workflow Integration

This folder contains the self-hosted n8n workflow definition for **Virtual AI Production Office**:

- Workflow JSON: `apps/automation/workflows/production_pipeline.json`
- Official n8n repository: https://github.com/n8n-io/n8n

## Source-of-Truth Design

FastAPI (`apps/api`) owns the SQLite/PostgreSQL database, job state transitions, approval gate, and production media records. n8n acts as an external workflow orchestrator communicating over authenticated local webhooks (`X-Webhook-Secret`).

## Importing into Local n8n

1. Start self-hosted n8n via Docker Compose:
   ```powershell
   docker compose up -d n8n
   ```
2. Open `http://127.0.0.1:5678` in your browser and complete initial local n8n owner setup.
3. Click **Workflows -> Import from File** and select:
   `apps/automation/workflows/production_pipeline.json`
4. Verify `N8N_WEBHOOK_SECRET` in your root `.env` matches what Docker Compose passes into the n8n container.
5. Activate the workflow.

## Security Notes

- Never expose the n8n webhook endpoint directly to the public internet.
- Every inbound webhook sent from n8n to FastAPI (`POST /api/v1/webhooks/n8n`) is verified using constant-time HMAC comparison against `N8N_WEBHOOK_SECRET`.
- If n8n is offline (e.g., native Windows Option A development without Docker), FastAPI's `PIPELINE_EXECUTOR=auto` gracefully runs the local Python production worker while preserving full state consistency.
