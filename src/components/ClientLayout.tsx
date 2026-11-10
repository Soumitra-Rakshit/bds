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

  // Dynamic Browser Tab Title Synchronization
  useEffect(() => {
    if (typeof document === "undefined") return;

    const PAGE_TITLES: Record<string, string> = {
      "/": "Bangladesh Debaters Society | বিতর্ক হোক সবার জন্য উন্মুক্ত",
      "/events": "BDS Tournaments | Bangladesh Debaters Society",
      "/tournaments": "Debate Calendar | Bangladesh Debaters Society",
      "/notices": "Notices & Circulars | Bangladesh Debaters Society",
      "/resources": "Resources & Motions | Bangladesh Debaters Society",
      "/leadership": "Executive Leadership | Bangladesh Debaters Society",
      "/contact": "Contact Us | Bangladesh Debaters Society",
      "/admin": "Admin Desk | Bangladesh Debaters Society",
    };

    const cleanPath = pathname.split("?")[0].replace(/\/$/, "") || "/";
    const matchedTitle =
      PAGE_TITLES[cleanPath] ||
      (cleanPath.startsWith("/events")
        ? "BDS Tournaments | Bangladesh Debaters Society"
        : cleanPath.startsWith("/tournaments")
        ? "Debate Calendar | Bangladesh Debaters Society"
        : cleanPath.startsWith("/notices")
        ? "Notices & Circulars | Bangladesh Debaters Society"
        : cleanPath.startsWith("/resources")
        ? "Resources & Motions | Bangladesh Debaters Society"
        : cleanPath.startsWith("/leadership")
        ? "Executive Leadership | Bangladesh Debaters Society"
        : cleanPath.startsWith("/contact")
        ? "Contact Us | Bangladesh Debaters Society"
        : "Bangladesh Debaters Society | বিতর্ক হোক সবার জন্য উন্মুক্ত");

    document.title = matchedTitle;
  }, [pathname]);

  // Adaptive Favicon Synchronization: dynamically swaps favicon based on browser/OS color scheme & in-app theme
  useEffect(() => {
    if (typeof window === "undefined") return;

    const setFavicon = () => {
      const isDark =
        document.documentElement.classList.contains("dark") ||
        (!document.documentElement.classList.contains("light") &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);

      const lightFavicon = "/favicon-light-32x32.png";
      const darkFavicon = "/favicon-dark-32x32.png";
      const selectedIcon = isDark ? darkFavicon : lightFavicon;

      // 1. Remove ALL existing icon links in head to force browser cache reset & tab re-paint
      const oldIcons = document.querySelectorAll(
        "link[rel*='icon'], link[rel='apple-touch-icon'], link[rel='shortcut icon']"
      );
      oldIcons.forEach((el) => el.remove());

      // 2. Append fresh icon link tags with cache-busting timestamp
      const version = Date.now();
      const link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/png";
      link.sizes = "32x32";
      link.href = `${selectedIcon}?v=${version}`;
      document.head.appendChild(link);

      const shortcutLink = document.createElement("link");
      shortcutLink.rel = "shortcut icon";
      shortcutLink.type = "image/png";
      shortcutLink.href = `${selectedIcon}?v=${version}`;
      document.head.appendChild(shortcutLink);

      const appleLink = document.createElement("link");
      appleLink.rel = "apple-touch-icon";
      appleLink.href = isDark ? `/favicon-dark.png?v=${version}` : `/apple-touch-icon.png?v=${version}`;
      document.head.appendChild(appleLink);
    };

    setFavicon();

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => setFavicon();
    mediaQuery.addEventListener("change", handleMediaChange);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.attributeName === "class") {
          setFavicon();
          break;
        }
      }
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      mediaQuery.removeEventListener("change", handleMediaChange);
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
        <div className="absolute inset-0 bg-[#f6fafc] dark:bg-[#080E1E] transition-colors duration-300" />
        
        {/* 🎨 BDS Official Org Color Ambient Liquid-Glass Glows (#4374DA, #96CCDE, #293581, #D1E8E7) */}
        <div className="absolute -top-[20%] -left-[10%] w-[65vw] h-[65vw] max-w-[850px] max-h-[850px] rounded-full bg-[#4374DA]/[0.08] dark:bg-[#293581]/[0.07] blur-[140px]" />
        <div className="absolute top-[35%] -right-[15%] w-[60vw] h-[60vw] max-w-[800px] max-h-[800px] rounded-full bg-[#96CCDE]/[0.12] dark:bg-[#4374DA]/[0.04] blur-[130px]" />
        <div className="absolute -bottom-[15%] left-[20%] w-[70vw] h-[70vw] max-w-[900px] max-h-[900px] rounded-full bg-[#D1E8E7]/[0.22] dark:bg-[#0D182E]/[0.12] blur-[150px]" />
        
        {/* Subtle Ambient Grain Texture across page canvas */}
        <div className="absolute inset-0 bg-grainy-noise opacity-30 dark:opacity-15 pointer-events-none" />
      </div>

      <RoutePreloader />
      <HapticsListener />
      
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 lg:pt-12 pb-32 md:pb-24 flex-1 w-full">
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
