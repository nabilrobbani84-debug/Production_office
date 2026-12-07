import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useOfficeStore } from "../../stores/officeStore";

const TREE_POSITIONS: [number, number, number, number][] = [
  // Back north edge (x, z, scale, variant)
  [-9.2, -7.2, 1.15, 0],
  [-7.4, -7.6, 0.95, 1],
  [-5.2, -7.3, 1.1, 0],
  [-2.6, -7.4, 0.9, 1],
  [0.8, -7.5, 1.15, 0],
  [3.6, -7.4, 0.95, 1],
  [6.6, -7.2, 1.1, 0],
  [8.9, -6.5, 1.0, 1],
  // West side edge
  [-9.5, -4.6, 1.05, 0],
  [-9.3, -1.6, 1.2, 1],
  [-9.4, 1.4, 0.95, 0],
  [-9.1, 4.1, 1.05, 1],
  // East subtle accent trees (low enough not to obscure cutaway)
  [9.2, -3.8, 0.92, 0],
  [9.4, -0.6, 0.85, 1],
  [9.1, 5.2, 0.88, 0],
];

const BUSH_POSITIONS: [number, number, number][] = [
  [-8.1, 0.2, -5.8],
  [-6.3, 0.2, -5.9],
  [-1.0, 0.18, -6.1],
  [5.2, 0.2, -6.0],
  [8.1, 0.18, -5.3],
  [-8.2, 0.2, 2.8],
  [-1.4, 0.18, 6.8],
  [4.4, 0.2, 6.4],
  [7.8, 0.18, 6.1],
  [8.6, 0.18, 1.8],
];

const ROCK_POSITIONS: [number, number, number, number][] = [
  [-8.4, 0.14, 7.2, 0.42],
  [-7.7, 0.1, 7.5, 0.28],
  [8.8, 0.14, -5.8, 0.36],
  [8.2, 0.12, 6.9, 0.34],
  [-9.4, 0.12, -6.1, 0.38],
  [2.5, 0.1, -6.6, 0.3],
];

const FLOWER_POSITIONS: [number, number, number, string][] = [
  [-3.8, 0.08, 4.9, "#f472b6"],
  [-3.4, 0.08, 5.1, "#fde047"],
  [-2.9, 0.08, 4.85, "#fb923c"],
  [3.6, 0.08, 5.2, "#f472b6"],
  [4.0, 0.08, 5.0, "#fde047"],
  [6.4, 0.08, 5.4, "#c084fc"],
  [6.8, 0.08, 5.1, "#fde047"],
  [-7.2, 0.08, -4.8, "#fb923c"],
  [-6.8, 0.08, -5.1, "#fde047"],
];

const WALKWAY_STONES: [number, number, number, number][] = [
  // Central entrance walkway from Room E south door
  [0.2, 4.75, 1.9, 0.65],
  [0.2, 5.55, 1.9, 0.65],
  [0.2, 6.35, 1.9, 0.65],
  [0.2, 7.15, 1.9, 0.65],
  // Connecting path toward swimming pool
  [-1.2, 5.95, 0.85, 0.6],
  [-2.15, 5.95, 0.85, 0.6],
  // Connecting path toward east garden
  [1.7, 5.2, 0.85, 0.55],
  [2.7, 5.2, 0.85, 0.55],
  [3.7, 5.2, 0.85, 0.55],
  [4.7, 5.2, 0.85, 0.55],
  [5.7, 5.2, 0.85, 0.55],
  [6.7, 5.2, 0.85, 0.55],
  // East perimeter stone steps
  [7.6, 4.4, 0.7, 0.85],
  [7.6, 3.3, 0.7, 0.85],
  [7.6, 2.2, 0.7, 0.85],
  [7.6, 1.1, 0.7, 0.85],
  [7.6, 0.0, 0.7, 0.85],
  [7.6, -1.1, 0.7, 0.85],
  [7.6, -2.2, 0.7, 0.85],
];

