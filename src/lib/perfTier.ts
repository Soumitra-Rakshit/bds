"use client";

export interface GpuCapabilities {
  webglSupported: boolean;
  lowTierGpu: boolean;
  softwareGpu: boolean;
  renderer: string;
}

const SOFTWARE_ONLY_GPU_RE =
  /SwiftShader|Software|Basic Render Driver|llvmpipe|GDI Generic|Mesa OffScreen/i;

const SOFTWARE_OR_LOW_TIER_GPU_RE =
  /SwiftShader|Software|Basic Render Driver|llvmpipe|GDI Generic|Mesa OffScreen|Intel\(R\)\s*HD Graphics\s*([2-4]\d{3}|5[0-5]\d{2}|$)|Mali-4|Mali-T|Mali-G3|Mali-G5[12]|Adreno\s*\(TM\)\s*[345]|PowerVR/i;

export function isSoftwareRenderer(renderer: string): boolean {
  return SOFTWARE_ONLY_GPU_RE.test(renderer);
}

export function isSoftwareOrLowTierRenderer(renderer: string): boolean {
  return SOFTWARE_OR_LOW_TIER_GPU_RE.test(renderer);
}

let cachedGpuCaps: GpuCapabilities | null = null;

/**
 * Probes WebGL renderer capabilities once per session and releases the probe context immediately.
 */
export function detectGpuCapabilities(): GpuCapabilities {
  if (typeof window === "undefined") {
    return {
      webglSupported: false,
      lowTierGpu: true,
      softwareGpu: true,
      renderer: "",
    };
  }
  if (cachedGpuCaps) return cachedGpuCaps;

  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const gl = (canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) {
      cachedGpuCaps = {
        webglSupported: false,
        lowTierGpu: true,
        softwareGpu: true,
        renderer: "",
      };
      return cachedGpuCaps;
    }

    let renderer = "";
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
    }
    const softwareGpu = isSoftwareRenderer(renderer);
    const lowTierGpu = softwareGpu || isSoftwareOrLowTierRenderer(renderer);
    gl.getExtension("WEBGL_lose_context")?.loseContext();

    cachedGpuCaps = {
      webglSupported: true,
      lowTierGpu,
      softwareGpu,
      renderer,
    };
    return cachedGpuCaps;
  } catch {
    cachedGpuCaps = {
      webglSupported: false,
      lowTierGpu: false,
      softwareGpu: false,
      renderer: "",
    };
    return cachedGpuCaps;
  }
}

interface NetworkInfoLike {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Returns true when heavy WebGL passes would execute on CPU/software rendering or starve low-tier hardware.
 */
export function shouldSkipHeavyWebGL(): boolean {
  if (typeof window === "undefined") return true;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
    return true;
  }
  const root = document.documentElement;
  if (root.dataset.perfTier === "lite" || root.dataset.gpuTier === "software") {
    return true;
  }
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: NetworkInfoLike;
  };
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4) {
    return true;
  }
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4) {
    return true;
  }
  const conn = nav.connection;
  if (
    conn?.saveData ||
    conn?.effectiveType === "slow-2g" ||
    conn?.effectiveType === "2g" ||
    conn?.effectiveType === "3g"
  ) {
    return true;
  }
  return detectGpuCapabilities().lowTierGpu;
}
