import React, { Suspense } from "react";
import { ContactShadows, Environment } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import type { ResolvedQuality } from "./qualityConfig";

interface OfficeLightingProps {
  quality: ResolvedQuality;
}

export const OfficeLighting: React.FC<OfficeLightingProps> = ({ quality }) => {
  return (
    <>
      {/* Deep twilight indigo-navy atmosphere — rich contrast so sculpted cliff & foliage pop */}
      <color attach="background" args={["#0a152c"]} />
      <fog attach="fog" args={["#0a152c", 48, 108]} />

      {/* Real CC0 Night HDRI Image-Based Lighting for authentic glass/metal/water reflections */}
      {quality.enableHdri && (
        <Suspense fallback={null}>
          <Environment files="/assets/hdri/night_1k.hdr" environmentIntensity={0.85} />
        </Suspense>
      )}

      {/* Cool moonlight ambient + sky/ground hemisphere fill */}
      <ambientLight intensity={0.52} color="#a4c2f4" />
      <hemisphereLight args={["#7fa8e8", "#1c2d45", 0.72]} />

      {/* Primary crisp directional moonlight with high-res PCF shadows */}
      <directionalLight
        position={[15, 25, 13]}
        intensity={1.72}
        color="#d8e7ff"
        castShadow
        shadow-mapSize-width={quality.shadowMapSize}
        shadow-mapSize-height={quality.shadowMapSize}
        shadow-camera-near={2}
        shadow-camera-far={65}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />

      {/* Cool azure rim backlight separating cliff edges and tree canopies from night sky */}
      <directionalLight position={[-16, 11, -15]} intensity={0.72} color="#689ef5" />

      {/* Subtle cool bounce beneath the floating island so sculpted cliff rocks remain readable */}
      <pointLight position={[0, -4.6, 2.5]} intensity={4.0} distance={18} decay={2} color="#3b82f6" />

      {/* Warm architectural interior studio gallery lighting (2900K–3200K) across all 6 rooms */}
      <pointLight position={[-3.35, 2.55, -2.25]} intensity={4.8} distance={9.5} decay={1.8} color="#ffdfb0" />
      <pointLight position={[1.02, 2.55, -2.25]} intensity={4.6} distance={9.5} decay={1.8} color="#ffe3ba" />
      <pointLight position={[4.9, 2.45, -2.25]} intensity={4.0} distance={8.5} decay={1.8} color="#ffdda8" />
      <pointLight position={[-3.35, 2.45, 2.05]} intensity={4.4} distance={9.0} decay={1.8} color="#ffe3ba" />
      <pointLight position={[1.02, 2.65, 2.05]} intensity={5.4} distance={10.5} decay={1.8} color="#ffebc4" />
      <pointLight position={[4.9, 2.45, 2.05]} intensity={4.5} distance={9.0} decay={1.8} color="#ffe0b2" />

      {/* Baked once (frames=1) contact ambient occlusion grounding every object on the island */}
      {quality.enableContactShadows && (
        <ContactShadows
          position={[0, 0.016, 0]}
          opacity={0.44}
          scale={28}
          blur={1.85}
          far={6.5}
          resolution={512}
          frames={1}
          color="#030712"
        />
      )}

      {/* Selective Bloom (only bright emissive lights/monitors/windows glow) + subtle cinema vignette */}
      {quality.enableBloom && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={1.15}
            luminanceSmoothing={0.35}
            intensity={quality.bloomIntensity}
          />
          {quality.enableVignette ? (
            <Vignette eskil={false} offset={0.28} darkness={0.36} />
          ) : (
            <></>
          )}
        </EffectComposer>
      )}
    </>
  );
};
