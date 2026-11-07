"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import MobileBottomDock from "./MobileBottomDock";
import MobileDrawer from "./MobileDrawer";
import PreRegisterModal from "./PreRegisterModal";
import { CMSProvider } from "@/context/CMSContext";

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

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
          <main key={pathname} className="max-w-7xl mx-auto px-4 sm:px-8 py-6 pb-24 md:pb-16 smooth-page-transition">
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
