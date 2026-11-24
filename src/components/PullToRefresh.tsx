"use client";

import React, { useEffect, useRef } from "react";
import { haptics } from "@/lib/haptics";

interface PullToRefreshProps {
  children: React.ReactNode;
}

/**
 * Native Browser Pull-to-Refresh with Clock Dial Ratchet Haptics.
 *
 * Integrates directly with the native browser pull-to-refresh on mobile & tablet
 * with zero custom UI or text overlays, providing tactile clock dial detents
 * as the user pulls against the browser's overscroll resistance.
 */
export default function PullToRefresh({ children }: PullToRefreshProps) {
  const startYRef = useRef(0);
  const startXRef = useRef(0);
  const isTrackingRef = useRef(false);
  const lastDetentRef = useRef(0);
  const hasLockedRef = useRef(false);

  useEffect(() => {
    // Only engage on touch-enabled mobile and tablet viewports
    const isTouch =
      typeof window !== "undefined" &&
      ("ontouchstart" in window || navigator.maxTouchPoints > 0);

    if (!isTouch) return;

    // Detent step: trigger a mechanical clock tick every 24px of genuine pull distance
    const DETENT_PX = 24;
    // Minimum pull threshold before detents begin (prevents accidental vibration on casual top touches)
    const MIN_PULL_PX = 36;
    // Standard mobile browser refresh trigger threshold
    const LOCK_THRESHOLD_PX = 80;

    const handleTouchStart = (e: TouchEvent) => {
      // Only track if user is pulling while at the very top of the page
      const scrollTop =
        window.scrollY ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0;

      if (scrollTop > 1) return;

      const target =
        e.target instanceof Element
          ? e.target
          : e.target instanceof Node
          ? e.target.parentElement
          : null;
      if (!target) return;

      // Skip inside open dialogs, drawers, or explicit no-ptr containers
      if (
        target.closest(
          '[role="dialog"], [data-no-ptr], #mobile-drawer, input, textarea, select'
        )
      ) {
        return;
      }

      const touch = e.touches?.[0];
      if (!touch) return;
      startYRef.current = touch.clientY;
      startXRef.current = touch.clientX;
      isTrackingRef.current = true;
      lastDetentRef.current = 0;
      hasLockedRef.current = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isTrackingRef.current) return;

      const scrollTop =
        window.scrollY ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0;

      // If page has scrolled down, cancel tracking
      if (scrollTop > 2) {
        isTrackingRef.current = false;
        return;
      }

      const touch = e.touches?.[0];
      if (!touch) return;
      const deltaY = touch.clientY - startYRef.current;
      const deltaX = touch.clientX - startXRef.current;

      // Cancel if horizontal swipe dominates (carousels, tabs)
      if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 8) {
        isTrackingRef.current = false;
        return;
      }

      // User is genuinely pulling downwards at top of page (against browser overscroll)
      if (deltaY >= MIN_PULL_PX) {
        const pullProgress = deltaY - MIN_PULL_PX;
        const currentDetent = Math.floor(pullProgress / DETENT_PX) + 1;

        if (currentDetent !== lastDetentRef.current) {
          // Trigger clock dial ratchet tick on each detent step
          haptics.clockTick(currentDetent);
          lastDetentRef.current = currentDetent;
        }

        // Crossed browser refresh lock threshold
        if (deltaY >= LOCK_THRESHOLD_PX && !hasLockedRef.current) {
          hasLockedRef.current = true;
          haptics.ratchetLock();
        } else if (deltaY < LOCK_THRESHOLD_PX && hasLockedRef.current) {
          hasLockedRef.current = false;
        }
      }
    };

    const handleTouchEnd = () => {
      isTrackingRef.current = false;
      lastDetentRef.current = 0;
      hasLockedRef.current = false;
    };

    // Passive listeners: NEVER blocks the native browser pull-to-refresh
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, []);

  return <>{children}</>;
}
