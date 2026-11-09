"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import BDSBrandLogo from "./BDSBrandLogo";
import {
  X,
  Trophy,
  Users,
  Shield,
  PlusCircle,
  Headphones,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Radio,
  Calendar,
  Search,
} from "lucide-react";
import { getAIPredictions, searchPublicKnowledge, PublicSearchResult } from "@/lib/publicAISearch";
import { haptics } from "@/lib/haptics";

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenRegisterModal: (tournamentTitle: string) => void;
}

export default function MobileDrawer({ isOpen, onClose, onOpenRegisterModal }: MobileDrawerProps) {
  const { brand, tournaments, circuitTournaments, notices, leadership, resources } = useCMS();
  const [searchQuery, setSearchQuery] = useState("");

  // Close drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Reset search when opening/closing
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery("");
    }
  }, [isOpen]);

  // Check if any BDS tournament is currently ongoing / live
  const ongoingTournament = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    return (tournaments || []).find((t) => {
      const s = (t.status || "").toLowerCase();
      const isLiveStatus = s === "ongoing" || s === "live" || s === "in progress";
      const isLiveDate = Boolean(t.startDate && t.endDate && today >= t.startDate && today <= t.endDate);
      return isLiveStatus || isLiveDate;
    });
  }, [tournaments]);

  // AI Predictive words
  const predictiveWords = useMemo(() => {
    return getAIPredictions(searchQuery, 4);
  }, [searchQuery]);

  // Behind-the-scenes AI Semantic Search Engine
  const searchResults: PublicSearchResult[] = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchPublicKnowledge(searchQuery, {
      tournaments,
      circuitTournaments,
      notices,
      leadership,
      resources,
    });
  }, [searchQuery, tournaments, circuitTournaments, notices, leadership, resources]);

  // Secondary destinations NOT present on mobile bottom dock
  const secondaryPages = [
    {
      id: "events",
      title: "BDS Tournaments",
      subtitle: "Official BDS championships, invitationals & flagships",
      href: "/events",
      badge: "Official",
      icon: Trophy,
      color: "bg-[#4374DA]/10 text-[#4374DA] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border-[#4374DA]/25",
    },
    {
      id: "leadership",
      title: "Executive Tenures",
      subtitle: "Executive committee members & presidential tenures",
      href: "/leadership",
      icon: Users,
      color: "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300 border-indigo-500/25",
    },
    {
      id: "about",
      title: "About BDS",
      subtitle: "Constitution, charter & 35-year institutional history",
      href: "/#about",
      icon: Shield,
      color: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/25",
    },
    {
      id: "submit",
      title: "Submit Tournament",
      subtitle: "Register external club tournaments to the calendar",
      href: "/tournaments#submit",
      badge: "Circuit",
      icon: PlusCircle,
      color: "bg-purple-500/10 text-purple-600 dark:bg-purple-500/20 dark:text-purple-300 border-purple-500/25",
    },
    {
      id: "contact",
      title: "Contact Us",
      subtitle: "Direct executive desk contacts, emails & inquiries",
      href: "/contact",
      icon: Headphones,
      color: "bg-cyan-500/10 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-300 border-cyan-500/25",
    },
  ];

  return (
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-[90] bg-black/60 dark:bg-black/80 lg:hidden transition-all duration-300 ease-out ${
        isOpen
          ? "opacity-100 backdrop-blur-md pointer-events-auto visible"
          : "opacity-0 backdrop-blur-none pointer-events-none invisible"
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`absolute right-0 top-0 bottom-0 w-[86vw] max-w-sm bg-white/95 dark:bg-[#080E1E]/95 text-slate-900 dark:text-slate-100 backdrop-blur-2xl p-4 sm:p-5 shadow-[-20px_0_50px_rgba(0,0,0,0.4)] flex flex-col justify-between border-l border-slate-200/80 dark:border-white/10 overflow-y-auto no-scrollbar transition-transform duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        
        {/* Top Content */}
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-200/80 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <BDSBrandLogo
                className="w-10 h-10"
                size={40}
              />
              <div>
                <div className="font-extrabold text-[13.5px] tracking-tight text-[#0B2545] dark:text-white uppercase leading-tight font-editorial-en flex items-center gap-1.5">
                  <span>BDS Directory</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#4374DA]/10 text-[#4374DA] dark:text-[#96CCDE] font-sans font-semibold border border-[#4374DA]/20">
                    Est. {brand.foundingYear}
                  </span>
                </div>
                <div className="text-[11.5px] text-rose-600 dark:text-rose-400 font-editorial-bn font-semibold leading-tight mt-0.5">
                  {brand.sloganBn}
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                haptics.light();
                onClose();
              }}
              aria-label="Close Menu"
              data-haptic="light"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 active:scale-95 transition shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* AI Semantic Instant Search Bar */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tournaments, notices, rules..."
                className="w-full min-h-[42px] pl-9 pr-8 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4374DA]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* AI Word Prediction / Autocomplete Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#4374DA] dark:text-[#96CCDE]" />
                Predict:
              </span>
              {predictiveWords.map((word) => (
                <button
                  key={word}
                  type="button"
                  data-haptic="selection"
                  onClick={() => {
                    haptics.selection();
                    setSearchQuery(word);
                  }}
                  className="text-[10.5px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 whitespace-nowrap shrink-0 transition"
                >
                  {word}
                </button>
              ))}
            </div>
          </div>

          {/* Live Search Results View (Shown when searching) */}
          {searchQuery.trim() ? (
            <div className="space-y-2 pt-1 animate-fade-in">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 px-1 flex items-center justify-between">
                <span>Search Matches</span>
                <span>{searchResults.length} found</span>
              </div>

              {searchResults.length > 0 ? (
                <div className="space-y-1.5 max-h-[58vh] overflow-y-auto no-scrollbar">
                  {searchResults.map((res) => (
                    <Link
                      key={res.id}
                      href={res.href}
                      prefetch={true}
                      onClick={onClose}
                      className="block p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 hover:bg-blue-50/60 dark:hover:bg-white/[0.08] transition active:scale-[0.98]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0B2545] dark:text-white truncate">
                          {res.title}
                        </span>
                        <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-semibold shrink-0">
                          {res.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {res.subtitle}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-xs text-slate-400">
                  No direct matches found. Tap a suggested word above to explore.
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Conditional: Ongoing BDS Tournament (Shown ONLY if currently ongoing/live) */}
              {ongoingTournament && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-950/80 via-slate-900 to-[#0B2545] text-white shadow-lg border border-rose-500/30 relative overflow-hidden animate-fade-in">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold uppercase tracking-wider border border-rose-500/40">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                      <Radio className="w-3 h-3 text-rose-400 animate-spin" />
                      <span>Live Ongoing Tournament</span>
                    </div>
                    {ongoingTournament.format && (
                      <span className="text-[10px] font-semibold text-[#96CCDE] bg-[#4374DA]/20 px-2 py-0.5 rounded-full border border-[#96CCDE]/30">
                        {ongoingTournament.format}
                      </span>
                    )}
                  </div>

                  <div className="font-bold text-sm text-white mb-1 font-editorial-en line-clamp-1">
                    {ongoingTournament.title}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-300 mb-3">
                    <Calendar className="w-3.5 h-3.5 text-[#96CCDE] shrink-0" />
                    <span className="truncate">{ongoingTournament.dates || "Currently In Progress"}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href="/events"
                      prefetch={true}
                      onClick={onClose}
                      className="flex-1 min-h-[38px] py-1.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center justify-center gap-1 transition"
                    >
                      <span>Details</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                    <button
                      onClick={() => {
                        onClose();
                        onOpenRegisterModal(ongoingTournament.title);
                      }}
                      className="flex-1 min-h-[38px] py-1.5 px-3 rounded-xl btn-bds-primary text-xs flex items-center justify-center gap-1 font-bold"
                    >
                      <Sparkles className="w-3 h-3 text-white" />
                      <span>Pre-Register</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Standard Page Destinations */}
              <div className="space-y-2">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 px-1 pt-0.5">
                  Institutional Directory
                </div>

                {secondaryPages.map((page, index) => {
                  const Icon = page.icon;
                  return (
                    <Link
                      key={page.id}
                      href={page.href}
                      prefetch={true}
                      onClick={onClose}
                      style={{ animationDelay: `${index * 40}ms` }}
                      className="group w-full text-left p-3 rounded-2xl bg-slate-50/80 hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/10 flex items-center justify-between transition-all duration-200 active:scale-[0.98]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl ${page.color} flex items-center justify-center border shadow-xs shrink-0 group-hover:scale-105 transition-transform`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-[13px] font-bold text-[#0B2545] dark:text-white group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors">
                              {page.title}
                            </span>
                            {page.badge && (
                              <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-[#4374DA]/10 dark:bg-[#4374DA]/20 text-[#4374DA] dark:text-[#96CCDE] font-bold border border-[#4374DA]/20 uppercase tracking-wider">
                                {page.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-1 mt-0.5 font-sans">
                            {page.subtitle}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Bottom Primary CTA as required by Institutional Command Hub spec */}
        <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-white/10">
          <button
            type="button"
            onClick={() => {
              const targetTitle = ongoingTournament?.title || tournaments?.[0]?.title || "BDS Invitationals 2026";
              onClose();
              onOpenRegisterModal(targetTitle);
            }}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl btn-bds-primary font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm active:scale-95 transition"
          >
            <Trophy className="w-4 h-4" />
            <span>Pre-Register Team Delegation</span>
          </button>
        </div>

      </div>
    </div>
  );
}
