import React from "react";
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

export const OfficePage: React.FC = () => {
  useOfficeSync();

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#071022]">
      {/* Primary Interactive 3D Isometric Office — fills entire viewport */}
      <div className="absolute inset-0">
        <VirtualOffice />
      </div>

      {/* Subtle bottom-left interaction legend */}
      <div className="pointer-events-none fixed left-4 top-14 z-10 hidden rounded border border-slate-800/70 bg-[#071022]/80 px-2.5 py-1.5 text-[10px] text-slate-400 md:block">
        <span className="font-semibold text-amber-300">Tip:</span> Click any room to inspect a department · Click the{" "}
        <span className="text-cyan-300">QA Computer</span> in Room E to request QA review
      </div>

      {/* Supporting 2D Control Overlays */}
      <TopBar />
      <DepartmentPanel />
      <JobDetailsPanel />
      <BottomControlPanel />
      <CreateJobModal />
      <OperatorAuthModal />
      <PersonalStudioModal />
      <SettingsModal />
      <ToastStack />
    </main>
  );
};
