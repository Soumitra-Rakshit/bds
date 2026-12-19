"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const BDSPreloaderScreen = dynamic(() => import("./BDSPreloaderScreen"), { ssr: false });
export { announceNavigation } from "@/lib/navigation";

/**
 * Navigation Watchdog — guarantees a user is NEVER stranded on a frozen page.
 *
 * Problem it solves: on heavy mobile pages, a client-side App Router transition can
 * stall (slow RSC payload from an overloaded server, a hung chunk download, or a
 * starved concurrent render). The browser address bar already shows the new URL,
 * but React never commits the new route, so the old page stays on screen until a
 * manual refresh.
 *
 * How: every internal navigation (anchor click or `bds:navigate` event) is tracked.
 * If React's committed pathname has not reached the target within the grace window,
 * we perform a clean hard navigation to the target URL (same result as the manual
 * refresh the user had to do, but automatic).
 */
const LOADER_DELAY_MS = 900;
const VISITED_LOADER_DELAY_MS = 1400;
const GRACE_MS = 2500;

function normalize(path: string): string {
  const clean = path.split("#")[0].split("?")[0];
  if (clean.length > 1 && clean.endsWith("/")) return clean.slice(0, -1);
  return clean || "/";
}

export default function NavigationWatchdog() {
  const pathname = usePathname();
  const committedRef = useRef(normalize(pathname || "/"));
  const visitedRoutesRef = useRef<Set<string>>(new Set([normalize(pathname || "/")]));
  const pendingRef = useRef<{
    target: string;
    href: string;
    startedAt: number;
    loaderTimer: ReturnType<typeof setTimeout>;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const [showStallLoader, setShowStallLoader] = useState(false);
  const [fading, setFading] = useState(false);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissLoader = () => {
    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    setShowStallLoader((prev) => {
      if (!prev) return false;
      const reducedMotion =
        typeof window !== "undefined" &&
        (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false);
      const fadeMs = reducedMotion ? 140 : 500;
      setFading(true);
      fadeTimerRef.current = setTimeout(() => {
        setShowStallLoader(false);
        setFading(false);
        fadeTimerRef.current = null;
      }, fadeMs);
      return true;
    });
  };

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const current = normalize(pathname || "/");
    committedRef.current = current;
    visitedRoutesRef.current.add(current);
    const pending = pendingRef.current;
    if (pending && pending.target === committedRef.current) {
      clearTimeout(pending.loaderTimer);
      clearTimeout(pending.timer);
      pendingRef.current = null;
    }
    dismissLoader();
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const arm = (rawHref: string) => {
      let url: URL;
      try {
        url = new URL(rawHref, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      const target = normalize(url.pathname);
      if (target === committedRef.current) return;
      if (target.startsWith("/api") || target.startsWith("/admin")) return;

      if (pendingRef.current && pendingRef.current.target === target) {
        const existing = pendingRef.current;
        if (Date.now() - existing.startedAt >= 600) {
          clearTimeout(existing.loaderTimer);
          clearTimeout(existing.timer);
          pendingRef.current = null;
          window.location.assign(existing.href);
        }
        return;
      }

      if (pendingRef.current) {
        clearTimeout(pendingRef.current.loaderTimer);
        clearTimeout(pendingRef.current.timer);
      }
      const href = url.pathname + url.search + url.hash;
      const startedAt = Date.now();
      const loaderDelay = visitedRoutesRef.current.has(target)
        ? VISITED_LOADER_DELAY_MS
        : LOADER_DELAY_MS;
      const loaderTimer = setTimeout(() => {
        if (pendingRef.current && committedRef.current !== target) {
          if (fadeTimerRef.current) {
            clearTimeout(fadeTimerRef.current);
            fadeTimerRef.current = null;
          }
          setFading(false);
          setShowStallLoader(true);
        }
      }, loaderDelay);
      const timer = setTimeout(() => {
        const p = pendingRef.current;
        pendingRef.current = null;
        if (!p) return;
        if (committedRef.current === p.target) {
          dismissLoader();
          return;
        }
        // React never committed the new route — finish the navigation for the user.
        window.location.assign(p.href);
      }, GRACE_MS);
      pendingRef.current = { target, href, startedAt, loaderTimer, timer };
    };

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = e.target instanceof Element ? e.target : (e.target as Node | null)?.parentElement;
      const anchor = el?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href") || "";
      if (!href.startsWith("/") || href.startsWith("//")) return;
      arm(href);
    };

    const onAnnounce = (e: Event) => {
      const href = (e as CustomEvent<string>).detail;
      if (typeof href === "string") arm(href);
    };

    // If the user goes back/forward, a stale pending target must not hijack it.
    const onPop = () => {
      if (pendingRef.current) {
        clearTimeout(pendingRef.current.loaderTimer);
        clearTimeout(pendingRef.current.timer);
        pendingRef.current = null;
      }
      dismissLoader();
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("bds:navigate", onAnnounce);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("bds:navigate", onAnnounce);
      window.removeEventListener("popstate", onPop);
      if (pendingRef.current) {
        clearTimeout(pendingRef.current.loaderTimer);
        clearTimeout(pendingRef.current.timer);
      }
    };
  }, []);

  return (
    <BDSPreloaderScreen
      visible={showStallLoader}
      fading={fading}
      zIndexClass="z-[10000]"
      label="Loading Bangladesh Debaters Society..."
    />
  );
}
