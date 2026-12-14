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
const STEP_DEG = 360 / ITEM_COUNT; // 45 deg per detent -> seamless 360° mechanical loop
const TICK_DEG = 7.5; // Fine mechanical gear tooth click every 7.5°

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

export default function MobileDrawer({ isOpen, onClose }: MobileDrawerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(isOpen);
  const [entered, setEntered] = useState(false);
  const [angle, setAngle] = useState(0);
  const [pullState, setPullState] = useState<{
    idx: number;
    stretch: number;
    ready: boolean;
  } | null>(null);

  const angleRef = useRef(0);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastYRef = useRef(0);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const gestureAxisRef = useRef<"spin" | "pull" | null>(null);
  const pullIdxRef = useRef(0);
  const pullThresholdHitRef = useRef(false);
  const totalDragRef = useRef(0);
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
      stopMotion();
      const t = setTimeout(() => setMounted(false), 480);
      return () => clearTimeout(t);
    }
  }, [isOpen, pathname, stopMotion]);

  // Escape key to close
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        haptics.light();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  useEffect(() => () => stopMotion(), [stopMotion]);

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

  // Coast with inertia and magnetically snap to nearest 45° detent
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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stopMotion();
    isDraggingRef.current = true;
    lastYRef.current = e.clientY;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    gestureAxisRef.current = null;
    pullThresholdHitRef.current = false;
    totalDragRef.current = 0;
    velocityRef.current = 0;
    const dialTarget = (e.target as HTMLElement).closest("[data-dial-idx]");
    const targetIdx = dialTarget ? Number(dialTarget.getAttribute("data-dial-idx")) : NaN;
    const fallbackIdx =
      ((Math.round(-angleRef.current / STEP_DEG) % ITEM_COUNT) + ITEM_COUNT) % ITEM_COUNT;
    pullIdxRef.current = !Number.isNaN(targetIdx) ? targetIdx : fallbackIdx;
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
    totalDragRef.current += Math.abs(dy);

    if (!gestureAxisRef.current) {
      if (Math.abs(dxTotal) > 8 || Math.abs(dyTotal) > 8) {
        if (dxTotal < 0 && Math.abs(dxTotal) > Math.abs(dyTotal) * 1.15) {
          gestureAxisRef.current = "pull";
        } else {
          gestureAxisRef.current = "spin";
        }
      } else {
        return;
      }
    }

    if (gestureAxisRef.current === "pull") {
      const stretch = Math.min(96, Math.max(0, -dxTotal) * 0.68);
      const ready = stretch >= 56;
      if (ready && !pullThresholdHitRef.current) {
        pullThresholdHitRef.current = true;
        haptics.ratchetLock();
      } else if (!ready && pullThresholdHitRef.current) {
        pullThresholdHitRef.current = false;
      }
      setPullState({ idx: pullIdxRef.current, stretch, ready });
      return;
    }

    // Dragging down rotates wheel clockwise (+angle), dragging up rotates counter-clockwise (-angle)
    const deltaAngle = dy * 0.55;
    velocityRef.current = deltaAngle;
    applyAngle(angleRef.current + deltaAngle);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    if (gestureAxisRef.current === "pull") {
      const item = DIAL_ITEMS[pullIdxRef.current];
      const shouldLaunch = pullThresholdHitRef.current && Boolean(item);
      gestureAxisRef.current = null;
      setPullState(null);
      if (shouldLaunch && item) {
        navigateToItem(item);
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

  const navigateToItem = (item: DialItem) => {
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
  };

  const handleSelectItem = (item: DialItem) => {
    if (totalDragRef.current > 8) return;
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
  const radius = 166;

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
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        style={{
          touchAction: "none",
          transform: entered
            ? "translate3d(0, -50%, 0) scale(1)"
            : "translate3d(84px, -50%, 0) scale(0.75)",
          opacity: entered ? 1 : 0,
        }}
        className="absolute right-0 top-1/2 w-[310px] h-[420px] select-none cursor-grab active:cursor-grabbing transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        {/* Shared Pivot Centered on Right Edge */}
        <div className="absolute right-[-44px] top-1/2 w-0 h-0">
          {/* Knurled Vintage Radio Dial Ring (Synchronized 1:1 with Orbs) */}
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
          <div
            className="absolute inset-0 rounded-full"
            style={{
              transform: `rotate(${angle}deg)`,
            }}
          >
            <svg
              viewBox="0 0 332 332"
              className="w-full h-full text-[#293581]/30 dark:text-[#96CCDE]/35"
            >
              <circle
                cx="166"
                cy="166"
                r="158"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeDasharray="2 6"
              />
              <circle
                cx="166"
                cy="166"
                r="128"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.9"
                opacity="0.45"
              />
              {Array.from({ length: 70 }).map((_, i) => {
                const deg = i * (360 / 70);
                const isDetent = i % 10 === 0;
                return (
                  <line
                    key={i}
                    x1="166"
                    y1={isDetent ? "6" : "11"}
                    x2="166"
                    y2="18"
                    stroke="currentColor"
                    strokeWidth={isDetent ? "1.8" : "0.85"}
                    opacity={isDetent ? "0.85" : "0.55"}
                    transform={`rotate(${deg} 166 166)`}
                  />
                );
              })}
            </svg>
          </div>
          </div>

          {/* Stationary 9 O'Clock Mechanical Index Notch */}
          <div
            aria-hidden="true"
            className="absolute -left-[114px] top-0 -translate-y-1/2 w-3.5 h-[2px] rounded-full bg-[#293581] dark:bg-[#96CCDE] opacity-75 pointer-events-none"
          />

          {/* 8 Circular Navigation Orbs on the Mechanical Loop */}
          {DIAL_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            // Focus slot sits at 180° (9 o'clock, facing left)
            const itemDeg = 180 + idx * STEP_DEG + angle;
            const rad = (itemDeg * Math.PI) / 180;
            const x = Math.cos(rad) * radius;
            const y = Math.sin(rad) * radius;

            const distFromFocus = Math.abs(shortestSignedDiff(itemDeg, 180));
            const isFocused = idx === activeIndex && distFromFocus < 22.5;

            // Smooth fade + blur + scale as non-selected options recede behind
            const opacity =
              distFromFocus <= 60
                ? 1 - 0.38 * (distFromFocus / 60)
                : Math.max(0, 0.62 * (1 - (distFromFocus - 60) / 80));
            const blurPx = Math.min(8, (Math.max(0, distFromFocus - 8) / 90) * 10);
            const scale = isFocused
              ? 1.14
              : Math.max(0.58, 0.94 - (distFromFocus / 135) * 0.36);

            const isPulled = pullState?.idx === idx;
            const stretch = isPulled ? pullState.stretch : 0;
            const stretchProgress = Math.min(1, stretch / 56);
            const isReadyToOpen = Boolean(isPulled && pullState?.ready);
            const scaleX = isPulled ? 1 + stretchProgress * 0.16 : 1;
            const scaleY = isPulled ? 1 - stretchProgress * 0.06 : 1;

            return (
              <div
                key={item.id}
                data-dial-idx={idx}
                style={{
                  transform: `translate3d(${x - stretch}px, ${y}px, 0) scale(${scale}) scaleX(${scaleX.toFixed(3)}) scaleY(${scaleY.toFixed(3)})`,
                  opacity,
                  filter: blurPx > 0.15 ? `blur(${blurPx.toFixed(2)}px)` : "none",
                  pointerEvents: entered && distFromFocus < 78 ? "auto" : "none",
                  transition: isPulled
                    ? "none"
                    : "transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                }}
                className="absolute left-0 top-0 -ml-7 -mt-7 w-14 h-14 flex items-center justify-center"
              >
                {/* Elastic Tether Line when pulling orb left */}
                {isPulled && stretch > 4 && (
                  <span
                    aria-hidden="true"
                    style={{ width: `${stretch}px` }}
                    className={`absolute left-full top-1/2 -translate-y-1/2 h-[2px] rounded-full pointer-events-none transition-colors duration-150 ${
                      isReadyToOpen
                        ? "bg-[#4374DA] dark:bg-[#96CCDE] shadow-[0_0_10px_rgba(67,116,218,0.65)]"
                        : "bg-[#4374DA]/50 dark:bg-[#96CCDE]/50"
                    }`}
                  />
                )}

                {/* Floating Label Pill to the Left */}
                <span
                  className={`absolute right-[calc(100%+12px)] top-1/2 -translate-y-1/2 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap pointer-events-none transition-all duration-150 ${
                    isReadyToOpen
                      ? "bg-[#4374DA] text-white dark:bg-[#96CCDE] dark:text-[#080E1E] shadow-lg scale-105"
                      : isFocused
                      ? "bg-[#15171A] text-white dark:bg-white dark:text-[#15171A] shadow-md"
                      : "bg-white/85 dark:bg-slate-900/85 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/15"
                  }`}
                >
                  {item.label}
                </span>

                {/* Circular Pop-Up Button */}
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
