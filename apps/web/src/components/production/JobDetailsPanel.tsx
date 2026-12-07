import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Film,
  RefreshCw,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  X,
  XCircle,
} from "lucide-react";
import { api, ApiError } from "../../services/api";
import { useOfficeStore } from "../../stores/officeStore";

export const JobDetailsPanel: React.FC = () => {
  const selectedJobId = useOfficeStore((s) => s.selectedJobId);
  const jobs = useOfficeStore((s) => s.jobs);
  const authToken = useOfficeStore((s) => s.authToken);

  const selectJob = useOfficeStore((s) => s.selectJob);
  const upsertJob = useOfficeStore((s) => s.upsertJob);
  const setQAComputerState = useOfficeStore((s) => s.setQAComputerState);
  const setAuthModalOpen = useOfficeStore((s) => s.setAuthModalOpen);
  const addToast = useOfficeStore((s) => s.addToast);

  const [notes, setNotes] = useState("");
  const [subtitlesText, setSubtitlesText] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const job = jobs.find((j) => j.id === selectedJobId) ?? null;
  const finalVideoAsset = job?.assets.find((a) => a.asset_type === "final_video") ?? null;
  const subtitleAsset = job?.assets.find((a) => a.asset_type === "subtitles") ?? null;

  useEffect(() => {
    setSubtitlesText(null);
    if (!job || !subtitleAsset) return;
    fetch(api.getAssetFileUrl(job.id, subtitleAsset.id))
      .then((res) => (res.ok ? res.text() : null))
      .then((txt) => setSubtitlesText(txt))
      .catch(() => setSubtitlesText(null));
  }, [job?.id, subtitleAsset?.id]);

  const requireAuth = (): boolean => {
    if (!authToken) {
      addToast({
        level: "warning",
        title: "Operator Sign-In Required",
        message: "Sign in to submit QA decisions or regenerate jobs.",
      });
      setAuthModalOpen(true);
      return false;
    }
    return true;
  };

  const runAction = async (
    action: "qa_request" | "approve" | "reject" | "regenerate"
  ) => {
    if (!job || !requireAuth()) return;
    setBusyAction(action);
    try {
      if (action === "qa_request") {
        const res = await api.requestQAReview(job.id, notes || undefined);
        upsertJob(res.job);
        setQAComputerState(res.qa_report.passed ? "submitted" : "error");
        addToast({
          level: res.qa_report.passed ? "success" : "warning",
          title: "QA Validation Completed",
          message: res.qa_report.passed
            ? "All FFprobe media checks passed."
            : `${res.qa_report.errors.length} check(s) failed.`,
        });
      } else if (action === "approve") {
        const res = await api.approveJob(job.id, notes || undefined);
        upsertJob(res.job);
        setQAComputerState("approved");
        setNotes("");
        addToast({
          level: "success",
          title: "Video Approved",
          message: `Queued for distribution: ${res.queued_distribution_platforms.join(", ")}.`,
        });
      } else if (action === "reject") {
        const res = await api.rejectJob(job.id, notes || "Rejected during review.");
        upsertJob(res.job);
        setQAComputerState("error");
        setNotes("");
        addToast({
          level: "warning",
          title: "Video Rejected",
          message: "Distribution blocked until regenerated and approved.",
        });
      } else if (action === "regenerate") {
        const res = await api.regenerateJob(job.id, notes || undefined);
        upsertJob(res.job);
        setQAComputerState("idle");
        setNotes("");
        addToast({
          level: "info",
          title: "Regeneration Queued",
          message: `Re-running pipeline for "${job.title}".`,
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setAuthModalOpen(true);
      addToast({
        level: "error",
        title: "Action Failed",
        message: err instanceof Error ? err.message : "Backend rejected request.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <AnimatePresence>
      {job && (
        <motion.aside
          initial={{ x: 420, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 420, opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="pointer-events-auto fixed bottom-44 right-4 top-16 z-20 flex w-[min(92vw,420px)] flex-col overflow-hidden rounded-lg border border-slate-700/80 bg-[#081327]/95 shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-slate-800 px-4 py-3">
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                <span className="font-mono text-amber-400">{job.id}</span>
                <span>·</span>
                <span className="uppercase">{job.aspect_ratio}</span>
                <span>·</span>
                <span>{job.duration_seconds}s</span>
              </div>
              <h2 className="mt-0.5 truncate text-sm font-bold text-slate-100">{job.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => selectJob(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close job details panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
            {/* Stage & progress */}
            <div className="rounded border border-slate-800 bg-[#0b1830] p-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Current Stage</span>
                <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                  {job.production_stage}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${Math.min(100, job.progress)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>Platforms: {job.target_platforms.join(", ")}</span>
                <span className="font-mono">{Math.round(job.progress)}%</span>
              </div>
            </div>

            {job.error_message && (
              <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-950/40 p-3 text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{job.error_message}</span>
              </div>
            )}

            {/* Real HTML5 Video Preview Player */}
            {finalVideoAsset && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Film className="h-3.5 w-3.5 text-sky-400" />
                  <span>Final Rendered Video Preview</span>
                </div>
                <video
                  key={finalVideoAsset.id}
                  controls
                  className="max-h-56 w-full rounded border border-slate-800 bg-black object-contain"
                  src={api.getAssetFileUrl(job.id, finalVideoAsset.id)}
                />
              </div>
            )}

            {/* Automated FFprobe QA Validation Report */}
            <div className="space-y-2 rounded border border-slate-800 bg-[#0b1830] p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <ShieldCheck className="h-4 w-4 text-amber-400" />
                  <span>QA Validation Report (FFprobe)</span>
                </span>
                {job.qa_report && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      job.qa_report.passed
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    {job.qa_report.passed ? "PASSED" : "ISSUES FOUND"}
                  </span>
                )}
              </div>

              {job.qa_report ? (
                <>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {Object.entries(job.qa_report.checks).map(([key, ok]) => (
                      <div
                        key={key}
                        className="flex items-center gap-1.5 rounded bg-[#071022] px-2 py-1 text-[10px]"
                      >
                        {ok ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                        )}
                        <span className="truncate text-slate-300">{key.replace(/_/g, " ")}</span>
                      </div>
                    ))}
                  </div>
                  {job.qa_report.errors.length > 0 && (
                    <ul className="list-disc pl-4 text-[11px] text-red-300">
                      {job.qa_report.errors.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="text-[11px] text-slate-400">
                  No QA inspection report yet. Click the QA Computer in Room E or click Refresh QA below.
                </p>
              )}
            </div>

            {/* Human Approval Gate */}
            <div className="space-y-2.5 rounded border border-amber-500/30 bg-amber-950/15 p-3">
              <div className="font-semibold text-amber-300">Human Approval Gate</div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional QA notes or regeneration instructions..."
                className="w-full rounded border border-slate-700 bg-[#071022] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null || job.status !== "qa_pending" || !job.qa_report?.passed}
                  onClick={() => runAction("approve")}
                  className="inline-flex items-center justify-center gap-1.5 rounded bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null || job.status !== "qa_pending"}
                  onClick={() => runAction("reject")}
                  className="inline-flex items-center justify-center gap-1.5 rounded bg-red-500/85 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null || ["cancelled", "published"].includes(job.status)}
                  onClick={() => runAction("qa_request")}
                  className="inline-flex items-center justify-center gap-1.5 rounded border border-slate-700 bg-[#0b1830] px-3 py-1.5 text-xs text-slate-200 hover:border-amber-400 disabled:opacity-40"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                  <span>Run QA Check</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null || !["qa_pending", "rejected", "failed"].includes(job.status)}
                  onClick={() => runAction("regenerate")}
                  className="inline-flex items-center justify-center gap-1.5 rounded border border-slate-700 bg-[#0b1830] px-3 py-1.5 text-xs text-slate-200 hover:border-sky-400 disabled:opacity-40"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
                  <span>Regenerate</span>
                </button>
              </div>
            </div>

            {/* Script & Subtitles */}
            {job.script && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <FileText className="h-3.5 w-3.5" />
                  <span>Narration Script</span>
                </div>
                <div className="rounded border border-slate-800 bg-[#071022] p-2.5 leading-relaxed text-slate-200">
                  {job.script}
                </div>
              </div>
            )}

            {subtitlesText && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Generated SRT Subtitles
                </div>
                <pre className="max-h-32 overflow-y-auto rounded border border-slate-800 bg-[#071022] p-2.5 font-mono text-[10px] text-slate-300">
                  {subtitlesText}
                </pre>
              </div>
            )}

            {/* Generated Assets */}
            {job.assets.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Generated Files
                </div>
                <div className="space-y-1">
                  {job.assets.map((asset) => (
                    <a
                      key={asset.id}
                      href={api.getAssetFileUrl(job.id, asset.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded border border-slate-800 bg-[#0b1830] px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-sky-400"
                    >
                      <span className="font-mono">{asset.asset_type}</span>
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <span>{(asset.file_size / 1024).toFixed(1)} KB</span>
                        <Download className="h-3 w-3" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
