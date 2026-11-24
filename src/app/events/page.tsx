"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import { getTournamentCategories, sanitizeFeeDisplay } from "@/content/siteContent";
import BlurUpImage from "@/components/BlurUpImage";
import { haptics } from "@/lib/haptics";
import {
  Calendar,
  MapPin,
  Users,
  Tag,
  ArrowRight,
  ExternalLink,
  CheckCircle,
  Clock,
  Sparkles,
  Globe,
} from "lucide-react";

export default function EventsPage() {
  const { tournaments, openPreRegisterModal } = useCMS();
  const [filterFormat, setFilterFormat] = useState("all");
  const [timelineFilter, setTimelineFilter] = useState<"upcoming" | "past">("upcoming");

  // User's current local date in YYYY-MM-DD
  const todayStr = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

  const bdsTournaments = (tournaments || []).filter((t) => {
    // 0. Upcoming vs Past Timeline Filter (Calculated by user's current date)
    const tEnd = t.endDate || t.startDate;
    const isClosed = t.status === "Registration Closed";

    if (timelineFilter === "upcoming") {
      if (tEnd && tEnd < todayStr) return false;
      if (isClosed && (!tEnd || tEnd < todayStr)) return false;
    } else if (timelineFilter === "past") {
      const isPastDate = Boolean(tEnd && tEnd < todayStr);
      if (!isPastDate && !isClosed) return false;
    }

    if (filterFormat === "all") return true;
    return t.format === filterFormat;
  });

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
              BDS Tournaments
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2 max-w-2xl leading-relaxed">
              Signature championships, invitationals, and parliamentary tournaments organized by Bangladesh Debaters Society.
            </p>
          </div>

          {/* Controls: Segmented Upcoming/Past Capsule + Format Filter side-by-side */}
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {/* 📅 Segmented Upcoming / Past Toggle: Premium Sliding Liquid Pill with Haptics */}
            <div 
              role="radiogroup" 
              aria-label="Events Timeline Filter"
              className="relative inline-flex items-center p-1 rounded-full min-h-[44px] glass-surface-subtle bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs"
            >
              {/* 🌊 Sliding Fluid Glider Pill */}
              <div
                className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none block dark:hidden"
                style={{
                  transform: timelineFilter === "upcoming" ? "translateX(0)" : "translateX(calc(100% + 0px))",
                  background: "linear-gradient(135deg, #FFFFFF 0%, #F0F4FF 100%)",
                  boxShadow: "0 2px 8px -1px rgba(11, 37, 69, 0.16), 0 1px 3px 0 rgba(0, 0, 0, 0.08), inset 0 1px 1px 0 #FFFFFF",
                  border: "1px solid rgba(255, 255, 255, 0.9)"
                }}
              />
              <div
                className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none hidden dark:block"
                style={{
                  transform: timelineFilter === "upcoming" ? "translateX(0)" : "translateX(calc(100% + 0px))",
                  background: "linear-gradient(180deg, rgba(67, 116, 218, 0.28) 0%, rgba(20, 29, 58, 0.5) 100%)",
                  boxShadow: "0 2px 8px 0 rgba(0, 0, 0, 0.35), inset 0 1px 1px 0 rgba(255, 255, 255, 0.15)",
                  border: "1px solid rgba(255, 255, 255, 0.14)"
                }}
              />
              <button
                type="button"
                role="radio"
                aria-checked={timelineFilter === "upcoming"}
                onClick={() => {
                  setTimelineFilter("upcoming");
                  haptics.light();
                }}
                className={`relative z-10 min-h-[36px] w-[90px] sm:w-[100px] flex items-center justify-center rounded-full text-xs sm:text-sm font-bold transition-colors duration-200 cursor-pointer select-none active:scale-95 ${
                  timelineFilter === "upcoming"
                    ? "text-[#293581] dark:text-white font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
                }`}
              >
                Upcoming
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={timelineFilter === "past"}
                onClick={() => {
                  setTimelineFilter("past");
                  haptics.light();
                }}
                className={`relative z-10 min-h-[36px] w-[90px] sm:w-[100px] flex items-center justify-center rounded-full text-xs sm:text-sm font-bold transition-colors duration-200 cursor-pointer select-none active:scale-95 ${
                  timelineFilter === "past"
                    ? "text-[#293581] dark:text-white font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
                }`}
              >
                Past
              </button>
            </div>

            {/* Format Filter */}
            <div className="flex items-center gap-2">
              <select
                value={filterFormat}
                onChange={(e) => setFilterFormat(e.target.value)}
                className="glass-input min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-bold text-[#0B2545] dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-white dark:bg-slate-900">All Formats</option>
                <option value="AP" className="bg-white dark:bg-slate-900">Asian Parliamentary (AP 3v3)</option>
                <option value="BP" className="bg-white dark:bg-slate-900">British Parliamentary (BP 2v2)</option>
                <option value="Traditionals" className="bg-white dark:bg-slate-900">Traditional Debates</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Tournaments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {bdsTournaments.map((tournament) => {
          const isPreRegOpen = tournament.status === "Pre-Registration Open";
          const hasEventUrl = Boolean(
            tournament.facebookEventUrl &&
            !tournament.isFacebookUrlTba &&
            tournament.facebookEventUrl.trim() !== "" &&
            tournament.facebookEventUrl.trim().toUpperCase() !== "TBA"
          );
          const cats = getTournamentCategories(tournament);

          return (
            <div
              key={tournament.id}
              className="bds-cv-auto editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4 transition-all duration-300 group"
            >
              <div className="space-y-4">
                {/* Visual Banner */}
                {true ? (
                  <div className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-900 shadow-sm">
                    <BlurUpImage
                      src={tournament.imageUrl || "/images/bds-default-cover.jpg"}
                      alt={tournament.title}
                      fallbackText={tournament.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      containerClassName="w-full h-full"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent pointer-events-none" />

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-1.5 pointer-events-none">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {cats.slice(0, 2).map((cat) => (
                          <span
                            key={cat}
                            className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md bg-black/65 text-white border border-white/20"
                          >
                            {cat}
                          </span>
                        ))}
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md bg-[#293581]/90 text-white border border-white/20">
                          {tournament.format || "AP"}
                        </span>
                      </div>

                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold backdrop-blur-md bg-emerald-950/80 text-emerald-300 border border-emerald-400/30 flex items-center gap-1 shrink-0">
                        <CheckCircle className="w-3 h-3 text-emerald-400" />
                        <span>BDS Official</span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {cats.slice(0, 2).map((cat) => (
                        <span
                          key={cat}
                          className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/20"
                        >
                          {cat}
                        </span>
                      ))}
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10">
                        {tournament.format || "AP"}
                      </span>
                    </div>

                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Official</span>
                    </span>
                  </div>
                )}

                {/* Title & Metadata */}
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-[#0B2545] dark:text-white font-editorial-en group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors line-clamp-2">
                    {tournament.title}
                  </h3>
                  <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                    Organized by: <strong className="text-slate-700 dark:text-slate-200 font-semibold">{tournament.organizer}</strong>
                  </div>
                </div>

                {/* Key Spec Card */}
                <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>Location:</span>
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1 text-right truncate">
                      {tournament.isLocationTba || tournament.locationType === "TBA" ? (
                        <span className="text-amber-600 dark:text-amber-400 font-bold">TBA</span>
                      ) : tournament.locationType === "Online" ? (
                        <span className="text-[#4374DA] dark:text-[#96CCDE] font-bold flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          <span>Online (Virtual)</span>
                        </span>
                      ) : (
                        <span className="truncate">{[tournament.venue, tournament.city].filter(Boolean).join(", ") || "Dhaka"}</span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Schedule:</span>
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                      {tournament.dates || "Scheduled for 2026"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
                      <Tag className="w-3.5 h-3.5 text-slate-400" />
                      <span>Registration Fee:</span>
                    </span>
                    <strong className={`font-bold text-right ${
                      tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA"
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-slate-800 dark:text-slate-200"
                    }`}>
                      {tournament.isFeeTba ? "TBA" : sanitizeFeeDisplay(tournament.teamFee)}
                    </strong>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>Total Slots:</span>
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                      {tournament.isSlotsTba ? "TBA" : `${tournament.totalSlots || 32} Teams Cap`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Direct Action Buttons: Pre-Register & See the Event */}
              <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center gap-2.5 w-full">
                {isPreRegOpen && (
                  <button
                    type="button"
                    onClick={() => openPreRegisterModal(tournament.title)}
                    className="flex-1 min-h-[42px] px-3.5 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] flex items-center justify-center text-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition shadow-xs cursor-pointer"
                  >
                    <span>Pre-Register</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}

                {hasEventUrl ? (
                  <a
                    href={tournament.facebookEventUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs sm:text-[13px] font-bold flex items-center justify-center text-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition ${
                      isPreRegOpen
                        ? "flex-1 btn-bds-secondary"
                        : "w-full btn-bds-primary shadow-xs"
                    }`}
                  >
                    <span>See the Event</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ) : (
                  <div
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-medium flex items-center justify-center text-center gap-1.5 whitespace-nowrap border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 select-none ${
                      isPreRegOpen ? "flex-1" : "w-full"
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                    <span>Event Not Launched</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Gateway to National Debate Calendar */}
      <div className="p-6 rounded-3xl editorial-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-base sm:text-lg text-[#0B2545] dark:text-white font-editorial-en">
            Looking for Independent Club & University Tournaments?
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Explore the unified schedule of verified debate festivals across all 64 districts in Bangladesh.
          </p>
        </div>

        <Link
          href="/tournaments"
          className="min-h-[44px] px-6 rounded-full btn-bds-primary text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shrink-0"
        >
          <span>Browse Debate Calendar</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
