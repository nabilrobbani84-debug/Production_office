import React, { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import type * as THREE from "three";
import { usePBRTextures } from "./pbrTextures";

const DESK_GLB = "/assets/models/furniture/executive_desk.glb";
const CHAIR_GLB = "/assets/models/furniture/ergonomic_chair.glb";
const SOFA_GLB = "/assets/models/furniture/lounge_sofa.glb";
const CAMERA_GLB = "/assets/models/equipment/cinema_camera.glb";
const SERVER_GLB = "/assets/models/equipment/server_rack.glb";

function isTestEnv(): boolean {
  return typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
}

const ClonedGLB: React.FC<{
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}> = ({ url, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1] }) => {
  const { scene } = useGLTF(url);
  const clone = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return c;
  }, [scene]);
  return <primitive object={clone} position={position} rotation={rotation} scale={scale} />;
};

interface WorkstationProps {
  position: [number, number, number];
  rotationY?: number;
  screenColor?: string;
  dualMonitor?: boolean;
  deskWidth?: number;
}

export const WorkstationDesk: React.FC<WorkstationProps> = ({
  position,
  rotationY = 0,
  screenColor = "#38bdf8",
  dualMonitor = false,
  deskWidth = 1.48,
}) => {
  const scaleX = deskWidth / 1.56;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Executive GLB Desk + Ergonomic GLB Chair */}
      {!isTestEnv() ? (
        <>
          <ClonedGLB url={DESK_GLB} scale={[scaleX, 1, 1]} />
          <ClonedGLB url={CHAIR_GLB} position={[0, 0, 0.58]} />
        </>
      ) : (
        <mesh position={[0, 0.56, 0]}>
          <boxGeometry args={[deskWidth, 0.06, 0.72]} />
          <meshStandardMaterial color="#6e4e37" />
        </mesh>
      )}

      {/* Sleek bezel-less monitors with aluminum stands & emissive studio UI */}
      {(dualMonitor ? [-0.31, 0.31] : [0]).map((mx, idx) => (
        <group
          key={idx}
          position={[mx, 0.83, -0.19]}
          rotation={[0, dualMonitor ? (idx === 0 ? 0.14 : -0.14) : 0, 0]}
        >
          {/* Brushed aluminum base & arm */}
          <mesh position={[0, -0.23, 0]}>
            <boxGeometry args={[0.16, 0.015, 0.12]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh position={[0, -0.13, -0.02]}>
            <boxGeometry args={[0.04, 0.2, 0.03]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
          </mesh>
          {/* Slim metallic chassis */}
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.33, 0.032]} />
            <meshStandardMaterial color="#0f172a" metalness={0.55} roughness={0.35} />
          </mesh>
          {/* Emissive screen display */}
          <mesh position={[0, 0, 0.018]}>
            <planeGeometry args={[0.52, 0.29]} />
            <meshStandardMaterial
              color={screenColor}
              emissive={screenColor}
              emissiveIntensity={1.4}
              roughness={0.12}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Desk mat + mechanical keyboard + mouse */}
      <mesh position={[-0.04, 0.594, 0.12]}>
        <boxGeometry args={[0.78, 0.008, 0.3]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} />
      </mesh>
      <mesh position={[-0.08, 0.608, 0.13]}>
        <boxGeometry args={[0.42, 0.022, 0.14]} />
        <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={[0.25, 0.606, 0.14]}>
        <boxGeometry args={[0.075, 0.022, 0.11]} />
        <meshStandardMaterial color="#334155" roughness={0.4} />
      </mesh>
    </group>
  );
};

export const PottedPlant: React.FC<{ position: [number, number, number]; scale?: number }> = ({
  position,
  scale = 1,
}) => (
  <group position={position} scale={scale}>
    {/* Fluted matte ceramic architectural planter */}
    <mesh position={[0, 0.19, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.19, 0.14, 0.38, 12]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.52} />
    </mesh>
    <mesh position={[0, 0.37, 0]}>
      <cylinderGeometry args={[0.17, 0.17, 0.03, 12]} />
      <meshStandardMaterial color="#3f2d21" roughness={0.95} />
    </mesh>
    {/* Layered botanical foliage fronds */}
    {[
      [0, 0.54, 0, 0.22, "#246e43"],
      [0.14, 0.62, 0.08, 0.17, "#2d8653"],
      [-0.14, 0.6, -0.06, 0.18, "#1f5e39"],
      [0.05, 0.72, -0.11, 0.16, "#369960"],
    ].map(([lx, ly, lz, r, col], idx) => (
      <mesh key={idx} position={[lx as number, ly as number, lz as number]} castShadow>
        <icosahedronGeometry args={[r as number, 1]} />
        <meshStandardMaterial color={col as string} roughness={0.74} />
      </mesh>
    ))}
  </group>
);

