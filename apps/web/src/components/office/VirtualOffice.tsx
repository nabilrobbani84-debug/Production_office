import React, { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useOfficeStore } from "../../stores/officeStore";
import { BlenderOfficeModel, useBlenderModelAvailable } from "./BlenderOfficeModel";
import { FloatingIsland } from "./FloatingIsland";
import { OfficeBuilding } from "./OfficeBuilding";
import { OfficeLighting } from "./OfficeLighting";
import { StreetLamp } from "./StreetLamp";
import { SwimmingPool } from "./SwimmingPool";

const DEFAULT_TARGET = new THREE.Vector3(0.4, 0.2, 0.4);
const DEFAULT_CAMERA_POS = new THREE.Vector3(18, 18, 18);

const ResponsiveCameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const cameraResetTrigger = useOfficeStore((s) => s.cameraResetTrigger);
  const cameraFocusTarget = useOfficeStore((s) => s.cameraFocusTarget);

  const desiredTarget = useRef(DEFAULT_TARGET.clone());

  // Responsive initial zoom so the floating island fills most of the viewport cleanly
  useEffect(() => {
    const ortho = camera as THREE.OrthographicCamera;
    if (!ortho.isOrthographicCamera) return;
    const minDim = Math.min(size.width, size.height);
    const idealZoom = Math.max(24, Math.min(46, minDim / 23));
    ortho.zoom = idealZoom;
    ortho.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  // Smoothly focus selected room or reset to overview
  useEffect(() => {
    if (cameraFocusTarget) {
      desiredTarget.current.set(cameraFocusTarget[0] * 0.55, 0.35, cameraFocusTarget[2] * 0.55);
    } else {
      desiredTarget.current.copy(DEFAULT_TARGET);
    }
  }, [cameraFocusTarget]);

  useEffect(() => {
    if (cameraResetTrigger === 0) return;
    camera.position.copy(DEFAULT_CAMERA_POS);
    desiredTarget.current.copy(DEFAULT_TARGET);
    const ortho = camera as THREE.OrthographicCamera;
    if (ortho.isOrthographicCamera) {
      const minDim = Math.min(size.width, size.height);
      ortho.zoom = Math.max(24, Math.min(46, minDim / 23));
      ortho.updateProjectionMatrix();
    }
    controlsRef.current?.update();
  }, [camera, cameraResetTrigger, size.height, size.width]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    controlsRef.current.target.lerp(desiredTarget.current, Math.min(1, delta * 4.5));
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
      minZoom={18}
      maxZoom={72}
      // Constrain polar & azimuth angles so the camera preserves a polished isometric diorama feel
      minPolarAngle={Math.PI / 5.5}
      maxPolarAngle={Math.PI / 2.6}
      minAzimuthAngle={Math.PI / 12}
      maxAzimuthAngle={Math.PI / 2.2}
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
        <div className="flex h-full w-full items-center justify-center bg-[#071022] text-slate-300">
          <div className="rounded-lg border border-slate-700 bg-navy-900 p-6 text-center max-w-md">
            <h2 className="text-sm font-semibold text-amber-400">3D WebGL Context Fallback</h2>
            <p className="mt-2 text-xs text-slate-400">
              Hardware WebGL could not initialize in this browser context. Reload or enable GPU acceleration to render the 3D isometric office.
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
  const useBlender = blenderModelAvailable && preferBlenderModel;

  return (
    <div className="relative h-full w-full" data-testid="virtual-office-canvas">
      <SceneErrorBoundary>
        <Canvas
          orthographic
          shadows
          dpr={[1, 2]}
          camera={{
            position: [18, 18, 18],
            zoom: 35,
            near: -60,
            far: 200,
          }}
          gl={{
            antialias: true,
            powerPreference: "high-performance",
          }}
        >
          <Suspense fallback={null}>
            <OfficeLighting />
            <Stars radius={55} depth={30} count={850} factor={2.6} saturation={0.15} fade speed={0.4} />
            {useBlender ? (
              <BlenderOfficeModel />
            ) : (
              <>
                <FloatingIsland />
                <OfficeBuilding />
                <SwimmingPool position={[-5.4, 0.02, 6.1]} />
                {/* Outdoor street lamps illuminating pathways & grass */}
                <StreetLamp position={[-7.6, 0, 4.3]} enableLight />
                <StreetLamp position={[-1.6, 0, 5.4]} enableLight />
                <StreetLamp position={[2.2, 0, 5.4]} enableLight />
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
