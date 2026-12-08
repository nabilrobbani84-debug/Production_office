import React from "react";
import { TeamChatPanel } from "../components/collaboration/TeamChatPanel";
import { GrowthStudioDashboard } from "../components/growth/GrowthStudioDashboard";
import { BottomControlPanel } from "../components/dashboard/BottomControlPanel";
import { DepartmentPanel } from "../components/dashboard/DepartmentPanel";
import { TopBar } from "../components/dashboard/TopBar";
import { VirtualOffice } from "../components/office/VirtualOffice";
import { CreateJobModal } from "../components/production/CreateJobModal";
import { JobDetailsPanel } from "../components/production/JobDetailsPanel";
import { OperatorAuthModal } from "../components/ui/OperatorAuthModal";
import { PersonalStudioModal } from "../components/ui/PersonalStudioModal";
import { SettingsModal } from "../components/ui/SettingsModal";
import { ToastStack } from "../components/ui/ToastStack";
import { useOfficeSync } from "../hooks/useOfficeSync";
import { useOfficeStore, type LabelDisplayMode, type QualityProfile } from "../stores/officeStore";

const ROOM_SHORTCUTS: { id: string; label: string; focus: [number, number, number] }[] = [
  { id: "planning", label: "A · Planning", focus: [-3.35, 0.22, -2.25] },
  { id: "video", label: "B · Video", focus: [1.02, 0.22, -2.25] },
  { id: "audio", label: "C · Audio", focus: [4.9, 0.22, -2.25] },
  { id: "subtitles", label: "D · Subtitles", focus: [-3.35, 0.22, 2.05] },
  { id: "qa", label: "E · QA Room", focus: [1.02, 0.22, 2.05] },
  { id: "distribution", label: "F · Dist.", focus: [4.9, 0.22, 2.05] },
  { id: "trend_lab", label: "G · Trends", focus: [9.4, 0.22, -2.25] },
  { id: "creative_strategy", label: "H · Strategy", focus: [13.4, 0.22, -2.25] },
  { id: "research_packaging", label: "I · Research", focus: [9.4, 0.22, 2.05] },
  { id: "growth_center", label: "J · Growth", focus: [13.4, 0.22, 2.05] },
];

export const OfficePage: React.FC = () => {
  useOfficeSync();

  const selectedDepartmentId = useOfficeStore((s) => s.selectedDepartmentId);
  const labelMode = useOfficeStore((s) => s.labelMode);
  const qualityProfile = useOfficeStore((s) => s.qualityProfile);
  const selectDepartment = useOfficeStore((s) => s.selectDepartment);
  const triggerCameraReset = useOfficeStore((s) => s.triggerCameraReset);
  const setLabelMode = useOfficeStore((s) => s.setLabelMode);
  const setQualityProfile = useOfficeStore((s) => s.setQualityProfile);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0a152c]">
      {/* Primary Interactive Photorealistic 3D Isometric Office */}
      <div className="absolute inset-0">
        <VirtualOffice />
      </div>

      {/* Department Camera Focus Bar & Compact Scene Controls */}
      <div className="pointer-events-none fixed left-4 right-4 top-14 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-md border border-slate-700/70 bg-[#071022]/85 p-1 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => {
              selectDepartment(null);
              triggerCameraReset();
            }}
            className={`rounded px-2 py-0.5 text-[10px] font-semibold transition ${
              selectedDepartmentId === null
                ? "bg-amber-500 text-slate-950"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            Overview
          </button>
          {ROOM_SHORTCUTS.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => selectDepartment(room.id, room.focus)}
              className={`rounded px-2 py-0.5 text-[10px] font-medium transition ${
                selectedDepartmentId === room.id
                  ? "bg-sky-500/30 text-sky-200 ring-1 ring-sky-400/60"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              {room.label}
            </button>
          ))}
        </div>

        <div className="pointer-events-auto hidden items-center gap-2 rounded-md border border-slate-700/70 bg-[#071022]/85 px-2.5 py-1 text-[10px] text-slate-300 backdrop-blur-sm md:flex">
          <label className="flex items-center gap-1.5">
            <span className="text-slate-400">Labels:</span>
            <select
              value={labelMode}
              onChange={(e) => setLabelMode(e.target.value as LabelDisplayMode)}
              className="rounded border border-slate-700 bg-[#0b172e] px-1.5 py-0.5 text-[10px] text-slate-100 focus:border-amber-400 focus:outline-none"
            >
              <option value="smart">Smart</option>
              <option value="all">All (Staggered)</option>
              <option value="off">Hidden</option>
            </select>
          </label>
          <span className="text-slate-700">|</span>
          <label className="flex items-center gap-1.5">
            <span className="text-slate-400">3D Quality:</span>
            <select
              value={qualityProfile}
              onChange={(e) => setQualityProfile(e.target.value as QualityProfile)}
              className="rounded border border-slate-700 bg-[#0b172e] px-1.5 py-0.5 text-[10px] uppercase text-amber-300 focus:border-amber-400 focus:outline-none"
            >
              <option value="auto">Auto</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="ultra">Ultra</option>
            </select>
          </label>
        </div>
      </div>

      {/* Supporting 2D Control Overlays */}
      <TopBar />
      <DepartmentPanel />
      <JobDetailsPanel />
      <TeamChatPanel />
      <GrowthStudioDashboard />
      <BottomControlPanel />
      <CreateJobModal />
      <OperatorAuthModal />
      <PersonalStudioModal />
      <SettingsModal />
      <ToastStack />
    </main>
  );
};
