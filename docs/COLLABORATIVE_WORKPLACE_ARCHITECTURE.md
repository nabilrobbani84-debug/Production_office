# Multi-Agent Collaborative Workplace — Technical Architecture

**Project**: Virtual AI Production Office  
**Date**: 2026-12-08

## 1. Existing Architecture Audit
- **Backend (`apps/api`)**: FastAPI + SQLAlchemy 2.0 + SQLite (`vaipo.db`) + Alembic (`0001_initial_schema`, `0002_personal_production`), WebSocket `/ws/office` (`ws_manager`), local media pipeline (`workers/pipeline.py`), seeded 6 departments + 12 agents (`core/seed.py`).
- **Frontend (`apps/web`)**: React 18 + TypeScript + React Three Fiber + Three.js r170 + Zustand (`officeStore.ts`), live WebSocket sync (`useOfficeSync.ts`), rigged CC0 GLB robot avatars (`robot_agent.glb` with 14 skeletal clips), PBR architectural 6-room office.

## 2. New Collaboration Subsystems
1. **Database Tables (Migration `0003_collaborative_workplace`)**:
   - `agent_profiles`: Indonesian personality config, communication tone, voice profile, and authority rules linked to `office_agents`.
   - `conversations` & `conversation_participants`: Supports `team`, `department`, `direct`, `task`, `meeting`, and `ambient` threads.
   - `messages`: Full structured messages (`sender_id`, `receiver_id`, `department_id`, `message_type`, `related_task_id`, `context_ref`, `priority`, `status`, `source_kind`).
   - `meetings`, `meeting_participants`, `meeting_action_items`: Durable meeting records with turn-by-turn discussion, generated summary, and tracked action items.
   - `agent_activities`: Audit trail of agent social & work activities.
2. **Backend Orchestration Modules (`apps/api/app/services/collaboration/`)**:
   - `agent_registry.py`: Agent personas, roles, voice parameters, and truth/authority guardrails.
   - `conversation_manager.py`: Context-aware event triggers (`SCRIPT_COMPLETED`, `VOICE_COMPLETED`, `RENDER_COMPLETED`, `QA_REVISION_REQUESTED`, `TASK_COMPLETED`), deduplication, user-to-agent DB-grounded replies, and real-time WebSocket publishing (`AGENT_MESSAGE_SENT`, `AGENT_TYPING`, `AGENT_TALKING`, `AGENT_LISTENING`, `AGENT_DISCUSSION_STARTED`, `AGENT_DISCUSSION_ENDED`, `MEETING_STARTED`, `MEETING_ENDED`, `QA_REVISION_REQUESTED`).
   - `meeting_manager.py`: Sequential multi-agent meetings with smooth 3D movement to Room A's conference table, structured turn-taking, summary generation, and action items.
3. **3D Social Interaction & UI (`apps/web`)**:
   - 11 character social states (`IDLE`, `WALKING`, `WORKING`, `TALKING`, `LISTENING`, `THINKING`, `TYPING`, `DISCUSSING`, `PRESENTING`, `CELEBRATING`, `ERROR_REVIEW`) mapped cleanly onto `robot_agent.glb`'s verified skeletal clips.
   - Smooth position/rotation interpolation for meeting attendance and peer discussions.
   - Modern rounded white 3D `SpeechBubble3D` with priority cap (max 1 per agent, max 3 active concurrently) and click-to-open thread.
   - Integrated `TeamChatPanel` (All Team, Departments, Direct Chat, Meetings, Task Threads, Search, Agent Filter, click-to-focus camera) and optional queued browser Web Speech API audio engine (muted by default).

## 3. Truthfulness & Safety Policy
Every message explicitly declares its `source_kind`:
- `confirmed_production`: Driven by actual FastAPI pipeline/QA/approval state changes.
- `user_directed`: Answers user prompts strictly from live SQLite records (never fabricates completed work).
- `meeting`: Structured team coordination with persisted summary & action items.
- `ambient`: Low-frequency optional office chatter (toggleable, visually tagged `Ambient`).
