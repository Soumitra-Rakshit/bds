"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import BDSLoader from "./BDSLoader";

const HeroOilyFluidCanvas = dynamic(() => import("./HeroOilyFluidCanvas"), {
  ssr: false,
});

let activeScrollLocks = 0;
let savedScrollY = 0;
let savedPath = "";

const preventScrollEvent = (e: Event) => {
  e.preventDefault();
  e.stopImmediatePropagation();
};

const preventScrollKeys = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable)
  ) {
    return;
  }
  if (
    e.key === "ArrowUp" ||
    e.key === "ArrowDown" ||
    e.key === "PageUp" ||
    e.key === "PageDown" ||
    e.key === " " ||
    e.key === "Spacebar" ||
    e.key === "Home" ||
    e.key === "End"
  ) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
};

/**
 * Ref-counted viewport scroll lock while any preloader or session-check gate is active.
 * Overrides mobile browser `min-height: calc(100lvh + 1px)` and `.wpa` rules and blocks
 * wheel/touch/keyboard scrolling across mobile, tablet, and desktop views.
 */
export function usePreloaderScrollLock(locked: boolean) {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined" || !locked) {
      return;
    }

    if (activeScrollLocks === 0) {
      savedScrollY = window.scrollY;
      savedPath = window.location.pathname;
      document.documentElement.classList.add("bds-preloader-lock");
      window.addEventListener("wheel", preventScrollEvent, {
        passive: false,
        capture: true,
      });
      window.addEventListener("touchmove", preventScrollEvent, {
        passive: false,
        capture: true,
      });
      window.addEventListener("keydown", preventScrollKeys, {
        passive: false,
        capture: true,
      });
    }
    activeScrollLocks += 1;

    return () => {
      activeScrollLocks = Math.max(0, activeScrollLocks - 1);
      if (activeScrollLocks === 0) {
        document.documentElement.classList.remove("bds-preloader-lock");
        window.removeEventListener("wheel", preventScrollEvent, { capture: true });
        window.removeEventListener("touchmove", preventScrollEvent, { capture: true });
        window.removeEventListener("keydown", preventScrollKeys, { capture: true });
        if (
          savedScrollY > 0 &&
          window.location.pathname === savedPath &&
          window.scrollY !== savedScrollY
        ) {
          window.scrollTo({
            top: savedScrollY,
            behavior: "instant" as ScrollBehavior,
          });
        }
      }
    };
  }, [locked]);
}

interface BDSPreloaderScreenProps {
  visible: boolean;
  fading?: boolean;
  label?: string;
  id?: string;
  zIndexClass?: string;
}

export default function BDSPreloaderScreen({
  visible,
  fading = false,
  label = "Loading...",
  id,
  zIndexClass = "z-[10000]",
}: BDSPreloaderScreenProps) {
  usePreloaderScrollLock(visible && !fading);
  const [allowFluidWebgl, setAllowFluidWebgl] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!visible || fading) {
      setAllowFluidWebgl(false);
      return;
    }
    const isDesktop = window.innerWidth >= 1024;
    const isLite = document.documentElement.dataset.perfTier === "lite";
    if (!isDesktop || isLite) return;
    const timer = setTimeout(() => {
      setAllowFluidWebgl(true);
    }, 450);
    return () => clearTimeout(timer);
  }, [visible, fading]);

  if (!visible) return null;

  const overlay = (
    <div
      id={id}
      data-no-ptr="true"
      aria-busy={!fading}
      aria-hidden={fading || undefined}
      aria-label={label}
      className={`fixed inset-0 ${zIndexClass} h-[100dvh] w-full flex items-center justify-center overflow-hidden touch-none overscroll-none select-none bg-[#f6fafc] dark:bg-[#040711] transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute -top-[12%] -left-[10%] w-[75vw] h-[75vw] max-w-[1050px] max-h-[1050px] z-[1] dark:hidden"
          style={{
            background:
              "radial-gradient(circle, rgba(67,116,218,0.12) 0%, rgba(67,116,218,0.04) 45%, transparent 72%)",
          }}
        />
        <div
          className="absolute -top-[12%] -left-[10%] w-[75vw] h-[75vw] max-w-[1050px] max-h-[1050px] z-[1] hidden dark:block"
          style={{
            background:
              "radial-gradient(circle, rgba(41,53,129,0.18) 0%, rgba(41,53,129,0.05) 45%, transparent 72%)",
          }}
        />
        <div
          className="absolute bottom-[4%] -right-[10%] w-[70vw] h-[70vw] max-w-[980px] max-h-[980px] z-[1] dark:hidden"
          style={{
            background:
              "radial-gradient(circle, rgba(150,204,222,0.18) 0%, rgba(150,204,222,0.05) 45%, transparent 72%)",
          }}
        />
        <div
          className="absolute bottom-[4%] -right-[10%] w-[70vw] h-[70vw] max-w-[980px] max-h-[980px] z-[1] hidden dark:block"
          style={{
            background:
              "radial-gradient(circle, rgba(67,116,218,0.10) 0%, rgba(67,116,218,0.03) 45%, transparent 72%)",
          }}
        />
        {allowFluidWebgl && <HeroOilyFluidCanvas layer="preloader" />}
        <div className="absolute inset-0 z-[3] bds-frozen-crisp-grain opacity-90" />
      </div>
      <div
        className={`relative z-10 w-full h-full flex items-center justify-center transition-[opacity,transform,filter] duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          fading ? "opacity-0 scale-110 blur-[6px]" : "opacity-100 scale-100 blur-0"
        }`}
      >
        <BDSLoader fullScreen label={label} />
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(overlay, document.body) : overlay;
}
