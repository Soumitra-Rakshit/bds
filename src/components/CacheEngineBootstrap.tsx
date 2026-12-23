"use client";

import { useEffect } from "react";
import { isAdminHostname } from "@/context/PortalContext";

export default function CacheEngineBootstrap() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const host = window.location.hostname.toLowerCase();
    const isAdmin = isAdminHostname(host) || window.location.pathname.startsWith("/admin");

    const isDevOrLan =
      process.env.NODE_ENV !== "production" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("192.168.") ||
      host.startsWith("10.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith(".local");

    if (isDevOrLan) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if ("caches" in window) {
        window.caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys.filter((k) => k.startsWith("bds-")).map((k) => window.caches.delete(k))
            )
          )
          .catch(() => {});
      }
      return;
    }

    const registerSw = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => {
          reg.update().catch(() => {});
        })
        .catch(() => {
          // Fail silently in restricted/sandboxed contexts
        });
    };

    let idleId: number | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const scheduleIdle = () => {
      if (cancelled) return;
      const ric = (window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      }).requestIdleCallback;
      if (typeof ric === "function") {
        idleId = ric(() => {
          if (!cancelled) registerSw();
        }, { timeout: 2500 });
      } else {
        timeoutId = setTimeout(() => {
          if (!cancelled) registerSw();
        }, 2500);
      }
    };

    const onLoad = () => scheduleIdle();
    if (document.readyState === "complete") {
      scheduleIdle();
    } else {
      window.addEventListener("load", onLoad, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener("load", onLoad);
      if (idleId !== null) {
        const cic = (window as Window & { cancelIdleCallback?: (id: number) => void })
          .cancelIdleCallback;
        if (typeof cic === "function") cic(idleId);
      }
      if (timeoutId !== null) clearTimeout(timeoutId);
    };
  }, []);

  return null;
}
