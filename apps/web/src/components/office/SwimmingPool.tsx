import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useOfficeStore } from "../../stores/officeStore";
import { usePBRTextures } from "./pbrTextures";

interface SwimmingPoolProps {
  position?: [number, number, number];
  enableWaterShader?: boolean;
}

const WATER_VERTEX = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float w1 = sin(pos.x * 3.8 + uTime * 1.9) * cos(pos.y * 3.1 + uTime * 1.3) * 0.014;
    float w2 = sin(pos.x * 7.4 - uTime * 2.4 + pos.y * 5.2) * 0.007;
    pos.z += w1 + w2;

    // Analytic perturbed surface normal for sharp moonlight glints
    float dx = 3.8 * cos(pos.x * 3.8 + uTime * 1.9) * cos(pos.y * 3.1 + uTime * 1.3) * 0.014
             + 7.4 * cos(pos.x * 7.4 - uTime * 2.4 + pos.y * 5.2) * 0.007;
    float dy = -3.1 * sin(pos.x * 3.8 + uTime * 1.9) * sin(pos.y * 3.1 + uTime * 1.3) * 0.014
             + 5.2 * cos(pos.x * 7.4 - uTime * 2.4 + pos.y * 5.2) * 0.007;
    vec3 localNormal = normalize(vec3(-dx * 2.2, -dy * 2.2, 1.0));

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * localNormal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const WATER_FRAGMENT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(vec3(15.0, 25.0, 13.0));
    vec3 H = normalize(L + V);

    // Physical Schlick Fresnel
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);

    // Animated caustic network shimmer
    vec2 p = vUv * vec2(10.0, 6.0);
    float c1 = sin(p.x + uTime * 1.4 + sin(p.y * 1.3 - uTime));
    float c2 = cos(p.y * 1.4 - uTime * 1.2 + cos(p.x * 1.1 + uTime * 0.9));
    float caustic = pow(clamp(0.5 + 0.5 * c1 * c2, 0.0, 1.0), 4.0) * 0.32;

    // Underwater LED niche glow along the north wall
    float ledGlow = smoothstep(0.65, 0.0, vUv.y) * 0.36;

    // Deep azure interior -> sunlit turquoise -> cool night sky reflection
    vec3 deepColor = vec3(0.03, 0.28, 0.48);
    vec3 midColor = vec3(0.06, 0.56, 0.78);
    vec3 skyReflect = vec3(0.48, 0.74, 0.96);

    vec3 col = mix(deepColor, midColor, 0.45 + ledGlow + caustic * 0.5);
    col += vec3(0.28, 0.85, 1.0) * caustic;
    col = mix(col, skyReflect, clamp(fresnel * 0.65, 0.0, 0.72));

    // Crisp moonlight specular sparkle
    float spec = pow(max(dot(N, H), 0.0), 96.0);
    col += vec3(0.88, 0.95, 1.0) * spec * 1.15;

    // Subtle bright rim along pool edges
    float edge = smoothstep(0.05, 0.0, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
    col += vec3(0.45, 0.85, 0.98) * edge * 0.25;

    gl_FragColor = vec4(col, 0.84);
  }
