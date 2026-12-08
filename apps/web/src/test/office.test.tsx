import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { FloatingTag } from "../components/office/FloatingTag";
import { QAComputer } from "../components/office/QAComputer";
import { SpeechBubble3D } from "../components/office/SpeechBubble3D";
import { TeamChatPanel } from "../components/collaboration/TeamChatPanel";
import { JobDetailsPanel } from "../components/production/JobDetailsPanel";
import { TopBar } from "../components/dashboard/TopBar";
import { VirtualOffice } from "../components/office/VirtualOffice";
import { useOfficeStore } from "../stores/officeStore";
import { api } from "../services/api";

// Mock @react-three/fiber and @react-three/drei so jsdom can verify scene & Html tags cleanly
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="r3f-canvas-mock">{children}</div>
  ),
  useFrame: () => {},
  useThree: () => ({
    camera: { isOrthographicCamera: false, position: { copy: vi.fn() } },
    size: { width: 1280, height: 720 },
  }),
}));

vi.mock("@react-three/drei", () => ({
  Html: ({ children }: { children: React.ReactNode }) => <div data-testid="drei-html">{children}</div>,
  OrbitControls: () => null,
  Stars: () => null,
  Environment: () => null,
  ContactShadows: () => null,
  useGLTF: () => ({ scene: { clone: () => ({ traverse: () => {} }) }, animations: [] }),
  useAnimations: () => ({ actions: {} }),
}));

vi.mock("@react-three/postprocessing", () => ({
  EffectComposer: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Bloom: () => null,
  Vignette: () => null,
}));

