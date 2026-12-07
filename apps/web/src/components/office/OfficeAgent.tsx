import React, { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { useOfficeStore } from "../../stores/officeStore";
import type { OfficeAgent as OfficeAgentData } from "../../types/office";
import { FloatingTag } from "./FloatingTag";

interface OfficeAgentProps {
  agent: OfficeAgentData;
}

const DEPT_JACKET_COLOR: Record<string, string> = {
  planning: "#6366f1",
  video: "#0ea5e9",
  audio: "#14b8a6",
  subtitles: "#a855f7",
  qa: "#f59e0b",
  distribution: "#ec4899",
};

const SKIN_TONES = ["#f3c6a5", "#e2ad84", "#c68b59", "#f0c8a8", "#d59b6a"];

export const OfficeAgent: React.FC<OfficeAgentProps> = ({ agent }) => {
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const selectedAgentId = useOfficeStore((s) => s.selectedAgentId);
  const showFloatingTags = useOfficeStore((s) => s.showFloatingTags);
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const selectDepartment = useOfficeStore((s) => s.selectDepartment);

  const isSelected = selectedAgentId === agent.id;
  const jacketColor = DEPT_JACKET_COLOR[agent.department] ?? "#38bdf8";
  const skinColor = SKIN_TONES[agent.name.length % SKIN_TONES.length];

  useFrame(({ clock }) => {
    if (reducedMotion || !bodyRef.current || !headRef.current) return;
    const t = clock.getElapsedTime();
    if (agent.status === "processing") {
      bodyRef.current.position.y = Math.abs(Math.sin(t * 5.0)) * 0.06;
      headRef.current.rotation.y = Math.sin(t * 3.5) * 0.22;
    } else if (agent.status === "active") {
      bodyRef.current.position.y = Math.sin(t * 2.1 + agent.position[0]) * 0.025;
      headRef.current.rotation.y = Math.sin(t * 1.1 + agent.position[2]) * 0.12;
    } else {
      bodyRef.current.position.y = 0;
      headRef.current.rotation.y = 0;
    }
  });

  const handleSelect = () => {
    selectDepartment(agent.department, agent.position);
    selectAgent(agent.id);
  };

  return (
    <group
      position={agent.position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
      onClick={(e) => {
        e.stopPropagation();
        handleSelect();
      }}
    >
      <group ref={bodyRef}>
        {/* Seated legs */}
        <mesh position={[0, 0.24, -0.05]} castShadow>
          <boxGeometry args={[0.3, 0.24, 0.28]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
        {/* Torso / department uniform */}
        <mesh position={[0, 0.56, 0]} castShadow>
          <boxGeometry args={[0.36, 0.42, 0.24]} />
          <meshStandardMaterial
            color={jacketColor}
            emissive={hovered || isSelected ? jacketColor : "#000000"}
            emissiveIntensity={hovered || isSelected ? 0.35 : 0}
            roughness={0.72}
          />
        </mesh>
        {/* Left & right arms reaching toward desk */}
        <mesh position={[-0.22, 0.52, -0.14]} rotation={[0.6, 0, 0]} castShadow>
          <boxGeometry args={[0.1, 0.28, 0.1]} />
          <meshStandardMaterial color={jacketColor} roughness={0.75} />
        </mesh>
        <mesh position={[0.22, 0.52, -0.14]} rotation={[0.6, 0, 0]} castShadow>
          <boxGeometry args={[0.1, 0.28, 0.1]} />
          <meshStandardMaterial color={jacketColor} roughness={0.75} />
        </mesh>
        {/* Head */}
        <mesh ref={headRef} position={[0, 0.94, 0]} castShadow>
          <boxGeometry args={[0.28, 0.28, 0.28]} />
          <meshStandardMaterial color={skinColor} roughness={0.78} />
        </mesh>
        {/* Stylized hair / headset cap */}
        <mesh position={[0, 1.07, 0.01]} castShadow>
          <boxGeometry args={[0.3, 0.09, 0.3]} />
          <meshStandardMaterial
            color={agent.name.includes("Bot") || agent.name.includes("AI") ? "#0f172a" : "#3b2f2f"}
            roughness={0.65}
          />
        </mesh>
      </group>

      {showFloatingTags && (
        <FloatingTag
          label={agent.name}
          sublabel={agent.current_task}
          status={agent.status}
          position={[0, 1.62, 0]}
          onClick={handleSelect}
          highlighted={isSelected || hovered}
        />
      )}
    </group>
  );
};
