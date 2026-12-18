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

    document.querySelectorAll("a[href], form[action]").forEach(scrubElement);

    const observer = new MutationObserver((mutations) => {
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

    return () => {
      observer.disconnect();
    };
  }, []);

  return null;
}
