import React from "react";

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
  deskWidth = 1.45,
}) => {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Desk tabletop */}
      <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
        <boxGeometry args={[deskWidth, 0.07, 0.72]} />
        <meshStandardMaterial color="#7c5c43" roughness={0.78} />
      </mesh>
      {/* Desk legs */}
      {[
        [-deskWidth / 2 + 0.08, 0.27, -0.28],
        [deskWidth / 2 - 0.08, 0.27, -0.28],
        [-deskWidth / 2 + 0.08, 0.27, 0.28],
        [deskWidth / 2 - 0.08, 0.27, 0.28],
      ].map(([lx, ly, lz], idx) => (
        <mesh key={idx} position={[lx, ly, lz]} castShadow>
          <boxGeometry args={[0.06, 0.54, 0.06]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
      ))}

      {/* Monitor(s) */}
      {(dualMonitor ? [-0.3, 0.3] : [0]).map((mx, idx) => (
        <group key={idx} position={[mx, 0.78, -0.18]}>
          <mesh position={[0, -0.15, 0]}>
            <boxGeometry args={[0.08, 0.14, 0.08]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[0.52, 0.32, 0.05]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[0.46, 0.26]} />
            <meshStandardMaterial
              color={screenColor}
              emissive={screenColor}
              emissiveIntensity={0.85}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* Keyboard & mouse */}
      <mesh position={[-0.06, 0.59, 0.14]}>
        <boxGeometry args={[0.42, 0.025, 0.15]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </mesh>
      <mesh position={[0.28, 0.59, 0.15]}>
        <boxGeometry args={[0.08, 0.025, 0.11]} />
        <meshStandardMaterial color="#334155" roughness={0.5} />
      </mesh>

      {/* Office swivel chair */}
      <group position={[0, 0, 0.56]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <boxGeometry args={[0.42, 0.07, 0.42]} />
          <meshStandardMaterial color="#334155" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.52, 0.18]} castShadow>
          <boxGeometry args={[0.4, 0.44, 0.07]} />
          <meshStandardMaterial color="#334155" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.28, 6]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.2, 0.22, 0.04, 6]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      </group>
    </group>
  );
};

export const PottedPlant: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    <mesh position={[0, 0.16, 0]} castShadow>
      <cylinderGeometry args={[0.16, 0.12, 0.32, 6]} />
      <meshStandardMaterial color="#9a5b3c" roughness={0.85} />
    </mesh>
    <mesh position={[0, 0.46, 0]} castShadow>
      <dodecahedronGeometry args={[0.24, 0]} />
      <meshStandardMaterial color="#2d7a4d" roughness={0.82} />
    </mesh>
  </group>
);

export const OfficeShelf: React.FC<{ position: [number, number, number]; rotationY?: number }> = ({
  position,
  rotationY = 0,
}) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 0.72, 0]} castShadow>
      <boxGeometry args={[1.0, 1.44, 0.34]} />
      <meshStandardMaterial color="#4a3b31" roughness={0.85} />
    </mesh>
    {[0.4, 0.8, 1.18].map((sy, i) => (
      <mesh key={i} position={[-0.15 + i * 0.12, sy, 0.06]}>
        <boxGeometry args={[0.55, 0.18, 0.22]} />
        <meshStandardMaterial
          color={i === 0 ? "#60a5fa" : i === 1 ? "#f59e0b" : "#34d399"}
          roughness={0.75}
        />
      </mesh>
    ))}
  </group>
);

export const RenderServerRack: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    <mesh position={[0, 0.85, 0]} castShadow>
      <boxGeometry args={[0.72, 1.7, 0.54]} />
      <meshStandardMaterial color="#0f172a" roughness={0.55} metalness={0.35} />
    </mesh>
    {[0.45, 0.72, 0.99, 1.26, 1.48].map((ly, i) => (
      <mesh key={i} position={[0, ly, 0.28]}>
        <boxGeometry args={[0.52, 0.05, 0.02]} />
        <meshStandardMaterial
          color={i % 2 === 0 ? "#22c55e" : "#38bdf8"}
          emissive={i % 2 === 0 ? "#22c55e" : "#38bdf8"}
          emissiveIntensity={1.4}
        />
      </mesh>
    ))}
  </group>
);

export const AudioStudioGear: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {/* Studio speakers */}
    {[-0.65, 0.65].map((sx, idx) => (
      <group key={idx} position={[sx, 0.75, -0.22]}>
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.36, 0.24]} />
          <meshStandardMaterial color="#111827" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.04, 0.125]}>
          <circleGeometry args={[0.075, 12]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.5} />
        </mesh>
      </group>
    ))}
    {/* Condenser mic on stand */}
    <mesh position={[0.42, 0.72, 0.12]}>
      <cylinderGeometry args={[0.015, 0.015, 0.32, 6]} />
      <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
    </mesh>
    <mesh position={[0.36, 0.88, 0.12]} rotation={[0, 0, 0.4]}>
      <capsuleGeometry args={[0.045, 0.09, 4, 8]} />
      <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
    </mesh>
  </group>
);

export const StoryboardWall: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    <mesh castShadow>
      <boxGeometry args={[2.1, 1.05, 0.08]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
    </mesh>
    {[
      [-0.65, 0.2, "#fbbf24"],
      [-0.2, 0.22, "#38bdf8"],
      [0.25, 0.18, "#4ade80"],
      [0.68, 0.2, "#f472b6"],
      [-0.45, -0.18, "#a78bfa"],
      [0.12, -0.2, "#fbbf24"],
      [0.58, -0.16, "#38bdf8"],
    ].map(([nx, ny, col], i) => (
      <mesh key={i} position={[nx as number, ny as number, 0.05]}>
        <boxGeometry args={[0.28, 0.22, 0.02]} />
        <meshStandardMaterial color={col as string} roughness={0.75} />
      </mesh>
    ))}
  </group>
);
