"use client";

import React, { useRef, useState } from "react";

/**
 * Swipe-down-to-dismiss for bottom sheets (mobile only, < 640px).
 * Bind `bind` to the drag zone (grab handle / header) and spread `sheetStyle`
 * onto the sheet panel. Releasing past the threshold (or flicking) closes it.
 */
export function useSheetSwipe(onClose: () => void) {
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef(0);
  const startT = useRef(0);
  const active = useRef(false);

  const bind = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (typeof window === "undefined" || window.innerWidth >= 640) return;
      if ((e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
      active.current = true;
      startY.current = e.clientY;
      startT.current = performance.now();
      setDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!active.current) return;
      const d = e.clientY - startY.current;
      // Rubber-band when pulling upward
      setDy(d > 0 ? d : d * 0.15);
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
    const velocity = d / elapsed; // px per ms
    setDragging(false);
    setDy(0);
    if (d > 110 || (d > 30 && velocity > 0.55)) {
      onClose();
    }
  };

  const sheetStyle: React.CSSProperties | undefined = dragging
    ? { transform: `translate3d(0, ${dy}px, 0)`, transition: "none" }
    : undefined;

  return { bind, sheetStyle };
}
