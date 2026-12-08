import { create } from "zustand";
import { getStoredToken, setStoredToken } from "../services/api";
import type {
  AgentSocialSnapshot,
  CollabConversation,
  CollabMeeting,
  CollabMessage,
  Department,
  DistributionAccount,
  DistributionJob,
  MuseBalance,
  OfficeAgent,
  ProductionJob,
  SystemStatus,
  ToastItem,
} from "../types/office";

export type DockTab = "queue" | "active" | "approvals" | "distribution";
export type QAComputerVisualState = "idle" | "loading" | "submitted" | "approved" | "error";
export type QualityProfile = "auto" | "low" | "medium" | "high" | "ultra";
export type LabelDisplayMode = "smart" | "all" | "off";

interface OfficeState {
  // Backend-driven domain data
  agents: OfficeAgent[];
  departments: Department[];
  jobs: ProductionJob[];
  distributionAccounts: DistributionAccount[];
  distributionJobs: DistributionJob[];
  systemStatus: SystemStatus | null;
  museBalance: MuseBalance | null;
  wsConnected: boolean;

  // Auth
  authToken: string | null;
  operatorUsername: string | null;
  authModalOpen: boolean;

  // UI & 3D interaction state
  selectedDepartmentId: string | null;
  selectedJobId: string | null;
  selectedAgentId: string | null;
  createJobModalOpen: boolean;
  settingsModalOpen: boolean;
  personalHubOpen: boolean;
  growthDashboardOpen: boolean;
  activeDockTab: DockTab;
  dockExpanded: boolean;
  qaRequestInFlight: boolean;
  qaComputerState: QAComputerVisualState;
  showFloatingTags: boolean;
  labelMode: LabelDisplayMode;
  qualityProfile: QualityProfile;
  preferBlenderModel: boolean;
  reducedMotion: boolean;
  cameraResetTrigger: number;
  cameraFocusTarget: [number, number, number] | null;
  hoveredAgentId: string | null;

  // Collaboration, Social States & Speech Bubbles
  messages: CollabMessage[];
  conversations: CollabConversation[];
  meetings: CollabMeeting[];
  agentSocialStates: Record<string, AgentSocialSnapshot>;
  activeBubbleAgentIds: string[];
  teamChatOpen: boolean;
  activeConversationId: string | null;
  unreadMessageCount: number;
  audioMuted: boolean;
  audioVolume: number;
  ambientEnabled: boolean;

  // Notifications
  toasts: ToastItem[];

  // Actions
  setAgents: (agents: OfficeAgent[]) => void;
  upsertAgent: (agent: OfficeAgent) => void;
  setDepartments: (departments: Department[]) => void;
  setJobs: (jobs: ProductionJob[]) => void;
  upsertJob: (job: ProductionJob) => void;
  setDistributionAccounts: (accounts: DistributionAccount[]) => void;
  setDistributionJobs: (jobs: DistributionJob[]) => void;
  upsertDistributionJob: (job: DistributionJob) => void;
  setSystemStatus: (status: SystemStatus) => void;
  setMuseBalance: (balance: MuseBalance) => void;
  setWsConnected: (connected: boolean) => void;

  setAuth: (token: string | null, username: string | null) => void;
  setAuthModalOpen: (open: boolean) => void;

