"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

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
  const prefetchedRef = useRef(new Set<string>());
  const hasNavigatedRef = useRef(false);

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

    // 2. Idle-time Router Cache warming for core public routes, deferred until first interaction or window load + idle
    const isAdminHost =
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/admin");

    const nav =
      typeof navigator !== "undefined"
        ? (navigator as Navigator & {
            deviceMemory?: number;
            connection?: { saveData?: boolean; effectiveType?: string };
          })
        : null;
    const isSlowOrSaveData = Boolean(
      nav?.connection?.saveData ||
        nav?.connection?.effectiveType === "2g" ||
        nav?.connection?.effectiveType === "slow-2g" ||
        (typeof nav?.deviceMemory === "number" && nav.deviceMemory <= 1)
    );

    let idleHandle: number | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let warmed = false;
    const staggerTimers: ReturnType<typeof setTimeout>[] = [];

    const warmCoreRoutes = () => {
      if (warmed) return;
      warmed = true;
      const routesToWarm = isSlowOrSaveData
        ? ["/tournaments", "/notices"]
        : CORE_PUBLIC_ROUTES;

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
    };

    const scheduleIdleWarm = () => {
      if (warmed) return;
      const winWithIdle = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      if (typeof winWithIdle.requestIdleCallback === "function") {
        idleHandle = winWithIdle.requestIdleCallback(warmCoreRoutes, { timeout: 4500 });
      } else {
        fallbackTimer = setTimeout(warmCoreRoutes, 4500);
      }
    };

    const onFirstInteraction = () => {
      warmCoreRoutes();
    };

    if (!isAdminHost && typeof window !== "undefined") {
      window.addEventListener("pointerdown", onFirstInteraction, { once: true, passive: true });
      window.addEventListener("keydown", onFirstInteraction, { once: true, passive: true });
      window.addEventListener("scroll", onFirstInteraction, { once: true, passive: true });
      window.addEventListener("touchstart", onFirstInteraction, { once: true, passive: true });

      if (document.readyState === "complete") {
        scheduleIdleWarm();
      } else {
        window.addEventListener("load", scheduleIdleWarm, { once: true });
      }
    }

    return () => {
      document.removeEventListener("pointerover", handlePointerPreload);
      document.removeEventListener("touchstart", handlePointerPreload);
      window.removeEventListener("pointerdown", onFirstInteraction);
      window.removeEventListener("keydown", onFirstInteraction);
      window.removeEventListener("scroll", onFirstInteraction);
      window.removeEventListener("touchstart", onFirstInteraction);
      window.removeEventListener("load", scheduleIdleWarm);
      if (idleHandle !== null) {
        const winWithIdle = window as Window & { cancelIdleCallback?: (id: number) => void };
        winWithIdle.cancelIdleCallback?.(idleHandle);
      }
      if (fallbackTimer !== null) clearTimeout(fallbackTimer);
      staggerTimers.forEach((t) => clearTimeout(t));
    };
  }, [router]);

  // Re-warm sibling core routes after each client-side navigation so repeat visits stay instant in Router Cache
  useEffect(() => {
    if (!hasNavigatedRef.current) {
      hasNavigatedRef.current = true;
      return;
    }
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    if (
      nav?.connection?.saveData ||
      nav?.connection?.effectiveType === "2g" ||
      nav?.connection?.effectiveType === "slow-2g"
    ) {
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
