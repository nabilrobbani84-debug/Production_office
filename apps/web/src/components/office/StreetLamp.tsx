import React, { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import type * as THREE from "three";

interface StreetLampProps {
  position: [number, number, number];
  enableLight?: boolean;
}

const LAMP_GLB_URL = "/assets/models/environment/street_lamp.glb";

function isTestEnv(): boolean {
  return typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
}

const GLBStreetLampMesh: React.FC = () => {
  const { scene } = useGLTF(LAMP_GLB_URL);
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
  return <primitive object={clone} />;
};

export const StreetLamp: React.FC<StreetLampProps> = ({ position, enableLight = true }) => {
  return (
    <group position={position}>
      {isTestEnv() ? (
        <mesh position={[0, 1.05, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 2.1, 8]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      ) : (
        <GLBStreetLampMesh />
      )}

      {/* Soft warm light pool projected onto stone paving / grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
        <circleGeometry args={[1.55, 24]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      {enableLight && (
        <pointLight
          position={[0, 2.25, 0]}
          intensity={3.2}
          distance={7.5}
          decay={1.9}
          color="#fcd34d"
        />
      )}
    </group>
  );
};
