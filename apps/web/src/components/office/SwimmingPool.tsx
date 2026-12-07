import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { useOfficeStore } from "../../stores/officeStore";

interface SwimmingPoolProps {
  position?: [number, number, number];
}

export const SwimmingPool: React.FC<SwimmingPoolProps> = ({ position = [-5.4, 0.02, 6.1] }) => {
  const waterRef = useRef<THREE.Mesh>(null);
  const rippleRef = useRef<THREE.Mesh>(null);
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const t = clock.getElapsedTime();
    if (waterRef.current) {
      waterRef.current.position.y = 0.09 + Math.sin(t * 1.8) * 0.014;
    }
    if (rippleRef.current) {
      rippleRef.current.position.x = Math.sin(t * 0.9) * 0.15;
      const mat = rippleRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.18 + Math.sin(t * 2.2) * 0.06;
    }
  });

  return (
    <group position={position}>
      {/* Tiled patio deck surrounding pool */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[5.6, 0.08, 3.4]} />
        <meshStandardMaterial color="#64748b" roughness={0.85} />
      </mesh>
      {/* Crisp white-grey coping border */}
      <mesh position={[0, 0.075, -1.32]} receiveShadow castShadow>
        <boxGeometry args={[4.95, 0.09, 0.22]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.075, 1.32]} receiveShadow castShadow>
        <boxGeometry args={[4.95, 0.09, 0.22]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[-2.37, 0.075, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.22, 0.09, 2.86]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[2.37, 0.075, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.22, 0.09, 2.86]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>

      {/* Deep pool interior floor */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[4.52, 0.04, 2.42]} />
        <meshStandardMaterial color="#0b4f78" roughness={0.6} />
      </mesh>

      {/* Animated blue water surface with subtle night shimmer */}
      <mesh ref={waterRef} position={[0, 0.09, 0]}>
        <boxGeometry args={[4.5, 0.04, 2.4]} />
        <meshStandardMaterial
          color="#0ea5e9"
          emissive="#0369a1"
          emissiveIntensity={0.48}
          roughness={0.18}
          metalness={0.25}
          transparent
          opacity={0.86}
        />
      </mesh>

      {/* Specular moonlight ripple streak */}
      <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.116, -0.25]}>
        <planeGeometry args={[3.4, 0.55]} />
        <meshBasicMaterial color="#bae6fd" transparent opacity={0.2} depthWrite={false} />
      </mesh>

      {/* Metallic pool ladder on east rim */}
      <group position={[2.22, 0.14, -0.55]}>
        <mesh position={[0, 0.16, -0.14]}>
          <cylinderGeometry args={[0.02, 0.02, 0.36, 6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.16, 0.14]}>
          <cylinderGeometry args={[0.02, 0.02, 0.36, 6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.28, 6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} />
        </mesh>
      </group>

      {/* Two miniature poolside lounge chairs */}
      {[-1.25, 0.15].map((lx, idx) => (
        <group key={idx} position={[lx, 0.1, 2.02]} rotation={[0, 0.08, 0]}>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.72, 0.09, 1.05]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.24, 0.38]} rotation={[-0.45, 0, 0]} castShadow>
            <boxGeometry args={[0.7, 0.08, 0.42]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
