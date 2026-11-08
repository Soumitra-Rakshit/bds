"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

// All public core routes for the BDS platform
const CORE_ROUTES = [
  "/",
  "/tournaments",
  "/events",
  "/notices",
  "/leadership",
  "/resources",
  "/contact",
];

export default function RoutePreloader() {
  const router = useRouter();
  const prefetchedRef = useRef(new Set<string>());

  useEffect(() => {
    // 1. Prefetch all core Next.js routes into client App Router memory cache
    CORE_ROUTES.forEach((route) => {
      try {
        router.prefetch(route);
        prefetchedRef.current.add(route);
      } catch {
        // Silent fallback for non-critical prefetch errors
      }
    });

    // 2. Pre-warm network and compile caches in the background without blocking render
    const warmRoutes = () => {
      CORE_ROUTES.forEach((route, index) => {
        setTimeout(() => {
          if (typeof window !== "undefined") {
            try {
              // Staggered low-priority fetch warms Next.js server compilation and browser cache
              fetch(route, { priority: "low", cache: "default" }).catch(() => {});
            } catch {
              // Silently ignore background fetch errors
            }
          }
        }, index * 100);
      });
    };

    if (typeof window !== "undefined") {
      if ("requestIdleCallback" in window) {
        (window as any).requestIdleCallback(warmRoutes, { timeout: 1000 });
      } else {
        setTimeout(warmRoutes, 200);
      }
    }

    // 3. Anticipatory preloader: when pointer hovers or touches any internal link,
    // trigger immediate Next.js router prefetch before the click event even fires
    const handlePointerPreload = (e: MouseEvent | TouchEvent) => {
      const target = (e.target as HTMLElement)?.closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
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

    return () => {
      document.removeEventListener("pointerover", handlePointerPreload);
      document.removeEventListener("touchstart", handlePointerPreload);
    };
  }, [router]);

  return null;
}
