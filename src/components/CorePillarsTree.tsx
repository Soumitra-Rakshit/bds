"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { haptics } from "@/lib/haptics";

interface PillarItem {
  badgeNum: string;
  number: string;
  title: string;
  description: string;
  borderTopClass: string;
  labelColorClass: string;
  waveColorClass: string;
  wavePath1: string;
  wavePath2: string;
  stackGradientClass: string;
  orbClass: string;
  branchColor: string;
  glowRgb: string;
}

const CORE_PILLARS: PillarItem[] = [
  {
    badgeNum: "01",
    number: "Core Pillar 01",
    title: "Tournament Organisation & Collaboration",
    description:
      "Organising our own debating tournaments while collaborating with educational institutions and debating clubs to plan, coordinate, and deliver successful competitions through shared expertise, resources, and organisational support.",
    borderTopClass: "border-t-[#4374DA]",
    labelColorClass: "text-[#4374DA] dark:text-[#96CCDE]",
    waveColorClass: "text-[#4374DA]/[0.07] dark:text-[#96CCDE]/[0.08]",
    wavePath1: "M0 28 C 90 12, 180 38, 300 18",
    wavePath2: "M0 35 C 110 20, 200 40, 300 26",
    stackGradientClass: "from-[#0B2545] via-[#1B428A] to-[#4374DA]",
    orbClass: "bg-[#96CCDE]/25",
    branchColor: "#4374DA",
    glowRgb: "67, 116, 218",
  },
  {
    badgeNum: "02",
    number: "Core Pillar 02",
    title: "Workshops & Adjudication Training",
    description:
      "Conducting regular speaker bootcamps, novice clinics, motion analysis sessions, and adjudication accreditation seminars for emerging debaters.",
    borderTopClass: "border-t-[#293581] dark:border-t-[#96CCDE]",
    labelColorClass: "text-[#293581] dark:text-[#96CCDE]",
    waveColorClass: "text-[#293581]/[0.07] dark:text-[#96CCDE]/[0.08]",
    wavePath1: "M0 18 C 110 36, 200 10, 300 28",
    wavePath2: "M0 26 C 120 40, 210 18, 300 35",
    stackGradientClass: "from-[#06362F] via-[#0B5D4B] to-[#138A72]",
    orbClass: "bg-[#6EE7B7]/20",
    branchColor: "#138A72",
    glowRgb: "19, 138, 114",
  },
  {
    badgeNum: "03",
    number: "Core Pillar 03",
    title: "Debate Standards & Circuit Development",
    description:
      "Promoting fair adjudication, transparent tabulation, and constructive feedback while adapting international debating best practices to the Bangladeshi context. Working to strengthen local debating standards, encourage a healthy competitive culture, and support the long-term development of the national debate circuit.",
    borderTopClass: "border-t-[#293581] dark:border-t-[#96CCDE]",
    labelColorClass: "text-[#293581] dark:text-[#96CCDE]",
    waveColorClass: "text-[#293581]/[0.07] dark:text-[#96CCDE]/[0.08]",
    wavePath1: "M0 28 C 90 12, 180 38, 300 18",
    wavePath2: "M0 35 C 110 20, 200 40, 300 26",
    stackGradientClass: "from-[#1E1B4B] via-[#312E81] to-[#4F46E5]",
    orbClass: "bg-[#A5B4FC]/25",
    branchColor: "#4F46E5",
    glowRgb: "79, 70, 229",
  },
  {
    badgeNum: "04",
    number: "Core Pillar 04",
    title: "Inclusive Debating Culture",
    description:
      "Promoting diverse debating formats, including Asian Parliamentary (AP), British Parliamentary (BP), Australs, and Traditional formats, in both Bangla and English. We strive to make these formats accessible and relevant to students across Bangladesh by embracing local perspectives, linguistic diversity, and the realities of our debating community.",
    borderTopClass: "border-t-[#4374DA]",
    labelColorClass: "text-[#4374DA] dark:text-[#96CCDE]",
    waveColorClass: "text-[#4374DA]/[0.07] dark:text-[#96CCDE]/[0.08]",
    wavePath1: "M0 18 C 110 36, 200 10, 300 28",
    wavePath2: "M0 26 C 120 40, 210 18, 300 35",
    stackGradientClass: "from-[#0C2D48] via-[#145374] to-[#2E8BC0]",
    orbClass: "bg-[#7DD3FC]/25",
    branchColor: "#2E8BC0",
    glowRgb: "46, 139, 192",
  },
];

