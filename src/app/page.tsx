"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import { getTournamentCategories } from "@/content/siteContent";
import {
  ArrowRight,
  Trophy,
  Users,
  FileText,
  Shield,
  Sparkles,
  Calendar,
  BookOpen,
  MapPin,
  ExternalLink,
  CheckCircle,
  Clock,
} from "lucide-react";

export default function HomePage() {
  const { brand, tournaments, notices, circuitTournaments } = useCMS();
  const [activeSpotlightIndex, setActiveSpotlightIndex] = useState(0);

  // Unified Upcoming Tournaments (Equal representation across all organizing bodies)
  const unifiedUpcomingTournaments = useMemo(() => {
    const bdsItems = (tournaments || []).map((t) => ({
      source: "bds" as const,
      id: t.id,
      title: t.title,
      organizer: t.organizer || "Bangladesh Debaters Society",
      city: t.city || "Dhaka",
      locationType: t.locationType || "Offline",
      venue: t.venue || "",
      venueMapUrl: t.venueMapUrl || "",
      isLocationTba: Boolean(t.isLocationTba),
      categories: getTournamentCategories(t),
      format: t.format,
      dates: t.dates,
      startDate: t.startDate,
      teamFee: t.teamFee || "TBA",
      isFeeTba: Boolean(t.isFeeTba),
      slotsFilled: t.slotsFilled,
      totalSlots: t.totalSlots,
      isSlotsTba: Boolean(t.isSlotsTba),
      imageUrl: t.imageUrl,
      status: t.status,
      description: t.description,
      facebookEventUrl: t.facebookEventUrl,
      isFacebookUrlTba: Boolean(t.isFacebookUrlTba),
      preRegUrl: t.preRegUrl,
      isPreRegTba: Boolean(t.isPreRegTba),
      actionHref: t.preRegUrl && !t.isPreRegTba ? t.preRegUrl : (t.facebookEventUrl || "/tournaments"),
      actionLabel: t.preRegUrl && !t.isPreRegTba ? "Pre-Register Team" : (t.facebookEventUrl ? "See the Event" : "View Details"),
    }));

    const circuitItems = (circuitTournaments || [])
      .filter((c) => c.status !== "Pending Review")
      .map((c) => ({
        source: "circuit" as const,
        id: c.id,
        title: c.title,
        organizer: c.organizer || "National Debate Forum",
        city: c.city || "Dhaka",
        locationType: c.locationType || "Offline",
        venue: c.venue || "",
        venueMapUrl: c.venueMapUrl || "",
        isLocationTba: Boolean(c.isLocationTba),
        categories: getTournamentCategories(c),
        format: c.format,
        dates: c.dates,
        startDate: c.startDate,
        teamFee: c.teamFee || "TBA",
        isFeeTba: Boolean(c.isFeeTba),
        slotsFilled: undefined,
        totalSlots: c.totalSlots,
        isSlotsTba: Boolean(c.isSlotsTba),
        imageUrl: c.imageUrl,
        status: c.status,
        description: c.description || "Official debating championship on the Bangladesh national debating circuit.",
        facebookEventUrl: c.facebookEventUrl,
        isFacebookUrlTba: Boolean(c.isFacebookUrlTba),
        preRegUrl: c.preRegUrl,
        isPreRegTba: Boolean(c.isPreRegTba),
        actionHref: c.preRegUrl && !c.isPreRegTba ? c.preRegUrl : (c.facebookEventUrl || "/tournaments"),
        actionLabel: c.preRegUrl && !c.isPreRegTba ? "Pre-Register Team" : (c.facebookEventUrl ? "See the Event" : "View Details"),
      }));

    // Equal chronological sorting by start date across all tournaments
    const list = [...bdsItems, ...circuitItems];
    list.sort((a, b) => {
      if (a.startDate && b.startDate) {
        return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
      }
      return 0;
    });

    return list.slice(0, 5);
  }, [tournaments, circuitTournaments]);

  const currentSpotlight =
    unifiedUpcomingTournaments[activeSpotlightIndex] ||
    unifiedUpcomingTournaments[0];

  const displayedNotices = notices.slice(0, 5);

  return (
    <div className="space-y-16 sm:space-y-24 lg:space-y-28">
      {/* HERO SECTION: DUDS SIDE-BY-SIDE ON PC, CLEAN ON MOBILE */}
      <section className="pt-2 sm:pt-4 pb-4 sm:pb-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-5 text-left">
          <div className="space-y-1.5">
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-tight text-[#0B2545] dark:text-white font-editorial-en">
              Find your voice.
            </h1>
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-tight text-[#B45309] dark:text-[#E8B84B] font-editorial-en">
              Then use it well.
            </h1>
          </div>

          <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl font-sans">
            {brand.overview}
          </p>

          {/* Slogan Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-[#B45309] dark:text-[#E8B84B]">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span className="text-xs sm:text-sm font-bold font-editorial-bn">{brand.sloganBn}</span>
          </div>

          {/* Single Primary Action: Discover the Society */}
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <Link
              href="/#about"
              className="h-11 px-7 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all duration-200 flex items-center gap-2 active:scale-95"
            >
              <span>Discover the Society</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/events"
              className="h-11 px-6 rounded-full border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 text-xs sm:text-sm font-semibold transition active:scale-95 flex items-center gap-1.5"
            >
              <span>BDS Tournaments</span>
            </Link>
          </div>
        </div>

        {/* Right Column: Dignified Static BDS Crest */}
        <div className="hero-crest-container lg:col-span-5 hidden lg:flex flex-col items-center justify-center text-center select-none">
          <div className="text-2xl font-black text-[#0B2545] dark:text-amber-300 font-editorial-bn tracking-wider mb-3">
            {brand.sloganBn}
          </div>

          <div className="relative w-64 h-76 rounded-2xl bg-gradient-to-b from-[#0F284E] via-[#0B2142] to-[#07162C] p-3 border-4 border-[#C59B27] shadow-2xl flex flex-col items-center justify-between">
            <div className="w-full text-center pt-2">
              <div className="text-[12px] font-bold tracking-widest uppercase text-amber-300 font-editorial-bn">
                জ্ঞানই আলো • যুক্তিই শক্তি
              </div>
              <div className="w-20 h-0.5 bg-[#C59B27]/60 mx-auto mt-1" />
            </div>

            <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-[#134074] to-[#0B2545] flex items-center justify-center border-2 border-[#C59B27] text-white shadow-inner my-2">
              <svg className="w-12 h-12 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>

            <div className="w-full text-center pb-2">
              <div className="text-[11px] font-bold text-amber-200 font-editorial-en tracking-wider">
                {brand.name.toUpperCase()}
              </div>
              <div className="text-[9px] text-slate-300 font-sans tracking-widest mt-0.5 uppercase">
                Est. {brand.foundingYear}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* OFFICIAL NOTICES & CIRCULARS (AT LEAST 5 NOTICES) */}
      {displayedNotices.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-200 dark:border-white/10 pb-3 gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Executive Gazettes & Dispatches</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
                Official Notices & Circulars
              </h2>
            </div>
            <Link
              href="/notices"
              className="text-xs font-bold text-[#0B2545] dark:text-amber-400 hover:underline shrink-0 flex items-center gap-1"
            >
              <span>View All Notices ({notices.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* 5-Notice Editorial Feed / Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Featured Notice (Notice #1) */}
            {displayedNotices[0] && (
              <div className="md:col-span-5 editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4 border-l-4 border-l-amber-500">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/50 dark:text-amber-300 uppercase">
                      {displayedNotices[0].category}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      <span>{displayedNotices[0].date}</span>
                    </span>
                  </div>

                  <h3 className="font-bold text-base sm:text-lg text-[#0B2545] dark:text-white font-editorial-en leading-snug">
                    {displayedNotices[0].title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {displayedNotices[0].summary}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                    ● Latest Circular
                  </span>
                  <Link
                    href="/notices"
                    className="text-xs font-bold text-[#0B2545] dark:text-amber-400 hover:underline flex items-center gap-1"
                  >
                    <span>Read Notice</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            )}

            {/* Remaining 4 Notices (Notice #2 to #5) */}
            <div className="md:col-span-7 space-y-2.5">
              {displayedNotices.slice(1, 5).map((notice) => (
                <div
                  key={notice.id}
                  className="editorial-card rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:-translate-y-0.5 transition"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase border border-slate-200 dark:border-white/10 shrink-0">
                        {notice.category}
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium shrink-0 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        <span>{notice.date}</span>
                      </span>
                    </div>
                    <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white font-editorial-en truncate">
                      {notice.title}
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1">
                      {notice.summary}
                    </p>
                  </div>

                  <Link
                    href="/notices"
                    className="shrink-0 text-[11px] font-bold text-[#0B2545] dark:text-amber-400 hover:underline flex items-center gap-1 self-end sm:self-center"
                  >
                    <span>View</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* UPCOMING 5 TOURNAMENTS SPOTLIGHT: BDS & NATIONAL CIRCUIT */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-200 dark:border-white/10 pb-4 gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-300 text-[10px] font-bold uppercase tracking-wider mb-1.5">
              <Sparkles className="w-3 h-3 text-blue-500" />
              <span>National Debate Calendar</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
              Debate Calander Spotlight
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Upcoming championships and invitationals across Bangladesh
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold shrink-0">
            <Link
              href="/tournaments"
              className="text-[#0B2545] dark:text-amber-400 hover:underline flex items-center gap-1.5 font-bold"
            >
              <span>View Debate Calander</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 5-Tournament Quick Switcher Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {unifiedUpcomingTournaments.map((t, idx) => {
            const isActive = idx === activeSpotlightIndex;
            return (
              <button
                key={t.id}
                onClick={() => setActiveSpotlightIndex(idx)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all duration-300 ease-out flex items-center gap-2 shrink-0 ${
                  isActive
                    ? "bg-[#0B2545] dark:bg-amber-400 text-white dark:text-slate-950 shadow-md ring-2 ring-amber-400/50"
                    : "bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                }`}
              >
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full transition-colors duration-200 ${
                    isActive
                      ? "bg-white/20 dark:bg-slate-900/20 text-white dark:text-slate-950 font-bold"
                      : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  0{idx + 1}
                </span>
                <span className="truncate max-w-[140px] sm:max-w-[200px]">{t.title}</span>
                <span
                  className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                    isActive
                      ? "bg-white/20 dark:bg-black/20 text-white dark:text-slate-950"
                      : "bg-blue-500/10 text-blue-700 dark:text-blue-300"
                  }`}
                >
                  {t.format}
                </span>
              </button>
            );
          })}
        </div>

        {/* Featured Hero Card for Current Spotlight */}
        {currentSpotlight && (
          <div
            key={currentSpotlight.id}
            className="editorial-card rounded-3xl p-6 md:p-8 space-y-6 overflow-hidden smooth-content-shift min-h-[440px]"
          >
            {/* Visual Banner Poster */}
            {currentSpotlight.imageUrl && (
              <div className="relative w-full h-52 sm:h-80 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-900 group">
                <img
                  src={currentSpotlight.imageUrl}
                  alt={currentSpotlight.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />

                {/* Overlaid Badges */}
                <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md shadow-sm border bg-[#0B2545]/90 text-white border-white/20">
                      {currentSpotlight.format}
                    </span>
                  </div>

                  <span className="px-3 py-1 rounded-full text-[10px] font-bold backdrop-blur-md bg-black/60 text-white border border-white/20 flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        currentSpotlight.status === "Pre-Registration Open" || currentSpotlight.status === "Verified"
                          ? "bg-emerald-400 animate-pulse"
                          : "bg-amber-400"
                      }`}
                    />
                    <span>{currentSpotlight.status}</span>
                  </span>
                </div>

                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <div className="text-[11px] font-medium text-amber-300 drop-shadow">
                    {currentSpotlight.organizer} • {currentSpotlight.isLocationTba || currentSpotlight.locationType === "TBA" ? "Location: TBA" : currentSpotlight.locationType === "Online" ? "🌐 Online (Discord)" : [currentSpotlight.venue, currentSpotlight.city].filter(Boolean).join(" • ") || "Bangladesh"}
                  </div>
                  <h3 className="text-xl sm:text-2xl md:text-3xl font-bold font-editorial-en drop-shadow-md">
                    {currentSpotlight.title}
                  </h3>
                </div>
              </div>
            )}

            {/* Badges and Quota Line */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {currentSpotlight.categories.map((cat) => (
                  <span
                    key={cat}
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 uppercase"
                  >
                    {cat}
                  </span>
                ))}

                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 uppercase">
                  {currentSpotlight.format}
                </span>
              </div>

              <div>
                {(currentSpotlight.isSlotsTba || String(currentSpotlight.totalSlots).toUpperCase() === "TBA") ? (
                  <span className="text-xs font-bold text-amber-500 dark:text-amber-400">
                    Team Slots: TBA
                  </span>
                ) : currentSpotlight.totalSlots ? (
                  <div className="text-xs text-slate-500 font-medium">
                    {currentSpotlight.slotsFilled !== undefined
                      ? `Slots: ${currentSpotlight.slotsFilled}/${currentSpotlight.totalSlots} reserved`
                      : `Team Slot Cap: ${currentSpotlight.totalSlots} teams`}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Title & Host (if no image, fallback headline) */}
            {!currentSpotlight.imageUrl && (
              <div>
                <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  {currentSpotlight.organizer} • {currentSpotlight.isLocationTba || currentSpotlight.locationType === "TBA" ? "Location: TBA" : currentSpotlight.locationType === "Online" ? "🌐 Online (Discord)" : [currentSpotlight.venue, currentSpotlight.city].filter(Boolean).join(" • ") || "Bangladesh"}
                </div>
                <h3 className="text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
                  {currentSpotlight.title}
                </h3>
              </div>
            )}

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
              {currentSpotlight.description}
            </p>

            {/* 3-Column Info Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-1">
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">
                  Debate Format
                </span>
                <strong className="text-slate-900 dark:text-white text-sm font-editorial-en">
                  {currentSpotlight.format}
                </strong>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-1">
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">
                  Scheduled Dates
                </span>
                <strong className="text-slate-900 dark:text-white text-sm font-editorial-en">
                  {currentSpotlight.dates}
                </strong>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-1">
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">
                  Registration Fee
                </span>
                <strong className={`font-editorial-bn text-sm font-bold ${
                  currentSpotlight.teamFee?.trim().toUpperCase() === "TBA"
                    ? "text-amber-500 dark:text-amber-400"
                    : "text-emerald-700 dark:text-emerald-400"
                }`}>
                  {currentSpotlight.teamFee?.trim().toUpperCase() === "TBA" ? "TBA" : (currentSpotlight.teamFee || "TBA")}
                </strong>
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              {currentSpotlight.preRegUrl && !currentSpotlight.isPreRegTba && currentSpotlight.preRegUrl.trim() !== "TBA" ? (
                <a
                  href={currentSpotlight.preRegUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-6 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center gap-2 active:scale-95 transition shadow-sm"
                >
                  <span>Pre-Register Team</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              ) : currentSpotlight.facebookEventUrl && !currentSpotlight.isFacebookUrlTba && currentSpotlight.facebookEventUrl.trim() !== "TBA" ? (
                <a
                  href={currentSpotlight.facebookEventUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-6 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-2 active:scale-95 transition shadow-sm"
                >
                  <span>See the Event</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <Link
                  href="/tournaments"
                  className="h-10 px-6 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] font-bold text-xs flex items-center gap-2 active:scale-95 transition shadow-sm"
                >
                  <span>View in Debate Calander</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}

              <Link
                href="/tournaments"
                className="h-10 px-5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition border border-slate-200 dark:border-white/10"
              >
                <span>Browse All Tournaments</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* 4 Additional Upcoming Tournaments Preview Grid */}
        <div className="pt-2 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
              Upcoming Spotlight Roster (5 Tournaments)
            </span>
            <span className="text-slate-500 text-[11px]">
              Click any tournament to switch spotlight view
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {unifiedUpcomingTournaments.map((t, idx) => {
              const isSelected = idx === activeSpotlightIndex;
              return (
                <div
                  key={t.id}
                  onClick={() => setActiveSpotlightIndex(idx)}
                  className={`editorial-card rounded-2xl p-3.5 cursor-pointer transition-all duration-300 ease-out flex flex-col justify-between space-y-3 text-left ${
                    isSelected
                      ? "ring-2 ring-amber-400 dark:ring-amber-400 shadow-lg bg-amber-50/50 dark:bg-amber-950/25"
                      : "hover:shadow-md"
                  }`}
                >
                  <div className="space-y-2">
                    {/* Thumbnail picture */}
                    {t.imageUrl && (
                      <div className="relative w-full h-24 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-900">
                        <img
                          src={t.imageUrl}
                          alt={t.title}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-black/60 backdrop-blur-md text-white border border-white/20">
                          {t.format}
                        </span>
                      </div>
                    )}

                    {!t.imageUrl && (
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10">
                          {t.format}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">0{idx + 1}</span>
                      </div>
                    )}

                    <div className="font-bold text-xs text-slate-900 dark:text-white line-clamp-2 font-editorial-en">
                      {t.title}
                    </div>

                    <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                      {t.organizer}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-white/5 space-y-1 text-[10px]">
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span>{t.dates}</span>
                      <strong className="text-slate-900 dark:text-slate-200 font-semibold">{t.format}</strong>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className={`font-semibold truncate max-w-[95px] ${
                        t.teamFee?.trim().toUpperCase() === "TBA"
                          ? "text-amber-500 dark:text-amber-400 font-bold"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}>
                        {t.teamFee?.trim().toUpperCase() === "TBA" ? "TBA" : (t.teamFee || "TBA")}
                      </span>
                      <span
                        className={`text-[9px] font-bold ${
                          isSelected
                            ? "text-amber-600 dark:text-amber-400 underline"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {isSelected ? "Active View" : "Spotlight →"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ABOUT BDS & VISION */}
      <section id="about" className="space-y-6 pt-6 scroll-mt-24">
        <div className="text-left space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            About The Society
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
            Founding Charter & Constitutional Vision
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            Uniting over 15,000 debaters across 120+ affiliated institutional clubs and 64 districts nationwide since {brand.foundingYear}.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="editorial-card rounded-3xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base font-editorial-en text-[#0B2545] dark:text-white">Vision & Slogan</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              &quot;{brand.sloganBn}&quot; — dedicated to making parliamentary debate open, accessible, and inclusive to every student regardless of background.
            </p>
          </div>

          <div className="editorial-card rounded-3xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-900 dark:bg-blue-500/20 dark:text-blue-300 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base font-editorial-en text-[#0B2545] dark:text-white">National Circuit</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Standardized divisions across Open, IC (Inter Club), IS (Inter School), ISC, and ISC Open with certified adjudication rubrics.
            </p>
          </div>

          <div className="editorial-card rounded-3xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base font-editorial-en text-[#0B2545] dark:text-white">Executive Council</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Led by Chairman Zaman Apple and Deputy Chairman Soumitra Rakshit, stewarding national invitations and youth parliamentary training.
            </p>
          </div>
        </div>

        {/* Milestone Stats */}
        <div className="p-6 rounded-3xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center shadow-sm">
          <div>
            <div className="text-3xl font-black text-[#0B2545] dark:text-amber-300 font-editorial-en">64</div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase mt-1">Districts Connected</div>
          </div>
          <div>
            <div className="text-3xl font-black text-[#134074] dark:text-cyan-300 font-editorial-en">120+</div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase mt-1">Affiliated Clubs</div>
          </div>
          <div>
            <div className="text-3xl font-black text-emerald-700 dark:text-emerald-300 font-editorial-en">14</div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase mt-1">Championship Editions</div>
          </div>
          <div>
            <div className="text-3xl font-black text-purple-700 dark:text-purple-300 font-editorial-en">15K+</div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase mt-1">Debaters Nationwide</div>
          </div>
        </div>
      </section>

      {/* GATEWAY HUBS */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          href="/tournaments"
          className="editorial-card rounded-2xl p-5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-900 dark:bg-blue-500/20 dark:text-blue-300 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">Debate Calander</div>
              <div className="text-[11px] text-slate-500">National Circuit Schedules & Pre-Reg</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B2545] dark:group-hover:text-amber-400 group-hover:translate-x-1 transition" />
        </Link>

        <Link
          href="/notices"
          className="editorial-card rounded-2xl p-5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">Notices & Circulars</div>
              <div className="text-[11px] text-slate-500">Official Executive Council Orders</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B2545] dark:group-hover:text-amber-400 group-hover:translate-x-1 transition" />
        </Link>

        <Link
          href="/resources"
          className="editorial-card rounded-2xl p-5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">Resources & Motions</div>
              <div className="text-[11px] text-slate-500">Motions Bank, Handbooks & Rules</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B2545] dark:group-hover:text-amber-400 group-hover:translate-x-1 transition" />
        </Link>
      </section>
    </div>
  );
}
