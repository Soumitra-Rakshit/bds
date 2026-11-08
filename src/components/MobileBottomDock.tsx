"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Calendar, FileText, BookOpen, Menu } from "lucide-react";
import { haptics } from "@/lib/haptics";

interface MobileBottomDockProps {
  onToggleDrawer: () => void;
}

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export default function MobileBottomDock({ onToggleDrawer }: MobileBottomDockProps) {
  const pathname = usePathname();
  const [gliderStyle, setGliderStyle] = useState({ left: 0, width: 0, opacity: 0 });

  interface TabItem {
    id: string;
    label: string;
    href: string;
    icon: any;
    pulse?: boolean;
  }

  // Home placed in the middle (Tab index 2 in 5-column layout: Calendar, Notices, Home, Resources, Menu)
  const tabs: TabItem[] = [
    { id: "tournaments", label: "Calendar", href: "/tournaments", icon: Calendar },
    { id: "notices", label: "Notices", href: "/notices", icon: FileText },
    { id: "home", label: "Home", href: "/", icon: Home },
    { id: "resources", label: "Resources", href: "/resources", icon: BookOpen },
  ];

  const checkIsActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  useIsomorphicLayoutEffect(() => {
    const updateGlider = () => {
      let matchedTabEl: HTMLElement | null = null;
      for (const tab of tabs) {
        if (checkIsActive(tab.href)) {
          matchedTabEl = document.querySelector(`[data-dock-id="${tab.id}"]`) as HTMLElement;
          break;
        }
      }

      if (matchedTabEl && matchedTabEl.offsetWidth > 0) {
        const insetX = 2;
        setGliderStyle({
          left: matchedTabEl.offsetLeft + insetX,
          width: Math.max(matchedTabEl.offsetWidth - insetX * 2, 44),
          opacity: 1,
        });
      } else {
        setGliderStyle((prev) => ({ ...prev, opacity: 0 }));
      }
    };

    updateGlider();
    window.addEventListener("resize", updateGlider);

    return () => {
      window.removeEventListener("resize", updateGlider);
    };
  }, [pathname]);

  return (
    <nav
      className="glass-tab-bar md:hidden z-50 px-2.5 py-1.5 shadow-2xl"
      aria-label="Mobile Navigation Dock"
    >
      <div
        id="mobile-dock-container"
        className="grid grid-cols-5 relative h-[52px] sm:h-[54px] items-center text-center"
      >
        {/* Sliding Fluid Convex Glider (Covers whole icon and text properly) */}
        <div
          id="mobile-dock-glider"
          style={{
            transform: `translateX(${gliderStyle.left}px)`,
            width: `${gliderStyle.width}px`,
            opacity: gliderStyle.opacity,
            height: "46px",
            top: "3px",
            borderRadius: "16px",
          }}
        />

        {/* Tab 1: Calendar */}
        {tabs.slice(0, 2).map((tab) => {
          const isActive = checkIsActive(tab.href);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              prefetch={true}
              data-dock-id={tab.id}
              className={`mobile-tab-btn relative z-10 flex flex-col items-center justify-center h-[50px] transition-colors duration-200 active:scale-95 ${
                isActive
                  ? "text-[#0B2545] dark:text-white font-extrabold"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white font-medium"
              }`}
            >
              {tab.pulse && (
                <span className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ring-2 ring-white dark:ring-slate-900" />
              )}
              <Icon className="w-[19px] h-[19px] mb-0.5" strokeWidth={isActive ? 2.3 : 1.8} />
              <span className="text-[11px] font-semibold tracking-tight leading-none">{tab.label}</span>
            </Link>
          );
        })}

        {/* Tab 3: HOME IN THE EXACT MIDDLE */}
        {(() => {
          const homeTab = tabs[2];
          const isActive = checkIsActive(homeTab.href);
          const Icon = homeTab.icon;
          return (
            <Link
              key={homeTab.id}
              href={homeTab.href}
              prefetch={true}
              data-dock-id={homeTab.id}
              className={`mobile-tab-btn relative z-10 flex flex-col items-center justify-center h-[50px] transition-colors duration-200 active:scale-95 ${
                isActive
                  ? "text-[#0B2545] dark:text-white font-extrabold"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white font-medium"
              }`}
            >
              <div className="relative">
                <Icon className="w-[20px] h-[20px] mb-0.5" strokeWidth={isActive ? 2.4 : 2} />
              </div>
              <span className="text-[11px] font-bold tracking-tight leading-none">{homeTab.label}</span>
            </Link>
          );
        })()}

        {/* Tab 4: Resources */}
        {(() => {
          const resTab = tabs[3];
          const isActive = checkIsActive(resTab.href);
          const Icon = resTab.icon;
          return (
            <Link
              key={resTab.id}
              href={resTab.href}
              prefetch={true}
              data-dock-id={resTab.id}
              className={`mobile-tab-btn relative z-10 flex flex-col items-center justify-center h-[50px] transition-colors duration-200 active:scale-95 ${
                isActive
                  ? "text-[#0B2545] dark:text-white font-extrabold"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white font-medium"
              }`}
            >
              <Icon className="w-[19px] h-[19px] mb-0.5" strokeWidth={isActive ? 2.3 : 1.8} />
              <span className="text-[11px] font-semibold tracking-tight leading-none">{resTab.label}</span>
            </Link>
          );
        })()}

        {/* Tab 5: Menu Trigger */}
        <button
          onClick={() => {
            haptics.medium();
            onToggleDrawer();
          }}
          id="m-tab-menu"
          aria-label="Open Institutional Menu"
          data-haptic="medium"
          className="mobile-tab-btn relative z-10 flex flex-col items-center justify-center h-[50px] text-slate-600 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white active:scale-95 font-medium"
        >
          <Menu className="w-[19px] h-[19px] mb-0.5" strokeWidth={1.8} />
          <span className="text-[11px] font-semibold tracking-tight leading-none">Menu</span>
        </button>
      </div>
    </nav>
  );
}
