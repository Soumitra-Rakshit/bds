"use client";

import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import MobileBottomDock from "./MobileBottomDock";
import MobileDrawer from "./MobileDrawer";
import PreRegisterModal from "./PreRegisterModal";
import { CMSProvider } from "@/context/CMSContext";
import { recordTrafficHit } from "@/lib/trafficAnalytics";

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

  useEffect(() => {
    if (!isAdmin) {
      recordTrafficHit(pathname);
    }
  }, [pathname, isAdmin]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [selectedTournament, setSelectedTournament] = useState("BDS Invitationals 2026");

  const openRegisterModal = (title?: string) => {
    if (title) setSelectedTournament(title);
    setRegisterModalOpen(true);
  };

  if (isAdmin) {
    return (
      <CMSProvider>
        <div className="min-h-screen bg-slate-950 text-slate-100 antialiased font-sans">
          {children}
        </div>
      </CMSProvider>
    );
  }

  return (
    <CMSProvider>
      <div className="relative min-h-screen flex flex-col justify-between">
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
          onOpenRegisterModal={openRegisterModal}
        />

        {/* Phased Pre-Registration Modal */}
        <PreRegisterModal
          isOpen={registerModalOpen}
          tournamentTitle={selectedTournament}
          onClose={() => setRegisterModalOpen(false)}
        />
      </div>
    </CMSProvider>
  );
}
