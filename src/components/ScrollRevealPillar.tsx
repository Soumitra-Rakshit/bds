"use client";

import React, { useEffect, useRef, useState } from "react";

interface ScrollRevealPillarProps {
  children: React.ReactNode;
  index: number;
  className?: string;
  direction?: "horizontal" | "alternating";
}

/**
 * Landscape left-to-right tree reveal for Core Pillars (default "horizontal"):
 * Pillars glide in left-to-right with blur-to-sharp focus; reverses smoothly on scroll up.
 */
export default function ScrollRevealPillar({
  children,
  index,
  className = "",
  direction = "horizontal",
}: ScrollRevealPillarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setVisible(true);
        } else if (entry.boundingClientRect.top > window.innerHeight * 0.72) {
          setVisible(false);
        }
      },
      { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isEven = index % 2 === 0;
  const hiddenTransform =
    direction === "horizontal"
      ? "translate3d(-24px, 0, 0) scale(0.96)"
      : isEven
      ? "translate3d(-16px, 22px, 0) scale(0.95) rotate(-1.2deg)"
      : "translate3d(16px, 22px, 0) scale(0.95) rotate(1.2deg)";

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: visible ? `${index * 110}ms` : "0ms",
        transform: visible ? "translate3d(0, 0, 0) scale(1) rotate(0deg)" : hiddenTransform,
      }}
      className={`transition-[transform,opacity,filter] duration-[680ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? "opacity-100 blur-0" : "opacity-0 blur-[8px]"
      } ${className}`}
    >
      {children}
    </div>
  );
}
