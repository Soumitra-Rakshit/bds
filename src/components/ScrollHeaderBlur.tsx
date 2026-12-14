"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Scroll-linked progressive blur beneath the header. Everything (text, icons,
 * buttons, cards, images) softly blurs as it slides under the header, and
 * clears as it scrolls back out. Nothing is blurred at scroll position 0.
 */
const mk = (blur: number, solid: number, end: number, saturate: number) => ({
  blur,
  saturate,
  mask: `linear-gradient(to bottom, #000 0%, #000 ${solid}%, transparent ${end}%)`,
});
const FULL_LAYERS = [
  mk(4, 52, 98, 145),
  mk(14, 24, 68, 180),
];
const LITE_LAYERS = [mk(10, 42, 92, 145)];

export default function ScrollHeaderBlur() {
  const ref = useRef<HTMLDivElement>(null);
  const lastValueRef = useRef<string>("");
  const [isLite, setIsLite] = useState(false);

  useEffect(() => {
    const check = () => {
      const mobile = window.matchMedia("(max-width: 1023px)").matches;
      setIsLite(mobile || document.documentElement.dataset.perfTier === "lite");
    };
    check();
    window.addEventListener("resize", check, { passive: true });
    window.addEventListener("bds:perf-tier-change", check);
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-perf-tier"],
    });
    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("bds:perf-tier-change", check);
      obs.disconnect();
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const y = window.scrollY || 0;
      const t = Math.max(0, Math.min(1, (y - 6) / 70));
      const next = (t * t * (3 - 2 * t)).toFixed(3);
      if (lastValueRef.current !== next) {
        lastValueRef.current = next;
        el.style.setProperty("--sb", next);
      }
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
      className="pointer-events-none fixed top-0 left-0 right-0 z-30 h-[calc(92px+env(safe-area-inset-top,0px))] lg:h-[96px]"
      style={{ ["--sb" as string]: 0 } as React.CSSProperties}
    >
      {(isLite ? LITE_LAYERS : FULL_LAYERS).map((l, i) => (
        <div
          key={i}
          className="absolute inset-0"
          style={{
            backdropFilter: `blur(${l.blur}px) saturate(${l.saturate}%)`,
            WebkitBackdropFilter: `blur(${l.blur}px) saturate(${l.saturate}%)`,
            opacity: "var(--sb)",
            maskImage: l.mask,
            WebkitMaskImage: l.mask,
            transform: "translateZ(0)",
          }}
        />
      ))}
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#f6fafc]/58 via-[#f6fafc]/18 to-transparent dark:from-[#080E1E]/64 dark:via-[#080E1E]/22 dark:to-transparent"
        style={{ opacity: "var(--sb)" }}
      />
    </div>
  );
}
