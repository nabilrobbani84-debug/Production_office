import React, { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useOfficeStore } from "../../stores/officeStore";
import { BlenderOfficeModel, useBlenderModelAvailable } from "./BlenderOfficeModel";
import { FloatingIsland } from "./FloatingIsland";
import { OfficeBuilding } from "./OfficeBuilding";
import { OfficeLighting } from "./OfficeLighting";
import { resolveQuality } from "./qualityConfig";
import { StreetLamp } from "./StreetLamp";
import { SwimmingPool } from "./SwimmingPool";

const DEFAULT_TARGET = new THREE.Vector3(2.8, -0.25, 0.4);
const DEFAULT_CAMERA_POS = new THREE.Vector3(22, 20, 22);

const ResponsiveCameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const cameraResetTrigger = useOfficeStore((s) => s.cameraResetTrigger);
  const cameraFocusTarget = useOfficeStore((s) => s.cameraFocusTarget);

  const desiredTarget = useRef(DEFAULT_TARGET.clone());
  const desiredZoom = useRef(34);

  const computeBaseZoom = () => {
    const minDim = Math.min(size.width, size.height);
    return Math.max(20, Math.min(42, minDim / 25.0));
  };

  useEffect(() => {
    const ortho = camera as THREE.OrthographicCamera;
    if (!ortho.isOrthographicCamera) return;
    const baseZoom = computeBaseZoom();
    desiredZoom.current = cameraFocusTarget ? Math.min(58, baseZoom * 1.38) : baseZoom;
    if (!cameraFocusTarget) {
      ortho.zoom = baseZoom;
      ortho.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height, cameraFocusTarget]);

  useEffect(() => {
    if (cameraFocusTarget) {
      desiredTarget.current.set(cameraFocusTarget[0] * 0.72, 0.5, cameraFocusTarget[2] * 0.72);
    } else {
      desiredTarget.current.copy(DEFAULT_TARGET);
    }
  }, [cameraFocusTarget]);

  useEffect(() => {
    if (cameraResetTrigger === 0) return;
    camera.position.copy(DEFAULT_CAMERA_POS);
    desiredTarget.current.copy(DEFAULT_TARGET);
    desiredZoom.current = computeBaseZoom();
    controlsRef.current?.update();
  }, [camera, cameraResetTrigger, size.height, size.width]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    const t = Math.min(1, delta * 4.8);
    controlsRef.current.target.lerp(desiredTarget.current, t);
    const ortho = camera as THREE.OrthographicCamera;
    if (ortho.isOrthographicCamera && Math.abs(ortho.zoom - desiredZoom.current) > 0.08) {
      ortho.zoom = THREE.MathUtils.lerp(ortho.zoom, desiredZoom.current, t);
      ortho.updateProjectionMatrix();
    }
    controlsRef.current.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan
      enableZoom
      minZoom={14}
      maxZoom={76}
      minPolarAngle={Math.PI / 5.5}
      maxPolarAngle={Math.PI / 2.55}
      minAzimuthAngle={Math.PI / 14}
      maxAzimuthAngle={Math.PI / 2.15}
      panSpeed={0.65}
      zoomSpeed={0.85}
    />
  );
};

class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#0a152c] text-slate-300">
          <div className="max-w-md rounded-lg border border-slate-700 bg-navy-900 p-6 text-center">
            <h2 className="text-sm font-semibold text-amber-400">3D WebGL Context Fallback</h2>
            <p className="mt-2 text-xs text-slate-400">
              Hardware WebGL could not initialize in this browser context. Reload or switch to LOW quality in Settings.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const VirtualOffice: React.FC = () => {
  const blenderModelAvailable = useBlenderModelAvailable();
  const preferBlenderModel = useOfficeStore((s) => s.preferBlenderModel);
  const qualityProfile = useOfficeStore((s) => s.qualityProfile);
  const quality = useMemo(() => resolveQuality(qualityProfile), [qualityProfile]);
  const useBlender = blenderModelAvailable && preferBlenderModel;

  return (
    <div className="relative h-full w-full" data-testid="virtual-office-canvas">
      <SceneErrorBoundary>
        <Canvas
          orthographic
          shadows
          dpr={quality.dpr}
          camera={{
            position: [18, 18, 18],
            zoom: 34,
            near: -60,
            far: 200,
          }}
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
        >
          <Suspense fallback={null}>
            <OfficeLighting quality={quality} />
            <Stars radius={58} depth={32} count={950} factor={2.8} saturation={0.2} fade speed={0.35} />
            {useBlender ? (
              <BlenderOfficeModel />
            ) : (
              <>
                <FloatingIsland />
                <OfficeBuilding />
                <SwimmingPool
                  position={[-5.5, 0.02, 6.05]}
                  enableWaterShader={quality.enableWaterShader}
                />
                {/* Architectural GLB street lamps illuminating pathways & grass */}
                <StreetLamp position={[-7.65, 0, 4.3]} enableLight />
                <StreetLamp position={[-1.65, 0, 5.45]} enableLight />
                <StreetLamp position={[2.25, 0, 5.45]} enableLight />
                <StreetLamp position={[8.1, 0, 3.6]} enableLight={false} />
                <StreetLamp position={[8.1, 0, -2.8]} enableLight={false} />
              </>
            )}
            <ResponsiveCameraRig />
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
};
