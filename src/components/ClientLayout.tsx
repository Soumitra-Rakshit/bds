"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import MobileBottomDock from "./MobileBottomDock";
import RoutePreloader from "./RoutePreloader";
import CacheEngineBootstrap from "./CacheEngineBootstrap";
import HapticsListener from "./HapticsListener";
import FluidInputListener from "./FluidInputListener";
import ScrollHeaderBlur from "./ScrollHeaderBlur";
import SmoothWheelScroll from "./SmoothWheelScroll";
import PerformanceGuard from "./PerformanceGuard";
import MobilePageTransition from "./MobilePageTransition";
import PullToRefresh from "./PullToRefresh";
import { useCMS } from "@/context/CMSContext";
import { usePortal, isAdminHostname } from "@/context/PortalContext";
import { recordTrafficHit } from "@/lib/trafficAnalytics";
import { sendTrafficPing } from "@/lib/trafficClient";

const MobileDrawer = dynamic(() => import("./MobileDrawer"), { ssr: false });
const PreRegisterModal = dynamic(() => import("./PreRegisterModal"), { ssr: false });

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const { isAdminPortal } = usePortal();

  const [isClientSubdomain, setIsClientSubdomain] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsClientSubdomain(isAdminHostname(window.location.hostname));
    }
  }, [pathname]);

  const isAdmin = isAdminPortal || isClientSubdomain;

  useEffect(() => {
    if (isAdmin) return;

    // Send initial page hit beacon
    recordTrafficHit(pathname);

    // Maintain live presence heartbeat every 45s while the tab is active/visible
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    const interval = setInterval(() => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "visible" &&
        navigator.onLine !== false &&
        !nav.connection?.saveData
      ) {
        sendTrafficPing(pathname, true);
      }
    }, 45000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        sendTrafficPing(pathname, true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [pathname, isAdmin]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (isAdmin) {
      document.title = "Admin Desk | Bangladesh Debaters Society";
      return;
    }

    const PAGE_TITLES: Record<string, string> = {
      "/": "Bangladesh Debaters Society | বিতর্ক হোক সবার জন্য উন্মুক্ত",
      "/events": "BDS Tournaments | Bangladesh Debaters Society",
      "/tournaments": "Debate Calendar | Bangladesh Debaters Society",
      "/notices": "Notices & Circulars | Bangladesh Debaters Society",
      "/resources": "Resources & Motions | Bangladesh Debaters Society",
      "/leadership": "Executive Leadership | Bangladesh Debaters Society",
      "/contact": "Contact Us | Bangladesh Debaters Society",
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
  }, [pathname, isAdmin]);

  // Adaptive Favicon Synchronization: swaps favicon only when dark/light mode actually changes
  const lastDarkStateRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;

    const setFavicon = () => {
      const isDark =
        document.documentElement.classList.contains("dark") ||
        (!document.documentElement.classList.contains("light") &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);

      if (lastDarkStateRef.current === isDark) return;
      lastDarkStateRef.current = isDark;

      const lightFavicon = "/favicon-light-32x32.png";
      const darkFavicon = "/favicon-dark-32x32.png";
      const selectedIcon = isDark ? darkFavicon : lightFavicon;

      let link = document.getElementById("bds-dynamic-favicon") as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement("link");
        link.id = "bds-dynamic-favicon";
        link.rel = "icon";
        link.type = "image/png";
        link.sizes = "32x32";
        document.head.appendChild(link);
      }
      link.href = selectedIcon;

      let appleLink = document.getElementById("bds-dynamic-apple-icon") as HTMLLinkElement | null;
      if (!appleLink) {
        appleLink = document.createElement("link");
        appleLink.id = "bds-dynamic-apple-icon";
        appleLink.rel = "apple-touch-icon";
        document.head.appendChild(appleLink);
      }
      appleLink.href = isDark ? "/favicon-dark.png" : "/apple-touch-icon.png";

      const themeColor = isDark ? "#080E1E" : "#f6fafc";
      if (document.documentElement.style.backgroundColor) {
        document.documentElement.style.backgroundColor = "";
      }
      const existingMetas = document.querySelectorAll('meta[name="theme-color"]');
      if (existingMetas.length > 0) {
        existingMetas.forEach((m) => {
          m.removeAttribute("media");
          (m as HTMLMetaElement).content = themeColor;
        });
      } else {
        const themeMeta = document.createElement("meta");
        themeMeta.id = "bds-dynamic-theme-color";
        themeMeta.name = "theme-color";
        themeMeta.content = themeColor;
        document.head.appendChild(themeMeta);
      }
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
    tournaments,
    isPreRegisterModalOpen,
    preRegisterTournamentTitle,
    preRegisterTournament,
    preRegisterForcedPhase,
    openPreRegisterModal,
    closePreRegisterModal,
  } = useCMS();

  const handledDirectFormRef = useRef<string>("");
  useEffect(() => {
    if (typeof window === "undefined" || isAdmin || tournaments.length === 0) return;
    const search = window.location.search;
    if (!search || handledDirectFormRef.current === search) return;
    const params = new URLSearchParams(search);
    const registerTarget = params.get("register")?.trim();
    if (!registerTarget) return;
    const formParam = params.get("form")?.trim();
    const phase =
      formParam === "slot_confirmation" || formParam === "pre_registration"
        ? formParam
        : undefined;
    const norm = registerTarget.toLowerCase();
    const match = tournaments.find(
      (t) => t.id.toLowerCase() === norm || t.title.toLowerCase() === norm
    );
    if (match) {
      handledDirectFormRef.current = search;
      openPreRegisterModal(match.id, phase);
    }
  }, [tournaments, isAdmin, openPreRegisterModal]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);

  if (isAdmin) {
    return (
      <div
        id="bds-admin-portal-wrapper"
        className="min-h-screen min-h-[100dvh] w-full bg-[#F4F7FB] dark:bg-[#080E1E] text-[#0F172A] dark:text-[#F1F5F9] antialiased transition-colors duration-300"
      >
        <PerformanceGuard />
        <HapticsListener />
        <FluidInputListener />
        {children}
      </div>
    );
  }

  return (
    <div className="relative min-h-screen min-h-[100dvh] flex flex-col justify-between bg-[#f6fafc] dark:bg-[#080E1E] transition-colors duration-300 bds-shell-clip">
      <RoutePreloader />
      <CacheEngineBootstrap />
      <HapticsListener />
      <FluidInputListener />
      <ScrollHeaderBlur />
      <SmoothWheelScroll />
      <PerformanceGuard />
      
      <Header />
      
      {/* Elevated Gliding Page Sheet (BeeVrac curtain architecture: glides upward with rounded bottom lip & tactile cast shadow to unveil the recessed Footer underneath) */}
      <div
        id="bds-gliding-curtain"
        className="bds-gliding-curtain relative z-10 flex-1 flex flex-col w-full min-h-[calc(100dvh-76px)]"
      >
        {/* Ambient Glass Canvas Background Mesh clipped cleanly to the gliding curtain's rounded bottom corners */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none -z-10 overflow-hidden rounded-b-[inherit]"
        >
          <div className="absolute inset-0 bg-[#f6fafc] dark:bg-[#080E1E] transition-colors duration-300" />

          {/* BDS Official Org Color Ambient Liquid-Glass Glows (#4374DA, #96CCDE, #293581, #D1E8E7) */}
          <div
            className="absolute -top-[12%] -left-[10%] w-[75vw] h-[75vw] max-w-[1050px] max-h-[1050px] dark:hidden"
            style={{ background: "radial-gradient(circle, rgba(67,116,218,0.10) 0%, rgba(67,116,218,0.03) 45%, transparent 72%)" }}
          />
          <div
            className="absolute -top-[12%] -left-[10%] w-[75vw] h-[75vw] max-w-[1050px] max-h-[1050px] hidden dark:block"
            style={{ background: "radial-gradient(circle, rgba(41,53,129,0.14) 0%, rgba(41,53,129,0.04) 45%, transparent 72%)" }}
          />
          <div
            className="absolute top-[30%] -right-[15%] w-[70vw] h-[70vw] max-w-[980px] max-h-[980px] dark:hidden"
            style={{ background: "radial-gradient(circle, rgba(150,204,222,0.16) 0%, rgba(150,204,222,0.04) 45%, transparent 72%)" }}
          />
          <div
            className="absolute top-[30%] -right-[15%] w-[70vw] h-[70vw] max-w-[980px] max-h-[980px] hidden dark:block"
            style={{ background: "radial-gradient(circle, rgba(67,116,218,0.07) 0%, rgba(67,116,218,0.02) 45%, transparent 72%)" }}
          />
          <div
            className="absolute bottom-[2%] left-[15%] w-[80vw] h-[80vw] max-w-[1100px] max-h-[1100px] dark:hidden"
            style={{ background: "radial-gradient(circle, rgba(209,232,231,0.26) 0%, rgba(209,232,231,0.08) 45%, transparent 72%)" }}
          />
          <div
            className="absolute bottom-[2%] left-[15%] w-[80vw] h-[80vw] max-w-[1100px] max-h-[1100px] hidden dark:block"
            style={{ background: "radial-gradient(circle, rgba(13,24,46,0.22) 0%, rgba(13,24,46,0.06) 45%, transparent 72%)" }}
          />

          {/* Subtle Ambient Grain Texture across page sheet */}
          <div className="absolute inset-0 bg-grainy-noise opacity-30 dark:opacity-15 pointer-events-none" />
        </div>

        <PullToRefresh>
          <main className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${isHome ? "pt-2 sm:pt-3 lg:pt-6" : "pt-7 sm:pt-8 lg:pt-10"} pb-12 sm:pb-16 lg:pb-20 flex-1 w-full`}>
            <MobilePageTransition>
              {children}
            </MobilePageTransition>
          </main>
        </PullToRefresh>
      </div>

      <Footer />

      {/* Floating Liquid-Glass Mobile Bottom Dock (Hidden on PC/Desktop) */}
      <MobileBottomDock
        isDrawerOpen={drawerOpen}
        onCloseDrawer={() => setDrawerOpen(false)}
        onToggleDrawer={() => {
          if (drawerOpen) {
            setDrawerOpen(false);
          } else {
            setDrawerMounted(true);
            requestAnimationFrame(() => setDrawerOpen(true));
          }
        }}
      />

      {/* Mobile Drawer (Non-Redundant Secondary Gateway, lazy-loaded on first tap) */}
      {drawerMounted && (
        <MobileDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          onOpenRegisterModal={openPreRegisterModal}
        />
      )}

      {/* Phased Pre-Registration Modal */}
      <PreRegisterModal
        isOpen={isPreRegisterModalOpen}
        tournament={preRegisterTournament}
        tournamentTitle={preRegisterTournamentTitle}
        forcedPhase={preRegisterForcedPhase}
        onClose={closePreRegisterModal}
      />
    </div>
  );
}
