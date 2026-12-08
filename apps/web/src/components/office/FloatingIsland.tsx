import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useOfficeStore } from "../../stores/officeStore";
import { usePBRTextures } from "./pbrTextures";

const OAK_GLB = "/assets/models/vegetation/oak_tree.glb";
const CYPRESS_GLB = "/assets/models/vegetation/cypress_tree.glb";

// Tree placements: [x, z, scale, variant ('oak' | 'cypress'), rotY]
const TREE_LAYOUT: [number, number, number, "oak" | "cypress", number][] = [
  // North scenic backdrop forest (varied organic silhouettes — ZERO cones!)
  [-9.1, -6.9, 1.18, "oak", 0.4],
  [-7.2, -7.4, 1.05, "cypress", 1.1],
  [-5.1, -7.1, 1.24, "oak", 2.2],
  [-2.5, -7.3, 0.98, "cypress", 0.8],
  [0.6, -7.3, 1.22, "oak", 3.1],
  [3.4, -7.2, 1.08, "cypress", 1.7],
  [6.3, -6.9, 1.18, "oak", 4.2],
  [8.7, -6.2, 1.02, "cypress", 2.7],
  // West edge framing
  [-9.4, -4.4, 1.12, "oak", 1.5],
  [-9.2, -1.5, 1.25, "oak", 3.8],
  [-9.3, 1.6, 1.05, "cypress", 0.3],
  [-8.9, 4.3, 1.08, "oak", 5.1],
  // East garden edge (moved east to frame the new Intelligence & Growth Wing Rooms G–J)
  [16.6, -5.8, 1.04, "cypress", 2.1],
  [16.9, -2.2, 0.98, "oak", 4.6],
  [16.8, 2.0, 1.02, "cypress", 1.2],
  [16.2, 5.4, 0.94, "oak", 3.4],
];

const SHRUB_CLUSTERS: [number, number, number, number][] = [
  [-8.1, 0.24, -5.8, 0.95],
  [-6.3, 0.22, -5.9, 0.85],
  [-1.0, 0.22, -6.1, 0.9],
  [5.2, 0.24, -6.0, 0.92],
  [8.0, 0.22, -5.1, 0.86],
  [-8.2, 0.22, 2.8, 0.88],
  [-1.4, 0.2, 7.1, 0.78],
  [4.4, 0.22, 6.7, 0.84],
  [7.8, 0.2, 6.3, 0.8],
  [8.5, 0.2, 1.8, 0.76],
];

const BOULDER_LAYOUT: [number, number, number, number][] = [
  [-8.4, 0.16, 7.3, 0.5],
  [-7.6, 0.12, 7.7, 0.34],
  [8.8, 0.16, -5.7, 0.44],
  [8.2, 0.14, 7.0, 0.4],
  [-9.4, 0.14, -6.0, 0.46],
  [2.5, 0.12, -6.5, 0.36],
  [-4.2, 0.12, -6.4, 0.32],
];

const GARDEN_BOLLARDS: [number, number][] = [
  [-1.2, 6.9],
  [1.6, 6.9],
  [3.6, 5.75],
  [6.2, 5.75],
  [7.05, 1.4],
  [7.05, -1.5],
];

const FLOWER_BEDS: [number, number, number, string][] = [
  [-3.8, 0.09, 4.75, "#f472b6"],
  [-3.4, 0.09, 4.95, "#fde047"],
  [-2.9, 0.09, 4.7, "#fb923c"],
  [3.4, 0.09, 5.45, "#f472b6"],
  [3.9, 0.09, 5.25, "#fde047"],
  [6.3, 0.09, 5.55, "#c084fc"],
  [6.7, 0.09, 5.2, "#fde047"],
  [-7.2, 0.09, -4.8, "#fb923c"],
  [-6.8, 0.09, -5.1, "#fde047"],
];

function isTestEnv(): boolean {
  return typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
}

/**
 * Generates an organic sculpted floating-island cliff underside (NOT stacked rectangular boxes!)
 * tailored to the 21.6 x 17.6 rounded plateau footprint.
 */
function createSculptedCliffGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(11.6, 1.4, 4.1, 36, 10, false);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    // Flatten slightly into rectangular-oval diorama proportion (wider on X than Z)
    z *= 0.81;

    // Normalized depth from top (0 at top rim, 1 at bottom peak)
    const depth = THREE.MathUtils.clamp((2.05 - y) / 4.1, 0, 1);

    // Organic craggy rock strata displacement (stronger along cliff walls, crisp near rim)
    const angle = Math.atan2(z, x);
    const strata = Math.sin(depth * 14.0 + angle * 3.0) * 0.28;
    const ridge =
      (Math.sin(angle * 7.0 + depth * 4.5) * 0.55 +
        Math.cos(angle * 11.0 - depth * 6.0) * 0.35 +
        strata) *
      Math.sin(depth * Math.PI);

    // Round-square shaping near the top rim so cliff hugs the grass terrace cleanly
    const r = Math.hypot(x, z);
    if (r > 0.001) {
      const nx = x / r;
      const nz = z / r;
      const squircle = 1.0 / Math.pow(Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(nz), 4), 0.25);
      const topBlend = 1.0 - Math.pow(depth, 1.35);
      const shapedR = r * THREE.MathUtils.lerp(1.0, Math.min(1.16, squircle * 0.94), topBlend) + ridge;
      x = nx * shapedR;
      z = nz * shapedR;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

const RealisticTreesGroup: React.FC = () => {
  const oakGltf = useGLTF(OAK_GLB);
  const cypressGltf = useGLTF(CYPRESS_GLB);
  const groupRef = useRef<THREE.Group>(null);
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);

  const trees = useMemo(() => {
    return TREE_LAYOUT.map(([x, z, scale, variant, rotY], idx) => {
      const src = variant === "oak" ? oakGltf.scene : cypressGltf.scene;
      const clone = src.clone(true);
      clone.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      return { clone, x, z, scale, rotY, idx };
    });
  }, [oakGltf.scene, cypressGltf.scene]);

  useFrame(({ clock }) => {
    if (reducedMotion || !groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((child, idx) => {
      // Gentle natural night breeze sway
      child.rotation.z = Math.sin(t * 0.95 + idx * 1.1) * 0.018;
      child.rotation.x = Math.cos(t * 0.78 + idx * 0.8) * 0.012;
    });
  });

  return (
    <group ref={groupRef}>
      {trees.map(({ clone, x, z, scale, rotY, idx }) => (
        <primitive
          key={idx}
          object={clone}
          position={[x, 0.01, z]}
          scale={[scale, scale, scale]}
          rotation={[0, rotY, 0]}
        />
      ))}
    </group>
  );
};

