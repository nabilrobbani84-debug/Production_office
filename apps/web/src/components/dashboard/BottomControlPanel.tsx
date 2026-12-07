import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Play,
  ShieldCheck,
  Square,
  UploadCloud,
} from "lucide-react";
import { api, ApiError } from "../../services/api";
import { useOfficeStore, type DockTab } from "../../stores/officeStore";
import type { ProductionJob } from "../../types/office";

const STAGE_PILL: Record<string, string> = {
  queued: "bg-slate-700/70 text-slate-200",
  planning: "bg-indigo-500/25 text-indigo-300",
  script_generation: "bg-violet-500/25 text-violet-300",
  video_generation: "bg-sky-500/25 text-sky-300",
  voice_generation: "bg-teal-500/25 text-teal-300",
  subtitle_generation: "bg-purple-500/25 text-purple-300",
  rendering: "bg-blue-500/25 text-blue-300",
  qa_pending: "bg-amber-500/25 text-amber-300",
  approved: "bg-emerald-500/25 text-emerald-300",
  rejected: "bg-red-500/25 text-red-300",
  upload_queued: "bg-cyan-500/25 text-cyan-300",
  uploading: "bg-blue-500/25 text-blue-300",
  published: "bg-emerald-600/30 text-emerald-200",
  failed: "bg-red-600/30 text-red-200",
  cancelled: "bg-slate-800 text-slate-400",
};

const ACTIVE_STAGES = new Set([
  "planning",
  "script_generation",
  "video_generation",
  "voice_generation",
  "subtitle_generation",
  "rendering",
  "uploading",
]);

