"use client";

import React, { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";

// Normalized order for official BDS routes to accurately compute slide direction
const ROUTE_ORDER: Record<string, number> = {
  "/": 0,
  "/#about": 0.5,
  "/events": 1,
  "/tournaments": 2,
  "/notices": 3,
  "/leadership": 4,
  "/resources": 5,
  "/contact": 6,
};

interface MobilePageTransitionProps {
  children: React.ReactNode;
}

export default function MobilePageTransition({ children }: MobilePageTransitionProps) {
  const pathname = usePathname();

  const [displayedChildren, setDisplayedChildren] = useState<React.ReactNode>(children);
  const [outgoingChildren, setOutgoingChildren] = useState<React.ReactNode | null>(null);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);

  const prevPathRef = useRef<string>(pathname);
  const historyIdxRef = useRef<number>(0);
  const scrollPositionsRef = useRef<Map<string, number>>(new Map());
  const transitionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isPopStateRef = useRef<boolean>(false);

  // Initialize and track browser history stack index for back/forward swipe support
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const state = window.history.state || {};
      if (typeof state.__bds_history_idx === "number") {
        historyIdxRef.current = state.__bds_history_idx;
      } else {
        historyIdxRef.current = 0;
        window.history.replaceState({ ...state, __bds_history_idx: 0 }, "");
      }
    } catch {
      // Ignore security errors in strict sandboxes
    }

    const handlePopState = (e: PopStateEvent) => {
      isPopStateRef.current = true;
      const nextIdx = e.state?.__bds_history_idx;
      if (typeof nextIdx === "number") {
        if (nextIdx < historyIdxRef.current) {
          setDirection("backward");
        } else if (nextIdx > historyIdxRef.current) {
          setDirection("forward");
        }
        historyIdxRef.current = nextIdx;
      } else {
        // Fallback to route order comparison
        setDirection("backward");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    // If the path hasn't changed (e.g. initial mount or internal state update), just update children
    if (pathname === prevPathRef.current) {
      setDisplayedChildren(children);
      return;
    }

    const oldPath = prevPathRef.current;
    const newPath = pathname;

    // Check viewport: mobile/tablet (< 1024px) vs desktop (>= 1024px)
    const isMobile = typeof window !== "undefined" && window.innerWidth < 1024;

    if (!isMobile) {
      // Desktop: preserve instant navigation without mobile transition
      prevPathRef.current = newPath;
      setDisplayedChildren(children);
      setOutgoingChildren(null);
      setIsTransitioning(false);
      return;
    }

    // Determine direction
    let detectedDirection: "forward" | "backward" = "forward";

    if (isPopStateRef.current) {
      // Direction already computed by popstate listener
      detectedDirection = direction;
      isPopStateRef.current = false;
    } else {
      const oldOrder = ROUTE_ORDER[oldPath];
      const newOrder = ROUTE_ORDER[newPath];

      if (typeof oldOrder === "number" && typeof newOrder === "number") {
        detectedDirection = newOrder >= oldOrder ? "forward" : "backward";
      } else {
        detectedDirection = "forward";
      }

      // Increment history index for forward pushes
      const nextIdx = historyIdxRef.current + 1;
      historyIdxRef.current = nextIdx;
      try {
        const state = window.history.state || {};
        window.history.replaceState({ ...state, __bds_history_idx: nextIdx }, "");
      } catch {
        // Ignore
      }
    }

    setDirection(detectedDirection);
    setOutgoingChildren(displayedChildren);
    setDisplayedChildren(children);
    setIsTransitioning(true);

    // Manage scroll positions: save old, restore on backward, reset on forward
    if (typeof window !== "undefined") {
      scrollPositionsRef.current.set(oldPath, window.scrollY);

      if (detectedDirection === "forward") {
        if (!window.location.hash) {
          window.scrollTo({ top: 0, behavior: "instant" });
        }
      } else {
        const targetScroll = scrollPositionsRef.current.get(newPath) ?? 0;
        window.scrollTo({ top: targetScroll, behavior: "instant" });
      }
    }

    prevPathRef.current = newPath;

    // Clean up outgoing view after transition completes (280ms)
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = setTimeout(() => {
      setOutgoingChildren(null);
      setIsTransitioning(false);
    }, 280);

    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, [pathname, children, direction, displayedChildren]);

  return (
    <div className="mobile-route-container relative w-full">
      {/* Outgoing View (fades out with subtle horizontal shift) */}
      {isTransitioning && outgoingChildren && (
        <div
          aria-hidden="true"
          className={`mobile-route-exit-${direction} absolute top-0 left-0 right-0 pointer-events-none z-0`}
        >
          {outgoingChildren}
        </div>
      )}

      {/* Incoming View (smooth fade-in with directional slide & scale) */}
      <div
        key={pathname}
        className={`relative z-10 ${
          isTransitioning ? `mobile-route-enter-${direction}` : ""
        }`}
      >
        {displayedChildren}
      </div>
    </div>
  );
}
