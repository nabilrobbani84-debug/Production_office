import { useEffect, useState } from "react";
import * as THREE from "three";

export interface PBRMaps {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
}

const textureCache = new Map<string, THREE.Texture>();
const loader = typeof window !== "undefined" ? new THREE.TextureLoader() : null;

function isTestEnv(): boolean {
  return typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
}

function loadCachedTexture(
  url: string,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number
): Promise<THREE.Texture | null> {
  if (!loader || isTestEnv()) return Promise.resolve(null);
  const key = `${url}|${repeatX}|${repeatY}|${isColor ? "srgb" : "lin"}`;
  const hit = textureCache.get(key);
  if (hit) return Promise.resolve(hit);

  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.anisotropy = anisotropy;
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.needsUpdate = true;
        textureCache.set(key, tex);
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

/**
 * Loads CC0 Poly Haven PBR texture triplets (color/normal/rough) from /assets/textures/<folder>/.
 * Safely returns empty maps while loading or under jsdom tests so meshes render immediately.
 */
export function usePBRTextures(
  folder: string,
  repeat: [number, number] = [2, 2],
  options: { hasColor?: boolean; anisotropy?: number } = {}
): PBRMaps {
  const { hasColor = true, anisotropy = 8 } = options;
  const [maps, setMaps] = useState<PBRMaps>({});

  useEffect(() => {
    let alive = true;
    const base = `/assets/textures/${folder}`;
    Promise.all([
      hasColor
        ? loadCachedTexture(`${base}/color.jpg`, repeat[0], repeat[1], true, anisotropy)
        : Promise.resolve(null),
      loadCachedTexture(`${base}/normal.jpg`, repeat[0], repeat[1], false, anisotropy),
      loadCachedTexture(`${base}/rough.jpg`, repeat[0], repeat[1], false, anisotropy),
    ]).then(([map, normalMap, roughnessMap]) => {
      if (!alive) return;
      const next: PBRMaps = {};
      if (map) next.map = map;
      if (normalMap) next.normalMap = normalMap;
      if (roughnessMap) next.roughnessMap = roughnessMap;
      setMaps(next);
    });
    return () => {
      alive = false;
    };
  }, [folder, repeat[0], repeat[1], hasColor, anisotropy]);

  return maps;
}
