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
import {
  Users,
  CheckCircle,
  CheckCircle2,
  MapPin,
  Calendar,
  Trophy,
  Clock,
  X,
  Filter,
  Check,
  ExternalLink,
  ImageIcon,
  Globe,
  Radio,
  ArrowRight,
  Sparkles,
  AlertCircle,
  Search,
  SlidersHorizontal,
  RotateCcw,
  Building2,
  Coins,
  UploadCloud,
  Send,
  AlignLeft,
  Tag,
  FileText,
  Link as LinkIcon,
  Compass,
} from "lucide-react";
import { uploadWithLosslessCompression, formatBytes } from "@/lib/clientCompression";
import { haptics } from "@/lib/haptics";
import BlurUpImage from "@/components/BlurUpImage";

export default function TournamentsPage() {
  const { tournaments, circuitTournaments, addCircuitTournament, openPreRegisterModal } = useCMS();
  const [mounted, setMounted] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<"upcoming" | "past">("upcoming");
  const [selectedCats, setSelectedCats] = useState<string[]>(["all"]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>(["all"]);
  const [selectedFormats, setSelectedFormats] = useState<string[]>(["all"]);

  // Multi-select toggle handler supporting "all" vs specific multi-item selection
  const toggleMultiFilter = (
    current: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    val: string
  ) => {
    if (val === "all") {
      setter(["all"]);
      return;
    }
    let next = current.filter((x) => x !== "all");
    if (next.includes(val)) {
      next = next.filter((x) => x !== val);
    } else {
      next = [...next, val];
    }
    setter(next.length === 0 ? ["all"] : next);
  };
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

  // User's current local date in YYYY-MM-DD
  const todayStr = React.useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

  const filteredTournaments = React.useMemo(() => {
    return allTournaments.filter((t) => {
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

      // 1. Date Range Filter
      if (startDateFilter) {
        const itemEnd = t.endDate || t.startDate;
        if (itemEnd && itemEnd < startDateFilter) return false;
      }
      if (endDateFilter) {
        const itemStart = t.startDate || t.endDate;
        if (itemStart && itemStart > endDateFilter) return false;
      }

      // 2. Categories Multi-Filter
      if (!selectedCats.includes("all") && selectedCats.length > 0) {
        const cats = getTournamentCategories(t);
        const matchAnyCat = selectedCats.some(
          (sc) => cats.includes(sc as any) || t.category?.includes(sc)
        );
        if (!matchAnyCat) return false;
      }

      // 3. Event Type Multi-Filter
      if (!selectedLocations.includes("all") && selectedLocations.length > 0) {
        const loc = t.locationType || (t.city?.toLowerCase().includes("online") ? "Online" : "Offline");
        const matchAnyLoc = selectedLocations.some((sl) => {
          if (sl === "Online") return loc === "Online" || t.city?.toLowerCase().includes("online");
          if (sl === "Offline") return loc === "Offline";
          if (sl === "Hybrid") return loc === "Hybrid";
          return false;
        });
        if (!matchAnyLoc) return false;
      }

      // 4. Format Multi-Filter
      if (!selectedFormats.includes("all") && selectedFormats.length > 0) {
        if (!selectedFormats.includes(t.format)) return false;
      }

      // 5. Search Query Filter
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
  }, [allTournaments, timelineFilter, todayStr, startDateFilter, endDateFilter, selectedCats, selectedLocations, selectedFormats, searchQuery]);

  const activeFilterCount =
    (startDateFilter || endDateFilter ? 1 : 0) +
    (!selectedCats.includes("all") ? selectedCats.length : 0) +
    (!selectedLocations.includes("all") ? selectedLocations.length : 0) +
    (!selectedFormats.includes("all") ? selectedFormats.length : 0) +
    (searchQuery.trim() ? 1 : 0);

  const clearAllFilters = () => {
    setStartDateFilter("");
    setEndDateFilter("");
    setSelectedCats(["all"]);
    setSelectedLocations(["all"]);
    setSelectedFormats(["all"]);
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
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
              Bangladesh&apos;s Debate Calendar
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2 max-w-2xl leading-relaxed">
              Unified schedule of debating tournaments, invitationals, and nationals across Bangladesh.
            </p>
          </div>

          <button
            onClick={() => setShowSubmitModal(true)}
            className="min-h-[44px] px-6 rounded-full btn-bds-primary text-xs sm:text-sm font-bold transition shadow-sm active:scale-95 shrink-0 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Submit Tournament</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 🎯 UNIFIED FILTER & SEARCH BAR (Side-by-Side Filters, Upcoming/Past Toggle, and Search) */}
        <div className="pt-4 border-t border-slate-200/80 dark:border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Left: Filter Trigger Button + Segmented Upcoming/Past Capsule (Same size & liquid glass style) + Filter Chips */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Filter Trigger Menu Button */}
              <button
                type="button"
                onClick={() => setShowMobileFilter((prev) => !prev)}
                className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-2 border transition-all duration-200 active:scale-95 shadow-sm cursor-pointer ${
                  activeFilterCount > 0
                    ? "btn-bds-primary shadow-md shadow-[#4374DA]/25"
                    : "glass-surface-subtle bg-white/80 dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-[#4374DA]/40 hover:bg-white dark:hover:bg-white/10"
                }`}
              >
                <SlidersHorizontal className={`w-4 h-4 ${activeFilterCount > 0 ? "text-white" : "text-[#4374DA] dark:text-[#96CCDE]"}`} />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center bg-white text-[#293581] shadow-xs">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* 📅 Segmented Upcoming / Past Toggle: Premium Sliding Liquid Pill with Haptics */}
              <div 
                role="radiogroup" 
                aria-label="Tournament Timeline Filter"
                className="relative inline-flex items-center p-1 rounded-full min-h-[44px] bg-slate-200/60 dark:bg-white/[0.05] border border-slate-300/80 dark:border-white/10 shadow-inner backdrop-blur-md"
              >
                {/* 🌊 Sliding Fluid Glider Pill */}
                <div
                  className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none block dark:hidden"
                  style={{
                    transform: timelineFilter === "upcoming" ? "translateX(0)" : "translateX(calc(100% + 0px))",
                    background: "linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, rgba(240, 246, 255, 0.92) 100%)",
                    boxShadow: "0 2px 8px -1px rgba(11, 37, 69, 0.16), 0 1px 3px 0 rgba(0, 0, 0, 0.08), inset 0 1px 1px 0 #FFFFFF",
                    border: "1px solid rgba(255, 255, 255, 0.9)"
                  }}
                />
                {/* Dark mode glider: Elegant, subtle smoked dark glass (non-distracting, cohesive) */}
                <div
                  className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none hidden dark:block"
                  style={{
                    transform: timelineFilter === "upcoming" ? "translateX(0)" : "translateX(calc(100% + 0px))",
                    background: "rgba(255, 255, 255, 0.12)",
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

              {/* Active Category Chips */}
              {!selectedCats.includes("all") &&
                selectedCats.map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#4374DA]/10 dark:bg-[#4374DA]/20 text-[#4374DA] dark:text-[#96CCDE] border border-[#4374DA]/30"
                  >
                    <span>{cat}</span>
                    <button
                      type="button"
                      onClick={() => toggleMultiFilter(selectedCats, setSelectedCats, cat)}
                      className="hover:text-rose-500 transition p-0.5"
                      aria-label={`Remove ${cat} category filter`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}

              {/* Active Event Type Chips */}
              {!selectedLocations.includes("all") &&
                selectedLocations.map((loc) => (
                  <span
                    key={loc}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#4374DA]/10 dark:bg-[#4374DA]/20 text-[#4374DA] dark:text-[#96CCDE] border border-[#4374DA]/30"
                  >
                    <span>{loc}</span>
                    <button
                      type="button"
                      onClick={() => toggleMultiFilter(selectedLocations, setSelectedLocations, loc)}
                      className="hover:text-rose-500 transition p-0.5"
                      aria-label={`Remove ${loc} filter`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}

              {/* Active Format Chips */}
              {!selectedFormats.includes("all") &&
                selectedFormats.map((fmt) => (
                  <span
                    key={fmt}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#4374DA]/10 dark:bg-[#4374DA]/20 text-[#4374DA] dark:text-[#96CCDE] border border-[#4374DA]/30"
                  >
                    <span>{fmt}</span>
                    <button
                      type="button"
                      onClick={() => toggleMultiFilter(selectedFormats, setSelectedFormats, fmt)}
                      className="hover:text-rose-500 transition p-0.5"
                      aria-label={`Remove ${fmt} filter`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}

              {/* Active Date Range Chip */}
              {(startDateFilter || endDateFilter) && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#4374DA]/10 dark:bg-[#4374DA]/20 text-[#4374DA] dark:text-[#96CCDE] border border-[#4374DA]/30">
                  <span>Dates: {startDateFilter || 'Any'} → {endDateFilter || 'Any'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setStartDateFilter("");
                      setEndDateFilter("");
                    }}
                    className="hover:text-rose-500 transition p-0.5"
                    aria-label="Clear dates filter"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {/* Reset All Filters Button */}
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset All</span>
                </button>
              )}
            </div>

            {/* Right: Search Input Bar (Adjusted padding and clean fixed placeholder) */}
            <div className="relative w-full max-w-full sm:w-72 lg:w-80 shrink-0">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tournaments..."
                className="glass-input w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-full text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:truncate focus:outline-none transition shadow-xs"
              />
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white transition z-10 cursor-pointer"
                  aria-label="Clear search query"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTournaments.map((tournament: CircuitTournamentItem) => (
          <div
            key={tournament.id}
            className="editorial-card rounded-3xl p-5 sm:p-6 space-y-4 text-[#0B2545] dark:text-white flex flex-col justify-between overflow-hidden group transition-all duration-300"
          >
            <div className="space-y-4">
              {tournament.imageUrl ? (
                <div className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-900">
                  <BlurUpImage
                    src={tournament.imageUrl}
                    alt={tournament.title}
                    fallbackText={tournament.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    containerClassName="w-full h-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-1.5 pointer-events-none">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {getTournamentCategories(tournament).slice(0, 2).map((cat) => (
                        <span
                          key={cat}
                          className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md bg-black/65 text-white border border-white/20"
                        >
                          {cat}
                        </span>
                      ))}
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md bg-[#293581]/90 text-white border border-white/20">
                        {tournament.format}
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold backdrop-blur-md bg-black/65 border flex items-center gap-1 shrink-0 ${
                        tournament.status === "Verified" || tournament.status === "Pre-Registration Open"
                          ? "text-emerald-300 border-emerald-400/30"
                          : "text-amber-300 border-amber-400/30"
                      }`}
                    >
                      {tournament.status === "Verified" || tournament.status === "Pre-Registration Open" ? (
                        <CheckCircle className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Clock className="w-3 h-3 text-amber-400" />
                      )}
                      <span>{tournament.status === "Pre-Registration Open" ? "Pre-Reg Open" : tournament.status}</span>
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {getTournamentCategories(tournament).slice(0, 2).map((cat) => (
                      <span
                        key={cat}
                        className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#4374DA]/10 text-[#293581] border border-[#4374DA]/20 dark:bg-[#4374DA]/20 dark:text-[#96CCDE] uppercase tracking-wider"
                      >
                        {cat}
                      </span>
                    ))}
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/10 uppercase tracking-wider">
                      {tournament.format}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-bold flex items-center gap-1 shrink-0 ${
                      tournament.status === "Verified" || tournament.status === "Pre-Registration Open"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-[#96CCDE]"
                    }`}
                  >
                    {tournament.status === "Verified" || tournament.status === "Pre-Registration Open" ? (
                      <CheckCircle className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    <span>{tournament.status === "Pre-Registration Open" ? "Pre-Reg Open" : tournament.status}</span>
                  </span>
                </div>
              )}

              <div>
                <h2 className="text-lg sm:text-xl font-bold font-editorial-en tracking-tight group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors line-clamp-2">
                  <span>{tournament.title}</span>
                </h2>
                <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                  Organized by: <strong className="text-slate-700 dark:text-slate-200 font-semibold">{tournament.organizer}</strong>
                </div>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-2 p-3.5 bg-slate-50/90 dark:bg-white/[0.04] rounded-2xl border border-slate-200/80 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>Location:</span>
                  </span>
                  <div className="flex items-center gap-1 font-semibold text-right truncate">
                    {tournament.isLocationTba || tournament.locationType === "TBA" ? (
                      <span className="text-amber-600 dark:text-amber-400 font-bold">TBA</span>
                    ) : tournament.locationType === "Online" ? (
                      <span className="text-[#4374DA] dark:text-[#96CCDE] font-bold flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                        <span>Online (Virtual)</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-slate-800 dark:text-slate-200 truncate">
                        <span className="truncate">
                          {[tournament.venue, tournament.city].filter(Boolean).join(", ") || "Bangladesh"}
                        </span>
                        {tournament.venueMapUrl && (
                          <a
                            href={tournament.venueMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#4374DA] dark:text-[#96CCDE] hover:underline shrink-0 ml-1"
                            title="Open Google Maps Location"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>Schedule:</span>
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">{tournament.dates}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                    <Trophy className="w-3.5 h-3.5 text-slate-400" />
                    <span>Registration Fee:</span>
                  </span>
                  <strong className={`text-right font-bold ${tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA" ? "text-amber-600 dark:text-amber-400" : "text-slate-800 dark:text-slate-200"}`}>
                    {tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA" ? "TBA" : sanitizeFeeDisplay(tournament.teamFee || "TBA")}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>Total Slots:</span>
                  </span>
                  {tournament.isSlotsTba || String(tournament.totalSlots).toUpperCase() === "TBA" ? (
                    <strong className="text-amber-600 dark:text-amber-400 font-bold text-right">TBA</strong>
                  ) : (
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">{tournament.totalSlots} Teams Cap</span>
                  )}
                </div>
              </div>
            </div>

            {/* Direct Action Links: Pre-Register Team & See the Event */}
            <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center gap-2.5 w-full">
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
                        className="flex-1 min-h-[42px] px-3.5 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] flex items-center justify-center text-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition shadow-xs cursor-pointer"
                      >
                        <span>Pre-Register</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    )}

                    {/* 2. Circuit External Registration Link (e.g. Google Form) */}
                    {isCircuitPreReg && (
                      <a
                        href={tournament.preRegUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-h-[42px] px-3.5 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] flex items-center justify-center text-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition shadow-xs"
                      >
                        <span>Pre-Register</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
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
                        className={`min-h-[42px] px-3.5 rounded-xl text-xs sm:text-[13px] font-bold flex items-center justify-center text-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition ${
                          hasPreReg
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
                          hasPreReg ? "flex-1" : "w-full"
                        }`}
                        title="Official event announcement link will be published soon"
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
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
        <div className="text-center py-16 bg-white dark:bg-[#0B1426] rounded-3xl border border-slate-200 dark:border-white/10 p-8 space-y-3">
          <Calendar className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
            No Tournaments Found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            No debate championships match your current filter criteria. Try resetting your filters or search keywords.
          </p>
          <button
            onClick={clearAllFilters}
            className="px-4 py-2 rounded-xl btn-bds-primary  font-bold text-xs transition inline-flex items-center gap-1.5 shadow-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All Filters</span>
          </button>
        </div>
      )}

      {/* Mobile Filter Drawer / Bottom Sheet with Liquid Glass & Fluid Animation */}
      {mounted && createPortal(
        <div
          aria-hidden={!showMobileFilter}
          className={`fixed inset-0 z-[9998] bg-black/60 dark:bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 transition-all duration-300 ease-out ${
            showMobileFilter
              ? "opacity-100 backdrop-blur-md pointer-events-auto visible"
              : "opacity-0 backdrop-blur-none pointer-events-none invisible"
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowMobileFilter(false);
          }}
        >
          <div
            className={`glass-surface-elevated apple-glass-surface bg-white/95 dark:bg-[#080E1E]/95 backdrop-blur-2xl w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-white/60 dark:border-white/15 space-y-4 max-h-[85vh] overflow-y-auto no-scrollbar transition-all duration-350 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              showMobileFilter
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-12 sm:translate-y-4 sm:scale-95 opacity-0"
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-white/10">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-blue-600 dark:text-[#96CCDE]" />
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

            {/* Filter 2: Event Type (Multiple Selective) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Event Type
                </label>
                <span className="text-[10px] text-slate-400 font-medium">Select multiple</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {eventTypes.map((loc) => {
                  const isSelected =
                    loc.value === "all"
                      ? selectedLocations.includes("all") || selectedLocations.length === 0
                      : !selectedLocations.includes("all") && selectedLocations.includes(loc.value);

                  return (
                    <button
                      key={loc.value}
                      type="button"
                      onClick={() => toggleMultiFilter(selectedLocations, setSelectedLocations, loc.value)}
                      className={`p-2.5 rounded-xl text-xs font-semibold text-left border transition flex items-center justify-between ${
                        isSelected
                          ? "btn-bds-primary shadow-xs font-bold"
                          : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      <span>{loc.label}</span>
                      {isSelected && loc.value !== "all" && (
                        <Check className="w-3.5 h-3.5 text-white shrink-0 ml-1" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter 3: Debate Format (Multiple Selective) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Debate Format
                </label>
                <span className="text-[10px] text-slate-400 font-medium">Select multiple</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {formats.map((fmt) => {
                  const isSelected =
                    fmt.value === "all"
                      ? selectedFormats.includes("all") || selectedFormats.length === 0
                      : !selectedFormats.includes("all") && selectedFormats.includes(fmt.value);

                  return (
                    <button
                      key={fmt.value}
                      type="button"
                      onClick={() => toggleMultiFilter(selectedFormats, setSelectedFormats, fmt.value)}
                      className={`p-2.5 rounded-xl text-xs font-semibold text-left border transition flex items-center justify-between ${
                        isSelected
                          ? "btn-bds-primary shadow-xs font-bold"
                          : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      <span>{fmt.label}</span>
                      {isSelected && fmt.value !== "all" && (
                        <Check className="w-3.5 h-3.5 text-white shrink-0 ml-1" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter 4: Category (Multiple Selective) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Circuit Category
                </label>
                <span className="text-[10px] text-slate-400 font-medium">Select multiple</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => {
                  const isSelected =
                    cat === "all"
                      ? selectedCats.includes("all") || selectedCats.length === 0
                      : !selectedCats.includes("all") && selectedCats.includes(cat);

                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleMultiFilter(selectedCats, setSelectedCats, cat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition flex items-center gap-1.5 ${
                        isSelected
                          ? "btn-bds-primary shadow-xs font-bold"
                          : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      <span>{cat === "all" ? "All Categories" : cat}</span>
                      {isSelected && cat !== "all" && (
                        <Check className="w-3 h-3 text-white" />
                      )}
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
                className="flex-1 py-2.5 px-4 rounded-xl btn-bds-primary  text-xs font-bold transition shadow-xs flex items-center justify-center gap-1.5"
              >
                <span>Show {filteredTournaments.length} Tournaments</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Submission Modal with Liquid Glass & Fluid Animation (Matches Mobile Bottom Sheet & Glass Aesthetics) */}
      {mounted && createPortal(
        <div
          aria-hidden={!showSubmitModal}
          className={`fixed inset-0 z-[9999] bg-black/60 dark:bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 transition-all duration-300 ease-out ${
            showSubmitModal
              ? "opacity-100 backdrop-blur-md pointer-events-auto visible"
              : "opacity-0 backdrop-blur-none pointer-events-none invisible"
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSubmitModal(false);
          }}
        >
          <div
            className={`glass-surface-elevated apple-glass-surface bg-white/95 dark:bg-[#080E1E]/95 backdrop-blur-2xl rounded-t-[32px] sm:rounded-3xl max-w-xl w-full shadow-2xl overflow-hidden max-h-[92vh] sm:max-h-[88vh] flex flex-col border-t sm:border border-white/60 dark:border-white/15 transition-all duration-350 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              showSubmitModal
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-full sm:translate-y-6 sm:scale-95 opacity-0 pointer-events-none"
            }`}
          >
            {/* Tactile Mobile Grab / Pull Handle */}
            <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mt-2.5 mb-1 sm:hidden shrink-0" />

            {/* Liquid Glass Header */}
            <div className="px-5 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 sticky top-0 z-20 bg-white/60 dark:bg-[#080E1E]/70 backdrop-blur-xl shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500/20 to-[#4374DA]/20 dark:from-amber-400/20 dark:to-[#4374DA]/10 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-300 shadow-xs shrink-0">
                  <Trophy className="w-5 h-5 text-amber-600 dark:text-amber-300" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight">
                    Submit Tournament
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                    List your debate tournament in the national calendar
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowSubmitModal(false);
                  resetForm();
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-200/60 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 border border-slate-300/40 dark:border-white/10 shadow-xs transition active:scale-95 cursor-pointer"
                aria-label="Close Modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto no-scrollbar flex-1 pb-10 sm:pb-6">
              {submitted ? (
                <div className="text-center py-8 px-4 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-bold text-lg text-[#0B2545] dark:text-white font-editorial-en">
                      Tournament Submitted Successfully!
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
                      Your debate championship has been received and queued for review. It will be officially listed in the national calendar shortly.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      resetForm();
                      setShowSubmitModal(false);
                    }}
                    className="mt-2 px-8 py-3 rounded-full btn-bds-primary text-xs sm:text-sm font-bold shadow-md active:scale-95 transition cursor-pointer"
                  >
                    Done & Return to Calendar
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5 text-xs">
                  {/* Validation warning banner */}
                  {Object.keys(validationErrors).length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-fade-in shadow-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      <span>
                        Please complete all required fields marked with <strong className="text-rose-600 dark:text-rose-400">*</strong> before submitting.
                      </span>
                    </div>
                  )}

                  {/* 1. Tournament Title */}
                  <div>
                    <label className="flex items-center gap-2 font-bold mb-1.5 text-slate-700 dark:text-slate-300 text-xs sm:text-sm">
                      <Trophy className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                      <span>Tournament Title</span> <span className="text-rose-500 font-bold">*</span>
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
                      className={`glass-input w-full px-3.5 py-2.5 rounded-xl border ${
                        validationErrors.title ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                      } text-slate-900 dark:text-white font-semibold focus:outline-none transition`}
                    />
                    {validationErrors.title && (
                      <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.title}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className="flex items-center gap-2 font-bold mb-1.5 text-slate-700 dark:text-slate-300 text-xs sm:text-sm">
                        <Building2 className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                        <span>Host Club / Institution</span> <span className="text-rose-500 font-bold">*</span>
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
                        className={`glass-input w-full px-3.5 py-2.5 rounded-xl border ${
                          validationErrors.organizer ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                        } text-slate-900 dark:text-white focus:outline-none transition`}
                      />
                      {validationErrors.organizer && (
                        <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.organizer}</p>
                      )}
                    </div>
                    <div>
                      <label className="flex items-center gap-2 font-bold mb-1.5 text-slate-700 dark:text-slate-300 text-xs sm:text-sm">
                        <Globe className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                        <span>Event Format</span> <span className="text-rose-500 font-bold">*</span>
                      </label>
                      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl glass-surface-subtle bg-slate-100/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
                        {[
                          { mode: "Offline", icon: MapPin },
                          { mode: "Online", icon: Globe },
                          { mode: "Hybrid", icon: Sparkles },
                          { mode: "TBA", icon: Clock },
                        ].map(({ mode, icon: ModeIcon }) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => {
                              setModalLocationType(mode as LocationType);
                              if (mode === "TBA") setIsLocationTba(true);
                              else setIsLocationTba(false);
                            }}
                            className={`py-1.5 px-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                              modalLocationType === mode
                                ? "btn-bds-primary text-white shadow-xs"
                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            <ModeIcon className="w-3 h-3 shrink-0" />
                            <span>{mode}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Location Details Conditioned on Mode */}
                  {modalLocationType !== "Online" && modalLocationType !== "TBA" && (
                    <div className="p-3.5 rounded-2xl glass-surface-subtle bg-slate-500/5 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-2.5 animate-fade-in">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-blue-500" />
                          <span>In-Person Venue & City Details</span>
                        </span>
                        <label className="flex items-center gap-1 text-xs text-amber-600 dark:text-[#96CCDE] font-semibold cursor-pointer">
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
                              className={`glass-input w-full px-2.5 py-2 rounded-xl border ${
                                validationErrors.city ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                              } text-slate-900 dark:text-white text-sm focus:outline-none`}
                            >
                              {BANGLADESH_DIVISIONS.map((div) => (
                                <option key={div} value={div} className="bg-white dark:bg-slate-900">{div}</option>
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
                              className="glass-input w-full px-2.5 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white text-sm focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 dark:text-slate-400 font-semibold mb-1">Google Maps Link (Optional)</label>
                            <input
                              type="url"
                              value={modalVenueMapUrl}
                              onChange={(e) => setModalVenueMapUrl(e.target.value)}
                              placeholder="https://maps.app.goo.gl/..."
                              className="glass-input w-full px-2.5 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white text-sm focus:outline-none"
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

                  {/* 4. Tournament Category */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">
                        <Tag className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                        <span>Circuit Category</span> <span className="text-rose-500 font-bold">*</span>
                      </label>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                        {modalCategories.length} selected
                      </span>
                    </div>
                    <div className={`space-y-1.5 p-2.5 rounded-2xl border ${
                      validationErrors.category ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                    } glass-surface-subtle bg-slate-500/5 dark:bg-white/[0.03]`}>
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
                            className={`w-full p-2.5 rounded-xl text-left border transition flex items-center justify-between cursor-pointer ${
                              isSelected
                                ? "btn-bds-primary shadow-xs font-semibold"
                                : "glass-surface-subtle bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-[#4374DA]/40"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                  isSelected
                                    ? "bg-white text-[#293581] shadow-xs"
                                    : "border border-slate-400 dark:border-slate-500"
                                }`}
                              >
                                {isSelected && "✓"}
                              </div>
                              <div>
                                <div className="font-bold text-xs sm:text-sm leading-snug">{meta.full}</div>
                                <div
                                  className={`text-[11px] ${
                                    isSelected ? "opacity-90 font-medium" : "text-slate-500 dark:text-slate-400"
                                  }`}
                                >
                                  {meta.description}
                                </div>
                              </div>
                            </div>
                            <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full ${isSelected ? "bg-white/20 text-white" : "bg-slate-200/60 dark:bg-white/10 text-slate-600 dark:text-slate-300"}`}>
                              {cat}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {validationErrors.category && (
                      <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.category}</p>
                    )}
                  </div>

                  {/* 5. Tournament Debate Format */}
                  <div>
                    <label className="flex items-center gap-2 text-xs sm:text-sm font-bold mb-1.5 text-slate-700 dark:text-slate-300">
                      <FileText className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                      <span>Debate Format</span> <span className="text-rose-500 font-bold">*</span>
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
                            className={`p-2.5 rounded-xl text-left border transition cursor-pointer ${
                              isSelected
                                ? "btn-bds-primary shadow-xs font-bold"
                                : "glass-surface-subtle bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-[#4374DA]/40"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-xs sm:text-sm">{meta.short}</span>
                              {isSelected && <Check className="w-4 h-4 text-white" />}
                            </div>
                            <div className="text-[11px] font-normal opacity-85 mt-0.5">{meta.full}</div>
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
                        className={`p-2.5 rounded-xl text-left border transition cursor-pointer ${
                          modalFormat === "Custom"
                            ? "btn-bds-primary shadow-xs font-bold"
                            : "glass-surface-subtle bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-[#4374DA]/40"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs sm:text-sm">Custom Format</span>
                          {modalFormat === "Custom" && <Check className="w-4 h-4 text-white" />}
                        </div>
                        <div className="text-[11px] font-normal opacity-85 mt-0.5">Specify custom debate rules</div>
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
                          className={`glass-input w-full px-3.5 py-2.5 rounded-xl border ${
                            validationErrors.format ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                          } text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none`}
                        />
                        {validationErrors.format && (
                          <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.format}</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 6. Tournament Schedule */}
                  <div className="p-3.5 rounded-2xl glass-surface-subtle bg-slate-500/5 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">
                        <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                        <span>Tournament Schedule</span> <span className="text-rose-500 font-bold">*</span>
                      </label>
                      {(modalStartDate || modalEndDate) && (
                        <span className="text-xs font-bold text-blue-600 dark:text-[#96CCDE] px-2.5 py-0.5 rounded-full bg-blue-500/10">
                          Preview: {formatDateRange(modalStartDate, modalEndDate)}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-600 dark:text-slate-400 uppercase font-semibold mb-1">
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
                          className={`glass-input w-full px-3 py-2 rounded-xl border ${
                            validationErrors.startDate ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                          } text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none`}
                        />
                        {validationErrors.startDate && (
                          <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.startDate}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 dark:text-slate-400 uppercase font-semibold mb-1">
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
                          className={`glass-input w-full px-3 py-2 rounded-xl border ${
                            validationErrors.endDate ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                          } text-slate-900 dark:text-white text-sm focus:outline-none`}
                        />
                        {validationErrors.endDate && (
                          <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.endDate}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Registration Fee & Team Slots */}
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl glass-surface-subtle bg-white/40 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                          Registration Fee {!isFeeTBA && <span className="text-rose-500 font-bold">*</span>}
                        </label>
                        <label className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-[#96CCDE] font-semibold cursor-pointer">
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
                                className="glass-input w-full px-2.5 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white text-sm focus:outline-none"
                              >
                                {SUPPORTED_CURRENCIES.map((c) => (
                                  <option key={c.code} value={c.code} className="bg-white dark:bg-slate-900">{c.label}</option>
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
                                className={`glass-input w-full px-2.5 py-2 rounded-xl border ${
                                  validationErrors.fee ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                                } text-slate-900 dark:text-white text-sm focus:outline-none`}
                              />
                            </div>
                          </div>
                          {validationErrors.fee && (
                            <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.fee}</p>
                          )}
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-[#96CCDE] font-bold text-xs sm:text-sm">
                          Registration Fee marked as TBA (To Be Announced)
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                          Total Team Slots <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <label className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-[#96CCDE] font-semibold cursor-pointer">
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
                        className={`glass-input w-full px-3 py-2 rounded-xl border ${
                          validationErrors.slots ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                        } text-slate-900 dark:text-white text-sm focus:outline-none ${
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
                      <label className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-[#96CCDE] font-semibold cursor-pointer">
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
                      className={`glass-input w-full px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-white text-sm ${
                        isPreRegTba ? "opacity-60 cursor-not-allowed font-bold text-amber-500" : ""
                      }`}
                    />
                  </div>

                  {/* Facebook Event Link */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                        Facebook Event Link <span className="text-blue-600 dark:text-[#96CCDE] font-normal">(Debaters direct here via 'See the Event')</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-[#96CCDE] font-semibold cursor-pointer">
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
                      className={`glass-input w-full px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-white text-sm ${
                        isFacebookUrlTba ? "opacity-60 cursor-not-allowed font-bold text-amber-500" : ""
                      }`}
                    />
                  </div>

                  {/* Event Banner */}
                  <div className="p-4 rounded-2xl bg-slate-500/5 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                          Event Banner
                        </label>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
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
                        className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-2 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0B2545] file:text-white dark:file:bg-[#96CCDE]/20 dark:file:text-white cursor-pointer"
                      />
                    </div>

                    {compressionMeta && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs flex items-center justify-between transition-all">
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
                      className="w-full py-3.5 rounded-2xl btn-bds-primary font-bold text-sm tracking-wide shadow-lg active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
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
