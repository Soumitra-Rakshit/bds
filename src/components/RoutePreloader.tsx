"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const CORE_PUBLIC_ROUTES = [
  "/tournaments",
  "/notices",
  "/events",
  "/resources",
  "/leadership",
  "/contact",
];

function resolveEventElement(target: EventTarget | null): Element | null {
  if (!target) return null;
  if (target instanceof Element) return target;
  if (target instanceof Node) return target.parentElement;
  return null;
}

export default function RoutePreloader() {
  const router = useRouter();
  const prefetchedRef = useRef(new Set<string>());

  useEffect(() => {
    // 1. Anticipatory preloader: when pointer hovers or touches any internal link,
    // trigger immediate Next.js router prefetch before the click event fires
    const handlePointerPreload = (e: MouseEvent | TouchEvent) => {
      const targetEl = resolveEventElement(e.target);
      if (!targetEl) return;
      const anchor = targetEl.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        href &&
        href.startsWith("/") &&
        !href.startsWith("//") &&
        !href.startsWith("/#") &&
        !prefetchedRef.current.has(href)
      ) {
        prefetchedRef.current.add(href);
        try {
          router.prefetch(href);
        } catch {}
      }
    };

    document.addEventListener("pointerover", handlePointerPreload, { passive: true });
    document.addEventListener("touchstart", handlePointerPreload, { passive: true });

    // 2. Idle-time Layer 4 Router Cache warming for core public routes
    const isAdminHost =
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/admin");

    const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }) : null;
    const isSlowOrSaveData = Boolean(
      nav?.connection?.saveData ||
        nav?.connection?.effectiveType === "3g" ||
        nav?.connection?.effectiveType === "2g" ||
        nav?.connection?.effectiveType === "slow-2g" ||
        (typeof nav?.deviceMemory === "number" && nav.deviceMemory <= 2)
    );

    let idleHandle: number | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const staggerTimers: ReturnType<typeof setTimeout>[] = [];

    if (!isAdminHost && typeof window !== "undefined") {
      // Calendar & Notices first (mobile dock destinations), then secondary pages.
      const routesToWarm = isSlowOrSaveData
        ? ["/tournaments", "/notices"]
        : CORE_PUBLIC_ROUTES;
      // Sequential, well-spaced warming so a modest server is never flooded with
      // parallel full-page renders right when the user taps the dock.
      const warmCoreRoutes = () => {
        routesToWarm.forEach((route, idx) => {
          if (!prefetchedRef.current.has(route) && window.location.pathname !== route) {
            const t = setTimeout(() => {
              if (prefetchedRef.current.has(route)) return;
              prefetchedRef.current.add(route);
              try {
                router.prefetch(route);
              } catch {}
            }, idx * 450);
            staggerTimers.push(t);
          }
        });
        if (!isSlowOrSaveData) {
          const chunkTimer = setTimeout(() => {
            void import("@/components/TournamentCameraShowcase").catch(() => {});
            void import("@/components/TournamentSwipeDeck").catch(() => {});
            void import("@/components/NoticeNotificationStack").catch(() => {});
          }, 350);
          staggerTimers.push(chunkTimer);
        }
      };

      const winWithIdle = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };

      const scheduleIdle = () => {
        if (typeof winWithIdle.requestIdleCallback === "function") {
          idleHandle = winWithIdle.requestIdleCallback(warmCoreRoutes, { timeout: 1500 });
        } else {
          fallbackTimer = setTimeout(warmCoreRoutes, 600);
        }
      };

      // Wait until the home page has fully loaded, then warm silently in background.
      if (document.readyState === "complete") {
        fallbackTimer = setTimeout(scheduleIdle, 700);
      } else {
        const onLoad = () => {
          fallbackTimer = setTimeout(scheduleIdle, 700);
        };
        window.addEventListener("load", onLoad, { once: true });
        staggerTimers.push(setTimeout(() => window.removeEventListener("load", onLoad), 60_000));
      }
    }

    return () => {
      document.removeEventListener("pointerover", handlePointerPreload);
      document.removeEventListener("touchstart", handlePointerPreload);
      if (idleHandle !== null) {
        const winWithIdle = window as Window & { cancelIdleCallback?: (id: number) => void };
        winWithIdle.cancelIdleCallback?.(idleHandle);
      }
      if (fallbackTimer !== null) clearTimeout(fallbackTimer);
      staggerTimers.forEach((t) => clearTimeout(t));
    };
  }, [router]);

  return null;
}
