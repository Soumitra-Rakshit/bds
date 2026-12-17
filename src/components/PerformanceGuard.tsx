"use client";

import { useEffect } from "react";
import { detectGpuCapabilities } from "@/lib/perfTier";

interface NetworkInfo extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Detects CPU/RAM, integrated/low-end GPU, live scroll frame drops, and network
 * conditions to set `data-perf-tier` ("lite" | "full"), `data-gpu-tier`
 * ("software" | "low" | "high"), and `data-net-tier` ("slow" | "fast") on <html>,
 * keeping the visual design 100% intact while shedding costly background GPU passes
 * on low-end PCs, tablets, and phones.
 */
export default function PerformanceGuard() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: NetworkInfo;
    };

    const gpu = detectGpuCapabilities();
    const lowGpu = gpu.lowTierGpu;
    let promotedToLiteByFps = false;

    const applyTiers = () => {
      const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;
      const lowCpu = typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4;
      const isLite = promotedToLiteByFps || lowMem || lowCpu || lowGpu;
      root.dataset.perfTier = isLite ? "lite" : "full";
      root.dataset.gpuTier = gpu.softwareGpu ? "software" : gpu.lowTierGpu ? "low" : "high";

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
