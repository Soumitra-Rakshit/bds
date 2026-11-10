"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Calendar, FileText, BookOpen, Menu } from "lucide-react";
import { haptics } from "@/lib/haptics";

interface MobileBottomDockProps {
  onToggleDrawer: () => void;
}

interface DockTab {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  isDrawerTrigger?: boolean;
  pulse?: boolean;
}

const DOCK_TABS: DockTab[] = [
  { id: "tournaments", label: "Calendar", href: "/tournaments", icon: Calendar },
  { id: "notices", label: "Notices", href: "/notices", icon: FileText },
  { id: "home", label: "Home", href: "/", icon: Home },
  { id: "resources", label: "Resources", href: "/resources", icon: BookOpen },
  { id: "menu", label: "Menu", href: "#menu", icon: Menu, isDrawerTrigger: true },
];

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export default function MobileBottomDock({ onToggleDrawer }: MobileBottomDockProps) {
  const pathname = usePathname();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  // Active index (0 to 4) derived from current URL
  // Secondary pages opened via Menu (/events, /leadership, /contact) highlight Menu (4)
  const getActiveIndexFromPath = (path: string): number => {
    if (path === "/") return 2; // Home in the center
    if (path.startsWith("/tournaments")) return 0;
    if (path.startsWith("/notices")) return 1;
    if (path.startsWith("/resources")) return 3;
    return 4; // Secondary pages in Menu drawer
  };

  const activeIndex = getActiveIndexFromPath(pathname);
  const [gliderStyle, setGliderStyle] = useState({ left: 0, width: 0, opacity: 0 });

  // Native iOS segmented drag-to-select state
  const [isDragging, setIsDragging] = useState(false);
  const [dragTranslateX, setDragTranslateX] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number>(activeIndex);

  const pointerStartX = useRef<number>(0);
  const initialGliderX = useRef<number>(0);
  const hasDragged = useRef<boolean>(false);
  const suppressClickRef = useRef<boolean>(false);
  const previewIndexRef = useRef<number>(activeIndex);

  // Sync glider position when active index or window size changes (when not dragging)
  useIsomorphicLayoutEffect(() => {
    const updateGlider = () => {
      if (isDragging || !containerRef.current) return;
      const targetBtn = containerRef.current.querySelector(
        `[data-dock-id="${DOCK_TABS[activeIndex].id}"]`
      ) as HTMLElement;

      if (targetBtn && targetBtn.offsetWidth > 0) {
        const insetX = 4;
        const rectWidth = targetBtn.offsetWidth - insetX * 2;
        const rectLeft = targetBtn.offsetLeft + insetX;
        setGliderStyle({
          left: rectLeft,
          width: rectWidth,
          opacity: 1,
        });
      } else {
        setGliderStyle((prev) => ({ ...prev, opacity: 0 }));
      }
    };

    updateGlider();
    const rafId = requestAnimationFrame(updateGlider);
    window.addEventListener("resize", updateGlider);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateGlider);
    };
  }, [activeIndex, isDragging]);

  // Pointer Down: Start tracking interaction without prematurely capturing clicks
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return; // Only primary mouse/touch
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    pointerStartX.current = e.clientX;
    hasDragged.current = false;

    const tabWidth = rect.width / 5;
    const insetX = 4;
    const rectWidth = tabWidth - insetX * 2;
    const currentX = activeIndex * tabWidth + insetX;
    initialGliderX.current = currentX;

    setIsDragging(true);
    setDragTranslateX(currentX);
    setPreviewIndex(activeIndex);
    previewIndexRef.current = activeIndex;
  };

  // Pointer Move: Only capture pointer once intentional drag is confirmed (> 6px)
  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !containerRef.current) return;

    const deltaX = e.clientX - pointerStartX.current;
    if (Math.abs(deltaX) > 6) {
      if (!hasDragged.current) {
        hasDragged.current = true;
        try {
          containerRef.current.setPointerCapture(e.pointerId);
        } catch {}
      }
    }

    if (!hasDragged.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const tabWidth = rect.width / 5;
    const insetX = 4;
    const rectWidth = tabWidth - insetX * 2;
    const maxLeft = rect.width - tabWidth + insetX;

    // Direct real-time horizontal tracking
    const newX = Math.max(insetX, Math.min(maxLeft, initialGliderX.current + deltaX));
    setDragTranslateX(newX);

    // Calculate nearest tab based on finger center
    const gliderCenter = newX + rectWidth / 2;
    const closestIndex = Math.max(0, Math.min(4, Math.floor(gliderCenter / tabWidth)));

    if (closestIndex !== previewIndexRef.current) {
      previewIndexRef.current = closestIndex;
      setPreviewIndex(closestIndex);
      haptics.selection();
    }
  };

  // Pointer Up / Cancel: Spring snap to closest option and execute action
  const handlePointerUpOrCancel = (e: React.PointerEvent) => {
    if (!isDragging) return;

    if (containerRef.current) {
      try {
        containerRef.current.releasePointerCapture(e.pointerId);
      } catch {}
    }

    const finalIndex = previewIndexRef.current;
    const targetTab = DOCK_TABS[finalIndex];

    setIsDragging(false);
    setDragTranslateX(null);

    if (hasDragged.current) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 200);

      haptics.light();

      if (targetTab.isDrawerTrigger) {
        onToggleDrawer();
      } else {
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
      haptics.light();
      router.push(tab.href);
    }
  };

  const currentSelection = isDragging ? previewIndex : activeIndex;

  // Premium rounded corner rectangle (squircle aesthetic covering both icon and text)
  const gliderRadius = "14px";

  return (
    <nav
      className={`glass-tab-bar lg:hidden z-50 px-1.5 py-1 shadow-2xl select-none ${
        isDragging ? "is-dragging" : ""
      }`}
      aria-label="Mobile Navigation Dock"
      style={{ touchAction: "pan-y" }}
    >
      <div
        ref={containerRef}
        id="mobile-dock-container"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        className="grid grid-cols-5 relative h-[60px] items-center text-center cursor-grab active:cursor-grabbing"
      >
        {/* 🍎 Sliding Fluid Rounded-Rectangle Glider (Follows finger during drag or springs into place) */}
        <div
          id="mobile-dock-glider"
          style={{
            transform: `translateX(${
              dragTranslateX !== null ? dragTranslateX : gliderStyle.left
            }px)`,
            width: `${gliderStyle.width || 60}px`,
            opacity: gliderStyle.opacity || (dragTranslateX !== null ? 1 : 0),
            height: "50px",
            top: "5px",
            borderRadius: gliderRadius,
          }}
        />

        {/* 5 Dock Tabs */}
        {DOCK_TABS.map((tab, index) => {
          const isActive = currentSelection === index;
          const Icon = tab.icon;

          const content = (
            <div
              className={`mobile-tab-inner relative z-10 flex flex-col items-center justify-center pointer-events-none transition-colors duration-200 ${
                isActive
                  ? "text-[#293581] dark:text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {tab.pulse && (
                <span className="absolute top-0 right-2 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ring-2 ring-white dark:ring-slate-900" />
              )}
              <div className="relative">
                <Icon
                  className="w-[18px] h-[18px] mb-1"
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
              </div>
              <span
                className={`text-[10px] tracking-tight leading-none whitespace-nowrap ${
                  isActive ? "font-bold" : "font-medium"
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
                onClick={(e) => handleTabClick(tab, index, e)}
                className={`mobile-tab-btn relative flex flex-col items-center justify-center h-[52px] transition-transform ${
                  isActive ? "is-active font-bold" : ""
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
              onClick={(e) => handleTabClick(tab, index, e)}
              className={`mobile-tab-btn relative flex flex-col items-center justify-center h-[52px] transition-transform ${
                isActive ? "is-active font-bold" : ""
              }`}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
