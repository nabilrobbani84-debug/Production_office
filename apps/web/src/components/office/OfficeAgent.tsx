import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useOfficeStore } from "../../stores/officeStore";
import type {
  AgentStatus,
  CharacterSocialState,
  OfficeAgent as OfficeAgentData,
} from "../../types/office";
import { FloatingTag } from "./FloatingTag";
import { SpeechBubble3D } from "./SpeechBubble3D";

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
  trend_lab: "#06b6d4",
  creative_strategy: "#f97316",
  research_packaging: "#10b981",
  growth_center: "#2563eb",
};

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
  "content-repurposer": [0.0, 2.15, 0.0],
  "trend-scout": [-0.25, 1.55, 0],
  "audience-intel": [0.28, 1.85, 0],
  "viral-strategist": [-0.25, 1.55, 0],
  "hook-architect": [0.28, 1.85, 0],
  "fact-checker": [-0.25, 1.55, 0],
  "thumbnail-designer": [0.28, 1.85, 0],
  "retention-editor": [-0.3, 1.52, -0.1],
  "growth-analytics": [0.32, 1.88, -0.1],
  "community-agent": [0.0, 1.58, 0.2],
};

function isTestEnv(): boolean {
  return typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
}

/** Maps 11 character social states + backend agent status onto verified robot_agent.glb clips */
function clipForStates(social: CharacterSocialState | undefined, status: AgentStatus, isMoving: boolean): string {
  if (isMoving) return "Walking";
  switch (social) {
    case "WALKING":
      return "Walking";
    case "TALKING":
    case "PRESENTING":
    case "DISCUSSING":
      return "Wave";
    case "LISTENING":
      return "Yes";
    case "CELEBRATING":
      return "ThumbsUp";
    case "ERROR_REVIEW":
      return "No";
    case "TYPING":
    case "WORKING":
    case "THINKING":
      return "Idle";
    default:
      break;
  }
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
  socialState?: CharacterSocialState;
  isMoving: boolean;
  highlighted: boolean;
  reducedMotion: boolean;
}> = ({ department, status, socialState, isMoving, highlighted, reducedMotion }) => {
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
    const targetName = clipForStates(socialState, status, isMoving);
    const activeAction = actions[targetName] ?? actions["Idle"];
    if (!activeAction) return;

    Object.values(actions).forEach((act) => {
      if (act && act !== activeAction) act.fadeOut(0.25);
    });

    activeAction.reset();
    activeAction.timeScale =
      reducedMotion || status === "offline"
        ? 0
        : isMoving || socialState === "TALKING" || status === "processing"
          ? 1.15
          : 0.85;
    activeAction.fadeIn(0.25).play();

    return () => {
      activeAction.fadeOut(0.2);
    };
  }, [actions, socialState, status, isMoving, reducedMotion]);

  return (
    <group ref={groupRef} scale={[0.26, 0.26, 0.26]} position={[0, 0.04, 0.04]}>
      <primitive object={clonedScene} />
    </group>
  );
};

