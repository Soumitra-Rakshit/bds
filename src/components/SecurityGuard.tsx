"use client";

import { useEffect } from "react";

const UNSAFE_URI_PREFIXES = ["javascript:", "vbscript:", "data:text/html"];

function hasUnsafeUri(value: string | null): boolean {
  if (!value) return false;
  // Strip ASCII control characters and whitespace to catch obfuscated schemes like java\tscript:
  const normalized = value.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
  return UNSAFE_URI_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

function scrubElement(el: Element) {
  if (!(el instanceof HTMLElement)) return;
  if (el.tagName === "SCRIPT") {
    const scriptEl = el as HTMLScriptElement;
    const src = scriptEl.getAttribute("src") || "";
    const nonce = scriptEl.nonce || scriptEl.getAttribute("nonce");
    let isSameOrigin = false;
    if (src) {
      try {
        isSameOrigin = new URL(src, window.location.origin).origin === window.location.origin;
      } catch {
        isSameOrigin = false;
      }
    }
    const isTrusted =
      !src ||
      Boolean(nonce) ||
      isSameOrigin ||
      src.startsWith("/") ||
      src.startsWith("https://challenges.cloudflare.com/");
    if (!isTrusted) {
      el.remove();
    }
  } else if (el.tagName === "A") {
    if (hasUnsafeUri(el.getAttribute("href"))) {
      el.removeAttribute("href");
    }
  } else if (el.tagName === "FORM") {
    if (hasUnsafeUri(el.getAttribute("action"))) {
      el.removeAttribute("action");
    }
  }
}

export default function SecurityGuard() {
  useEffect(() => {
    try {
      if (window.top && window.top !== window.self) {
        window.top.location.href = window.self.location.href;
      }
    } catch {
      // Cross-origin frame access blocked by same-origin policy
    }

    let observer: MutationObserver | null = null;
    let idleId: number | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const startGuard = () => {
      if (cancelled) return;
      document.querySelectorAll("a[href], form[action]").forEach(scrubElement);

      observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === "attributes" && m.target instanceof Element) {
            scrubElement(m.target);
          } else {
            m.addedNodes.forEach((node) => {
              if (node instanceof Element) {
                scrubElement(node);
              }
            });
          }
        }
      });

      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["href", "action"],
      });
    };

    const ric = (window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
    }).requestIdleCallback;
    if (typeof ric === "function") {
      idleId = ric(startGuard, { timeout: 1500 });
    } else {
      timeoutId = setTimeout(startGuard, 1500);
    }

    return () => {
      cancelled = true;
      if (idleId !== null) {
        const cic = (window as Window & { cancelIdleCallback?: (id: number) => void })
          .cancelIdleCallback;
        if (typeof cic === "function") cic(idleId);
      }
      if (timeoutId !== null) clearTimeout(timeoutId);
      if (observer) observer.disconnect();
    };
  }, []);

  return null;
}
