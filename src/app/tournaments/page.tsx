"use client";

import React, { useState } from "react";
import { useCMS } from "@/context/CMSContext";
import {
  CircuitTournamentItem,
  TOURNAMENT_CATEGORIES,
  TOURNAMENT_FORMATS,
  TOURNAMENT_CATEGORY_META,
  TOURNAMENT_FORMAT_META,
  TournamentCategory,
  TournamentFormat,
  getTournamentCategories,
  formatDateRange,
} from "@/content/siteContent";
import { Users, CheckCircle, MapPin, Calendar, Trophy, Clock, X, Filter, Check, ExternalLink, ImageIcon } from "lucide-react";

export default function TournamentsPage() {
  const { circuitTournaments, addCircuitTournament } = useCMS();
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Modal form states
  const [modalCategories, setModalCategories] = useState<TournamentCategory[]>(["Open"]);
  const [modalFormat, setModalFormat] = useState<string>("AP");
  const [customFormat, setCustomFormat] = useState<string>("");
  const [modalStartDate, setModalStartDate] = useState<string>("");
  const [modalEndDate, setModalEndDate] = useState<string>("");
  const [modalFacebookEventUrl, setModalFacebookEventUrl] = useState<string>("");
  const [modalImageUrl, setModalImageUrl] = useState<string>("");
  const [modalTeamFee, setModalTeamFee] = useState<string>("৳ ২,০০০ (BDT)");
  const [isFeeTBA, setIsFeeTBA] = useState<boolean>(false);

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

    const finalFormat = modalFormat === "Custom" && customFormat ? customFormat : modalFormat;
    const computedDates = (modalStartDate || modalEndDate)
      ? formatDateRange(modalStartDate, modalEndDate)
      : String(formData.get("dates") || "");

    addCircuitTournament({
      title: String(formData.get("title") || ""),
      organizer: String(formData.get("organizer") || ""),
      city: String(formData.get("city") || "Dhaka"),
      categories: modalCategories,
      category: modalCategories.join(", "),
      format: finalFormat,
      startDate: modalStartDate,
      endDate: modalEndDate,
      dates: computedDates,
      teamFee: isFeeTBA ? "TBA" : (modalTeamFee || String(formData.get("teamFee") || "৳ ২,০০০ (BDT)")),
      totalSlots: Number(formData.get("totalSlots") || 32),
      facebookEventUrl: modalFacebookEventUrl,
      imageUrl: modalImageUrl,
      description: String(formData.get("description") || ""),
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
              National Circuit Directory
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
              External Tournaments
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Verified debating tournaments organized by affiliated institutional clubs across Bangladesh
            </p>
          </div>

          <button
            onClick={() => setShowSubmitModal(true)}
            className="h-9 px-4 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs font-bold transition shadow-sm active:scale-95 shrink-0"
          >
            <span>Submit Tournament</span>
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
            className="editorial-card rounded-3xl p-5 space-y-3.5 text-[#0B2545] dark:text-white flex flex-col justify-between overflow-hidden"
          >
            <div className="space-y-2.5">
              {tournament.imageUrl && (
                <div className="relative w-full h-36 sm:h-44 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-900 group">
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
                    tournament.status === "Verified"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : tournament.status === "Event Not Launched"
                      ? "text-purple-600 dark:text-purple-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {tournament.status === "Verified" ? (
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

              {tournament.description && (
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 pt-0.5">
                  {tournament.description}
                </p>
              )}
            </div>

            {/* Direct Action Link: See the Event */}
            <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                Registration:{" "}
                <strong className={tournament.teamFee?.trim().toUpperCase() === "TBA" ? "text-amber-500 font-bold" : "text-slate-800 dark:text-slate-200"}>
                  {tournament.teamFee || "TBA"}
                </strong>
              </span>

              <a
                href={tournament.facebookEventUrl || "https://www.facebook.com/BangladeshDebatersSociety"}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0 ${
                  tournament.status === "Event Not Launched"
                    ? "bg-purple-100 text-purple-900 hover:bg-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border dark:border-purple-800"
                    : "bg-[#0B2545] hover:bg-[#133E68] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950"
                }`}
              >
                <span>{tournament.status === "Event Not Launched" ? "Event Launching Soon" : "See the Event"}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Submission Modal */}
      {showSubmitModal && (
        <div
          className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 smooth-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSubmitModal(false);
          }}
        >
          <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[92vh] overflow-y-auto smooth-modal-entrance">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-[#0B172A] z-10">
              <h2 className="text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en flex items-center gap-1.5">
                <Users className="w-5 h-5 text-blue-500" />
                <span>Submit Tournament</span>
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
                  The BDS Secretariat will verify your tournament details and publish it on the national directory.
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
              <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Tournament Title *</label>
                  <input
                    name="title"
                    required
                    placeholder="e.g. 5th NDC National Debate Championship"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Host Club / Institution *</label>
                    <input
                      name="organizer"
                      required
                      placeholder="e.g. Notre Dame Debating Club"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Host City / Location *</label>
                    <input
                      name="city"
                      required
                      placeholder="e.g. Dhaka, Chittagong"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Multi-Select Tournament Categories with Full Forms */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-bold text-slate-700 dark:text-slate-300">
                      Tournament Categories <span className="text-amber-500 font-normal">(Select multiple)</span> *
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {modalCategories.length} selected
                    </span>
                  </div>
                  <div className="space-y-1.5 p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {TOURNAMENT_CATEGORIES.map((cat) => {
                      const meta = TOURNAMENT_CATEGORY_META[cat];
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
                          className={`w-full p-2 rounded-xl text-left border transition flex items-start gap-2.5 ${
                            isSelected
                              ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-amber-400 dark:text-[#0B2545] dark:border-amber-300 shadow-sm"
                              : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center text-[10px] font-bold shrink-0 ${
                              isSelected
                                ? "bg-white text-[#0B2545] dark:bg-[#0B2545] dark:text-amber-400"
                                : "border border-slate-400"
                            }`}
                          >
                            {isSelected && "✓"}
                          </div>
                          <div>
                            <div className="font-bold text-xs leading-snug">{meta.full}</div>
                            <div
                              className={`text-[10px] mt-0.5 ${
                                isSelected ? "opacity-90 font-medium" : "text-slate-500 dark:text-slate-400"
                              }`}
                            >
                              {meta.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tournament Format with Full Forms + Custom */}
                <div>
                  <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                    Tournament Type / Format *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {TOURNAMENT_FORMATS.map((fmt) => {
                      const meta = TOURNAMENT_FORMAT_META[fmt];
                      const isSelected = modalFormat === fmt;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setModalFormat(fmt)}
                          className={`p-2 rounded-xl text-left text-xs font-bold transition border ${
                            isSelected
                              ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span>{meta.short}</span>
                            {isSelected && <Check className="w-3.5 h-3.5" />}
                          </div>
                          <div className="text-[10px] font-normal opacity-85 mt-0.5">{meta.full}</div>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setModalFormat("Custom")}
                      className={`p-2 rounded-xl text-left text-xs font-bold transition border ${
                        modalFormat === "Custom"
                          ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>Custom Format</span>
                        {modalFormat === "Custom" && <Check className="w-3.5 h-3.5" />}
                      </div>
                      <div className="text-[10px] font-normal opacity-85 mt-0.5">Specify custom debate rules</div>
                    </button>
                  </div>

                  {modalFormat === "Custom" && (
                    <div className="mt-2 animate-fade-in">
                      <input
                        type="text"
                        required
                        placeholder="e.g. World Universities Debating Format, 1v1 Lincoln-Douglas, etc."
                        value={customFormat}
                        onChange={(e) => setCustomFormat(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-blue-500 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>

                {/* Real Date Picker: From Date & To Date */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-700 dark:text-slate-300">
                      Tournament Schedule (Real Date Picker) *
                    </label>
                    {(modalStartDate || modalEndDate) && (
                      <span className="text-[11px] font-bold text-blue-600 dark:text-amber-400">
                        Preview: {formatDateRange(modalStartDate, modalEndDate)}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] text-slate-500 uppercase font-semibold mb-1">
                        From (Start Date) *
                      </label>
                      <input
                        type="date"
                        required
                        value={modalStartDate}
                        onChange={(e) => setModalStartDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 uppercase font-semibold mb-1">
                        To (End Date) *
                      </label>
                      <input
                        type="date"
                        required
                        value={modalEndDate}
                        onChange={(e) => setModalEndDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Registration Fee & Team Slots */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-bold text-slate-700 dark:text-slate-300">Registration Fee</label>
                      <label className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isFeeTBA}
                          onChange={(e) => {
                            setIsFeeTBA(e.target.checked);
                            if (e.target.checked) setModalTeamFee("TBA");
                            else setModalTeamFee("৳ ২,০০০ (BDT)");
                          }}
                          className="rounded border-slate-300 dark:border-slate-700 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                        />
                        <span>Check as TBA</span>
                      </label>
                    </div>
                    <input
                      name="teamFee"
                      value={modalTeamFee}
                      disabled={isFeeTBA}
                      onChange={(e) => setModalTeamFee(e.target.value)}
                      placeholder="e.g. ৳ ২,০০০ (BDT) or TBA"
                      className={`w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white ${
                        isFeeTBA ? "opacity-60 cursor-not-allowed font-bold text-amber-500" : ""
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Total Team Slots (Cap)</label>
                    <input
                      name="totalSlots"
                      type="number"
                      placeholder="e.g. 32"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Facebook Event Link */}
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Facebook Event Link <span className="text-blue-600 dark:text-amber-400 font-normal">(Debaters direct here via 'See the Event')</span>
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.facebook.com/events/1234567890..."
                    value={modalFacebookEventUrl}
                    onChange={(e) => setModalFacebookEventUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                {/* Tournament Picture / Promotional Poster */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-700 dark:text-slate-300">
                      Tournament Picture / Promotional Poster (Optional)
                    </label>
                    {modalImageUrl && (
                      <button
                        type="button"
                        onClick={() => setModalImageUrl("")}
                        className="text-[10px] text-rose-500 hover:text-rose-600 font-bold"
                      >
                        ✕ Remove Picture
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <span className="block text-[10px] text-slate-500 mb-1">Upload File (PNG, JPG, WebP)</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            if (file.size > 3 * 1024 * 1024) {
                              alert("Please select an image smaller than 3MB.");
                              return;
                            }
                            const reader = new FileReader();
                            reader.onload = (event) => {
                              setModalImageUrl(event.target?.result as string);
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                        className="w-full text-[11px] text-slate-600 dark:text-slate-300 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-[#0B2545] file:text-white dark:file:bg-amber-400 dark:file:text-slate-950 cursor-pointer"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500 mb-1">Or Direct Web Image URL</span>
                      <input
                        type="url"
                        placeholder="https://images.unsplash.com/..."
                        value={modalImageUrl.startsWith("data:") ? "" : modalImageUrl}
                        onChange={(e) => setModalImageUrl(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                      />
                    </div>
                  </div>

                  {modalImageUrl && (
                    <div className="relative w-full h-32 rounded-xl overflow-hidden border border-slate-300 dark:border-white/10 shadow-sm mt-1.5 bg-slate-900">
                      <img
                        src={modalImageUrl}
                        alt="Tournament Poster Preview"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-amber-300 text-[9px] font-bold">
                        Attached Poster Preview
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Description / Guidelines</label>
                  <textarea
                    name="description"
                    rows={3}
                    placeholder="Brief summary of guidelines, tournament eligibility, adjudication structure..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="pt-2 sticky bottom-0 bg-white dark:bg-[#0B172A] py-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 font-bold text-xs shadow-md active:scale-95 transition"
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
