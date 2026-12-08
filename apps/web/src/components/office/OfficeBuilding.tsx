import React from "react";
import { useOfficeStore } from "../../stores/officeStore";
import { OfficeAgent } from "./OfficeAgent";
import {
  AudioStudioGear,
  OfficeShelf,
  PottedPlant,
  RenderServerRack,
  StoryboardWall,
  StudioCinemaCamera,
  StudioLoungeArea,
  StudioSoftboxLight,
  WorkstationDesk,
} from "./OfficeFurniture";
import { OfficeRoom } from "./OfficeRoom";
import { usePBRTextures } from "./pbrTextures";
import { QAComputer } from "./QAComputer";

export const OfficeBuilding: React.FC = () => {
  const agents = useOfficeStore((s) => s.agents);
  const jobs = useOfficeStore((s) => s.jobs);

  const concreteMaps = usePBRTextures("concrete", [4, 1]);
  const concreteFloorMaps = usePBRTextures("concrete-floor", [4, 3]);
  const plasterMaps = usePBRTextures("plaster", [4, 1]);
  const woodMaps = usePBRTextures("wood", [3, 1]);

  const latestQAJob = jobs.find((j) => j.status === "qa_pending" || j.status === "approved");
  const reviewWallColor =
    latestQAJob?.status === "approved"
      ? "#22c55e"
      : latestQAJob?.status === "qa_pending"
        ? "#f59e0b"
        : "#38bdf8";

  return (
    <group>
      {/* Stepped Architectural Brushed-Concrete Foundation Plinth */}
      <mesh position={[0.5, 0.11, -0.1]} receiveShadow castShadow>
        <boxGeometry args={[12.6, 0.22, 9.0]} />
        <meshStandardMaterial color="#64748b" roughness={0.78} metalness={0.08} {...concreteFloorMaps} />
      </mesh>
      {/* Brushed dark anodized aluminum base flashing trim */}
      <mesh position={[0.5, 0.03, -0.1]}>
        <boxGeometry args={[12.74, 0.06, 9.14]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.32} />
      </mesh>

      {/* Architectural Entrance Steps with warm under-step LED strip */}
      <mesh position={[0.35, 0.12, 4.55]} receiveShadow castShadow>
        <boxGeometry args={[2.5, 0.14, 0.45]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.72} {...concreteFloorMaps} />
      </mesh>
      <mesh position={[0.35, 0.04, 4.78]}>
        <boxGeometry args={[2.35, 0.025, 0.03]} />
        <meshStandardMaterial
          color="#fffbeb"
          emissive="#fbbf24"
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </mesh>

      {/* ================= EXTERIOR BACK WALLS (Layered Concrete + Bright Plaster Interior) ================= */}
      {/* North Exterior Architectural Concrete Wall */}
      <mesh position={[0.5, 1.44, -4.46]} castShadow receiveShadow>
        <boxGeometry args={[12.5, 2.46, 0.16]} />
        <meshStandardMaterial color="#475569" roughness={0.82} {...concreteMaps} />
      </mesh>
      {/* North Interior Warm Sand Plaster Wall (brightens cutaway interior!) */}
      <mesh position={[0.5, 1.42, -4.34]} receiveShadow>
        <boxGeometry args={[12.22, 2.4, 0.08]} />
        <meshStandardMaterial color="#d6d0c4" roughness={0.84} {...plasterMaps} />
      </mesh>
      {/* North Oak Baseboard */}
      <mesh position={[0.5, 0.29, -4.29]}>
        <boxGeometry args={[12.2, 0.12, 0.04]} />
        <meshStandardMaterial color="#7c563a" roughness={0.62} {...woodMaps} />
      </mesh>

      {/* Architectural Aluminum-Framed Recessed Glass Windows (North Wall) */}
      {[-3.4, -0.8, 1.4, 4.8].map((wx, i) => (
        <group key={i} position={[wx, 1.66, -4.31]}>
          {/* Dark anodized aluminum mullion frame */}
          <mesh>
            <boxGeometry args={[1.54, 0.94, 0.14]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.28} />
          </mesh>
          {/* Center vertical aluminum mullion */}
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[0.045, 0.88, 0.04]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Physical reflective glass pane with crisp sky bounce */}
          <mesh position={[0, 0, 0.045]}>
            <planeGeometry args={[1.42, 0.82]} />
            <meshPhysicalMaterial
              color="#7dd3fc"
              emissive="#38bdf8"
              emissiveIntensity={0.45}
              roughness={0.08}
              metalness={0.18}
              clearcoat={1.0}
              clearcoatRoughness={0.08}
            />
          </mesh>
        </group>
      ))}

      {/* West Exterior Concrete Wall + Warm Interior Plaster */}
      <mesh position={[-5.66, 1.44, -0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 2.46, 8.9]} />
        <meshStandardMaterial color="#3f4d63" roughness={0.82} {...concreteMaps} />
      </mesh>
      <mesh position={[-5.54, 1.42, -0.1]} receiveShadow>
        <boxGeometry args={[0.08, 2.4, 8.6]} />
        <meshStandardMaterial color="#cfc8bc" roughness={0.85} {...plasterMaps} />
      </mesh>
      {/* West Wall Architectural Windows */}
      {[-2.2, 2.1].map((wz, i) => (
        <group key={i} position={[-5.51, 1.66, wz]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[1.7, 0.94, 0.14]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[0.045, 0.88, 0.04]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0.045]}>
            <planeGeometry args={[1.56, 0.82]} />
            <meshPhysicalMaterial
              color="#93c5fd"
              emissive="#38bdf8"
              emissiveIntensity={0.38}
              roughness={0.08}
              metalness={0.18}
              clearcoat={1.0}
            />
          </mesh>
        </group>
      ))}

      {/* Structural Steel Corner H-Columns & Architectural Cutaway Parapet Cornice */}
      {[
        [-5.66, -4.46],
        [6.66, -4.46],
        [-5.66, 4.26],
        [6.66, 4.26],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, i < 2 ? 1.44 : 0.62, cz]} castShadow>
          <boxGeometry args={[0.24, i < 2 ? 2.52 : 0.84, 0.24]} />
          <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.3} />
        </mesh>
      ))}

      {/* Cutaway Roof Fascia + Warm Architectural Cove LED Downlight Strips */}
      <mesh position={[0.5, 2.71, -4.42]} castShadow>
        <boxGeometry args={[12.8, 0.14, 0.44]} />
        <meshStandardMaterial color="#182235" metalness={0.68} roughness={0.34} />
      </mesh>
      <mesh position={[0.5, 2.63, -4.22]}>
        <boxGeometry args={[11.8, 0.03, 0.05]} />
        <meshStandardMaterial
          color="#fffbeb"
          emissive="#fde68a"
          emissiveIntensity={2.5}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[-5.62, 2.71, -0.1]} castShadow>
        <boxGeometry args={[0.44, 0.14, 9.1]} />
        <meshStandardMaterial color="#182235" metalness={0.68} roughness={0.34} />
      </mesh>
      <mesh position={[-5.42, 2.63, -0.1]}>
        <boxGeometry args={[0.05, 0.03, 8.2]} />
        <meshStandardMaterial
          color="#fffbeb"
          emissive="#fde68a"
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </mesh>

      {/* ================= CUTAWAY FRONT LOW WALLS + GLAZED ENTRANCE DOORS ================= */}
      <mesh position={[-3.25, 0.56, 4.24]} castShadow receiveShadow>
        <boxGeometry args={[4.8, 0.68, 0.18]} />
        <meshStandardMaterial color="#475569" roughness={0.8} {...concreteMaps} />
      </mesh>
      <mesh position={[-3.25, 0.91, 4.24]}>
        <boxGeometry args={[4.86, 0.04, 0.22]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
      </mesh>

      <mesh position={[4.15, 0.56, 4.24]} castShadow receiveShadow>
        <boxGeometry args={[5.1, 0.68, 0.18]} />
        <meshStandardMaterial color="#475569" roughness={0.8} {...concreteMaps} />
      </mesh>
      <mesh position={[4.15, 0.91, 4.24]}>
        <boxGeometry args={[5.16, 0.04, 0.22]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
      </mesh>

      {/* Double Architectural Glass Entrance Doors (low cutaway height with brushed chrome pulls) */}
      {[-0.45, 1.15].map((dx, i) => (
        <group key={i} position={[dx, 0.64, 4.24]}>
          <mesh>
            <boxGeometry args={[0.92, 0.82, 0.05]} />
            <meshPhysicalMaterial
              color="#bae6fd"
              roughness={0.08}
              metalness={0.12}
              clearcoat={1.0}
              transparent
              opacity={0.45}
            />
          </mesh>
          <mesh position={[i === 0 ? 0.36 : -0.36, 0.02, 0.05]}>
            <cylinderGeometry args={[0.015, 0.015, 0.36, 8]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
          </mesh>
        </group>
      ))}

      {/* East Cutaway Concrete Wall + Aluminum Coping */}
      <mesh position={[6.64, 0.56, -0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.18, 0.68, 8.8]} />
        <meshStandardMaterial color="#475569" roughness={0.8} {...concreteMaps} />
      </mesh>
      <mesh position={[6.64, 0.91, -0.1]}>
        <boxGeometry args={[0.22, 0.04, 8.86]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
      </mesh>

      {/* ================= GLAZED ARCHITECTURAL INTERIOR PARTITIONS (6 ROOMS) ================= */}
      {[
        [-1.15, -2.3, 0.1, 3.8],
        [-1.15, 2.2, 0.1, 3.8],
        [3.2, -2.3, 0.1, 3.8],
        [3.2, 2.2, 0.1, 3.8],
        [-3.35, -0.15, 3.1, 0.09],
        [1.05, -0.15, 3.1, 0.09],
        [4.95, -0.15, 2.3, 0.09],
      ].map(([px, pz, sx, sz], i) => (
        <group key={i} position={[px, 0.22, pz]}>
          {/* Solid lower wall dado */}
          <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
            <boxGeometry args={[sx, 0.64, sz]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.78} />
          </mesh>
          {/* Upper architectural glass partition with aluminum top rail */}
          <mesh position={[0, 0.94, 0]}>
            <boxGeometry args={[sx * 0.45, 0.6, sz * 0.98]} />
            <meshPhysicalMaterial
              color="#93c5fd"
              roughness={0.08}
              metalness={0.1}
              clearcoat={1.0}
              transparent
              opacity={0.32}
            />
          </mesh>
          <mesh position={[0, 1.26, 0]}>
            <boxGeometry args={[sx * 1.15, 0.045, sz]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* ================= ROOM A — AI Planning Department (Warm Parquet + Lounge) ================= */}
      <OfficeRoom
        departmentId="planning"
        position={[-3.35, 0.22, -2.25]}
        size={[4.25, 4.0]}
        floorColor="#b8936d"
        accentColor="#6366f1"
        textureFolder="parquet"
        textureRepeat={[3, 3]}
      >
        <StoryboardWall position={[-0.1, 1.48, -1.96]} />
        <WorkstationDesk position={[-0.85, 0, -1.15]} screenColor="#818cf8" />
        <WorkstationDesk position={[1.15, 0, -1.15]} screenColor="#a78bfa" />
        <StudioLoungeArea position={[-1.42, 0, 0.85]} />
        <OfficeShelf position={[-1.92, 0, -0.6]} rotationY={Math.PI / 2} />
        <PottedPlant position={[1.68, 0, 1.55]} />
      </OfficeRoom>

      {/* ================= ROOM B — Video Production Department (Brushed Concrete Studio) ================= */}
      <OfficeRoom
        departmentId="video"
        position={[1.02, 0.22, -2.25]}
        size={[4.2, 4.0]}
        floorColor="#64748b"
        accentColor="#0ea5e9"
        textureFolder="concrete-floor"
        textureRepeat={[2, 2]}
      >
        <RenderServerRack position={[-1.65, 0, -1.58]} />
        <WorkstationDesk position={[-0.88, 0, -1.12]} screenColor="#38bdf8" dualMonitor />
        <WorkstationDesk position={[0.98, 0, -1.12]} screenColor="#22d3ee" dualMonitor />
        <StudioCinemaCamera position={[-1.35, 0, 1.05]} rotationY={0.7} />
        <StudioSoftboxLight position={[1.65, 0, 1.2]} rotationY={-2.3} />
      </OfficeRoom>

      {/* ================= ROOM C — Voice & Audio Department (Acoustic Carpet + Slatted Timber) ================= */}
      <OfficeRoom
        departmentId="audio"
        position={[4.9, 0.22, -2.25]}
        size={[3.2, 4.0]}
        floorColor="#36535e"
        accentColor="#14b8a6"
        textureFolder="fabric"
        textureRepeat={[4, 4]}
        hasColorTexture={false}
      >
        {/* Architectural Vertical Oak Acoustic Slat Diffuser Wall */}
        {Array.from({ length: 11 }).map((_, idx) => (
          <mesh key={idx} position={[-1.25 + idx * 0.25, 1.38, -1.97]} castShadow>
            <boxGeometry args={[0.1, 1.32, 0.07]} />
            <meshStandardMaterial color="#8c6244" roughness={0.62} {...woodMaps} />
          </mesh>
        ))}
        <WorkstationDesk position={[-0.2, 0, -0.95]} screenColor="#2dd4bf" deskWidth={1.65} />
        <AudioStudioGear position={[-0.2, 0, -0.95]} />
        <PottedPlant position={[1.18, 0, 1.35]} scale={0.9} />
      </OfficeRoom>

      {/* ================= ROOM D — Subtitle Department (Warm Laminate Wood) ================= */}
      <OfficeRoom
        departmentId="subtitles"
        position={[-3.35, 0.22, 2.05]}
        size={[4.25, 4.1]}
        floorColor="#a88c72"
        accentColor="#a855f7"
        textureFolder="laminate"
        textureRepeat={[3, 3]}
      >
        <WorkstationDesk position={[0.18, 0, -0.45]} screenColor="#c084fc" dualMonitor deskWidth={1.85} />
        <OfficeShelf position={[-1.9, 0, -0.65]} rotationY={Math.PI / 2} />
        <PottedPlant position={[-1.65, 0, 1.55]} />
      </OfficeRoom>

      {/* ================= ROOM E — QA Room (Gallery Stone Tile + Cinema QA Screen) ================= */}
      <OfficeRoom
        departmentId="qa"
        position={[1.02, 0.22, 2.05]}
        size={[4.2, 4.1]}
        floorColor="#8d99ae"
        accentColor="#f59e0b"
        textureFolder="stone-tiles"
        textureRepeat={[3, 3]}
      >
        {/* Large Cinema QA Review Wall Display in brushed aluminum bezel */}
        <group position={[0.05, 1.34, -2.02]}>
          <mesh castShadow>
            <boxGeometry args={[2.24, 0.98, 0.08]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 0.048]}>
            <planeGeometry args={[2.08, 0.84]} />
            <meshStandardMaterial
              color={reviewWallColor}
              emissive={reviewWallColor}
              emissiveIntensity={1.45}
              roughness={0.14}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Bot Status terminal desk (right side of Room E) */}
        <WorkstationDesk position={[1.08, 0, -0.45]} screenColor="#4ade80" deskWidth={1.3} />
        <PottedPlant position={[-1.75, 0, 1.6]} />
      </OfficeRoom>

      {/* Interactive Executive QA Computer in Room E */}
      <QAComputer position={[0.1, 0.22, 1.6]} />

      {/* ================= ROOM F — Distribution Department (Brushed Slate Broadcast Hub) ================= */}
      <OfficeRoom
        departmentId="distribution"
        position={[4.9, 0.22, 2.05]}
        size={[3.2, 4.1]}
        floorColor="#475569"
        accentColor="#ec4899"
        textureFolder="concrete-floor"
        textureRepeat={[2, 2]}
      >
        {/* 4 platform-distinct social broadcast pods with frosted divider screens */}
        <WorkstationDesk position={[-0.9, 0, -1.25]} screenColor="#2dd4bf" deskWidth={1.12} />
        <WorkstationDesk position={[0.6, 0, -1.25]} screenColor="#ef4444" deskWidth={1.12} />
        <WorkstationDesk position={[-0.9, 0, 0.45]} screenColor="#f472b6" deskWidth={1.12} />
        <WorkstationDesk position={[0.6, 0, 0.45]} screenColor="#3b82f6" deskWidth={1.12} />

        {/* Subtle glowing broadcast center divider */}
        <mesh position={[-0.15, 0.65, -0.4]}>
          <boxGeometry args={[0.04, 0.65, 2.6]} />
          <meshPhysicalMaterial
            color="#c084fc"
            roughness={0.1}
            clearcoat={1.0}
            transparent
            opacity={0.35}
          />
        </mesh>
      </OfficeRoom>

      {/* ================= EAST INTELLIGENCE & GROWTH WING FOUNDATION & SKY-BRIDGE ================= */}
      <mesh position={[11.4, 0.11, -0.1]} receiveShadow castShadow>
        <boxGeometry args={[8.3, 0.22, 8.7]} />
        <meshStandardMaterial color="#334155" roughness={0.85} metalness={0.12} {...concreteMaps} />
      </mesh>
      {/* Glazed connector corridor between Main Production Wing (Rooms A–F) and East Wing (Rooms G–J) */}
      <mesh position={[7.0, 0.14, -0.1]} receiveShadow>
        <boxGeometry args={[1.05, 0.18, 2.2]} />
        <meshStandardMaterial color="#475569" roughness={0.75} metalness={0.2} />
      </mesh>

      {/* ================= ROOM G — Trend & Audience Intelligence Lab ================= */}
      <OfficeRoom
        departmentId="trend_lab"
        position={[9.4, 0.22, -2.25]}
        size={[3.8, 4.0]}
        floorColor="#3b5368"
        accentColor="#06b6d4"
        textureFolder="concrete-floor"
        textureRepeat={[3, 3]}
      >
        {/* Trend Radar Telemetry Wall Screen */}
        <group position={[0, 1.38, -1.94]}>
          <mesh castShadow>
            <boxGeometry args={[2.1, 0.88, 0.08]} />
            <meshStandardMaterial color="#0f172a" metalness={0.72} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 0.048]}>
            <planeGeometry args={[1.95, 0.74]} />
            <meshStandardMaterial
              color="#06b6d4"
              emissive="#06b6d4"
              emissiveIntensity={1.25}
              roughness={0.18}
              toneMapped={false}
            />
          </mesh>
        </group>
        <WorkstationDesk position={[-0.85, 0, -0.75]} screenColor="#22d3ee" dualMonitor deskWidth={1.35} />
        <WorkstationDesk position={[0.85, 0, -0.75]} screenColor="#0891b2" deskWidth={1.35} />
        <PottedPlant position={[-1.55, 0, 1.45]} scale={0.9} />
      </OfficeRoom>

      {/* ================= ROOM H — Creative Strategy & Hook Room ================= */}
      <OfficeRoom
        departmentId="creative_strategy"
        position={[13.4, 0.22, -2.25]}
        size={[3.8, 4.0]}
        floorColor="#a38262"
        accentColor="#f97316"
        textureFolder="wood"
        textureRepeat={[3, 3]}
      >
        {/* Storyboard & Hook Blueprint Wall */}
        <group position={[0, 1.38, -1.94]}>
          <mesh castShadow>
            <boxGeometry args={[2.1, 0.88, 0.08]} />
            <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0, 0.048]}>
            <planeGeometry args={[1.95, 0.74]} />
            <meshStandardMaterial
              color="#fb923c"
              emissive="#f97316"
              emissiveIntensity={1.15}
              roughness={0.2}
              toneMapped={false}
            />
          </mesh>
        </group>
        <WorkstationDesk position={[-0.85, 0, -0.75]} screenColor="#f97316" deskWidth={1.35} />
        <WorkstationDesk position={[0.85, 0, -0.75]} screenColor="#fb923c" deskWidth={1.35} />
        {/* Strategy Brainstorming Coffee Table */}
        <mesh position={[0, 0.45, 0.95]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.08, 0.85]} />
          <meshStandardMaterial color="#b48a60" roughness={0.55} {...woodMaps} />
        </mesh>
        <PottedPlant position={[1.55, 0, 1.45]} scale={0.9} />
      </OfficeRoom>

      {/* ================= ROOM I — Research & Packaging Studio ================= */}
      <OfficeRoom
        departmentId="research_packaging"
        position={[9.4, 0.22, 2.05]}
        size={[3.8, 4.1]}
        floorColor="#8e9aad"
        accentColor="#10b981"
        textureFolder="stone-tiles"
        textureRepeat={[3, 3]}
      >
        {/* Thumbnail Concept Lightbox Wall */}
        <group position={[0, 1.38, -1.98]}>
          <mesh castShadow>
            <boxGeometry args={[2.0, 0.86, 0.08]} />
            <meshStandardMaterial color="#111827" metalness={0.7} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 0.048]}>
            <planeGeometry args={[1.86, 0.72]} />
            <meshStandardMaterial
              color="#d946ef"
              emissive="#10b981"
              emissiveIntensity={1.05}
              roughness={0.18}
              toneMapped={false}
            />
          </mesh>
        </group>
        <WorkstationDesk position={[-0.85, 0, -0.35]} screenColor="#10b981" deskWidth={1.35} />
        <WorkstationDesk position={[0.85, 0, -0.35]} screenColor="#e879f9" dualMonitor deskWidth={1.35} />
        <OfficeShelf position={[-1.65, 0, 0.8]} rotationY={Math.PI / 2} />
      </OfficeRoom>

      {/* ================= ROOM J — Retention & Growth Analytics Center ================= */}
      <OfficeRoom
        departmentId="growth_center"
        position={[13.4, 0.22, 2.05]}
        size={[3.8, 4.1]}
        floorColor="#3d4c63"
        accentColor="#2563eb"
        textureFolder="concrete-floor"
        textureRepeat={[3, 3]}
      >
        {/* Executive Growth Analytics Display Wall */}
        <group position={[0, 1.38, -1.98]}>
          <mesh castShadow>
            <boxGeometry args={[2.25, 0.92, 0.08]} />
            <meshStandardMaterial color="#0f172a" metalness={0.78} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0.048]}>
            <planeGeometry args={[2.1, 0.78]} />
            <meshStandardMaterial
              color="#3b82f6"
              emissive="#2563eb"
              emissiveIntensity={1.3}
              roughness={0.16}
              toneMapped={false}
            />
          </mesh>
        </group>
        <WorkstationDesk position={[-1.05, 0, -0.95]} screenColor="#eab308" deskWidth={1.2} />
        <WorkstationDesk position={[0.85, 0, -0.95]} screenColor="#3b82f6" dualMonitor deskWidth={1.25} />
        <WorkstationDesk position={[-0.1, 0, 0.55]} screenColor="#22c55e" deskWidth={1.3} />
        <PottedPlant position={[1.5, 0, 1.5]} scale={0.88} />
      </OfficeRoom>

      {/* ================= RIGGED GLB AI AGENTS (WebSocket Live Sync) ================= */}
      {agents.map((agent) => (
        <OfficeAgent key={agent.id} agent={agent} />
      ))}
    </group>
  );
};
