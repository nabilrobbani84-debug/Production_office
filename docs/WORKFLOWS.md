# Production Workflows & State Machine

## 15 Supported Production Statuses

```text
queued -> planning -> script_generation -> video_generation ->
voice_generation -> subtitle_generation -> rendering -> qa_pending
   |
   +--> [Human Approval Gate]
          |-- approved -> upload_queued -> uploading -> published
          `-- rejected -> (regenerate -> queued) | cancelled
```

Terminal / recovery states: `failed`, `cancelled`.

## Agent-to-Stage Live Office Mapping
When a production job moves through the pipeline, FastAPI updates the corresponding agent in SQLite and pushes `agent_updated` over `/ws/office`, animating the 3D avatar and floating tag in real time:

| Stage | Active 3D Room | Active Agent(s) |
| --- | --- | --- |
| `planning` | Room A — AI Planning | `AI Director` |
| `script_generation` | Room A — AI Planning | `AI Director`, `Script Agent` |
| `video_generation` | Room B — Video Production | `Muse AI`, `Video Team` |
| `voice_generation` | Room C — Voice & Audio | `Voice Agent` |
| `subtitle_generation` | Room D — Subtitles | `Subtitle Agent` |
| `rendering` | Room B — Video Production | `Video Team` |
| `qa_pending` | Room E — QA Room | `QA Team`, `Bot Status` |
| `uploading` | Room F — Distribution | `TikTok Bot`, `YouTube Bot`, `Instagram Bot`, `Facebook Bot` |

## n8n Integration
Import `apps/automation/workflows/production_pipeline.json` into local self-hosted n8n (`http://127.0.0.1:5678`).
- Outbound: FastAPI dispatches `POST /webhook/vaipo-production` and `POST /webhook/vaipo-qa-approval` with `X-Webhook-Secret`.
- Inbound: n8n posts stage updates to `POST /api/v1/webhooks/n8n` with `X-Webhook-Secret`.
- Fallback: When `PIPELINE_EXECUTOR=auto` and n8n is not running, FastAPI executes the local Python pipeline automatically without failing.
