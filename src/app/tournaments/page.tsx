"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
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
  BANGLADESH_DIVISIONS,
  LocationType,
  SUPPORTED_CURRENCIES,
  formatFeeString,
  sanitizeFeeDisplay,
} from "@/content/siteContent";
import { Users, CheckCircle, MapPin, Calendar, Trophy, Clock, X, Filter, Check, ExternalLink, ImageIcon, Globe, Radio, ArrowRight, Sparkles, AlertCircle, Search, SlidersHorizontal, RotateCcw } from "lucide-react";
import { uploadWithLosslessCompression, formatBytes } from "@/lib/clientCompression";
import { haptics } from "@/lib/haptics";

export default function TournamentsPage() {
  const { tournaments, circuitTournaments, addCircuitTournament, openPreRegisterModal } = useCMS();
  const [mounted, setMounted] = useState(false);
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [selectedFormat, setSelectedFormat] = useState<string>("all");
  const [startDateFilter, setStartDateFilter] = useState<string>("");
  const [endDateFilter, setEndDateFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showMobileFilter, setShowMobileFilter] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Unified tournament calendar: BDS tournaments and external circuit tournaments merged equally
  const allTournaments = React.useMemo(() => {
    const bdsItems = (tournaments || []).map((t) => ({
      id: t.id,
      isBds: true,
      title: t.title,
      organizer: t.organizer || "Bangladesh Debaters Society",
      city: t.city || "Dhaka",
      locationType: t.locationType || "Offline",
      venue: t.venue || "",
      venueMapUrl: t.venueMapUrl || "",
      isLocationTba: Boolean(t.isLocationTba),
      categories: getTournamentCategories(t),
      category: getTournamentCategories(t).join(", "),
      format: t.format,
      dates: t.dates,
      startDate: t.startDate,
      endDate: t.endDate,
      teamFee: t.teamFee || "TBA",
      isFeeTba: Boolean(t.isFeeTba),
      totalSlots: t.totalSlots || 32,
      isSlotsTba: Boolean(t.isSlotsTba),
      imageUrl: t.imageUrl,
      status: t.status,
      description: t.description,
      facebookEventUrl: t.facebookEventUrl || "",
      isFacebookUrlTba: Boolean(t.isFacebookUrlTba),
      preRegUrl: t.preRegUrl || "",
      isPreRegTba: Boolean(t.isPreRegTba),
    }));

    const circuitItems = (circuitTournaments || []).filter(
      (c) => c.status !== "Pending Review"
    );

    const merged = [...bdsItems, ...circuitItems];
    merged.sort((a, b) => {
      if (a.startDate && b.startDate) {
        return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
      }
      return 0;
    });
    return merged;
  }, [tournaments, circuitTournaments]);

  // Modal form states
  const [modalTitle, setModalTitle] = useState<string>("");
  const [modalOrganizer, setModalOrganizer] = useState<string>("");
  const [modalCategories, setModalCategories] = useState<TournamentCategory[]>(["Open"]);
  const [modalFormat, setModalFormat] = useState<string>("AP");
  const [customFormat, setCustomFormat] = useState<string>("");
  const [modalStartDate, setModalStartDate] = useState<string>("");
  const [modalEndDate, setModalEndDate] = useState<string>("");
  const [modalLocationType, setModalLocationType] = useState<LocationType>("Offline");
  const [modalCity, setModalCity] = useState<string>("Dhaka");
  const [modalVenue, setModalVenue] = useState<string>("");
  const [modalVenueMapUrl, setModalVenueMapUrl] = useState<string>("");
  const [isLocationTba, setIsLocationTba] = useState<boolean>(false);
  const [modalFeeAmount, setModalFeeAmount] = useState<string>("2000");
  const [modalFeeCurrency, setModalFeeCurrency] = useState<string>("BDT");
  const [isFeeTBA, setIsFeeTBA] = useState<boolean>(false);
  const [modalTotalSlots, setModalTotalSlots] = useState<string>("32");
  const [isSlotsTba, setIsSlotsTba] = useState<boolean>(false);
  const [modalImageUrl, setModalImageUrl] = useState<string>("");
  const [compressionMeta, setCompressionMeta] = useState<{
    original: number;
    compressed: number;
    percent: number;
    isOptimizing: boolean;
  } | null>(null);
  const [modalDescription, setModalDescription] = useState<string>("");
  const [modalFacebookEventUrl, setModalFacebookEventUrl] = useState<string>("");
  const [isFacebookUrlTba, setIsFacebookUrlTba] = useState<boolean>(false);
  const [modalPreRegUrl, setModalPreRegUrl] = useState<string>("");
  const [isPreRegTba, setIsPreRegTba] = useState<boolean>(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const categories = ["all", ...TOURNAMENT_CATEGORIES];
  const eventTypes = [
    { value: "all", label: "All Event Types" },
    { value: "Offline", label: "In-Person (Offline)" },
    { value: "Online", label: "Online (Virtual)" },
    { value: "Hybrid", label: "Hybrid" },
  ];
  const formats = [
    { value: "all", label: "All Formats" },
    { value: "AP", label: "AP (Asian Parliamentary)" },
    { value: "BP", label: "BP (British Parliamentary)" },
    { value: "Traditionals", label: "Traditionals" },
    { value: "Australs", label: "Australs" },
  ];

  const filteredTournaments = React.useMemo(() => {
    return allTournaments.filter((t) => {
      // 0. Date Range Filter (First Priority)
      if (startDateFilter) {
        const itemEnd = t.endDate || t.startDate;
        if (itemEnd && itemEnd < startDateFilter) return false;
      }
      if (endDateFilter) {
        const itemStart = t.startDate || t.endDate;
        if (itemStart && itemStart > endDateFilter) return false;
      }

      // 1. Category Filter
      if (selectedCat !== "all") {
        const cats = getTournamentCategories(t);
        const matchCat = cats.includes(selectedCat as any) || t.category?.includes(selectedCat);
        if (!matchCat) return false;
      }

      // 2. Event Type Filter
      if (selectedLocation !== "all") {
        const loc = t.locationType || (t.city?.toLowerCase().includes("online") ? "Online" : "Offline");
        if (selectedLocation === "Online") {
          if (loc !== "Online" && !t.city?.toLowerCase().includes("online")) return false;
        } else if (selectedLocation === "Offline") {
          if (loc !== "Offline") return false;
        } else if (selectedLocation === "Hybrid") {
          if (loc !== "Hybrid") return false;
        }
      }

      // 3. Format Filter
      if (selectedFormat !== "all") {
        if (t.format !== selectedFormat) return false;
      }

      // 4. Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchOrg = (t.organizer || "").toLowerCase().includes(q);
        const matchCity = (t.city || "").toLowerCase().includes(q);
        const matchVenue = (t.venue || "").toLowerCase().includes(q);
        if (!matchTitle && !matchOrg && !matchCity && !matchVenue) return false;
      }

      return true;
    });
  }, [allTournaments, startDateFilter, endDateFilter, selectedCat, selectedLocation, selectedFormat, searchQuery]);

  const activeFilterCount =
    (startDateFilter || endDateFilter ? 1 : 0) +
    (selectedCat !== "all" ? 1 : 0) +
    (selectedLocation !== "all" ? 1 : 0) +
    (selectedFormat !== "all" ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const clearAllFilters = () => {
    setStartDateFilter("");
    setEndDateFilter("");
    setSelectedCat("all");
    setSelectedLocation("all");
    setSelectedFormat("all");
    setSearchQuery("");
  };

  const resetForm = () => {
    setModalTitle("");
    setModalOrganizer("");
    setModalLocationType("Offline");
    setModalCity("Dhaka");
    setModalVenue("");
    setModalVenueMapUrl("");
    setIsLocationTba(false);
    setModalCategories(["Open"]);
    setModalFormat("AP");
    setCustomFormat("");
    setModalStartDate("");
    setModalEndDate("");
    setModalFeeAmount("2000");
    setModalFeeCurrency("BDT");
    setIsFeeTBA(false);
    setModalTotalSlots("32");
    setIsSlotsTba(false);
    setModalImageUrl("");
    setCompressionMeta(null);
    setModalDescription("");
    setModalFacebookEventUrl("");
    setIsFacebookUrlTba(false);
    setModalPreRegUrl("");
    setIsPreRegTba(false);
    setValidationErrors({});
    setSubmitted(false);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const errors: Record<string, string> = {};
    if (!modalTitle.trim()) errors.title = "Tournament Title is required.";
    if (!modalOrganizer.trim()) errors.organizer = "Host Club / Institution is required.";
    if (modalLocationType !== "Online" && modalLocationType !== "TBA" && !isLocationTba && !modalCity) {
      errors.city = "Host City / Division is required.";
    }
    if (modalCategories.length === 0) {
      errors.category = "Please select at least one tournament category.";
    }
    if (modalFormat === "Custom" && !customFormat.trim()) {
      errors.format = "Please specify your custom debate format.";
    }
    if (!modalStartDate) {
      errors.startDate = "Start date is required.";
    }
    if (!modalEndDate) {
      errors.endDate = "End date is required.";
    }
    if (!isFeeTBA && (modalFeeAmount === "" || isNaN(Number(modalFeeAmount)))) {
      errors.fee = "Please enter a valid registration fee amount or mark as TBA.";
    }
    if (!isSlotsTba && (modalTotalSlots === "" || isNaN(Number(modalTotalSlots)) || Number(modalTotalSlots) <= 0)) {
      errors.slots = "Please enter total team slots as a number or mark as TBA.";
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      haptics.error();
      return;
    }
    setValidationErrors({});

    const finalFormat = modalFormat === "Custom" && customFormat ? customFormat : modalFormat;
    const computedDates = (modalStartDate || modalEndDate)
      ? formatDateRange(modalStartDate, modalEndDate)
      : "";

    const finalFee = isFeeTBA ? "TBA" : formatFeeString(modalFeeAmount, modalFeeCurrency, "", false);

    addCircuitTournament({
      title: modalTitle.trim(),
      organizer: modalOrganizer.trim(),
      city: modalLocationType === "Online" ? "Online Virtual" : isLocationTba ? "TBA" : modalCity,
      locationType: modalLocationType,
      venue: modalLocationType === "Online" ? "Virtual Online Circuit" : isLocationTba ? "TBA" : modalVenue,
      venueMapUrl: modalLocationType === "Online" ? "" : modalVenueMapUrl,
      isLocationTba,
      categories: modalCategories,
      category: modalCategories.join(", "),
      format: finalFormat,
      startDate: modalStartDate,
      endDate: modalEndDate,
      dates: computedDates,
      teamFee: finalFee,
      isFeeTba: isFeeTBA,
      totalSlots: isSlotsTba ? "TBA" : (Number(modalTotalSlots) || 32),
      isSlotsTba,
      facebookEventUrl: isFacebookUrlTba ? "TBA" : modalFacebookEventUrl,
      isFacebookUrlTba,
      preRegUrl: isPreRegTba ? "TBA" : modalPreRegUrl,
      isPreRegTba,
      imageUrl: modalImageUrl,
      description: modalDescription,
      status: "Pending Review",
    });

    setSubmitted(true);
    haptics.success();
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
              Bangladesh&apos;s Debate Calendar
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2.5 max-w-2xl leading-relaxed">
              Unified schedule of debating tournaments, invitationals, and nationals across Bangladesh.
            </p>
          </div>

          <button
            onClick={() => setShowSubmitModal(true)}
            className="h-10 px-5 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs sm:text-sm font-bold transition shadow-sm active:scale-95 shrink-0"
          >
            <span>Submit Tournament</span>
          </button>
        </div>

        {/* Mobile Search and Filter Trigger Bar (< sm) */}
        <div className="flex sm:hidden items-center gap-2 pt-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tournaments..."
              className="w-full pl-8 pr-7 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#0B2545] dark:focus:ring-amber-400"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            onClick={() => setShowMobileFilter(true)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition shrink-0 ${
              activeFilterCount > 0
                ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-amber-400 dark:text-[#0B2545] dark:border-amber-300 shadow-xs"
                : "bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className={`w-4.5 h-4.5 rounded-full text-xs font-bold flex items-center justify-center ${
                selectedLocation !== "all" || selectedFormat !== "all"
                  ? "bg-amber-400 text-slate-950 dark:bg-[#0B2545] dark:text-amber-300"
                  : "bg-blue-600 text-white"
              }`}>
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Category Filter Pills (Horizontal on both Mobile & Desktop) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar pt-1">
          <span className="hidden sm:flex text-xs font-bold text-slate-500 uppercase shrink-0 items-center gap-1.5 mr-1">
            <Filter className="w-3.5 h-3.5 text-blue-500" /> Categories:
          </span>
          {categories.map((cat) => {
            const isSelected = selectedCat === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCat(cat)}
                className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  isSelected
                    ? "bg-[#0B2545] text-white dark:bg-amber-400 dark:text-[#0B2545] shadow-xs"
                    : "bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-300"
                }`}
              >
                {cat === "all" ? "All Categories" : cat}
              </button>
            );
          })}
        </div>

        {/* Desktop Secondary Filter Bar (Date Range, Event Type, Format & Search) */}
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-white/5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Date Range Picker (Placed at first!) */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-white/5 p-1 px-2.5 rounded-xl border border-slate-200 dark:border-white/10">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase flex items-center gap-1 shrink-0">
                <Calendar className="w-3.5 h-3.5 text-blue-500" /> Dates:
              </span>
              <input
                type="date"
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-2 py-0.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                title="From Date"
                aria-label="Filter From Date"
              />
              <span className="text-slate-400 text-xs font-medium">to</span>
              <input
                type="date"
                value={endDateFilter}
                onChange={(e) => setEndDateFilter(e.target.value)}
                className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-2 py-0.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                title="To Date"
                aria-label="Filter To Date"
              />
              {(startDateFilter || endDateFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDateFilter("");
                    setEndDateFilter("");
                  }}
                  className="p-1 text-slate-400 hover:text-rose-500 transition"
                  title="Clear dates"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* 2. Event Type Filter (Replaces Location & Mode) */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200 dark:border-white/10">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 px-2 uppercase flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-cyan-500" /> Event Type:
              </span>
              {eventTypes.map((loc) => (
                <button
                  key={loc.value}
                  onClick={() => setSelectedLocation(loc.value)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    selectedLocation === loc.value
                      ? "bg-white dark:bg-slate-800 text-[#0B2545] dark:text-amber-300 shadow-xs font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {loc.label}
                </button>
              ))}
            </div>

            {/* 3. Format Filter */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200 dark:border-white/10">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 px-2 uppercase flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-amber-500" /> Format:
              </span>
              {formats.map((fmt) => (
                <button
                  key={fmt.value}
                  onClick={() => setSelectedFormat(fmt.value)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    selectedFormat === fmt.value
                      ? "bg-white dark:bg-slate-800 text-[#0B2545] dark:text-amber-300 shadow-xs font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>

            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Desktop Search Bar */}
          <div className="relative w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, host, city..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#0B2545] dark:focus:ring-amber-400"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
        {filteredTournaments.map((tournament: CircuitTournamentItem) => (
          <div
            key={tournament.id}
            className="editorial-card rounded-3xl p-6 space-y-4 text-[#0B2545] dark:text-white flex flex-col justify-between overflow-hidden"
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
                      className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 uppercase tracking-wider"
                    >
                      {cat}
                    </span>
                  ))}
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-900 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 uppercase tracking-wider">
                    {tournament.format}
                  </span>
                </div>
                <span
                  className={`text-xs font-bold flex items-center gap-1 shrink-0 ${
                    tournament.status === "Verified" || tournament.status === "Pre-Registration Open"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : tournament.status === "Event Not Launched" || tournament.status === "Registration Closed"
                      ? "text-purple-600 dark:text-purple-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {tournament.status === "Verified" || tournament.status === "Pre-Registration Open" ? (
                    <CheckCircle className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  {tournament.status}
                </span>
              </div>

              <h2 className="text-base sm:text-lg font-bold font-editorial-en tracking-tight">
                <span>{tournament.title}</span>
              </h2>

              <div className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                Organized by: <strong className="text-slate-800 dark:text-slate-100 font-semibold">{tournament.organizer}</strong>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 pt-1 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Location:</span>
                  <div className="flex items-center gap-1 font-semibold text-right max-w-[65%] text-xs sm:text-[13px]">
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
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Schedule:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs sm:text-[13px]">{tournament.dates}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Registration Fee:</span>
                  <strong className={`text-xs sm:text-[13px] ${tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA" ? "text-amber-500 font-bold" : "text-slate-800 dark:text-slate-200 font-bold"}`}>
                    {tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA" ? "TBA" : sanitizeFeeDisplay(tournament.teamFee || "TBA")}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Total Team Slots:</span>
                  {tournament.isSlotsTba || String(tournament.totalSlots).toUpperCase() === "TBA" ? (
                    <strong className="text-amber-500 text-xs sm:text-[13px] font-bold">Slots: TBA</strong>
                  ) : (
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs sm:text-[13px]">{tournament.totalSlots} Teams Cap</span>
                  )}
                </div>
              </div>
            </div>

            {/* Direct Action Links: Pre-Register Team & See the Event */}
            <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center gap-2">
              {(() => {
                const isBds = Boolean((tournament as any).isBds || tournament.organizer === "Bangladesh Debaters Society");
                const isBdsPreRegOpen = isBds && tournament.status === "Pre-Registration Open";
                const isCircuitPreReg = !isBds && Boolean(tournament.preRegUrl && !tournament.isPreRegTba && tournament.preRegUrl.trim() !== "TBA");
                const hasPreReg = isBdsPreRegOpen || isCircuitPreReg;

                return (
                  <>
                    {/* 1. BDS Tournaments Native Registration Form Modal */}
                    {isBdsPreRegOpen && (
                      <button
                        type="button"
                        onClick={() => openPreRegisterModal(tournament.title)}
                        className="flex-1 py-2 px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-[13px] flex items-center justify-center gap-1.5 transition active:scale-[0.98] shadow-xs cursor-pointer"
                      >
                        <span>Pre-Register Team</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* 2. Circuit External Registration Link (e.g. Google Form) */}
                    {isCircuitPreReg && (
                      <a
                        href={tournament.preRegUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-[13px] flex items-center justify-center gap-1.5 transition active:scale-[0.98] shadow-xs"
                      >
                        <span>Pre-Register Team</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {/* 3. Event Announcement Link */}
                    {tournament.facebookEventUrl &&
                    !tournament.isFacebookUrlTba &&
                    tournament.facebookEventUrl.trim() !== "" &&
                    tournament.facebookEventUrl.trim().toUpperCase() !== "TBA" ? (
                      <a
                        href={tournament.facebookEventUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`py-2 px-3.5 rounded-xl text-xs sm:text-[13px] font-bold transition flex items-center justify-center gap-1.5 active:scale-[0.98] ${
                          hasPreReg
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
                          hasPreReg ? "flex-1" : "w-full"
                        }`}
                        title="Official event announcement link will be published soon"
                      >
                        <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                        <span>Event Not Launched</span>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {filteredTournaments.length === 0 && (
        <div className="text-center py-16 bg-white dark:bg-[#0B172A] rounded-3xl border border-slate-200 dark:border-white/10 p-8 space-y-3">
          <Calendar className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
            No Tournaments Found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            No debate championships match your current filter criteria. Try resetting your filters or search keywords.
          </p>
          <button
            onClick={clearAllFilters}
            className="px-4 py-2 rounded-xl bg-[#0B2545] hover:bg-[#133E68] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 font-bold text-xs transition inline-flex items-center gap-1.5 shadow-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All Filters</span>
          </button>
        </div>
      )}

      {/* Mobile Filter Drawer / Bottom Sheet */}
      {showMobileFilter && mounted && createPortal(
        <div
          className="fixed inset-0 z-[9998] bg-black/60 dark:bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 smooth-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowMobileFilter(false);
          }}
        >
          <div className="bg-white dark:bg-[#0B172A] w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[85vh] overflow-y-auto no-scrollbar smooth-modal-entrance">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-blue-600 dark:text-amber-400" />
                <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                  Filter Tournaments
                </h3>
              </div>
              <button
                onClick={() => setShowMobileFilter(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filter 1: Date Range Picker (Placed at first!) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-500" />
                  <span>Date Range</span>
                </label>
                {(startDateFilter || endDateFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartDateFilter("");
                      setEndDateFilter("");
                    }}
                    className="text-[11px] text-rose-500 font-semibold hover:underline"
                  >
                    Clear dates
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">From Date</span>
                  <input
                    type="date"
                    value={startDateFilter}
                    onChange={(e) => setStartDateFilter(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">To Date</span>
                  <input
                    type="date"
                    value={endDateFilter}
                    onChange={(e) => setEndDateFilter(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Filter 2: Event Type (Replaces Location & Mode) */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Event Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {eventTypes.map((loc) => {
                  const isSelected = selectedLocation === loc.value;
                  return (
                    <button
                      key={loc.value}
                      type="button"
                      onClick={() => setSelectedLocation(loc.value)}
                      className={`p-2.5 rounded-xl text-xs font-semibold text-left border transition ${
                        isSelected
                          ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-amber-400 dark:text-[#0B2545] dark:border-amber-300 shadow-xs"
                          : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {loc.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter 2: Debate Format */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Debate Format
              </label>
              <div className="grid grid-cols-2 gap-2">
                {formats.map((fmt) => {
                  const isSelected = selectedFormat === fmt.value;
                  return (
                    <button
                      key={fmt.value}
                      type="button"
                      onClick={() => setSelectedFormat(fmt.value)}
                      className={`p-2.5 rounded-xl text-xs font-semibold text-left border transition ${
                        isSelected
                          ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-amber-400 dark:text-[#0B2545] dark:border-amber-300 shadow-xs"
                          : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {fmt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter 3: Category */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Circuit Category
              </label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => {
                  const isSelected = selectedCat === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCat(cat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                        isSelected
                          ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-amber-400 dark:text-[#0B2545] dark:border-amber-300 shadow-xs font-bold"
                          : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {cat === "all" ? "All Categories" : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearAllFilters();
                }}
                className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMobileFilter(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#0B2545] hover:bg-[#133E68] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 text-xs font-bold transition shadow-xs flex items-center justify-center gap-1.5"
              >
                <span>Show {filteredTournaments.length} Tournaments</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Submission Modal */}
      {showSubmitModal && mounted && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/60 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 smooth-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSubmitModal(false);
          }}
        >
          <div className="water-drop-glass rounded-3xl max-w-xl w-full shadow-2xl overflow-hidden max-h-[90vh] my-auto flex flex-col smooth-modal-entrance border border-white/60 dark:border-white/10">
            {/* Fluid Water-Drop Glossy Matte Header */}
            <div className="water-drop-header px-6 py-4 flex items-center justify-between sticky top-0 z-20">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-white/10 border border-slate-300/60 dark:border-white/15 flex items-center justify-center text-slate-800 dark:text-amber-300 shadow-sm shrink-0">
                  <Calendar className="w-4 h-4 text-amber-500 dark:text-amber-300" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight">
                    Submit Tournament
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                    Your tournament will be listed in our national debate calendar
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowSubmitModal(false);
                  resetForm();
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-200/50 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 border border-slate-300/40 dark:border-white/10 shadow-sm transition active:scale-95"
                aria-label="Close Modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto no-scrollbar">
              {submitted ? (
                <div className="text-center py-6 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto text-xl font-bold">
                    ✓
                  </div>
                  <h3 className="font-bold text-base text-[#0B2545] dark:text-white">Tournament Submitted!</h3>
                  <p className="text-xs text-slate-500">
                    Your tournament has been received and will be listed in our national debate calendar.
                  </p>
                  <button
                    onClick={() => {
                      resetForm();
                      setShowSubmitModal(false);
                    }}
                    className="mt-4 px-6 py-2 rounded-full bg-[#0B2545] text-white text-xs font-bold"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs">
                  {/* Validation warning banner */}
                  {Object.keys(validationErrors).length > 0 && (
                    <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-fade-in">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      <span>
                        Please complete all required fields marked with <strong className="text-rose-600 dark:text-rose-400">*</strong> before submitting.
                      </span>
                    </div>
                  )}
                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                      Tournament Title <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <input
                      name="title"
                      value={modalTitle}
                      onChange={(e) => {
                        setModalTitle(e.target.value);
                        if (validationErrors.title) {
                          setValidationErrors((prev) => ({ ...prev, title: "" }));
                        }
                      }}
                      placeholder="e.g. 5th NDC National Debate Championship"
                      className={`w-full px-3 py-2 rounded-xl border ${
                        validationErrors.title ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-300 dark:border-slate-700"
                      } bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold`}
                    />
                    {validationErrors.title && (
                      <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.title}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        Host Club / Institution <span className="text-rose-500 font-bold">*</span>
                      </label>
                      <input
                        name="organizer"
                        value={modalOrganizer}
                        onChange={(e) => {
                          setModalOrganizer(e.target.value);
                          if (validationErrors.organizer) {
                            setValidationErrors((prev) => ({ ...prev, organizer: "" }));
                          }
                        }}
                        placeholder="e.g. Notre Dame Debating Club"
                        className={`w-full px-3 py-2 rounded-xl border ${
                          validationErrors.organizer ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-300 dark:border-slate-700"
                        } bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white`}
                      />
                      {validationErrors.organizer && (
                        <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.organizer}</p>
                      )}
                    </div>
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        Event Format <span className="text-rose-500 font-bold">*</span>
                      </label>
                      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                        {(["Offline", "Online", "Hybrid", "TBA"] as LocationType[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => {
                              setModalLocationType(mode);
                              if (mode === "TBA") setIsLocationTba(true);
                              else setIsLocationTba(false);
                            }}
                            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center ${
                              modalLocationType === mode
                                ? "bg-[#0B2545] text-white dark:bg-amber-400 dark:text-slate-950 shadow-sm"
                                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            <span>{mode}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Location Details Conditioned on Mode */}
                  {modalLocationType !== "Online" && modalLocationType !== "TBA" && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5 animate-fade-in">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-blue-500" /> In-Person Venue & City Details
                        </span>
                        <label className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isLocationTba}
                            onChange={(e) => setIsLocationTba(e.target.checked)}
                            className="rounded border-slate-300 text-amber-500 w-3.5 h-3.5"
                          />
                          <span>Location TBA</span>
                        </label>
                      </div>

                      {!isLocationTba && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-xs text-slate-600 dark:text-slate-400 font-semibold mb-1">
                              Host City / Division <span className="text-rose-500 font-bold">*</span>
                            </label>
                            <select
                              value={modalCity}
                              onChange={(e) => {
                                setModalCity(e.target.value);
                                if (validationErrors.city) {
                                  setValidationErrors((prev) => ({ ...prev, city: "" }));
                                }
                              }}
                              className={`w-full px-2.5 py-2 rounded-xl border ${
                                validationErrors.city ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-300 dark:border-slate-700"
                              } bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm`}
                            >
                              {BANGLADESH_DIVISIONS.map((div) => (
                                <option key={div} value={div}>{div}</option>
                              ))}
                            </select>
                            {validationErrors.city && (
                              <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.city}</p>
                            )}
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 dark:text-slate-400 font-semibold mb-1">Campus / Hall / Venue</label>
                            <input
                              type="text"
                              value={modalVenue}
                              onChange={(e) => setModalVenue(e.target.value)}
                              placeholder="e.g. TSC Auditorium, DU"
                              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 dark:text-slate-400 font-semibold mb-1">Google Maps Link (Optional)</label>
                            <input
                              type="url"
                              value={modalVenueMapUrl}
                              onChange={(e) => setModalVenueMapUrl(e.target.value)}
                              placeholder="https://maps.app.goo.gl/..."
                              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {modalLocationType === "Online" && (
                    <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 flex items-center gap-2.5 text-xs sm:text-sm text-blue-900 dark:text-blue-200 animate-fade-in">
                      <Globe className="w-4 h-4 text-blue-500 shrink-0" />
                      <span>Virtual tournament hosted online (no physical venue or link submission required).</span>
                    </div>
                  )}

                  {/* Tournament Category */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                        Tournament Category <span className="text-rose-500 font-bold">*</span>
                      </label>
                      <span className="text-xs text-slate-400">
                        {modalCategories.length} selected
                      </span>
                    </div>
                    <div className={`space-y-2 p-2.5 rounded-xl border ${
                      validationErrors.category ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-300 dark:border-slate-700"
                    } bg-slate-50 dark:bg-slate-800`}>
                      {TOURNAMENT_CATEGORIES.map((cat) => {
                        const meta = TOURNAMENT_CATEGORY_META[cat];
                        const isSelected = modalCategories.includes(cat);
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setModalCategories((prev) => {
                                const updated = prev.includes(cat)
                                  ? prev.length > 1
                                    ? prev.filter((c) => c !== cat)
                                    : prev
                                  : [...prev, cat];
                                if (updated.length > 0 && validationErrors.category) {
                                  setValidationErrors((errs) => ({ ...errs, category: "" }));
                                }
                                return updated;
                              });
                            }}
                            className={`w-full p-2.5 rounded-xl text-left border transition flex items-start gap-3 ${
                              isSelected
                                ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-amber-400 dark:text-[#0B2545] dark:border-amber-300 shadow-sm"
                                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                            }`}
                          >
                            <div
                              className={`w-4.5 h-4.5 rounded mt-0.5 flex items-center justify-center text-xs font-bold shrink-0 ${
                                isSelected
                                  ? "bg-white text-[#0B2545] dark:bg-[#0B2545] dark:text-amber-400"
                                  : "border border-slate-400"
                              }`}
                            >
                              {isSelected && "✓"}
                            </div>
                            <div>
                              <div className="font-bold text-sm leading-snug">{meta.full}</div>
                              <div
                                className={`text-xs mt-0.5 ${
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
                    {validationErrors.category && (
                      <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.category}</p>
                    )}
                  </div>

                  {/* Tournament Debate Format with Full Forms + Custom */}
                  <div>
                    <label className="block text-sm font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                      Tournament Debate Format <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {TOURNAMENT_FORMATS.map((fmt) => {
                        const meta = TOURNAMENT_FORMAT_META[fmt];
                        const isSelected = modalFormat === fmt;
                        return (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => {
                              setModalFormat(fmt);
                              if (validationErrors.format) {
                                setValidationErrors((prev) => ({ ...prev, format: "" }));
                              }
                            }}
                            className={`p-2.5 rounded-xl text-left text-xs sm:text-sm font-bold transition border ${
                              isSelected
                                ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span>{meta.short}</span>
                              {isSelected && <Check className="w-4 h-4" />}
                            </div>
                            <div className="text-xs font-normal opacity-85 mt-0.5">{meta.full}</div>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setModalFormat("Custom");
                          if (validationErrors.format) {
                            setValidationErrors((prev) => ({ ...prev, format: "" }));
                          }
                        }}
                        className={`p-2.5 rounded-xl text-left text-xs sm:text-sm font-bold transition border ${
                          modalFormat === "Custom"
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>Custom Format</span>
                          {modalFormat === "Custom" && <Check className="w-4 h-4" />}
                        </div>
                        <div className="text-xs font-normal opacity-85 mt-0.5">Specify custom debate rules</div>
                      </button>
                    </div>

                    {modalFormat === "Custom" && (
                      <div className="mt-2 animate-fade-in">
                        <input
                          type="text"
                          required
                          placeholder="e.g. World Universities Debating Format, 1v1 Lincoln-Douglas, etc."
                          value={customFormat}
                          onChange={(e) => {
                            setCustomFormat(e.target.value);
                            if (validationErrors.format) {
                              setValidationErrors((prev) => ({ ...prev, format: "" }));
                            }
                          }}
                          className={`w-full px-3 py-2 rounded-xl border ${
                            validationErrors.format ? "border-rose-500 ring-1 ring-rose-500" : "border-blue-500"
                          } bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm`}
                        />
                        {validationErrors.format && (
                          <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.format}</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Tournament Schedule */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                        Tournament Schedule <span className="text-rose-500 font-bold">*</span>
                      </label>
                      {(modalStartDate || modalEndDate) && (
                        <span className="text-xs font-bold text-blue-600 dark:text-amber-400">
                          Preview: {formatDateRange(modalStartDate, modalEndDate)}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-600 dark:text-slate-400 uppercase font-semibold mb-1">
                          From (Start Date) <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <input
                          type="date"
                          value={modalStartDate}
                          onChange={(e) => {
                            setModalStartDate(e.target.value);
                            if (validationErrors.startDate) {
                              setValidationErrors((prev) => ({ ...prev, startDate: "" }));
                            }
                          }}
                          className={`w-full px-3 py-2 rounded-xl border ${
                            validationErrors.startDate ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-300 dark:border-slate-700"
                          } bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm`}
                        />
                        {validationErrors.startDate && (
                          <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.startDate}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 dark:text-slate-400 uppercase font-semibold mb-1">
                          To (End Date) <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <input
                          type="date"
                          value={modalEndDate}
                          onChange={(e) => {
                            setModalEndDate(e.target.value);
                            if (validationErrors.endDate) {
                              setValidationErrors((prev) => ({ ...prev, endDate: "" }));
                            }
                          }}
                          className={`w-full px-3 py-2 rounded-xl border ${
                            validationErrors.endDate ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-300 dark:border-slate-700"
                          } bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm`}
                        />
                        {validationErrors.endDate && (
                          <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.endDate}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Registration Fee & Team Slots */}
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                          Registration Fee {!isFeeTBA && <span className="text-rose-500 font-bold">*</span>}
                        </label>
                        <label className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isFeeTBA}
                            onChange={(e) => {
                              setIsFeeTBA(e.target.checked);
                              if (e.target.checked && validationErrors.fee) {
                                setValidationErrors((prev) => ({ ...prev, fee: "" }));
                              }
                            }}
                            className="rounded border-slate-300 dark:border-slate-700 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                          />
                          <span>Check as TBA</span>
                        </label>
                      </div>

                      {!isFeeTBA ? (
                        <div className="space-y-1 animate-fade-in">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-xs text-slate-600 dark:text-slate-400 uppercase font-semibold mb-1">Currency</label>
                              <select
                                value={modalFeeCurrency}
                                onChange={(e) => setModalFeeCurrency(e.target.value)}
                                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                              >
                                {SUPPORTED_CURRENCIES.map((c) => (
                                  <option key={c.code} value={c.code}>{c.label}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs text-slate-600 dark:text-slate-400 uppercase font-semibold mb-1">
                                Fee Amount (Number) <span className="text-rose-500 font-bold">*</span>
                              </label>
                              <input
                                type="number"
                                min="0"
                                placeholder="e.g. 2000 (0 = Free)"
                                value={modalFeeAmount}
                                onChange={(e) => {
                                  setModalFeeAmount(e.target.value);
                                  if (validationErrors.fee) {
                                    setValidationErrors((prev) => ({ ...prev, fee: "" }));
                                  }
                                }}
                                className={`w-full px-2.5 py-2 rounded-xl border ${
                                  validationErrors.fee ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-300 dark:border-slate-700"
                                } bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm`}
                              />
                            </div>
                          </div>
                          {validationErrors.fee && (
                            <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.fee}</p>
                          )}
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 font-bold text-xs sm:text-sm">
                          Registration Fee marked as TBA (To Be Announced)
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                          Total Team Slots <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <label className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSlotsTba}
                            onChange={(e) => {
                              setIsSlotsTba(e.target.checked);
                              if (e.target.checked) {
                                setModalTotalSlots("TBA");
                                if (validationErrors.slots) {
                                  setValidationErrors((prev) => ({ ...prev, slots: "" }));
                                }
                              } else {
                                setModalTotalSlots("32");
                              }
                            }}
                            className="rounded border-slate-300 dark:border-slate-700 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                          />
                          <span>Mark as TBA</span>
                        </label>
                      </div>
                      <input
                        name="totalSlots"
                        type={isSlotsTba ? "text" : "number"}
                        min="1"
                        step="1"
                        value={modalTotalSlots}
                        disabled={isSlotsTba}
                        onChange={(e) => {
                          setModalTotalSlots(e.target.value);
                          if (validationErrors.slots) {
                            setValidationErrors((prev) => ({ ...prev, slots: "" }));
                          }
                        }}
                        placeholder={isSlotsTba ? "TBA" : "e.g. 32"}
                        className={`w-full px-3 py-2 rounded-xl border ${
                          validationErrors.slots ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-300 dark:border-slate-700"
                        } bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm ${
                          isSlotsTba ? "opacity-60 cursor-not-allowed font-bold text-amber-500" : ""
                        }`}
                      />
                      {validationErrors.slots && (
                        <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.slots}</p>
                      )}
                    </div>
                  </div>

                  {/* Pre-Registration Link */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                        Pre-Registration Link / Portal URL
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isPreRegTba}
                          onChange={(e) => {
                            setIsPreRegTba(e.target.checked);
                            if (e.target.checked) setModalPreRegUrl("TBA");
                            else setModalPreRegUrl("");
                          }}
                          className="rounded border-slate-300 dark:border-slate-700 text-amber-500 w-3.5 h-3.5"
                        />
                        <span>Mark as TBA</span>
                      </label>
                    </div>
                    <input
                      type="url"
                      disabled={isPreRegTba}
                      placeholder="https://..."
                      value={modalPreRegUrl}
                      onChange={(e) => setModalPreRegUrl(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm ${
                        isPreRegTba ? "opacity-60 cursor-not-allowed font-bold text-amber-500" : ""
                      }`}
                    />
                  </div>

                  {/* Facebook Event Link */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                        Facebook Event Link <span className="text-blue-600 dark:text-amber-400 font-normal">(Debaters direct here via 'See the Event')</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isFacebookUrlTba}
                          onChange={(e) => {
                            setIsFacebookUrlTba(e.target.checked);
                            if (e.target.checked) setModalFacebookEventUrl("TBA");
                            else setModalFacebookEventUrl("");
                          }}
                          className="rounded border-slate-300 dark:border-slate-700 text-amber-500 w-3.5 h-3.5"
                        />
                        <span>Mark as TBA</span>
                      </label>
                    </div>
                    <input
                      type="url"
                      disabled={isFacebookUrlTba}
                      placeholder="https://www.facebook.com/events/1234567890..."
                      value={modalFacebookEventUrl}
                      onChange={(e) => setModalFacebookEventUrl(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm ${
                        isFacebookUrlTba ? "opacity-60 cursor-not-allowed font-bold text-amber-500" : ""
                      }`}
                    />
                  </div>

                  {/* Event Banner */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                          Event Banner
                        </label>
                        <p className="text-xs text-slate-500">
                          Upload promotional poster or banner artwork (PNG, JPG, WebP)
                        </p>
                      </div>
                      {modalImageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalImageUrl("");
                            setCompressionMeta(null);
                          }}
                          className="text-xs text-rose-500 hover:text-rose-600 font-bold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40"
                        >
                          ✕ Remove Banner
                        </button>
                      )}
                    </div>

                    <div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            if (file.size > 20 * 1024 * 1024) {
                              alert("Please select an image smaller than 20MB.");
                              return;
                            }
                            setCompressionMeta({
                              original: file.size,
                              compressed: 0,
                              percent: 0,
                              isOptimizing: true,
                            });
                            try {
                              const res = await uploadWithLosslessCompression(file, "banners");
                              if (res.success && (res.url || res.dataUrl)) {
                                setModalImageUrl(res.url || res.dataUrl!);
                                setCompressionMeta({
                                  original: res.originalSize,
                                  compressed: res.compressedSize,
                                  percent: res.savingsPercent,
                                  isOptimizing: false,
                                });
                              }
                            } catch {
                              setCompressionMeta(null);
                            }
                          }
                        }}
                        className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0B2545] file:text-white dark:file:bg-amber-400 dark:file:text-slate-950 cursor-pointer"
                      />
                    </div>

                    {compressionMeta && (
                      <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs flex items-center justify-between transition-all">
                        <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          {compressionMeta.isOptimizing ? (
                            <span>Applying lossless compression pipeline...</span>
                          ) : (
                            <span>
                              Losslessly compressed: <strong>{formatBytes(compressionMeta.original)}</strong> →{" "}
                              <strong>{formatBytes(compressionMeta.compressed)}</strong>
                            </span>
                          )}
                        </div>
                        {!compressionMeta.isOptimizing && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-bold text-xs">
                            -{compressionMeta.percent}% (100% Lossless)
                          </span>
                        )}
                      </div>
                    )}

                    {modalImageUrl && (
                      <div className="relative w-full h-36 rounded-2xl overflow-hidden border border-slate-300 dark:border-white/10 shadow-sm mt-1.5 bg-slate-900">
                        <img
                          src={modalImageUrl}
                          alt="Event Banner Preview"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-amber-300 text-xs font-bold">
                          Attached Banner Preview
                        </span>
                      </div>
                    )}
                  </div>



                  <div className="pt-4 pb-2">
                    <button
                      type="submit"
                      className="w-full py-3 rounded-2xl bg-[#0B2545] hover:bg-[#133E68] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 font-bold text-xs shadow-md active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      Submit Tournament
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
