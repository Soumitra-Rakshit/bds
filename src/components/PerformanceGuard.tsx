"use client";

import { useEffect } from "react";

interface NetworkInfo extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

function detectLowTierGpu(): boolean {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const gl = (canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return true;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
      // Software renderers, very old Gen7/Gen8 Intel HD Graphics (2000-5500), and entry-level mobile GPUs
      if (
        /SwiftShader|Software|Basic Render Driver|llvmpipe|GDI Generic|Intel\(R\)\s*HD Graphics\s*([2-4]\d{3}|5[0-5]\d{2}|$)|Mali-4|Mali-T|Mali-G3|Mali-G5[12]|Adreno\s*\(TM\)\s*[345]|PowerVR/i.test(
          renderer
        )
      ) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return true;
      }
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return false;
  } catch {
    return false;
  }
}

/**
 * Detects CPU/RAM, integrated/low-end GPU, live scroll frame drops, and network
 * conditions to set `data-perf-tier` ("lite" | "full") and `data-net-tier`
 * ("slow" | "fast") on <html>, keeping the visual design 100% intact while
 * shedding costly background GPU passes on low-end PCs, tablets, and phones.
 */
export default function PerformanceGuard() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: NetworkInfo;
    };

    let lowGpu = false;
    let promotedToLiteByFps = false;

    const applyTiers = () => {
      const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;
      const lowCpu = typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4;
      const isLite = promotedToLiteByFps || lowMem || lowCpu || lowGpu;
      root.dataset.perfTier = isLite ? "lite" : "full";

      const conn = nav.connection;
      const slowNet = Boolean(
        conn?.saveData ||
          conn?.effectiveType === "slow-2g" ||
          conn?.effectiveType === "2g" ||
          conn?.effectiveType === "3g"
      );
      root.dataset.netTier = slowNet ? "slow" : "fast";
    };

    const applyVisibility = () => {
      root.dataset.tabHidden = document.visibilityState === "hidden" ? "true" : "false";
    };

    const mq = window.matchMedia("(max-width: 1023px)");
    const applyViewport = () => {
      root.dataset.mobileViewport = mq.matches ? "true" : "false";
    };

    applyTiers();
    applyVisibility();
    applyViewport();

    let gpuIdleHandle: number | null = null;
    let gpuFallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const runGpuProbe = () => {
      if (root.dataset.perfTier === "lite") return;
      if (detectLowTierGpu()) {
        lowGpu = true;
        applyTiers();
        window.dispatchEvent(new CustomEvent("bds:perf-tier-change", { detail: "lite" }));
      }
    };
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof winWithIdle.requestIdleCallback === "function") {
      gpuIdleHandle = winWithIdle.requestIdleCallback(runGpuProbe, { timeout: 1500 });
    } else {
      gpuFallbackTimer = setTimeout(runGpuProbe, 600);
    }

    // One-way live frame-budget monitor during scroll: if a machine drops below ~38fps
    // consistently while scrolling, promote it to "lite" once for butter-smooth scrolling.
    let monitorRaf: number | null = null;
    let stopMonitorTimer: ReturnType<typeof setTimeout> | null = null;
    let lastFrameAt = 0;
    let slowFrames = 0;
    const bornAt = performance.now();

    const monitorTick = (now: number) => {
      if (root.dataset.perfTier === "lite") {
        monitorRaf = null;
        return;
      }
      if (lastFrameAt > 0 && now - bornAt > 2500) {
        const dt = now - lastFrameAt;
        if (dt > 26 && dt < 200) {
          slowFrames += 1;
          if (slowFrames >= 14) {
            promotedToLiteByFps = true;
            root.dataset.perfTier = "lite";
            window.dispatchEvent(new CustomEvent("bds:perf-tier-change", { detail: "lite" }));
            monitorRaf = null;
            return;
          }
        } else if (dt < 20) {
          slowFrames = Math.max(0, slowFrames - 1);
        }
      }
      lastFrameAt = now;
      monitorRaf = requestAnimationFrame(monitorTick);
    };

    const onScrollMonitor = () => {
      if (root.dataset.perfTier === "lite") return;
      if (monitorRaf === null) {
        lastFrameAt = 0;
        monitorRaf = requestAnimationFrame(monitorTick);
      }
      if (stopMonitorTimer) clearTimeout(stopMonitorTimer);
      stopMonitorTimer = setTimeout(() => {
        if (monitorRaf !== null) {
          cancelAnimationFrame(monitorRaf);
          monitorRaf = null;
        }
        lastFrameAt = 0;
      }, 280);
    };

    window.addEventListener("scroll", onScrollMonitor, { passive: true });
    mq.addEventListener?.("change", applyViewport);
    nav.connection?.addEventListener?.("change", applyTiers);
    document.addEventListener("visibilitychange", applyVisibility);

    return () => {
      if (gpuIdleHandle !== null) winWithIdle.cancelIdleCallback?.(gpuIdleHandle);
      if (gpuFallbackTimer !== null) clearTimeout(gpuFallbackTimer);
      if (monitorRaf !== null) cancelAnimationFrame(monitorRaf);
      if (stopMonitorTimer) clearTimeout(stopMonitorTimer);
      window.removeEventListener("scroll", onScrollMonitor);
      mq.removeEventListener?.("change", applyViewport);
      nav.connection?.removeEventListener?.("change", applyTiers);
      document.removeEventListener("visibilitychange", applyVisibility);
    };
  }, []);

  return null;
}
