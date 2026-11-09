"use client";

import React, { useState, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import MobileBottomDock from "./MobileBottomDock";
import MobileDrawer from "./MobileDrawer";
import PreRegisterModal from "./PreRegisterModal";
import RoutePreloader from "./RoutePreloader";
import HapticsListener from "./HapticsListener";
import MobilePageTransition from "./MobilePageTransition";
import { useCMS } from "@/context/CMSContext";
import { usePortal } from "@/context/PortalContext";
import { recordTrafficHit } from "@/lib/trafficAnalytics";

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isAdminPortal } = usePortal();

  // Multi-tier backend verification: context flag, path, search param, or subdomain host
  const isSubdomainParam = searchParams.get("subdomain") === "desk";
  const [isClientSubdomain, setIsClientSubdomain] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const host = window.location.hostname.toLowerCase();
      const isSub =
        host.startsWith("desk.") ||
        host.startsWith("admin.") ||
        host.startsWith("executive.");
      const hasParam = window.location.search.includes("subdomain=desk");
      setIsClientSubdomain(isSub || hasParam);
    }
  }, [pathname, searchParams]);

  const isAdmin =
    isAdminPortal ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/desk") ||
    pathname.startsWith("/admin-cloaked") ||
    isSubdomainParam ||
    isClientSubdomain;

  useEffect(() => {
    if (!isAdmin) {
      recordTrafficHit(pathname);
    }
  }, [pathname, isAdmin]);

  // Adaptive Favicon Synchronization: dynamically swaps favicon based on browser/OS color scheme & in-app theme
  useEffect(() => {
    if (typeof window === "undefined") return;

    const updateFavicon = () => {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const isDarkMode = document.documentElement.classList.contains("dark") || prefersDark;
      const faviconHref = isDarkMode ? "/favicon-dark.png" : "/favicon-light.png";

      let link = document.querySelector<HTMLLinkElement>("link[data-dynamic-favicon='true']");
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        link.setAttribute("data-dynamic-favicon", "true");
        document.head.appendChild(link);
      }
      link.href = faviconHref;
    };

    updateFavicon();

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener("change", updateFavicon);

    const observer = new MutationObserver(() => updateFavicon());
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      mediaQuery.removeEventListener("change", updateFavicon);
      observer.disconnect();
    };
  }, []);

  const {
    isPreRegisterModalOpen,
    preRegisterTournamentTitle,
    openPreRegisterModal,
    closePreRegisterModal,
  } = useCMS();

  const [drawerOpen, setDrawerOpen] = useState(false);

  if (isAdmin) {
    return (
      <div id="bds-admin-portal-wrapper" className="min-h-screen w-full bg-slate-950 text-slate-100 antialiased font-sans">
        {children}
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col justify-between">
      {/* 🌌 Ambient Glass Canvas Background Mesh (eliminates flat #FFFFFF, provides optical depth behind cards) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none -z-10 overflow-hidden"
      >
        <div className="absolute inset-0 bg-[#f4f7fb] dark:bg-[#071324] transition-colors duration-300" />
        
        {/* Soft Radial Ambient Color Glows */}
        <div className="absolute -top-[20%] -left-[10%] w-[65vw] h-[65vw] max-w-[850px] max-h-[850px] rounded-full bg-sky-400/[0.07] dark:bg-sky-500/[0.05] blur-[90px]" />
        <div className="absolute top-[35%] -right-[15%] w-[60vw] h-[60vw] max-w-[800px] max-h-[800px] rounded-full bg-amber-400/[0.05] dark:bg-amber-500/[0.035] blur-[100px]" />
        <div className="absolute -bottom-[15%] left-[20%] w-[70vw] h-[70vw] max-w-[900px] max-h-[900px] rounded-full bg-rose-400/[0.035] dark:bg-indigo-500/[0.045] blur-[110px]" />
        
        {/* Subtle Ambient Grain Texture across page canvas */}
        <div className="absolute inset-0 bg-grainy-noise opacity-30 dark:opacity-15 pointer-events-none" />
      </div>

      <RoutePreloader />
      <HapticsListener />
      
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 lg:pt-20 pb-32 md:pb-24 flex-1 w-full">
        <MobilePageTransition>
          {children}
        </MobilePageTransition>
      </main>

      <Footer />

      {/* Floating Liquid-Glass Mobile Bottom Dock (Hidden on PC/Desktop) */}
      <MobileBottomDock onToggleDrawer={() => setDrawerOpen(true)} />

      {/* Mobile Drawer (Non-Redundant Secondary Gateway) */}
      <MobileDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onOpenRegisterModal={openPreRegisterModal}
      />

      {/* Phased Pre-Registration Modal (Triggered across BDS Tournaments) */}
      <PreRegisterModal
        isOpen={isPreRegisterModalOpen}
        tournamentTitle={preRegisterTournamentTitle}
        onClose={closePreRegisterModal}
      />
    </div>
  );
}
