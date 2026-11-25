"use client";

import { useEffect } from "react";

interface NetworkInfo extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Detects device memory/CPU and network conditions to set `data-perf-tier`
 * ("lite" | "full") and `data-net-tier` ("slow" | "fast") on <html>, and pauses
 * background CSS animations when the tab is hidden.
 */
export default function PerformanceGuard() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: NetworkInfo;
    };

    const applyTiers = () => {
      const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;
      const lowCpu = typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4;
      root.dataset.perfTier = lowMem || lowCpu ? "lite" : "full";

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

    mq.addEventListener?.("change", applyViewport);
    nav.connection?.addEventListener?.("change", applyTiers);
    document.addEventListener("visibilitychange", applyVisibility);

    return () => {
      mq.removeEventListener?.("change", applyViewport);
      nav.connection?.removeEventListener?.("change", applyTiers);
      document.removeEventListener("visibilitychange", applyVisibility);
    };
  }, []);

  return null;
}
