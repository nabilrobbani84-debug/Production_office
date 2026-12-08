export type AgentStatus = "active" | "idle" | "offline" | "processing" | "error";

export type ProductionStage =
  | "queued"
  | "planning"
  | "script_generation"
  | "video_generation"
  | "voice_generation"
  | "subtitle_generation"
  | "rendering"
  | "qa_pending"
  | "approved"
  | "rejected"
  | "upload_queued"
  | "uploading"
  | "published"
  | "failed"
  | "cancelled";

export type AspectRatio = "9:16" | "16:9" | "1:1";
export type PlatformName = "youtube" | "tiktok" | "instagram" | "facebook";

export interface OfficeAgent {
  id: string;
  name: string;
  department: string;
  role: string;
  status: AgentStatus;
  position: [number, number, number];
  current_task?: string | null;
  progress?: number;
  updated_at?: string;
}

export interface Department {
  id: string;
  name: string;
  room_code: string;
  description: string;
  status: string;
  agents: OfficeAgent[];
}

export interface ProductionAsset {
  id: string;
  job_id: string;
  asset_type: string;
  file_path: string;
  mime_type: string;
  file_size: number;
  created_at: string;
}

export interface Approval {
  id: string;
  job_id: string;
  approval_type: string;
  status: string;
  notes?: string | null;
  requested_by: string;
  decided_by?: string | null;
  requested_at: string;
  approved_at?: string | null;
  rejected_at?: string | null;
}

export interface QAReport {
  job_id: string;
  status: string;
  passed: boolean;
  checks: Record<string, boolean>;
  metrics?: Record<string, unknown>;
  warnings: string[];
  errors: string[];
}

export interface ProductionJob {
  id: string;
  title: string;
  description: string;
  script: string;
  status: ProductionStage;
  production_stage: ProductionStage;
  target_platforms: PlatformName[];
  aspect_ratio: AspectRatio;
  duration_seconds: number;
  progress: number;
  qa_report?: QAReport | null;
  error_message?: string | null;
  regenerate_count: number;
  created_at: string;
  updated_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  assets: ProductionAsset[];
  approvals: Approval[];
}

export interface DistributionAccount {
  platform: PlatformName;
  adapter: string;
  profile_initialized: boolean;
  auth_status: string;
  uploader_mode: string;
  notes: string;
}

export interface DistributionJob {
  id: string;
  production_job_id: string;
  platform: PlatformName;
  status: string;
  scheduled_at?: string | null;
  uploaded_at?: string | null;
  platform_post_id?: string | null;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface GPUInfo {
  available: boolean;
  name: string;
  utilization_percent: number | null;
  vram_used_mb: number | null;
  vram_total_mb: number | null;
  vram_free_mb: number | null;
  active_gpu_tasks: number;
  max_concurrent_gpu_jobs: number;
}

export interface SystemStatus {
  status: string;
  environment: string;
  websocket_clients: number;
  pending_qa_jobs: number;
  n8n_online: boolean;
  ffmpeg: {
    ffmpeg_executable: string;
    ok: boolean;
    filters: Record<string, boolean>;
    error?: string | null;
  };
  providers: {
    planning: string;
    video: string;
    tts: string;
    whisper: string;
    distribution: string;
  };
  hardware: {
    cpu_percent: number;
    ram_used_gb: number;
    ram_total_gb: number;
    ram_percent: number;
    disk_free_gb: number;
    disk_total_gb: number;
    disk_percent: number;
    active_production_jobs: number;
    gpu: GPUInfo;
  };
}

export interface MuseBalance {
  provider: string;
  mode: string;
  configured: boolean;
  balance_tokens: number;
  source: string;
  note: string;
}

export interface ToastItem {
  id: string;
  level: "info" | "success" | "warning" | "error";
  title: string;
  message: string;
}

export type CharacterSocialState =
  | "IDLE"
  | "WALKING"
  | "WORKING"
  | "TALKING"
  | "LISTENING"
  | "THINKING"
  | "TYPING"
  | "DISCUSSING"
  | "PRESENTING"
  | "CELEBRATING"
  | "ERROR_REVIEW";

export interface AgentSocialSnapshot {
  agent_id: string;
  social_state: CharacterSocialState;
  target_agent_id?: string | null;
  target_position?: [number, number, number] | null;
  speech_text?: string | null;
  conversation_id?: string | null;
  source_kind?: string;
  updated_at?: number;
}

export interface CollabMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  sender_color: string;
  receiver_id?: string | null;
  receiver_name?: string | null;
  department_id?: string | null;
  message_type: string;
  content: string;
  related_task_id?: string | null;
  context_ref?: string | null;
  status: string;
  priority: string;
  source_kind: "confirmed_production" | "user_directed" | "meeting" | "ai_discussion" | "ambient" | string;
  created_at: string;
}

export interface CollabConversation {
  id: string;
  conversation_type: string;
  title: string;
  related_task_id?: string | null;
  source_kind: string;
  participants: string[];
  message_count: number;
  last_message?: CollabMessage | null;
  created_at: string;
  updated_at: string;
}

export interface MeetingActionItem {
  id: string;
  assigned_agent_id: string;
  task_description: string;
  status: string;
  deadline?: string | null;
}

export interface CollabMeeting {
  id: string;
  conversation_id?: string | null;
  title: string;
  agenda: string;
  status: string;
  started_at: string;
  ended_at?: string | null;
  summary?: string | null;
  participants: Array<{ agent_id: string; attendance_status: string }>;
  action_items: MeetingActionItem[];
}
