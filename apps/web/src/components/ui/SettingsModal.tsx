import React from "react";
import { RotateCcw, Settings, X } from "lucide-react";
import { useOfficeStore, type LabelDisplayMode, type QualityProfile } from "../../stores/officeStore";

export const SettingsModal: React.FC = () => {
  const open = useOfficeStore((s) => s.settingsModalOpen);
  const setOpen = useOfficeStore((s) => s.setSettingsModalOpen);
  const labelMode = useOfficeStore((s) => s.labelMode);
  const setLabelMode = useOfficeStore((s) => s.setLabelMode);
  const qualityProfile = useOfficeStore((s) => s.qualityProfile);
  const setQualityProfile = useOfficeStore((s) => s.setQualityProfile);
  const preferBlenderModel = useOfficeStore((s) => s.preferBlenderModel);
  const setPreferBlenderModel = useOfficeStore((s) => s.setPreferBlenderModel);
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);
  const setReducedMotion = useOfficeStore((s) => s.setReducedMotion);
  const triggerCameraReset = useOfficeStore((s) => s.triggerCameraReset);
  const systemStatus = useOfficeStore((s) => s.systemStatus);
  const museBalance = useOfficeStore((s) => s.museBalance);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-lg rounded-lg border border-slate-700/80 bg-[#0b172e] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Settings className="h-4 w-4 text-amber-400" />
            <span>Studio Settings &amp; Local Stack Diagnostics</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-slate-400 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4 text-xs">
          <div className="space-y-2">
            <h3 className="font-semibold uppercase tracking-wider text-slate-400">3D Office View</h3>
            <label className="flex items-center justify-between rounded border border-slate-800 bg-[#071022] px-3 py-2">
              <span className="text-slate-200">Floating agent labels mode</span>
              <select
                value={labelMode}
                onChange={(e) => setLabelMode(e.target.value as LabelDisplayMode)}
                className="rounded border border-slate-700 bg-[#0b172e] px-2 py-1 text-slate-100"
              >
                <option value="smart">Smart (Priority &amp; Zero Overlap)</option>
                <option value="all">All Labels (Staggered)</option>
                <option value="off">Hidden</option>
              </select>
            </label>
            <label className="flex items-center justify-between rounded border border-slate-800 bg-[#071022] px-3 py-2">
              <span className="text-slate-200">3D Graphics Quality Profile</span>
              <select
                value={qualityProfile}
                onChange={(e) => setQualityProfile(e.target.value as QualityProfile)}
                className="rounded border border-slate-700 bg-[#0b172e] px-2 py-1 text-amber-300"
              >
                <option value="auto">Auto (Detect GPU)</option>
                <option value="low">LOW (Integrated / Battery)</option>
                <option value="medium">MEDIUM (Standard Laptop)</option>
                <option value="high">HIGH (HDRI + Bloom + Fresnel Water)</option>
                <option value="ultra">ULTRA (4K Shadows + Full PBR)</option>
              </select>
            </label>
            <label className="flex items-center justify-between rounded border border-slate-800 bg-[#071022] px-3 py-2">
              <span className="text-slate-200">
                Use Blender GLB model when available (<code className="text-[10px] text-amber-300">/models/virtual_office.glb</code>)
              </span>
              <input
                type="checkbox"
                checked={preferBlenderModel}
                onChange={(e) => setPreferBlenderModel(e.target.checked)}
                className="accent-amber-400"
              />
            </label>
            <label className="flex items-center justify-between rounded border border-slate-800 bg-[#071022] px-3 py-2">
              <span className="text-slate-200">Reduced motion (pauses pool/avatar/cloud loops)</span>
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="accent-amber-400"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                triggerCameraReset();
                setOpen(false);
              }}
              className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Isometric Camera</span>
            </button>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold uppercase tracking-wider text-slate-400">
              Active Local Providers (Zero-Budget Policy)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded border border-slate-800 bg-[#071022] p-2.5">
                <div className="text-[10px] text-slate-400">Planning Adapter</div>
                <div className="mt-0.5 font-mono text-slate-100">
                  {systemStatus?.providers.planning ?? "—"}
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#071022] p-2.5">
                <div className="text-[10px] text-slate-400">Video Engine (Muse AI)</div>
                <div className="mt-0.5 font-mono text-slate-100">
                  {systemStatus?.providers.video ?? "mock"} ({museBalance?.mode ?? "mock"})
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#071022] p-2.5">
                <div className="text-[10px] text-slate-400">Local TTS</div>
                <div className="mt-0.5 font-mono text-slate-100">
                  {systemStatus?.providers.tts ?? "—"}
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#071022] p-2.5">
                <div className="text-[10px] text-slate-400">Local Whisper</div>
                <div className="mt-0.5 font-mono text-slate-100">
                  {systemStatus?.providers.whisper ?? "—"}
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#071022] p-2.5">
                <div className="text-[10px] text-slate-400">FFmpeg Filters</div>
                <div className="mt-0.5 font-mono text-emerald-400">
                  {systemStatus?.ffmpeg.ok ? "subtitles + sidechaincompress OK" : "Check FFmpeg"}
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#071022] p-2.5">
                <div className="text-[10px] text-slate-400">n8n Orchestrator</div>
                <div
                  className={`mt-0.5 font-mono ${systemStatus?.n8n_online ? "text-emerald-400" : "text-amber-300"}`}
                >
                  {systemStatus?.n8n_online ? "Online (:5678)" : "Offline (Local worker active)"}
                </div>
              </div>
            </div>
            {museBalance?.note && (
              <p className="rounded border border-slate-800 bg-[#071022] p-2.5 text-[11px] text-slate-400">
                {museBalance.note}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