export const FloatingIsland: React.FC = () => {
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const cloudsRef = useRef<THREE.Group>(null);
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);

  const grassMaps = usePBRTextures("grass", [6, 5]);
  const rockMaps = usePBRTextures("rock", [5, 3]);
  const pavingMaps = usePBRTextures("paving", [4, 2]);
  const stoneTileMaps = usePBRTextures("stone-tiles", [3, 2]);

  const cliffGeometry = useMemo(() => createSculptedCliffGeometry(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    if (!bushRef.current || typeof bushRef.current.setMatrixAt !== "function") return;
    SHRUB_CLUSTERS.forEach(([x, y, z, s], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, i * 1.15, 0);
      dummy.scale.set(s * 1.35, s * 0.78, s * 1.15);
      dummy.updateMatrix();
      bushRef.current?.setMatrixAt(i, dummy.matrix);
    });
    bushRef.current.instanceMatrix.needsUpdate = true;

    if (!rockRef.current || typeof rockRef.current.setMatrixAt !== "function") return;
    BOULDER_LAYOUT.forEach(([x, y, z, s], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(i * 0.4, i * 1.3, i * 0.25);
      dummy.scale.set(s * 1.35, s * 0.72, s * 1.05);
      dummy.updateMatrix();
      rockRef.current?.setMatrixAt(i, dummy.matrix);
    });
    rockRef.current.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  useFrame(({ clock }) => {
    if (reducedMotion || !cloudsRef.current) return;
    const t = clock.getElapsedTime();
    cloudsRef.current.position.x = Math.sin(t * 0.1) * 0.9;
    cloudsRef.current.position.y = Math.cos(t * 0.18) * 0.12;
  });

  return (
    <group>
      {/* Top textured lush grass plateau (CC0 leafy_grass PBR) */}
      <mesh position={[0, -0.17, 0]} receiveShadow>
        <boxGeometry args={[21.4, 0.34, 17.4]} />
        <meshStandardMaterial
          color="#467a50"
          roughness={0.9}
          metalness={0.02}
          {...grassMaps}
        />
      </mesh>

      {/* East Intelligence & Growth Wing grass terrace extension (Rooms G–J) */}
      <mesh position={[12.4, -0.17, 0]} receiveShadow>
        <boxGeometry args={[10.8, 0.34, 17.4]} />
        <meshStandardMaterial
          color="#467a50"
          roughness={0.9}
          metalness={0.02}
          {...grassMaps}
        />
      </mesh>

      {/* Architectural stone border coping along grass edge */}
      <mesh position={[0, -0.44, 0]} receiveShadow>
        <boxGeometry args={[21.1, 0.26, 17.1]} />
        <meshStandardMaterial color="#57473a" roughness={0.94} {...rockMaps} />
      </mesh>
      <mesh position={[12.4, -0.44, 0]} receiveShadow>
        <boxGeometry args={[10.5, 0.26, 17.1]} />
        <meshStandardMaterial color="#57473a" roughness={0.94} {...rockMaps} />
      </mesh>

      {/* Sculpted organic rocky floating-island cliff underside (CC0 rock_face PBR) */}
      <mesh geometry={cliffGeometry} position={[0, -2.55, 0]} receiveShadow>
        <meshStandardMaterial
          color="#555264"
          roughness={0.93}
          metalness={0.04}
          {...rockMaps}
        />
      </mesh>
      {/* East Wing sculpted cliff support */}
      <mesh geometry={cliffGeometry} position={[11.2, -2.55, 0]} scale={[0.56, 0.96, 0.92]} receiveShadow>
        <meshStandardMaterial
          color="#555264"
          roughness={0.93}
          metalness={0.04}
          {...rockMaps}
        />
      </mesh>

      {/* Architectural front stone arrival plaza (CC0 patterned_paving_02 PBR) */}
      <mesh position={[0.3, 0.024, 5.9]} receiveShadow>
        <boxGeometry args={[4.4, 0.045, 3.3]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.82} {...pavingMaps} />
      </mesh>
      {/* East garden walkway terrace */}
      <mesh position={[4.85, 0.024, 5.2]} receiveShadow>
        <boxGeometry args={[5.2, 0.04, 1.05]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.84} {...stoneTileMaps} />
      </mesh>
      <mesh position={[7.55, 0.024, 0.9]} receiveShadow>
        <boxGeometry args={[1.0, 0.04, 8.8]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.84} {...stoneTileMaps} />
      </mesh>
      {/* Pool connector stepping stones */}
      {[-2.05, -2.65].map((sx, i) => (
        <mesh key={i} position={[sx, 0.025, 6.0]} receiveShadow>
          <boxGeometry args={[0.48, 0.04, 0.85]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.8} {...stoneTileMaps} />
        </mesh>
      ))}

      {/* Architectural low warm LED landscape bollard lights */}
      {GARDEN_BOLLARDS.map(([bx, bz], i) => (
        <group key={i} position={[bx, 0.02, bz]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.065, 0.075, 0.44, 10]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.058, 0.058, 0.1, 10]} />
            <meshStandardMaterial
              color="#fffbeb"
              emissive="#fbbf24"
              emissiveIntensity={2.8}
              toneMapped={false}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
            <circleGeometry args={[0.52, 16]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.14} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {/* Realistic multi-branch GLB trees (ZERO cones!) */}
      {!isTestEnv() && <RealisticTreesGroup />}

      {/* Organic sculpted instanced garden shrubs */}
      <instancedMesh
        ref={bushRef}
        args={[undefined, undefined, SHRUB_CLUSTERS.length]}
        castShadow
        receiveShadow
      >
        <icosahedronGeometry args={[0.38, 1]} />
        <meshStandardMaterial color="#276340" roughness={0.84} />
      </instancedMesh>

      {/* Instanced textured perimeter garden boulders */}
      <instancedMesh
        ref={rockRef}
        args={[undefined, undefined, BOULDER_LAYOUT.length]}
        castShadow
        receiveShadow
      >
        <icosahedronGeometry args={[0.45, 1]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} {...rockMaps} />
      </instancedMesh>

      {/* Ornamental blooming garden flower clusters */}
      {FLOWER_BEDS.map(([fx, fy, fz, color], i) => (
        <mesh key={i} position={[fx, fy, fz]}>
          <icosahedronGeometry args={[0.1, 1]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45} roughness={0.55} />
        </mesh>
      ))}

      {/* Subtle atmospheric miniature twilight clouds below island */}
      <group ref={cloudsRef}>
        {[
          [-13.4, -2.0, -4.5, 1.1],
          [13.6, -2.4, -5.0, 1.0],
          [-12.0, -2.8, 8.6, 0.92],
          [12.8, -1.7, 7.6, 0.85],
        ].map(([cx, cy, cz, cs], i) => (
          <group key={i} position={[cx, cy, cz]} scale={cs}>
            <mesh>
              <sphereGeometry args={[1.05, 12, 10]} />
              <meshStandardMaterial color="#1f355c" roughness={0.95} transparent opacity={0.5} />
            </mesh>
            <mesh position={[0.75, 0.14, 0.1]} scale={[0.75, 0.65, 0.72]}>
              <sphereGeometry args={[0.9, 12, 10]} />
              <meshStandardMaterial color="#27416f" roughness={0.95} transparent opacity={0.48} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
