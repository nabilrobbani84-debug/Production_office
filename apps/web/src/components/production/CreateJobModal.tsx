import React, { useState } from "react";
import { Clapperboard, X } from "lucide-react";
import { api, ApiError } from "../../services/api";
import { useOfficeStore } from "../../stores/officeStore";
import type { AspectRatio, PlatformName } from "../../types/office";

const PLATFORMS: PlatformName[] = ["youtube", "tiktok", "instagram", "facebook"];

export const CreateJobModal: React.FC = () => {
  const open = useOfficeStore((s) => s.createJobModalOpen);
  const setOpen = useOfficeStore((s) => s.setCreateJobModalOpen);
  const authToken = useOfficeStore((s) => s.authToken);
  const setAuthModalOpen = useOfficeStore((s) => s.setAuthModalOpen);
  const upsertJob = useOfficeStore((s) => s.upsertJob);
  const selectJob = useOfficeStore((s) => s.selectJob);
  const addToast = useOfficeStore((s) => s.addToast);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [script, setScript] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("9:16");
  const [durationSeconds, setDurationSeconds] = useState(8);
  const [platforms, setPlatforms] = useState<PlatformName[]>(["youtube", "tiktok"]);
  const [autoStart, setAutoStart] = useState(true);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const togglePlatform = (p: PlatformName) => {
    setPlatforms((prev) =>
      prev.includes(p)
        ? prev.length > 1
          ? prev.filter((item) => item !== p)
          : prev
        : [...prev, p]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      addToast({
        level: "warning",
        title: "Sign In Required",
        message: "Authenticate as operator to create production jobs.",
      });
      setAuthModalOpen(true);
      return;
    }

    setLoading(true);
    try {
      const job = await api.createJob({
        title: title.trim(),
        description: description.trim(),
        script: script.trim(),
        target_platforms: platforms,
        aspect_ratio: aspectRatio,
        duration_seconds: durationSeconds,
        auto_start: autoStart,
      });
      upsertJob(job);
      selectJob(job.id);
      setTitle("");
      setDescription("");
      setScript("");
      setOpen(false);
      addToast({
        level: "success",
        title: autoStart ? "Production Started" : "Job Queued",
        message: `"${job.title}" created (${job.aspect_ratio}).`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setAuthModalOpen(true);
      addToast({
        level: "error",
        title: "Could Not Create Job",
        message: err instanceof Error ? err.message : "Backend error.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-700/80 bg-[#0b172e] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Clapperboard className="h-4 w-4 text-amber-400" />
            <span>New AI Video Production Job</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-slate-400 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-4 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-300">Video Title</label>
            <input
              type="text"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 5 Local AI Tools Running Zero-Budget"
              className="w-full rounded border border-slate-700 bg-[#071022] px-3 py-2 text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-300">Creative Brief / Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Topic angle, mood, visual direction..."
              className="w-full rounded border border-slate-700 bg-[#071022] px-3 py-2 text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-300">
              Custom Script <span className="text-slate-500">(optional — AI Planning generates if blank)</span>
            </label>
            <textarea
              rows={2}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="Leave blank to let Script Agent draft narration..."
              className="w-full rounded border border-slate-700 bg-[#071022] px-3 py-2 text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-slate-300">Aspect Ratio</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                className="w-full rounded border border-slate-700 bg-[#071022] px-2.5 py-2 text-slate-100 focus:border-amber-400 focus:outline-none"
              >
                <option value="9:16">9:16 (Shorts / Reels / TikTok)</option>
                <option value="16:9">16:9 (YouTube Landscape)</option>
                <option value="1:1">1:1 (Square Social)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-300">Duration (seconds)</label>
              <input
                type="number"
                min={4}
                max={120}
                value={durationSeconds}
                onChange={(e) => setDurationSeconds(Number(e.target.value))}
                className="w-full rounded border border-slate-700 bg-[#071022] px-2.5 py-2 text-slate-100 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-300">Target Platforms</label>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((plat) => {
                const selected = platforms.includes(plat);
                return (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => togglePlatform(plat)}
                    className={`rounded border px-2.5 py-1 capitalize transition ${
                      selected
                        ? "border-amber-400 bg-amber-500/20 text-amber-200"
                        : "border-slate-700 bg-[#071022] text-slate-400 hover:border-slate-500"
                    }`}
                  >
                    {plat}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-2 pt-1 text-slate-300">
            <input
              type="checkbox"
              checked={autoStart}
              onChange={(e) => setAutoStart(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Start local automated pipeline immediately (mock-safe Muse AI)</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-slate-700 px-3 py-1.5 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded bg-amber-500 px-4 py-1.5 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {loading ? "Creating..." : autoStart ? "Create & Start" : "Create Job"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
