"use client";

import React, { useState } from "react";
import { useCMS } from "@/context/CMSContext";
import { CircuitTournamentItem } from "@/content/siteContent";
import { Users, Plus, CheckCircle, MapPin, Calendar, Trophy, Clock, X, ShieldCheck } from "lucide-react";

export default function TournamentsPage() {
  const { circuitTournaments, addCircuitTournament } = useCMS();
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    addCircuitTournament({
      title: String(formData.get("title") || ""),
      organizer: String(formData.get("organizer") || ""),
      category: (formData.get("category") as CircuitTournamentItem["category"]) || "Open",
      format: String(formData.get("format") || "Asian Parliamentary (3v3)"),
      dates: String(formData.get("dates") || ""),
      city: String(formData.get("city") || "Dhaka"),
      status: "Pending Review",
    });

    setSubmitted(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-white/10 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {circuitTournaments.map((tournament: CircuitTournamentItem) => (
          <div
            key={tournament.id}
            className="editorial-card rounded-3xl p-5 space-y-3 text-[#0B2545] dark:text-white flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-blue-100 text-blue-900 border border-blue-200 uppercase">
                  {tournament.category}
                </span>
                <span
                  className={`text-[10px] font-bold flex items-center gap-1 ${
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
                <div className="text-[11px] text-slate-500">Format: {tournament.format}</div>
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Category</label>
                    <select
                      name="category"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="Open">Open</option>
                      <option value="IC">IC (Inter Club)</option>
                      <option value="IS">IS (Inter School)</option>
                      <option value="ISC">ISC (Inter School & College)</option>
                      <option value="ISC Open">ISC Open</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Format</label>
                    <input
                      name="format"
                      defaultValue="Asian Parliamentary (3v3)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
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