export const FloatingIsland: React.FC = () => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownLowRef = useRef<THREE.InstancedMesh>(null);
  const crownHighRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const cloudsRef = useRef<THREE.Group>(null);
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    if (!trunkRef.current || typeof trunkRef.current.setMatrixAt !== "function") return;
    TREE_POSITIONS.forEach(([x, z, scale, variant], i) => {
      dummy.position.set(x, 0.45 * scale, z);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, (variant === 0 ? 1.18 : 1.1) * scale, z);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      crownLowRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, (variant === 0 ? 1.78 : 1.52) * scale, z);
      dummy.scale.set(scale * 0.72, scale * 0.78, scale * 0.72);
      dummy.updateMatrix();
      crownHighRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (crownLowRef.current) crownLowRef.current.instanceMatrix.needsUpdate = true;
    if (crownHighRef.current) crownHighRef.current.instanceMatrix.needsUpdate = true;

    BUSH_POSITIONS.forEach(([x, y, z], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, i * 1.1, 0);
      const s = 0.85 + (i % 3) * 0.18;
      dummy.scale.set(s * 1.25, s * 0.78, s);
      dummy.updateMatrix();
      bushRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (bushRef.current) bushRef.current.instanceMatrix.needsUpdate = true;

    ROCK_POSITIONS.forEach(([x, y, z, s], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(i * 0.4, i * 1.2, i * 0.2);
      dummy.scale.set(s * 1.3, s * 0.75, s);
      dummy.updateMatrix();
      rockRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (rockRef.current) rockRef.current.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  useFrame(({ clock }) => {
    if (reducedMotion || !cloudsRef.current) return;
    const t = clock.getElapsedTime();
    cloudsRef.current.position.x = Math.sin(t * 0.12) * 0.9;
    cloudsRef.current.position.y = Math.cos(t * 0.2) * 0.14;
  });

  return (
    <group>
      {/* Top natural dark-green grass layer */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[21.4, 0.36, 17.4]} />
        <meshStandardMaterial color="#1f5132" roughness={0.92} />
      </mesh>
      {/* Slightly lighter lawn terrace inner inset */}
      <mesh position={[0.4, 0.004, 0.2]} receiveShadow>
        <boxGeometry args={[18.8, 0.02, 14.8]} />
        <meshStandardMaterial color="#245d3a" roughness={0.95} />
      </mesh>

      {/* Dirt & stone border rim */}
      <mesh position={[0, -0.62, 0]} receiveShadow>
        <boxGeometry args={[21.0, 0.56, 17.0]} />
        <meshStandardMaterial color="#4b3a2f" roughness={0.95} />
      </mesh>

      {/* Tapered dark rocky floating-island underside */}
      <mesh position={[0, -1.32, 0]}>
        <boxGeometry args={[18.6, 0.88, 14.8]} />
        <meshStandardMaterial color="#312b38" roughness={0.96} />
      </mesh>
      <mesh position={[0.3, -2.15, -0.2]}>
        <boxGeometry args={[14.8, 0.9, 11.4]} />
        <meshStandardMaterial color="#24202d" roughness={0.97} />
      </mesh>
      <mesh position={[-0.4, -2.92, 0.2]}>
        <boxGeometry args={[9.8, 0.82, 7.6]} />
        <meshStandardMaterial color="#1a1724" roughness={0.98} />
      </mesh>
      {/* Low-poly underside bedrock stalactite chunks */}
      {[
        [-5.2, -2.4, 3.1, 2.2],
        [4.8, -2.3, -2.8, 2.0],
        [1.2, -3.55, 0.6, 2.4],
        [-3.4, -3.1, -2.1, 1.7],
      ].map(([cx, cy, cz, cs], i) => (
        <mesh key={i} position={[cx, cy, cz]} rotation={[0, i * 0.8, 0]}>
          <coneGeometry args={[cs, cs * 1.15, 5]} />
          <meshStandardMaterial color="#1f1b2b" roughness={0.96} />
        </mesh>
      ))}

      {/* Stone walkways */}
      {WALKWAY_STONES.map(([wx, wz, w, d], i) => (
        <mesh key={i} position={[wx, 0.022, wz]} receiveShadow>
          <boxGeometry args={[w, 0.04, d]} />
          <meshStandardMaterial color="#64748b" roughness={0.88} />
        </mesh>
      ))}

      {/* Instanced low-poly trees */}
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, TREE_POSITIONS.length]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.12, 0.18, 0.9, 6]} />
        <meshStandardMaterial color="#5c3d2e" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={crownLowRef}
        args={[undefined, undefined, TREE_POSITIONS.length]}
        castShadow
        receiveShadow
      >
        <coneGeometry args={[0.78, 1.35, 6]} />
        <meshStandardMaterial color="#194d33" roughness={0.85} />
      </instancedMesh>
      <instancedMesh
        ref={crownHighRef}
        args={[undefined, undefined, TREE_POSITIONS.length]}
        castShadow
      >
        <coneGeometry args={[0.66, 1.15, 6]} />
        <meshStandardMaterial color="#226643" roughness={0.82} />
      </instancedMesh>

      {/* Instanced bushes */}
      <instancedMesh
        ref={bushRef}
        args={[undefined, undefined, BUSH_POSITIONS.length]}
        castShadow
        receiveShadow
      >
        <dodecahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color="#25663f" roughness={0.88} />
      </instancedMesh>

      {/* Instanced decorative perimeter rocks */}
      <instancedMesh
        ref={rockRef}
        args={[undefined, undefined, ROCK_POSITIONS.length]}
        castShadow
        receiveShadow
      >
        <dodecahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial color="#475569" roughness={0.9} />
      </instancedMesh>

      {/* Decorative garden flowers */}
      {FLOWER_POSITIONS.map(([fx, fy, fz, color], i) => (
        <mesh key={i} position={[fx, fy, fz]}>
          <dodecahedronGeometry args={[0.09, 0]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.28} roughness={0.6} />
        </mesh>
      ))}

      {/* Subtle floating miniature night clouds below/around the island */}
      <group ref={cloudsRef}>
        {[
          [-13.2, -1.8, -4.5, 1.1],
          [13.4, -2.2, -5.2, 1.0],
          [-11.8, -2.6, 8.8, 0.9],
          [12.5, -1.5, 7.6, 0.85],
        ].map(([cx, cy, cz, cs], i) => (
          <group key={i} position={[cx, cy, cz]} scale={cs}>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[2.1, 0.45, 1.1]} />
              <meshStandardMaterial color="#1e3254" roughness={0.95} transparent opacity={0.65} />
            </mesh>
            <mesh position={[0.45, 0.24, 0.1]}>
              <boxGeometry args={[1.2, 0.35, 0.85]} />
              <meshStandardMaterial color="#243b63" roughness={0.95} transparent opacity={0.65} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
