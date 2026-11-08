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
      <RoutePreloader />
      <HapticsListener />
      <div>
        <Header />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 lg:pt-20 pb-32 md:pb-24">
          {children}
        </main>
      </div>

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
