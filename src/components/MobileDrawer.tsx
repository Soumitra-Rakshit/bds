"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import {
  X,
  Home,
  Info,
  CalendarDays,
  Bell,
  BookOpen,
  Users,
  Headphones,
  ArrowRight,
} from "lucide-react";
import { haptics } from "@/lib/haptics";
import { announceNavigation } from "./NavigationWatchdog";

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenRegisterModal: (tournamentTitle: string) => void;
}

interface DialItem {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const DIAL_ITEMS: DialItem[] = [
  { id: "home", label: "Home", href: "/", icon: Home },
  { id: "about", label: "About", href: "/#about", icon: Info },
  { id: "tournaments", label: "Debate Calendar", href: "/tournaments", icon: CalendarDays },
  { id: "notices", label: "Notices", href: "/notices", icon: Bell },
  { id: "leadership", label: "Leadership", href: "/leadership", icon: Users },
  { id: "resources", label: "Resources", href: "/resources", icon: BookOpen },
  { id: "contact", label: "Contact", href: "/contact", icon: Headphones },
];

const ITEM_COUNT = DIAL_ITEMS.length;
const STEP_DEG = 360 / ITEM_COUNT; // ~51.43 deg per detent -> seamless 360° mechanical loop
const TICK_COUNT = 21; // 7 primary detents aligned 1:1 with items + 2 subtle minor ticks between each
const TICK_STEP_DEG = 360 / TICK_COUNT;
const TICK_DEG = TICK_STEP_DEG;

const MAX_PULL_X = 42;
const MAX_PULL_Y = 16;
const PULL_READY_THRESHOLD = 28;
const PULL_CANCEL_THRESHOLD = 21;
const DISMISS_SWIPE_PX = 52;

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function shortestSignedDiff(a: number, b: number): number {
  let d = normalizeDeg(a) - normalizeDeg(b);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

function getInitialIndexForPath(pathname: string): number {
  if (pathname === "/") return 0;
  if (pathname.startsWith("/tournaments")) return 2;
  if (pathname.startsWith("/notices")) return 3;
  if (pathname.startsWith("/leadership")) return 4;
  if (pathname.startsWith("/resources")) return 5;
  if (pathname.startsWith("/contact")) return 6;
  return 1; // About
}

interface DialTick {
  key: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  sw: number;
  op: number;
}

export default function MobileDrawer({ isOpen, onClose }: MobileDrawerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(isOpen);
  const [entered, setEntered] = useState(false);
  const [angle, setAngle] = useState(0);
  const [pullState, setPullState] = useState<{
    idx: number;
    dx: number;
    dy: number;
    progress: number;
    ready: boolean;
  } | null>(null);
  const [dismissOffset, setDismissOffset] = useState(0);

  const angleRef = useRef(0);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastYRef = useRef(0);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const gestureAxisRef = useRef<"spin" | "pull" | "dismiss" | null>(null);
  const pullIdxRef = useRef(0);
  const pullThresholdHitRef = useRef(false);
  const dismissReadyRef = useRef(false);
  const totalDragRef = useRef(0);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTickBucketRef = useRef(0);
  const lastActiveIdxRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const stopMotion = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // Pre-align dial to current route on open + smooth enter/exit lifecycle
  useEffect(() => {
    if (isOpen) {
      const startIdx = getInitialIndexForPath(pathname);
      const initialAngle = -startIdx * STEP_DEG;
      angleRef.current = initialAngle;
      velocityRef.current = 0;
      lastTickBucketRef.current = Math.floor(initialAngle / TICK_DEG);
      lastActiveIdxRef.current = startIdx;
      setAngle(initialAngle);
      setMounted(true);

      const raf = requestAnimationFrame(() => {
        requestAnimationFrame(() => setEntered(true));
      });
      return () => cancelAnimationFrame(raf);
    } else {
      setEntered(false);
      setPullState(null);
      setDismissOffset(0);
      isDraggingRef.current = false;
      gestureAxisRef.current = null;
      pullThresholdHitRef.current = false;
      dismissReadyRef.current = false;
      stopMotion();
      const t = setTimeout(() => setMounted(false), 480);
      return () => clearTimeout(t);
    }
  }, [isOpen, pathname, stopMotion]);

  useEffect(() => {
    return () => {
      stopMotion();
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    };
  }, [stopMotion]);

  const emitHapticsForAngle = useCallback((nextAngle: number) => {
    const tickBucket = Math.floor(nextAngle / TICK_DEG);
    if (tickBucket !== lastTickBucketRef.current) {
      lastTickBucketRef.current = tickBucket;
      haptics.clockTick();
    }
    const nearestIdx =
      ((Math.round(-nextAngle / STEP_DEG) % ITEM_COUNT) + ITEM_COUNT) % ITEM_COUNT;
    if (nearestIdx !== lastActiveIdxRef.current) {
      lastActiveIdxRef.current = nearestIdx;
      haptics.ratchetLock();
    }
  }, []);

  const applyAngle = useCallback(
    (next: number) => {
      angleRef.current = next;
      setAngle(next);
      emitHapticsForAngle(next);
    },
    [emitHapticsForAngle]
  );

  // Coast with inertia and magnetically snap to nearest detent
  const startSnapAnimation = useCallback(() => {
    stopMotion();
    const step = () => {
      if (isDraggingRef.current) return;

      const vel = velocityRef.current;
      if (Math.abs(vel) > 0.22) {
        velocityRef.current = vel * 0.91;
        applyAngle(angleRef.current + vel);
        rafRef.current = requestAnimationFrame(step);
        return;
      }

      const target = Math.round(angleRef.current / STEP_DEG) * STEP_DEG;
      const diff = target - angleRef.current;
      if (Math.abs(diff) < 0.2) {
        applyAngle(target);
        rafRef.current = null;
        return;
      }

      applyAngle(angleRef.current + diff * 0.2);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [applyAngle, stopMotion]);

  const navigateToItem = useCallback(
    (item: DialItem) => {
      haptics.medium();
      onClose();
      if (item.href === "/#about") {
        if (pathname === "/") {
          window.history.pushState(null, "", "/#about");
          setTimeout(() => {
            document.getElementById("about")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 80);
        } else {
          try {
            sessionStorage.setItem("bds:scrollToHash", "#about");
          } catch {}
          announceNavigation("/");
          router.push("/#about");
        }
        return;
      }
      if (item.href.startsWith("/")) announceNavigation(item.href);
      router.push(item.href);
    },
    [onClose, pathname, router]
  );

  // Keyboard navigation (Escape, Arrow keys, Enter)
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        haptics.light();
        onClose();
        return;
      }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        stopMotion();
        velocityRef.current = 0;
        applyAngle(angleRef.current - STEP_DEG);
        startSnapAnimation();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        stopMotion();
        velocityRef.current = 0;
        applyAngle(angleRef.current + STEP_DEG);
        startSnapAnimation();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const activeIdx =
          ((Math.round(-angleRef.current / STEP_DEG) % ITEM_COUNT) + ITEM_COUNT) % ITEM_COUNT;
        const item = DIAL_ITEMS[activeIdx];
        if (item) navigateToItem(item);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose, stopMotion, applyAngle, startSnapAnimation, navigateToItem]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-dial-close]")) {
      return;
    }

    stopMotion();
    isDraggingRef.current = true;
    lastYRef.current = e.clientY;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    gestureAxisRef.current = null;
    pullThresholdHitRef.current = false;
    dismissReadyRef.current = false;
    totalDragRef.current = 0;
    velocityRef.current = 0;

    const dialTarget = (e.target as HTMLElement).closest("[data-dial-idx]") as HTMLElement | null;
    const targetIdx = dialTarget ? Number(dialTarget.getAttribute("data-dial-idx")) : NaN;
    const currentActiveIdx =
      ((Math.round(-angleRef.current / STEP_DEG) % ITEM_COUNT) + ITEM_COUNT) % ITEM_COUNT;

    pullIdxRef.current =
      Boolean(dialTarget) && !Number.isNaN(targetIdx) ? targetIdx : currentActiveIdx;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dxTotal = e.clientX - startXRef.current;
    const dyTotal = e.clientY - startYRef.current;
    const dy = e.clientY - lastYRef.current;
    lastYRef.current = e.clientY;

    const moveDist = Math.hypot(dxTotal, dyTotal);
    totalDragRef.current = Math.max(totalDragRef.current, moveDist);

    if (!gestureAxisRef.current) {
      if (moveDist > 8) {
        if (Math.abs(dxTotal) > Math.abs(dyTotal) * 1.1) {
          gestureAxisRef.current = dxTotal < 0 ? "pull" : "dismiss";
        } else {
          gestureAxisRef.current = "spin";
        }
      } else {
        return;
      }
    }

    if (gestureAxisRef.current === "pull") {
      const rawLeft = Math.max(0, -dxTotal);
      const dampedX = -MAX_PULL_X * (1 - Math.exp(-rawLeft / 48));
      const dampedY = Math.tanh(dyTotal / 70) * MAX_PULL_Y;
      const pullMag = Math.abs(dampedX);
      const progress = Math.min(1, pullMag / PULL_READY_THRESHOLD);

      if (!pullThresholdHitRef.current && pullMag >= PULL_READY_THRESHOLD) {
        pullThresholdHitRef.current = true;
        haptics.ratchetLock();
      } else if (pullThresholdHitRef.current && pullMag < PULL_CANCEL_THRESHOLD) {
        pullThresholdHitRef.current = false;
      }

      setPullState({
        idx: pullIdxRef.current,
        dx: dampedX,
        dy: dampedY,
        progress,
        ready: pullThresholdHitRef.current,
      });
      return;
    }

    if (gestureAxisRef.current === "dismiss") {
      const rawRight = Math.max(0, dxTotal);
      const slideX = Math.min(54, rawRight * 0.45);
      dismissReadyRef.current = rawRight >= DISMISS_SWIPE_PX;
      setDismissOffset(slideX);
      return;
    }

    // Dragging down rotates wheel clockwise (+angle), dragging up rotates counter-clockwise (-angle)
    const deltaAngle = dy * 0.55;
    velocityRef.current = deltaAngle;
    applyAngle(angleRef.current + deltaAngle);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    if (totalDragRef.current > 8) {
      suppressClickRef.current = true;
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = setTimeout(() => {
        suppressClickRef.current = false;
      }, 140);
    }

    if (gestureAxisRef.current === "pull") {
      const item = DIAL_ITEMS[pullIdxRef.current];
      const shouldLaunch = !cancelled && pullThresholdHitRef.current && Boolean(item);
      gestureAxisRef.current = null;
      pullThresholdHitRef.current = false;
      setPullState(null);
      if (shouldLaunch && item) {
        navigateToItem(item);
      }
      return;
    }

    if (gestureAxisRef.current === "dismiss") {
      const shouldDismiss = !cancelled && dismissReadyRef.current;
      gestureAxisRef.current = null;
      dismissReadyRef.current = false;
      setDismissOffset(0);
      if (shouldDismiss) {
        haptics.light();
        onClose();
      }
      return;
    }

    gestureAxisRef.current = null;
    startSnapAnimation();
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    stopMotion();
    const delta = e.deltaY * 0.22;
    velocityRef.current = delta * 0.35;
    applyAngle(angleRef.current + delta);
    startSnapAnimation();
  };

