"use client";

import { useEffect } from "react";

export default function CacheEngineBootstrap() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const host = window.location.hostname.toLowerCase();
    const path = window.location.pathname;
    const isAdmin =
      path.startsWith("/admin") ||
      path.startsWith("/desk") ||
      path.startsWith("/admin-cloaked") ||
      host.startsWith("desk.") ||
      host.startsWith("admin.") ||
      host.startsWith("executive.") ||
      window.location.search.includes("subdomain=desk");

    if (isAdmin) return;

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
        .catch(() => {
          // Fail silently in restricted/sandboxed contexts
        });
    };

    if (document.readyState === "complete") {
      registerSw();
    } else {
      window.addEventListener("load", registerSw, { once: true });
      return () => window.removeEventListener("load", registerSw);
    }
  }, []);

  return null;
}
