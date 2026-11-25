"use client";

import { useEffect } from "react";

/**
 * Non-intrusive smooth mouse-wheel inertia for desktop (pointer: fine).
 * Smooths discrete 100px+ mouse-wheel ticks via requestAnimationFrame while
 * yielding automatically to trackpad micro-deltas, modals, textareas, and
 * independently scrollable containers.
 */
export default function SmoothWheelScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !window.matchMedia("(pointer: fine)").matches
    ) {
      return;
    }

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId: number | null = null;

    const isInsideScrollableChild = (el: HTMLElement | null): boolean => {
      let node: HTMLElement | null = el;
      while (node && node !== document.body && node !== document.documentElement) {
        const tag = node.tagName;
        if (tag === "TEXTAREA" || tag === "SELECT") return true;
        if (node.getAttribute("role") === "dialog") return true;
        const style = window.getComputedStyle(node);
        const oy = style.overflowY;
        if ((oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight + 2) {
          return true;
        }
        node = node.parentElement;
      }
      return false;
    };

    const tick = () => {
      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.6) {
        window.scrollTo({ top: targetY, behavior: "auto" });
        rafId = null;
        return;
      }
      currentY += diff * 0.14;
      window.scrollTo({ top: currentY, behavior: "auto" });
      rafId = requestAnimationFrame(tick);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.deltaX !== 0) return;
      // Only smooth discrete mouse-wheel clicks; let high-res trackpads pass natively
      if (Math.abs(e.deltaY) < 40) return;
      if (isInsideScrollableChild(e.target as HTMLElement | null)) return;

      e.preventDefault();
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
      targetY = Math.max(0, Math.min(maxScroll, targetY + e.deltaY));
      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onNativeScroll = () => {
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onNativeScroll, { passive: true });

    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onNativeScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return null;
}
