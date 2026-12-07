import React from "react";

interface StreetLampProps {
  position: [number, number, number];
  enableLight?: boolean;
}

export const StreetLamp: React.FC<StreetLampProps> = ({ position, enableLight = true }) => {
  return (
    <group position={position}>
      {/* Plinth */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.14, 0.18, 0.16, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.75} metalness={0.35} />
      </mesh>
      {/* Pole */}
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.06, 1.9, 6]} />
        <meshStandardMaterial color="#273449" roughness={0.65} metalness={0.45} />
      </mesh>
      {/* Lantern frame base */}
      <mesh position={[0, 1.96, 0]}>
        <boxGeometry args={[0.24, 0.06, 0.24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </mesh>
      {/* Warm glowing glass lantern */}
      <mesh position={[0, 2.14, 0]}>
        <boxGeometry args={[0.2, 0.3, 0.2]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fbbf24"
          emissiveIntensity={2.2}
          roughness={0.2}
        />
      </mesh>
      {/* Cap */}
      <mesh position={[0, 2.34, 0]} castShadow>
        <coneGeometry args={[0.22, 0.16, 4]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </mesh>
      {/* Subtle warm light pool on grass/walkway */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[1.35, 16]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.11} depthWrite={false} />
      </mesh>
      {enableLight && (
        <pointLight
          position={[0, 2.05, 0]}
          intensity={2.6}
          distance={6.2}
          decay={2}
          color="#fbbf24"
        />
      )}
    </group>
  );
};