export const OfficeShelf: React.FC<{ position: [number, number, number]; rotationY?: number }> = ({
  position,
  rotationY = 0,
}) => {
  const woodMaps = usePBRTextures("wood", [1, 1]);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Slim dark steel frame + oak shelves */}
      <mesh position={[0, 0.78, -0.14]} castShadow>
        <boxGeometry args={[1.08, 1.56, 0.04]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.38} />
      </mesh>
      {[0.24, 0.62, 1.0, 1.38].map((sy, i) => (
        <group key={i} position={[0, sy, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.06, 0.045, 0.34]} />
            <meshStandardMaterial color="#8c6244" roughness={0.62} {...woodMaps} />
          </mesh>
          {/* Warm LED under-shelf accent */}
          <mesh position={[0, -0.026, -0.08]}>
            <boxGeometry args={[0.92, 0.012, 0.02]} />
            <meshStandardMaterial
              color="#fffbeb"
              emissive="#fbbf24"
              emissiveIntensity={2.0}
              toneMapped={false}
            />
          </mesh>
          {/* Decorative books & studio boxes */}
          <mesh position={[-0.22 + i * 0.11, 0.11, 0.02]} castShadow>
            <boxGeometry args={[0.34, 0.17, 0.2]} />
            <meshStandardMaterial
              color={i === 0 ? "#60a5fa" : i === 1 ? "#f59e0b" : i === 2 ? "#34d399" : "#c084fc"}
              roughness={0.72}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const RenderServerRack: React.FC<{ position: [number, number, number] }> = ({ position }) =>
  !isTestEnv() ? (
    <ClonedGLB url={SERVER_GLB} position={position} />
  ) : (
    <mesh position={[position[0], 0.85, position[2]]}>
      <boxGeometry args={[0.72, 1.7, 0.54]} />
      <meshStandardMaterial color="#0f172a" />
    </mesh>
  );

export const StudioCinemaCamera: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = ({ position, rotationY = 0 }) =>
  !isTestEnv() ? (
    <ClonedGLB url={CAMERA_GLB} position={position} rotation={[0, rotationY, 0]} />
  ) : null;

export const StudioLoungeArea: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const woodMaps = usePBRTextures("wood", [1, 1]);
  return (
    <group position={position}>
      {!isTestEnv() && <ClonedGLB url={SOFA_GLB} rotation={[0, Math.PI / 2, 0]} scale={[0.88, 0.88, 0.88]} />}
      {/* Glass & oak architectural coffee table */}
      <group position={[0.78, 0, 0]}>
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.52, 0.035, 0.88]} />
          <meshPhysicalMaterial
            color="#cbd5e1"
            roughness={0.08}
            metalness={0.1}
            clearcoat={1.0}
            transparent
            opacity={0.72}
          />
        </mesh>
        <mesh position={[0, 0.12, 0]} castShadow>
          <boxGeometry args={[0.42, 0.22, 0.72]} />
          <meshStandardMaterial color="#7c563a" roughness={0.65} {...woodMaps} />
        </mesh>
      </group>
    </group>
  );
};

export const StudioSoftboxLight: React.FC<{ position: [number, number, number]; rotationY?: number }> = ({
  position,
  rotationY = 0,
}) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 0.68, 0]} castShadow>
      <cylinderGeometry args={[0.02, 0.03, 1.36, 8]} />
      <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
    </mesh>
    <mesh position={[0, 0.04, 0]}>
      <cylinderGeometry args={[0.24, 0.28, 0.06, 6]} />
      <meshStandardMaterial color="#0f172a" />
    </mesh>
    <group position={[0, 1.42, 0.08]} rotation={[0.22, 0, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.54, 0.44, 0.18]} />
        <meshStandardMaterial color="#0f172a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.095]}>
        <planeGeometry args={[0.48, 0.38]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#fff7ed"
          emissiveIntensity={2.6}
          toneMapped={false}
        />
      </mesh>
    </group>
  </group>
);

export const AudioStudioGear: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {/* Acoustic-isolated studio monitor speakers */}
    {[-0.68, 0.68].map((sx, idx) => (
      <group key={idx} position={[sx, 0.78, -0.22]} rotation={[0, idx === 0 ? 0.2 : -0.2, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.38, 0.26]} />
          <meshStandardMaterial color="#111827" roughness={0.45} metalness={0.2} />
        </mesh>
        {/* Woofer cone (signature studio amber/gold kevlar) */}
        <mesh position={[0, -0.05, 0.135]}>
          <circleGeometry args={[0.075, 16]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.4} metalness={0.25} />
        </mesh>
        {/* Ribbon tweeter */}
        <mesh position={[0, 0.1, 0.135]}>
          <planeGeometry args={[0.06, 0.05]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
        </mesh>
      </group>
    ))}
    {/* Articulated condenser mic boom arm + pop filter */}
    <mesh position={[0.44, 0.74, 0.12]}>
      <cylinderGeometry args={[0.014, 0.014, 0.34, 8]} />
      <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.22} />
    </mesh>
    <mesh position={[0.37, 0.92, 0.12]} rotation={[0, 0, 0.42]}>
      <capsuleGeometry args={[0.044, 0.09, 6, 12]} />
      <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.28} />
    </mesh>
    <mesh position={[0.31, 0.9, 0.17]} rotation={[0, 0.3, 0]}>
      <cylinderGeometry args={[0.065, 0.065, 0.01, 14]} />
      <meshStandardMaterial color="#0f172a" roughness={0.8} />
    </mesh>
  </group>
);

export const StoryboardWall: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {/* Backlit architectural glass storyboard panel */}
    <mesh castShadow>
      <boxGeometry args={[2.35, 1.12, 0.06]} />
      <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.32} />
    </mesh>
    <mesh position={[0, 0, 0.036]}>
      <planeGeometry args={[2.22, 0.98]} />
      <meshStandardMaterial
        color="#f8fafc"
        emissive="#e2e8f0"
        emissiveIntensity={0.35}
        roughness={0.22}
      />
    </mesh>
    {[
      [-0.72, 0.22, "#fbbf24"],
      [-0.24, 0.22, "#38bdf8"],
      [0.24, 0.22, "#4ade80"],
      [0.72, 0.22, "#f472b6"],
      [-0.48, -0.2, "#a78bfa"],
      [0.08, -0.2, "#fbbf24"],
      [0.62, -0.2, "#38bdf8"],
    ].map(([nx, ny, col], i) => (
      <mesh key={i} position={[nx as number, ny as number, 0.045]}>
        <boxGeometry args={[0.32, 0.24, 0.015]} />
        <meshStandardMaterial color={col as string} roughness={0.6} />
      </mesh>
    ))}
  </group>
);
