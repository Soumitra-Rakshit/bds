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

function isConstrainedDevice(): boolean {
  if (typeof window === "undefined") return true;
  const root = document.documentElement;
  if (root.dataset.perfTier === "lite" || root.dataset.netTier === "slow") {
    return true;
  }
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  return Boolean(
    nav?.connection?.saveData ||
      nav?.connection?.effectiveType === "slow-2g" ||
      nav?.connection?.effectiveType === "2g" ||
      nav?.connection?.effectiveType === "3g" ||
      (typeof nav?.deviceMemory === "number" && nav.deviceMemory <= 4)
  );
}

export default function RoutePreloader() {
  const router = useRouter();
  const pathname = usePathname();
  const prefetchedRef = useRef(new Set<string>());
  const prevPathnameRef = useRef<string | null>(pathname);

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

    // 2. Idle-time Router Cache warming after window.load + quiet dwell on capable hardware only
    const isAdminHost =
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/admin");

    let disposed = false;
    let idleHandle: number | null = null;
    let waitTimer: ReturnType<typeof setTimeout> | null = null;
    let loadListener: (() => void) | null = null;
    const staggerTimers: ReturnType<typeof setTimeout>[] = [];

    if (!isAdminHost && typeof window !== "undefined") {
      const warmCoreRoutes = () => {
        if (disposed || isConstrainedDevice()) return;
        CORE_PUBLIC_ROUTES.forEach((route, idx) => {
          if (!prefetchedRef.current.has(route) && window.location.pathname !== route) {
            const t = setTimeout(() => {
              if (disposed || prefetchedRef.current.has(route)) return;
              prefetchedRef.current.add(route);
              try {
                router.prefetch(route);
              } catch {}
            }, idx * 250);
            staggerTimers.push(t);
          }
        });
      };

      const scheduleAfterLoad = () => {
        if (disposed) return;
        waitTimer = setTimeout(() => {
          if (disposed || isConstrainedDevice()) return;
          const winWithIdle = window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          };
          if (typeof winWithIdle.requestIdleCallback === "function") {
            idleHandle = winWithIdle.requestIdleCallback(warmCoreRoutes, { timeout: 2000 });
          } else {
            warmCoreRoutes();
          }
        }, 3500);
      };

      if (document.readyState === "complete") {
        scheduleAfterLoad();
      } else {
        loadListener = () => scheduleAfterLoad();
        window.addEventListener("load", loadListener, { once: true });
      }
    }

    return () => {
      disposed = true;
      document.removeEventListener("pointerover", handlePointerPreload);
      document.removeEventListener("touchstart", handlePointerPreload);
      if (loadListener) window.removeEventListener("load", loadListener);
      if (idleHandle !== null) {
        const winWithIdle = window as Window & { cancelIdleCallback?: (id: number) => void };
        winWithIdle.cancelIdleCallback?.(idleHandle);
      }
      if (waitTimer !== null) clearTimeout(waitTimer);
      staggerTimers.forEach((t) => clearTimeout(t));
    };
  }, [router]);

  // Re-warm sibling core routes after a client navigation only (skip initial SSR mount)
  useEffect(() => {
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;
    if (isConstrainedDevice()) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    CORE_PUBLIC_ROUTES.forEach((route, idx) => {
      if (route !== pathname) {
        timers.push(
          setTimeout(() => {
            try {
              router.prefetch(route);
            } catch {}
          }, 300 + idx * 200)
        );
      }
    });
    return () => timers.forEach((t) => clearTimeout(t));
  }, [pathname, router]);

  return null;
}
