"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Trophy, Users, FileText, Menu } from "lucide-react";

interface MobileBottomDockProps {
  onToggleDrawer: () => void;
}

export default function MobileBottomDock({ onToggleDrawer }: MobileBottomDockProps) {
  const pathname = usePathname();
  const [gliderStyle, setGliderStyle] = useState({ left: 0, width: 0, opacity: 0 });

  const tabs = [
    { id: "home", label: "Home", href: "/", icon: Home },
    { id: "events", label: "Events", href: "/events", icon: Trophy, pulse: true },
    { id: "tournaments", label: "Circuit", href: "/tournaments", icon: Users },
    { id: "notices", label: "Notices", href: "/notices", icon: FileText },
  ];

  useEffect(() => {
    const activeTab = document.querySelector(`[data-dock-href="${pathname}"]`) as HTMLElement;
    if (activeTab) {
      setGliderStyle({
        left: activeTab.offsetLeft,
        width: activeTab.offsetWidth,
        opacity: 1,
      });
    } else {
      setGliderStyle((prev) => ({ ...prev, opacity: 0 }));
    }
  }, [pathname]);

  return (
    <nav
      className="glass-tab-bar md:hidden fixed bottom-4 left-4 right-4 max-w-[370px] mx-auto rounded-full z-50 px-2 py-1.5 shadow-2xl"
      aria-label="Mobile Navigation Dock"
    >
      <div id="mobile-dock-container" className="grid grid-cols-5 relative gap-1 h-12 text-[10px] font-semibold items-center text-center">
        {/* Sliding Fluid Glider */}
        <div
          id="mobile-dock-glider"
          style={{
            transform: `translateX(${gliderStyle.left}px)`,
            width: `${gliderStyle.width}px`,
            opacity: gliderStyle.opacity,
            height: "40px",
          }}
        />

        {tabs.map((tab) => {
          const isActive = pathname === tab.href;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              data-dock-href={tab.href}
              className={`mobile-tab-btn relative z-10 transition-colors duration-200 active:scale-95 ${
                isActive
                  ? "text-[#0B2545] dark:text-white font-extrabold"
                  : "text-slate-700 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white font-medium"
              }`}
            >
              {tab.pulse && (
                <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              )}
              <Icon className="w-5 h-5 mb-0.5" strokeWidth={isActive ? 2.2 : 1.8} />
              <span>{tab.label}</span>
            </Link>
          );
        })}

        {/* 5th Tab: Menu Trigger */}
        <button
          onClick={onToggleDrawer}
          id="m-tab-menu"
          aria-label="Open Institutional Menu"
          className="mobile-tab-btn relative z-10 text-slate-700 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white active:scale-95 font-medium"
        >
          <Menu className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
          <span>Menu</span>
        </button>
      </div>
    </nav>
  );
}
