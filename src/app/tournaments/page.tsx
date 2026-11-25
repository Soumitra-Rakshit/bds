"use client";

import { useSheetSwipe } from "@/lib/useSheetSwipe";
import SegmentedToggle from "@/components/SegmentedToggle";
import TournamentSwipeDeck from "@/components/TournamentSwipeDeck";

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
  getActiveEventForm,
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
  const [mobileViewMode, setMobileViewMode] = useState<"deck" | "grid">("deck");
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
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isDesktopSearchOpen, setIsDesktopSearchOpen] = useState(false);
  const mobileSearchInputRef = React.useRef<HTMLInputElement>(null);
  const desktopSearchInputRef = React.useRef<HTMLInputElement>(null);
  const [showMobileFilter, setShowMobileFilter] = useState(false);
  const [flippedCardId, setFlippedCardId] = useState<string | null>(null);
  const handleMobileCardFlip = (id: string) => {
    if (typeof window === "undefined" || window.innerWidth >= 1024) return;
    haptics.light();
    setFlippedCardId((prev) => (prev === id ? null : id));
  };
  const [isSubmitModalRendered, setIsSubmitModalRendered] = useState(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [fbAutofillToken, setFbAutofillToken] = useState("");
  const [submitResult, setSubmitResult] = useState<{ autoPublished: boolean; reason?: string } | null>(null);

  const openSubmitModal = () => {
    setIsSubmitModalRendered(true);
    requestAnimationFrame(() => {
      setIsSubmitModalOpen(true);
    });
  };

  const closeSubmitModal = () => {
    setIsSubmitModalOpen(false);
    setTimeout(() => {
      setIsSubmitModalRendered(false);
      resetForm();
    }, 280);
  };

  const filterSwipe = useSheetSwipe(() => setShowMobileFilter(false));
  const submitSwipe = useSheetSwipe(closeSubmitModal);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined" && (window.location.hash === "#submit" || window.location.hash === "#submit-tournament")) {
      openSubmitModal();
    }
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
      activeFormType: t.activeFormType,
      preRegForm: t.preRegForm,
      slotConfirmationForm: t.slotConfirmationForm,
    }));

    const circuitItems = (circuitTournaments || []).filter(
      (c) => c.status !== "Pending Review"
    );

    const seenIds = new Set<string>();
    const merged = [...bdsItems, ...circuitItems].filter((item) => {
      if (!item.id || seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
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
  const [modalFeeAmount, setModalFeeAmount] = useState<string>("");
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

  // Facebook Event Auto-Fill state
  const [fbAutoFillStatus, setFbAutoFillStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [fbAutoFillError, setFbAutoFillError] = useState<string>("");
  const lastFetchedFbUrlRef = React.useRef<string>("");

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

  // User's live current local date in YYYY-MM-DD (always synced on client mount & focus)
  const getLocalTodayIso = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  const [todayStr, setTodayStr] = useState<string>(() => getLocalTodayIso());

  React.useEffect(() => {
    const syncDate = () => setTodayStr(getLocalTodayIso());
    syncDate();
    const timer = setInterval(syncDate, 60_000);
    document.addEventListener("visibilitychange", syncDate);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", syncDate);
    };
  }, []);

  const getTournamentEndDateKey = React.useCallback((t: { endDate?: string; startDate?: string; dates?: string }) => {
    const parseIso = (val?: string) => {
      const m = (val || "").trim().match(/^(\d{4}-\d{2}-\d{2})/);
      return m ? m[1] : "";
    };
    const startKey = parseIso(t.startDate);
    const endKey = parseIso(t.endDate);
    if (startKey && endKey) return endKey >= startKey ? endKey : startKey;
    if (endKey) return endKey;
    if (startKey) return startKey;

    // Fallback: parse display dates like "27–28 Nov 2026" or "15 Jan 2027"
    const disp = (t.dates || "").trim();
    const m = disp.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{4})/i);
    if (m) {
      const months: Record<string, string> = {
        jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
        jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
      };
      const mon = months[m[2].toLowerCase().slice(0, 3)];
      if (mon) return `${m[3]}-${mon}-${m[1].padStart(2, "0")}`;
    }
    return "";
  }, []);

  const filteredTournaments = React.useMemo(() => {
    const filtered = allTournaments.filter((t) => {
      // 0. Upcoming vs Past Timeline Filter (Strictly mutually exclusive by end date)
      const endKey = getTournamentEndDateKey(t);
      const isPast = Boolean(endKey && endKey < todayStr);

      if (timelineFilter === "upcoming") {
        if (isPast) return false;
      } else if (timelineFilter === "past") {
        if (!isPast) return false;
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

    filtered.sort((a, b) => {
      const aKey = (timelineFilter === "upcoming" ? (a.startDate || getTournamentEndDateKey(a)) : (getTournamentEndDateKey(a) || a.startDate)) || "";
      const bKey = (timelineFilter === "upcoming" ? (b.startDate || getTournamentEndDateKey(b)) : (getTournamentEndDateKey(b) || b.startDate)) || "";
      if (!aKey && !bKey) return 0;
      if (!aKey) return 1;
      if (!bKey) return -1;
      return timelineFilter === "upcoming"
        ? aKey.localeCompare(bKey)
        : bKey.localeCompare(aKey);
    });

    return filtered;
  }, [allTournaments, timelineFilter, todayStr, getTournamentEndDateKey, startDateFilter, endDateFilter, selectedCats, selectedLocations, selectedFormats, searchQuery]);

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
    setModalFeeAmount("");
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
    setFbAutoFillStatus("idle");
    setFbAutoFillError("");
    setFbAutofillToken("");
    lastFetchedFbUrlRef.current = "";
  };

  const handleFbAutoFill = React.useCallback(async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    if (lastFetchedFbUrlRef.current === trimmed && fbAutoFillStatus === "success") return;

    lastFetchedFbUrlRef.current = trimmed;
    setFbAutoFillStatus("loading");
    setFbAutoFillError("");

    try {
      const normalized = /^(www\.|m\.|web\.)?facebook\.com\/|^fb\.me\//i.test(trimmed)
        ? `https://${trimmed}`
        : trimmed;
      const res = await fetch("/api/cms/fb-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalized }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data) {
        lastFetchedFbUrlRef.current = "";
        setFbAutoFillStatus("error");
        setFbAutoFillError(
          json?.error || "Could not auto-read this event — please fill in details manually."
        );
        return;
      }

      const d = json.data;
      if (d.title) setModalTitle(d.title);
      if (d.organizer) setModalOrganizer(d.organizer);
      if (d.startDate) setModalStartDate(d.startDate);
      if (d.endDate) setModalEndDate(d.endDate);
      if (d.venue) {
        setModalVenue(d.venue);
        setIsLocationTba(false);
      }
      if (d.city) setModalCity(d.city);
      if (d.locationType === "Online" || d.locationType === "Hybrid" || d.locationType === "Offline") {
        setModalLocationType(d.locationType);
        setIsLocationTba(false);
      }
      if (d.format) setModalFormat(d.format);
      if (Array.isArray(d.categories) && d.categories.length > 0) {
        setModalCategories(d.categories as TournamentCategory[]);
      }
      if (d.imageUrl) setModalImageUrl(d.imageUrl);
      if (d.description) setModalDescription(d.description);
      if (d.feeAmount) {
        setModalFeeAmount(d.feeAmount);
        setIsFeeTBA(false);
        if (d.feeCurrency) setModalFeeCurrency(d.feeCurrency);
      }
      if (d.totalSlots) {
        setModalTotalSlots(d.totalSlots);
        setIsSlotsTba(false);
      }
      if (d.preRegUrl) {
        setModalPreRegUrl(d.preRegUrl);
        setIsPreRegTba(false);
      }
      if (d.facebookEventUrl) {
        setModalFacebookEventUrl(d.facebookEventUrl);
        setIsFacebookUrlTba(false);
      }

      setValidationErrors({});
      setFbAutofillToken(typeof json.autofillToken === "string" ? json.autofillToken : "");
      setFbAutoFillStatus("success");
    } catch {
      lastFetchedFbUrlRef.current = "";
      setFbAutoFillStatus("error");
      setFbAutoFillError("Could not reach auto-fill service — please fill in details manually.");
    }
  }, [fbAutoFillStatus]);

  React.useEffect(() => {
    if (isFacebookUrlTba) return;
    const candidate = modalFacebookEventUrl.trim();
    if (!candidate) return;
    const looksLikeFbEvent =
      /^(https:\/\/)?(www\.|m\.|web\.)?facebook\.com\/(events\/(?:s\/[^/]+\/)?\d+|share\/)/i.test(candidate) ||
      /^(https:\/\/)?fb\.me\/e\//i.test(candidate);
    if (!looksLikeFbEvent) return;

    const timer = setTimeout(() => {
      handleFbAutoFill(candidate);
    }, 500);
    return () => clearTimeout(timer);
  }, [modalFacebookEventUrl, isFacebookUrlTba, handleFbAutoFill]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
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

    const result = await addCircuitTournament({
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
      autofillToken: fbAutofillToken || undefined,
    });

    if (result?.denied) {
      setValidationErrors({
        fb:
          result.verificationReason ||
          "Submission denied: details did not match the official Facebook event.",
      });
      haptics.error();
      return;
    }

    setSubmitResult({
      autoPublished: Boolean(result?.autoPublished),
      reason: result?.verificationReason,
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
            onClick={openSubmitModal}
            className="min-h-[44px] px-6 rounded-full btn-bds-primary text-xs sm:text-sm font-bold transition shadow-sm active:scale-95 shrink-0 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Submit Tournament</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* UNIFIED FILTER & SEARCH BAR (Side-by-Side Filters, Upcoming/Past Toggle, and Search) */}
        <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-2.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Row 1: Primary Controls (Filters + Upcoming/Past + Mobile Cards/Grid + Mobile Search Icon) */}
            <div className="flex items-center gap-2 w-full lg:w-auto flex-nowrap">
              {/* Filter Trigger Menu Button */}
              <button
                type="button"
                aria-label="Filters"
                onClick={() => setShowMobileFilter((prev) => !prev)}
                className={`h-[40px] min-w-[44px] px-3 sm:px-4 rounded-full text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 border transition-all duration-200 active:scale-95 shadow-sm cursor-pointer shrink-0 ${
                  activeFilterCount > 0
                    ? "btn-bds-primary shadow-md shadow-[#4374DA]/25"
                    : "glass-surface-subtle bg-white/80 dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-[#4374DA]/40 hover:bg-white dark:hover:bg-white/10"
                }`}
              >
                <SlidersHorizontal className={`w-4 h-4 ${activeFilterCount > 0 ? "text-white" : "text-[#4374DA] dark:text-[#96CCDE]"}`} />
                <span className="hidden sm:inline">Filters</span>
                {activeFilterCount > 0 && (
                  <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full text-[10px] sm:text-[11px] font-bold flex items-center justify-center bg-white text-[#293581] shadow-xs">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* Segmented Upcoming / Past Toggle */}
              <SegmentedToggle
                ariaLabel="Tournament Timeline Filter"
                size="compact"
                value={timelineFilter}
                onChange={setTimelineFilter}
                options={[
                  { value: "upcoming", label: "Upcoming" },
                  { value: "past", label: "Past" },
                ]}
              />

              {/* Mobile & Tablet Cards / Grid Switcher + Expandable Search Icon */}
              <div className="ml-auto lg:hidden flex items-center gap-2 shrink-0">
                <SegmentedToggle
                  ariaLabel="Calendar View Mode"
                  size="xs"
                  value={mobileViewMode}
                  onChange={setMobileViewMode}
                  options={[
                    { value: "deck", label: "Cards" },
                    { value: "grid", label: "Grid" },
                  ]}
                />

                <button
                  type="button"
                  aria-label={isMobileSearchOpen || searchQuery.trim() ? "Close search" : "Open search"}
                  onClick={() => {
                    if (isMobileSearchOpen || searchQuery.trim()) {
                      setSearchQuery("");
                      setIsMobileSearchOpen(false);
                    } else {
                      setIsMobileSearchOpen(true);
                      setTimeout(() => mobileSearchInputRef.current?.focus(), 80);
                    }
                  }}
                  className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-200 active:scale-95 cursor-pointer shrink-0 ${
                    isMobileSearchOpen || searchQuery.trim()
                      ? "btn-bds-primary shadow-sm"
                      : "glass-surface-subtle bg-white/80 dark:bg-white/5 text-slate-600 dark:text-slate-200 border-slate-200 dark:border-white/10"
                  }`}
                >
                  {isMobileSearchOpen || searchQuery.trim() ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Desktop Search Input Bar (Starts as Icon, Smoothly Expands on Click) */}
            <div
              className={`hidden lg:flex items-center justify-end relative shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isDesktopSearchOpen || searchQuery.trim() ? "w-80" : "w-10"
              }`}
            >
              {!(isDesktopSearchOpen || searchQuery.trim()) ? (
                <button
                  type="button"
                  aria-label="Open tournament search"
                  onClick={() => {
                    setIsDesktopSearchOpen(true);
                    setTimeout(() => desktopSearchInputRef.current?.focus(), 80);
                  }}
                  className="w-10 h-10 rounded-full glass-surface-subtle bg-white/80 dark:bg-white/[0.06] backdrop-blur-xl border border-slate-200/80 dark:border-white/12 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:border-[#4374DA]/50 active:scale-95 transition-all shadow-[0_2px_10px_-3px_rgba(11,37,69,0.08)] cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
              ) : (
                <div className="relative w-full">
                  <input
                    ref={desktopSearchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onBlur={() => {
                      if (!searchQuery.trim()) setIsDesktopSearchOpen(false);
                    }}
                    placeholder="Search tournaments..."
                    className="glass-input w-full min-h-[42px] pl-9 pr-9 py-1.5 rounded-full text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:truncate bg-white/75 dark:bg-white/[0.06] backdrop-blur-xl border border-slate-200/80 dark:border-white/12 focus:border-[#4374DA]/50 dark:focus:border-[#96CCDE]/50 focus:ring-2 focus:ring-[#4374DA]/15 focus:outline-none transition-all shadow-[0_2px_10px_-3px_rgba(11,37,69,0.08)]"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setIsDesktopSearchOpen(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white transition z-10 cursor-pointer"
                    aria-label="Close search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile & Tablet Fluid Centered Expandable Search Bar */}
          <div
            className={`lg:hidden grid transition-[grid-template-rows,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isMobileSearchOpen || searchQuery.trim()
                ? "grid-rows-[1fr] opacity-100 translate-y-0"
                : "grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none"
            }`}
          >
            <div className={isMobileSearchOpen || searchQuery.trim() ? "overflow-visible" : "overflow-hidden"}>
              <div className="relative w-full max-w-[360px] sm:max-w-[420px] mx-auto py-1.5 px-1">
                <input
                  ref={mobileSearchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tournaments..."
                  className="glass-input w-full h-10 pl-9 pr-4 py-1.5 rounded-full text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white/80 dark:bg-white/[0.06] backdrop-blur-xl border border-slate-200/80 dark:border-white/12 focus:border-[#4374DA]/50 dark:focus:border-[#96CCDE]/50 focus:ring-2 focus:ring-[#4374DA]/15 focus:outline-none transition-all shadow-[0_2px_10px_-3px_rgba(11,37,69,0.08)]"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-300 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              </div>
            </div>
          </div>

          {/* Row 2: Active Filter Chips & Reset All (Always wraps cleanly, zero horizontal overflow) */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">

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
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Wallet Swipe Deck */}
      {mobileViewMode === "deck" && filteredTournaments.length > 0 && (
        <div className="lg:hidden -mt-3">
          <TournamentSwipeDeck
            tournaments={filteredTournaments}
            todayStr={todayStr}
            getTournamentEndDateKey={getTournamentEndDateKey}
            onOpenPreRegister={openPreRegisterModal}
          />
        </div>
      )}

      {/* Directory Grid */}
      <div
        className={`${
          mobileViewMode === "deck" ? "hidden lg:grid" : "grid"
        } grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`}
      >
        {filteredTournaments.map((tournament: CircuitTournamentItem) => (
          <div
            key={tournament.id}
            className="relative bds-cv-auto editorial-card rounded-3xl p-5 sm:p-6 gap-4 text-[#0B2545] dark:text-white flex flex-col justify-between overflow-hidden group transition-all duration-300"
          >
            {/* Subtle Banner Ambient Glow */}
            <img
              src={tournament.imageUrl || "/images/bds-default-cover.jpg"}
              alt=""
              aria-hidden="true"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
              style={{
                maskImage:
                  "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 48%, rgba(0,0,0,0.14) 82%, transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 48%, rgba(0,0,0,0.14) 82%, transparent 100%)",
              }}
              className="absolute inset-0 w-full h-full max-w-none object-cover blur-[48px] saturate-[180%] scale-125 opacity-[0.20] dark:opacity-[0.30] pointer-events-none z-0"
            />
            <div className="relative z-10 space-y-4">
              {true ? (
                <div className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-900">
                  <BlurUpImage
                    src={tournament.imageUrl || "/images/bds-default-cover.jpg"}
                    alt={tournament.title}
                    fallbackText={tournament.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    containerClassName="w-full h-full"
                  />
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
                <h2
                  onClick={() => handleMobileCardFlip(tournament.id)}
                  className="text-lg sm:text-xl font-bold font-editorial-en tracking-tight group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors line-clamp-2 cursor-pointer lg:cursor-default"
                >
                  <span>{tournament.title}</span>
                </h2>
                <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                  Organized by: <strong className="text-slate-700 dark:text-slate-200 font-semibold">{tournament.organizer}</strong>
                </div>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-2 p-3.5 bg-slate-50/90 dark:bg-white/[0.04] rounded-2xl border border-slate-200/80 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                    <Tag className="w-3.5 h-3.5 text-slate-400" />
                    <span>Category &amp; Format:</span>
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 text-right truncate">
                    {getTournamentCategories(tournament).join(", ")} • {tournament.format || "AP"}
                  </span>
                </div>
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
                  <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                    {tournament.startDate ? formatDateRange(tournament.startDate, tournament.endDate) : tournament.dates}
                  </span>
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
            <div className="relative z-10 pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center gap-2.5 w-full">
              {(() => {
                const endKey = getTournamentEndDateKey(tournament);
                const isEnded = Boolean(endKey && endKey < todayStr);
                const isBds = Boolean((tournament as any).isBds || tournament.organizer === "Bangladesh Debaters Society");
                const isBdsPreRegOpen = !isEnded && isBds && tournament.status === "Pre-Registration Open";
                const isCircuitPreReg = !isEnded && !isBds && Boolean(tournament.preRegUrl && !tournament.isPreRegTba && tournament.preRegUrl.trim() !== "TBA");
                const hasPreReg = isBdsPreRegOpen || isCircuitPreReg;

                return (
                  <>
                    {/* 1. BDS Tournaments Registration (External Link if provided, otherwise Native Form) */}
                    {isBdsPreRegOpen && (
                      tournament.preRegUrl &&
                      !tournament.isPreRegTba &&
                      tournament.preRegUrl.trim() !== "" &&
                      tournament.preRegUrl.trim().toUpperCase() !== "TBA" ? (
                        <a
                          href={tournament.preRegUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 min-h-[42px] px-3.5 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] flex items-center justify-center text-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition shadow-xs"
                        >
                          <span>{getActiveEventForm(tournament as any).ctaLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openPreRegisterModal(tournament.title)}
                          className="flex-1 min-h-[42px] px-3.5 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] flex items-center justify-center text-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition shadow-xs cursor-pointer"
                        >
                          <span>{getActiveEventForm(tournament as any).ctaLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      )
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
            className={`glass-surface-elevated apple-glass-surface bg-white/95 dark:bg-[#080E1E]/95 backdrop-blur-2xl w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-white/60 dark:border-white/15 flex flex-col max-h-[85vh] max-h-[85dvh] overflow-hidden transition-all duration-350 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              showMobileFilter
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-12 sm:translate-y-4 sm:scale-95 opacity-0"
            }`}
            style={filterSwipe.sheetStyle}
          >
            <div
              {...filterSwipe.bind}
              className="px-5 pt-5 border-b border-slate-200/80 dark:border-white/10 cursor-grab shrink-0"
            >
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mb-3.5 sm:hidden" />
              <div className="flex items-center justify-between gap-4 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <SlidersHorizontal className="w-4 h-4 shrink-0 text-blue-600 dark:text-[#96CCDE]" />
                <h3 className="font-bold text-base leading-tight text-[#0B2545] dark:text-white font-editorial-en truncate">
                  Filter Tournaments
                </h3>
              </div>
              <button
                onClick={() => setShowMobileFilter(false)}
                className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar px-5 py-4 space-y-4">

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

            </div>

            {/* Action Buttons (Pinned Footer) */}
            <div className="px-5 pb-5 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0 bg-white/80 dark:bg-[#080E1E]/80 backdrop-blur-md">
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

      {/* Submission Modal with Liquid Glass & Smooth Hardware-Accelerated 144Hz Transitions */}
      {mounted && isSubmitModalRendered && createPortal(
        <div
          aria-hidden={!isSubmitModalOpen}
          className={`fixed inset-0 z-[9999] bg-black/60 dark:bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 transition-opacity duration-280 ease-out ${
            isSubmitModalOpen
              ? "opacity-100 backdrop-blur-sm sm:backdrop-blur-md pointer-events-auto visible"
              : "opacity-0 pointer-events-none invisible"
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSubmitModal();
          }}
        >
          <div
            className={`glass-surface-elevated bg-white dark:bg-[#080E1E] sm:backdrop-blur-2xl rounded-t-[28px] sm:rounded-3xl max-w-xl w-full shadow-2xl overflow-hidden max-h-[92vh] sm:max-h-[88vh] flex flex-col border-t sm:border border-white/60 dark:border-white/15 transition-transform duration-280 ease-[cubic-bezier(0.16,1,0.3,1)] transform ${
              isSubmitModalOpen
                ? "translate-y-0 opacity-100"
                : "translate-y-full sm:translate-y-6 opacity-0 sm:opacity-100"
            }`}
            style={{ willChange: "transform", ...submitSwipe.sheetStyle }}
          >
            {/* Tactile Mobile Grab / Pull Handle (swipe down to dismiss) */}
            <div
              {...submitSwipe.bind}
              className="w-full pt-2.5 pb-2 sm:hidden shrink-0 cursor-grab"
              style={submitSwipe.bind.style}
            >
              <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-white/20 mx-auto" />
            </div>

            {/* Liquid Glass Header */}
            <div
              {...submitSwipe.bind}
              className="px-5 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 sticky top-0 z-20 bg-white/80 dark:bg-[#080E1E]/80 backdrop-blur-xl shrink-0"
            >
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
                type="button"
                onClick={closeSubmitModal}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-200/60 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 border border-slate-300/40 dark:border-white/10 shadow-xs transition active:scale-95 cursor-pointer"
                aria-label="Close Modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submitted ? (
              <div className="p-6 sm:p-8 text-center space-y-4 my-auto">
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-lg text-[#0B2545] dark:text-white font-editorial-en">
                    {submitResult?.autoPublished
                      ? "AI Verified & Published Live!"
                      : "Submitted for Admin Review"}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
                    {submitResult?.reason ||
                      (submitResult?.autoPublished
                        ? "All details matched the official Facebook event and your tournament is now live on the calendar."
                        : "Your debate championship has been received and queued for review. It will be officially listed in the national calendar shortly.")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeSubmitModal}
                  className="mt-2 px-8 py-3 rounded-full btn-bds-primary text-xs sm:text-sm font-bold shadow-md active:scale-95 transition cursor-pointer"
                >
                  Done & Return to Calendar
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0 overflow-hidden text-xs">
                {/* Scrollable Form Body */}
                <div className="p-5 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto no-scrollbar flex-1 min-h-0">
                  {/* Validation warning banner */}
                  {Object.keys(validationErrors).length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-fade-in shadow-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      <span>
                        Please complete all required fields marked with <strong className="text-rose-600 dark:text-rose-400">*</strong> before submitting.
                      </span>
                    </div>
                  )}

                  {/* Facebook Event Link (Integrated Auto-Fill) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 text-xs sm:text-sm">
                        <span>Facebook Event Link</span>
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
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        disabled={isFacebookUrlTba}
                        value={modalFacebookEventUrl}
                        onChange={(e) => {
                          setModalFacebookEventUrl(e.target.value);
                          if (fbAutoFillError) setFbAutoFillError("");
                        }}
                        placeholder="https://www.facebook.com/events/..."
                        className={`glass-input flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white font-medium focus:outline-none transition ${
                          isFacebookUrlTba ? "opacity-60 cursor-not-allowed font-bold text-amber-500" : ""
                        }`}
                      />
                      {!isFacebookUrlTba && (
                        <button
                          type="button"
                          disabled={fbAutoFillStatus === "loading" || !modalFacebookEventUrl.trim()}
                          onClick={() => handleFbAutoFill(modalFacebookEventUrl)}
                          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-white/15 dark:hover:bg-white/25 disabled:opacity-50 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
                        >
                          {fbAutoFillStatus === "loading" ? (
                            <>
                              <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                              <span>Fetching...</span>
                            </>
                          ) : (
                            <span>Auto-Fill</span>
                          )}
                        </button>
                      )}
                    </div>
                    {fbAutoFillStatus === "error" && fbAutoFillError && (
                      <p className="mt-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        {fbAutoFillError}
                      </p>
                    )}
                  </div>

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
                      {/* NO ICONS for formats to save horizontal space */}
                      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl glass-surface-subtle bg-slate-100/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
                        {(["Offline", "Online", "Hybrid", "TBA"] as LocationType[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => {
                              setModalLocationType(mode);
                              if (mode === "TBA") setIsLocationTba(true);
                              else setIsLocationTba(false);
                            }}
                            className={`py-2 px-1 rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer ${
                              modalLocationType === mode
                                ? "btn-bds-primary text-white shadow-xs"
                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            <span>{mode}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Location Details (renamed from "In-Person Venue & City Details" to "Location") */}
                  {modalLocationType !== "Online" && modalLocationType !== "TBA" && (
                    <div className="p-3.5 rounded-2xl glass-surface-subtle bg-slate-500/5 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-2.5 animate-fade-in">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-blue-500" />
                          <span>Location</span>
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
                        /* 2-column grid: City + Campus/Venue (Google Maps Link removed) */
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                              className={`glass-input w-full px-3 py-2 rounded-xl border ${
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
                              className="glass-input w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white text-sm focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {modalLocationType === "Online" && (
                    <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 flex items-center gap-2.5 text-xs sm:text-sm text-blue-900 dark:text-blue-200 animate-fade-in">
                      <Globe className="w-4 h-4 text-blue-500 shrink-0" />
                      <span>Virtual tournament hosted online (no physical venue required).</span>
                    </div>
                  )}

                  {/* Circuit Category (No extra explanations, no right-side badge) */}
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
                    <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-2xl border ${
                      validationErrors.category ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                    } glass-surface-subtle bg-slate-500/5 dark:bg-white/[0.03]`}>
                      {TOURNAMENT_CATEGORIES.map((cat) => {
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
                            className={`p-2.5 rounded-xl text-left border transition flex items-center justify-between cursor-pointer ${
                              isSelected
                                ? "btn-bds-primary shadow-xs font-semibold text-white"
                                : "glass-surface-subtle bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-[#4374DA]/40"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <div
                                className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                  isSelected
                                    ? "bg-white text-[#293581] shadow-xs"
                                    : "border border-slate-400 dark:border-slate-500"
                                }`}
                              >
                                {isSelected && "✓"}
                              </div>
                              <span className="font-bold text-xs sm:text-[13px]">{cat}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {validationErrors.category && (
                      <p className="text-rose-500 text-xs font-semibold mt-1">⚠ {validationErrors.category}</p>
                    )}
                  </div>

                  {/* Debate Format (Clean full names, no acronym repetition) */}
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
                            className={`p-2.5 rounded-xl text-left border transition cursor-pointer flex items-center justify-between ${
                              isSelected
                                ? "btn-bds-primary shadow-xs font-bold text-white"
                                : "glass-surface-subtle bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-[#4374DA]/40"
                            }`}
                          >
                            <span className="font-bold text-xs sm:text-[13px]">{meta.full}</span>
                            {isSelected && <Check className="w-4 h-4 text-white shrink-0 ml-2" />}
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
                        className={`p-2.5 rounded-xl text-left border transition cursor-pointer flex items-center justify-between ${
                          modalFormat === "Custom"
                            ? "btn-bds-primary shadow-xs font-bold text-white"
                            : "glass-surface-subtle bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-[#4374DA]/40"
                        }`}
                      >
                        <span className="font-bold text-xs sm:text-[13px]">Custom Format</span>
                        {modalFormat === "Custom" && <Check className="w-4 h-4 text-white shrink-0 ml-2" />}
                      </button>
                    </div>

                    {modalFormat === "Custom" && (
                      <div className="mt-2 animate-fade-in">
                        <input
                          type="text"
                          required
                          placeholder="Specify custom debate rules (e.g. World Universities, Lincoln-Douglas)..."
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

                  {/* Tournament Schedule */}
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
                          } text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none`}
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
                          {/* Locked to BDT: Currency option removed */}
                          <div className="relative flex items-center">
                            <span className="absolute left-3.5 text-xs font-bold text-slate-500 dark:text-slate-400 select-none pointer-events-none">
                              ৳ BDT
                            </span>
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
                              className={`glass-input w-full pl-16 pr-3.5 py-2.5 rounded-xl border ${
                                validationErrors.fee ? "border-rose-500 ring-1 ring-rose-500" : "border-slate-200/80 dark:border-white/10"
                              } text-slate-900 dark:text-white text-sm font-semibold focus:outline-none`}
                            />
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

                  {/* Event Description (renamed from 'Tournament Brief & Guidelines') */}
                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Event Description <span className="text-slate-400 font-normal text-xs">(Optional)</span>
                    </label>
                    <textarea
                      rows={3}
                      value={modalDescription}
                      onChange={(e) => setModalDescription(e.target.value)}
                      placeholder="Tournament structure, motion details, adjudication core, or guidelines..."
                      className="glass-input w-full px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none"
                    />
                  </div>

                  {/* Event Banner (Optional noted in description) */}
                  <div className="p-4 rounded-2xl bg-slate-500/5 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                          Event Banner
                        </label>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Upload promotional poster or banner artwork (Optional — PNG, JPG, WebP)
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
                </div>

                {/* Anchored Bottom Submit Action Bar (Zero Gap, Flush with Modal Bottom) */}
                <div className="p-4 sm:p-5 bg-white/95 dark:bg-[#080E1E]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/10 flex items-center justify-end gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={closeSubmitModal}
                    className="min-h-[44px] px-5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-300 font-bold text-xs sm:text-sm active:scale-95 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 sm:flex-initial min-h-[44px] px-8 rounded-xl btn-bds-primary text-white font-bold text-xs sm:text-sm tracking-wide shadow-md active:scale-95 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Submit Tournament</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
