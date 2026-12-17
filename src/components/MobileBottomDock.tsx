"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home as LHome, CalendarDays, Bell, LayoutGrid } from "lucide-react";
import { haptics } from "@/lib/haptics";
import { announceNavigation } from "./NavigationWatchdog";

interface MobileBottomDockProps {
  isDrawerOpen: boolean;
  onCloseDrawer: () => void;
  onToggleDrawer: () => void;
}

interface DockIconProps {
  active: boolean;
  className?: string;
}

function makeIcon(L: React.ComponentType<{ className?: string; strokeWidth?: number }>) {
  const C = ({ active, className }: DockIconProps) => (
    <L className={className} strokeWidth={active ? 2 : 1.6} />
  );
  return C;
}

const HomeIcon = makeIcon(LHome);
const CalendarIcon = makeIcon(CalendarDays);
const NoticesIcon = makeIcon(Bell);
const MenuGridIcon = makeIcon(LayoutGrid);

interface DockTab {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<DockIconProps>;
  isDrawerTrigger?: boolean;
  pulse?: boolean;
}

const DOCK_TABS: DockTab[] = [
  { id: "home", label: "Home", href: "/", icon: HomeIcon },
  { id: "tournaments", label: "Calendar", href: "/tournaments", icon: CalendarIcon },
  { id: "notices", label: "Notices", href: "/notices", icon: NoticesIcon },
  { id: "menu", label: "Menu", href: "#menu", icon: MenuGridIcon, isDrawerTrigger: true },
];

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export default function MobileBottomDock({
  isDrawerOpen,
  onCloseDrawer,
  onToggleDrawer,
}: MobileBottomDockProps) {
  const pathname = usePathname();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  // Active index (0 to 3) derived from current URL
  // Secondary pages opened via Menu (/resources, /events, /leadership, /contact) highlight Menu (3)
  const getActiveIndexFromPath = (path: string): number => {
    if (path === "/") return 0;
    if (path.startsWith("/tournaments")) return 1;
    if (path.startsWith("/notices")) return 2;
    return 3;
  };

  const routeActiveIndex = getActiveIndexFromPath(pathname);
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  const pendingFromPathRef = useRef<string | null>(null);
  const [nearFooter, setNearFooter] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const holdFullRef = useRef(false);
  const activeIndex = isDrawerOpen ? 3 : (pendingIndex ?? routeActiveIndex);

  const [gliderStyle, setGliderStyle] = useState({ left: 0, width: 0, opacity: 0 });
  const [gliderReady, setGliderReady] = useState(false);
  const hasPositionedRef = useRef(false);
  const resetScrollZoomRef = useRef<(() => void) | null>(null);
  const kickZoomRef = useRef<(() => void) | null>(null);

  // Native iOS segmented drag-to-select state
  const [isDragging, setIsDragging] = useState(false);
  const [dragTranslateX, setDragTranslateX] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number>(activeIndex);

  // Continuous spring-damped top-proximity dock zoom (0px -> 88px) + coalesced nearFooter check (zero synchronous scrollHeight reflows)
  useEffect(() => {
    holdFullRef.current = isDrawerOpen || isDragging;
    kickZoomRef.current?.();
  }, [isDrawerOpen, isDragging]);

  useEffect(() => {
    resetScrollZoomRef.current?.();
  }, [pathname]);

  useEffect(() => {
    const el = navRef.current;
    if (!el) return;

    let rafId = 0;
    let footerRafId = 0;
    let lastTs = 0;
    let smoothP = Math.max(0, Math.min(1, (window.scrollY || 0) / 88));
    let targetP = smoothP;
    let footerHideP = 0;
    let footerHideTarget = 0;
    let cachedDocHeight = document.documentElement.scrollHeight;
    let lastAtEnd = false;

    const applyTransform = (p: number, hideP: number) => {
      if (!navRef.current) return;
      if (p <= 0.0008 && hideP <= 0.0008) {
        navRef.current.style.transform = "translate3d(0, 0, 0) scale(1)";
        navRef.current.style.opacity = "1";
        navRef.current.style.pointerEvents = "auto";
        return;
      }
      const easedHide = hideP * hideP * (3 - 2 * hideP);
      const dy = 7.5 * p + 104 * easedHide;
      const sc = (1 - 0.145 * p) * (1 - 0.06 * easedHide);
      const op = Math.max(0, (1 - 0.10 * p) * (1 - easedHide));
      navRef.current.style.transform = `translate3d(0, ${dy.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
      navRef.current.style.opacity = op.toFixed(3);
      navRef.current.style.pointerEvents = easedHide > 0.5 ? "none" : "auto";
    };

    const tick = (now: number) => {
      if (!lastTs) lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const goal = holdFullRef.current ? 0 : targetP;
      const hideGoal = holdFullRef.current ? 0 : footerHideTarget;
      const alpha = 1 - Math.exp(-22.0 * dt);
      const hideAlpha = 1 - Math.exp(-5.8 * dt);
      smoothP += (goal - smoothP) * alpha;
      footerHideP += (hideGoal - footerHideP) * hideAlpha;

      const settledP = Math.abs(goal - smoothP) < 0.0025;
      const settledHide = Math.abs(hideGoal - footerHideP) < 0.0015;
      if (settledP) smoothP = goal;
      if (settledHide) footerHideP = hideGoal;

      applyTransform(smoothP, footerHideP);

      if (settledP && settledHide) {
        rafId = 0;
        lastTs = 0;
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const checkFooter = () => {
      footerRafId = 0;
      const atEnd = (window.scrollY || 0) + window.innerHeight >= cachedDocHeight - 200;
      if (atEnd !== lastAtEnd) {
        lastAtEnd = atEnd;
        setNearFooter(atEnd);
      }

      const curtain = document.getElementById("bds-gliding-curtain");
      const footerEl = document.querySelector("footer.bds-reveal-footer") as HTMLElement | null;
      const footerH = footerEl?.offsetHeight || 360;
      const revealedPx = curtain ? window.innerHeight - curtain.getBoundingClientRect().bottom : 0;
      const revealRatio = revealedPx / Math.max(1, footerH);
      const distFromBottom = cachedDocHeight - ((window.scrollY || 0) + window.innerHeight);

      if (revealRatio >= 0.8 || distFromBottom <= Math.max(40, footerH * 0.15)) {
        footerHideTarget = 1;
      } else if (revealRatio < 0.72 && distFromBottom > Math.max(72, footerH * 0.24)) {
        footerHideTarget = 0;
      }

      const hideGoal = holdFullRef.current ? 0 : footerHideTarget;
      if (Math.abs(hideGoal - footerHideP) > 0.001 && !rafId) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onScroll = () => {
      const y = Math.max(0, window.scrollY || 0);
      const raw = Math.min(1, y / 88);
      targetP = raw * raw * (3 - 2 * raw);
      const goal = holdFullRef.current ? 0 : targetP;
      if (Math.abs(goal - smoothP) > 0.0008 && !rafId) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
      if (!footerRafId) {
        footerRafId = window.requestAnimationFrame(checkFooter);
      }
    };

    const onResize = () => {
      cachedDocHeight = document.documentElement.scrollHeight;
      if (!footerRafId) {
        footerRafId = window.requestAnimationFrame(checkFooter);
      }
    };

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            cachedDocHeight = document.documentElement.scrollHeight;
            if (!footerRafId) {
              footerRafId = window.requestAnimationFrame(checkFooter);
            }
          })
        : null;
    ro?.observe(document.documentElement);

    applyTransform(holdFullRef.current ? 0 : smoothP, holdFullRef.current ? 0 : footerHideP);
    checkFooter();
    if (Math.abs((holdFullRef.current ? 0 : targetP) - smoothP) > 0.0008 && !rafId) {
      rafId = window.requestAnimationFrame(tick);
    }

    resetScrollZoomRef.current = () => {
      targetP = 0;
      smoothP = 0;
      footerHideTarget = 0;
      footerHideP = 0;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = 0;
      applyTransform(0, 0);
    };

    kickZoomRef.current = () => {
      const goal = holdFullRef.current ? 0 : targetP;
      if (Math.abs(goal - smoothP) > 0.0008 && !rafId) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      resetScrollZoomRef.current = null;
      kickZoomRef.current = null;
      ro?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (footerRafId) window.cancelAnimationFrame(footerRafId);
    };
  }, []);

  const isPointerDownRef = useRef<boolean>(false);
  const pointerStartX = useRef<number>(0);
  const pointerStartY = useRef<number>(0);
  const canDragRef = useRef<boolean>(false);
  const initialGliderX = useRef<number>(0);
  const hasDragged = useRef<boolean>(false);
  const suppressClickRef = useRef<boolean>(false);
  const previewIndexRef = useRef<number>(activeIndex);

  // Clear optimistic pending index once route settles (or safety timeout)
  useEffect(() => {
    if (pendingFromPathRef.current !== null && pendingFromPathRef.current !== pathname) {
      pendingFromPathRef.current = null;
      setPendingIndex(null);
    }
  }, [pathname]);

  useEffect(() => {
    if (pendingIndex === null) return;
    const t = setTimeout(() => {
      pendingFromPathRef.current = null;
      setPendingIndex(null);
    }, 9000);
    return () => clearTimeout(t);
  }, [pendingIndex]);

  // Sync glider position when active index or window size changes (when not dragging)
  useIsomorphicLayoutEffect(() => {
    const updateGlider = () => {
      if (isDragging || !containerRef.current) return;
      const targetBtn = containerRef.current.querySelector(
        `[data-dock-id="${DOCK_TABS[activeIndex].id}"]`
      ) as HTMLElement;

      if (targetBtn && targetBtn.offsetWidth > 0) {
        const insetX = 2;
        const rectWidth = targetBtn.offsetWidth - insetX * 2;
        const rectLeft = targetBtn.offsetLeft + insetX;
        setGliderStyle((prev) =>
          prev.left === rectLeft && prev.width === rectWidth && prev.opacity === 1
            ? prev
            : { left: rectLeft, width: rectWidth, opacity: 1 }
        );
        if (!hasPositionedRef.current) {
          hasPositionedRef.current = true;
          requestAnimationFrame(() => setGliderReady(true));
        }
      } else {
        setGliderStyle((prev) => (prev.opacity === 0 ? prev : { ...prev, opacity: 0 }));
      }
    };

    let cancelled = false;
    updateGlider();
    const rafId = requestAnimationFrame(updateGlider);
    const safetyTimer = setTimeout(updateGlider, 180);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      ro = new ResizeObserver(updateGlider);
      ro.observe(containerRef.current);
    }
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) updateGlider();
      }).catch(() => {});
    }
    let orientTimer: ReturnType<typeof setTimeout> | null = null;
    const handleOrientation = () => {
      if (orientTimer) clearTimeout(orientTimer);
      orientTimer = setTimeout(updateGlider, 120);
    };
    window.addEventListener("resize", updateGlider);
    window.addEventListener("orientationchange", handleOrientation);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      clearTimeout(safetyTimer);
      if (orientTimer) clearTimeout(orientTimer);
      ro?.disconnect();
      window.removeEventListener("resize", updateGlider);
      window.removeEventListener("orientationchange", handleOrientation);
    };
  }, [activeIndex, isDragging]);

  // Pointer Down: Record start coordinates without toggling .is-dragging (preserves smooth tap glide)
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const tabWidth = rect.width / DOCK_TABS.length;
    const touchedTabIdx = Math.floor((e.clientX - rect.left) / tabWidth);
    canDragRef.current = touchedTabIdx === activeIndex;

    isPointerDownRef.current = true;
    pointerStartX.current = e.clientX;
    pointerStartY.current = e.clientY;
    hasDragged.current = false;

    const insetX = 2;
    const currentX = activeIndex * tabWidth + insetX;
    initialGliderX.current = currentX;

    setPreviewIndex(activeIndex);
    previewIndexRef.current = activeIndex;
  };

  // Pointer Move: Activate drag mode only when dragging from the active tab
  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isPointerDownRef.current || !canDragRef.current || !containerRef.current) return;

    const deltaX = e.clientX - pointerStartX.current;
    const deltaY = e.clientY - pointerStartY.current;
    if (
      Math.abs(deltaX) > 12 &&
      Math.abs(deltaX) > Math.abs(deltaY) * 1.3 &&
      !hasDragged.current
    ) {
      hasDragged.current = true;
      setIsDragging(true);
      setDragTranslateX(initialGliderX.current);
      try {
        containerRef.current.setPointerCapture(e.pointerId);
      } catch {}
    }

    if (!hasDragged.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const tabWidth = rect.width / DOCK_TABS.length;
    const insetX = 2;
    const rectWidth = tabWidth - insetX * 2;
    const maxLeft = rect.width - tabWidth + insetX;

    const newX = Math.max(insetX, Math.min(maxLeft, initialGliderX.current + deltaX));
    setDragTranslateX(newX);

    const gliderCenter = newX + rectWidth / 2;
    const closestIndex = Math.max(
      0,
      Math.min(DOCK_TABS.length - 1, Math.floor(gliderCenter / tabWidth))
    );

    if (closestIndex !== previewIndexRef.current) {
      previewIndexRef.current = closestIndex;
      setPreviewIndex(closestIndex);
      haptics.selection();
    }
  };

  // Pointer Up / Cancel: Spring snap to closest option and execute action
  const handlePointerUpOrCancel = (e: React.PointerEvent) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;

    if (containerRef.current && hasDragged.current) {
      try {
        containerRef.current.releasePointerCapture(e.pointerId);
      } catch {}
    }

    const finalIndex = previewIndexRef.current;
    const targetTab = DOCK_TABS[finalIndex];
    const didDrag = hasDragged.current;

    setIsDragging(false);
    setDragTranslateX(null);

    if (didDrag) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 200);

      haptics.light();

      if (targetTab.isDrawerTrigger) {
        onToggleDrawer();
      } else {
        if (isDrawerOpen) onCloseDrawer();
        if (finalIndex !== routeActiveIndex) {
          pendingFromPathRef.current = pathname;
          setPendingIndex(finalIndex);
        }
        announceNavigation(targetTab.href);
        router.push(targetTab.href);
      }
    }
  };

  // Tap handler (for normal clicks and taps without dragging)
  const handleTabClick = (tab: DockTab, index: number, e: React.MouseEvent) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      return;
    }

    if (tab.isDrawerTrigger) {
      e.preventDefault();
      haptics.medium();
      onToggleDrawer();
    } else {
      e.preventDefault();
      if (isDrawerOpen) onCloseDrawer();
      if (index !== routeActiveIndex) {
        pendingFromPathRef.current = pathname;
        setPendingIndex(index);
      }
      haptics.light();
      announceNavigation(tab.href);
      router.push(tab.href);
    }
  };

  const currentSelection = isDragging ? previewIndex : activeIndex;

  return (
    <>
      {/* High-Performance Bottom Frosted Scrim Beneath Mobile Navbar */}
      <div
        aria-hidden="true"
        className="bds-mobile-bottom-scrim pointer-events-none fixed bottom-0 left-0 right-0 h-[100px] z-40 overflow-hidden lg:hidden transition-opacity duration-300 ease-out"
        style={{ opacity: nearFooter ? 0 : 1 }}
      >
        <div className="absolute inset-0 mobile-bottom-frosted-scrim backdrop-blur-md" />
        <div className="absolute inset-0 apple-bottom-blur-tint" />
        <div className="absolute inset-0 bg-grainy-noise opacity-20 [mask-image:linear-gradient(to_top,black_60%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_top,black_60%,transparent_100%)]" />
      </div>

      <nav
        id="mobile-bottom-dock"
        ref={navRef}
        className={`glass-tab-bar lg:hidden z-50 px-1 py-1 shadow-2xl select-none ${
          isDragging ? "is-dragging" : ""
        }`}
        aria-label="Mobile Navigation Dock"
        style={{ touchAction: "pan-y" }}
      >
        <div
          aria-hidden="true"
          className="dock-shader-rim"
        >
          <span className="dock-shader-rotor" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-grainy-noise opacity-30 dark:opacity-25 rounded-full pointer-events-none"
        />
        <div
          ref={containerRef}
          id="mobile-dock-container"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          className="grid grid-cols-4 relative h-[54px] items-center text-center cursor-grab active:cursor-grabbing"
        >
          {/* Sliding Fluid Pill Glider */}
          <div
            id="mobile-dock-glider"
            style={{
              transform: `translate3d(${
                dragTranslateX !== null ? dragTranslateX : gliderStyle.left
              }px, 0, 0)`,
              width: `${gliderStyle.width || 68}px`,
              opacity: gliderStyle.opacity || (dragTranslateX !== null ? 1 : 0),
              height: "44px",
              top: "5px",
              borderRadius: "9999px",
              transition: !gliderReady || isDragging ? "none" : undefined,
            }}
          />

          {/* 4 Dock Tabs */}
          {DOCK_TABS.map((tab, index) => {
            const isActive = currentSelection === index;
            const Icon = tab.icon;

            const content = (
              <div
                className={`mobile-tab-inner relative z-10 flex flex-col items-center justify-center pointer-events-none transition-colors duration-200 ${
                  isActive
                    ? "text-[#293581] dark:text-white"
                    : "text-slate-600/90 dark:text-slate-300/90"
                }`}
              >
                {tab.pulse && (
                  <span className="absolute top-0 right-2 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ring-2 ring-white dark:ring-slate-900" />
                )}
                <div
                  className={`relative flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive ? "scale-[1.04]" : "scale-100 opacity-85"
                  }`}
                >
                  <Icon
                    active={isActive}
                    className={
                      isActive
                        ? "w-[19px] h-[19px] sm:w-[20px] sm:h-[20px]"
                        : "w-[22px] h-[22px] sm:w-[23px] sm:h-[23px]"
                    }
                  />
                </div>
                <span
                  className={`text-[11px] tracking-tight leading-none whitespace-nowrap overflow-hidden transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive
                      ? "max-h-[14px] opacity-100 mt-0.5 scale-100 font-semibold"
                      : "max-h-0 opacity-0 mt-0 scale-75 pointer-events-none"
                  }`}
                >
                  {tab.label}
                </span>
              </div>
            );

            if (tab.isDrawerTrigger) {
              return (
                <button
                  key={tab.id}
                  type="button"
                  id="m-tab-menu"
                  data-dock-id={tab.id}
                  data-haptic="medium"
                  aria-label="Open Institutional Menu"
                  aria-expanded={isDrawerOpen}
                  onClick={(e) => handleTabClick(tab, index, e)}
                  className={`mobile-tab-btn relative flex flex-col items-center justify-center h-[48px] min-h-[44px] transition-transform ${
                    isActive ? "is-active" : ""
                  }`}
                >
                  {content}
                </button>
              );
            }

            return (
              <Link
                key={tab.id}
                href={tab.href}
                prefetch={true}
                data-dock-id={tab.id}
                data-haptic="light"
                aria-label={tab.label}
                aria-current={isActive ? "page" : undefined}
                onClick={(e) => handleTabClick(tab, index, e)}
                className={`mobile-tab-btn relative flex flex-col items-center justify-center h-[48px] min-h-[44px] transition-transform ${
                  isActive ? "is-active" : ""
                }`}
              >
                {content}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
