"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import BDSBrandLogo from "@/components/BDSBrandLogo";
import { useCMS } from "@/context/CMSContext";
import { getTournamentCategories, sanitizeFeeDisplay } from "@/content/siteContent";
import BlurUpImage from "@/components/BlurUpImage";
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
  Tag,
  Globe,
} from "lucide-react";

export default function HomePage() {
  const { brand, tournaments, notices, circuitTournaments, openPreRegisterModal } = useCMS();
  const totalTournamentsCount = (tournaments?.length || 0) + (circuitTournaments?.length || 0);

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
    }));

    const circuitItems = (circuitTournaments || []).map((c) => {
      const hasEventLink = Boolean(
        c.facebookEventUrl &&
        !c.isFacebookUrlTba &&
        c.facebookEventUrl.trim() !== "" &&
        c.facebookEventUrl.trim().toUpperCase() !== "TBA"
      );
      const effectiveStatus: "Verified" | "Event Not Launched" = hasEventLink ? "Verified" : "Event Not Launched";
      return {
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
        status: effectiveStatus,
        description: "",
        facebookEventUrl: c.facebookEventUrl,
        isFacebookUrlTba: Boolean(c.isFacebookUrlTba),
        preRegUrl: c.preRegUrl,
        isPreRegTba: Boolean(c.isPreRegTba),
      };
    });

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

  const displayedNotices = notices.slice(0, 5);

  return (
    <div className="space-y-14 sm:space-y-20 lg:space-y-24">
      {/* HERO SECTION: DUDS SIDE-BY-SIDE ON PC, CLEAN ON MOBILE */}
      <section className="pt-2 sm:pt-4 pb-2 sm:pb-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-5 text-left">
          <div className="space-y-1.5">
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-tight text-[#0B2545] dark:text-white font-editorial-en">
              Find your voice.
            </h1>
            <h2 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-tight text-[#4374DA] dark:text-[#96CCDE] font-editorial-en">
              Then use it well.
            </h2>
          </div>

          <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl font-sans">
            {brand.overview}
          </p>

          {/* Slogan Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D1E8E7]/45 dark:bg-[#4374DA]/20 border border-[#96CCDE]/60 dark:border-[#4374DA]/40 text-[#293581] dark:text-[#96CCDE]">
            <span className="w-2 h-2 rounded-full bg-[#4374DA] dark:bg-[#96CCDE] animate-pulse" />
            <span className="text-xs sm:text-sm font-bold font-editorial-bn">{brand.sloganBn}</span>
          </div>

          {/* Primary Actions */}
          <div className="pt-2 flex flex-wrap items-center gap-3 sm:gap-4">
            <Link
              href="/#about"
              className="min-h-[44px] px-7 rounded-full btn-bds-primary text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
            >
              <span>Discover the Society</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/tournaments"
              className="min-h-[44px] px-6 rounded-full btn-bds-secondary text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
            >
              <Calendar className="w-4 h-4" />
              <span>Debate Calendar</span>
            </Link>
          </div>
        </div>

        {/* Right Column: Living Official BDS Emblem (DUDS-Inspired Floating Crest) - PC Only */}
        <div className="hero-crest-container lg:col-span-5 hidden lg:flex flex-col items-center justify-center text-center select-none relative my-4 lg:my-0">
          {/* Subtle Ambient Radial Glow behind the floating crest */}
          <div
            className="absolute w-72 h-72 sm:w-80 sm:h-80 rounded-full bg-gradient-to-tr from-[#293581]/25 via-[#4374DA]/20 to-[#96CCDE]/20 blur-3xl pointer-events-none -z-10"
            aria-hidden="true"
          />
          <div className="animate-hero-logo-float transition-transform duration-700 hover:scale-105 flex flex-col items-center">
            <BDSBrandLogo
              className="w-64 h-64 sm:w-72 sm:h-72 lg:w-80 lg:h-80 xl:w-96 xl:h-96"
              size={384}
              variant="trimmed"
              priority
            />
          </div>
        </div>
      </section>

      {/* OFFICIAL NOTICES & CIRCULARS (AT LEAST 5 NOTICES) */}
      {displayedNotices.length > 0 && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-200/80 dark:border-white/10 pb-4 gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
                Official Notices & Circulars
              </h2>
            </div>
            <Link
              href="/notices"
              className="text-xs sm:text-sm font-bold text-[#4374DA] dark:text-[#96CCDE] hover:underline shrink-0 flex items-center gap-1.5"
            >
              <span>View All Notices ({notices.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* 5-Notice Editorial Feed / Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Featured Notice (Notice #1) */}
            {displayedNotices[0] && (
              <div className="lg:col-span-5 editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-5 border-l-4 border-l-[#4374DA] dark:border-l-[#96CCDE] group transition">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                      <span>{displayedNotices[0].date}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Latest Circular</span>
                    </span>
                  </div>

                  <Link href="/notices" className="block group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors">
                    <h3 className="font-bold text-lg sm:text-xl text-[#0B2545] dark:text-white font-editorial-en leading-snug">
                      {displayedNotices[0].title}
                    </h3>
                  </Link>

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {displayedNotices[0].summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Official Executive Directive
                  </span>
                  <Link
                    href="/notices"
                    className="min-h-[40px] px-4 rounded-xl btn-bds-primary text-xs font-bold flex items-center gap-1.5 active:scale-95 transition shadow-xs whitespace-nowrap"
                  >
                    <span>Read Notice</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            )}

            {/* Remaining 4 Notices (Notice #2 to #5) */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-3">
              {displayedNotices.slice(1, 5).map((notice) => (
                <Link
                  key={notice.id}
                  href="/notices"
                  className="editorial-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition group cursor-pointer block"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium shrink-0 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                        <span>{notice.date}</span>
                      </span>
                    </div>
                    <h4 className="font-bold text-sm sm:text-base text-[#0B2545] dark:text-white font-editorial-en truncate group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors">
                      {notice.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-1">
                      {notice.summary}
                    </p>
                  </div>

                  <div className="shrink-0 self-end sm:self-center">
                    <span className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-700 dark:text-slate-200 group-hover:bg-[#4374DA] group-hover:text-white group-hover:border-[#4374DA] transition-all duration-200 shadow-xs whitespace-nowrap">
                      <span>View Notice</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* UPCOMING DEBATE CHAMPIONSHIPS: BALANCED EDITORIAL GRID */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-200/80 dark:border-white/10 pb-4 gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
              Upcoming Debate Championships
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Unified schedule of BDS tournaments and national circuit invitationals
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs sm:text-sm font-bold shrink-0">
            <Link
              href="/tournaments"
              className="text-[#4374DA] dark:text-[#96CCDE] hover:underline flex items-center gap-1.5 font-bold"
            >
              <span>View Full Calendar ({totalTournamentsCount})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 3-Column Balanced Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {unifiedUpcomingTournaments.slice(0, 3).map((tournament) => (
            <div
              key={tournament.id}
              className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4 transition-all duration-300 group"
            >
              <div className="space-y-4">
                {/* Visual Banner / Poster */}
                {tournament.imageUrl ? (
                  <div className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-900 shadow-sm">
                    <BlurUpImage
                      src={tournament.imageUrl}
                      alt={tournament.title}
                      fallbackText={tournament.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      containerClassName="w-full h-full"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-1.5 pointer-events-none">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {tournament.categories.slice(0, 2).map((cat) => (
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

                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold backdrop-blur-md bg-black/65 text-emerald-300 border border-emerald-400/30 flex items-center gap-1 shrink-0">
                        <CheckCircle className="w-3 h-3 text-emerald-400" />
                        <span>Verified</span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {tournament.categories.slice(0, 2).map((cat) => (
                        <span
                          key={cat}
                          className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/20"
                        >
                          {cat}
                        </span>
                      ))}
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10">
                        {tournament.format}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Verified</span>
                    </span>
                  </div>
                )}

                {/* Title & Host */}
                <div>
                  <h3 className="font-bold text-lg sm:text-xl text-[#0B2545] dark:text-white font-editorial-en group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors line-clamp-2">
                    {tournament.title}
                  </h3>
                  <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
                    Organized by: <strong className="text-slate-700 dark:text-slate-200 font-semibold">{tournament.organizer}</strong>
                  </div>
                </div>

                {/* Metadata Box */}
                <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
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
                        <span className="truncate">{[tournament.venue, tournament.city].filter(Boolean).join(", ") || "Bangladesh"}</span>
                      )}
                    </span>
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
                      <Tag className="w-3.5 h-3.5 text-slate-400" />
                      <span>Registration Fee:</span>
                    </span>
                    <strong className={`font-bold text-right ${
                      tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA"
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-slate-800 dark:text-slate-200"
                    }`}>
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

              {/* Direct Action Links */}
              <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center gap-2.5 w-full">
                {(() => {
                  const isBds = tournament.source === "bds";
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

                      {/* 2. Circuit External Registration Link */}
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

        {/* Bottom Gateway to Full Calendar */}
        <div className="text-center pt-2">
          <Link
            href="/tournaments"
            className="inline-flex items-center gap-2 min-h-[44px] px-7 py-2.5 rounded-full btn-bds-secondary text-xs sm:text-sm font-bold transition shadow-xs active:scale-95"
          >
            <span>Explore All Debating Tournaments ({totalTournamentsCount})</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* ABOUT BDS & VISION */}
      <section id="about" className="space-y-6 pt-4 scroll-mt-24">
        <div className="text-left space-y-1.5 border-b border-slate-200/80 dark:border-white/10 pb-4">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
            Founding Charter & Constitutional Vision
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            Uniting over 15,000 debaters across 120+ affiliated institutional clubs and 64 districts nationwide since {brand.foundingYear}.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="editorial-card rounded-3xl p-6 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] flex items-center justify-center border border-[#4374DA]/20">
              <Shield className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base sm:text-lg font-editorial-en text-[#0B2545] dark:text-white">Vision & Slogan</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              &ldquo;{brand.sloganBn}&rdquo; — dedicated to making parliamentary debate open, accessible, and inclusive to every student regardless of background.
            </p>
          </div>

          <div className="editorial-card rounded-3xl p-6 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 flex items-center justify-center border border-indigo-500/20">
              <Trophy className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base sm:text-lg font-editorial-en text-[#0B2545] dark:text-white">National Circuit</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Standardized divisions across Open, IC (Inter Club), IS (Inter School), ISC, and ISC Open with certified adjudication rubrics.
            </p>
          </div>

          <div className="editorial-card rounded-3xl p-6 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 flex items-center justify-center border border-emerald-500/20">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base sm:text-lg font-editorial-en text-[#0B2545] dark:text-white">Executive Council</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Led by Chairman Zaman Apple and Deputy Chairman Soumitra Rakshit, stewarding national invitations and youth parliamentary training.
            </p>
          </div>
        </div>

        {/* Milestone Stats */}
        <div className="p-6 sm:p-8 rounded-3xl editorial-card grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <div className="text-3xl sm:text-4xl font-black text-[#293581] dark:text-[#96CCDE] font-editorial-en">64</div>
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider mt-1">Districts Connected</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-black text-[#4374DA] dark:text-[#D1E8E7] font-editorial-en">120+</div>
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider mt-1">Affiliated Clubs</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-black text-emerald-700 dark:text-emerald-300 font-editorial-en">14</div>
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider mt-1">Championship Editions</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-black text-indigo-700 dark:text-indigo-300 font-editorial-en">15K+</div>
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider mt-1">Debaters Nationwide</div>
          </div>
        </div>
      </section>

      {/* GATEWAY HUBS */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link
          href="/tournaments"
          className="editorial-card rounded-2xl p-5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] flex items-center justify-center border border-[#4374DA]/20 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm sm:text-base text-[#0B2545] dark:text-white font-editorial-en group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors">Debate Calendar</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">National Circuit Schedules & Pre-Reg</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] group-hover:translate-x-1 transition shrink-0" />
        </Link>

        <Link
          href="/notices"
          className="editorial-card rounded-2xl p-5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 flex items-center justify-center border border-emerald-500/20 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm sm:text-base text-[#0B2545] dark:text-white font-editorial-en group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors">Notices & Circulars</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Official Executive Council Orders</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] group-hover:translate-x-1 transition shrink-0" />
        </Link>

        <Link
          href="/resources"
          className="editorial-card rounded-2xl p-5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 flex items-center justify-center border border-indigo-500/20 shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm sm:text-base text-[#0B2545] dark:text-white font-editorial-en group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors">Resources & Motions</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Rulebooks, Motions Archive & Guides</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] group-hover:translate-x-1 transition shrink-0" />
        </Link>
      </section>
    </div>
  );
}
