import React, { useEffect, useState } from "react";
import {
  Activity,
  Archive,
  Calendar,
  Copy,
  Database,
  Download,
  FolderOpen,
  Play,
  Pause,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  X,
} from "lucide-react";
import { api, ApiError } from "../../services/api";
import { useOfficeStore } from "../../stores/officeStore";

type HubTab = "setup" | "media" | "scheduler" | "backups";

export const PersonalStudioModal: React.FC = () => {
  const open = useOfficeStore((s) => s.personalHubOpen);
  const setOpen = useOfficeStore((s) => s.setPersonalHubOpen);
  const jobs = useOfficeStore((s) => s.jobs);
  const selectJob = useOfficeStore((s) => s.selectJob);
  const authToken = useOfficeStore((s) => s.authToken);
  const setAuthModalOpen = useOfficeStore((s) => s.setAuthModalOpen);
  const addToast = useOfficeStore((s) => s.addToast);

  const [tab, setTab] = useState<HubTab>("setup");
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [mediaFilter, setMediaFilter] = useState("");
  const [tasks, setTasks] = useState<
    Array<{ id: string; task_type: string; target_id: string; title: string; run_at: string; status: string }>
  >([]);
  const [backups, setBackups] = useState<Array<{ filename: string; size_bytes: number; created_at: string }>>([]);
  const [diagnostics, setDiagnostics] = useState<{
    timestamp: string;
    backend: string;
    database: string;
    n8n: string;
    ffmpeg: { ok: boolean };
    tts: { provider: string; voice: string };
    whisper: { provider: string; model: string };
    recent_logs: string[];
  } | null>(null);

  const [schedJobId, setSchedJobId] = useState("");
  const [schedTime, setSchedTime] = useState("");
  const [busy, setBusy] = useState(false);

  const loadTab = async (activeTab: HubTab) => {
    try {
      if (activeTab === "setup") {
        setSettings(await api.getPersonalSettings());
      } else if (activeTab === "scheduler") {
        setTasks(await api.getScheduledTasks());
      } else if (activeTab === "backups") {
        const [b, d] = await Promise.all([api.getBackups(), api.getDiagnostics()]);
        setBackups(b);
        setDiagnostics(d);
      }
    } catch {
      // ignore background fetch errors
    }
  };

  useEffect(() => {
    if (open) {
      loadTab(tab);
    }
  }, [open, tab]);

  if (!open) return null;

  const ensureAuth = () => {
    if (!authToken) {
      addToast({ level: "warning", title: "Sign In Required", message: "Sign in as operator first." });
      setAuthModalOpen(true);
      return false;
    }
    return true;
  };

  const handleSaveSettings = async () => {
    if (!ensureAuth()) return;
    setBusy(true);
    try {
      const updated = await api.updatePersonalSettings({ ...settings, setup_completed: true });
      setSettings(updated);
      addToast({ level: "success", title: "Settings Saved", message: "Personal studio configuration persisted." });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setAuthModalOpen(true);
      addToast({ level: "error", title: "Save Failed", message: err instanceof Error ? err.message : "Error" });
    } finally {
      setBusy(false);
    }
  };

  const handleResetSettings = async () => {
    if (!ensureAuth()) return;
    setBusy(true);
    try {
      setSettings(await api.resetPersonalSettings());
      addToast({ level: "info", title: "Settings Reset", message: "Restored default studio configuration." });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth() || !schedJobId || !schedTime) return;
    const job = jobs.find((j) => j.id === schedJobId);
    if (!job) return;
    setBusy(true);
    try {
      await api.createScheduledTask({
        task_type: job.status === "approved" ? "publication" : "production",
        target_id: job.id,
        title: job.title,
        run_at: new Date(schedTime).toISOString(),
      });
      setTasks(await api.getScheduledTasks());
      addToast({ level: "success", title: "Scheduled", message: `Task scheduled for ${job.title}.` });
    } catch (err) {
      addToast({ level: "error", title: "Schedule Failed", message: err instanceof Error ? err.message : "Error" });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBackup = async () => {
    if (!ensureAuth()) return;
    setBusy(true);
    try {
      const res = await api.createBackup();
      setBackups(await api.getBackups());
      addToast({ level: "success", title: "Backup Created", message: res.filename });
    } finally {
      setBusy(false);
    }
  };

  const handleExportDiagnostics = () => {
    if (!diagnostics) return;
    const blob = new Blob([JSON.stringify(diagnostics, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vaipo_diagnostics_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredMediaJobs = jobs.filter(
    (j) =>
      j.assets.length > 0 &&
      (j.title.toLowerCase().includes(mediaFilter.toLowerCase()) ||
        j.id.toLowerCase().includes(mediaFilter.toLowerCase()))
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="flex h-[min(86vh,720px)] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-700/80 bg-[#081327] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Sliders className="h-4 w-4 text-amber-400" />
            <span>Personal Studio Hub</span>
          </div>
          <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-800 bg-[#071022] px-4 py-2 text-xs">
          {(
            [
              ["setup", "Setup Wizard & Settings", Sliders],
              ["media", "Media Library", FolderOpen],
              ["scheduler", "Personal Scheduler", Calendar],
              ["backups", "Backups & Diagnostics", Archive],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium ${
                tab === id ? "bg-slate-800 text-amber-300" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 text-xs">
          {tab === "setup" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-2 rounded border border-slate-800 bg-[#0b1830] p-3">
                  <div className="font-semibold text-amber-300">Muse AI &amp; Token Budget</div>
                  <label className="block">
                    <span className="text-slate-400">Muse Provider Mode</span>
                    <select
                      value={String(settings.muse_provider ?? "mock")}
                      onChange={(e) => setSettings({ ...settings, muse_provider: e.target.value })}
                      className="mt-1 w-full rounded border border-slate-700 bg-[#071022] px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="mock">mock (0 tokens — safe local FFmpeg)</option>
                      <option value="http">http (live Muse AI API)</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-slate-400">Muse API Base URL</span>
                    <input
                      type="text"
                      value={String(settings.muse_api_base_url ?? "")}
                      onChange={(e) => setSettings({ ...settings, muse_api_base_url: e.target.value })}
                      placeholder="https://api.muse..."
                      className="mt-1 w-full rounded border border-slate-700 bg-[#071022] px-2.5 py-1.5 text-slate-100"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-400">Muse API Key (masked after save)</span>
                    <input
                      type="password"
                      value={String(settings.muse_api_key ?? "")}
                      onChange={(e) => setSettings({ ...settings, muse_api_key: e.target.value })}
                      placeholder="Enter key to update"
                      className="mt-1 w-full rounded border border-slate-700 bg-[#071022] px-2.5 py-1.5 text-slate-100"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-slate-400">Max Job Budget</span>
                      <input
                        type="number"
                        value={Number(settings.muse_max_job_budget ?? 50000)}
                        onChange={(e) => setSettings({ ...settings, muse_max_job_budget: Number(e.target.value) })}
                        className="mt-1 w-full rounded border border-slate-700 bg-[#071022] px-2 py-1.5 text-slate-100"
                      />
                    </label>
                    <label className="block">
                      <span className="text-slate-400">Max Daily Budget</span>
                      <input
                        type="number"
                        value={Number(settings.muse_max_daily_budget ?? 200000)}
                        onChange={(e) => setSettings({ ...settings, muse_max_daily_budget: Number(e.target.value) })}
                        className="mt-1 w-full rounded border border-slate-700 bg-[#071022] px-2 py-1.5 text-slate-100"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2 rounded border border-slate-800 bg-[#0b1830] p-3">
                  <div className="font-semibold text-amber-300">Local AI, Video &amp; Distribution</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-slate-400">TTS Provider</span>
                      <select
                        value={String(settings.tts_provider ?? "sapi5")}
                        onChange={(e) => setSettings({ ...settings, tts_provider: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-700 bg-[#071022] px-2 py-1.5 text-slate-100"
                      >
                        <option value="sapi5">Windows SAPI5 (Offline)</option>
                        <option value="kokoro">Kokoro-82M (Apache 2.0)</option>
                        <option value="piper">Piper (Local)</option>
                        <option value="mock">Mock WAV</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-slate-400">Whisper Model</span>
                      <select
                        value={String(settings.whisper_model ?? "tiny")}
                        onChange={(e) => setSettings({ ...settings, whisper_model: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-700 bg-[#071022] px-2 py-1.5 text-slate-100"
                      >
                        <option value="tiny">tiny</option>
                        <option value="base">base</option>
                        <option value="small">small</option>
                      </select>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-slate-400">Default Aspect Ratio</span>
                      <select
                        value={String(settings.default_aspect_ratio ?? "9:16")}
                        onChange={(e) => setSettings({ ...settings, default_aspect_ratio: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-700 bg-[#071022] px-2 py-1.5 text-slate-100"
                      >
                        <option value="9:16">9:16 Shorts/Reels</option>
                        <option value="16:9">16:9 YouTube</option>
                        <option value="1:1">1:1 Square</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-slate-400">Upload Mode</span>
                      <select
                        value={String(settings.distribution_uploader_mode ?? "simulation")}
                        onChange={(e) =>
                          setSettings({ ...settings, distribution_uploader_mode: e.target.value })
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-[#071022] px-2 py-1.5 text-slate-100"
                      >
                        <option value="simulation">Manual Assisted / Simulation</option>
                        <option value="playwright">Playwright Persistent Profile</option>
                      </select>
                    </label>
                  </div>
                  <label className="flex items-center gap-2 pt-1 text-slate-200">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.require_manual_approval ?? true)}
                      onChange={(e) => setSettings({ ...settings, require_manual_approval: e.target.checked })}
                      className="accent-amber-400"
                    />
                    <span>Always require Human QA Approval before distribution</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResetSettings}
                  className="inline-flex items-center gap-1.5 rounded border border-slate-700 px-3 py-1.5 text-slate-300 hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Defaults</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveSettings}
                  className="inline-flex items-center gap-1.5 rounded bg-amber-500 px-4 py-1.5 font-semibold text-slate-950 hover:bg-amber-400"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save Configuration</span>
                </button>
              </div>
            </div>
          )}

          {tab === "media" && (
            <div className="space-y-3">
              <input
                type="text"
                value={mediaFilter}
                onChange={(e) => setMediaFilter(e.target.value)}
                placeholder="Search projects or job IDs..."
                className="w-full rounded border border-slate-700 bg-[#071022] px-3 py-2 text-slate-100"
              />
              {filteredMediaJobs.length === 0 ? (
                <div className="py-8 text-center text-slate-400">No generated media assets yet.</div>
              ) : (
                <div className="space-y-2">
                  {filteredMediaJobs.map((job) => (
                    <div key={job.id} className="rounded border border-slate-800 bg-[#0b1830] p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-semibold text-slate-100">{job.title}</span>
                          <span className="ml-2 font-mono text-[10px] text-amber-400">{job.id}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            selectJob(job.id);
                            setOpen(false);
                          }}
                          className="rounded border border-slate-700 px-2 py-1 text-[10px] text-sky-300 hover:border-sky-400"
                        >
                          Open Preview
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {job.assets.map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center justify-between rounded bg-[#071022] px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="font-mono text-slate-200">{a.asset_type}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-slate-400">{(a.file_size / 1024).toFixed(1)} KB</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(a.file_path);
                                  addToast({ level: "info", title: "Path Copied", message: a.file_path });
                                }}
                                title="Copy local file path"
                                className="text-slate-400 hover:text-white"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <a
                                href={api.getAssetFileUrl(job.id, a.id)}
                                target="_blank"
                                rel="noreferrer"
                                className="text-sky-400 hover:text-sky-300"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "scheduler" && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateSchedule}
                className="grid grid-cols-1 gap-2 rounded border border-slate-800 bg-[#0b1830] p-3 sm:grid-cols-3"
              >
                <select
                  value={schedJobId}
                  onChange={(e) => setSchedJobId(e.target.value)}
                  required
                  className="rounded border border-slate-700 bg-[#071022] px-2 py-1.5 text-slate-100"
                >
                  <option value="">Select Job...</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({j.status})
                    </option>
                  ))}
                </select>
                <input
                  type="datetime-local"
                  value={schedTime}
                  onChange={(e) => setSchedTime(e.target.value)}
                  required
                  className="rounded border border-slate-700 bg-[#071022] px-2 py-1.5 text-slate-100"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-amber-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-400"
                >
                  Schedule Task
                </button>
              </form>

              <div className="space-y-2">
                {tasks.length === 0 ? (
                  <div className="py-6 text-center text-slate-400">No scheduled tasks.</div>
                ) : (
                  tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded border border-slate-800 bg-[#0b1830] p-2.5"
                    >
                      <div>
                        <div className="font-semibold text-slate-100">{t.title}</div>
                        <div className="text-[10px] text-slate-400">
                          {t.task_type} · {new Date(t.run_at).toLocaleString()} ·{" "}
                          <span className="text-amber-300">{t.status}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {t.status === "scheduled" ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.pauseScheduledTask(t.id);
                              setTasks(await api.getScheduledTasks());
                            }}
                            className="rounded border border-slate-700 p-1 text-slate-300 hover:text-white"
                          >
                            <Pause className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.resumeScheduledTask(t.id);
                              setTasks(await api.getScheduledTasks());
                            }}
                            className="rounded border border-slate-700 p-1 text-slate-300 hover:text-white"
                          >
                            <Play className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteScheduledTask(t.id);
                            setTasks(await api.getScheduledTasks());
                          }}
                          className="rounded border border-slate-700 p-1 text-red-400 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "backups" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded border border-slate-800 bg-[#0b1830] p-3">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-emerald-400" />
                  <span>Local SQLite, Config, Scripts &amp; QA Backups</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleExportDiagnostics}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-slate-200 hover:border-sky-400"
                  >
                    <Activity className="h-3.5 w-3.5 text-sky-400" />
                    <span>Export Diagnostics</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCreateBackup}
                    className="inline-flex items-center gap-1 rounded bg-amber-500 px-3 py-1 font-semibold text-slate-950 hover:bg-amber-400"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>Create Backup</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {backups.map((b) => (
                  <div
                    key={b.filename}
                    className="flex items-center justify-between rounded border border-slate-800 bg-[#0b1830] px-3 py-2"
                  >
                    <span className="font-mono text-slate-200">{b.filename}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">{(b.size_bytes / 1024).toFixed(1)} KB</span>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!ensureAuth()) return;
                          await api.restoreBackup(b.filename);
                          addToast({ level: "success", title: "Restored", message: b.filename });
                        }}
                        className="rounded border border-slate-700 px-2 py-0.5 text-[10px] text-amber-300"
                      >
                        Restore
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {diagnostics && (
                <div className="space-y-1.5 rounded border border-slate-800 bg-[#071022] p-3">
                  <div className="font-semibold text-slate-300">
                    System: {diagnostics.backend} · DB: {diagnostics.database} · n8n: {diagnostics.n8n} · FFmpeg:{" "}
                    {diagnostics.ffmpeg.ok ? "OK" : "Missing"}
                  </div>
                  <pre className="max-h-40 overflow-y-auto font-mono text-[10px] text-slate-400">
                    {diagnostics.recent_logs.length > 0
                      ? diagnostics.recent_logs.join("\n")
                      : "No structured log entries recorded yet."}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