  const handleSelectItem = (item: DialItem) => {
    if (totalDragRef.current > 8 || suppressClickRef.current) return;
    navigateToItem(item);
  };

  useEffect(() => {
    if (!isOpen) return;
    DIAL_ITEMS.forEach((item) => {
      if (item.href.startsWith("/") && !item.href.startsWith("/#")) {
        try {
          router.prefetch(item.href);
        } catch {}
      }
    });
  }, [isOpen, router]);

  if (!mounted) return null;

  const activeIndex =
    ((Math.round(-angle / STEP_DEG) % ITEM_COUNT) + ITEM_COUNT) % ITEM_COUNT;
  const currentRouteIdx = getInitialIndexForPath(pathname);
  const radius = 166;

  // Lightweight 21-tick scale ring with parallax recession & progressive opacity falloff
  const dialTicks: DialTick[] = [];
  for (let i = 0; i < TICK_COUNT; i++) {
    const tickWorldDeg = 180 + i * TICK_STEP_DEG + angle;
    const dist = Math.abs(shortestSignedDiff(tickWorldDeg, 180));
    if (dist > 84) continue;

    const isDetent = i % 3 === 0;
    const t = Math.min(1, Math.max(0, (dist - 34) / 50));
    const e = t * t * (3 - 2 * t);

    const rOuter = 156 - e * 8;
    const baseLen = isDetent ? 11 : 5.8;
    const len = baseLen * (1 - 0.62 * e);
    const sw = (isDetent ? 1.55 : 0.95) * (1 - 0.42 * e);
    const op =
      dist <= 34
        ? isDetent
          ? 0.82 - 0.16 * (dist / 34)
          : 0.48 - 0.14 * (dist / 34)
        : (isDetent ? 0.66 : 0.34) * Math.pow(1 - t, 1.55);

    const rad = (tickWorldDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    dialTicks.push({
      key: i,
      x1: 166 + cos * rOuter,
      y1: 166 + sin * rOuter,
      x2: 166 + cos * (rOuter - len),
      y2: 166 + sin * (rOuter - len),
      sw,
      op,
    });
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Navigation Dial"
      className={`fixed inset-0 z-[90] lg:hidden ${
        entered ? "pointer-events-auto" : "pointer-events-none"
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          haptics.light();
          onClose();
        }
      }}
    >
      {/* Premium frosted veil across the whole page: blur animates in/out */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          backdropFilter: entered
            ? "blur(18px) saturate(150%) brightness(0.95)"
            : "blur(0px) saturate(100%) brightness(1)",
          WebkitBackdropFilter: entered
            ? "blur(18px) saturate(150%) brightness(0.95)"
            : "blur(0px) saturate(100%) brightness(1)",
          background: entered
            ? "radial-gradient(120% 85% at 100% 50%, rgba(15,23,42,0.42) 0%, rgba(15,23,42,0.24) 55%, rgba(15,23,42,0.14) 100%)"
            : "radial-gradient(120% 85% at 100% 50%, rgba(15,23,42,0) 0%, rgba(15,23,42,0) 55%, rgba(15,23,42,0) 100%)",
          transition:
            "backdrop-filter 420ms cubic-bezier(0.22,1,0.36,1), -webkit-backdrop-filter 420ms cubic-bezier(0.22,1,0.36,1), background 420ms ease",
        }}
      />
      {/* Fine film grain over the entire page */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-grainy-noise pointer-events-none"
        style={{
          opacity: entered ? 0.32 : 0,
          transition: "opacity 420ms ease",
        }}
      />
      {/* Right-Edge Mechanical Rotary Dial Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
        onWheel={handleWheel}
        style={{
          touchAction: "none",
          transform: entered
            ? `translate3d(${dismissOffset}px, -50%, 0) scale(1)`
            : "translate3d(84px, -50%, 0) scale(0.75)",
          opacity: entered ? 1 : 0,
          transition: dismissOffset > 0 ? "none" : undefined,
        }}
        className="absolute right-0 top-1/2 w-[310px] h-[420px] select-none cursor-grab active:cursor-grabbing will-change-transform transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        {/* Shared Pivot Centered on Right Edge */}
        <div className="absolute right-[-44px] top-1/2 w-0 h-0">
          {/* Minimalist Rotary Scale Ring with Soft Vertical Mask */}
          <div
            aria-hidden="true"
            className="absolute left-0 top-0 w-[332px] h-[332px] -ml-[166px] -mt-[166px] pointer-events-none"
            style={{
              maskImage:
                "linear-gradient(to bottom, transparent 4%, black 32%, black 68%, transparent 96%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 4%, black 32%, black 68%, transparent 96%)",
            }}
          >
            <svg
              viewBox="0 0 332 332"
              className="w-full h-full text-[#293581]/35 dark:text-[#96CCDE]/40"
            >
              <circle
                cx="166"
                cy="166"
                r="134"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.75"
                opacity="0.2"
              />
              <g>
                {dialTicks.map((t) => (
                  <line
                    key={t.key}
                    x1={t.x1.toFixed(2)}
                    y1={t.y1.toFixed(2)}
                    x2={t.x2.toFixed(2)}
                    y2={t.y2.toFixed(2)}
                    stroke="currentColor"
                    strokeWidth={t.sw.toFixed(2)}
                    strokeLinecap="round"
                    opacity={t.op.toFixed(3)}
                  />
                ))}
              </g>
            </svg>
          </div>

          {/* Slim Stationary 9 O'Clock Index Marker */}
          <div
            aria-hidden="true"
            className="absolute -left-[122px] top-0 -translate-y-1/2 w-2.5 h-[1.5px] rounded-full bg-[#293581]/65 dark:bg-[#96CCDE]/70 pointer-events-none"
          />

          {/* 7 Circular Navigation Orbs on the Mechanical Loop */}
          {DIAL_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            // Focus slot sits at 180° (9 o'clock, facing left)
            const itemDeg = 180 + idx * STEP_DEG + angle;
            const rad = (itemDeg * Math.PI) / 180;
            const distFromFocus = Math.abs(shortestSignedDiff(itemDeg, 180));
            const isFocused = idx === activeIndex && distFromFocus < STEP_DEG * 0.5;
            const isCurrentRoute = idx === currentRouteIdx;

            // Gentle parallax radial recession + clean optical depth-of-field
            const depthT = Math.min(1, distFromFocus / 115);
            const effectiveRadius = radius - Math.pow(depthT, 1.55) * 14;
            const x = Math.cos(rad) * effectiveRadius;
            const y = Math.sin(rad) * effectiveRadius;

            const opacity =
              distFromFocus <= 55
                ? 1 - 0.28 * (distFromFocus / 55)
                : Math.max(
                    0,
                    0.72 * Math.pow(1 - Math.min(1, (distFromFocus - 55) / 65), 1.35)
                  );
            const blurPx =
              distFromFocus <= 22
                ? 0
                : Math.min(3.6, Math.pow((distFromFocus - 22) / 80, 1.25) * 3.2);
            const baseScale = isFocused
              ? 1.1
              : Math.max(
                  0.54,
                  1.04 - Math.pow(Math.min(1, distFromFocus / 120), 0.95) * 0.48
                );

            const isPulled = pullState?.idx === idx;
            const dragDx = isPulled ? pullState.dx : 0;
            const dragDy = isPulled ? pullState.dy : 0;
            const pullProgress = isPulled ? pullState.progress : 0;
            const isReadyToOpen = Boolean(isPulled && pullState?.ready);
            const effectiveScale = isPulled
              ? baseScale * (1 + pullProgress * 0.05)
              : baseScale;

            return (
              <div
                key={item.id}
                data-dial-idx={idx}
                style={{
                  transform: `translate3d(${x + dragDx}px, ${y + dragDy}px, 0) scale(${effectiveScale.toFixed(3)})`,
                  opacity: isPulled ? 1 : opacity,
                  filter:
                    !isPulled && blurPx > 0.15
                      ? `blur(${blurPx.toFixed(2)}px)`
                      : "none",
                  zIndex: isPulled ? 30 : isFocused ? 20 : 10,
                  pointerEvents: entered && (isPulled || distFromFocus < 78) ? "auto" : "none",
                  transition: isPulled
                    ? "none"
                    : "transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                }}
                className="absolute left-0 top-0 -ml-7 -mt-7 w-14 h-14 flex items-center justify-center will-change-transform"
              >
                {/* Floating Label Pill to the Left */}
                <span
                  className={`absolute right-[calc(100%+12px)] top-1/2 -translate-y-1/2 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap pointer-events-none flex items-center gap-1.5 transition-all duration-150 ${
                    isReadyToOpen
                      ? "bg-[#4374DA] text-white dark:bg-[#96CCDE] dark:text-[#080E1E] shadow-lg scale-105"
                      : isFocused
                      ? "bg-[#15171A] text-white dark:bg-white dark:text-[#15171A] shadow-md"
                      : "bg-white/85 dark:bg-slate-900/85 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/15"
                  }`}
                >
                  {isCurrentRoute && !isReadyToOpen && (
                    <span
                      aria-hidden="true"
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isFocused
                          ? "bg-[#60A5FA] dark:bg-[#293581]"
                          : "bg-[#4374DA] dark:bg-[#96CCDE]"
                      }`}
                    />
                  )}
                  <span>{item.label}</span>
                  {isReadyToOpen && <ArrowRight className="w-3 h-3 shrink-0" />}
                </span>

                {/* Circular Navigation Orb */}
                <button
                  type="button"
                  onClick={() => handleSelectItem(item)}
                  aria-label={item.label}
                  className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors duration-150 active:scale-95 ${
                    isFocused
                      ? "bds-dial-orb-active text-white"
                      : "bds-dial-orb text-[#293581] dark:text-[#96CCDE]"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={isFocused ? 2.2 : 1.8} />
                </button>
              </div>
            );
          })}

          {/* Center Right-Edge Close Hub */}
          <button
            type="button"
            data-dial-close="true"
            onClick={() => {
              haptics.light();
              onClose();
            }}
            aria-label="Close Dial Menu"
            className="absolute -left-[104px] top-0 -translate-y-1/2 w-12 h-12 rounded-full bds-dial-orb flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90 transition-transform duration-150"
          >
            <X className="w-5 h-5" strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
