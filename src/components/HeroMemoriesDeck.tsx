"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { getImageProps } from "next/image";
import { HERO_MEMORIES, type HeroMemoryItem } from "@/content/heroMemories";
import { canOptimizeWithNextImage } from "@/lib/imageOptimization";
import { haptics } from "@/lib/haptics";
import { ChevronLeft, ChevronRight } from "lucide-react";

const FALLBACK_ACCENTS: [number, number, number][] = [
  [67, 116, 218],  // BDS Royal Blue
  [16, 185, 129],  // Emerald
  [139, 92, 246],  // Violet
  [245, 158, 11],  // Amber Gold
  [14, 165, 233],  // Sky Cyan
  [244, 63, 94],   // Crimson Rose
];

function hashAccent(key: string): [number, number, number] {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return FALLBACK_ACCENTS[Math.abs(h) % FALLBACK_ACCENTS.length];
}

function sampleDominantRgb(img: HTMLImageElement, fallbackKey: string): [number, number, number] {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return hashAccent(fallbackKey);
    ctx.drawImage(img, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    let bestScore = -1;
    let bestRgb: [number, number, number] = hashAccent(fallbackKey);
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const lum = (r + g + b) / 3;
      if (lum < 28 || lum > 235) continue;
      const score = sat * 2.2 + (1 - Math.abs(lum - 128) / 128);
      if (score > bestScore) {
        bestScore = score;
        bestRgb = [r, g, b];
      }
    }
    return bestRgb;
  } catch {
    return hashAccent(fallbackKey);
  }
}

const FAN_SLOTS = [
  { tx: 0, ty: 0, rz: 0, scale: 1, blur: 0, opacity: 1 },
  { tx: 18, ty: -6, rz: 3.2, scale: 0.945, blur: 0.9, opacity: 0.88 },
  { tx: 32, ty: -10, rz: 6.0, scale: 0.89, blur: 1.8, opacity: 0.72 },
  { tx: -14, ty: -4, rz: -2.8, scale: 0.84, blur: 2.6, opacity: 0.54 },
];

interface HeroMemoriesDeckProps {
  memories?: HeroMemoryItem[];
  className?: string;
}