export const BottomControlPanel: React.FC = () => {
  const jobs = useOfficeStore((s) => s.jobs);
  const distributionJobs = useOfficeStore((s) => s.distributionJobs);
  const distributionAccounts = useOfficeStore((s) => s.distributionAccounts);
  const activeDockTab = useOfficeStore((s) => s.activeDockTab);
  const dockExpanded = useOfficeStore((s) => s.dockExpanded);
  const authToken = useOfficeStore((s) => s.authToken);

  const setActiveDockTab = useOfficeStore((s) => s.setActiveDockTab);
  const setDockExpanded = useOfficeStore((s) => s.setDockExpanded);
  const selectJob = useOfficeStore((s) => s.selectJob);
  const upsertJob = useOfficeStore((s) => s.upsertJob);
  const upsertDistributionJob = useOfficeStore((s) => s.upsertDistributionJob);
  const setAuthModalOpen = useOfficeStore((s) => s.setAuthModalOpen);
  const addToast = useOfficeStore((s) => s.addToast);

  const [busyId, setBusyId] = useState<string | null>(null);

  const activeJobs = jobs.filter((j) => ACTIVE_STAGES.has(j.status));
  const approvalJobs = jobs.filter((j) => j.status === "qa_pending");

  const ensureAuth = (): boolean => {
    if (!authToken) {
      addToast({
        level: "warning",
        title: "Sign In Required",
        message: "Authenticate as local operator to start, cancel, or upload jobs.",
      });
      setAuthModalOpen(true);
      return false;
    }
    return true;
  };

  const handleStart = async (job: ProductionJob) => {
    if (!ensureAuth()) return;
    setBusyId(job.id);
    try {
      const res = await api.startJob(job.id);
      upsertJob(res.job);
      addToast({
        level: "info",
        title: "Pipeline Started",
        message: `Running production workflow for "${job.title}". Watch the 3D office rooms activate!`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setAuthModalOpen(true);
      addToast({
        level: "error",
        title: "Start Failed",
        message: err instanceof Error ? err.message : "Could not start job.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (job: ProductionJob) => {
    if (!ensureAuth()) return;
    setBusyId(job.id);
    try {
      const updated = await api.cancelJob(job.id);
      upsertJob(updated);
      addToast({ level: "info", title: "Job Cancelled", message: `"${job.title}" cancelled.` });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setAuthModalOpen(true);
      addToast({
        level: "error",
        title: "Cancel Failed",
        message: err instanceof Error ? err.message : "Could not cancel job.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleUpload = async (distJobId: string) => {
    if (!ensureAuth()) return;
    setBusyId(distJobId);
    try {
      const res = await api.triggerUpload(distJobId);
      upsertDistributionJob(res.distribution_job);
      addToast({
        level: res.confirmed ? "success" : "warning",
        title: res.confirmed ? "Upload Confirmed" : "Manual Confirmation Needed",
        message: res.message,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setAuthModalOpen(true);
      addToast({
        level: "error",
        title: "Upload Blocked",
        message: err instanceof Error ? err.message : "Could not run upload adapter.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { id: DockTab; label: string; count: number; icon: React.ReactNode }[] = [
    { id: "queue", label: "Production Queue", count: jobs.length, icon: <Clapperboard className="h-3.5 w-3.5" /> },
    { id: "active", label: "Active Jobs", count: activeJobs.length, icon: <Play className="h-3.5 w-3.5" /> },
    { id: "approvals", label: "Approval Queue", count: approvalJobs.length, icon: <ShieldCheck className="h-3.5 w-3.5" /> },
    { id: "distribution", label: "Upload Queue", count: distributionJobs.length, icon: <UploadCloud className="h-3.5 w-3.5" /> },
  ];

  const renderJobsList = (list: ProductionJob[], emptyText: string) => {
    if (list.length === 0) {
      return <div className="py-5 text-center text-xs text-slate-400">{emptyText}</div>;
    }
    return (
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {list.map((job) => (
          <div
            key={job.id}
            onClick={() => selectJob(job.id)}
            className="flex w-64 shrink-0 cursor-pointer flex-col justify-between rounded border border-slate-800 bg-[#0b1830] p-2.5 hover:border-slate-600"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-slate-100">{job.title}</span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                    STAGE_PILL[job.status] ?? "bg-slate-700 text-slate-200"
                  }`}
                >
                  {job.status}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
                <span className="font-mono">{job.id}</span>
                <span>·</span>
                <span>{job.aspect_ratio}</span>
                <span>·</span>
                <span>{job.target_platforms.join(", ")}</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all ${
                    job.status === "failed" || job.status === "rejected"
                      ? "bg-red-500"
                      : job.status === "approved" || job.status === "published"
                        ? "bg-emerald-400"
                        : "bg-amber-400"
                  }`}
                  style={{ width: `${Math.max(4, Math.min(100, job.progress))}%` }}
                />
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-1.5">
              {["queued", "rejected", "failed", "cancelled"].includes(job.status) ? (
                <button
                  type="button"
                  disabled={busyId === job.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStart(job);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-2 py-1 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/30 disabled:opacity-50"
                >
                  <Play className="h-3 w-3" />
                  <span>Start</span>
                </button>
              ) : ACTIVE_STAGES.has(job.status) ? (
                <button
                  type="button"
                  disabled={busyId === job.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCancel(job);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-red-500/20 px-2 py-1 text-[10px] font-semibold text-red-300 hover:bg-red-500/30 disabled:opacity-50"
                >
                  <Square className="h-3 w-3" />
                  <span>Cancel</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  <span>{job.assets.length} asset(s)</span>
                </span>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  selectJob(job.id);
                }}
                className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-200 hover:border-amber-400"
              >
                {job.status === "qa_pending" ? "Review QA" : "Details"}
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <section className="pointer-events-auto fixed bottom-3 left-1/2 z-20 w-[min(96vw,1080px)] -translate-x-1/2 overflow-hidden rounded-lg border border-slate-700/80 bg-[#081327]/95 shadow-2xl backdrop-blur-sm">
      {/* Dock Tab Bar */}
      <div className="flex items-center justify-between border-b border-slate-800/90 px-3 py-1.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeDockTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveDockTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-slate-800 text-amber-300"
                    : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                    tab.id === "approvals" && tab.count > 0
                      ? "bg-amber-500 font-bold text-slate-950"
                      : "bg-slate-900 text-slate-300"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setDockExpanded(!dockExpanded)}
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          aria-label={dockExpanded ? "Collapse bottom dock" : "Expand bottom dock"}
        >
          {dockExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>

      {/* Dock Content */}
      {dockExpanded && (
        <div className="px-3 py-2.5">
          {activeDockTab === "queue" &&
            renderJobsList(
              jobs,
              "No production jobs yet. Click '+ New Job' in the top bar or click Room A to create your first video pipeline."
            )}
          {activeDockTab === "active" &&
            renderJobsList(activeJobs, "No jobs currently rendering. Start a queued job to watch the 3D office work live.")}
          {activeDockTab === "approvals" &&
            renderJobsList(
              approvalJobs,
              "Approval queue is clear. Completed renders wait here — or click the glowing QA Computer in Room E."
            )}
          {activeDockTab === "distribution" && (
            <div className="space-y-2.5">
              {/* Platform Browser Profile readiness pills */}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-slate-400">Local Profiles:</span>
                {distributionAccounts.map((acc) => (
                  <span
                    key={acc.platform}
                    title={acc.notes}
                    className="inline-flex items-center gap-1.5 rounded border border-slate-800 bg-[#0b1830] px-2 py-0.5 capitalize text-slate-200"
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        acc.profile_initialized ? "bg-emerald-400" : "bg-amber-400"
                      }`}
                    />
                    <span>{acc.platform}</span>
                    <span className="text-[10px] text-slate-400">({acc.uploader_mode})</span>
                  </span>
                ))}
              </div>

              {distributionJobs.length === 0 ? (
                <div className="py-3 text-center text-xs text-slate-400">
                  Only human-approved jobs enter the distribution queue. Approve a video in Room E first.
                </div>
              ) : (
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {distributionJobs.map((dj) => (
                    <div
                      key={dj.id}
                      className="flex w-64 shrink-0 flex-col justify-between rounded border border-slate-800 bg-[#0b1830] p-2.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold capitalize text-slate-100">
                            {dj.platform}
                          </span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                            {dj.status}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-slate-400">
                          Job: {dj.production_job_id}
                        </div>
                        {dj.error_message && (
                          <div className="mt-1 line-clamp-2 text-[10px] text-slate-300">
                            {dj.error_message}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busyId === dj.id || dj.status === "published"}
                        onClick={() => handleUpload(dj.id)}
                        className="mt-2 w-full rounded bg-sky-500/20 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30 disabled:opacity-50"
                      >
                        {busyId === dj.id
                          ? "Running Adapter..."
                          : dj.status === "published"
                            ? "Published"
                            : "Run Upload Adapter"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
