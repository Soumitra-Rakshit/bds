"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const SITE_CACHED_KEY = "bds_site_cached_v1";

/**
 * Records first-load completion without blocking SSR HTML with a full-screen preloader overlay,
 * keeping First Contentful Paint and Speed Index fast on initial mobile visits.
 */
export default function InitialPagePreloader() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;

    const markLoaded = () => {
      try {
        localStorage.setItem(SITE_CACHED_KEY, "1");
      } catch {}
    };

    if (document.readyState === "complete") {
      markLoaded();
      return;
    }

    window.addEventListener("load", markLoaded, { once: true });
    return () => window.removeEventListener("load", markLoaded);
  }, [pathname]);

  return null;
}
