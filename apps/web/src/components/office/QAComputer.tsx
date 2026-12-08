import React, { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import type * as THREE from "three";
import { api, ApiError } from "../../services/api";
import { useOfficeStore } from "../../stores/officeStore";
import { usePBRTextures } from "./pbrTextures";

interface QAComputerProps {
  position?: [number, number, number];
}

const STATE_SCREEN_COLOR: Record<string, string> = {
  idle: "#22d3ee",
  loading: "#3b82f6",
  submitted: "#f59e0b",
  approved: "#22c55e",
  error: "#ef4444",
};

export const QAComputer: React.FC<QAComputerProps> = ({ position = [0.1, 0.22, 1.55] }) => {
  const groupRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const clickPulseRef = useRef(0);
  const woodMaps = usePBRTextures("wood", [1, 1]);

  const jobs = useOfficeStore((s) => s.jobs);
  const selectedJobId = useOfficeStore((s) => s.selectedJobId);
  const authToken = useOfficeStore((s) => s.authToken);
  const qaRequestInFlight = useOfficeStore((s) => s.qaRequestInFlight);
  const qaComputerState = useOfficeStore((s) => s.qaComputerState);
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);

  const setQARequestInFlight = useOfficeStore((s) => s.setQARequestInFlight);
  const setQAComputerState = useOfficeStore((s) => s.setQAComputerState);
  const upsertJob = useOfficeStore((s) => s.upsertJob);
  const selectJob = useOfficeStore((s) => s.selectJob);
  const setAuthModalOpen = useOfficeStore((s) => s.setAuthModalOpen);
  const setCreateJobModalOpen = useOfficeStore((s) => s.setCreateJobModalOpen);
  const addToast = useOfficeStore((s) => s.addToast);

  const targetJob = useMemo(() => {
    if (selectedJobId) {
      const found = jobs.find((j) => j.id === selectedJobId);
      if (found) return found;
    }
    const pending = jobs.find((j) => j.status === "qa_pending");
    if (pending) return pending;
    return jobs.find((j) => j.status !== "cancelled" && j.status !== "published") ?? jobs[0] ?? null;
  }, [jobs, selectedJobId]);

  const effectiveState = useMemo(() => {
    if (qaRequestInFlight) return "loading";
    if (qaComputerState !== "idle") return qaComputerState;
    if (targetJob?.status === "approved" || targetJob?.status === "published") return "approved";
    if (targetJob?.status === "qa_pending") return "submitted";
    if (targetJob?.status === "failed" || targetJob?.status === "rejected") return "error";
    return "idle";
  }, [qaComputerState, qaRequestInFlight, targetJob?.status]);

  const screenColor = STATE_SCREEN_COLOR[effectiveState] ?? "#22d3ee";

  useFrame(({ clock }, delta) => {
    if (clickPulseRef.current > 0) {
      clickPulseRef.current = Math.max(0, clickPulseRef.current - delta * 3.5);
    }
    if (groupRef.current) {
      const targetScale = hovered ? 1.04 : 1.0;
      const bounce = Math.sin(clickPulseRef.current * Math.PI) * 0.07;
      const s = targetScale + bounce;
      groupRef.current.scale.set(s, s, s);
    }
    if (beaconRef.current && !reducedMotion) {
      const t = clock.getElapsedTime();
      beaconRef.current.position.y = 1.34 + Math.sin(t * 2.8) * 0.045;
      beaconRef.current.rotation.y = t * 1.3;
    }
  });

  const handleClick = async (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    clickPulseRef.current = 1;

    if (qaRequestInFlight) {
      addToast({
        level: "info",
        title: "QA Request In Progress",
        message: "Waiting for FastAPI QA validation response...",
      });
      return;
    }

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
      addToast({
        level: "warning",
        title: "Operator Sign-In Required",
        message: "Sign in to authorize QA requests and approvals.",
      });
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
        title: res.duplicate_prevented ? "QA Review Opened" : "QA Inspection Submitted",
        message: res.qa_report.passed
          ? `All FFprobe QA checks passed for "${res.job.title}". Ready for your approval.`
          : `QA flagged ${res.qa_report.errors.length} issue(s) on "${res.job.title}". Review details in QA panel.`,
      });
    } catch (err) {
      setQAComputerState("error");
      if (err instanceof ApiError && err.status === 401) {
        setAuthModalOpen(true);
      }
      addToast({
        level: "error",
        title: "QA Request Failed",
        message: err instanceof Error ? err.message : "Could not reach backend QA endpoint.",
      });
    } finally {
      setQARequestInFlight(false);
    }
  };

  return (
    <group
      ref={groupRef}
      position={position}
      name="qa-computer"
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
      onClick={handleClick}
    >
      {/* Executive Walnut QA Inspection Desk with Brushed Aluminum Legs */}
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.68, 0.075, 0.84]} />
        <meshStandardMaterial
          color={hovered ? "#9a7454" : "#7c593e"}
          roughness={0.54}
          metalness={0.06}
          {...woodMaps}
        />
      </mesh>
      {[
        [-0.74, 0.28, -0.32],
        [0.74, 0.28, -0.32],
        [-0.74, 0.28, 0.32],
        [0.74, 0.28, 0.32],
      ].map(([lx, ly, lz], idx) => (
        <mesh key={idx} position={[lx, ly, lz]} castShadow>
          <boxGeometry args={[0.055, 0.56, 0.055]} />
          <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.28} />
        </mesh>
      ))}

      {/* Executive Ultrawide QA Inspection Monitor */}
      <mesh position={[0, 0.87, -0.15]} castShadow>
        <boxGeometry args={[0.96, 0.54, 0.08]} />
        <meshStandardMaterial
          color="#0f172a"
          metalness={0.68}
          roughness={0.28}
          emissive={hovered ? screenColor : "#000000"}
          emissiveIntensity={hovered ? 0.3 : 0}
        />
      </mesh>

      {/* Live Emissive QA Monitor Screen (selectively blooms!) */}
      <mesh position={[0, 0.87, -0.105]}>
        <planeGeometry args={[0.88, 0.46]} />
        <meshStandardMaterial
          color={screenColor}
          emissive={screenColor}
          emissiveIntensity={hovered ? 2.2 : 1.55}
          roughness={0.12}
          toneMapped={false}
        />
      </mesh>

      {/* Brushed Aluminum Monitor Stand */}
      <mesh position={[0, 0.64, -0.15]}>
        <boxGeometry args={[0.12, 0.14, 0.08]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.6, -0.13]}>
        <boxGeometry args={[0.32, 0.018, 0.2]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
      </mesh>

      {/* Illuminated Mechanical Keyboard & QA Approval Macro Deck */}
      <mesh position={[-0.14, 0.61, 0.18]}>
        <boxGeometry args={[0.48, 0.026, 0.16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0.4, 0.62, 0.18]}>
        <boxGeometry args={[0.22, 0.045, 0.16]} />
        <meshStandardMaterial
          color={screenColor}
          emissive={screenColor}
          emissiveIntensity={1.5}
          toneMapped={false}
        />
      </mesh>

      {/* Subtle architectural glowing floor aura around QA station */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0.08]}>
        <ringGeometry args={[0.92, 1.03, 32]} />
        <meshBasicMaterial
          color={screenColor}
          transparent
          opacity={hovered ? 0.88 : 0.46}
          depthWrite={false}
        />
      </mesh>

      {/* Floating holographic diamond status beacon */}
      <mesh ref={beaconRef} position={[0, 1.34, -0.12]}>
        <octahedronGeometry args={[0.1, 0]} />
        <meshStandardMaterial
          color={screenColor}
          emissive={screenColor}
          emissiveIntensity={2.2}
          roughness={0.15}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};
