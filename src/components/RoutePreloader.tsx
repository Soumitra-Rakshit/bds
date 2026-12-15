"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCMS } from "@/context/CMSContext";

const CORE_PUBLIC_ROUTES = [
  "/tournaments",
  "/notices",
  "/",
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
  const pathname = usePathname();
  const { tournaments, circuitTournaments, leadership } = useCMS();
  const prefetchedRef = useRef(new Set<string>());
  const warmedPostersRef = useRef(false);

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
        nav?.connection?.effectiveType === "2g" ||
        nav?.connection?.effectiveType === "slow-2g" ||
        (typeof nav?.deviceMemory === "number" && nav.deviceMemory <= 1)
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
            }, idx * 90);
            staggerTimers.push(t);
          }
        });
        if (!isSlowOrSaveData) {
          const chunkTimer = setTimeout(() => {
            if (window.innerWidth < 1024) {
              void import("@/components/MobileDrawer").catch(() => {});
              void import("@/components/TournamentSwipeDeck").catch(() => {});
            }
            void import("@/components/TournamentCameraShowcase").catch(() => {});
            void import("@/components/TournamentTapeRollCanvas").catch(() => {});
            void import("@/components/NoticeNotificationStack").catch(() => {});
            void import("@/components/NoticeAISearch").catch(() => {});
            void import("@/components/ResourceAISearch").catch(() => {});
            void import("@/components/LeadershipTree").catch(() => {});
          }, 160);
          staggerTimers.push(chunkTimer);
        }
      };

      const winWithIdle = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };

      const scheduleIdle = () => {
        if (typeof winWithIdle.requestIdleCallback === "function") {
          idleHandle = winWithIdle.requestIdleCallback(warmCoreRoutes, { timeout: 350 });
        } else {
          fallbackTimer = setTimeout(warmCoreRoutes, 180);
        }
      };

      // Start warming shortly after mount without waiting for heavy images/WebGL window.load
      fallbackTimer = setTimeout(scheduleIdle, 120);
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

  // Idle-warm top 8 Debate Calendar poster images & top 6 Leadership photos
  useEffect(() => {
    if (typeof window === "undefined" || warmedPostersRef.current) return;
    if (window.location.pathname.startsWith("/admin")) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    if (nav?.connection?.saveData || nav?.connection?.effectiveType === "2g" || nav?.connection?.effectiveType === "slow-2g") {
      return;
    }
    const items = [...(tournaments || []), ...(circuitTournaments || [])].slice(0, 8);
    const leaders = (leadership || []).slice(0, 6);
    if (items.length === 0 && leaders.length === 0) return;
    warmedPostersRef.current = true;
    const t = setTimeout(() => {
      items.forEach((item) => {
        if (item.imageUrl) {
          const img = new window.Image();
          img.src = item.imageUrl;
        }
      });
      leaders.forEach((m) => {
        if (m.imageUrl) {
          const img = new window.Image();
          img.src = m.imageUrl;
        }
      });
    }, 350);
    return () => clearTimeout(t);
  }, [tournaments, circuitTournaments, leadership]);

  // Re-warm sibling core routes after each navigation so repeat visits stay instant in Router Cache
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    if (nav?.connection?.saveData || nav?.connection?.effectiveType === "2g" || nav?.connection?.effectiveType === "slow-2g") {
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    CORE_PUBLIC_ROUTES.forEach((route, idx) => {
      if (route !== pathname) {
        timers.push(
          setTimeout(() => {
            try {
              router.prefetch(route);
            } catch {}
          }, 250 + idx * 120)
        );
      }
    });
    return () => timers.forEach((t) => clearTimeout(t));
  }, [pathname, router]);

  return null;
}
