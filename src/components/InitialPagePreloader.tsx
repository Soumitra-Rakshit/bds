"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import BDSLoader from "./BDSLoader";

const SESSION_KEY = "bds_initial_preloader_shown";

export default function InitialPagePreloader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;

    const isHome = pathname === "/";
    const isCalendar = pathname === "/tournaments";
    const key = isCalendar ? "bds_calendar_preloader_shown" : SESSION_KEY;

    try {
      if (sessionStorage.getItem(key) === "1") return;
    } catch {}

    const hasSlider = isHome || isCalendar;
    const isCompact = window.innerWidth < 1024;
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
    const isSlowNet =
      conn?.effectiveType === "slow-2g" ||
      conn?.effectiveType === "2g" ||
      conn?.effectiveType === "3g";

    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const fadeMs = reducedMotion ? 140 : 700;

    let active = true;
    let showTimer: ReturnType<typeof setTimeout> | null = null;
    let minTimer: ReturnType<typeof setTimeout> | null = null;
    let maxTimer: ReturnType<typeof setTimeout> | null = null;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    let minElapsed = false;
    let docReady = document.readyState === "complete";
    let sliderReady = !hasSlider;
    let shown = false;

    const finish = () => {
      if (!active || !shown) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!active) return;
          setFading(true);
          try {
            sessionStorage.setItem(key, "1");
          } catch {}
          fadeTimer = setTimeout(() => {
            if (active) setVisible(false);
          }, fadeMs);
        });
      });
    };

    const tryFinish = () => {
      if (minElapsed && docReady && sliderReady) finish();
    };

    const startPreloader = (minMs: number, maxMs: number) => {
      if (!active || shown) return;
      shown = true;
      setFading(false);
      setVisible(true);
      minTimer = setTimeout(() => {
        minElapsed = true;
        tryFinish();
      }, minMs);
      maxTimer = setTimeout(finish, maxMs);
    };

    const onLoad = () => {
      docReady = true;
      tryFinish();
    };
    const onSliderReady = () => {
      sliderReady = true;
      tryFinish();
    };
    window.addEventListener("load", onLoad, { once: true });
    window.addEventListener("bds:slider-ready", onSliderReady, { once: true });

    if (isCompact || isHome || isCalendar) {
      startPreloader(420, 2600);
    } else if (isSlowNet) {
      startPreloader(400, 2400);
    } else if (!docReady) {
      showTimer = setTimeout(() => {
        if (document.readyState !== "complete") {
          startPreloader(400, 2400);
        } else {
          try {
            sessionStorage.setItem(key, "1");
          } catch {}
        }
      }, 260);
    } else {
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {}
    }

    return () => {
      active = false;
      window.removeEventListener("load", onLoad);
      window.removeEventListener("bds:slider-ready", onSliderReady);
      if (showTimer) clearTimeout(showTimer);
      if (minTimer) clearTimeout(minTimer);
      if (maxTimer) clearTimeout(maxTimer);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[10000] bg-[#f6fafc]/92 dark:bg-[#080E1E]/94 flex items-center justify-center transition-[opacity,backdrop-filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        fading ? "opacity-0 backdrop-blur-none pointer-events-none" : "opacity-100 backdrop-blur-xl"
      }`}
      aria-hidden={fading}
    >
      <div
        className={`transition-[opacity,transform,filter] duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          fading ? "opacity-0 scale-110 blur-[6px]" : "opacity-100 scale-100 blur-0"
        }`}
      >
        <BDSLoader fullScreen label="Loading Bangladesh Debaters Society..." />
      </div>
    </div>
  );
}
