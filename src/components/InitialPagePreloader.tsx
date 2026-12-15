"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import BDSLoader from "./BDSLoader";

const HeroOilyFluidCanvas = dynamic(() => import("./HeroOilyFluidCanvas"), { ssr: false });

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

  useEffect(() => {
    if (typeof document === "undefined" || !visible || fading) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevOverscroll = body.style.overscrollBehavior;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevOverscroll;
    };
  }, [visible, fading]);

  if (!visible) return null;

  return (
    <div
      onWheel={(e) => e.preventDefault()}
      onTouchMove={(e) => e.preventDefault()}
      className={`fixed inset-0 z-[10000] touch-none overscroll-none select-none bg-[#f6fafc]/68 dark:bg-[#040711]/82 backdrop-saturate-[185%] flex items-center justify-center overflow-hidden transition-[opacity,backdrop-filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        fading
          ? "opacity-0 backdrop-blur-none pointer-events-none"
          : "opacity-100 backdrop-blur-2xl sm:backdrop-blur-[36px] lg:backdrop-blur-[42px]"
      }`}
      aria-hidden={fading}
    >
      {/* Oily iridescent fluid blur clouds + live WebGL oil blit */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
        <HeroOilyFluidCanvas layer="preloader" />
        <div className="bds-preloader-oil-blob-1 absolute -top-24 -left-20 w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] rounded-full blur-[64px] sm:blur-[84px] saturate-[190%]" />
        <div className="bds-preloader-oil-blob-2 absolute -bottom-28 -right-20 w-[360px] h-[360px] sm:w-[500px] sm:h-[500px] rounded-full blur-[64px] sm:blur-[84px] saturate-[190%]" />
        <div className="bds-preloader-oil-blob-3 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] sm:w-[420px] sm:h-[420px] rounded-full blur-[72px] saturate-[180%]" />
      </div>
      <div aria-hidden="true" className="absolute inset-0 bds-frozen-crisp-grain opacity-90" />
      <div
        className={`relative z-10 transition-[opacity,transform,filter] duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          fading ? "opacity-0 scale-110 blur-[6px]" : "opacity-100 scale-100 blur-0"
        }`}
      >
        <BDSLoader fullScreen label="Loading Bangladesh Debaters Society..." />
      </div>
    </div>
  );
}
