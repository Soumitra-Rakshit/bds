"use client";

import { useEffect } from "react";

const TEXT_INPUT_TYPES = new Set([
  "",
  "text",
  "search",
  "email",
  "tel",
  "url",
  "number",
  "password",
]);

function isFluidTextField(el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.getAttribute("data-fluid-input") === "none") return false;
  if (
    el.classList.contains("wpa-search-input") ||
    el.classList.contains("wpa-exp-search-input") ||
    el.classList.contains("wpa-simple-search-input")
  ) {
    return false;
  }
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  if (el instanceof HTMLInputElement) {
    const type = (el.getAttribute("type") || "text").toLowerCase();
    return TEXT_INPUT_TYPES.has(type) && !el.readOnly && !el.disabled;
  }
  return false;
}

const MIRROR_PROPS = [
  "direction",
  "boxSizing",
  "width",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "fontStyle",
  "fontVariant",
  "fontWeight",
  "fontStretch",
  "fontSize",
  "lineHeight",
  "fontFamily",
  "textAlign",
  "textTransform",
  "textIndent",
  "letterSpacing",
  "wordSpacing",
  "tabSize",
] as const;

export default function FluidInputListener() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const timers = new WeakMap<HTMLElement, number>();
    const lastPulse = new WeakMap<HTMLElement, number>();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let overlay: HTMLDivElement | null = null;
    let mirror: HTMLDivElement | null = null;

    const ensureOverlay = () => {
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.setAttribute("aria-hidden", "true");
        overlay.style.cssText =
          "position:fixed;inset:0;pointer-events:none;z-index:99999;overflow:hidden;";
        document.body.appendChild(overlay);
      }
      if (!mirror) {
        mirror = document.createElement("div");
        mirror.setAttribute("aria-hidden", "true");
        mirror.style.cssText =
          "position:fixed;top:-9999px;left:-9999px;visibility:hidden;pointer-events:none;";
        document.body.appendChild(mirror);
      }
    };

    const spawnInkBloom = (el: HTMLInputElement | HTMLTextAreaElement, e: Event) => {
      if (reducedMotion) return;
      if (el instanceof HTMLInputElement && (el.type || "").toLowerCase() === "password") return;

      const ie = e as InputEvent;
      if (ie.inputType && ie.inputType.startsWith("delete")) return;

      const caret = el.selectionStart;
      if (caret === null || caret <= 0) return;

      const val = el.value;
      const inserted = typeof ie.data === "string" ? ie.data : val.slice(caret - 1, caret);
      if (!inserted || inserted.length > 24) return;

      let startIdx = Math.max(0, caret - inserted.length);
      let token = val.slice(startIdx, caret);

      // When pressing space, gently bloom the just-completed word
      if (inserted === " " && caret >= 2) {
        const beforeSpace = val.slice(0, caret - 1);
        const wordMatch = beforeSpace.match(/([^\s]{1,18})$/);
        if (wordMatch) {
          token = wordMatch[1];
          startIdx = caret - 1 - token.length;
        } else {
          return;
        }
      } else if (!token.trim()) {
        return;
      }

      ensureOverlay();
      if (!overlay || !mirror) return;

      const cs = window.getComputedStyle(el);
      for (const prop of MIRROR_PROPS) {
        mirror.style[prop] = cs[prop];
      }

      const isTextArea = el instanceof HTMLTextAreaElement;
      mirror.style.whiteSpace = isTextArea ? "pre-wrap" : "pre";
      mirror.style.wordWrap = isTextArea ? "break-word" : "normal";
      mirror.style.overflow = "hidden";
      mirror.style.height = "auto";

      mirror.textContent = val.slice(0, startIdx);
      const marker = document.createElement("span");
      marker.textContent = token;
      mirror.appendChild(marker);

      const rect = el.getBoundingClientRect();
      const mRect = marker.getBoundingClientRect();
      const mirRect = mirror.getBoundingClientRect();

      const x = rect.left + (mRect.left - mirRect.left) - el.scrollLeft;
      const y = rect.top + (mRect.top - mirRect.top) - el.scrollTop;

      const padLeft = parseFloat(cs.paddingLeft) || 0;
      const padRight = parseFloat(cs.paddingRight) || 0;
      if (
        x < rect.left + padLeft - 4 ||
        x > rect.right - padRight + 4 ||
        y < rect.top - 4 ||
        y > rect.bottom + 4
      ) {
        return;
      }

      while (overlay.childElementCount >= 16) {
        overlay.firstElementChild?.remove();
      }

      const bloom = document.createElement("span");
      bloom.className = "bds-ink-bloom";
      bloom.textContent = token;
      bloom.style.left = `${x}px`;
      bloom.style.top = `${y}px`;
      bloom.style.font = cs.font;
      bloom.style.letterSpacing = cs.letterSpacing;
      bloom.style.lineHeight = cs.lineHeight;
      bloom.style.color = cs.color;

      overlay.appendChild(bloom);
      const cleanup = () => bloom.remove();
      bloom.addEventListener("animationend", cleanup, { once: true });
      window.setTimeout(cleanup, 320);
    };

    const handleInput = (e: Event) => {
      const target = e.target;
      if (!isFluidTextField(target)) return;

      target.setAttribute("data-bds-typing", "true");

      const now = Date.now();
      const prevTime = lastPulse.get(target) || 0;
      if (now - prevTime >= 90) {
        lastPulse.set(target, now);
        const prevPulse = target.getAttribute("data-bds-pulse");
        target.setAttribute("data-bds-pulse", prevPulse === "a" ? "b" : "a");
      }

      spawnInkBloom(target, e);

      const existing = timers.get(target);
      if (existing) window.clearTimeout(existing);
      const id = window.setTimeout(() => {
        target.removeAttribute("data-bds-typing");
        timers.delete(target);
      }, 420);
      timers.set(target, id);
    };

    const handleFocusOut = (e: FocusEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const existing = timers.get(target);
      if (existing) {
        window.clearTimeout(existing);
        timers.delete(target);
      }
      target.removeAttribute("data-bds-typing");
      target.removeAttribute("data-bds-pulse");
    };

    document.addEventListener("input", handleInput, { capture: true, passive: true });
    document.addEventListener("focusout", handleFocusOut, { capture: true, passive: true });

    return () => {
      document.removeEventListener("input", handleInput, { capture: true });
      document.removeEventListener("focusout", handleFocusOut, { capture: true });
      overlay?.remove();
      mirror?.remove();
    };
  }, []);

  return null;
}