interface BranchGeometry {
  trunkD: string;
  trunkX: number;
  trunkStemY: number;
  branches: Array<{
    d: string;
    cardCx: number;
    cardTop: number;
  }>;
  width: number;
  height: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export default function CorePillarsTree() {
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [geometry, setGeometry] = useState<BranchGeometry | null>(null);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Mobile & Tablet 3D Right-Peek Swipe Stack state
  const total = CORE_PILLARS.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exiting, setExiting] = useState<{ dir: -1 | 1; y: number; step: -1 | 1 } | null>(null);

  const downRef = useRef(false);
  const lockedRef = useRef<"x" | "y" | null>(null);
  const startRef = useRef({ x: 0, y: 0, t: 0 });

  const triggerStep = (dir: -1 | 1, step: -1 | 1, exitY = 0) => {
    if (exiting || total <= 1) {
      setDrag({ x: 0, y: 0 });
      return;
    }
    haptics.medium();
    setExiting({ dir, step, y: Math.max(-180, Math.min(120, exitY)) });
    setTimeout(() => {
      setActiveIndex((prev) => (prev + step + total) % total);
      setExiting(null);
      setDrag({ x: 0, y: 0 });
    }, 300);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (exiting || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    downRef.current = true;
    lockedRef.current = null;
    startRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!downRef.current || exiting) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;

    if (!lockedRef.current) {
      if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 0.6) {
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
      setDrag({ x: dx, y: dy });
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

      if (dx < -55 || (dx < -22 && velocity > 0.36)) {
        triggerStep(-1, 1, dy * 1.4);
      } else if (dx > 55 || (dx > 22 && velocity > 0.36)) {
        triggerStep(1, -1, dy * 1.4);
      } else {
        setDrag({ x: 0, y: 0 });
      }
    } else {
      setIsDragging(false);
      lockedRef.current = null;
    }
  };

