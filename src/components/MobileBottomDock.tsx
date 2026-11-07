"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Calendar, FileText, BookOpen, Menu } from "lucide-react";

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

  const tabs: TabItem[] = [
    { id: "home", label: "Home", href: "/", icon: Home },
    { id: "tournaments", label: "Calander", href: "/tournaments", icon: Calendar },
    { id: "notices", label: "Notices", href: "/notices", icon: FileText },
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
        const insetX = 4;
        setGliderStyle({
          left: matchedTabEl.offsetLeft + insetX,
          width: Math.max(matchedTabEl.offsetWidth - insetX * 2, 36),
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
      className="glass-tab-bar md:hidden z-50 px-2 py-1 shadow-2xl"
      aria-label="Mobile Navigation Dock"
    >
      <div
        id="mobile-dock-container"
        className="grid grid-cols-5 relative h-[44px] items-center text-center"
      >
        {/* Sliding Fluid Convex Glider */}
        <div
          id="mobile-dock-glider"
          style={{
            transform: `translateX(${gliderStyle.left}px)`,
            width: `${gliderStyle.width}px`,
            opacity: gliderStyle.opacity,
            height: "36px",
            top: "4px",
          }}
        />

        {tabs.map((tab) => {
          const isActive = checkIsActive(tab.href);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              prefetch={true}
              data-dock-id={tab.id}
              className={`mobile-tab-btn relative z-10 flex flex-col items-center justify-center h-[44px] transition-colors duration-200 active:scale-95 ${
                isActive
                  ? "text-[#0B2545] dark:text-white font-extrabold"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white font-medium"
              }`}
            >
              {tab.pulse && (
                <span className="absolute top-1 right-2.5 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ring-2 ring-white dark:ring-slate-900" />
              )}
              <Icon className="w-[18px] h-[18px] mb-0.5" strokeWidth={isActive ? 2.2 : 1.8} />
              <span className="text-[10px] tracking-tight leading-none">{tab.label}</span>
            </Link>
          );
        })}

        {/* 5th Tab: Menu Trigger */}
        <button
          onClick={onToggleDrawer}
          id="m-tab-menu"
          aria-label="Open Institutional Menu"
          className="mobile-tab-btn relative z-10 flex flex-col items-center justify-center h-[44px] text-slate-600 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white active:scale-95 font-medium"
        >
          <Menu className="w-[18px] h-[18px] mb-0.5" strokeWidth={1.8} />
          <span className="text-[10px] tracking-tight leading-none">Menu</span>
        </button>
      </div>
    </nav>
  );
}
