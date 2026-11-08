"use client";

import { useState, useEffect, useRef } from "react";

export type GlassScrollState = "top" | "down" | "up";

interface AppleGlassScrollOptions {
  topThreshold?: number;
  deltaThreshold?: number;
}

/**
 * Apple-inspired dynamic scroll-direction and position detection hook.
 * Uses requestAnimationFrame and passive scroll listeners to avoid layout thrashing
 * and only triggers React state updates when crossing functional thresholds.
 */
export function useAppleGlassScroll(options: AppleGlassScrollOptions = {}) {
  const { topThreshold = 18, deltaThreshold = 8 } = options;

  const [glassState, setGlassState] = useState<GlassScrollState>("top");
  const lastScrollYRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    lastScrollYRef.current = window.scrollY;

    const onScroll = () => {
      if (rafIdRef.current !== null) return;

      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        const currentY = window.scrollY;
        const lastY = lastScrollYRef.current;
        const diff = currentY - lastY;

        // 1. At the very top: return to pure clean header
        if (currentY <= topThreshold) {
          setGlassState((prev) => (prev !== "top" ? "top" : prev));
          lastScrollYRef.current = currentY;
          return;
        }

        // 2. Beyond threshold: check scroll direction with delta threshold to prevent jitter
        if (Math.abs(diff) >= deltaThreshold) {
          if (diff > 0) {
            // Scrolling Down: compact translucent glass surface
            setGlassState((prev) => (prev !== "down" ? "down" : prev));
          } else {
            // Scrolling Up: activate pronounced frosted liquid glass with grain
            setGlassState((prev) => (prev !== "up" ? "up" : prev));
          }
          lastScrollYRef.current = currentY;
        }
      });
    };

    // Initial check on mount
    if (window.scrollY > topThreshold) {
      setGlassState("down");
    }

    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [topThreshold, deltaThreshold]);

  return glassState;
}
