"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

interface MobilePageTransitionProps {
  children: React.ReactNode;
}

/**
 * Butter-Smooth 120Hz Hardware-Accelerated Page Transition
 *
 * Eliminates dual-tree DOM cloning, unmount freezes, and layout reflow jank.
 * Mounts the active route immediately with an ultra-light GPU spring glide
 * (transform3d + opacity) while managing instant top-scroll and smooth hash jumps.
 */
export default function MobilePageTransition({ children }: MobilePageTransitionProps) {
  const pathname = usePathname();
  const prevPathRef = useRef<string>(pathname);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (pathname !== prevPathRef.current) {
      prevPathRef.current = pathname;

      // Handle hash anchor jumps vs full page navigation
      const hash = window.location.hash;
      if (hash) {
        requestAnimationFrame(() => {
          try {
            const el = document.querySelector(hash);
            if (el) {
              el.scrollIntoView({ behavior: "smooth", block: "start" });
              return;
            }
          } catch {
            // silent fallback
          }
        });
      } else {
        // Clean instant reset to top before enter animation glides in
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    }
  }, [pathname]);

  return (
    <div
      key={pathname}
      className="bds-page-enter w-full"
      style={{
        willChange: "transform, opacity",
      }}
    >
      {children}
    </div>
  );
}
