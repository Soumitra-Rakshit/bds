"use client";

import React, { useEffect, useRef, useState } from "react";
import { haptics } from "@/lib/haptics";
import { setSmoothScrollGate } from "@/components/SmoothWheelScroll";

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

export default function CorePillarsTree() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hasEntered, setHasEntered] = useState<boolean>(false);
  const [revealedCount, setRevealedCount] = useState<number>(1);
  const revealedRef = useRef<number>(1);
  const hasEnteredRef = useRef<boolean>(false);
  const pcDeckRef = useRef<HTMLDivElement>(null);
  const pcCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lockedModeRef = useRef<"none" | "active">("none");
  const lockedScrollYRef = useRef<number>(0);
  const deckDocTopRef = useRef<number>(0);
  const deckHeightRef = useRef<number>(320);
  const arrivedAtRef = useRef<number>(0);
  const lastStepAtRef = useRef<number>(0);
  const completedAtRef = useRef<number>(0);
  const wheelAccumRef = useRef<number>(0);
  const lastWheelEventAtRef = useRef<number>(0);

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

  useEffect(() => {
    revealedRef.current = revealedCount;
  }, [revealedCount]);

  useEffect(() => {
    hasEnteredRef.current = hasEntered;
  }, [hasEntered]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const deckEl = pcDeckRef.current;
    if (!deckEl) return;

    const halt = () => window.dispatchEvent(new CustomEvent("bds:smooth-scroll-halt"));

    const getLockTop = (height: number) => {
      const vh = window.innerHeight || 800;
      return Math.max(108, Math.min(vh - height - 20, Math.round((vh - height) * 0.52)));
    };

    // Transform-immune document offset calculation (unaffected by SectionSlideReveal translate3d or fractional scrollY)
    const measureDeckGeometry = () => {
      let top = 0;
      let node: HTMLElement | null = deckEl;
      while (node) {
        top += node.offsetTop || 0;
        node = node.offsetParent as HTMLElement | null;
      }
      const h = deckEl.offsetHeight || deckEl.getBoundingClientRect().height || 320;
      deckDocTopRef.current = top;
      deckHeightRef.current = h;
    };

    const computeLockScrollY = () => {
      if (deckDocTopRef.current <= 0) measureDeckGeometry();
      const lockTop = getLockTop(deckHeightRef.current);
      return Math.max(0, Math.round(deckDocTopRef.current - lockTop));
    };

    const stepPillar = (next: number) => {
      const prev = revealedRef.current;
      if (next === prev) return;
      revealedRef.current = next;
      setRevealedCount(next);
      haptics.light();
    };

    measureDeckGeometry();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            measureDeckGeometry();
            if (lockedModeRef.current === "active") {
              lockedScrollYRef.current = computeLockScrollY();
            }
          })
        : null;
    ro?.observe(deckEl);
    ro?.observe(document.body);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (entry.isIntersecting && !hasEnteredRef.current) {
                  hasEnteredRef.current = true;
                  setHasEntered(true);
                }
              }
            },
            { threshold: 0.16 }
          )
        : null;

    if (io) io.observe(deckEl);
    else {
      hasEnteredRef.current = true;
      setHasEntered(true);
    }

    const STEP_THRESHOLD = 36;
    const UNLOCK_THRESHOLD = 26;
    const STEP_COOLDOWN_MS = 310;
    const RELEASE_HOLD_MS = 350;

    setSmoothScrollGate(({ currentY, proposedTargetY, deltaY }) => {
      if (window.innerWidth < 1024) return null;
      const lockScrollY =
        lockedModeRef.current === "active" ? lockedScrollYRef.current : computeLockScrollY();
      const now = performance.now();

      // 1. ALREADY LOCKED: handle both forward (1->2->3->4) and reverse (4->3->2->1) strictly one-by-one
      //    with zero position drift and zero skipped cards!
      if (lockedModeRef.current === "active") {
        // Safety escape only if user jumped far away via scrollbar thumb
        if (Math.abs(currentY - lockScrollY) > 280) {
          lockedModeRef.current = "none";
          wheelAccumRef.current = 0;
          return null;
        }

        if (!hasEnteredRef.current) {
          hasEnteredRef.current = true;
          setHasEntered(true);
        }

        // Wait briefly only on initial glide-in (never re-extended by continuous wheel ticks!)
        if (now - arrivedAtRef.current < 85) {
          return { targetY: lockScrollY, locked: true };
        }

        if (now - lastWheelEventAtRef.current > 650 || deltaY * wheelAccumRef.current < 0) {
          wheelAccumRef.current = 0;
        }
        lastWheelEventAtRef.current = now;
        wheelAccumRef.current += deltaY;

        if (deltaY > 0) {
          if (revealedRef.current < CORE_PILLARS.length) {
            if (
              wheelAccumRef.current >= STEP_THRESHOLD &&
              now - lastStepAtRef.current >= STEP_COOLDOWN_MS
            ) {
              wheelAccumRef.current = 0;
              lastStepAtRef.current = now;
              const next = Math.min(CORE_PILLARS.length, revealedRef.current + 1);
              stepPillar(next);
              if (next === CORE_PILLARS.length) {
                completedAtRef.current = now;
              }
            }
            return { targetY: lockScrollY, locked: true };
          }

          // All 4 pillars revealed: hold briefly so card 04 visibly fans out, then unlock downward
          if (now - completedAtRef.current >= RELEASE_HOLD_MS && wheelAccumRef.current >= UNLOCK_THRESHOLD) {
            lockedModeRef.current = "none";
            wheelAccumRef.current = 0;
            return null;
          }
          return { targetY: lockScrollY, locked: true };
        }

        if (deltaY < 0) {
          if (revealedRef.current > 1) {
            if (
              wheelAccumRef.current <= -STEP_THRESHOLD &&
              now - lastStepAtRef.current >= STEP_COOLDOWN_MS
            ) {
              wheelAccumRef.current = 0;
              lastStepAtRef.current = now;
              const next = Math.max(1, revealedRef.current - 1);
              stepPillar(next);
              if (next === 1) {
                completedAtRef.current = now;
              }
            }
            return { targetY: lockScrollY, locked: true };
          }

          // Back to Pillar 01: hold briefly so card 02 visibly finishes collecting onto card 01, then unlock upward
          if (now - completedAtRef.current >= RELEASE_HOLD_MS && wheelAccumRef.current <= -UNLOCK_THRESHOLD) {
            lockedModeRef.current = "none";
            wheelAccumRef.current = 0;
            return null;
          }
          return { targetY: lockScrollY, locked: true };
        }

        return { targetY: lockScrollY, locked: true };
      }

      // 2. UNLOCKED -> CAPTURE ENTRY FROM ABOVE (Forward: 01 -> 02 -> 03 -> 04)
      if (deltaY > 0 && revealedRef.current < CORE_PILLARS.length) {
        if (currentY <= lockScrollY + 110 && proposedTargetY >= lockScrollY - 8) {
          if (!hasEnteredRef.current) {
            hasEnteredRef.current = true;
            setHasEntered(true);
          }
          lockedModeRef.current = "active";
          lockedScrollYRef.current = lockScrollY;
          const dist = Math.abs(currentY - lockScrollY);
          arrivedAtRef.current = dist > 28 ? now : now - 90;
          wheelAccumRef.current = 0;
          lastWheelEventAtRef.current = now;
          return { targetY: lockScrollY, locked: true };
        }
      }

      // 3. UNLOCKED -> CAPTURE ENTRY FROM BELOW (Reverse collecting: 04 -> 03 -> 02 -> 01)
      if (deltaY < 0 && revealedRef.current > 1) {
        if (currentY >= lockScrollY - 110 && proposedTargetY <= lockScrollY + 8) {
          if (!hasEnteredRef.current) {
            hasEnteredRef.current = true;
            setHasEntered(true);
          }
          lockedModeRef.current = "active";
          lockedScrollYRef.current = lockScrollY;
          const dist = Math.abs(currentY - lockScrollY);
          arrivedAtRef.current = dist > 28 ? now : now - 90;
          wheelAccumRef.current = 0;
          lastWheelEventAtRef.current = now;
          return { targetY: lockScrollY, locked: true };
        }
      }

      return null;
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (window.innerWidth < 1024) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const isDown = e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey);
      const isUp = e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey);
      if (!isDown && !isUp) return;

      const lockScrollY = computeLockScrollY();
      const nearLock = Math.abs(window.scrollY - lockScrollY) <= 120;
      if (!nearLock) return;

      const now = performance.now();
      if (isDown && revealedRef.current < CORE_PILLARS.length) {
        e.preventDefault();
        halt();
        if (Math.abs(window.scrollY - lockScrollY) > 2) {
          window.scrollTo(0, lockScrollY);
        }
        if (now - lastStepAtRef.current >= STEP_COOLDOWN_MS) {
          lastStepAtRef.current = now;
          const next = Math.min(CORE_PILLARS.length, revealedRef.current + 1);
          stepPillar(next);
          lockedScrollYRef.current = lockScrollY;
          lockedModeRef.current = next === CORE_PILLARS.length ? "none" : "active";
        }
      } else if (isUp && revealedRef.current > 1) {
        e.preventDefault();
        halt();
        if (Math.abs(window.scrollY - lockScrollY) > 2) {
          window.scrollTo(0, lockScrollY);
        }
        if (now - lastStepAtRef.current >= STEP_COOLDOWN_MS) {
          lastStepAtRef.current = now;
          const next = Math.max(1, revealedRef.current - 1);
          stepPillar(next);
          lockedScrollYRef.current = lockScrollY;
          lockedModeRef.current = next === 1 ? "none" : "active";
        }
      }
    };

    const onScroll = () => {
      if (window.innerWidth < 1024) return;
      const rect = deckEl.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const lockScrollY = computeLockScrollY();

      if (lockedModeRef.current === "active") {
        if (Math.abs(window.scrollY - lockedScrollYRef.current) > 280) {
          lockedModeRef.current = "none";
        } else {
          return;
        }
      }

      if (rect.top > vh * 0.96) {
        if (revealedRef.current !== 1) {
          revealedRef.current = 1;
          setRevealedCount(1);
        }
        if (rect.top > vh * 1.12 && hasEnteredRef.current) {
          hasEnteredRef.current = false;
          setHasEntered(false);
        }
      } else if (window.scrollY > lockScrollY + 180) {
        if (!hasEnteredRef.current) {
          hasEnteredRef.current = true;
          setHasEntered(true);
        }
        if (revealedRef.current !== CORE_PILLARS.length) {
          revealedRef.current = CORE_PILLARS.length;
          setRevealedCount(CORE_PILLARS.length);
        }
      }
    };

    const onResize = () => {
      measureDeckGeometry();
      if (lockedModeRef.current === "active") {
        lockedScrollYRef.current = computeLockScrollY();
      }
    };

    onScroll();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      ro?.disconnect();
      io?.disconnect();
      setSmoothScrollGate(null);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const dragProgress = Math.min(1, Math.abs(drag.x) / 140);

  return (
    <div
      className="relative"
      onMouseLeave={() => setHoveredIdx(null)}
    >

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

      {/* PC (>= lg): Reversible Left-Stack Scroll-Gated Core Pillars Deck */}
      <div
        ref={pcDeckRef}
        className="hidden lg:block pt-5 pb-20 select-none"
      >
        <div className="relative z-10 grid grid-cols-4 gap-5 items-stretch">
          {CORE_PILLARS.map((pillar, idx) => {
            const isHovered = hoveredIdx === idx;
            const isRevealed = idx < revealedCount;
            const stackDepth = idx - revealedCount + 1;
            const xStackBase = idx === 0 ? "0px" : `${-idx * 100}% - ${idx * 20}px`;
            const preEnterY = 28 + idx * 14;
            const stackedY = stackDepth * 10;
            const stackedFanX = stackDepth * 14;
            const stackedTilt = stackDepth * 2.8;
            const stackedScale = 1 - stackDepth * 0.04;

            const cardTransform = !hasEntered
              ? `translate3d(calc(${xStackBase} + ${idx * 14}px), ${preEnterY}px, 0) scale(${(
                  1 -
                  idx * 0.04
                ).toFixed(3)}) rotate(${(idx * 2.8).toFixed(2)}deg)`
              : isRevealed
              ? "translate3d(0, 0, 0) scale(1) rotate(0deg)"
              : `translate3d(calc(${xStackBase} + ${stackedFanX}px), ${stackedY}px, 0) scale(${stackedScale.toFixed(
                  3
                )}) rotate(${stackedTilt.toFixed(2)}deg)`;

            const cardOpacity = !hasEntered
              ? 0
              : isRevealed
              ? 1
              : Math.max(0.74, 1 - stackDepth * 0.08);

            const cardFilter = !hasEntered
              ? "blur(8px)"
              : isRevealed
              ? "blur(0px)"
              : `blur(${(stackDepth * 1.6).toFixed(1)}px)`;

            return (
              <div
                key={pillar.number}
                ref={(el) => {
                  pcCardRefs.current[idx] = el;
                }}
                onMouseEnter={() => setHoveredIdx(idx)}
                style={{
                  zIndex: 40 - idx,
                  transformOrigin: "bottom left",
                  transform: cardTransform,
                  opacity: cardOpacity,
                  filter: cardFilter,
                  pointerEvents: hasEntered && isRevealed ? "auto" : "none",
                  transition:
                    "transform 580ms cubic-bezier(0.22, 1, 0.36, 1), opacity 460ms ease, filter 520ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="h-full will-change-transform"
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

                  {/* Card Content */}
                  <div className="relative z-10 space-y-3">
                    <span className="inline-block px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider bg-white/15 border border-white/20 backdrop-blur-md text-white">
                      {pillar.number}
                    </span>
                    <h3 className="font-bold text-lg font-editorial-en text-white leading-snug tracking-tight">
                      {pillar.title}
                    </h3>
                    <p className="text-xs text-white/90 font-sans leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
