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

    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") return;
    } catch {}

    const isHome = pathname === "/";
    const isCompact = window.innerWidth < 1024;
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
    const isSlowNet =
      conn?.effectiveType === "slow-2g" ||
      conn?.effectiveType === "2g" ||
      conn?.effectiveType === "3g";

    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const fadeMs = reducedMotion ? 120 : 520;

    let active = true;
    let showTimer: ReturnType<typeof setTimeout> | null = null;
    let minTimer: ReturnType<typeof setTimeout> | null = null;
    let maxTimer: ReturnType<typeof setTimeout> | null = null;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    let minElapsed = false;
    let docReady = document.readyState === "complete";
    let shown = false;

    const finish = () => {
      if (!active || !shown) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!active) return;
          setFading(true);
          try {
            sessionStorage.setItem(SESSION_KEY, "1");
          } catch {}
          fadeTimer = setTimeout(() => {
            if (active) setVisible(false);
          }, fadeMs);
        });
      });
    };

    const tryFinish = () => {
      if (minElapsed && docReady) finish();
    };

    const startPreloader = (minMs: number, maxMs: number) => {
      if (!active || shown) return;
      shown = true;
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
    window.addEventListener("load", onLoad, { once: true });

    if (isCompact) {
      startPreloader(450, 2400);
    } else if (isHome) {
      startPreloader(420, 2000);
    } else if (isSlowNet) {
      startPreloader(400, 2200);
    } else if (!docReady) {
      showTimer = setTimeout(() => {
        if (document.readyState !== "complete") {
          startPreloader(400, 2200);
        } else {
          try {
            sessionStorage.setItem(SESSION_KEY, "1");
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
      if (showTimer) clearTimeout(showTimer);
      if (minTimer) clearTimeout(minTimer);
      if (maxTimer) clearTimeout(maxTimer);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[10000] bg-[#f6fafc] dark:bg-[#080E1E] flex items-center justify-center transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        fading ? "opacity-0 scale-[1.03] pointer-events-none" : "opacity-100 scale-100"
      }`}
      aria-hidden={fading}
    >
      <BDSLoader fullScreen label="Loading Bangladesh Debaters Society..." />
    </div>
  );
}
