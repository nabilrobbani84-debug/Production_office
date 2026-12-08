import React, { useEffect, useState } from "react";
import {
  Bell,
  Cpu,
  Film,
  LogOut,
  MessageSquare,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingUp,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useOfficeStore } from "../../stores/officeStore";

export const TopBar: React.FC = () => {
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  );

  const systemStatus = useOfficeStore((s) => s.systemStatus);
  const museBalance = useOfficeStore((s) => s.museBalance);
  const wsConnected = useOfficeStore((s) => s.wsConnected);
  const jobs = useOfficeStore((s) => s.jobs);
  const operatorUsername = useOfficeStore((s) => s.operatorUsername);
  const authToken = useOfficeStore((s) => s.authToken);

  const setCreateJobModalOpen = useOfficeStore((s) => s.setCreateJobModalOpen);
  const setSettingsModalOpen = useOfficeStore((s) => s.setSettingsModalOpen);
  const setPersonalHubOpen = useOfficeStore((s) => s.setPersonalHubOpen);
  const growthDashboardOpen = useOfficeStore((s) => s.growthDashboardOpen);
  const setGrowthDashboardOpen = useOfficeStore((s) => s.setGrowthDashboardOpen);
  const teamChatOpen = useOfficeStore((s) => s.teamChatOpen);
  const setTeamChatOpen = useOfficeStore((s) => s.setTeamChatOpen);
  const unreadMessageCount = useOfficeStore((s) => s.unreadMessageCount);
  const setAuthModalOpen = useOfficeStore((s) => s.setAuthModalOpen);
  const setAuth = useOfficeStore((s) => s.setAuth);
  const setActiveDockTab = useOfficeStore((s) => s.setActiveDockTab);
  const triggerCameraReset = useOfficeStore((s) => s.triggerCameraReset);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const pendingQACount = jobs.filter((j) => j.status === "qa_pending").length;
  const gpu = systemStatus?.hardware.gpu;
  const gpuLabel = gpu?.available
    ? `${gpu.name.replace("NVIDIA GeForce ", "")} · ${gpu.vram_used_mb ?? 0}/${gpu.vram_total_mb ?? 0}MB`
    : "CPU Mode";

  return (
    <header className="pointer-events-auto fixed left-0 right-0 top-0 z-30 flex h-12 items-center justify-between border-b border-slate-800/80 bg-[#071022]/90 px-4 backdrop-blur-sm">
      {/* Left: Brand & live system pulse */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded border border-amber-400/40 bg-amber-500/15 text-amber-400">
            <Film className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-xs font-bold tracking-wider text-slate-100">
              VIRTUAL AI PRODUCTION OFFICE
            </h1>
            <div className="flex items-center gap-2 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                {wsConnected ? (
                  <>
                    <Wifi className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-400">Live Sync</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3 text-amber-400" />
                    <span className="text-amber-400">Polling</span>
                  </>
                )}
              </span>
              <span>·</span>
              <span className="font-mono">{clock}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Center: Hardware, GPU, & Muse AI balance telemetry */}
      <div className="hidden items-center gap-2.5 lg:flex">
        <div className="flex items-center gap-1.5 rounded border border-slate-800 bg-[#0b172e] px-2.5 py-1 text-[11px] text-slate-300">
          <Cpu className="h-3.5 w-3.5 text-sky-400" />
          <span className="font-mono">{gpuLabel}</span>
          {systemStatus && (
            <span className="text-slate-500">
              · RAM {systemStatus.hardware.ram_used_gb}/{systemStatus.hardware.ram_total_gb}G
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 rounded border border-slate-800 bg-[#0b172e] px-2.5 py-1 text-[11px] text-slate-200">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-slate-400">Muse AI:</span>
          <span className="font-mono font-semibold text-amber-300">
            {(museBalance?.balance_tokens ?? 1700000).toLocaleString("en-US")}
          </span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] uppercase text-slate-400">
            {museBalance?.mode ?? "mock"}
          </span>
        </div>
      </div>

      {/* Right: Studio Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCreateJobModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Job</span>
        </button>

        <button
          type="button"
          onClick={() => setGrowthDashboardOpen(!growthDashboardOpen)}
          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition ${
            growthDashboardOpen
              ? "border-sky-400 bg-sky-500/20 text-sky-200"
              : "border-slate-700 bg-[#0b172e] text-sky-300 hover:border-sky-500/70"
          }`}
          title="AI Viral Content Growth & Intelligence HQ"
        >
          <TrendingUp className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Growth HQ</span>
        </button>

        <button
          type="button"
          onClick={() => setTeamChatOpen(!teamChatOpen)}
          className={`relative inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs transition ${
            teamChatOpen
              ? "border-amber-400 bg-amber-500/20 text-amber-200"
              : "border-slate-700 bg-[#0b172e] text-slate-200 hover:border-amber-400"
          }`}
          title="Team Chat, Multi-Agent Discussions & Meetings"
        >
          <MessageSquare className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden sm:inline">Team Chat</span>
          {unreadMessageCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-500 px-1 text-[9px] font-bold text-white">
              {unreadMessageCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setPersonalHubOpen(true)}
          className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#0b172e] px-2.5 py-1.5 text-xs text-slate-200 hover:border-amber-400"
          title="Setup Wizard, Media Library, Scheduler, Backups & Diagnostics"
        >
          <Sliders className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden sm:inline">Studio Hub</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveDockTab("approvals")}
          className="relative rounded border border-slate-800 bg-[#0b172e] p-1.5 text-slate-300 hover:border-slate-600 hover:text-white"
          title="QA Approval Queue"
        >
          <Bell className="h-4 w-4" />
          {pendingQACount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-slate-950">
              {pendingQACount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={triggerCameraReset}
          className="rounded border border-slate-800 bg-[#0b172e] p-1.5 text-slate-300 hover:border-slate-600 hover:text-white"
          title="Reset Isometric Camera"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setSettingsModalOpen(true)}
          className="rounded border border-slate-800 bg-[#0b172e] p-1.5 text-slate-300 hover:border-slate-600 hover:text-white"
          title="Studio Settings"
        >
          <Settings className="h-4 w-4" />
        </button>

        {authToken && operatorUsername ? (
          <button
            type="button"
            onClick={() => setAuth(null, null)}
            className="inline-flex items-center gap-1.5 rounded border border-emerald-500/35 bg-emerald-950/40 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-950/70"
            title="Click to sign out"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{operatorUsername}</span>
            <LogOut className="h-3 w-3 opacity-70" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#0b172e] px-2.5 py-1 text-xs text-slate-200 hover:border-amber-400"
          >
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
};
