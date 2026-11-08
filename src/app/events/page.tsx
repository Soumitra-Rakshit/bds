"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import {
  Trophy,
  Calendar,
  MapPin,
  Users,
  Tag,
  ArrowRight,
  ExternalLink,
  CheckCircle,
  Clock,
  Sparkles,
} from "lucide-react";

export default function EventsPage() {
  const { tournaments, openPreRegisterModal } = useCMS();
  const [filterFormat, setFilterFormat] = useState("all");

  const bdsTournaments = (tournaments || []).filter((t) => {
    if (filterFormat === "all") return true;
    return t.format === filterFormat;
  });

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider border border-emerald-500/20 w-fit mb-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            <span>Official BDS Championships</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
            BDS Tournaments
          </h1>
          <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2.5 max-w-2xl leading-relaxed">
            Signature championships, invitationals, and parliamentary tournaments organized by Bangladesh Debaters Society.
          </p>
        </div>

        {/* Format Filter */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs font-bold text-slate-500">Format:</span>
          <select
            value={filterFormat}
            onChange={(e) => setFilterFormat(e.target.value)}
            className="px-4 py-2 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-bold text-[#0B2545] dark:text-white shadow-sm focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20 cursor-pointer"
          >
            <option value="all">All Debate Formats</option>
            <option value="AP">Asian Parliamentary (AP 3v3)</option>
            <option value="BP">British Parliamentary (BP 2v2)</option>
            <option value="Traditionals">Traditional Debates</option>
          </select>
        </div>
      </div>

      {/* Tournaments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
        {bdsTournaments.map((tournament) => {
          const isPreRegOpen = tournament.status === "Pre-Registration Open";
          const hasEventUrl = Boolean(
            tournament.facebookEventUrl &&
            !tournament.isFacebookUrlTba &&
            tournament.facebookEventUrl.trim() !== "" &&
            tournament.facebookEventUrl.trim().toUpperCase() !== "TBA"
          );

          return (
            <div
              key={tournament.id}
              className="editorial-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4 hover:shadow-xl transition-all duration-300 group"
            >
              <div className="space-y-4">
                {/* Visual Banner */}
                {tournament.imageUrl ? (
                  <div className="relative w-full h-44 sm:h-48 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-900">
                    <img
                      src={tournament.imageUrl}
                      alt={tournament.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent pointer-events-none" />

                    {/* Top Badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(tournament.categories || ["Open"]).slice(0, 3).map((cat) => (
                          <span
                            key={cat}
                            className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md bg-black/60 text-white border border-white/20"
                          >
                            {cat}
                          </span>
                        ))}
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md bg-[#0B2545]/90 text-white border border-white/20">
                          {tournament.format || "AP"}
                        </span>
                      </div>

                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold backdrop-blur-md bg-emerald-950/80 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-emerald-400" />
                        <span>BDS Official</span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(tournament.categories || ["Open"]).map((cat) => (
                        <span
                          key={cat}
                          className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                        >
                          {cat}
                        </span>
                      ))}
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#0B2545] text-white">
                        {tournament.format || "AP"}
                      </span>
                    </div>

                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Official</span>
                    </span>
                  </div>
                )}

                {/* Title & Metadata */}
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-[#0B2545] dark:text-white font-editorial-en group-hover:text-blue-600 dark:group-hover:text-amber-300 transition-colors">
                    {tournament.title}
                  </h3>
                  <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                    Organized by: <strong className="text-slate-700 dark:text-slate-200 font-semibold">{tournament.organizer}</strong>
                  </div>
                </div>

                {/* Key Spec Card */}
                <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      Location:
                    </span>
                    <span className="font-bold text-right truncate max-w-[180px]">
                      {tournament.isLocationTba ? "TBA" : (tournament.venue || tournament.city || "Dhaka")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Schedule:
                    </span>
                    <span className="font-bold text-right">
                      {tournament.dates || "Scheduled for 2026"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Tag className="w-3.5 h-3.5 text-slate-400" />
                      Registration Fee:
                    </span>
                    <span className="font-bold text-right text-amber-700 dark:text-amber-300">
                      {tournament.isFeeTba ? "TBA" : tournament.teamFee}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      Total Slots:
                    </span>
                    <span className="font-bold text-right">
                      {tournament.isSlotsTba ? "Slots: TBA" : `${tournament.totalSlots || 32} Teams Cap`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Direct Action Buttons: Pre-Register & See the Event */}
              <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center gap-2">
                {isPreRegOpen && (
                  <button
                    type="button"
                    onClick={() => openPreRegisterModal(tournament.title)}
                    className="flex-1 py-2 px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-[13px] flex items-center justify-center gap-1.5 transition active:scale-[0.98] shadow-xs cursor-pointer"
                  >
                    <span>Pre-Register Team</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {hasEventUrl ? (
                  <a
                    href={tournament.facebookEventUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`py-2 px-3.5 rounded-xl text-xs sm:text-[13px] font-bold transition flex items-center justify-center gap-1.5 active:scale-[0.98] ${
                      isPreRegOpen
                        ? "flex-1 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
                        : "w-full bg-[#0B2545] hover:bg-[#133E68] text-white shadow-xs"
                    }`}
                  >
                    <span>See the Event</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <div
                    className={`py-2 px-3.5 rounded-xl text-xs sm:text-[13px] font-medium flex items-center justify-center gap-1.5 border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 select-none ${
                      isPreRegOpen ? "flex-1" : "w-full"
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    <span>Event Not Launched</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Gateway to National Debate Calendar */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-[#0B2545]/5 to-blue-500/5 dark:from-white/5 dark:to-white/5 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-sm sm:text-base text-[#0B2545] dark:text-white font-editorial-en">
            Looking for Independent Club & University Tournaments?
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Explore the unified schedule of verified debate festivals across all 64 districts in Bangladesh.
          </p>
        </div>

        <Link
          href="/tournaments"
          className="h-10 px-5 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs font-bold transition flex items-center justify-center gap-2 shrink-0 active:scale-95 shadow-sm"
        >
          <span>Browse Debate Calendar</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