`;

export const SwimmingPool: React.FC<SwimmingPoolProps> = ({
  position = [-5.5, 0.02, 6.05],
  enableWaterShader = true,
}) => {
  const reducedMotion = useOfficeStore((s) => s.reducedMotion);
  const deckMaps = usePBRTextures("stone-tiles", [3, 2]);
  const poolTileMaps = usePBRTextures("pool-tiles", [4, 2]);
  const woodMaps = usePBRTextures("wood", [1, 1]);

  const waterMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: WATER_VERTEX,
        fragmentShader: WATER_FRAGMENT,
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
        },
      }),
    []
  );

  const shaderRef = useRef(waterMaterial);

  useFrame(({ clock }) => {
    if (reducedMotion || !enableWaterShader) return;
    shaderRef.current.uniforms.uTime.value = clock.getElapsedTime();
  });

  return (
    <group position={position}>
      {/* Architectural stone-tiled patio terrace */}
      <mesh position={[0, 0.035, 0]} receiveShadow castShadow>
        <boxGeometry args={[5.85, 0.09, 3.65]} />
        <meshStandardMaterial
          color="#cbd5e1"
          roughness={0.78}
          metalness={0.04}
          {...deckMaps}
        />
      </mesh>

      {/* Beveled limestone coping border around pool perimeter */}
      {[
        [0, 0.1, -1.36, 5.1, 0.1, 0.26],
        [0, 0.1, 1.36, 5.1, 0.1, 0.26],
        [-2.42, 0.1, 0, 0.26, 0.1, 2.98],
        [2.42, 0.1, 0, 0.26, 0.1, 2.98],
      ].map(([x, y, z, w, h, d], idx) => (
        <mesh key={idx} position={[x, y, z]} receiveShadow castShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.62} metalness={0.05} />
        </mesh>
      ))}

      {/* Mosaic blue-tiled recessed pool basin */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[4.58, 0.04, 2.46]} />
        <meshStandardMaterial
          color="#38bdf8"
          roughness={0.42}
          metalness={0.08}
          {...poolTileMaps}
        />
      </mesh>

      {/* Recessed underwater LED pool niche lamps along north inner wall */}
      {[-1.25, 0.0, 1.25].map((nx, idx) => (
        <mesh key={idx} position={[nx, 0.085, -1.21]}>
          <boxGeometry args={[0.38, 0.05, 0.04]} />
          <meshStandardMaterial
            color="#e0f2fe"
            emissive="#38bdf8"
            emissiveIntensity={3.2}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Subtle cyan pool glow illuminating deck and nearby grass */}
      <pointLight position={[0, 0.55, 0]} intensity={2.4} distance={6.5} decay={2} color="#38bdf8" />

      {/* Custom GLSL Fresnel + Wave Animated Water Surface */}
      <mesh position={[0, 0.115, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.56, 2.44, 36, 20]} />
        {enableWaterShader ? (
          <primitive object={waterMaterial} attach="material" />
        ) : (
          <meshPhysicalMaterial
            color="#0ea5e9"
            roughness={0.12}
            metalness={0.15}
            clearcoat={1.0}
            transparent
            opacity={0.85}
          />
        )}
      </mesh>

      {/* Brushed stainless-steel curved pool handrails */}
      <group position={[2.24, 0.14, -0.58]}>
        {[-0.14, 0.14].map((rz, idx) => (
          <group key={idx} position={[0, 0, rz]}>
            <mesh position={[0, 0.18, 0]} castShadow>
              <cylinderGeometry args={[0.02, 0.02, 0.36, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
            </mesh>
            <mesh position={[0.09, 0.36, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.02, 0.02, 0.18, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
            </mesh>
            <mesh position={[0.18, 0.24, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.24, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Modern teakwood & cream-fabric architectural poolside loungers + lantern table */}
      {[-1.35, 0.15].map((lx, idx) => (
        <group key={idx} position={[lx, 0.09, 2.15]} rotation={[0, 0.05, 0]}>
          {/* Teak slatted frame */}
          <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.76, 0.07, 1.18]} />
            <meshStandardMaterial color="#9a6b47" roughness={0.68} {...woodMaps} />
          </mesh>
          {/* Plush cream cushion */}
          <mesh position={[0, 0.13, -0.06]} castShadow>
            <boxGeometry args={[0.68, 0.07, 0.82]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.88} />
          </mesh>
          {/* Reclined backrest */}
          <mesh position={[0, 0.27, 0.42]} rotation={[-0.48, 0, 0]} castShadow>
            <boxGeometry args={[0.68, 0.07, 0.45]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.88} />
          </mesh>
          {/* Accent navy headrest bolster */}
          <mesh position={[0, 0.38, 0.5]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 0.56, 10]} />
            <meshStandardMaterial color="#0284c7" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Small teak side table with glowing architectural lantern */}
      <group position={[-0.6, 0.09, 2.28]}>
        <mesh position={[0, 0.14, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.16, 0.26, 12]} />
          <meshStandardMaterial color="#8c5f3f" roughness={0.7} {...woodMaps} />
        </mesh>
        <mesh position={[0, 0.34, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.14, 10]} />
          <meshStandardMaterial
            color="#fffbeb"
            emissive="#fbbf24"
            emissiveIntensity={2.6}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
};
