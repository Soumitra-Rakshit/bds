"use client";

import React, { useState } from "react";
import { useCMS } from "@/context/CMSContext";
import { TournamentItem, getTournamentCategories, TOURNAMENT_CATEGORIES } from "@/content/siteContent";
import { Trophy, ArrowRight, Filter, ExternalLink, MapPin, Globe } from "lucide-react";
import PreRegisterModal from "@/components/PreRegisterModal";

export default function EventsPage() {
  const { tournaments } = useCMS();
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [selectedTournamentForModal, setSelectedTournamentForModal] = useState<string | null>(null);

  const categories = ["all", ...TOURNAMENT_CATEGORIES];

  const filteredTournaments =
    selectedCat === "all"
      ? tournaments
      : tournaments.filter((t) => {
          const cats = getTournamentCategories(t);
          return cats.includes(selectedCat as any) || t.category?.includes(selectedCat);
        });

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Page Header */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] sm:text-xs font-bold uppercase tracking-wider border border-amber-500/20 w-fit mb-2">
              Championship Circuit
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
              BDS Tournaments
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2.5 max-w-2xl leading-relaxed">
              National Invitationals & Sanctioned Inter-Institutional Debating Championships
            </p>
          </div>
        </div>

        {/* Real Debate Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar pt-2">
          <span className="text-xs font-bold text-slate-500 uppercase shrink-0 flex items-center gap-1.5 mr-1">
            <Filter className="w-3.5 h-3.5" /> Division:
          </span>
          {categories.map((cat) => {
            const isSelected = selectedCat === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCat(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap ${
                  isSelected
                    ? "bg-[#0B2545] text-white dark:bg-amber-400 dark:text-[#0B2545] shadow-sm"
                    : "bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-300"
                }`}
              >
                {cat === "all" ? "All Categories" : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tournaments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
        {filteredTournaments.map((tournament: TournamentItem) => (
          <div
            key={tournament.id}
            className="editorial-card rounded-3xl p-6 sm:p-7 space-y-4 text-[#0B2545] dark:text-white flex flex-col justify-between overflow-hidden"
          >
            <div className="space-y-2.5">
              {tournament.imageUrl && (
                <div className="relative w-full h-40 sm:h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-900 group">
                  <img
                    src={tournament.imageUrl}
                    alt={tournament.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {getTournamentCategories(tournament).map((cat) => (
                    <span
                      key={cat}
                      className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/50 dark:text-amber-300 uppercase"
                    >
                      {cat}
                    </span>
                  ))}
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-purple-100 text-purple-900 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 uppercase">
                    {tournament.format}
                  </span>
                  {tournament.isSignature && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-400/30 uppercase">
                      ★ Upcoming Event
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  {tournament.status}
                </span>
              </div>

              <h2 className="text-base sm:text-lg font-bold font-editorial-en flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{tournament.title}</span>
              </h2>

              <p className="text-xs text-slate-600 dark:text-slate-400">{tournament.description}</p>

              <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Venue / Location:</span>
                  <div className="flex items-center gap-1.5 font-semibold text-right max-w-[65%]">
                    {tournament.isLocationTba || tournament.locationType === "TBA" ? (
                      <span className="text-amber-500 font-bold flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> Location: TBA
                      </span>
                    ) : tournament.locationType === "Online" ? (
                      <span className="text-blue-600 dark:text-cyan-400 font-bold flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5" /> Online (Discord / Virtual)
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-slate-800 dark:text-slate-200 truncate">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {[tournament.venue, tournament.city].filter(Boolean).join(", ") || "Bangladesh"}
                        </span>
                        {tournament.venueMapUrl && (
                          <a
                            href={tournament.venueMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-500 hover:text-blue-600 shrink-0 ml-1"
                            title="Open Google Maps Location"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Format:</span>
                  <strong>{tournament.format}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Dates:</span>
                  <strong>{tournament.dates}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Registration Fee:</span>
                  <strong className={tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA" ? "text-amber-500 dark:text-amber-400 font-bold" : "text-emerald-600 dark:text-emerald-400 font-bold"}>
                    {tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA" ? "TBA" : (tournament.teamFee || "TBA")}
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Quota Cap:</span>
                  {tournament.isSlotsTba || String(tournament.totalSlots).toUpperCase() === "TBA" ? (
                    <strong className="text-amber-500 dark:text-amber-400 font-bold">Slots: TBA</strong>
                  ) : (
                    <span>{tournament.slotsFilled || 0} / {tournament.totalSlots} Slots Reserved</span>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                onClick={() => setSelectedTournamentForModal(tournament.title)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition active:scale-95"
              >
                <span>Pre-Register Team Delegation</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {tournament.facebookEventUrl && !tournament.isFacebookUrlTba && tournament.facebookEventUrl.trim() !== "TBA" && (
                <a
                  href={tournament.facebookEventUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 transition shrink-0"
                  title="See Facebook Event"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Pre-Registration Modal */}
      {selectedTournamentForModal && (
        <PreRegisterModal
          isOpen={Boolean(selectedTournamentForModal)}
          tournamentTitle={selectedTournamentForModal}
          onClose={() => setSelectedTournamentForModal(null)}
        />
      )}
    </div>
  );
}
