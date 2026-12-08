import type {
  AspectRatio,
  CollabConversation,
  CollabMeeting,
  CollabMessage,
  Department,
  DistributionAccount,
  DistributionJob,
  MuseBalance,
  OfficeAgent,
  PlatformName,
  ProductionJob,
  QAReport,
  SystemStatus,
} from "../types/office";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

const TOKEN_STORAGE_KEY = "vaipo_operator_token";

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body?.detail)) {
        detail = body.detail.map((d: { msg?: string }) => d.msg).join("; ");
      }
    } catch {
      // keep default detail
    }
    throw new ApiError(res.status, detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ access_token: string; token_type: string; username: string; role: string }>(
      "/api/v1/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ username, password }),
      }
    ),

  me: () => request<{ id: string; username: string; role: string }>("/api/v1/auth/me"),

  getAgents: () => request<OfficeAgent[]>("/api/v1/agents"),
  getDepartments: () => request<Department[]>("/api/v1/departments"),
  getJobs: () => request<ProductionJob[]>("/api/v1/production/jobs"),
  getJob: (jobId: string) => request<ProductionJob>(`/api/v1/production/jobs/${jobId}`),

  createJob: (payload: {
    title: string;
    description: string;
    script?: string;
    target_platforms: PlatformName[];
    aspect_ratio: AspectRatio;
    duration_seconds: number;
    auto_start: boolean;
  }) =>
    request<ProductionJob>("/api/v1/production/jobs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  startJob: (jobId: string) =>
    request<{ job: ProductionJob; local_worker_scheduled: boolean }>(
      `/api/v1/production/jobs/${jobId}/start`,
      { method: "POST" }
    ),

  cancelJob: (jobId: string) =>
    request<ProductionJob>(`/api/v1/production/jobs/${jobId}/cancel`, {
      method: "POST",
    }),

  requestQAReview: (jobId: string, notes?: string) =>
    request<{
      job: ProductionJob;
      approval: { id: string; status: string };
      qa_report: QAReport;
      duplicate_prevented: boolean;
      n8n_webhook: { dispatched: boolean; n8n_reachable: boolean; detail: string };
    }>(`/api/v1/production/jobs/${jobId}/qa/request`, {
      method: "POST",
      body: JSON.stringify({
        source: "virtual-office",
        department: "qa",
        notes,
      }),
    }),

  approveJob: (jobId: string, notes?: string) =>
    request<{ job: ProductionJob; queued_distribution_platforms: string[] }>(
      `/api/v1/production/jobs/${jobId}/qa/approve`,
      {
        method: "POST",
        body: JSON.stringify({ notes }),
      }
    ),

  rejectJob: (jobId: string, notes?: string) =>
    request<{ job: ProductionJob }>(`/api/v1/production/jobs/${jobId}/qa/reject`, {
      method: "POST",
      body: JSON.stringify({ notes }),
    }),

  regenerateJob: (jobId: string, notes?: string) =>
    request<{ job: ProductionJob; regenerating: boolean }>(
      `/api/v1/production/jobs/${jobId}/qa/regenerate`,
      {
        method: "POST",
        body: JSON.stringify({ notes }),
      }
    ),

  getAssetFileUrl: (jobId: string, assetId: string) =>
    `/api/v1/production/jobs/${jobId}/assets/${assetId}/file`,

  getDistributionAccounts: () => request<DistributionAccount[]>("/api/v1/distribution/accounts"),
  getDistributionJobs: () => request<DistributionJob[]>("/api/v1/distribution/jobs"),

  triggerUpload: (distJobId: string) =>
    request<{
      distribution_job: DistributionJob;
      confirmed: boolean;
      requires_manual_action: boolean;
      message: string;
    }>(`/api/v1/distribution/jobs/${distJobId}/upload`, {
      method: "POST",
    }),

  getSystemStatus: () => request<SystemStatus>("/api/v1/system/status"),
  getMuseBalance: () => request<MuseBalance>("/api/v1/system/muse-balance"),

  // Personal Production APIs
  getPersonalSettings: () => request<Record<string, unknown>>("/api/v1/settings"),
  updatePersonalSettings: (payload: Record<string, unknown>) =>
    request<Record<string, unknown>>("/api/v1/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  resetPersonalSettings: () =>
    request<Record<string, unknown>>("/api/v1/settings/reset", { method: "POST" }),

  getTemplates: () =>
    request<
      Array<{
        id: string;
        name: string;
        category: string;
        description: string;
        aspect_ratio: AspectRatio;
        duration_seconds: number;
        target_platforms: PlatformName[];
      }>
    >("/api/v1/templates"),

  getMuseUsage: () =>
    request<{
      initial_balance_tokens: number;
      estimated_remaining_tokens: number;
      daily_tokens_used: number;
      total_tokens_used: number;
      max_job_budget: number;
      max_daily_budget: number;
      provider_mode: string;
    }>("/api/v1/muse/usage"),

  getScheduledTasks: () =>
    request<
      Array<{
        id: string;
        task_type: string;
        target_id: string;
        title: string;
        run_at: string;
        status: string;
      }>
    >("/api/v1/scheduler/tasks"),
  createScheduledTask: (payload: {
    task_type: "production" | "publication";
    target_id: string;
    title: string;
    run_at: string;
  }) =>
    request("/api/v1/scheduler/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  pauseScheduledTask: (id: string) =>
    request(`/api/v1/scheduler/tasks/${id}/pause`, { method: "POST" }),
  resumeScheduledTask: (id: string) =>
    request(`/api/v1/scheduler/tasks/${id}/resume`, { method: "POST" }),
  deleteScheduledTask: (id: string) =>
    request(`/api/v1/scheduler/tasks/${id}`, { method: "DELETE" }),

  getBackups: () =>
    request<Array<{ filename: string; size_bytes: number; created_at: string }>>("/api/v1/backups"),
  createBackup: () =>
    request<{ filename: string; size_bytes: number }>("/api/v1/backups", { method: "POST" }),
  restoreBackup: (filename: string) =>
    request<{ restored: boolean }>(`/api/v1/backups/${filename}/restore`, { method: "POST" }),
  deleteBackup: (filename: string) =>
    request(`/api/v1/backups/${filename}`, { method: "DELETE" }),

  getDiagnostics: () =>
    request<{
      timestamp: string;
      backend: string;
      database: string;
      n8n: string;
      ffmpeg: { ok: boolean };
      tts: { provider: string; voice: string };
      whisper: { provider: string; model: string };
      recent_logs: string[];
    }>("/api/v1/diagnostics"),

  // Multi-Agent Collaboration APIs
  getConversations: (params?: { conversation_type?: string; agent_id?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.conversation_type) sp.set("conversation_type", params.conversation_type);
    if (params?.agent_id) sp.set("agent_id", params.agent_id);
    if (params?.q) sp.set("q", params.q);
    const qs = sp.toString();
    return request<CollabConversation[]>(`/api/v1/collaboration/conversations${qs ? `?${qs}` : ""}`);
  },
  getMessages: (params?: { q?: string; agent_id?: string; department_id?: string; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set("q", params.q);
    if (params?.agent_id) sp.set("agent_id", params.agent_id);
    if (params?.department_id) sp.set("department_id", params.department_id);
    if (params?.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString();
    return request<CollabMessage[]>(`/api/v1/collaboration/messages${qs ? `?${qs}` : ""}`);
  },
  sendUserChat: (payload: { target_agent_id: string; content: string; related_task_id?: string }) =>
    request<{
      conversation_id: string;
      user_message: CollabMessage;
      agent_reply: CollabMessage;
    }>("/api/v1/collaboration/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  startDiscussion: (payload: {
    sender_id: string;
    receiver_id: string;
    topic: string;
    related_task_id?: string;
  }) =>
    request<{ conversation: CollabConversation; messages: CollabMessage[] }>(
      "/api/v1/collaboration/discussions",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  getMeetings: () => request<CollabMeeting[]>("/api/v1/collaboration/meetings"),
  startMeeting: (payload: {
    title: string;
    agenda: string;
    participant_ids: string[];
    related_task_id?: string;
  }) =>
    request<{ meeting: CollabMeeting; messages: CollabMessage[] }>(
      "/api/v1/collaboration/meetings/start",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  getCollabSettings: () => request<{ ambient_enabled: boolean }>("/api/v1/collaboration/settings"),
  updateCollabSettings: (ambient_enabled: boolean) =>
    request<{ ambient_enabled: boolean }>("/api/v1/collaboration/settings", {
      method: "PUT",
      body: JSON.stringify({ ambient_enabled }),
    }),
  triggerAmbientPulse: () =>
    request<{ triggered: boolean; messages?: CollabMessage[] }>(
      "/api/v1/collaboration/ambient/pulse",
      { method: "POST" }
    ),
};
