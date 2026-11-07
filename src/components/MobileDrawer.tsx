"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import { X, Shield, BookOpen, PlusCircle, Headphones, ChevronRight, Sun, Moon } from "lucide-react";

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenRegisterModal: (tournamentTitle: string) => void;
}

export default function MobileDrawer({ isOpen, onClose, onOpenRegisterModal }: MobileDrawerProps) {
  const { brand, socials } = useCMS();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const toggleTheme = () => {
    const html = document.documentElement;
    if (html.classList.contains("dark")) {
      html.classList.remove("dark");
      html.classList.add("light");
    } else {
      html.classList.remove("light");
      html.classList.add("dark");
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-md md:hidden smooth-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute right-0 top-0 bottom-0 w-80 sm:w-88 bg-white/95 dark:bg-[#071324]/95 text-slate-900 dark:text-slate-100 backdrop-blur-2xl p-5 shadow-[-16px_0_40px_rgba(0,0,0,0.35)] flex flex-col justify-between border-l border-slate-200/80 dark:border-white/10 overflow-y-auto no-scrollbar smooth-drawer-entrance">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-200/80 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0B2545] flex items-center justify-center text-amber-300 shadow-sm border border-amber-400/20">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </div>
              <div>
                <div className="font-bold text-sm tracking-tight text-[#0B2545] dark:text-white font-editorial-en flex items-center gap-1.5">
                  <span>BDS Secretariat</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-sans font-semibold border border-amber-500/20">
                    Est. {brand.foundingYear}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-editorial-bn font-semibold">
                  {brand.sloganBn}
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Navigation Drawer"
              className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 active:scale-95 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Action Card: BDS Pre-Registration CTA */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 to-[#0B2545] text-white shadow-md border border-white/10 relative overflow-hidden">
            <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-emerald-500/20 rounded-full blur-xl pointer-events-none" />
            <div className="flex items-center justify-between text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-1">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Pre-Registration Open
              </span>
              <span className="text-slate-400 font-normal">BDS Tournaments</span>
            </div>
            <div className="font-bold text-sm text-white mb-2 font-editorial-en">BDS Invitationals 2026</div>
            <button
              onClick={() => {
                onClose();
                onOpenRegisterModal("BDS Invitationals 2026");
              }}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-95 transition"
            >
              <span>Pre-Register Team Delegation</span>
            </button>
          </div>

          {/* Section 1: Institutional Governance (Non-redundant) */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1 pt-1">
              Organization & Governance
            </div>

            <Link
              href="/#about"
              prefetch={true}
              onClick={onClose}
              className="group w-full text-left p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between transition active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 flex items-center justify-center border border-blue-200 dark:border-blue-500/20 shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0B2545] dark:group-hover:text-amber-400 transition-colors">
                    About BDS
                  </div>
                  <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-tight">
                    Founding charter, mission & 35-yr legacy
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition-transform shrink-0" />
            </Link>

            <Link
              href="/leadership"
              prefetch={true}
              onClick={onClose}
              className="group w-full text-left p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between transition active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-center justify-center border border-amber-200 dark:border-amber-500/20 shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0B2545] dark:group-hover:text-amber-400 transition-colors">
                    Executive Tenures & Council
                  </div>
                  <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-tight">
                    Current EC, Past Presidents & Advisory
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition-transform shrink-0" />
            </Link>
          </div>

          {/* Section 2: Knowledge & Circuit Services */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1 pt-1">
              Knowledge & Circuit Services
            </div>

            <Link
              href="/resources"
              prefetch={true}
              onClick={onClose}
              className="group w-full text-left p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between transition active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 flex items-center justify-center border border-emerald-200 dark:border-emerald-500/20 shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0B2545] dark:group-hover:text-amber-400 transition-colors">
                    Resources & Motions Bank
                  </div>
                  <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-tight">
                    Adjudication rubrics, debate handbooks
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition-transform shrink-0" />
            </Link>

            <Link
              href="/tournaments#submit"
              prefetch={true}
              onClick={onClose}
              className="group w-full text-left p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between transition active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 flex items-center justify-center border border-purple-200 dark:border-purple-500/20 shrink-0">
                  <PlusCircle className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0B2545] dark:group-hover:text-amber-400 transition-colors">
                      Submit Tournament
                    </span>
                    <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 font-semibold border border-purple-200 dark:border-purple-500/30">
                      External
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-tight">
                    List external club competition on BDS
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition-transform shrink-0" />
            </Link>

            <Link
              href="/contact"
              prefetch={true}
              onClick={onClose}
              className="group w-full text-left p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between transition active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center border border-teal-200 dark:border-teal-500/20 shrink-0">
                  <Headphones className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0B2545] dark:group-hover:text-amber-400 transition-colors">
                    Contact & Secretariat
                  </div>
                  <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-tight">
                    Official inquiries & district wings
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition-transform shrink-0" />
            </Link>
          </div>

          {/* Section 3: In-Drawer Utility (Theme Switcher) */}
          <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
              Preferences
            </div>
            <button
              onClick={toggleTheme}
              className="w-full p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 flex items-center justify-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 active:scale-95 transition"
            >
              <Sun className="w-4 h-4 text-amber-500 dark:hidden" />
              <Moon className="w-4 h-4 text-cyan-400 hidden dark:block" />
              <span>Toggle Dark / Light Theme</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3.5 border-t border-slate-200/80 dark:border-white/10 space-y-2.5">
          <div className="flex items-center justify-center gap-3">
            <a
              href={socials.facebook}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Official BDS Facebook"
              className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-white/20 transition"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>
          </div>
          <div className="text-[10px] text-center text-slate-600 dark:text-slate-400 font-sans">
            Bangladesh Debaters Society • Est. {brand.foundingYear}
          </div>
        </div>
      </div>
    </div>
  );
}
