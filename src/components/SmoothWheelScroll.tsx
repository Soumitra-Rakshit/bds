"use client";

import { useEffect } from "react";

export type SmoothScrollGate = (args: {
  currentY: number;
  targetY: number;
  proposedTargetY: number;
  deltaY: number;
}) => { targetY: number; locked: boolean } | null;

let activeScrollGate: SmoothScrollGate | null = null;
export function setSmoothScrollGate(gate: SmoothScrollGate | null) {
  activeScrollGate = gate;
}

export default function SmoothWheelScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.matchMedia("(pointer: fine)").matches) {
      return;
    }

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId: number | null = null;
    let lastTime = 0;

    const isInsideScrollableChild = (el: HTMLElement | null): boolean => {
      let node: HTMLElement | null = el;
      while (node && node !== document.body && node !== document.documentElement) {
        const tag = node.tagName;
        if (tag === "TEXTAREA" || tag === "SELECT") return true;
        if (node.getAttribute("role") === "dialog") return true;
        if (node.getAttribute("data-wheel-carousel") === "true") return true;
        const style = window.getComputedStyle(node);
        const oy = style.overflowY;
        if ((oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight + 2) {
          return true;
        }
        node = node.parentElement;
      }
      return false;
    };

    const tick = (now: number) => {
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.5) {
        window.scrollTo({ top: targetY, behavior: "auto" });
        rafId = null;
        lastTime = 0;
        return;
      }

      const factor = 1 - Math.exp(-9.5 * dt);
      currentY += diff * factor;
      window.scrollTo({ top: currentY, behavior: "auto" });
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null) {
        currentY = window.scrollY;
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.deltaX !== 0) return;
      if (isInsideScrollableChild(e.target as HTMLElement | null)) return;

      let deltaY = e.deltaY;
      if (e.deltaMode === 1) deltaY *= 32;
      else if (e.deltaMode === 2) deltaY *= window.innerHeight;

      if (Math.abs(deltaY) < 1) return;

      e.preventDefault();
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
      const proposed = Math.max(0, Math.min(maxScroll, targetY + deltaY));
      if (activeScrollGate) {
        const gated = activeScrollGate({
          currentY,
          targetY,
          proposedTargetY: proposed,
          deltaY,
        });
        if (gated) {
          targetY = Math.max(0, Math.min(maxScroll, gated.targetY));
          startLoop();
          return;
        }
      }
      targetY = proposed;
      startLoop();
    };

    const onAnchorClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest("a[href*='#']") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href) return;

      const hashIdx = href.indexOf("#");
      if (hashIdx === -1) return;
      const pathPart = href.slice(0, hashIdx);
      const id = href.slice(hashIdx + 1);
      if (!id) return;

      if (pathPart && pathPart !== "/" && pathPart !== window.location.pathname) return;
      if (pathPart === "/" && window.location.pathname !== "/") return;

      const targetEl = document.getElementById(id);
      if (!targetEl) return;

      e.preventDefault();
      const rect = targetEl.getBoundingClientRect();
      const scrollMargin = parseFloat(window.getComputedStyle(targetEl).scrollMarginTop || "0") || 96;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      targetY = Math.max(0, Math.min(maxScroll, window.scrollY + rect.top - scrollMargin));
      startLoop();
    };

    const onNativeScroll = () => {
      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    const onHalt = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
      currentY = window.scrollY;
      targetY = window.scrollY;
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    window.addEventListener("bds:smooth-scroll-halt", onHalt);
    document.addEventListener("click", onAnchorClick);

    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onNativeScroll);
      window.removeEventListener("bds:smooth-scroll-halt", onHalt);
      document.removeEventListener("click", onAnchorClick);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return null;
}