describe("Virtual AI Production Office Frontend", () => {
  beforeEach(() => {
    useOfficeStore.setState({
      agents: [
        {
          id: "qa-team",
          name: "QA Team",
          role: "Media QA",
          department: "qa",
          status: "active",
          position: [0.1, 0.25, 2.3],
          current_task: "QA computer ready",
          progress: 0,
        },
        {
          id: "muse-ai",
          name: "Muse AI",
          role: "Video Gen",
          department: "video",
          status: "processing",
          position: [0.1, 0.25, -2.8],
          current_task: "Rendering clip",
          progress: 45,
        },
      ],
      jobs: [],
      selectedJobId: null,
      selectedDepartmentId: null,
      authToken: "mock-jwt-token",
      operatorUsername: "admin",
      qaRequestInFlight: false,
      qaComputerState: "idle",
      toasts: [],
    });
    vi.restoreAllMocks();
  });

  it("renders the 3D office scene container and floating agent tags", () => {
    render(<VirtualOffice />);
    expect(screen.getByTestId("virtual-office-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("r3f-canvas-mock")).toBeInTheDocument();
  });

  it("renders FloatingTag with correct status dot and click handler", () => {
    const onClick = vi.fn();
    render(<FloatingTag label="QA Team" status="active" onClick={onClick} />);
    const btn = screen.getByRole("button", { name: /QA Team status active/i });
    expect(btn).toBeInTheDocument();
    expect(btn.querySelector(".status-active")).toBeTruthy();
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders TopBar with Muse AI token balance indicator", () => {
    useOfficeStore.setState({
      museBalance: {
        provider: "muse_mock",
        mode: "mock",
        configured: false,
        balance_tokens: 1700000,
        source: "configured_estimate",
        note: "mock",
      },
    });
    render(<TopBar />);
    expect(screen.getByText("VIRTUAL AI PRODUCTION OFFICE")).toBeInTheDocument();
    expect(screen.getByText("1,700,000")).toBeInTheDocument();
  });

  it("submits real QA request from JobDetailsPanel and handles API errors cleanly", async () => {
    useOfficeStore.setState({
      selectedJobId: "job-101",
      jobs: [
        {
          id: "job-101",
          title: "Test Night Studio Video",
          description: "Test",
          script: "Hello studio.",
          status: "qa_pending",
          production_stage: "qa_pending",
          target_platforms: ["youtube"],
          aspect_ratio: "9:16",
          duration_seconds: 8,
          progress: 90,
          qa_report: {
            job_id: "job-101",
            status: "qa_pending",
            passed: true,
            checks: { video_exists: true, audio_exists: true, subtitles_valid: true },
            warnings: [],
            errors: [],
          },
          regenerate_count: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          assets: [],
          approvals: [],
        },
      ],
    });

    const spy = vi.spyOn(api, "requestQAReview").mockRejectedValueOnce(new Error("Backend offline"));

    render(<JobDetailsPanel />);
    const qaBtn = screen.getByRole("button", { name: /Run QA Check/i });
    fireEvent.click(qaBtn);

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith("job-101", undefined);
    });

    const toasts = useOfficeStore.getState().toasts;
    expect(toasts.some((t) => t.level === "error" && t.message.includes("Backend offline"))).toBe(true);
  });

  it("handles QAComputer click with no jobs safely without sending invalid POST", () => {
    const spy = vi.spyOn(api, "requestQAReview");
    const { container } = render(<QAComputer />);
    const qaGroup = container.querySelector('[name="qa-computer"]');
    expect(qaGroup).toBeTruthy();
    fireEvent.click(qaGroup!);
    expect(spy).not.toHaveBeenCalled();
    expect(useOfficeStore.getState().createJobModalOpen).toBe(true);
  });

  it("triggers real POST /qa/request when clicking QAComputer with an active job", async () => {
    const sampleJob = {
      id: "job-qa-99",
      title: "Studio Demo",
      description: "Demo",
      script: "Hello.",
      status: "qa_pending" as const,
      production_stage: "qa_pending" as const,
      target_platforms: ["youtube" as const],
      aspect_ratio: "9:16" as const,
      duration_seconds: 6,
      progress: 90,
      qa_report: null,
      regenerate_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      assets: [],
      approvals: [],
    };
    useOfficeStore.setState({ jobs: [sampleJob], selectedJobId: "job-qa-99" });

    const spy = vi.spyOn(api, "requestQAReview").mockResolvedValueOnce({
      job: sampleJob,
      approval: { id: "apr-1", status: "pending" },
      qa_report: {
        job_id: "job-qa-99",
        status: "qa_pending",
        passed: true,
        checks: { video_exists: true },
        warnings: [],
        errors: [],
      },
      duplicate_prevented: false,
      n8n_webhook: { dispatched: false, n8n_reachable: false, detail: "local" },
    });

    const { container } = render(<QAComputer />);
    const qaGroup = container.querySelector('[name="qa-computer"]');
    fireEvent.click(qaGroup!);

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith("job-qa-99");
    });
    expect(useOfficeStore.getState().qaComputerState).toBe("submitted");
  });

  it("TEST 10: renders SpeechBubble3D and focuses camera on agent when clicking a chat message", () => {
    render(
      <SpeechBubble3D
        agentName="Script Agent"
        accentColor="#818cf8"
        text="Subtitle Agent, naskah sudah selesai."
        sourceKind="confirmed_production"
      />
    );
    expect(screen.getByText(/Subtitle Agent, naskah sudah selesai/i)).toBeInTheDocument();

    useOfficeStore.setState({
      teamChatOpen: true,
      selectedDepartmentId: null,
      selectedAgentId: null,
      cameraFocusTarget: null,
      messages: [
        {
          id: "msg-test-10",
          conversation_id: "cnv-1",
          sender_id: "qa-team",
          sender_name: "QA Team",
          sender_color: "#f59e0b",
          receiver_id: "video-team",
          receiver_name: "Video Team",
          department_id: "qa",
          message_type: "revision_request",
          content: "Video Team, mohon cek timing subtitle awal.",
          status: "delivered",
          priority: "high",
          source_kind: "confirmed_production",
          created_at: new Date().toISOString(),
        },
      ],
    });

    render(<TeamChatPanel />);
    const msgBtn = screen.getByText(/Video Team, mohon cek timing subtitle awal/i);
    fireEvent.click(msgBtn);

    expect(useOfficeStore.getState().selectedDepartmentId).toBe("qa");
    expect(useOfficeStore.getState().selectedAgentId).toBe("qa-team");
    expect(useOfficeStore.getState().cameraFocusTarget).toEqual([0.1, 0.25, 2.3]);
  });
});
