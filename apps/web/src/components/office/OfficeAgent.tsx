import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useOfficeStore } from "../../stores/officeStore";
import type { AgentStatus, OfficeAgent as OfficeAgentData } from "../../types/office";
import { FloatingTag } from "./FloatingTag";

interface OfficeAgentProps {
  agent: OfficeAgentData;
}

const ROBOT_GLB = "/assets/models/characters/robot_agent.glb";

const DEPT_TINT_COLOR: Record<string, string> = {
  planning: "#6366f1",
  video: "#0ea5e9",
  audio: "#14b8a6",
  subtitles: "#a855f7",
  qa: "#f59e0b",
  distribution: "#ec4899",
};

// Deterministic per-agent label offsets to prevent screen-space overlap even in "All" mode
const LABEL_OFFSET_MAP: Record<string, [number, number, number]> = {
  "ai-director": [-0.2, 1.55, 0],
  "script-agent": [0.25, 1.82, 0],
  "muse-ai": [-0.15, 1.58, 0],
  "video-team": [0.25, 1.85, 0],
  "voice-agent": [0.15, 1.58, 0],
  "subtitle-agent": [0, 1.58, 0],
  "qa-team": [-0.35, 1.62, 0],
  "bot-status": [0.35, 1.92, 0],
  "tiktok-bot": [-0.3, 1.48, -0.15],
  "youtube-bot": [0.45, 1.98, -0.15],
  "instagram-bot": [-0.45, 1.68, 0.25],
  "facebook-bot": [0.42, 1.42, 0.28],
};

function isTestEnv(): boolean {
  return typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
}

function clipForStatus(status: AgentStatus): string {
  switch (status) {
    case "processing":
      return "Wave";
    case "active":
      return "Idle";
    case "error":
      return "No";
    case "idle":
    case "offline":
    default:
      return "Sitting";
  }
}

const RiggedRobotAvatar: React.FC<{
  department: string;
  status: AgentStatus;
  highlighted: boolean;
  reducedMotion: boolean;
}> = ({ department, status, highlighted, reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(ROBOT_GLB);

  const clonedScene = useMemo(() => {
    const clone = cloneSkeleton(scene);
    const tint = new THREE.Color(DEPT_TINT_COLOR[department] ?? "#38bdf8");
    if (status === "offline") {
      tint.multiplyScalar(0.45);
    }

    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material && !Array.isArray(mesh.material)) {
          const clonedMat = mesh.material.clone() as THREE.MeshStandardMaterial;
          if (clonedMat.name === "Main") {
            clonedMat.color.copy(tint);
            clonedMat.metalness = 0.35;
            clonedMat.roughness = 0.32;
            if (highlighted) {
              clonedMat.emissive.copy(tint);
              clonedMat.emissiveIntensity = 0.45;
            }
          } else if (clonedMat.name === "Grey") {
            clonedMat.color.set("#cbd5e1");
            clonedMat.metalness = 0.55;
            clonedMat.roughness = 0.34;
          } else if (clonedMat.name === "Black") {
            clonedMat.color.set("#0f172a");
            clonedMat.metalness = 0.45;
            clonedMat.roughness = 0.4;
          }
          mesh.material = clonedMat;
        }
      }
    });
    return clone;
  }, [scene, department, status, highlighted]);

  const { actions } = useAnimations(animations, groupRef);

  useEffect(() => {
    const targetName = clipForStatus(status);
    const activeAction = actions[targetName] ?? actions["Idle"];
    if (!activeAction) return;

    Object.values(actions).forEach((act) => {
      if (act && act !== activeAction) act.fadeOut(0.25);
    });

    activeAction.reset();
    activeAction.timeScale = reducedMotion || status === "offline" ? 0 : status === "processing" ? 1.15 : 0.85;
    activeAction.fadeIn(0.25).play();

    return () => {
      activeAction.fadeOut(0.2);
    };
  }, [actions, status, reducedMotion]);

  return (
    <group ref={groupRef} rotation={[0, Math.PI, 0]} scale={[0.26, 0.26, 0.26]} position={[0, 0.04, 0.04]}>
      <primitive object={clonedScene} />
    </group>
  );
};

export const OfficeAgent: React.FC<OfficeAgentProps> = ({ agent }) => {
  const [hovered, setHovered] = useState(false);

  const selectedAgentId = useOfficeStore((s) => s.selectedAgentId);
  const selectedDepartmentId = useOfficeStore((s) => s.selectedDepartmentId);
  const labelMode = useOfficeStore((s) => s.labelMode);
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const selectDepartment = useOfficeStore((s) => s.selectDepartment);
  const setHoveredAgentId = useOfficeStore((s) => s.setHoveredAgentId);

  const isSelected = selectedAgentId === agent.id;
  const isDepartmentFocused = selectedDepartmentId === agent.department;
  const highlighted = isSelected || hovered;

  // Smart priority display: prevents label clutter while preserving immediate status visibility
  const isHighPriority =
    highlighted ||
    isDepartmentFocused ||
    agent.status === "processing" ||
    agent.status === "error" ||
    (agent.status === "active" && agent.department !== "distribution");

  const showLabel = labelMode !== "off";
  const compactPin = labelMode === "smart" && !isHighPriority;
  const tagPosition = LABEL_OFFSET_MAP[agent.id] ?? [0, 1.6, 0];

  const handleSelect = () => {
    selectDepartment(agent.department, agent.position);
    selectAgent(agent.id);
  };

  const auraColor =
    agent.status === "error"
      ? "#ef4444"
      : agent.status === "processing"
        ? "#3b82f6"
        : agent.status === "active"
          ? "#22c55e"
          : null;

  return (
    <group
      position={agent.position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        setHoveredAgentId(agent.id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        setHoveredAgentId(null);
        document.body.style.cursor = "auto";
      }}
      onClick={(e) => {
        e.stopPropagation();
        handleSelect();
      }}
    >
      {/* Rigged Animated CC0 GLB Character (with safe jsdom fallback) */}
      {isTestEnv() ? (
        <mesh position={[0, 0.56, 0]}>
          <boxGeometry args={[0.32, 0.65, 0.24]} />
          <meshStandardMaterial color={DEPT_TINT_COLOR[agent.department] ?? "#38bdf8"} />
        </mesh>
      ) : (
        <RiggedRobotAvatar
          department={agent.department}
          status={agent.status}
          highlighted={highlighted}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Subtle floor status indicator ring for active / processing / error agents */}
      {(auraColor || highlighted) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0.04]}>
          <ringGeometry args={[0.3, 0.37, 24]} />
          <meshBasicMaterial
            color={highlighted ? "#fbbf24" : auraColor ?? "#22c55e"}
            transparent
            opacity={highlighted ? 0.85 : 0.42}
            depthWrite={false}
          />
        </mesh>
      )}

      {showLabel && (
        <FloatingTag
          label={agent.name}
          sublabel={agent.current_task}
          status={agent.status}
          position={compactPin ? [0, 1.38, 0] : tagPosition}
          onClick={handleSelect}
          onHoverChange={(h) => {
            setHovered(h);
            setHoveredAgentId(h ? agent.id : null);
          }}
          highlighted={highlighted}
          compact={compactPin}
        />
      )}
    </group>
  );
};
