import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, Play, ShieldAlert, UploadCloud, Users, X } from "lucide-react";
import { useOfficeStore } from "../../stores/officeStore";

const STATUS_BADGE: Record<string, string> = {
  active: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  idle: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  processing: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  error: "bg-red-500/20 text-red-300 border-red-500/40",
  offline: "bg-slate-700/40 text-slate-400 border-slate-600/40",
};

export const DepartmentPanel: React.FC = () => {
  const selectedDepartmentId = useOfficeStore((s) => s.selectedDepartmentId);
  const selectedAgentId = useOfficeStore((s) => s.selectedAgentId);
  const departments = useOfficeStore((s) => s.departments);
  const agents = useOfficeStore((s) => s.agents);
  const jobs = useOfficeStore((s) => s.jobs);

  const selectDepartment = useOfficeStore((s) => s.selectDepartment);
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const selectJob = useOfficeStore((s) => s.selectJob);
  const setCreateJobModalOpen = useOfficeStore((s) => s.setCreateJobModalOpen);
  const setActiveDockTab = useOfficeStore((s) => s.setActiveDockTab);

  const dept = departments.find((d) => d.id === selectedDepartmentId);
  const deptAgents = agents.filter((a) => a.department === selectedDepartmentId);

  const activeJobs = jobs.filter((j) =>
    ["planning", "script_generation", "video_generation", "voice_generation", "subtitle_generation", "rendering"].includes(
      j.status
    )
  ).length;
  const pendingQA = jobs.filter((j) => j.status === "qa_pending");

  return (
    <AnimatePresence>
      {dept && (
        <motion.aside
          initial={{ x: -320, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -320, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="pointer-events-auto fixed bottom-44 left-4 top-16 z-20 flex w-80 flex-col overflow-hidden rounded-lg border border-slate-700/75 bg-[#081327]/95 shadow-2xl"
        >
          <div className="flex items-start justify-between border-b border-slate-800 px-4 py-3">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                <Building2 className="h-3.5 w-3.5" />
                <span>{dept.room_code}</span>
              </div>
              <h2 className="mt-0.5 text-sm font-bold text-slate-100">{dept.name}</h2>
            </div>
            <button
              type="button"
              onClick={() => selectDepartment(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              aria-label="Close department panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
            <p className="leading-relaxed text-slate-300">{dept.description}</p>

            {/* Real production telemetry stats */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded border border-slate-800 bg-[#0b1830] p-2 text-center">
                <div className="text-[10px] text-slate-400">Agents</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-100">
                  {deptAgents.length}
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#0b1830] p-2 text-center">
                <div className="text-[10px] text-slate-400">Running</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-sky-400">{activeJobs}</div>
              </div>
              <div className="rounded border border-slate-800 bg-[#0b1830] p-2 text-center">
                <div className="text-[10px] text-slate-400">QA Queue</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-amber-400">
                  {pendingQA.length}
                </div>
              </div>
            </div>

            {/* Agents list */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Users className="h-3.5 w-3.5" />
                <span>Assigned Agents</span>
              </div>
              <div className="space-y-2">
                {deptAgents.map((agent) => {
                  const isFocused = selectedAgentId === agent.id;
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => selectAgent(agent.id)}
                      className={`w-full rounded border p-2.5 text-left transition ${
                        isFocused
                          ? "border-amber-400/60 bg-amber-500/10"
                          : "border-slate-800 bg-[#0b1830] hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100">{agent.name}</span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium capitalize ${
                            STATUS_BADGE[agent.status] ?? STATUS_BADGE.offline
                          }`}
                        >
                          {agent.status}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{agent.role}</div>
                      {agent.current_task && (
                        <div className="mt-1.5 text-[11px] text-slate-200">{agent.current_task}</div>
                      )}
                      {typeof agent.progress === "number" && agent.progress > 0 && (
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full bg-sky-400 transition-all"
                            style={{ width: `${Math.min(100, agent.progress)}%` }}
                          />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Department-specific quick actions */}
            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Available Actions
              </div>
              {dept.id === "planning" && (
                <button
                  type="button"
                  onClick={() => setCreateJobModalOpen(true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Create &amp; Plan New Video Job</span>
                </button>
              )}
              {dept.id === "qa" && (
                <button
                  type="button"
                  onClick={() => {
                    if (pendingQA[0]) {
                      selectJob(pendingQA[0].id);
                    } else if (jobs[0]) {
                      selectJob(jobs[0].id);
                    } else {
                      setCreateJobModalOpen(true);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>
                    {pendingQA[0] ? "Inspect Pending QA Job" : "Open QA Inspection Queue"}
                  </span>
                </button>
              )}
              {dept.id === "distribution" && (
                <button
                  type="button"
                  onClick={() => setActiveDockTab("distribution")}
                  className="flex w-full items-center justify-center gap-1.5 rounded border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Open Distribution &amp; Profiles Queue</span>
                </button>
              )}
              {!["planning", "qa", "distribution"].includes(dept.id) && (
                <button
                  type="button"
                  onClick={() => setActiveDockTab("active")}
                  className="flex w-full items-center justify-center gap-1.5 rounded border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  <span>View Active Production Jobs</span>
                </button>
              )}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
