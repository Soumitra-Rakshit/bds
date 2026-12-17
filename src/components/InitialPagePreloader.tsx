"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import BDSPreloaderScreen from "./BDSPreloaderScreen";

const SITE_CACHED_KEY = "bds_site_cached_v1";

export default function InitialPagePreloader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;

    try {
      if (localStorage.getItem(SITE_CACHED_KEY) === "1") {
        return;
      }
    } catch {}

    if (document.readyState === "complete") {
      try {
        localStorage.setItem(SITE_CACHED_KEY, "1");
      } catch {}
      return;
    }

    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const fadeMs = reducedMotion ? 140 : 500;

    let active = true;
    let showTimer: ReturnType<typeof setTimeout> | null = null;
    let maxTimer: ReturnType<typeof setTimeout> | null = null;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    let shown = false;

    const finish = () => {
      if (!active) return;
      try {
        localStorage.setItem(SITE_CACHED_KEY, "1");
      } catch {}
      if (!shown) return;
      requestAnimationFrame(() => {
        if (!active) return;
        setFading(true);
        fadeTimer = setTimeout(() => {
          if (active) setVisible(false);
        }, fadeMs);
      });
    };

    const startPreloader = (maxMs: number) => {
      if (!active || shown) return;
      shown = true;
      setFading(false);
      setVisible(true);
      maxTimer = setTimeout(finish, maxMs);
    };

    window.addEventListener("load", finish, { once: true });

    // Only show if initial uncached load actually takes longer than 350ms
    showTimer = setTimeout(() => {
      if (document.readyState !== "complete") {
        startPreloader(1200);
      } else {
        finish();
      }
    }, 350);

    return () => {
      active = false;
      window.removeEventListener("load", finish);
      if (showTimer) clearTimeout(showTimer);
      if (maxTimer) clearTimeout(maxTimer);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [pathname]);

  return (
    <BDSPreloaderScreen
      visible={visible}
      fading={fading}
      label="Loading Bangladesh Debaters Society..."
    />
  );
}
