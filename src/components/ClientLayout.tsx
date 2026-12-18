"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import MobileBottomDock from "./MobileBottomDock";
const RoutePreloader = dynamic(() => import("./RoutePreloader"), { ssr: false });
const NavigationWatchdog = dynamic(() => import("./NavigationWatchdog"), { ssr: false });
const CacheEngineBootstrap = dynamic(() => import("./CacheEngineBootstrap"), { ssr: false });
const HapticsListener = dynamic(() => import("./HapticsListener"), { ssr: false });
const FluidInputListener = dynamic(() => import("./FluidInputListener"), { ssr: false });
import ScrollHeaderBlur from "./ScrollHeaderBlur";
import PerformanceGuard from "./PerformanceGuard";
import MobilePageTransition from "./MobilePageTransition";
import PullToRefresh from "./PullToRefresh";
import { useCMS } from "@/context/CMSContext";
import { usePortal, isAdminHostname } from "@/context/PortalContext";
const HeroOilyFluidCanvas = dynamic(() => import("./HeroOilyFluidCanvas"), { ssr: false });

const MobileDrawer = dynamic(() => import("./MobileDrawer"), { ssr: false });
const PreRegisterModal = dynamic(() => import("./PreRegisterModal"), { ssr: false });
const SmoothWheelScroll = dynamic(() => import("./SmoothWheelScroll"), { ssr: false });

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const { isAdminPortal } = usePortal();
  const isAdminPath = Boolean(
    pathname && (pathname === "/admin" || pathname.startsWith("/admin/"))
  );

  const [isClientSubdomain, setIsClientSubdomain] = useState(false);
  const [isDesktopFinePointer, setIsDesktopFinePointer] = useState(false);

  useEffect(() => {
    setIsDesktopFinePointer(
      window.innerWidth >= 1024 && window.matchMedia("(pointer: fine)").matches
    );
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsClientSubdomain(isAdminHostname(window.location.hostname));
    }
  }, [pathname]);

  const isAdmin = isAdminPortal || isAdminPath || isClientSubdomain;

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
      "/404": "404 — Page Not Found | Bangladesh Debaters Society",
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
      const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const isDark =
        document.documentElement.classList.contains("dark") ||
        (!document.documentElement.classList.contains("light") && systemDark);

      const isInitialRun = lastDarkStateRef.current === null;
      if (lastDarkStateRef.current === isDark) return;
      lastDarkStateRef.current = isDark;

      if (!isInitialRun || isDark !== systemDark) {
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
      }

      const themeColor = isDark ? "#080E1E" : "#f6fafc";
      if (document.documentElement.style.backgroundColor) {
        document.documentElement.style.backgroundColor = "";
      }
      const existingThemeMetas = document.querySelectorAll('meta[name="theme-color"]');
      if (existingThemeMetas.length === 1 && existingThemeMetas[0].getAttribute("content") === themeColor) {
        return;
      }
      if (existingThemeMetas.length > 0) {
        existingThemeMetas[0].setAttribute("content", themeColor);
        for (let i = 1; i < existingThemeMetas.length; i++) {
          existingThemeMetas[i].remove();
        }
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
    tournamentForms,
    isPreRegisterModalOpen,
    preRegisterTournamentTitle,
    preRegisterTournament,
    preRegisterForcedPhase,
    preRegisterForcedFormId,
    openPreRegisterModal,
    closePreRegisterModal,
  } = useCMS();

  const handledDirectFormRef = useRef<string>("");
  useEffect(() => {
    if (typeof window === "undefined" || isAdmin) return;
    const search = window.location.search;
    if (!search || handledDirectFormRef.current === search) return;
    const params = new URLSearchParams(search);
    const registerTarget = params.get("register")?.trim();
    const formParam = params.get("form")?.trim();
    if (!registerTarget && !formParam) return;

    let timer: number | null = null;
    if (registerTarget && tournaments.length > 0) {
      const norm = registerTarget.toLowerCase();
      const match = tournaments.find(
        (t) => t.id.toLowerCase() === norm || t.title.toLowerCase() === norm
      );
      if (match) {
        handledDirectFormRef.current = search;
        timer = window.setTimeout(() => {
          openPreRegisterModal(match.id, formParam || undefined);
        }, 180);
      }
    } else if (!registerTarget && formParam && (tournaments.length > 0 || tournamentForms.length > 0)) {
      const connectedTournament = tournaments.find(
        (t) =>
          t.activeFormId === formParam ||
          (Array.isArray(t.attachedFormIds) && t.attachedFormIds.includes(formParam))
      );
      const matchedForm = tournamentForms.find((f) => f.id === formParam);
      if (connectedTournament || matchedForm) {
        handledDirectFormRef.current = search;
        timer = window.setTimeout(() => {
          openPreRegisterModal(
            connectedTournament?.id || matchedForm?.config.title || "BDS Form",
            formParam
          );
        }, 180);
      }
    }

    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [tournaments, tournamentForms, isAdmin, openPreRegisterModal]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [fluidReady, setFluidReady] = useState(false);
  const [smoothScrollReady, setSmoothScrollReady] = useState(false);
  const [bgUtilsReady, setBgUtilsReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || isAdmin) return;
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let fluidIdle: number | null = null;
    let fluidTimer: ReturnType<typeof setTimeout> | null = null;
    let scrollIdle: number | null = null;
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;

    let fluidTriggered = false;
    const triggerFluid = () => {
      if (fluidTriggered) return;
      fluidTriggered = true;
      if (document.documentElement.dataset.perfTier === "lite") return;
      setFluidReady(true);
    };

    const scheduleFluid = () => {
      if (window.innerWidth < 1024) {
        const onInteract = () => triggerFluid();
        window.addEventListener("touchstart", onInteract, { once: true, passive: true });
        window.addEventListener("pointerdown", onInteract, { once: true, passive: true });
        window.addEventListener("scroll", onInteract, { once: true, passive: true });
        window.addEventListener("pointermove", onInteract, { once: true, passive: true });
        fluidTimer = setTimeout(() => {
          window.removeEventListener("touchstart", onInteract);
          window.removeEventListener("pointerdown", onInteract);
          window.removeEventListener("scroll", onInteract);
          window.removeEventListener("pointermove", onInteract);
          triggerFluid();
        }, 3200);
        return;
      }
      if (typeof winWithIdle.requestIdleCallback === "function") {
        fluidIdle = winWithIdle.requestIdleCallback(triggerFluid, { timeout: 1200 });
      } else {
        fluidTimer = setTimeout(triggerFluid, 400);
      }
    };

    if (document.readyState === "complete") {
      scheduleFluid();
    } else {
      window.addEventListener("load", scheduleFluid, { once: true });
    }

    const enableSmoothScroll = () => setSmoothScrollReady(true);
    window.addEventListener("wheel", enableSmoothScroll, { once: true, passive: true });
    if (typeof winWithIdle.requestIdleCallback === "function") {
      scrollIdle = winWithIdle.requestIdleCallback(enableSmoothScroll, { timeout: 2000 });
    } else {
      scrollTimer = setTimeout(enableSmoothScroll, 1200);
    }

    let bgIdle: number | null = null;
    let bgTimer: ReturnType<typeof setTimeout> | null = null;
    const enableBgUtils = () => setBgUtilsReady(true);
    const scheduleBgUtils = () => {
      if (typeof winWithIdle.requestIdleCallback === "function") {
        bgIdle = winWithIdle.requestIdleCallback(enableBgUtils, { timeout: 1500 });
      } else {
        bgTimer = setTimeout(enableBgUtils, 600);
      }
    };
    if (document.readyState === "complete") {
      scheduleBgUtils();
    } else {
      window.addEventListener("load", scheduleBgUtils, { once: true });
    }

    return () => {
      window.removeEventListener("load", scheduleFluid);
      window.removeEventListener("load", scheduleBgUtils);
      window.removeEventListener("wheel", enableSmoothScroll);
      if (fluidIdle !== null) winWithIdle.cancelIdleCallback?.(fluidIdle);
      if (fluidTimer !== null) clearTimeout(fluidTimer);
      if (scrollIdle !== null) winWithIdle.cancelIdleCallback?.(scrollIdle);
      if (scrollTimer !== null) clearTimeout(scrollTimer);
      if (bgIdle !== null) winWithIdle.cancelIdleCallback?.(bgIdle);
      if (bgTimer !== null) clearTimeout(bgTimer);
    };
  }, [isAdmin]);

  if (isAdmin) {
    return (
      <div
        id="bds-admin-portal-wrapper"
        className="min-h-[100svh] w-full bg-[#F4F7FB] dark:bg-[#080E1E] text-[#0F172A] dark:text-[#F1F5F9] antialiased transition-colors duration-300"
      >
        <PerformanceGuard />
        <HapticsListener />
        <PullToRefresh>{children}</PullToRefresh>
      </div>
    );
  }

  return (
    <div className="relative min-h-[100svh] flex flex-col justify-between bg-[#f6fafc] dark:bg-[#080E1E] transition-colors duration-300 bds-shell-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#293581] focus:text-white focus:text-sm focus:font-bold focus:shadow-lg"
      >
        Skip to main content
      </a>
      {bgUtilsReady && (
        <>
          <RoutePreloader />
          <NavigationWatchdog />
          <CacheEngineBootstrap />
          <HapticsListener />
          <FluidInputListener />
        </>
      )}
      <ScrollHeaderBlur />
      {isDesktopFinePointer && smoothScrollReady && <SmoothWheelScroll />}
      <PerformanceGuard />
      
      <Header />
      
      {/* Elevated Gliding Page Sheet (BeeVrac curtain architecture: glides upward with rounded bottom lip & tactile cast shadow to unveil the recessed Footer underneath) */}
      <div
        id="bds-gliding-curtain"
        className="bds-gliding-curtain relative z-10 flex-1 flex flex-col w-full min-h-[calc(100svh-76px)]"
      >
        {/* Ambient Glass Canvas Background Mesh clipped cleanly to the gliding curtain's rounded bottom corners */}
        <div
          aria-hidden="true"
          className="absolute -top-[calc(env(safe-area-inset-top,0px)+96px)] inset-x-0 bottom-0 pointer-events-none -z-10 overflow-clip rounded-b-[inherit] [contain:layout_style]"
          style={{ clipPath: "inset(0px round 0px 0px var(--bds-curtain-radius, 28px) var(--bds-curtain-radius, 28px))" }}
        >
          <div className="absolute inset-0 bg-[#f6fafc] dark:bg-[#080E1E] transition-colors duration-300" />

          {/* Global Interactive Oily Fluid Backdrop across all public pages (Mobile, Tablet & PC) */}
          <div className="fixed inset-0 w-full h-full pointer-events-none overflow-hidden">
            {fluidReady && <HeroOilyFluidCanvas layer="backdrop" />}
            <div aria-hidden="true" className="absolute inset-0 z-[3] bds-frozen-crisp-grain" />
          </div>

          {/* BDS Official Org Color Ambient Liquid-Glass Glows (#4374DA, #96CCDE, #293581, #D1E8E7) */}
          <div
            className="absolute -top-[140px] -left-[10%] w-[75vw] h-[75vw] max-w-[1050px] max-h-[1050px] dark:hidden"
            style={{ background: "radial-gradient(circle, rgba(67,116,218,0.10) 0%, rgba(67,116,218,0.03) 45%, transparent 72%)" }}
          />
          <div
            className="absolute -top-[140px] -left-[10%] w-[75vw] h-[75vw] max-w-[1050px] max-h-[1050px] hidden dark:block"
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
          <main id="main-content" className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${isHome ? "pt-0 sm:pt-3 lg:pt-6" : "pt-7 sm:pt-9 lg:pt-12"} pb-12 sm:pb-16 lg:pb-20 flex-1 w-full`}>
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
      {isPreRegisterModalOpen && (
        <PreRegisterModal
          isOpen={isPreRegisterModalOpen}
          tournament={preRegisterTournament}
          tournamentTitle={preRegisterTournamentTitle}
          forcedPhase={preRegisterForcedPhase}
          forcedFormId={preRegisterForcedFormId}
          onClose={closePreRegisterModal}
        />
      )}
    </div>
  );
}
