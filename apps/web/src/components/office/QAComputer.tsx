import React, { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import type * as THREE from "three";
import { api, ApiError } from "../../services/api";
import { useOfficeStore } from "../../stores/officeStore";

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
      const targetScale = hovered ? 1.05 : 1.0;
      const bounce = Math.sin(clickPulseRef.current * Math.PI) * 0.08;
      const s = targetScale + bounce;
      groupRef.current.scale.set(s, s, s);
    }
    if (beaconRef.current && !reducedMotion) {
      const t = clock.getElapsedTime();
      beaconRef.current.position.y = 1.28 + Math.sin(t * 3.2) * 0.05;
      beaconRef.current.rotation.y = t * 1.4;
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
      {/* Dedicated QA inspection desk */}
      <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.08, 0.82]} />
        <meshStandardMaterial
          color={hovered ? "#9a7454" : "#806148"}
          roughness={0.72}
        />
      </mesh>
      {[
        [-0.72, 0.27, -0.32],
        [0.72, 0.27, -0.32],
        [-0.72, 0.27, 0.32],
        [0.72, 0.27, 0.32],
      ].map(([lx, ly, lz], idx) => (
        <mesh key={idx} position={[lx, ly, lz]} castShadow>
          <boxGeometry args={[0.07, 0.54, 0.07]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
      ))}

      {/* Interactive QA terminal chassis (exact clickable centerpiece) */}
      <mesh position={[0, 0.85, -0.14]} castShadow>
        <boxGeometry args={[0.88, 0.54, 0.14]} />
        <meshStandardMaterial
          color="#171717"
          emissive={hovered ? screenColor : "#000000"}
          emissiveIntensity={hovered ? 0.25 : 0}
          roughness={0.4}
          metalness={0.25}
        />
      </mesh>

      {/* Live state monitor display */}
      <mesh position={[0, 0.85, -0.06]}>
        <planeGeometry args={[0.78, 0.44]} />
        <meshStandardMaterial
          color={screenColor}
          emissive={screenColor}
          emissiveIntensity={hovered ? 1.85 : 1.25}
          roughness={0.15}
        />
      </mesh>

      {/* Monitor stand */}
      <mesh position={[0, 0.62, -0.14]}>
        <boxGeometry args={[0.14, 0.12, 0.12]} />
        <meshStandardMaterial color="#111827" />
      </mesh>

      {/* Approval keypad & terminal keyboard */}
      <mesh position={[-0.12, 0.6, 0.18]}>
        <boxGeometry args={[0.48, 0.03, 0.17]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh position={[0.38, 0.61, 0.18]}>
        <boxGeometry args={[0.2, 0.05, 0.16]} />
        <meshStandardMaterial
          color={screenColor}
          emissive={screenColor}
          emissiveIntensity={0.6}
        />
      </mesh>

      {/* Subtle interactive halo ring on the floor around the QA desk */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0.1]}>
        <ringGeometry args={[0.92, 1.04, 24]} />
        <meshBasicMaterial
          color={screenColor}
          transparent
          opacity={hovered ? 0.85 : 0.42}
          depthWrite={false}
        />
      </mesh>

      {/* Floating diamond indicator above QA monitor */}
      <mesh ref={beaconRef} position={[0, 1.28, -0.1]}>
        <octahedronGeometry args={[0.1, 0]} />
        <meshStandardMaterial
          color={screenColor}
          emissive={screenColor}
          emissiveIntensity={1.6}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
};