export const OfficeAgent: React.FC<OfficeAgentProps> = ({ agent }) => {
  const rootRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [bubbleFresh, setBubbleFresh] = useState(false);

  const selectedAgentId = useOfficeStore((s) => s.selectedAgentId);
  const selectedDepartmentId = useOfficeStore((s) => s.selectedDepartmentId);
  const labelMode = useOfficeStore((s) => s.labelMode);
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);
  const social = useOfficeStore((s) => s.agentSocialStates[agent.id]);
  const isActiveBubble = useOfficeStore((s) => s.activeBubbleAgentIds.includes(agent.id));
  const partnerAgent = useOfficeStore((s) =>
    social?.target_agent_id ? s.agents.find((a) => a.id === social.target_agent_id) : undefined
  );

  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const selectDepartment = useOfficeStore((s) => s.selectDepartment);
  const setHoveredAgentId = useOfficeStore((s) => s.setHoveredAgentId);
  const setTeamChatOpen = useOfficeStore((s) => s.setTeamChatOpen);
  const setActiveConversationId = useOfficeStore((s) => s.setActiveConversationId);

  // Auto-expire 3D speech bubble after 9 seconds so office stays clean
  useEffect(() => {
    if (!social?.speech_text && social?.social_state !== "TYPING") {
      setBubbleFresh(false);
      return;
    }
    setBubbleFresh(true);
    const timer = window.setTimeout(() => setBubbleFresh(false), 9000);
    return () => window.clearTimeout(timer);
  }, [social?.speech_text, social?.social_state, social?.updated_at]);

  const homeVec = useMemo(() => new THREE.Vector3(...agent.position), [agent.position]);
  const targetVec = useMemo(
    () =>
      social?.target_position
        ? new THREE.Vector3(...social.target_position)
        : homeVec.clone(),
    [social?.target_position, homeVec]
  );

  // Smooth deterministic character walking & facing interpolation
  useFrame((_, delta) => {
    if (!rootRef.current) return;
    const dist = rootRef.current.position.distanceTo(targetVec);
    if (dist > 0.06 && !reducedMotion) {
      if (!isMoving) setIsMoving(true);
      const step = Math.min(1, delta * 2.4);
      rootRef.current.position.lerp(targetVec, step);
      const dx = targetVec.x - rootRef.current.position.x;
      const dz = targetVec.z - rootRef.current.position.z;
      const walkYaw = Math.atan2(dx, dz);
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, walkYaw, Math.min(1, delta * 6));
    } else {
      if (isMoving) setIsMoving(false);
      rootRef.current.position.copy(targetVec);
      // Face speaking partner during conversation, otherwise face workstation desk (PI)
      let desiredYaw = Math.PI;
      if (partnerAgent && (social?.social_state === "TALKING" || social?.social_state === "LISTENING")) {
        const dx = partnerAgent.position[0] - rootRef.current.position.x;
        const dz = partnerAgent.position[2] - rootRef.current.position.z;
        if (Math.hypot(dx, dz) > 0.1) {
          desiredYaw = Math.atan2(dx, dz);
        }
      }
      rootRef.current.rotation.y = THREE.MathUtils.lerp(
        rootRef.current.rotation.y,
        desiredYaw,
        Math.min(1, delta * 5)
      );
    }
  });

  const isSelected = selectedAgentId === agent.id;
  const isDepartmentFocused = selectedDepartmentId === agent.department;
  const highlighted = isSelected || hovered;
  const showBubble = isActiveBubble && bubbleFresh;

  const isHighPriority =
    highlighted ||
    isDepartmentFocused ||
    showBubble ||
    agent.status === "processing" ||
    agent.status === "error" ||
    (agent.status === "active" && agent.department !== "distribution");

  const showLabel = labelMode !== "off" && !showBubble;
  const compactPin = labelMode === "smart" && !isHighPriority;
  const tagPosition = LABEL_OFFSET_MAP[agent.id] ?? [0, 1.6, 0];

  const handleSelect = () => {
    selectDepartment(agent.department, agent.position);
    selectAgent(agent.id);
  };

  const auraColor =
    agent.status === "error"
      ? "#ef4444"
      : social?.social_state === "TALKING"
        ? "#fbbf24"
        : agent.status === "processing"
          ? "#3b82f6"
          : agent.status === "active"
            ? "#22c55e"
            : null;

  return (
    <group
      ref={rootRef}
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
      {isTestEnv() ? (
        <mesh position={[0, 0.56, 0]}>
          <boxGeometry args={[0.32, 0.65, 0.24]} />
          <meshStandardMaterial color={DEPT_TINT_COLOR[agent.department] ?? "#38bdf8"} />
        </mesh>
      ) : (
        <RiggedRobotAvatar
          department={agent.department}
          status={agent.status}
          socialState={social?.social_state}
          isMoving={isMoving}
          highlighted={highlighted}
          reducedMotion={reducedMotion}
        />
      )}

      {(auraColor || highlighted) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0.04]}>
          <ringGeometry args={[0.3, 0.37, 24]} />
          <meshBasicMaterial
            color={highlighted ? "#fbbf24" : auraColor ?? "#22c55e"}
            transparent
            opacity={highlighted ? 0.85 : 0.45}
            depthWrite={false}
          />
        </mesh>
      )}

      {showBubble && (
        <SpeechBubble3D
          agentName={agent.name}
          accentColor={DEPT_TINT_COLOR[agent.department] ?? "#38bdf8"}
          text={social?.speech_text}
          typing={social?.social_state === "TYPING"}
          sourceKind={social?.source_kind}
          onClick={() => {
            if (social?.conversation_id) setActiveConversationId(social.conversation_id);
            setTeamChatOpen(true);
            handleSelect();
          }}
        />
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
