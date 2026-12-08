import type { QualityProfile } from "../../stores/officeStore";

export interface ResolvedQuality {
  tier: "low" | "medium" | "high" | "ultra";
  dpr: [number, number];
  shadowMapSize: number;
  enableBloom: boolean;
  bloomIntensity: number;
  enableVignette: boolean;
  enableContactShadows: boolean;
  enableHdri: boolean;
  enableWaterShader: boolean;
  anisotropy: number;
}

let cachedAutoTier: "low" | "medium" | "high" | "ultra" | null = null;

export function detectHardwareTier(): "low" | "medium" | "high" | "ultra" {
  if (cachedAutoTier) return cachedAutoTier;
  if (typeof document === "undefined") return "medium";

  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl2") as WebGL2RenderingContext | null) ||
      (canvas.getContext("webgl") as WebGLRenderingContext | null);
    if (!gl) {
      cachedAutoTier = "low";
      return cachedAutoTier;
    }
    const debugExt = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || "").toLowerCase()
      : "";

    if (renderer.includes("swiftshader") || renderer.includes("llvmpipe") || renderer.includes("software")) {
      cachedAutoTier = "low";
    } else if (
      renderer.includes("rtx 40") ||
      renderer.includes("rtx 30") ||
      renderer.includes("rtx 50") ||
      renderer.includes("rx 7") ||
      renderer.includes("apple m3") ||
      renderer.includes("apple m4")
    ) {
      cachedAutoTier = "ultra";
    } else if (
      renderer.includes("nvidia") ||
      renderer.includes("gtx") ||
      renderer.includes("rtx") ||
      renderer.includes("radeon") ||
      renderer.includes("apple m")
    ) {
      cachedAutoTier = "high";
    } else {
      cachedAutoTier = "medium";
    }
  } catch {
    cachedAutoTier = "medium";
  }
  return cachedAutoTier;
}

export function resolveQuality(profile: QualityProfile): ResolvedQuality {
  const tier = profile === "auto" ? detectHardwareTier() : profile;

  switch (tier) {
    case "low":
      return {
        tier,
        dpr: [1, 1],
        shadowMapSize: 1024,
        enableBloom: false,
        bloomIntensity: 0,
        enableVignette: false,
        enableContactShadows: false,
        enableHdri: false,
        enableWaterShader: false,
        anisotropy: 2,
      };
    case "medium":
      return {
        tier,
        dpr: [1, 1.5],
        shadowMapSize: 1024,
        enableBloom: true,
        bloomIntensity: 0.26,
        enableVignette: false,
        enableContactShadows: true,
        enableHdri: true,
        enableWaterShader: true,
        anisotropy: 4,
      };
    case "ultra":
      return {
        tier,
        dpr: [1.5, 2],
        shadowMapSize: 4096,
        enableBloom: true,
        bloomIntensity: 0.42,
        enableVignette: true,
        enableContactShadows: true,
        enableHdri: true,
        enableWaterShader: true,
        anisotropy: 16,
      };
    case "high":
    default:
      return {
        tier: "high",
        dpr: [1, 2],
        shadowMapSize: 2048,
        enableBloom: true,
        bloomIntensity: 0.34,
        enableVignette: true,
        enableContactShadows: true,
        enableHdri: true,
        enableWaterShader: true,
        anisotropy: 8,
      };
  }
}