  // Scroll-triggered live progress calculation (drives PC trunk, branches, and cards)
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setScrollProgress(1);
      return;
    }

    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      if (window.innerWidth < 1024) return;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const next = clamp01((vh * 0.9 - rect.top) / (vh * 0.45));
      setScrollProgress((prev) => (Math.abs(prev - next) < 0.004 ? prev : next));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Measure card positions on PC (>= lg) to draw curved tree branches
  useLayoutEffect(() => {
    const computeGeometry = () => {
      if (typeof window !== "undefined" && window.innerWidth < 1024) return;
      const container = containerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      if (cRect.width === 0) return;

      const trunkX = cRect.width / 2;
      const boxes = cardRefs.current
        .slice(0, CORE_PILLARS.length)
        .map((el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            cx: r.left - cRect.left + r.width / 2,
            top: r.top - cRect.top,
          };
        });

      if (boxes.some((b) => !b)) return;
      const validBoxes = boxes as Array<{ cx: number; top: number }>;
      const firstRowTop = Math.min(...validBoxes.map((b) => b.top));
      const trunkStemY = Math.max(18, firstRowTop * 0.42);
      const trunkD = `M ${trunkX.toFixed(1)} 0 L ${trunkX.toFixed(1)} ${trunkStemY.toFixed(1)}`;

      const branches = validBoxes.map((box) => {
        const midY = trunkStemY + (box.top - trunkStemY) * 0.55;
        const d = `M ${trunkX.toFixed(1)} ${trunkStemY.toFixed(1)} C ${trunkX.toFixed(1)} ${midY.toFixed(1)}, ${box.cx.toFixed(1)} ${midY.toFixed(1)}, ${box.cx.toFixed(1)} ${box.top.toFixed(1)}`;
        return {
          d,
          cardCx: box.cx,
          cardTop: box.top,
        };
      });

      setGeometry({
        trunkD,
        trunkX,
        trunkStemY,
        branches,
        width: cRect.width,
        height: cRect.height,
      });
    };

    computeGeometry();
    const raf = requestAnimationFrame(computeGeometry);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(computeGeometry) : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", computeGeometry);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", computeGeometry);
    };
  }, []);

  const trunkProg = clamp01(scrollProgress / 0.25);
  const dragProgress = Math.min(1, Math.abs(drag.x) / 140);

  return (
    <div
      ref={containerRef}
      className="relative lg:pt-16"
      onMouseLeave={() => setHoveredIdx(null)}
    >
      {/* PC Landscape Tree Trunk & Curved Branches (>= lg, matching LeadershipTree) */}
      {geometry && (
        <svg
          width={geometry.width}
          height={geometry.height}
          viewBox={`0 0 ${geometry.width} ${geometry.height}`}
          className="hidden lg:block absolute inset-0 pointer-events-none select-none z-0 overflow-visible"
          aria-hidden="true"
        >
          {/* Central Trunk */}
          <path
            d={geometry.trunkD}
            fill="none"
            pathLength={1}
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            className="text-[#4374DA]/55 dark:text-[#96CCDE]/55"
            style={{
              strokeDasharray: 1,
              strokeDashoffset: 1 - trunkProg,
              opacity: trunkProg > 0.02 ? 0.9 : 0,
            }}
          />

          {/* Root Anchor & Trunk Junction Nodes */}
          <circle
            cx={geometry.trunkX}
            cy={4}
            r={3.5}
            className="fill-[#4374DA] dark:fill-[#96CCDE]"
            style={{
              opacity: trunkProg > 0.05 ? 0.9 : 0,
              transition: "opacity 200ms ease",
            }}
          />
          <circle
            cx={geometry.trunkX}
            cy={geometry.trunkStemY}
            r={4}
            className="fill-[#293581] dark:fill-[#96CCDE]"
            style={{
              opacity: trunkProg > 0.75 ? 0.9 : 0,
              transition: "opacity 220ms ease",
            }}
          />

          {/* 4 Curved Cubic Bézier Branches */}
          {geometry.branches.map((branch, idx) => {
            const branchProg = clamp01((scrollProgress - (0.12 + idx * 0.11)) / 0.34);
            const isHovered = hoveredIdx === idx;
            const isDimmed = hoveredIdx !== null && !isHovered;

            return (
              <g key={`pillar-branch-${idx}`}>
                <path
                  d={branch.d}
                  fill="none"
                  pathLength={1}
                  stroke={isHovered ? "#4374DA" : "currentColor"}
                  strokeWidth={isHovered ? 2.6 : 1.75}
                  strokeLinecap="round"
                  className={
                    isHovered
                      ? "text-[#4374DA] dark:text-[#96CCDE]"
                      : "text-[#4374DA]/45 dark:text-[#96CCDE]/35"
                  }
                  style={{
                    strokeDasharray: 1,
                    strokeDashoffset: 1 - branchProg,
                    opacity: branchProg <= 0.01 ? 0 : isDimmed ? 0.35 : isHovered ? 0.98 : 0.85,
                    transition: "stroke-width 220ms ease, opacity 220ms ease, stroke 220ms ease",
                  }}
                />
                <circle
                  cx={branch.cardCx}
                  cy={branch.cardTop}
                  r={isHovered ? 4 : 3}
                  className={
                    isHovered
                      ? "fill-[#4374DA] dark:fill-[#96CCDE]"
                      : "fill-[#4374DA]/75 dark:fill-[#96CCDE]/75"
                  }
                  style={{
                    opacity: branchProg > 0.85 ? (isDimmed ? 0.45 : 0.95) : 0,
                    transition: "opacity 200ms ease, r 200ms ease",
                  }}
                />
              </g>
            );
          })}
        </svg>
      )}

      {/* Mobile & Tablet (< lg): Full-Width 3D Curvy Gradient Swipe Stack */}
      <div className="lg:hidden w-full space-y-6 select-none">
        <div
          className="relative h-[305px] sm:h-[268px] mb-9 sm:mb-8"
          style={{ perspective: "1100px" }}
        >
          {Array.from({ length: total })
            .map((_, idx) => total - 1 - idx)
            .map((depth) => {
              const itemIndex = (activeIndex + depth) % total;
              const pillar = CORE_PILLARS[itemIndex];
              const isTop = depth === 0;

              let transform = "";
              let opacity = 1;

              if (isTop) {
                if (exiting) {
                  transform = `translate3d(${exiting.dir * 340}px, ${exiting.y}px, 0) rotateZ(${exiting.dir * 10}deg) rotateY(${exiting.dir * 8}deg) scale(0.95)`;
                  opacity = 0;
                } else if (isDragging) {
                  transform = `translate3d(${drag.x}px, ${drag.y * 0.25}px, 0) rotateZ(${drag.x * 0.04}deg) rotateY(${drag.x * 0.035}deg)`;
                  opacity = Math.max(0.38, 1 - Math.abs(drag.x) / 300);
                } else {
                  transform = "translate3d(0, 0, 0) scale(1) rotateY(0deg) rotateZ(0deg)";
                }
              } else {
                const effDepth = Math.max(0, depth - (exiting ? 1 : dragProgress));
                const tx = effDepth * 10;
                const ty = effDepth * 10;
                const scale = 1 - effDepth * 0.045;
                const rotY = -effDepth * 3;
                const rotZ = effDepth * 1.6;
                opacity = Math.max(0.58, 1 - effDepth * 0.13);
                transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale}) rotateY(${rotY}deg) rotateZ(${rotZ}deg)`;
              }

              return (
                <div
                  key={pillar.number}
                  onPointerDown={isTop ? onPointerDown : undefined}
                  onPointerMove={isTop ? onPointerMove : undefined}
                  onPointerUp={isTop ? onPointerEnd : undefined}
                  onPointerCancel={isTop ? onPointerEnd : undefined}
                  onClick={
                    !isTop
                      ? () => {
                          haptics.light();
                          setActiveIndex(itemIndex);
                        }
                      : undefined
                  }
                  style={{
                    zIndex: total - depth,
                    transform,
                    opacity,
                    transition:
                      isTop && isDragging
                        ? "none"
                        : exiting
                        ? "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease"
                        : "transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease",
                    touchAction: isTop ? "pan-y" : "auto",
                    transformOrigin: "left center",
                  }}
                  className={`absolute top-0 inset-x-0 mx-auto w-[93%] sm:w-[95%] h-full rounded-[32px] p-5 sm:p-6 bg-gradient-to-br ${pillar.stackGradientClass} text-white border border-white/25 ring-1 ring-white/15 shadow-[0_18px_42px_-12px_rgba(11,37,69,0.45)] flex flex-col justify-between overflow-hidden ${
                    isTop ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                  }`}
                >
                  {/* Ambient Glow Orb */}
                  <div
                    className={`absolute -top-14 -right-14 w-44 h-44 rounded-full blur-2xl pointer-events-none ${pillar.orbClass}`}
                    aria-hidden="true"
                  />

                  {/* Subtle Watermark Number */}
                  <div
                    className="absolute bottom-3 right-5 font-editorial-en font-bold text-6xl sm:text-7xl text-white/[0.08] pointer-events-none select-none leading-none"
                    aria-hidden="true"
                  >
                    {pillar.badgeNum}
                  </div>

                  {/* Riverine Wave Accent */}
                  <svg
                    className="absolute bottom-0 left-0 right-0 w-full h-12 text-white/15 pointer-events-none select-none"
                    viewBox="0 0 300 40"
                    fill="none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d={pillar.wavePath1} stroke="currentColor" strokeWidth="1.6" />
                    <path d={pillar.wavePath2} stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
                  </svg>

                  {/* Card Content */}
                  <div className="relative z-10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider bg-white/15 border border-white/20 backdrop-blur-md text-white">
                        {pillar.number}
                      </span>
                      <span className="text-[11px] font-semibold text-white/75 tabular-nums">
                        {itemIndex + 1} / {total}
                      </span>
                    </div>

                    <h3 className="font-bold text-lg sm:text-xl font-editorial-en text-white leading-snug tracking-tight">
                      {pillar.title}
                    </h3>

                    <p className="text-xs sm:text-sm text-white/90 font-sans leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Centered Interactive Progress Strip */}
        <div className="flex items-center justify-center pt-3 sm:pt-4">
          <div className="flex items-center gap-1.5">
            {CORE_PILLARS.map((pillar, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={`pill-${pillar.badgeNum}`}
                  type="button"
                  onClick={() => {
                    haptics.light();
                    setActiveIndex(idx);
                  }}
                  aria-label={`Show ${pillar.number}`}
                  className={`h-8 rounded-full text-xs font-bold transition-all duration-300 cursor-pointer flex items-center justify-center ${
                    isActive
                      ? "px-3.5 bg-[#0B2545] dark:bg-[#96CCDE] text-white dark:text-[#080E1E] shadow-sm"
                      : "w-8 bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-300/80 dark:hover:bg-white/20"
                  }`}
                >
                  {pillar.badgeNum}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* PC (>= lg): Landscape Tree Grid driven by Scroll Progress */}
      <div className="hidden lg:grid relative z-10 grid-cols-4 gap-5">
        {CORE_PILLARS.map((pillar, idx) => {
          const cardProg = clamp01((scrollProgress - (0.16 + idx * 0.11)) / 0.34);
          const isHovered = hoveredIdx === idx;
          const isOtherHovered = hoveredIdx !== null && !isHovered;
          const blurPx = (1 - cardProg) * 5;
          const translateY = (1 - cardProg) * 20;
          const scale = 0.95 + cardProg * 0.05;

          return (
            <div
              key={pillar.number}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              onMouseEnter={() => setHoveredIdx(idx)}
              style={{
                opacity: isOtherHovered ? Math.min(cardProg, 0.88) : cardProg,
                transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
                filter: blurPx > 0.15 ? `blur(${blurPx.toFixed(1)}px)` : "none",
              }}
              className="h-full transition-[opacity] duration-200"
            >
              <div
                style={{
                  boxShadow: isHovered
                    ? `0 22px 46px -12px rgba(${pillar.glowRgb}, 0.48), 0 10px 24px -8px rgba(11, 37, 69, 0.28)`
                    : `0 14px 32px -10px rgba(${pillar.glowRgb}, 0.28), 0 8px 20px -8px rgba(11, 37, 69, 0.20)`,
                }}
                className={`h-full rounded-[30px] p-6 flex flex-col justify-between bg-gradient-to-br ${pillar.stackGradientClass} text-white border border-white/25 ring-1 ring-inset ring-white/15 hover:-translate-y-2 hover:scale-[1.015] transition-all duration-300 relative overflow-hidden`}
              >
                {/* Ambient Glow Orb */}
                <div
                  className={`absolute -top-14 -right-14 w-44 h-44 rounded-full blur-2xl pointer-events-none ${pillar.orbClass}`}
                  aria-hidden="true"
                />

                {/* Subtle Watermark Number */}
                <div
                  className="absolute bottom-3 right-5 font-editorial-en font-bold text-6xl text-white/[0.08] pointer-events-none select-none leading-none"
                  aria-hidden="true"
                >
                  {pillar.badgeNum}
                </div>

                {/* Riverine Wave Accent */}
                <svg
                  className="absolute bottom-0 left-0 right-0 w-full h-12 text-white/15 pointer-events-none select-none"
                  viewBox="0 0 300 40"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d={pillar.wavePath1} stroke="currentColor" strokeWidth="1.6" />
                  <path d={pillar.wavePath2} stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
                </svg>

                <div className="space-y-3 relative z-10">
                  <span className="inline-block px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider bg-white/15 border border-white/20 backdrop-blur-md text-white">
                    {pillar.number}
                  </span>
                  <h3 className="font-bold text-lg sm:text-xl font-editorial-en text-white leading-snug tracking-tight">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-white/90 font-sans leading-relaxed pt-0.5">
                    {pillar.description}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
