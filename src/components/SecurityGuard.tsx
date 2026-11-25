"use client";

import { useEffect } from "react";

const UNSAFE_URI_PREFIXES = ["javascript:", "vbscript:", "data:text/html"];

function hasUnsafeUri(value: string | null): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return UNSAFE_URI_PREFIXES.some((prefix) => normalized.startsWith(prefix));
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

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;

          if (node.tagName === "SCRIPT") {
            const scriptEl = node as HTMLScriptElement;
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
              node.remove();
            }
          } else if (node.tagName === "A") {
            if (hasUnsafeUri(node.getAttribute("href"))) {
              node.removeAttribute("href");
            }
          } else if (node.tagName === "FORM") {
            if (hasUnsafeUri(node.getAttribute("action"))) {
              node.removeAttribute("action");
            }
          }
        });
      }
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
    };
  }, []);

  return null;
}
