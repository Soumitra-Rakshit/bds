"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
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

  if (!isOpen) return null;

  // Secondary destinations NOT present on mobile bottom dock
  // Direct, clean page names and functional details (no custom/poetic marketing labels)
  const secondaryPages = [
    {
      id: "events",
      title: "Events",
      subtitle: "Official BDS tournaments, invitationals & championships",
      href: "/events",
      badge: "Apex",
      icon: Trophy,
      color: "from-amber-500/20 to-orange-500/20 text-amber-600 dark:text-amber-400 border-amber-500/30",
    },
    {
      id: "leadership",
      title: "Leadership",
      subtitle: "Executive committee members, presidential tenures & advisory board",
      href: "/leadership",
      icon: Users,
      color: "from-blue-500/20 to-indigo-500/20 text-blue-600 dark:text-blue-400 border-blue-500/30",
    },
    {
      id: "about",
      title: "About",
      subtitle: "Constitution, organizational charter & 35-year institutional history",
      href: "/#about",
      icon: Shield,
      color: "from-emerald-500/20 to-teal-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    },
    {
      id: "submit",
      title: "Submit Tournament",
      subtitle: "Register external club tournaments to the debate calendar",
      href: "/tournaments#submit",
      badge: "Circuit",
      icon: PlusCircle,
      color: "from-purple-500/20 to-pink-500/20 text-purple-600 dark:text-purple-400 border-purple-500/30",
    },
    {
      id: "contact",
      title: "Contact",
      subtitle: "Direct executive desk contacts, emails & inquiries",
      href: "/contact",
      icon: Headphones,
      color: "from-cyan-500/20 to-sky-500/20 text-cyan-600 dark:text-cyan-400 border-cyan-500/30",
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/60 dark:bg-black/80 backdrop-blur-md md:hidden smooth-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute right-0 top-0 bottom-0 w-[86vw] max-w-sm bg-white/95 dark:bg-[#071324]/95 text-slate-900 dark:text-slate-100 backdrop-blur-2xl p-4 sm:p-5 shadow-[-20px_0_50px_rgba(0,0,0,0.4)] flex flex-col justify-between border-l border-slate-200/80 dark:border-white/10 overflow-y-auto no-scrollbar smooth-drawer-entrance">
        
        {/* Top Content */}
        <div className="space-y-3.5">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0B2545] to-[#134074] flex items-center justify-center text-amber-300 shadow-md border border-amber-400/30 shrink-0">
                <svg className="w-4.5 h-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </div>
              <div>
                <div className="font-extrabold text-[13.5px] tracking-tight text-[#0B2545] dark:text-white uppercase leading-tight font-editorial-en flex items-center gap-1.5">
                  <span>BDS Directory</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-sans font-semibold border border-amber-500/20">
                    Est. {brand.foundingYear}
                  </span>
                </div>
                <div className="text-[11.5px] text-rose-700 dark:text-rose-400 font-editorial-bn font-semibold leading-tight mt-0.5">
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
              className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 active:scale-95 transition shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* AI Semantic Instant Search Bar */}
          <div className="space-y-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tournaments, notices, rules..."
                className="w-full pl-8 pr-7 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* AI Word Prediction / Autocomplete Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <span className="text-[9.5px] font-bold text-slate-400 uppercase shrink-0 flex items-center gap-0.5">
                <Sparkles className="w-2.5 h-2.5 text-amber-500" />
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
                  className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/5 whitespace-nowrap shrink-0 transition"
                >
                  {word}
                </button>
              ))}
            </div>
          </div>

          {/* Live Search Results View (Shown when searching) */}
          {searchQuery.trim() ? (
            <div className="space-y-1.5 pt-1 animate-fade-in">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 flex items-center justify-between">
                <span>AI Search Matches</span>
                <span>{searchResults.length} found</span>
              </div>

              {searchResults.length > 0 ? (
                <div className="space-y-1 max-h-[58vh] overflow-y-auto no-scrollbar">
                  {searchResults.map((res) => (
                    <Link
                      key={res.id}
                      href={res.href}
                      prefetch={true}
                      onClick={onClose}
                      className="block p-2 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/5 hover:bg-blue-50/60 dark:hover:bg-white/[0.08] transition active:scale-[0.98]"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-[#0B2545] dark:text-white truncate">
                          {res.title}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-semibold shrink-0">
                          {res.category}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {res.subtitle}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-xs text-slate-400">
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
                      <span className="text-[10px] font-semibold text-amber-300 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20">
                        {ongoingTournament.format}
                      </span>
                    )}
                  </div>

                  <div className="font-bold text-sm text-white mb-1 font-editorial-en line-clamp-1">
                    {ongoingTournament.title}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-300 mb-2.5">
                    <Calendar className="w-3 h-3 text-amber-400 shrink-0" />
                    <span className="truncate">{ongoingTournament.dates || "Currently In Progress"}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href="/events"
                      prefetch={true}
                      onClick={onClose}
                      className="flex-1 py-1.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center justify-center gap-1 transition"
                    >
                      <span>Details</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                    <button
                      onClick={() => {
                        onClose();
                        onOpenRegisterModal(ongoingTournament.title);
                      }}
                      className="flex-1 py-1.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 shadow-sm active:scale-95 transition"
                    >
                      <Sparkles className="w-3 h-3 text-slate-950" />
                      <span>Pre-Register</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Standard Page Destinations (Clean Page Names & Functional Subtitles) */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 pt-0.5">
                  Page Navigation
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
                      className="group w-full text-left p-2.5 rounded-2xl bg-slate-50/70 hover:bg-slate-100 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200/60 dark:border-white/5 flex items-center justify-between transition-all duration-200 active:scale-[0.98]"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-8.5 h-8.5 rounded-xl bg-gradient-to-br ${page.color} flex items-center justify-center border shadow-xs shrink-0 group-hover:scale-105 transition-transform`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs sm:text-[13px] font-bold text-[#0B2545] dark:text-white group-hover:text-blue-600 dark:group-hover:text-amber-400 transition-colors">
                              {page.title}
                            </span>
                            {page.badge && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-bold border border-blue-200 dark:border-blue-500/30 uppercase tracking-wider">
                                {page.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-1 mt-0.5 font-sans">
                            {page.subtitle}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 ml-1" />
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Bottom space - Pre-register team button cleanly removed as requested */}
        <div className="py-1" />

      </div>
    </div>
  );
}