  selectDepartment: (deptId: string | null, focusPos?: [number, number, number]) => void;
  selectJob: (jobId: string | null) => void;
  selectAgent: (agentId: string | null) => void;
  setCreateJobModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
  setPersonalHubOpen: (open: boolean) => void;
  setGrowthDashboardOpen: (open: boolean) => void;
  setActiveDockTab: (tab: DockTab) => void;
  setDockExpanded: (expanded: boolean) => void;
  setQARequestInFlight: (loading: boolean) => void;
  setQAComputerState: (state: QAComputerVisualState) => void;
  setShowFloatingTags: (show: boolean) => void;
  setLabelMode: (mode: LabelDisplayMode) => void;
  setQualityProfile: (profile: QualityProfile) => void;
  setPreferBlenderModel: (prefer: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setHoveredAgentId: (id: string | null) => void;
  triggerCameraReset: () => void;

  setMessages: (messages: CollabMessage[]) => void;
  appendMessage: (msg: CollabMessage) => void;
  setConversations: (conversations: CollabConversation[]) => void;
  setMeetings: (meetings: CollabMeeting[]) => void;
  upsertMeeting: (meeting: CollabMeeting) => void;
  updateAgentSocialState: (snap: AgentSocialSnapshot) => void;
  setAllSocialStates: (states: Record<string, AgentSocialSnapshot>) => void;
  setTeamChatOpen: (open: boolean) => void;
  setActiveConversationId: (id: string | null) => void;
  setAudioMuted: (muted: boolean) => void;
  setAudioVolume: (volume: number) => void;
  setAmbientEnabled: (enabled: boolean) => void;

  addToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
}

const prefersReducedMotion =
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const useOfficeStore = create<OfficeState>((set) => ({
  agents: [],
  departments: [],
  jobs: [],
  distributionAccounts: [],
  distributionJobs: [],
  systemStatus: null,
  museBalance: null,
  wsConnected: false,

  authToken: getStoredToken(),
  operatorUsername: null,
  authModalOpen: false,

  selectedDepartmentId: null,
  selectedJobId: null,
  selectedAgentId: null,
  createJobModalOpen: false,
  settingsModalOpen: false,
  personalHubOpen: false,
  growthDashboardOpen: false,
  activeDockTab: "queue",
  dockExpanded: true,
  qaRequestInFlight: false,
  qaComputerState: "idle",
  showFloatingTags: true,
  labelMode: "smart",
  qualityProfile: "auto",
  preferBlenderModel: true,
  reducedMotion: Boolean(prefersReducedMotion),
  cameraResetTrigger: 0,
  cameraFocusTarget: null,
  hoveredAgentId: null,

  messages: [],
  conversations: [],
  meetings: [],
  agentSocialStates: {},
  activeBubbleAgentIds: [],
  teamChatOpen: false,
  activeConversationId: null,
  unreadMessageCount: 0,
  audioMuted: true,
  audioVolume: 0.7,
  ambientEnabled: true,

  toasts: [],

  setAgents: (agents) => set({ agents }),
  upsertAgent: (agent) =>
    set((state) => {
      const idx = state.agents.findIndex((a) => a.id === agent.id);
      const next =
        idx >= 0
          ? state.agents.map((a, i) => (i === idx ? agent : a))
          : [...state.agents, agent];
      return { agents: next };
    }),

  setDepartments: (departments) => set({ departments }),

  setJobs: (jobs) => set({ jobs }),
  upsertJob: (job) =>
    set((state) => {
      const idx = state.jobs.findIndex((j) => j.id === job.id);
      const next =
        idx >= 0 ? state.jobs.map((j, i) => (i === idx ? job : j)) : [job, ...state.jobs];
      return { jobs: next };
    }),

  setDistributionAccounts: (distributionAccounts) => set({ distributionAccounts }),
  setDistributionJobs: (distributionJobs) => set({ distributionJobs }),
  upsertDistributionJob: (job) =>
    set((state) => {
      const idx = state.distributionJobs.findIndex((j) => j.id === job.id);
      const next =
        idx >= 0
          ? state.distributionJobs.map((j, i) => (i === idx ? job : j))
          : [job, ...state.distributionJobs];
      return { distributionJobs: next };
    }),

  setSystemStatus: (systemStatus) => set({ systemStatus }),
  setMuseBalance: (museBalance) => set({ museBalance }),
  setWsConnected: (wsConnected) => set({ wsConnected }),

  setAuth: (token, username) => {
    setStoredToken(token);
    set({ authToken: token, operatorUsername: username });
  },
  setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),

  selectDepartment: (deptId, focusPos) =>
    set({
      selectedDepartmentId: deptId,
      selectedAgentId: null,
      cameraFocusTarget: focusPos ?? null,
    }),
  selectJob: (selectedJobId) => set({ selectedJobId }),
  selectAgent: (selectedAgentId) => set({ selectedAgentId }),
  setCreateJobModalOpen: (createJobModalOpen) => set({ createJobModalOpen }),
  setSettingsModalOpen: (settingsModalOpen) => set({ settingsModalOpen }),
  setPersonalHubOpen: (personalHubOpen) => set({ personalHubOpen }),
  setGrowthDashboardOpen: (growthDashboardOpen) => set({ growthDashboardOpen }),
  setActiveDockTab: (activeDockTab) => set({ activeDockTab, dockExpanded: true }),
  setDockExpanded: (dockExpanded) => set({ dockExpanded }),
  setQARequestInFlight: (qaRequestInFlight) => set({ qaRequestInFlight }),
  setQAComputerState: (qaComputerState) => set({ qaComputerState }),
  setShowFloatingTags: (showFloatingTags) =>
    set({ showFloatingTags, labelMode: showFloatingTags ? "smart" : "off" }),
  setLabelMode: (labelMode) => set({ labelMode, showFloatingTags: labelMode !== "off" }),
  setQualityProfile: (qualityProfile) => set({ qualityProfile }),
  setPreferBlenderModel: (preferBlenderModel) => set({ preferBlenderModel }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setHoveredAgentId: (hoveredAgentId) => set({ hoveredAgentId }),
  triggerCameraReset: () =>
    set((s) => ({
      cameraResetTrigger: s.cameraResetTrigger + 1,
      cameraFocusTarget: null,
    })),

  setMessages: (messages) => set({ messages }),
  appendMessage: (msg) =>
    set((state) => {
      if (state.messages.some((m) => m.id === msg.id)) return state;
      const next = [...state.messages.slice(-119), msg];
      return {
        messages: next,
        unreadMessageCount: state.teamChatOpen ? 0 : state.unreadMessageCount + 1,
      };
    }),
  setConversations: (conversations) => set({ conversations }),
  setMeetings: (meetings) => set({ meetings }),
  upsertMeeting: (meeting) =>
    set((state) => {
      const idx = state.meetings.findIndex((m) => m.id === meeting.id);
      const next =
        idx >= 0 ? state.meetings.map((m, i) => (i === idx ? meeting : m)) : [meeting, ...state.meetings];
      return { meetings: next };
    }),
  updateAgentSocialState: (snap) =>
    set((state) => {
      const nextStates = {
        ...state.agentSocialStates,
        [snap.agent_id]: { ...state.agentSocialStates[snap.agent_id], ...snap, updated_at: Date.now() },
      };
      // Maintain max 3 concurrent visible speech bubbles prioritized by recency
      let bubbles = state.activeBubbleAgentIds.filter((id) => id !== snap.agent_id);
      if (snap.speech_text || snap.social_state === "TYPING") {
        bubbles = [...bubbles, snap.agent_id].slice(-3);
      }
      return { agentSocialStates: nextStates, activeBubbleAgentIds: bubbles };
    }),
  setAllSocialStates: (states) => set({ agentSocialStates: states }),
  setTeamChatOpen: (teamChatOpen) =>
    set((s) => ({ teamChatOpen, unreadMessageCount: teamChatOpen ? 0 : s.unreadMessageCount })),
  setActiveConversationId: (activeConversationId) => set({ activeConversationId }),
  setAudioMuted: (audioMuted) => set({ audioMuted }),
  setAudioVolume: (audioVolume) => set({ audioVolume }),
  setAmbientEnabled: (ambientEnabled) => set({ ambientEnabled }),

  addToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-4), { ...toast, id }],
    }));
    window.setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 5200);
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
