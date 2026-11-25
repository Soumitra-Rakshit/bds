"use client";

import React, { useRef, useState } from "react";
import { haptics } from "@/lib/haptics";

/**
 * Swipe-down-to-dismiss for bottom sheets (mobile & tablet, < maxWidth).
 * Bind `bind` to the drag zone (grab handle / header), optionally spread
 * `bindScrollArea` onto the scrollable body, and spread `sheetStyle` onto the sheet panel.
 */
export function useSheetSwipe(onClose: () => void, maxWidth = 640) {
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [dismissing, setDismissing] = useState(false);

  const startY = useRef(0);
  const startT = useRef(0);
  const active = useRef(false);
  const crossedThreshold = useRef(false);

  // Scroll-area pull-down tracking
  const scrollPullActive = useRef(false);
  const scrollStartY = useRef(0);
  const scrollStartT = useRef(0);

  const triggerDismiss = () => {
    haptics.medium();
    setDragging(false);
    setDismissing(true);
    onClose();
    setTimeout(() => {
      setDismissing(false);
      setDy(0);
    }, 300);
  };

  const updatePull = (d: number) => {
    if (d > 110 && !crossedThreshold.current) {
      crossedThreshold.current = true;
      haptics.ratchetLock();
    } else if (d < 90 && crossedThreshold.current) {
      crossedThreshold.current = false;
    }
    setDy(d > 0 ? d : d * 0.15);
  };

  const bind = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (typeof window === "undefined" || window.innerWidth >= maxWidth) return;
      if ((e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
      active.current = true;
      crossedThreshold.current = false;
      startY.current = e.clientY;
      startT.current = performance.now();
      setDragging(true);
      haptics.selection();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!active.current) return;
      updatePull(e.clientY - startY.current);
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => end(e),
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => end(e),
    style: { touchAction: "none" } as React.CSSProperties,
  };

  const end = (e: React.PointerEvent<HTMLElement>) => {
    if (!active.current) return;
    active.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    const d = e.clientY - startY.current;
    const elapsed = Math.max(1, performance.now() - startT.current);
    const velocity = d / elapsed;
    if (d > 110 || (d > 30 && velocity > 0.55)) {
      triggerDismiss();
    } else {
      setDragging(false);
      setDy(0);
    }
  };

  const bindScrollArea = {
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      if (typeof window === "undefined" || window.innerWidth >= maxWidth) return;
      if ((e.target as HTMLElement).closest("textarea, select, input[type='range']")) return;
      if (e.currentTarget.scrollTop <= 0 && e.touches.length === 1) {
        scrollPullActive.current = true;
        crossedThreshold.current = false;
        scrollStartY.current = e.touches[0].clientY;
        scrollStartT.current = performance.now();
      }
    },
    onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
      if (!scrollPullActive.current || e.touches.length !== 1) return;
      const d = e.touches[0].clientY - scrollStartY.current;
      if (d > 0 && e.currentTarget.scrollTop <= 0) {
        if (!dragging) {
          setDragging(true);
          haptics.selection();
        }
        updatePull(d);
      } else if (d < -6) {
        scrollPullActive.current = false;
        if (dragging) {
          setDragging(false);
          setDy(0);
        }
      }
    },
    onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
      if (!scrollPullActive.current) return;
      scrollPullActive.current = false;
      const touch = e.changedTouches[0];
      if (!touch) {
        setDragging(false);
        setDy(0);
        return;
      }
      const d = touch.clientY - scrollStartY.current;
      const elapsed = Math.max(1, performance.now() - scrollStartT.current);
      const velocity = d / elapsed;
      if (d > 110 || (d > 35 && velocity > 0.55)) {
        triggerDismiss();
      } else {
        setDragging(false);
        setDy(0);
      }
    },
    onTouchCancel: () => {
      scrollPullActive.current = false;
      setDragging(false);
      setDy(0);
    },
  };

  const sheetStyle: React.CSSProperties | undefined = dismissing
    ? { transform: "translate3d(0, 100%, 0)", transition: "transform 220ms cubic-bezier(0.16, 1, 0.3, 1)" }
    : dragging
    ? { transform: `translate3d(0, ${dy}px, 0)`, transition: "none" }
    : undefined;

  return { bind, bindScrollArea, sheetStyle };
}
