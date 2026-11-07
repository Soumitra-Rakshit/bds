"use client";

import React, { useState } from "react";
import { useCMS } from "@/context/CMSContext";
import {
  CircuitTournamentItem,
  TOURNAMENT_CATEGORIES,
  TOURNAMENT_FORMATS,
  TournamentCategory,
  TournamentFormat,
  getTournamentCategories,
} from "@/content/siteContent";
import { Users, Plus, CheckCircle, MapPin, Calendar, Trophy, Clock, X, Filter, Check } from "lucide-react";

export default function TournamentsPage() {
  const { circuitTournaments, addCircuitTournament } = useCMS();
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Modal form states
  const [modalCategories, setModalCategories] = useState<TournamentCategory[]>(["Open"]);
  const [modalFormat, setModalFormat] = useState<TournamentFormat>("AP");

  const categories = ["all", ...TOURNAMENT_CATEGORIES];

  const filteredTournaments =
    selectedCat === "all"
      ? circuitTournaments
      : circuitTournaments.filter((t) => {
          const cats = getTournamentCategories(t);
          return cats.includes(selectedCat as any) || t.category?.includes(selectedCat);
        });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    addCircuitTournament({
      title: String(formData.get("title") || ""),
      organizer: String(formData.get("organizer") || ""),
      categories: modalCategories,
      category: modalCategories.join(", "),
      format: modalFormat,
      dates: String(formData.get("dates") || ""),
      city: String(formData.get("city") || "Dhaka"),
      status: "Pending Review",
    });

    setSubmitted(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-white/10 pb-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              External Directory
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
              External Tournaments Circuit
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Sanctioned debating tournaments organized by institutional clubs across Bangladesh
            </p>
          </div>

          <button
            onClick={() => setShowSubmitModal(true)}
            className="h-9 px-4 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs font-bold transition flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Submit Club Tournament</span>
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar pt-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase shrink-0 flex items-center gap-1">
            <Filter className="w-3 h-3" /> Division:
          </span>
          {categories.map((cat) => {
            const isSelected = selectedCat === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCat(cat)}
                className={`px-3.5 py-1 rounded-full text-xs font-bold transition whitespace-nowrap ${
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

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTournaments.map((tournament: CircuitTournamentItem) => (
          <div
            key={tournament.id}
            className="editorial-card rounded-3xl p-5 space-y-3 text-[#0B2545] dark:text-white flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {getTournamentCategories(tournament).map((cat) => (
                    <span
                      key={cat}
                      className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-blue-100 text-blue-900 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 uppercase"
                    >
                      {cat}
                    </span>
                  ))}
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-purple-100 text-purple-900 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 uppercase">
                    {tournament.format}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                    tournament.status === "Sanctioned"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {tournament.status === "Sanctioned" ? (
                    <CheckCircle className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  {tournament.status}
                </span>
              </div>

              <h2 className="text-base font-bold font-editorial-en flex items-start gap-1.5">
                <Trophy className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <span>{tournament.title}</span>
              </h2>

              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Organized by: <strong>{tournament.organizer}</strong>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 pt-1">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{tournament.dates}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{tournament.city}, Bangladesh</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Submission Modal */}
      {showSubmitModal && (
        <div
          className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSubmitModal(false);
          }}
        >
          <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en flex items-center gap-1.5">
                <Users className="w-5 h-5 text-blue-500" />
                <span>Submit Club Tournament</span>
              </h2>
              <button
                onClick={() => setShowSubmitModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submitted ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto text-xl font-bold">
                  ✓
                </div>
                <h3 className="font-bold text-base text-[#0B2545] dark:text-white">Tournament Submitted!</h3>
                <p className="text-xs text-slate-500">
                  The BDS Secretariat will verify your tournament details and approve it for the national circuit.
                </p>
                <button
                  onClick={() => {
                    setSubmitted(false);
                    setShowSubmitModal(false);
                  }}
                  className="mt-4 px-6 py-2 rounded-full bg-[#0B2545] text-white text-xs font-bold"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Tournament Title *</label>
                  <input
                    name="title"
                    required
                    placeholder="e.g. 5th NDC National Debate Championship"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Host Club / Institution *</label>
                  <input
                    name="organizer"
                    required
                    placeholder="e.g. Notre Dame Debating Club"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                {/* Multi-Select Tournament Categories */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-bold text-slate-700 dark:text-slate-300">
                      Tournament Categories <span className="text-amber-500 font-normal">(Select multiple)</span> *
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {modalCategories.length} selected
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {TOURNAMENT_CATEGORIES.map((cat) => {
                      const isSelected = modalCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setModalCategories((prev) =>
                              prev.includes(cat)
                                ? prev.length > 1
                                  ? prev.filter((c) => c !== cat)
                                  : prev
                                : [...prev, cat]
                            );
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border ${
                            isSelected
                              ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-amber-400 dark:text-[#0B2545] dark:border-amber-300 shadow-sm"
                              : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                          <span>{cat}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tournament Format */}
                <div>
                  <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                    Tournament Type / Format *
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TOURNAMENT_FORMATS.map((fmt) => {
                      const isSelected = modalFormat === fmt;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setModalFormat(fmt)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold transition text-center border ${
                            isSelected
                              ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                          }`}
                        >
                          {fmt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Dates *</label>
                    <input
                      name="dates"
                      required
                      placeholder="e.g. 15–17 Oct 2026"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">City *</label>
                    <input
                      name="city"
                      required
                      placeholder="e.g. Dhaka, Chittagong"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-full bg-[#0B2545] text-white font-bold text-xs shadow-md active:scale-95 transition"
                  >
                    Submit Tournament for Verification
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
