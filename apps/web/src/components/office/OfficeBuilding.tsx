import React from "react";
import { useOfficeStore } from "../../stores/officeStore";
import { OfficeAgent } from "./OfficeAgent";
import {
  AudioStudioGear,
  OfficeShelf,
  PottedPlant,
  RenderServerRack,
  StoryboardWall,
  WorkstationDesk,
} from "./OfficeFurniture";
import { OfficeRoom } from "./OfficeRoom";
import { QAComputer } from "./QAComputer";

export const OfficeBuilding: React.FC = () => {
  const agents = useOfficeStore((s) => s.agents);
  const jobs = useOfficeStore((s) => s.jobs);

  const latestQAJob = jobs.find((j) => j.status === "qa_pending" || j.status === "approved");
  const reviewWallColor =
    latestQAJob?.status === "approved"
      ? "#22c55e"
      : latestQAJob?.status === "qa_pending"
        ? "#f59e0b"
        : "#38bdf8";

  return (
    <group>
      {/* Stone foundation slab under entire building */}
      <mesh position={[0.5, 0.11, -0.1]} receiveShadow castShadow>
        <boxGeometry args={[12.4, 0.22, 8.8]} />
        <meshStandardMaterial color="#334155" roughness={0.88} />
      </mesh>

      {/* ================= EXTERIOR BACK WALLS (Full cutaway height = 2.4) ================= */}
      {/* North Back Wall (z = -4.4) */}
      <mesh position={[0.5, 1.4, -4.4]} castShadow receiveShadow>
        <boxGeometry args={[12.4, 2.38, 0.2]} />
        <meshStandardMaterial color="#2a364d" roughness={0.85} />
      </mesh>
      {/* Glowing recessed night windows along North Wall */}
      {[-3.4, -0.8, 1.4, 4.8].map((wx, i) => (
        <group key={i} position={[wx, 1.62, -4.29]}>
          <mesh>
            <boxGeometry args={[1.45, 0.85, 0.06]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.035]}>
            <planeGeometry args={[1.3, 0.72]} />
            <meshStandardMaterial
              color="#7dd3fc"
              emissive="#38bdf8"
              emissiveIntensity={0.45}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* West Back Wall (x = -5.6) */}
      <mesh position={[-5.6, 1.4, -0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.2, 2.38, 8.8]} />
        <meshStandardMaterial color="#243045" roughness={0.85} />
      </mesh>
      {/* Glowing windows on West Wall */}
      {[-2.2, 2.1].map((wz, i) => (
        <group key={i} position={[-5.49, 1.62, wz]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[1.6, 0.85, 0.06]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0, 0.035]}>
            <planeGeometry args={[1.45, 0.72]} />
            <meshStandardMaterial
              color="#93c5fd"
              emissive="#38bdf8"
              emissiveIntensity={0.38}
            />
          </mesh>
        </group>
      ))}

      {/* Cutaway roof cornice lip along back edges */}
      <mesh position={[0.5, 2.63, -4.4]} castShadow>
        <boxGeometry args={[12.6, 0.12, 0.34]} />
        <meshStandardMaterial color="#182235" roughness={0.75} />
      </mesh>
      <mesh position={[-5.6, 2.63, -0.1]} castShadow>
        <boxGeometry args={[0.34, 0.12, 8.95]} />
        <meshStandardMaterial color="#182235" roughness={0.75} />
      </mesh>

      {/* ================= CUTAWAY FRONT LOW WALLS (unobstructed interior view) ================= */}
      {/* South Front Wall left of entrance */}
      <mesh position={[-3.15, 0.56, 4.2]} castShadow receiveShadow>
        <boxGeometry args={[4.9, 0.7, 0.18]} />
        <meshStandardMaterial color="#2c3952" roughness={0.82} />
      </mesh>
      {/* South Front Wall right of entrance */}
      <mesh position={[4.05, 0.56, 4.2]} castShadow receiveShadow>
        <boxGeometry args={[5.3, 0.7, 0.18]} />
        <meshStandardMaterial color="#2c3952" roughness={0.82} />
      </mesh>
      {/* Front glass entrance threshold & warm studio sign lintel */}
      <mesh position={[0.35, 0.25, 4.25]} receiveShadow>
        <boxGeometry args={[2.1, 0.06, 0.5]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.75} />
      </mesh>

      {/* East Cutaway Wall */}
      <mesh position={[6.6, 0.56, -0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.18, 0.7, 8.8]} />
        <meshStandardMaterial color="#28354d" roughness={0.82} />
      </mesh>

      {/* ================= INTERIOR PARTITIONS (6 DISTINCT ROOMS) ================= */}
      {/* Vertical divider between Col 1 (Rooms A/D) and Col 2 (Rooms B/E) at x = -1.15 */}
      <mesh position={[-1.15, 0.85, -2.3]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 1.25, 3.8]} />
        <meshStandardMaterial color="#3c4a63" roughness={0.85} />
      </mesh>
      <mesh position={[-1.15, 0.85, 2.2]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 1.25, 3.8]} />
        <meshStandardMaterial color="#3c4a63" roughness={0.85} />
      </mesh>

      {/* Vertical divider between Col 2 (Rooms B/E) and Col 3 (Rooms C/F) at x = 3.2 */}
      <mesh position={[3.2, 0.85, -2.3]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 1.25, 3.8]} />
        <meshStandardMaterial color="#3c4a63" roughness={0.85} />
      </mesh>
      <mesh position={[3.2, 0.85, 2.2]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 1.25, 3.8]} />
        <meshStandardMaterial color="#3c4a63" roughness={0.85} />
      </mesh>

      {/* Horizontal corridor dividers (leaving doorway gaps into every room) */}
      <mesh position={[-3.35, 0.75, -0.15]} castShadow>
        <boxGeometry args={[3.1, 1.05, 0.1]} />
        <meshStandardMaterial color="#3c4a63" roughness={0.85} />
      </mesh>
      <mesh position={[1.05, 0.75, -0.15]} castShadow>
        <boxGeometry args={[3.1, 1.05, 0.1]} />
        <meshStandardMaterial color="#3c4a63" roughness={0.85} />
      </mesh>
      <mesh position={[4.95, 0.75, -0.15]} castShadow>
        <boxGeometry args={[2.3, 1.05, 0.1]} />
        <meshStandardMaterial color="#3c4a63" roughness={0.85} />
      </mesh>

      {/* ================= ROOM A — AI Planning Department ================= */}
      <OfficeRoom
        departmentId="planning"
        position={[-3.35, 0.22, -2.25]}
        size={[4.25, 4.0]}
        floorColor="#5b493c"
        accentColor="#6366f1"
      >
        <StoryboardWall position={[-0.2, 1.45, -1.98]} />
        <WorkstationDesk position={[-0.85, 0, -1.15]} screenColor="#818cf8" />
        <WorkstationDesk position={[1.15, 0, -1.15]} screenColor="#a78bfa" />
        <OfficeShelf position={[-1.92, 0, 0.4]} rotationY={Math.PI / 2} />
        <PottedPlant position={[-1.7, 0, 1.55]} />
      </OfficeRoom>

      {/* ================= ROOM B — Video Production Department ================= */}
      <OfficeRoom
        departmentId="video"
        position={[1.02, 0.22, -2.25]}
        size={[4.2, 4.0]}
        floorColor="#343f54"
        accentColor="#0ea5e9"
      >
        <RenderServerRack position={[-1.65, 0, -1.65]} />
        <WorkstationDesk position={[-0.92, 0, -1.15]} screenColor="#38bdf8" dualMonitor />
        <WorkstationDesk position={[0.98, 0, -1.15]} screenColor="#22d3ee" dualMonitor />
        <PottedPlant position={[1.72, 0, 1.5]} />
      </OfficeRoom>

      {/* ================= ROOM C — Voice and Audio Department ================= */}
      <OfficeRoom
        departmentId="audio"
        position={[4.9, 0.22, -2.25]}
        size={[3.2, 4.0]}
        floorColor="#273e45"
        accentColor="#14b8a6"
      >
        {/* Acoustic soundproof wall panels */}
        {[-0.8, 0, 0.8].map((ax, i) => (
          <mesh key={i} position={[ax, 1.35, -1.98]}>
            <boxGeometry args={[0.62, 1.15, 0.08]} />
            <meshStandardMaterial color="#162930" roughness={0.95} />
          </mesh>
        ))}
        <WorkstationDesk position={[-0.2, 0, -0.95]} screenColor="#2dd4bf" deskWidth={1.65} />
        <AudioStudioGear position={[-0.2, 0, -0.95]} />
        <PottedPlant position={[1.15, 0, 1.3]} />
      </OfficeRoom>

      {/* ================= ROOM D — Subtitle Department ================= */}
      <OfficeRoom
        departmentId="subtitles"
        position={[-3.35, 0.22, 2.05]}
        size={[4.25, 4.1]}
        floorColor="#3d4454"
        accentColor="#a855f7"
      >
        <WorkstationDesk position={[0.15, 0, -0.45]} screenColor="#c084fc" dualMonitor deskWidth={1.85} />
        <OfficeShelf position={[-1.92, 0, -0.6]} rotationY={Math.PI / 2} />
        <PottedPlant position={[-1.65, 0, 1.55]} />
      </OfficeRoom>

      {/* ================= ROOM E — QA Room (CRITICAL INTERACTIVE ROOM) ================= */}
      <OfficeRoom
        departmentId="qa"
        position={[1.02, 0.22, 2.05]}
        size={[4.2, 4.1]}
        floorColor="#424e62"
        accentColor="#f59e0b"
      >
        {/* Large QA Wall Review Screen on partition */}
        <group position={[0.05, 1.32, -2.02]}>
          <mesh castShadow>
            <boxGeometry args={[2.1, 0.92, 0.08]} />
            <meshStandardMaterial color="#0f172a" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <planeGeometry args={[1.92, 0.76]} />
            <meshStandardMaterial
              color={reviewWallColor}
              emissive={reviewWallColor}
              emissiveIntensity={0.85}
              roughness={0.2}
            />
          </mesh>
        </group>

        {/* Bot Status terminal desk (right side of Room E) */}
        <WorkstationDesk position={[1.08, 0, -0.45]} screenColor="#4ade80" deskWidth={1.3} />
        <PottedPlant position={[-1.75, 0, 1.65]} />
      </OfficeRoom>

      {/* Interactive QA Computer in Room E */}
      <QAComputer position={[0.1, 0.22, 1.6]} />

      {/* ================= ROOM F — Distribution Department ================= */}
      <OfficeRoom
        departmentId="distribution"
        position={[4.9, 0.22, 2.05]}
        size={[3.2, 4.1]}
        floorColor="#2e344b"
        accentColor="#ec4899"
      >
        {/* 4 platform-distinct social distribution pods */}
        <WorkstationDesk position={[-0.9, 0, -1.25]} screenColor="#2dd4bf" deskWidth={1.15} />
        <WorkstationDesk position={[0.6, 0, -1.25]} screenColor="#ef4444" deskWidth={1.15} />
        <WorkstationDesk position={[-0.9, 0, 0.45]} screenColor="#f472b6" deskWidth={1.15} />
        <WorkstationDesk position={[0.6, 0, 0.45]} screenColor="#3b82f6" deskWidth={1.15} />
      </OfficeRoom>

      {/* ================= DATA-DRIVEN VIRTUAL EMPLOYEES & AI AGENTS ================= */}
      {agents.map((agent) => (
        <OfficeAgent key={agent.id} agent={agent} />
      ))}
    </group>
  );
};
