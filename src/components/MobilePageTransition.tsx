"use client";

import React, { useRef } from "react";
import { usePathname } from "next/navigation";

interface MobilePageTransitionProps {
  children: React.ReactNode;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

/**
 * Effortless, zero-jank route transition across mobile, tablet, and PC.
 * Runs in useLayoutEffect before first paint (no 1-frame flash, no forced reflow),
 * resets scroll instantly without fighting `scroll-behavior: smooth`, and
 * releases its GPU layer immediately after 185ms.
 */
export default function MobilePageTransition({ children }: MobilePageTransitionProps) {
  const pathname = usePathname();
  const prevPathRef = useRef<string>(pathname);
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<Animation | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname === prevPathRef.current) return;
    prevPathRef.current = pathname;

    let pendingHash = window.location.hash;
    if (!pendingHash) {
      try {
        pendingHash = sessionStorage.getItem("bds:scrollToHash") || "";
      } catch {}
    }
    if (pendingHash) {
      requestAnimationFrame(() => {
        try {
          const target = document.querySelector(pendingHash);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch {}
      });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }

    const el = containerRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    animRef.current?.cancel();
    if (typeof el.animate === "function") {
      animRef.current = el.animate(
        [
          { opacity: 0.86, transform: "translate3d(0, 3px, 0)" },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        {
          duration: 185,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        }
      );
    }
  }, [pathname]);

  return (
    <div ref={containerRef} className="w-full">
      {children}
    </div>
  );
}
