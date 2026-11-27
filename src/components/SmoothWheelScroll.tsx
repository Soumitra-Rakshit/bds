"use client";

import { useEffect } from "react";

export type SmoothScrollGate = (args: {
  currentY: number;
  targetY: number;
  proposedTargetY: number;
  deltaY: number;
}) => { targetY: number; locked: boolean } | null;

let activeScrollGate: SmoothScrollGate | null = null;
const gateListeners = new Set<() => void>();

export function setSmoothScrollGate(gate: SmoothScrollGate | null) {
  activeScrollGate = gate;
  gateListeners.forEach((fn) => fn());
}

export default function SmoothWheelScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.matchMedia("(pointer: fine)").matches) {
      return;
    }

    const root = document.documentElement;
    let isLiteTier = root.dataset.perfTier === "lite";

    // Force inline `scrollBehavior = "auto"` while active so programmatic `window.scrollTo`
    // steps never double-ease against `html { scroll-behavior: smooth }` in globals.css.
    const prevScrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId: number | null = null;
    let lastTime = 0;
    let isGateLocked = false;
    let currentOmega = 13.5;

    // Cache scrollable-child checks briefly per element so wheel bursts never force synchronous layout reflows
    const scrollCache = new WeakMap<HTMLElement, { scrollable: boolean; at: number }>();

    const isInsideScrollableChild = (el: HTMLElement | null): boolean => {
      if (!el) return false;
      const now = performance.now();
      const cached = scrollCache.get(el);
      if (cached && now - cached.at < 400) {
        return cached.scrollable;
      }

      let node: HTMLElement | null = el;
      let result = false;
      while (node && node !== document.body && node !== root) {
        const tag = node.tagName;
        if (tag === "TEXTAREA" || tag === "SELECT") {
          result = true;
          break;
        }
        if (node.getAttribute("role") === "dialog") {
          result = true;
          break;
        }
        if (node.getAttribute("data-wheel-carousel") === "true") {
          result = true;
          break;
        }
        const style = window.getComputedStyle(node);
        const oy = style.overflowY;
        if ((oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight + 2) {
          result = true;
          break;
        }
        node = node.parentElement;
      }

      scrollCache.set(el, { scrollable: result, at: now });
      return result;
    };

    const tick = (now: number) => {
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const diff = targetY - currentY;
      const snapEps = isGateLocked ? 1.0 : 0.5;
      if (Math.abs(diff) <= snapEps) {
        currentY = targetY;
        if (Math.abs(window.scrollY - targetY) > 0.25) {
          window.scrollTo(0, targetY);
        }
        rafId = null;
        lastTime = 0;
        return;
      }

      const omega = isGateLocked ? 18.0 : currentOmega;
      const factor = 1 - Math.exp(-omega * dt);
      currentY += diff * factor;
      window.scrollTo(0, currentY);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null) {
        currentY = window.scrollY;
        if (Math.abs(targetY - currentY) <= (isGateLocked ? 1.0 : 0.5)) {
          currentY = targetY;
          if (Math.abs(window.scrollY - targetY) > 0.25) {
            window.scrollTo(0, targetY);
          }
          return;
        }
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onHalt = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
      isGateLocked = false;
      currentY = window.scrollY;
      targetY = window.scrollY;
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (isInsideScrollableChild(e.target as HTMLElement | null)) return;

      let deltaY = e.deltaY;
      if (e.deltaMode === 1) deltaY *= 32;
      else if (e.deltaMode === 2) deltaY *= window.innerHeight;

      if (Math.abs(deltaY) < 0.5) return;

      const hasDesktopGate = activeScrollGate !== null && window.innerWidth >= 1024;

      // On routes WITHOUT a desktop scroll-gated deck (e.g. /tournaments, /notices, /leadership),
      // let lite-tier PCs and precision touchpads use 100% native compositor scrolling.
      // When `hasDesktopGate` is true (Homepage on PC), handle ALL wheel/touchpad scrolling
      // here so Chromium NEVER runs a competing native compositor curve that fights or skips
      // CorePillarsTree's forward & reverse lock point!
      if (!hasDesktopGate) {
        if (isLiteTier) {
          onHalt();
          return;
        }
        const isSmallTouchpad = e.deltaMode === 0 && Math.abs(e.deltaY) < 24 && !Number.isInteger(e.deltaY);
        if (isSmallTouchpad) {
          onHalt();
          return;
        }
      }

      e.preventDefault();
      const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);

      if (rafId === null && !isGateLocked) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }

      // Snappy response for precision touchpad gestures; creamy glide for discrete wheel notches
      currentOmega = Math.abs(deltaY) < 28 ? 22.0 : 13.5;

      const liveY = rafId === null ? window.scrollY : currentY;
      const baseTarget = isGateLocked ? targetY : rafId === null ? window.scrollY : targetY;
      const proposed = Math.max(0, Math.min(maxScroll, baseTarget + deltaY));

      if (hasDesktopGate && activeScrollGate) {
        const gated = activeScrollGate({
          currentY: liveY,
          targetY: baseTarget,
          proposedTargetY: proposed,
          deltaY,
        });
        if (gated) {
          isGateLocked = gated.locked;
          targetY = Math.max(0, Math.min(maxScroll, gated.targetY));
          startLoop();
          return;
        }
      }

      isGateLocked = false;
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
      isGateLocked = false;
      const rect = targetEl.getBoundingClientRect();
      const scrollMargin = parseFloat(window.getComputedStyle(targetEl).scrollMarginTop || "0") || 96;
      const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
      const destY = Math.max(0, Math.min(maxScroll, window.scrollY + rect.top - scrollMargin));

      currentOmega = 13.5;
      targetY = destY;
      startLoop();
    };

    const onNativeScroll = () => {
      if (rafId === null && !isGateLocked) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    let wheelAttached = false;
    const syncWheelBinding = () => {
      isLiteTier = root.dataset.perfTier === "lite";
      const shouldAttach = !isLiteTier || activeScrollGate !== null;
      if (!shouldAttach && wheelAttached) {
        onHalt();
        window.removeEventListener("wheel", onWheel);
        wheelAttached = false;
      } else if (shouldAttach && !wheelAttached) {
        window.addEventListener("wheel", onWheel, { passive: false });
        wheelAttached = true;
      }
    };

    syncWheelBinding();
    gateListeners.add(syncWheelBinding);

    const tierObserver = new MutationObserver(() => syncWheelBinding());
    tierObserver.observe(root, { attributes: true, attributeFilter: ["data-perf-tier"] });
    window.addEventListener("bds:perf-tier-change", syncWheelBinding);
    window.addEventListener("resize", syncWheelBinding, { passive: true });
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    window.addEventListener("bds:smooth-scroll-halt", onHalt);
    document.addEventListener("click", onAnchorClick);

    return () => {
      root.style.scrollBehavior = prevScrollBehavior;
      gateListeners.delete(syncWheelBinding);
      tierObserver.disconnect();
      if (wheelAttached) {
        window.removeEventListener("wheel", onWheel);
      }
      window.removeEventListener("bds:perf-tier-change", syncWheelBinding);
      window.removeEventListener("resize", syncWheelBinding);
      window.removeEventListener("scroll", onNativeScroll);
      window.removeEventListener("bds:smooth-scroll-halt", onHalt);
      document.removeEventListener("click", onAnchorClick);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return null;
}
