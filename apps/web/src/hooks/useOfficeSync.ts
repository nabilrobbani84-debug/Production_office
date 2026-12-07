import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import { useOfficeStore } from "../stores/officeStore";
import type { DistributionJob, OfficeAgent, ProductionJob } from "../types/office";

export function useOfficeSync() {
  const setAgents = useOfficeStore((s) => s.setAgents);
  const upsertAgent = useOfficeStore((s) => s.upsertAgent);
  const setDepartments = useOfficeStore((s) => s.setDepartments);
  const setJobs = useOfficeStore((s) => s.setJobs);
  const upsertJob = useOfficeStore((s) => s.upsertJob);
  const setDistributionAccounts = useOfficeStore((s) => s.setDistributionAccounts);
  const setDistributionJobs = useOfficeStore((s) => s.setDistributionJobs);
  const upsertDistributionJob = useOfficeStore((s) => s.upsertDistributionJob);
  const setSystemStatus = useOfficeStore((s) => s.setSystemStatus);
  const setMuseBalance = useOfficeStore((s) => s.setMuseBalance);
  const setWsConnected = useOfficeStore((s) => s.setWsConnected);
  const authToken = useOfficeStore((s) => s.authToken);
  const setAuth = useOfficeStore((s) => s.setAuth);
  const addToast = useOfficeStore((s) => s.addToast);

  // Verify existing operator token on load
  useEffect(() => {
    if (!authToken) return;
    api
      .me()
      .then((user) => setAuth(authToken, user.username))
      .catch(() => setAuth(null, null));
  }, [authToken, setAuth]);

  const agentsQuery = useQuery({
    queryKey: ["agents"],
    queryFn: api.getAgents,
    refetchInterval: 15000,
  });

  const departmentsQuery = useQuery({
    queryKey: ["departments"],
    queryFn: api.getDepartments,
    refetchInterval: 20000,
  });

  const jobsQuery = useQuery({
    queryKey: ["jobs"],
    queryFn: api.getJobs,
    refetchInterval: 10000,
  });

  const distAccountsQuery = useQuery({
    queryKey: ["distribution-accounts"],
    queryFn: api.getDistributionAccounts,
    refetchInterval: 30000,
  });

  const distJobsQuery = useQuery({
    queryKey: ["distribution-jobs"],
    queryFn: api.getDistributionJobs,
    refetchInterval: 10000,
  });

  const systemQuery = useQuery({
    queryKey: ["system-status"],
    queryFn: api.getSystemStatus,
    refetchInterval: 8000,
  });

  const museQuery = useQuery({
    queryKey: ["muse-balance"],
    queryFn: api.getMuseBalance,
    refetchInterval: 60000,
  });

  useEffect(() => {
    if (agentsQuery.data) setAgents(agentsQuery.data);
  }, [agentsQuery.data, setAgents]);

  useEffect(() => {
    if (departmentsQuery.data) setDepartments(departmentsQuery.data);
  }, [departmentsQuery.data, setDepartments]);

  useEffect(() => {
    if (jobsQuery.data) setJobs(jobsQuery.data);
  }, [jobsQuery.data, setJobs]);

  useEffect(() => {
    if (distAccountsQuery.data) setDistributionAccounts(distAccountsQuery.data);
  }, [distAccountsQuery.data, setDistributionAccounts]);

  useEffect(() => {
    if (distJobsQuery.data) setDistributionJobs(distJobsQuery.data);
  }, [distJobsQuery.data, setDistributionJobs]);

  useEffect(() => {
    if (systemQuery.data) setSystemStatus(systemQuery.data);
  }, [systemQuery.data, setSystemStatus]);

  useEffect(() => {
    if (museQuery.data) setMuseBalance(museQuery.data);
  }, [museQuery.data, setMuseBalance]);

  // Live WebSocket subscription
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let closedByCleanup = false;

    const connect = () => {
      if (closedByCleanup) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${protocol}//${window.location.host}/ws/office`;
      try {
        ws = new WebSocket(url);
      } catch {
        return;
      }

      ws.onopen = () => {
        setWsConnected(true);
        pingTimer = window.setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send("ping");
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as { type: string; payload: Record<string, unknown> };
          switch (msg.type) {
            case "office_snapshot": {
              const snap = msg.payload as { agents?: OfficeAgent[]; jobs?: ProductionJob[] };
              if (snap.agents) setAgents(snap.agents);
              if (snap.jobs) setJobs(snap.jobs);
              break;
            }
            case "agent_updated":
              upsertAgent(msg.payload as unknown as OfficeAgent);
              break;
            case "job_updated":
              upsertJob(msg.payload as unknown as ProductionJob);
              break;
            case "distribution_updated":
              upsertDistributionJob(msg.payload as unknown as DistributionJob);
              break;
            case "notification": {
              const note = msg.payload as {
                level?: "info" | "success" | "warning" | "error";
                title?: string;
                message?: string;
              };
              addToast({
                level: note.level ?? "info",
                title: note.title ?? "Office Update",
                message: note.message ?? "",
              });
              break;
            }
            default:
              break;
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (pingTimer) window.clearInterval(pingTimer);
        if (!closedByCleanup) {
          reconnectTimer = window.setTimeout(connect, 3500);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      ws?.close();
    };
  }, [
    addToast,
    setAgents,
    setJobs,
    setWsConnected,
    upsertAgent,
    upsertDistributionJob,
    upsertJob,
  ]);
}