function HeroMemoriesDeck({
  memories = HERO_MEMORIES,
  className = "",
}: HeroMemoriesDeckProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [topLoaded, setTopLoaded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [flipState, setFlipState] = useState<{
    phase: "out" | "tuck";
    dir: -1 | 1;
    y: number;
  } | null>(null);
  const [accents, setAccents] = useState<Record<string, [number, number, number]>>({});

  const downRef = useRef(false);
  const lockedRef = useRef<"x" | "y" | null>(null);
  const startRef = useRef({ x: 0, y: 0, t: 0 });
  const dragValRef = useRef({ x: 0, y: 0 });
  const tiltValRef = useRef({ rx: 0, ry: 0, px: 50, py: 50 });
  const rafRef = useRef<number | null>(null);
  const tiltRafRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  const topCardRef = useRef<HTMLDivElement | null>(null);
  const topImgRef = useRef<HTMLImageElement | null>(null);
  const nextCardRef = useRef<HTMLDivElement | null>(null);
  const grainRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);

  const total = memories.length;

  const triggerStep = useCallback(
    (dir: -1 | 1, exitY = 0) => {
      if (flipState || total <= 1) return;
      if (dir === -1) {
        haptics.medium();
      } else {
        haptics.light();
      }
      const clampedY = Math.max(-120, Math.min(100, exitY));
      setFlipState({ phase: "out", dir, y: clampedY });

      setTimeout(() => {
        setFlipState({ phase: "tuck", dir, y: clampedY });
        setTimeout(() => {
          setActiveIndex((prev) => (prev + 1) % total);
          setFlipState(null);
          dragValRef.current = { x: 0, y: 0 };
        }, 240);
      }, 220);
    },
    [flipState, total]
  );

  const stepPrev = useCallback(() => {
    if (flipState || total <= 1) return;
    haptics.light();
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [flipState, total]);

  // Preload next optimized stacked card only once the user starts flipping (never raw duplicate preloads on cold load)
  useEffect(() => {
    if (typeof window === "undefined" || total <= 4 || activeIndex === 0) return;
    const next = memories[(activeIndex + 4) % total];
    if (!next?.src) return;
    const preloadSrc = canOptimizeWithNextImage(next.src)
      ? getImageProps({
          src: next.src,
          alt: next.alt,
          width: 900,
          height: 1200,
          quality: 75,
          sizes: "360px",
        }).props.src
      : next.src;
    if (preloadSrc) {
      const img = new window.Image();
      img.src = preloadSrc;
    }
  }, [activeIndex, memories, total]);

  useEffect(() => {
    if (total > 0 && activeIndex >= total) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  useEffect(() => {
    if (typeof window === "undefined" || total === 0) return;
    const t = setTimeout(() => {
      (window as Window & { __bdsSliderReadyPath?: string }).__bdsSliderReadyPath =
        window.location.pathname.replace(/\/$/, "") || "/";
      window.dispatchEvent(new Event("bds:slider-ready"));
    }, 180);
    return () => clearTimeout(t);
  }, [total]);

  useEffect(() => {
    const topImg = topImgRef.current;
    if (topImg && topImg.complete && topImg.naturalWidth > 0) {
      if (!topLoaded) setTopLoaded(true);
      const activeItem = memories[activeIndex] || memories[0];
      if (activeItem && !accents[activeItem.id]) {
        const rgb = sampleDominantRgb(topImg, activeItem.id);
        setAccents((prev) => (prev[activeItem.id] ? prev : { ...prev, [activeItem.id]: rgb }));
      }
    }
    if (topLoaded) return;
    const t = setTimeout(() => setTopLoaded(true), 500);
    return () => clearTimeout(t);
  }, [topLoaded, activeIndex, memories, accents]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (tiltRafRef.current !== null) cancelAnimationFrame(tiltRafRef.current);
    };
  }, []);

  if (total === 0) return null;

  const applyDragFrame = () => {
    rafRef.current = null;
    const { x: dx, y: dy } = dragValRef.current;
    const progress = Math.min(1, Math.abs(dx) / 140);
    const topEl = topCardRef.current;
    if (topEl) {
      const yaw = Math.max(-14, Math.min(14, dx * 0.04));
      const scale = 1 + progress * 0.055;
      topEl.style.transform = `translate3d(${dx}px, ${dy * 0.42}px, 0) rotateZ(${dx * 0.042}deg) rotateY(${yaw}deg) scale(${scale.toFixed(4)})`;
    }
    if (grainRef.current) {
      const ratio = Math.min(1, Math.abs(dx) / 150);
      grainRef.current.style.opacity = String(ratio * 0.72);
    }
    if (nextCardRef.current) {
      const s = FAN_SLOTS[1];
      const t = 1 - progress;
      nextCardRef.current.style.transform = `translate3d(${(s.tx * t).toFixed(1)}px, ${(s.ty * t).toFixed(1)}px, 0) rotateZ(${(s.rz * t).toFixed(2)}deg) scale(${(1 - (1 - s.scale) * t).toFixed(4)})`;
      nextCardRef.current.style.opacity = String(s.opacity + (1 - s.opacity) * progress);
    }
  };

  const applyTiltFrame = () => {
    tiltRafRef.current = null;
    if (isDragging || flipState) return;
    const { rx, ry, px, py } = tiltValRef.current;
    if (topCardRef.current) {
      topCardRef.current.style.transform = `translate3d(0, 0, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(1.015)`;
    }
    if (sheenRef.current) {
      sheenRef.current.style.background = `radial-gradient(circle at ${px.toFixed(1)}% ${py.toFixed(1)}%, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.08) 38%, transparent 72%)`;
      sheenRef.current.style.opacity = "0.9";
    }
  };

  const resetDomTransforms = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (tiltRafRef.current !== null) {
      cancelAnimationFrame(tiltRafRef.current);
      tiltRafRef.current = null;
    }
    dragValRef.current = { x: 0, y: 0 };
    if (topCardRef.current) {
      topCardRef.current.style.transform = "translate3d(0, 0, 0) rotateX(0deg) rotateY(0deg) rotateZ(0deg) scale(1)";
      topCardRef.current.style.opacity = "1";
    }
    if (grainRef.current) {
      grainRef.current.style.opacity = "0";
    }
    if (sheenRef.current) {
      sheenRef.current.style.opacity = "0.65";
      sheenRef.current.style.background =
        "linear-gradient(125deg, rgba(255,255,255,0.22) 0%, transparent 45%, rgba(255,255,255,0.10) 100%)";
    }
    if (nextCardRef.current) {
      const s = FAN_SLOTS[1];
      nextCardRef.current.style.transform = `translate3d(${s.tx}px, ${s.ty}px, 0) rotateZ(${s.rz}deg) scale(${s.scale})`;
      nextCardRef.current.style.opacity = String(s.opacity);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (flipState || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    downRef.current = true;
    lockedRef.current = null;
    dragValRef.current = { x: 0, y: 0 };
    startRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (flipState) return;

    if (!downRef.current) {
      if (e.pointerType === "touch") return;
      // Magnetic 3D cursor tilt on hover
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      tiltValRef.current = {
        rx: (0.5 - ny) * 11,
        ry: (nx - 0.5) * 15,
        px: nx * 100,
        py: ny * 100,
      };
      if (tiltRafRef.current === null) {
        tiltRafRef.current = requestAnimationFrame(applyTiltFrame);
      }
      return;
    }

    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;

    if (!lockedRef.current) {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 0.55) {
        lockedRef.current = "x";
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      } else if (Math.abs(dy) > 12) {
        lockedRef.current = "y";
        downRef.current = false;
        return;
      }
    }

    if (lockedRef.current === "x") {
      dragValRef.current = { x: dx, y: dy };
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(applyDragFrame);
      }
    }
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!downRef.current) return;
    downRef.current = false;
    if (lockedRef.current === "x") {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      const dx = e.clientX - startRef.current.x;
      const dy = e.clientY - startRef.current.y;
      const dt = Math.max(1, performance.now() - startRef.current.t);
      const velocity = Math.abs(dx) / dt;
      setIsDragging(false);
      lockedRef.current = null;

      if (Math.abs(dx) > 55 || (Math.abs(dx) > 20 && velocity > 0.32)) {
        triggerStep(dx > 0 ? 1 : -1, dy * 1.1);
      } else {
        resetDomTransforms();
      }
    } else {
      setIsDragging(false);
      lockedRef.current = null;
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (flipState || total <= 1) return;
    if (Math.abs(e.deltaX) > 28 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      const now = performance.now();
      if (now - wheelLockRef.current < 520) return;
      wheelLockRef.current = now;
      triggerStep(e.deltaX > 0 ? -1 : 1, 0);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      triggerStep(-1, -12);
    }
  };

  const visibleCount = Math.min(4, total);
  const activeItem = memories[activeIndex] || memories[0];
  const [activeR, activeG, activeB] = accents[activeItem.id] || hashAccent(activeItem.id);

  return (
    <div
      className={`relative w-[clamp(220px,62vw,275px)] sm:w-[clamp(270px,38vw,320px)] lg:w-[clamp(295px,43vh,390px)] xl:w-[clamp(315px,46vh,420px)] mx-auto -translate-x-2 sm:-translate-x-2.5 lg:translate-x-0 select-none flex flex-col items-center lg:gap-4 group/crest focus:outline-none ${className}`}
      onMouseLeave={() => {
        if (!isDragging && !flipState) resetDomTransforms();
      }}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="BDS Organizational Memories Photo Stack"
    >
      {/* 1. Dual-Layer Dynamic Dominant-Color Ambient Halo */}
      <div
        aria-hidden="true"
        className="absolute -inset-10 sm:-inset-14 lg:-inset-16 rounded-full blur-[80px] saturate-[210%] opacity-55 dark:opacity-70 pointer-events-none transition-all duration-700 -z-10"
        style={{
          background: `radial-gradient(circle at 50% 45%, rgba(${activeR}, ${activeG}, ${activeB}, 0.48) 0%, rgba(${activeR}, ${activeG}, ${activeB}, 0.16) 55%, transparent 78%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="absolute -inset-6 rounded-full blur-[36px] saturate-[190%] opacity-40 dark:opacity-55 pointer-events-none transition-all duration-700 -z-10"
        style={{
          background: `radial-gradient(circle at 50% 50%, rgba(${activeR}, ${activeG}, ${activeB}, 0.36) 0%, transparent 72%)`,
        }}
      />

      {/* 2. Whisper-Soft Concentric Water-Ripple & Orbital Heritage Linework */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none flex items-center justify-center z-0 overflow-visible opacity-[0.055] group-hover/crest:opacity-[0.13] transition-opacity duration-700"
      >
        <div className="absolute w-[200px] h-[200px] sm:w-[240px] sm:h-[240px] lg:w-[260px] lg:h-[260px] xl:w-[320px] xl:h-[320px] rounded-full border border-[#4374DA]/35 dark:border-[#96CCDE]/35 animate-water-ripple-1" />
        <div className="absolute w-[255px] h-[255px] sm:w-[300px] sm:h-[300px] lg:w-[330px] lg:h-[330px] xl:w-[390px] xl:h-[390px] rounded-full border border-[#96CCDE]/35 dark:border-[#96CCDE]/30 animate-water-ripple-2" />
        <div className="absolute w-[310px] h-[310px] sm:w-[360px] sm:h-[360px] lg:w-[400px] lg:h-[400px] xl:w-[460px] xl:h-[460px] rounded-full border border-[#006A4E]/25 dark:border-[#96CCDE]/25 animate-water-ripple-3" />

        <svg
          viewBox="0 0 540 540"
          fill="none"
          className="w-[320px] h-[320px] sm:w-[385px] sm:h-[385px] lg:w-[430px] lg:h-[430px] xl:w-[490px] xl:h-[490px] text-[#4374DA]/[0.35] dark:text-[#96CCDE]/[0.35]"
        >
          <circle cx="270" cy="270" r="235" stroke="currentColor" strokeWidth="0.65" strokeDasharray="4 8" opacity="0.55" />
          <circle cx="270" cy="270" r="195" stroke="currentColor" strokeWidth="0.8" opacity="0.7" />
          <circle cx="270" cy="270" r="150" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 5" opacity="0.5" />
          <path
            d="M 40 390 C 160 365, 220 205, 320 235 C 420 265, 480 175, 520 115"
            stroke="currentColor"
            strokeWidth="0.85"
            strokeDasharray="6 8"
            opacity="0.6"
          />
        </svg>
      </div>

      {/* 3. 3D Arc-Flip & Tuck-to-Back 3:4 Card Stack */}
      <div
        className="relative w-full aspect-[3/4] z-10"
        style={{ perspective: "1300px" }}
      >
        {Array.from({ length: visibleCount })
          .map((_, idx) => visibleCount - 1 - idx)
          .map((depth) => {
            const itemIndex = (activeIndex + depth) % total;
            const item = memories[itemIndex];
            const isTop = depth === 0;
            const isSecond = depth === 1;

            const slot = FAN_SLOTS[Math.min(depth, FAN_SLOTS.length - 1)];
            let transform = `translate3d(${slot.tx}px, ${slot.ty}px, 0) rotateZ(${slot.rz}deg) scale(${slot.scale})`;
            let opacity = slot.opacity;
            let blurPx = slot.blur;
            let zIndex = visibleCount - depth;

            if (isTop && flipState) {
              if (flipState.phase === "out") {
                transform = `translate3d(${flipState.dir * 270}px, -22px, 60px) rotateY(${-flipState.dir * 32}deg) rotateZ(${flipState.dir * 13}deg) scale(1.06)`;
                opacity = 0.9;
                blurPx = 3.5;
                zIndex = visibleCount + 2;
              } else {
                // Phase 2: Tuck cleanly behind the deck
                transform = `translate3d(26px, -10px, -80px) rotateY(0deg) rotateZ(5.5deg) scale(0.84)`;
                opacity = 0.55;
                blurPx = 2.4;
                zIndex = 0;
              }
            } else if (!isTop && flipState) {
              const promotedSlot = FAN_SLOTS[Math.max(0, depth - 1)];
              transform = `translate3d(${promotedSlot.tx}px, ${promotedSlot.ty}px, 0) rotateZ(${promotedSlot.rz}deg) scale(${promotedSlot.scale})`;
              opacity = promotedSlot.opacity;
              blurPx = promotedSlot.blur;
            }

            const [ar, ag, ab] = accents[item.id] || hashAccent(item.id);
            const cardShadow = isTop
              ? `0 28px 60px -12px rgba(${ar}, ${ag}, ${ab}, 0.44), 0 12px 26px -8px rgba(${ar}, ${ag}, ${ab}, 0.24), inset 0 1.5px 1px rgba(255,255,255,0.5), inset 0 -1px 2px rgba(0,0,0,0.3)`
              : `0 16px 34px -12px rgba(${ar}, ${ag}, ${ab}, 0.28), 0 8px 20px -10px rgba(11, 37, 69, 0.22)`;

            return (
              <div
                key={item.id}
                ref={isTop ? topCardRef : isSecond ? nextCardRef : undefined}
                onPointerDown={isTop ? onPointerDown : undefined}
                onPointerMove={isTop ? onPointerMove : undefined}
                onPointerUp={isTop ? onPointerEnd : undefined}
                onPointerCancel={isTop ? onPointerEnd : undefined}
                style={{
                  zIndex,
                  transform,
                  opacity,
                  filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : "none",
                  borderColor: `rgba(${ar}, ${ag}, ${ab}, ${isTop ? 0.46 : 0.24})`,
                  boxShadow: cardShadow,
                  transition:
                    isTop && isDragging
                      ? "none"
                      : flipState?.phase === "out"
                      ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, filter 220ms ease"
                      : flipState?.phase === "tuck"
                      ? "transform 260ms cubic-bezier(0.34, 1.48, 0.64, 1), opacity 240ms ease, filter 240ms ease"
                      : "transform 440ms cubic-bezier(0.34, 1.48, 0.64, 1), opacity 280ms ease, filter 280ms ease, box-shadow 360ms ease",
                  touchAction: isTop ? "pan-y" : "none",
                  pointerEvents: isTop && !flipState ? "auto" : "none",
                  transformOrigin: "center center",
                  willChange: "transform, opacity",
                }}
                className={`absolute inset-0 rounded-[28px] sm:rounded-[34px] lg:rounded-[38px] overflow-hidden border border-white/40 dark:border-white/15 ring-1 ring-inset ring-white/40 dark:ring-white/20 bg-slate-900 ${
                  isTop ? "cursor-grab active:cursor-grabbing" : ""
                }`}
              >
                {(isTop || topLoaded) && (
                  <picture className="block w-full h-full">
                    <source
                      media="(max-width: 1023px)"
                      srcSet="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      ref={isTop ? topImgRef : undefined}
                      {...(canOptimizeWithNextImage(item.src)
                        ? getImageProps({
                            src: item.src,
                            alt: item.alt,
                            width: 900,
                            height: 1200,
                            quality: 75,
                            sizes: isTop ? "(min-width: 1280px) 420px, 390px" : "360px",
                          }).props
                        : { src: item.src, alt: item.alt })}
                      draggable={false}
                      loading="eager"
                      fetchPriority={isTop ? "high" : "low"}
                      decoding="async"
                      onLoad={(e) => {
                        if (isTop) setTopLoaded(true);
                        if (!accents[item.id]) {
                          const rgb = sampleDominantRgb(e.currentTarget, item.id);
                          setAccents((prev) => ({ ...prev, [item.id]: rgb }));
                        }
                      }}
                      className="w-full h-full object-cover select-none pointer-events-none"
                    />
                  </picture>
                )}

                {/* Soft Inner Edge Chromatic Bleed */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none z-10 rounded-[28px] sm:rounded-[34px] lg:rounded-[38px]"
                  style={{
                    boxShadow: `inset 0 0 28px rgba(${ar}, ${ag}, ${ab}, 0.20)`,
                  }}
                />

                {/* Dynamic Curved Dome Specular Highlight */}
                <div
                  ref={isTop ? sheenRef : undefined}
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none z-10 transition-opacity duration-200"
                  style={{
                    opacity: isTop ? 0.65 : 0.35,
                    background:
                      "linear-gradient(125deg, rgba(255,255,255,0.22) 0%, transparent 45%, rgba(255,255,255,0.10) 100%)",
                  }}
                />

                {/* Gradual Swipe Grain Overlay */}
                <div
                  ref={isTop ? grainRef : undefined}
                  aria-hidden="true"
                  className="absolute inset-0 bg-grainy-noise pointer-events-none z-20 transition-opacity duration-150"
                  style={{ opacity: isTop && flipState?.phase === "out" ? 0.72 : 0 }}
                />
              </div>
            );
          })}
      </div>

      {/* 4. Minimal Left & Right Liquid-Glass Controls Only (Desktop) */}
      <div className="w-full hidden lg:flex items-center justify-center gap-4 z-20">
        <button
          type="button"
          onClick={stepPrev}
          disabled={total <= 1}
          aria-label="Previous memory"
          className="w-10 h-10 shrink-0 rounded-full glass-surface-subtle bg-white/90 dark:bg-white/10 border border-slate-200/90 dark:border-white/15 flex items-center justify-center text-[#0B2545] dark:text-slate-100 hover:border-[#4374DA]/50 dark:hover:border-[#96CCDE]/50 active:scale-95 transition disabled:opacity-40 cursor-pointer shadow-xs"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => triggerStep(-1, -12)}
          disabled={total <= 1}
          aria-label="Next memory"
          className="w-10 h-10 shrink-0 rounded-full glass-surface-subtle bg-white/90 dark:bg-white/10 border border-slate-200/90 dark:border-white/15 flex items-center justify-center text-[#0B2545] dark:text-slate-100 hover:border-[#4374DA]/50 dark:hover:border-[#96CCDE]/50 active:scale-95 transition disabled:opacity-40 cursor-pointer shadow-xs"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default React.memo(HeroMemoriesDeck);
