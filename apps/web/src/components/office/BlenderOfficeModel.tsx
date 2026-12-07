import React, { useEffect, useState } from "react";
import { useGLTF } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { api, ApiError } from "../../services/api";
import { useOfficeStore } from "../../stores/officeStore";
import { OfficeAgent } from "./OfficeAgent";

const BLENDER_MODEL_URL = "/models/virtual_office.glb";

const ROOM_NAME_TO_DEPT: Record<string, { id: string; focus: [number, number, number] }> = {
  room_planning: { id: "planning", focus: [-3.35, 0.22, -2.25] },
  room_video: { id: "video", focus: [1.02, 0.22, -2.25] },
  room_audio: { id: "audio", focus: [4.9, 0.22, -2.25] },
  room_subtitles: { id: "subtitles", focus: [-3.35, 0.22, 2.05] },
  room_qa: { id: "qa", focus: [1.02, 0.22, 2.05] },
  room_distribution: { id: "distribution", focus: [4.9, 0.22, 2.05] },
};

function findNamedAncestor(obj: THREE.Object3D | null): string {
  let cur = obj;
  while (cur) {
    const lower = cur.name.toLowerCase();
    if (lower.includes("qa_computer") || lower.startsWith("room_")) {
      return lower;
    }
    cur = cur.parent;
  }
  return "";
}

const LoadedBlenderScene: React.FC = () => {
  const { scene } = useGLTF(BLENDER_MODEL_URL);
  const agents = useOfficeStore((s) => s.agents);
  const jobs = useOfficeStore((s) => s.jobs);
  const selectedJobId = useOfficeStore((s) => s.selectedJobId);
  const authToken = useOfficeStore((s) => s.authToken);
  const qaRequestInFlight = useOfficeStore((s) => s.qaRequestInFlight);

  const selectDepartment = useOfficeStore((s) => s.selectDepartment);
  const selectJob = useOfficeStore((s) => s.selectJob);
  const upsertJob = useOfficeStore((s) => s.upsertJob);
  const setQARequestInFlight = useOfficeStore((s) => s.setQARequestInFlight);
  const setQAComputerState = useOfficeStore((s) => s.setQAComputerState);
  const setAuthModalOpen = useOfficeStore((s) => s.setAuthModalOpen);
  const setCreateJobModalOpen = useOfficeStore((s) => s.setCreateJobModalOpen);
  const addToast = useOfficeStore((s) => s.addToast);

  useEffect(() => {
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [scene]);

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    const tag = findNamedAncestor(e.object);
    if (tag) {
      e.stopPropagation();
      document.body.style.cursor = "pointer";
    }
  };

  const handlePointerOut = () => {
    document.body.style.cursor = "auto";
  };

  const handleClick = async (e: ThreeEvent<MouseEvent>) => {
    const tag = findNamedAncestor(e.object);
    if (!tag) return;
    e.stopPropagation();

    if (tag.includes("qa_computer")) {
      if (qaRequestInFlight) return;
      const targetJob =
        (selectedJobId && jobs.find((j) => j.id === selectedJobId)) ||
        jobs.find((j) => j.status === "qa_pending") ||
        jobs[0];
      if (!targetJob) {
        addToast({
          level: "warning",
          title: "No Production Job Found",
          message: "Create a production job first before requesting QA inspection.",
        });
        setCreateJobModalOpen(true);
        return;
      }
      if (!authToken) {
        selectJob(targetJob.id);
        setAuthModalOpen(true);
        return;
      }
      setQARequestInFlight(true);
      setQAComputerState("loading");
      try {
        const res = await api.requestQAReview(targetJob.id);
        upsertJob(res.job);
        selectJob(res.job.id);
        setQAComputerState(res.qa_report.passed ? "submitted" : "error");
        addToast({
          level: res.qa_report.passed ? "success" : "warning",
          title: "QA Inspection Submitted (Blender Scene)",
          message: res.qa_report.passed
            ? `All FFprobe QA checks passed for "${res.job.title}".`
            : `QA flagged ${res.qa_report.errors.length} issue(s).`,
        });
      } catch (err) {
        setQAComputerState("error");
        if (err instanceof ApiError && err.status === 401) setAuthModalOpen(true);
        addToast({
          level: "error",
          title: "QA Request Failed",
          message: err instanceof Error ? err.message : "Backend error.",
        });
      } finally {
        setQARequestInFlight(false);
      }
      return;
    }

    for (const [prefix, info] of Object.entries(ROOM_NAME_TO_DEPT)) {
      if (tag.startsWith(prefix)) {
        selectDepartment(info.id, info.focus);
        return;
      }
    }
  };

  return (
    <group>
      <primitive
        object={scene}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />
      {agents.map((agent) => (
        <OfficeAgent key={agent.id} agent={agent} />
      ))}
    </group>
  );
};

export function useBlenderModelAvailable(): boolean {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(BLENDER_MODEL_URL, { method: "HEAD" })
      .then((res) => {
        const ct = res.headers.get("content-type") ?? "";
        // Vite returns index.html (text/html) for missing files in SPA fallback
        if (active && res.ok && !ct.includes("text/html")) {
          setAvailable(true);
        }
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return available;
}

export const BlenderOfficeModel: React.FC = () => <LoadedBlenderScene />;
