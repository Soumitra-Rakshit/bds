"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Scroll-linked progressive blur beneath the header. Everything (text, icons,
 * buttons, cards, images) softly blurs as it slides under the header, and
 * clears as it scrolls back out. Nothing is blurred at scroll position 0.
 */
const mk = (blur: number, solid: number, end: number) => ({
  blur,
  mask: `linear-gradient(to bottom, #000 0%, #000 ${solid}%, transparent ${end}%)`,
});
const FULL_LAYERS = [mk(1, 70, 100), mk(2, 55, 86), mk(4, 40, 72), mk(7, 28, 56), mk(12, 16, 40)];
const LITE_LAYERS = [mk(2, 60, 92), mk(7, 24, 54)];

export default function ScrollHeaderBlur() {
  const ref = useRef<HTMLDivElement>(null);
  const [isLite, setIsLite] = useState(false);

  useEffect(() => {
    setIsLite(document.documentElement.dataset.perfTier === "lite");
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const y = window.scrollY || 0;
      const t = Math.max(0, Math.min(1, (y - 6) / 70));
      el.style.setProperty("--sb", String(t * t * (3 - 2 * t)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 right-0 z-30 h-[168px] lg:h-[136px]"
      style={{ ["--sb" as string]: 0 } as React.CSSProperties}
    >
      {(isLite ? LITE_LAYERS : FULL_LAYERS).map((l, i) => (
        <div
          key={i}
          className="absolute inset-0"
          style={{
            backdropFilter: `blur(${l.blur}px)`,
            WebkitBackdropFilter: `blur(${l.blur}px)`,
            opacity: "var(--sb)",
            maskImage: l.mask,
            WebkitMaskImage: l.mask,
          }}
        />
      ))}
    </div>
  );
}
