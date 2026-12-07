import React from "react";

export const OfficeLighting: React.FC = () => {
  return (
    <>
      <color attach="background" args={["#071022"]} />
      <fog attach="fog" args={["#071022", 42, 92]} />

      {/* Cool night sky ambient + hemisphere fill so dark grass and wood remain legible */}
      <ambientLight intensity={0.42} color="#8fb3e8" />
      <hemisphereLight args={["#5a82c2", "#172638", 0.55]} />

      {/* Directional moonlight casting crisp miniature shadows */}
      <directionalLight
        position={[14, 24, 12]}
        intensity={1.15}
        color="#c7dcff"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={2}
        shadow-camera-far={60}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-bias={-0.0005}
      />

      {/* Subtle cool rim backlight to separate island silhouette from deep navy sky */}
      <directionalLight position={[-16, 10, -14]} intensity={0.35} color="#4f74b8" />

      {/* Warm amber localized interior lights (restrained count for smooth FPS) */}
      <pointLight position={[-3.3, 2.3, -2.2]} intensity={3.2} distance={8.5} decay={2} color="#ffcf87" />
      <pointLight position={[1.1, 2.3, -2.2]} intensity={3.4} distance={8.5} decay={2} color="#ffd394" />
      <pointLight position={[4.9, 2.2, -2.2]} intensity={2.8} distance={7.5} decay={2} color="#ffd08a" />
      <pointLight position={[-3.3, 2.2, 2.1]} intensity={2.8} distance={8.0} decay={2} color="#ffd394" />
      <pointLight position={[1.1, 2.4, 2.1]} intensity={3.8} distance={9.0} decay={2} color="#ffe0a8" />
      <pointLight position={[4.9, 2.2, 2.1]} intensity={2.9} distance={7.8} decay={2} color="#ffd08a" />
    </>
  );
};
