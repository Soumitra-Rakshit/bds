"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import BDSLoader from "./BDSLoader";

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
const LOADER_DELAY_MS = 850;
const GRACE_MS = 4500;

function normalize(path: string): string {
  const clean = path.split("#")[0].split("?")[0];
  if (clean.length > 1 && clean.endsWith("/")) return clean.slice(0, -1);
  return clean || "/";
}

export function announceNavigation(href: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("bds:navigate", { detail: href }));
}

export default function NavigationWatchdog() {
  const pathname = usePathname();
  const committedRef = useRef(normalize(pathname || "/"));
  const pendingRef = useRef<{
    target: string;
    href: string;
    loaderTimer: ReturnType<typeof setTimeout>;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const [showStallLoader, setShowStallLoader] = useState(false);

  useEffect(() => {
    committedRef.current = normalize(pathname || "/");
    const pending = pendingRef.current;
    if (pending && pending.target === committedRef.current) {
      clearTimeout(pending.loaderTimer);
      clearTimeout(pending.timer);
      pendingRef.current = null;
    }
    setShowStallLoader(false);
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

      if (pendingRef.current) {
        clearTimeout(pendingRef.current.loaderTimer);
        clearTimeout(pendingRef.current.timer);
      }
      const href = url.pathname + url.search + url.hash;
      const loaderTimer = setTimeout(() => {
        if (pendingRef.current && committedRef.current !== target) {
          let calendarHandled = false;
          try {
            calendarHandled =
              target === "/tournaments" &&
              sessionStorage.getItem("bds_calendar_preloader_shown") !== "1";
          } catch {}
          if (!calendarHandled) {
            setShowStallLoader(true);
          }
        }
      }, LOADER_DELAY_MS);
      const timer = setTimeout(() => {
        const p = pendingRef.current;
        pendingRef.current = null;
        if (!p) return;
        if (committedRef.current === p.target) {
          setShowStallLoader(false);
          return;
        }
        // React never committed the new route — finish the navigation for the user.
        window.location.assign(p.href);
      }, GRACE_MS);
      pendingRef.current = { target, href, loaderTimer, timer };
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
      setShowStallLoader(false);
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

  if (!showStallLoader) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-[#f6fafc]/68 dark:bg-[#080E1E]/72 backdrop-blur-2xl sm:backdrop-blur-[36px] lg:backdrop-blur-[42px] backdrop-saturate-[185%] flex items-center justify-center">
      <div aria-hidden="true" className="absolute inset-0 bds-frozen-crisp-grain opacity-90" />
      <div className="relative z-10">
        <BDSLoader fullScreen label="Loading page..." />
      </div>
    </div>
  );
}
