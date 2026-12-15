"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import BDSLoader from "./BDSLoader";

const HeroOilyFluidCanvas = dynamic(() => import("./HeroOilyFluidCanvas"), { ssr: false });

const SESSION_KEY = "bds_initial_preloader_shown";
const CALENDAR_SESSION_KEY = "bds_calendar_preloader_shown";

export default function InitialPagePreloader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const preArmedCalendarRef = useRef(false);

  // Pre-arm the single unified preloader the instant the user clicks / navigates to /tournaments
  // so there is zero gap or double-loader between route transition and tape-roll readiness.
  useEffect(() => {
    if (typeof window === "undefined") return;

    const armIfCalendar = (rawHref: string) => {
      try {
        const url = new URL(rawHref, window.location.href);
        if (url.origin !== window.location.origin) return;
        const clean = url.pathname.replace(/\/$/, "") || "/";
        const curClean = window.location.pathname.replace(/\/$/, "") || "/";
        if (clean !== "/tournaments" || curClean === "/tournaments") return;
        if (sessionStorage.getItem(CALENDAR_SESSION_KEY) === "1") return;
        (window as Window & { __bdsSliderReadyPath?: string }).__bdsSliderReadyPath = "";
        preArmedCalendarRef.current = true;
        setFading(false);
        setVisible(true);
      } catch {}
    };

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = e.target instanceof Element ? e.target : (e.target as Node | null)?.parentElement;
      const anchor = el?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (href.startsWith("/")) armIfCalendar(href);
    };

    const onAnnounce = (e: Event) => {
      const href = (e as CustomEvent<string>).detail;
      if (typeof href === "string") armIfCalendar(href);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("bds:navigate", onAnnounce);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("bds:navigate", onAnnounce);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;

    const isHome = pathname === "/";
    const isCalendar = pathname === "/tournaments";
    const key = isCalendar ? CALENDAR_SESSION_KEY : SESSION_KEY;

    try {
      if (sessionStorage.getItem(key) === "1") {
        document.documentElement.classList.remove("bds-boot-loading");
        return;
      }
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
    let docReady = document.readyState === "complete";
    const cleanPath = (pathname || "/").replace(/\/$/, "") || "/";
    let sliderReady =
      !hasSlider ||
      (window as Window & { __bdsSliderReadyPath?: string }).__bdsSliderReadyPath === cleanPath;
    let shown = false;

    if (docReady && sliderReady && !preArmedCalendarRef.current) {
      document.documentElement.classList.remove("bds-boot-loading");
      try {
        sessionStorage.setItem(key, "1");
      } catch {}
      return;
    }

    const finish = () => {
      if (!active || !shown) return;
      preArmedCalendarRef.current = false;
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
      if (docReady && sliderReady) finish();
    };

    const startPreloader = (maxMs: number) => {
      if (!active || shown) return;
      shown = true;
      setFading(false);
      setVisible(true);
      requestAnimationFrame(() => {
        document.documentElement.classList.remove("bds-boot-loading");
      });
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

    if (isCompact || isHome || isCalendar || preArmedCalendarRef.current) {
      startPreloader(1400);
    } else if (isSlowNet) {
      startPreloader(1400);
    } else if (!docReady) {
      showTimer = setTimeout(() => {
        if (document.readyState !== "complete") {
          startPreloader(1400);
        } else {
          document.documentElement.classList.remove("bds-boot-loading");
          try {
            sessionStorage.setItem(key, "1");
          } catch {}
        }
      }, 220);
    } else {
      document.documentElement.classList.remove("bds-boot-loading");
      try {
        sessionStorage.setItem(key, "1");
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
