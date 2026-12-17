"use client";

import { getActiveEventForm, type CircuitTournamentItem } from "@/content/siteContent";

import React, { useMemo, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import HeroKineticHeadline from "@/components/HeroKineticHeadline";
import TournamentSwipeDeck from "@/components/TournamentSwipeDeck";
import NoticeNotificationStack from "@/components/NoticeNotificationStack";
import CorePillarsTree from "@/components/CorePillarsTree";
import SectionCurveyBridge from "@/components/SectionCurveyBridge";
import SectionSlideReveal from "@/components/SectionSlideReveal";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import HeroArchitecturalBackdrop from "@/components/HeroArchitecturalBackdrop";

const HeroCartographicMap = dynamic(() => import("@/components/HeroCartographicMap"), { ssr: false });
const HeroMemoriesDeck = dynamic(() => import("@/components/HeroMemoriesDeck"), {
  ssr: false,
  loading: () => (
    <div className="w-[clamp(220px,62vw,275px)] sm:w-[clamp(270px,38vw,320px)] lg:w-[clamp(295px,43vh,390px)] xl:w-[clamp(315px,46vh,420px)] aspect-[3/4] rounded-[28px] sm:rounded-[34px] lg:rounded-[38px]" />
  ),
});
const HeroMemoriesTapeSlide = dynamic(() => import("@/components/HeroMemoriesTapeSlide"), {
  ssr: false,
  loading: () => (
    <div className="w-full min-h-[calc(clamp(216px,66vw,272px)*1.315)] sm:min-h-[calc(clamp(276px,42vw,334px)*1.315)] mx-auto" />
  ),
});
const SutaMapBackdrop = dynamic(() => import("@/components/SutaMapBackdrop"), { ssr: false });
const BangladeshDivisionalMap = dynamic(() => import("@/components/BangladeshDivisionalMap"), { ssr: false });
const HeroOilyFluidCanvas = dynamic(() => import("@/components/HeroOilyFluidCanvas"), { ssr: false });
const TournamentCameraShowcase = dynamic(() => import("@/components/TournamentCameraShowcase"), { ssr: false });
import { useCMS } from "@/context/CMSContext";
import {
  getTournamentCategories,
  sanitizeFeeDisplay,
  formatDateRange,
  sortTenuresDescending,
  formatTenureShort,
  resolveLeadershipTenurePanel,
  hasTenurePanelContent,
} from "@/content/siteContent";
import ExecutivePanelShowcase from "@/components/ExecutivePanelShowcase";
import BlurUpImage from "@/components/BlurUpImage";
import { shouldSkipHeavyWebGL } from "@/lib/perfTier";
import {
  ArrowRight,
  Bell,
  Users,
  Calendar,
  MapPin,
  ExternalLink,
  CheckCircle,
  Clock,
  Tag,
  Globe,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export default function HomePage() {
  const {
    tournaments,
    notices,
    circuitTournaments,
    heroMemories,
    leadership,
    leadershipTenures,
    leadershipTenurePanels,
    openPreRegisterModal,
  } = useCMS();
  const heroSectionRef = useRef<HTMLElement | null>(null);

  const { homePanel, homeTenureShort } = useMemo(() => {
    const allTenures = sortTenuresDescending([
      ...leadership.map((l) => l.tenure),
      ...leadershipTenures,
      ...leadershipTenurePanels.map((p) => p.tenure),
    ]);
    let chosen = null;
    for (const ten of allTenures) {
      const candidate = resolveLeadershipTenurePanel(ten, leadershipTenurePanels);
      if (hasTenurePanelContent(candidate)) {
        chosen = candidate;
        break;
      }
    }
    if (!chosen) {
      chosen = resolveLeadershipTenurePanel("2026–2027", leadershipTenurePanels);
    }
    const shortLabel = formatTenureShort(chosen?.tenure || allTenures[0] || "2026–2027");
    return { homePanel: chosen, homeTenureShort: shortLabel };
  }, [leadership, leadershipTenures, leadershipTenurePanels]);

  // Live user local date in YYYY-MM-DD (never frozen at build time)
  const getLocalTodayIso = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  const [todayStr, setTodayStr] = useState<string>("");
  const [isDesktop, setIsDesktop] = useState<boolean>(false);
  const [viewportReady, setViewportReady] = useState<boolean>(false);
  const [canRunHeavyWebGL, setCanRunHeavyWebGL] = useState<boolean>(false);
  const [mobileSlideReady, setMobileSlideReady] = useState<boolean>(false);
  const [mobileCarouselActive, setMobileCarouselActive] = useState<boolean>(false);
  const [pendingCarouselStep, setPendingCarouselStep] = useState<number>(0);
  const [desktopDeckActive, setDesktopDeckActive] = useState<boolean>(false);
  const [desktopInitialIndex, setDesktopInitialIndex] = useState<number>(0);
  const [tournamentsVisible, setTournamentsVisible] = useState<boolean>(false);
  const [aboutMapVisible, setAboutMapVisible] = useState<boolean>(false);
  const tournamentsSectionRef = useRef<HTMLElement | null>(null);
  const aboutSectionRef = useRef<HTMLElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const firstHeroMemory = heroMemories[0];

  useEffect(() => {
    const syncDesktop = () => {
      setIsDesktop(window.innerWidth >= 1024);
      setCanRunHeavyWebGL(!shouldSkipHeavyWebGL());
      setViewportReady(true);
    };
    syncDesktop();
    window.addEventListener("resize", syncDesktop, { passive: true });
    return () => window.removeEventListener("resize", syncDesktop);
  }, []);

  useEffect(() => {
    const el = tournamentsSectionRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setTournamentsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setTournamentsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "250px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = aboutSectionRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setAboutMapVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setAboutMapVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const showAmbientMaps = viewportReady && isDesktop && canRunHeavyWebGL;

  useEffect(() => {
    const syncDate = () => setTodayStr(getLocalTodayIso());
    syncDate();
    const timer = setInterval(syncDate, 60_000);
    document.addEventListener("visibilitychange", syncDate);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", syncDate);
    };
  }, []);

  // Pause hero ambient animations cleanly when scrolled past the hero viewport
  useEffect(() => {
    const el = heroSectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        el.dataset.offscreen = entries[0]?.isIntersecting ? "false" : "true";
      },
      { rootMargin: "100px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Smooth Section Jump on Mount (e.g. Navigating to /#about from any page)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const scrollToAbout = () => {
      const el = document.getElementById("about");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    let pendingAbout = window.location.hash === "#about";
    if (!pendingAbout) {
      try {
        pendingAbout = sessionStorage.getItem("bds:scrollToHash") === "#about";
      } catch {}
    }
    if (pendingAbout) {
      try {
        sessionStorage.removeItem("bds:scrollToHash");
      } catch {}
      const t1 = setTimeout(scrollToAbout, 120);
      const t2 = setTimeout(scrollToAbout, 450);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
    const onHashChange = () => {
      if (window.location.hash === "#about") scrollToAbout();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // Unified Upcoming Tournaments (Strictly upcoming/ongoing by user's live local date)
  const { upcomingList: unifiedUpcomingTournaments, totalUpcomingCount: totalTournamentsCount } = useMemo(() => {
    const parseIso = (val?: string) => {
      const m = (val || "").trim().match(/^(\d{4}-\d{2}-\d{2})/);
      return m ? m[1] : "";
    };

    const getEndDateKey = (item: { startDate?: string; endDate?: string; dates?: string }) => {
      const startKey = parseIso(item.startDate);
      const endKey = parseIso(item.endDate);
      if (startKey && endKey) return endKey >= startKey ? endKey : startKey;
      if (endKey) return endKey;
      if (startKey) return startKey;
      const disp = (item.dates || "").trim();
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
    };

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
      dates: t.startDate ? formatDateRange(t.startDate, t.endDate) : t.dates,
      startDate: t.startDate,
      endDate: t.endDate,
      teamFee: t.teamFee || "TBA",
      isFeeTba: Boolean(t.isFeeTba),
      slotsFilled: t.slotsFilled,
      totalSlots: t.totalSlots,
      isSlotsTba: Boolean(t.isSlotsTba),
      imageUrl: t.imageUrl || "/images/bds-default-cover.jpg",
      status: t.status,
      description: t.description,
      facebookEventUrl: t.facebookEventUrl,
      isFacebookUrlTba: Boolean(t.isFacebookUrlTba),
      preRegUrl: t.preRegUrl,
      isPreRegTba: Boolean(t.isPreRegTba),
      activeFormId: t.activeFormId,
      attachedFormIds: t.attachedFormIds,
      activeFormType: t.activeFormType,
      preRegForm: t.preRegForm,
      slotConfirmationForm: t.slotConfirmationForm,
    }));

    const circuitItems = (circuitTournaments || [])
      .filter((c) => c.status !== "Pending Review")
      .map((c) => {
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
          dates: c.startDate ? formatDateRange(c.startDate, c.endDate) : c.dates,
          startDate: c.startDate,
          endDate: c.endDate,
          teamFee: c.teamFee || "TBA",
          isFeeTba: Boolean(c.isFeeTba),
          slotsFilled: undefined,
          totalSlots: c.totalSlots,
          isSlotsTba: Boolean(c.isSlotsTba),
          imageUrl: c.imageUrl || "/images/bds-default-cover.jpg",
          status: effectiveStatus,
          description: "",
          facebookEventUrl: c.facebookEventUrl,
          isFacebookUrlTba: Boolean(c.isFacebookUrlTba),
          preRegUrl: c.preRegUrl,
          isPreRegTba: Boolean(c.isPreRegTba),
        };
      });

    // Deduplicate by id and keep strictly upcoming/ongoing tournaments
    const seenIds = new Set<string>();
    const list = [...bdsItems, ...circuitItems].filter((item) => {
      if (!item.id || seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      if (todayStr) {
        const endKey = getEndDateKey(item);
        if (endKey && endKey < todayStr) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const aKey = parseIso(a.startDate) || getEndDateKey(a);
      const bKey = parseIso(b.startDate) || getEndDateKey(b);
      if (!aKey && !bKey) return 0;
      if (!aKey) return 1;
      if (!bKey) return -1;
      return aKey.localeCompare(bKey);
    });

    return {
      upcomingList: list.slice(0, 5),
      totalUpcomingCount: list.length,
    };
  }, [tournaments, circuitTournaments, todayStr]);

  const displayedNotices = useMemo(() => {
    const parseDateUtcMs = (raw?: string): number => {
      if (!raw) return 0;
      const trimmed = raw.trim();
      if (!trimmed) return 0;
      const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
      const ms = Date.parse(hasTz ? trimmed : `${trimmed} UTC`);
      if (Number.isFinite(ms)) return ms;
      const fallback = Date.parse(trimmed);
      return Number.isFinite(fallback) ? fallback : 0;
    };
    return [...(notices || [])]
      .sort((a, b) => parseDateUtcMs(b.date) - parseDateUtcMs(a.date))
      .slice(0, 5);
  }, [notices]);

  return (
    <div className="relative isolate">
      {/* Continuous National "সুতা" (Threads) & 8-Division Cartographic Map Artworks Backdrop */}
      {showAmbientMaps && <SutaMapBackdrop />}

      <div className="space-y-8 sm:space-y-12 lg:space-y-16">
      {/* HERO SECTION: 100% SEAMLESS FULL-VIEWPORT MERGED BANGLADESHI MAP, REGIONAL DIVISIONS & DEBATE CANVAS */}
      <section ref={heroSectionRef} className="relative isolate pt-0 sm:pt-1 pb-4 sm:pb-6 lg:pb-8 group/hero">
        {/* Full-Viewport 100vw Edge-to-Edge Architectural Atmosphere (Clean, Meaningful, Zero Clutter) */}
        <div
          className="absolute -top-32 -bottom-16 left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen pointer-events-none overflow-hidden z-0 [mask-image:linear-gradient(to_bottom,#000_0%,#000_80%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,#000_0%,#000_80%,transparent_100%)]"
          aria-hidden="true"
        >
          {/* 1. Seamless Full-Width Atmospheric Wash */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#EAF3FA]/60 via-[#F2F8FC]/35 to-transparent dark:from-[#071326]/65 dark:via-[#081529]/35 dark:to-transparent" />

          {/* 2. Subtle Full-Width Architectural Dot Matrix Grid */}
          <div className="absolute inset-0 opacity-[0.11] dark:opacity-[0.09] bg-[radial-gradient(#4374DA_1.1px,transparent_1.1px)] dark:bg-[radial-gradient(#96CCDE_1.1px,transparent_1.1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_95%_85%_at_50%_45%,#000_50%,transparent_100%)] [-webkit-mask-image:radial-gradient(ellipse_95%_85%_at_50%_45%,#000_50%,transparent_100%)]" />

          {/* 3. Subtle Geodetic Horizon Alignment Guides */}
          <div className="absolute inset-0 flex items-center justify-center opacity-20 dark:opacity-15 pointer-events-none">
            <div className="w-full max-w-7xl h-px border-b border-dashed border-[#4374DA]/25 dark:border-[#96CCDE]/25" />
          </div>

          {/* 4. Authentic Cartographic Bangladesh Map Backdrop (Optimized for Mobile, Tablet & PC with Living Animations) */}
          {showAmbientMaps && <HeroCartographicMap />}

          {/* 5. Subtle Vector Blueprint Shapes (Jatiya Sangsad, Shaheed Minar, Curzon Hall, Sriti Soudho & Motifs) */}
          <HeroArchitecturalBackdrop />

          {/* 6. Full-Width Floating, Scrolling & Vanishing Calligraphic Debate Tapestry */}
          {showAmbientMaps && (
          <div className="absolute top-0 bottom-0 left-0 w-full flex flex-col justify-start gap-1.5 sm:gap-2 pt-1 pb-4 pointer-events-none select-none opacity-[0.115] dark:opacity-[0.135] font-editorial-bn font-bold text-xs sm:text-[13px] md:text-sm text-[#0B2545] dark:text-[#96CCDE] tracking-widest overflow-hidden [mask-image:radial-gradient(ellipse_90%_82%_at_50%_42%,black_38%,transparent_100%)] [-webkit-mask-image:radial-gradient(ellipse_90%_82%_at_50%_42%,black_38%,transparent_100%)]">
            {/* Track 01: International Relations & Diplomacy */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-1">
              <div className="animate-hero-stream-left flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ উত্তর কোরিয়ার সাথে সম্পর্ক স্বাভাবিক করবে এবং নিষেধাজ্ঞা প্রত্যাহার করবে • চীন হিসেবে এই সংসদ সেনকাকু দ্বীপপুঞ্জের ওপর সব দাবি ত্যাগ করবে •</span>
                <span>এই সংসদ বিশ্বাস করে, বসতিতে অভিনয় করতে অস্বীকারকারী শিল্পীদের ইসরায়েলের জরিমানা করা উচিত • এই সংসদ পশ্চিম বলকান কাস্টমস ইউনিয়নকে সমর্থন করে •</span>
              </div>
            </div>

            {/* Track 02: Science, AI & Bioethics */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-2">
              <div className="animate-hero-stream-right-slow flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ ক্রিসপার-ক্যাস৯ প্রযুক্তির বাণিজ্যিক গবেষণা ও উন্নয়ন নিষিদ্ধ করবে • এই সংসদ সংবেদনশীল কৃত্রিম বুদ্ধিমত্তা তৈরির সব গবেষণা নিষিদ্ধ করবে •</span>
                <span>এই সংসদ বিশ্বাস করে বার্ধক্য থামানোর উপায় আবিষ্কার মানবজাতির জন্য অভিশাপ হবে • এই সংসদ ঘরোয়া ড্রোন ব্যবহার নিষিদ্ধ করবে •</span>
              </div>
            </div>

            {/* Track 03: Economics & Labor */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-3">
              <div className="animate-hero-stream-left-fast flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ ঐতিহাসিকভাবে পিছিয়ে পড়া জনগোষ্ঠীকে ঋণ দিতে ব্যাংকগুলোকে ভর্তুকি দেবে • এই সংসদ বিশ্বাস করে ব্রাজিলের উচিত পেট্রোব্রাসকে সম্পূর্ণ বেসরকারিকরণ করা •</span>
                <span>এই সংসদ উচ্চ বেকারত্বের সময়ে ন্যূনতম শ্রমমান সাময়িকভাবে শিথিল করবে • এই সংসদ গৃহক্রেতাদের জন্য সব সরকারি অনুদান ও কর ছাড় বাতিল করবে •</span>
              </div>
            </div>

            {/* Curving Line Art 1: Undulating Riverine Thread across Left Hero */}
            <div className="w-full h-2.5 overflow-hidden text-[#4374DA]/25 dark:text-[#96CCDE]/30">
              <svg className="w-full h-2.5" viewBox="0 0 800 10" fill="none" preserveAspectRatio="none">
                <path d="M0 5 C 100 10, 200 0, 300 5 C 400 10, 500 0, 600 5 C 700 10, 750 2, 800 5" stroke="currentColor" strokeWidth="0.8" />
                <path d="M0 5 C 150 0, 300 10, 450 5 C 600 0, 750 10, 800 5" stroke="currentColor" strokeWidth="0.5" strokeDasharray="5 7" opacity="0.6" />
              </svg>
            </div>

            {/* Track 04: Criminal Justice & Law */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-2">
              <div className="animate-hero-stream-right flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ চেষ্টাকৃত অপরাধ ও সংঘটিত অপরাধের সমান শাস্তি দেবে • এই সংসদ ফৌজদারি বিচার সরাসরি টেলিভিশনে সম্প্রচার করবে •</span>
                <span>এই সংসদ ভার্চুয়াল জগতে অবতারের মাধ্যমে সংঘটিত অপরাধে ফৌজদারি আইন প্রয়োগ করবে • এই সংসদ পরিবেশবিরোধী অপরাধে সর্বজনীন এখতিয়ার প্রয়োগ করবে •</span>
              </div>
            </div>

            {/* Track 05: Medical Ethics & Public Health */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-1">
              <div className="animate-hero-stream-left-steady flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ রাষ্ট্রীয় তত্ত্বাবধানে সাইকেডেলিক ওষুধ সেবনের কেন্দ্র তৈরি করবে • এই সংসদ বিশ্বাস করে চিকিৎসকরা ধর্মীয় বা নৈতিক কারণে চিকিৎসা দিতে অস্বীকৃতি জানাতে পারবেন •</span>
                <span>এই সংসদ নৈতিক উৎকর্ষের ওষুধের গবেষণা ও উৎপাদন নিষিদ্ধ করবে • এই সংসদ প্লাসেবোর চেয়ে কার্যকর প্রমাণিত না হওয়া পর্যন্ত কোনো চিকিৎসার দাবি নিষিদ্ধ করবে •</span>
              </div>
            </div>

            {/* Track 06: Art, Culture & Language */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-3">
              <div className="animate-hero-stream-left-fast flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ ইংরেজির মতো বৈশ্বিক ভাষার উত্থানে অনুশোচনা প্রকাশ করে • এই সংসদ সেকেলে কুসংস্কারাচ্ছন্ন পুরোনো উপন্যাস ও চলচ্চিত্রের ধারাবাহিক চর্চাকে সমর্থন করে •</span>
                <span>এই সংসদ জাতীয় সংগীত ও রাষ্ট্রীয় আচার-অনুষ্ঠানের মাধ্যমে জাতীয় পরিচয় গড়ে তোলার বিষয়ে অনুশোচনা করে •</span>
              </div>
            </div>

            {/* Curving Line Art 2: Reverse Wave Filigree */}
            <div className="w-full h-2.5 overflow-hidden text-[#006A4E]/25 dark:text-[#96CCDE]/30">
              <svg className="w-full h-2.5" viewBox="0 0 800 10" fill="none" preserveAspectRatio="none">
                <path d="M0 5 C 120 0, 240 10, 360 5 C 480 0, 600 10, 720 5 C 760 2, 780 8, 800 5" stroke="currentColor" strokeWidth="0.8" />
                <circle cx="240" cy="5" r="2" fill="currentColor" opacity="0.5" />
                <circle cx="480" cy="5" r="2" fill="currentColor" opacity="0.5" />
                <circle cx="720" cy="5" r="2" fill="currentColor" opacity="0.5" />
              </svg>
            </div>

            {/* Track 07: Politics & Democracy */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-1">
              <div className="animate-hero-stream-right-slow flex whitespace-nowrap gap-6 py-0.5">
                <span>চীনা কমিউনিস্ট পার্টি হিসেবে এই সংসদ স্থানীয় নির্বাচনে অবাধ ও প্রতিদ্বন্দ্বিতাপূর্ণ নির্বাচনের অনুমতি দেবে • এই সংসদ ইউরোপীয় বামপন্থীদের কল্যাণরাষ্ট্র সম্প্রসারণের আহ্বান জানায় •</span>
                <span>এই সংসদ বিশ্বাস করে সম্পদের অনুপাতে অতিরিক্ত ভোট কেনার সুযোগ থাকা উচিত • এই সংসদ অভিবাসীদের বৈধতার বিনিময়ে সীমান্ত প্রাচীর মেনে নেবে •</span>
              </div>
            </div>

            {/* Track 08: Education & Campus Speech */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-2">
              <div className="animate-hero-stream-left flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ কেবল আর্থিক প্রয়োজনের ভিত্তিতে বৃত্তি ও আর্থিক সহায়তা বরাদ্দ করবে • এই সংসদ বিশ্ববিদ্যালয় ক্যাম্পাসে সেফ-স্পেস আন্দোলনের বাকস্বাধীনতা সীমিত করায় অনুশোচনা করে •</span>
                <span>এই সংসদ বিশ্বাস করে স্কুলের পাঠ্যক্রমে জাতীয় গৌরবকে গুরুত্ব দেওয়া উচিত • এই সংসদ সাধারণ মানুষের ইতিহাস চর্চার পরিবর্তে মহান ব্যক্তিদের ইতিহাসকে প্রাধান্য দেয় •</span>
              </div>
            </div>

            {/* Track 09: Feminism & Social Equity */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-3">
              <div className="animate-hero-stream-right flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ বিশ্বাস করে সুবিধাপ্রাপ্ত নারীরা ইতিবাচক বৈষম্যমূলক কোটার সুবিধা ত্যাগ করলে বিশ্ব আরও সুন্দর হবে • এই সংসদ ‘লিন ইন’ আন্দোলনকে সমর্থন করে •</span>
                <span>এই সংসদ বিশ্বাস করে নারীদের উচিত প্রথাগত সৌজন্যমূলক আচরণ প্রত্যাখ্যান করা • এই সংসদ গণমাধ্যমে সমান উপস্থাপনার দাবি জানায় •</span>
              </div>
            </div>

            {/* Curving Line Art 3: Jamdani Harmonic Geodetic Ribbon */}
            <div className="w-full h-2.5 overflow-hidden text-[#4374DA]/25 dark:text-[#96CCDE]/30">
              <svg className="w-full h-2.5" viewBox="0 0 800 10" fill="none" preserveAspectRatio="none">
                <path d="M0 5 Q 200 0 400 5 T 800 5" stroke="currentColor" strokeWidth="0.8" />
                <path d="M0 5 Q 200 10 400 5 T 800 5" stroke="currentColor" strokeWidth="0.5" strokeDasharray="6 6" opacity="0.6" />
              </svg>
            </div>

            {/* Track 10: Sports & Public Policy */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-1">
              <div className="animate-hero-stream-left-steady flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ বিশ্বাস করে ক্রীড়া লিগগুলোর ধনী দলগুলোর ওপর কর বসিয়ে দরিদ্র দলগুলোর মধ্যে বণ্টন করা উচিত • এই সংসদ ফুটবলের অতি-বাণিজ্যিকীকরণে অনুশোচনা করে •</span>
                <span>এই সংসদ পেশাদার দলের স্টেডিয়াম নির্মাণে সরকারি তহবিল ব্যবহার নিষিদ্ধ করবে • এই সংসদ ক্রীড়াবিদদের লিঙ্গ পরীক্ষা নিষিদ্ধ করবে •</span>
              </div>
            </div>

            {/* Track 11: Urban Policing & Environment */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-2">
              <div className="animate-hero-stream-left-slow flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ উচ্চ অপরাধপ্রবণ শহরে ‘আই ইন দ্য স্কাই’ নজরদারি পুলিশিং সমর্থন করে • এই সংসদ জলবায়ু পরিবর্তনের নিশ্চয়তা বাড়িয়ে বলা বিজ্ঞানীদের সমর্থন করে •</span>
                <span>এই সংসদ সংঘাতপূর্ণ অঞ্চলের কাছাকাছি দেশগুলোর শরণার্থীদের সামরিক সেবার শর্তে আশ্রয় দেওয়ার প্রস্তাব করে •</span>
              </div>
            </div>

            {/* Track 12: Debate Circuit & BDS */}
            <div className="w-full overflow-hidden flex justify-start text-left hero-stream-row-3">
              <div className="animate-hero-stream-left flex whitespace-nowrap gap-6 py-0.5">
                <span>এই সংসদ বড় ক্রীড়া আসর আয়োজনের আগে স্থানীয় গণভোট বাধ্যতামূলক করবে • এই সংসদ শক্তিশালী কৃত্রিম বুদ্ধিমত্তা নিষিদ্ধে আচরণবিধি প্রণয়ন করবে •</span>
                <span>বিতর্ক হোক সবার জন্য উন্মুক্ত • বাংলাদেশ ডিবেটার্স সোসাইটি • যুক্তি, তথ্য ও নৈতিকতার মুক্তমঞ্চ •</span>
              </div>
            </div>
          </div>
          )}
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-10 items-center">
          {/* Mobile & Tablet Only: Full-Bleed 3D Curved Camera-Tape Memories Slide (Above Hero Text) */}
          <div
            className="relative flex items-center justify-center lg:hidden order-1 w-full overflow-visible h-[calc(clamp(216px,66vw,272px)*1.315)] sm:h-[calc(clamp(276px,42vw,334px)*1.315)]"
            onPointerDown={(e) => {
              if (e.pointerType !== "touch" && !mobileCarouselActive && !(e.target as HTMLElement)?.closest("button")) {
                setMobileCarouselActive(true);
              }
            }}
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchMove={(e) => {
              if (mobileCarouselActive || touchStartXRef.current === null) return;
              const currentX = e.touches[0]?.clientX;
              if (typeof currentX !== "number") return;
              const dx = currentX - touchStartXRef.current;
              if (Math.abs(dx) > 10) {
                setPendingCarouselStep(dx < 0 ? 1 : -1);
                setMobileCarouselActive(true);
              }
            }}
            onWheel={(e) => {
              if (!mobileCarouselActive && Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) {
                setPendingCarouselStep(e.deltaX > 0 ? 1 : -1);
                setMobileCarouselActive(true);
              }
            }}
          >
            {(!mobileCarouselActive || !mobileSlideReady) && firstHeroMemory && (
              <>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[clamp(248px,74vw,318px)] sm:w-[clamp(318px,48vw,386px)] aspect-[1/1.15] rounded-full blur-[34px] opacity-50 dark:opacity-65 -mt-3"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 48%, rgba(67, 116, 218, 0.36) 0%, rgba(67, 116, 218, 0.14) 55%, transparent 80%)",
                  }}
                />
                <div className="relative w-[clamp(216px,66vw,272px)] sm:w-[clamp(276px,42vw,334px)] aspect-[1/1.18] max-h-[318px] sm:max-h-[392px] rounded-[14px] overflow-hidden -mt-3 shadow-[0_18px_36px_-10px_rgba(67,116,218,0.28)]">
                  <Image
                    src={firstHeroMemory.src}
                    alt={firstHeroMemory.alt}
                    fill
                    preload
                    sizes="(max-width: 640px) 240px, (max-width: 1024px) 334px, 420px"
                    quality={75}
                    fetchPriority="high"
                    loading="eager"
                    className="object-contain rounded-[14px] select-none pointer-events-none"
                  />
                </div>
                {!mobileCarouselActive && heroMemories.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous memory"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingCarouselStep(-1);
                        setMobileCarouselActive(true);
                      }}
                      className="absolute left-0 inset-y-4 w-12 z-20 cursor-pointer bg-transparent"
                    />
                    <button
                      type="button"
                      aria-label="Next memory"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingCarouselStep(1);
                        setMobileCarouselActive(true);
                      }}
                      className="absolute right-0 inset-y-4 w-12 z-20 cursor-pointer bg-transparent"
                    />
                  </>
                )}
              </>
            )}
            {viewportReady && !isDesktop && mobileCarouselActive && (
              <div
                className={
                  mobileSlideReady
                    ? "absolute inset-0 flex items-center justify-center"
                    : "absolute inset-0 flex items-center justify-center opacity-0 pointer-events-none"
                }
              >
                <HeroMemoriesTapeSlide
                  memories={heroMemories}
                  initialStep={pendingCarouselStep}
                  onSlideReady={() => setMobileSlideReady(true)}
                />
              </div>
            )}
          </div>

          {/* Left Column (Centered on Mobile & Tablet below the slide, Left-Aligned Editorial Typography on Desktop) */}
          <div className="order-2 lg:order-1 lg:col-span-7 space-y-4 sm:space-y-6 text-center lg:text-left">
            <div className="space-y-1">
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.16] text-[#0B2545] dark:text-white font-editorial-en">
                Where ideas collide,
              </h1>
              <HeroKineticHeadline />
            </div>

            <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto lg:mx-0 font-sans">
              Since 2026, the Bangladesh Debaters Society (BDS) has been working to strengthen debating culture across Bangladesh. By connecting students from schools, colleges, and universities across the country, BDS aims to make debate more accessible and inclusive while encouraging critical thinking, confident expression, and the free exchange of ideas.
            </p>

            {/* Primary Action Button */}
            <div className="pt-1">
              <div className="flex items-center justify-center lg:justify-start w-full sm:w-auto">
                <Link
                  href="/#about"
                  className="w-full sm:w-auto min-h-[46px] sm:min-h-[46px] px-8 rounded-full btn-bds-shader text-sm font-bold flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all group"
                >
                  <span>Discover the Society</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: PC-Only Swipeable 3:4 Organizational Memories Card Stack */}
          <div className="hero-crest-container hidden lg:flex lg:order-2 lg:col-span-5 flex-col items-center justify-center text-center select-none relative lg:my-2 overflow-visible">
            {isDesktop && desktopDeckActive ? (
              <HeroMemoriesDeck memories={heroMemories} initialIndex={desktopInitialIndex} />
            ) : firstHeroMemory ? (
              <div
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest("button")) return;
                  setDesktopDeckActive(true);
                }}
                onWheel={() => setDesktopDeckActive(true)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    setDesktopInitialIndex(heroMemories.length > 1 ? heroMemories.length - 1 : 0);
                    setDesktopDeckActive(true);
                  } else if (e.key === "ArrowRight") {
                    e.preventDefault();
                    setDesktopInitialIndex(heroMemories.length > 1 ? 1 : 0);
                    setDesktopDeckActive(true);
                  }
                }}
                tabIndex={0}
                role="region"
                aria-roledescription="carousel"
                aria-label="BDS Organizational Memories Photo Stack"
                className="relative w-[clamp(295px,43vh,390px)] xl:w-[clamp(315px,46vh,420px)] mx-auto select-none flex flex-col items-center lg:gap-4 group/crest focus:outline-none"
              >
                <div
                  aria-hidden="true"
                  className="absolute -inset-10 sm:-inset-14 lg:-inset-16 rounded-full blur-[80px] saturate-[210%] opacity-55 dark:opacity-70 pointer-events-none -z-10"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 45%, rgba(67, 116, 218, 0.48) 0%, rgba(67, 116, 218, 0.16) 55%, transparent 78%)",
                  }}
                />
                <div className="relative w-full aspect-[3/4] z-10">
                  {heroMemories.length > 2 && (
                    <div
                      aria-hidden="true"
                      style={{
                        zIndex: 1,
                        transform: "translate3d(32px, -10px, 0) rotateZ(6deg) scale(0.89)",
                        opacity: 0.72,
                      }}
                      className="absolute inset-0 rounded-[28px] sm:rounded-[34px] lg:rounded-[38px] overflow-hidden border border-[#4374DA]/25 dark:border-[#96CCDE]/20 bg-slate-900/90 pointer-events-none shadow-[0_16px_34px_-12px_rgba(67,116,218,0.28)]"
                    />
                  )}
                  {heroMemories.length > 1 && (
                    <div
                      aria-hidden="true"
                      style={{
                        zIndex: 2,
                        transform: "translate3d(18px, -6px, 0) rotateZ(3.2deg) scale(0.945)",
                        opacity: 0.88,
                      }}
                      className="absolute inset-0 rounded-[28px] sm:rounded-[34px] lg:rounded-[38px] overflow-hidden border border-[#4374DA]/30 dark:border-[#96CCDE]/25 bg-slate-900/95 pointer-events-none shadow-[0_16px_34px_-12px_rgba(67,116,218,0.28)]"
                    />
                  )}
                  <div
                    style={{ zIndex: 4 }}
                    className="relative w-full h-full rounded-[28px] sm:rounded-[34px] lg:rounded-[38px] overflow-hidden border border-[#4374DA]/45 dark:border-[#96CCDE]/40 ring-1 ring-inset ring-white/40 dark:ring-white/20 bg-slate-900 shadow-[0_28px_60px_-12px_rgba(67,116,218,0.44),0_12px_26px_-8px_rgba(67,116,218,0.24)] cursor-grab"
                  >
                    <Image
                      src={firstHeroMemory.src}
                      alt={firstHeroMemory.alt}
                      fill
                      preload
                      sizes="(max-width: 640px) 240px, (max-width: 1024px) 334px, 420px"
                      quality={75}
                      fetchPriority="high"
                      loading="eager"
                      className="w-full h-full object-cover select-none pointer-events-none"
                    />
                  </div>
                </div>
                <div className="w-full hidden lg:flex items-center justify-center gap-4 z-20">
                  <button
                    type="button"
                    onClick={() => {
                      setDesktopInitialIndex(heroMemories.length > 1 ? heroMemories.length - 1 : 0);
                      setDesktopDeckActive(true);
                    }}
                    disabled={heroMemories.length <= 1}
                    aria-label="Previous memory"
                    className="w-10 h-10 shrink-0 rounded-full glass-surface-subtle bg-white/90 dark:bg-white/10 border border-slate-200/90 dark:border-white/15 flex items-center justify-center text-[#0B2545] dark:text-slate-100 hover:border-[#4374DA]/50 dark:hover:border-[#96CCDE]/50 active:scale-95 transition disabled:opacity-40 cursor-pointer shadow-xs"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDesktopInitialIndex(heroMemories.length > 1 ? 1 : 0);
                      setDesktopDeckActive(true);
                    }}
                    disabled={heroMemories.length <= 1}
                    aria-label="Next memory"
                    className="w-10 h-10 shrink-0 rounded-full glass-surface-subtle bg-white/90 dark:bg-white/10 border border-slate-200/90 dark:border-white/15 flex items-center justify-center text-[#0B2545] dark:text-slate-100 hover:border-[#4374DA]/50 dark:hover:border-[#96CCDE]/50 active:scale-95 transition disabled:opacity-40 cursor-pointer shadow-xs"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Foreground Blurry Oily Fluid Veil (Sponge .veil architecture: floats over hero content & mouse pointer without blocking interactions) */}
        <div
          className="absolute -top-32 -bottom-16 left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen pointer-events-none overflow-hidden z-20 [mask-image:linear-gradient(to_bottom,transparent_0%,#000_12%,#000_82%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,#000_12%,#000_82%,transparent_100%)]"
          aria-hidden="true"
        >
          {canRunHeavyWebGL && <HeroOilyFluidCanvas layer="veil" />}
        </div>
      </section>

      {/* SUTA (CONNECTING THREAD) CURVEY BRIDGE: HERO -> OFFICIAL BULLETINS */}
      <SectionCurveyBridge title="Official Bulletins" theme="blue" />

      {/* OFFICIAL NOTICES & CIRCULARS (Editorial-INSPIRED ARCHITECTURAL SURFACE & SMOOTH ANIMATIONS) */}
      {displayedNotices.length > 0 && (
        <SectionSlideReveal>
          <section className="relative rounded-[32px] p-5 sm:p-8 lg:p-10 overflow-hidden border border-[#96CCDE]/50 dark:border-white/10 bg-gradient-to-br from-[#F0F6FC]/95 via-white/95 to-[#E6F0FA]/90 dark:from-[#0B162C]/95 dark:via-[#080E1E]/95 dark:to-[#0D1F3D]/90 shadow-[0_16px_45px_-12px_rgba(11,37,69,0.14)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)] transition-all duration-300">
          {/* Architectural Dot-Matrix Grid Pattern (Editorial-Inspired) */}
          <div
            className="absolute inset-0 opacity-[0.14] dark:opacity-[0.12] pointer-events-none bg-[radial-gradient(#4374DA_1px,transparent_1px)] dark:bg-[radial-gradient(#96CCDE_1px,transparent_1px)] [background-size:24px_24px]"
            aria-hidden="true"
          />
          {/* Ambient Top-Right & Bottom-Left Glow Accents */}
          <div
            className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#4374DA]/15 dark:bg-[#4374DA]/20 blur-3xl pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#96CCDE]/20 dark:bg-[#293581]/25 blur-3xl pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 space-y-4 sm:space-y-5">
            {/* Section Header (Unified Row on Mobile, Tablet & Desktop) */}
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 pb-3 sm:pb-4 gap-2 sm:gap-4">
              <div className="space-y-0.5 sm:space-y-1">
                <LiquidInkHeading
                  as="h2"
                  text="Notices"
                  segments={["Notices"]}
                  delayMs={85}
                  className="text-xl sm:text-2xl md:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug"
                />
              </div>
              <Link
                href="/notices"
                aria-label="View all notices"
                className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-full btn-bds-secondary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 shadow-xs transition-all group"
              >
                <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4374DA] dark:text-[#96CCDE]" />
                <span className="px-2 py-0.5 rounded-full bg-[#4374DA]/15 dark:bg-white/10 text-[#293581] dark:text-[#96CCDE] text-xs font-extrabold tabular-nums">
                  {notices.length}
                </span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>

            {/* 5-Notice Editorial Feed / Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
              {/* Featured Notice (Notice #1) */}
              {displayedNotices[0] && (
                <div className="lg:col-span-5 editorial-card rounded-3xl p-4 sm:p-6 flex flex-col justify-between space-y-4 border-l-4 border-l-[#4374DA] dark:border-l-[#96CCDE] group transition-all duration-300 hover:-translate-y-1 shadow-[0_10px_28px_-6px_rgba(11,37,69,0.12)] dark:shadow-[0_14px_32px_-6px_rgba(0,0,0,0.6)]">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                        <span>{displayedNotices[0].date}</span>
                      </span>
                    </div>

                    <Link
                      href="/notices"
                      className="block group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors"
                    >
                      <h3 className="font-bold text-lg sm:text-xl text-[#0B2545] dark:text-white font-editorial-en leading-snug">
                        {displayedNotices[0].title}
                      </h3>
                    </Link>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {displayedNotices[0].summary}
                    </p>
                  </div>

                  <div className="pt-3.5 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-end gap-3">
                    <Link
                      href="/notices"
                      className="min-h-[38px] px-4 rounded-xl btn-bds-primary text-xs font-bold flex items-center gap-1.5 active:scale-95 transition shadow-xs whitespace-nowrap"
                    >
                      <span>Read Notice</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </div>
              )}

              {/* Remaining 4 Notices: Lock-Screen Stack on Mobile/Tab, 4-Row List on PC */}
              {(!viewportReady || !isDesktop) && (
                <div className="lg:hidden">
                  <NoticeNotificationStack notices={displayedNotices.slice(1, 5)} showControls={false} fullContent={true} showViewLink={true} />
                </div>
              )}

              {isDesktop && (
                <div className="hidden lg:flex lg:col-span-7 flex-col justify-between gap-2.5 sm:gap-3">
                {displayedNotices.slice(1, 5).map((notice) => (
                  <Link
                    key={notice.id}
                    href="/notices"
                    className="editorial-card rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-all duration-300 hover:translate-x-1 group cursor-pointer shadow-[0_4px_16px_-2px_rgba(11,37,69,0.08)] dark:shadow-[0_6px_20px_-4px_rgba(0,0,0,0.5)]"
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

                    <div className="shrink-0">
                      <span className="inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[36px] px-3 sm:px-3.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-700 dark:text-slate-200 group-hover:bg-[#4374DA] group-hover:text-white group-hover:border-[#4374DA] transition-all duration-200 shadow-xs whitespace-nowrap">
                        <span className="hidden xs:inline">View Notice</span>
                        <span className="xs:hidden">View</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                ))}
                </div>
              )}
            </div>
          </div>
          </section>
        </SectionSlideReveal>
      )}

      {/* SUTA (CONNECTING THREAD) CURVEY BRIDGE: NOTICES -> TOURNAMENTS */}
      <SectionCurveyBridge title="Debate Calendar" theme="green" />

      {/* UPCOMING DEBATE TOURNAMENTS: BALANCED EDITORIAL GRID */}
      <SectionSlideReveal>
        <section ref={tournamentsSectionRef} className="space-y-4 sm:space-y-5">
        <div className="border-b border-slate-200/80 dark:border-white/10 pb-3 sm:pb-4 space-y-1 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="space-y-0.5 sm:space-y-1">
              <LiquidInkHeading
                as="h2"
                text="Upcoming Debate Tournaments"
                segments={["Upcoming", "Debate", "Tournaments"]}
                delayMs={85}
                className="text-xl sm:text-2xl md:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug"
              />
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-sans mt-0.5 sm:mt-1 hidden sm:block">
                Unified schedule of debating tournaments, invitationals, and nationals across Bangladesh.
              </p>
            </div>
            <Link
              href="/tournaments"
              aria-label="View full debate calendar"
              className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-full btn-bds-secondary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 shadow-xs transition-all group"
            >
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4374DA] dark:text-[#96CCDE]" />
              <span className="px-2 py-0.5 rounded-full bg-[#4374DA]/15 dark:bg-white/10 text-[#293581] dark:text-[#96CCDE] text-xs font-extrabold tabular-nums">
                {totalTournamentsCount}
              </span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-sans sm:hidden pt-1">
            Unified schedule of debating tournaments, invitationals, and nationals across Bangladesh.
          </p>
        </div>

        {/* Mobile & Tablet: Cards Mode Only */}
        {(!viewportReady || !isDesktop) && (
          <div className="lg:hidden">
            <TournamentSwipeDeck
              tournaments={unifiedUpcomingTournaments as never}
              todayStr={todayStr}
              getTournamentEndDateKey={(t) => t.endDate || t.startDate || ""}
              onOpenPreRegister={openPreRegisterModal}
            />
          </div>
        )}

        {/* Desktop (PC): Curved 3D Camera Slide Mode Only */}
        <div className="hidden lg:block pt-6 pb-2 min-h-[600px]">
          {isDesktop && tournamentsVisible && (
            <TournamentCameraShowcase
              tournaments={unifiedUpcomingTournaments}
              todayStr={todayStr}
              getTournamentEndDateKey={(t) => t.endDate || t.startDate || ""}
              onOpenPreRegister={openPreRegisterModal}
              mode="slide"
            />
          )}
        </div>
      </section>
      </SectionSlideReveal>

      {/* SUTA (CONNECTING THREAD) CURVEY BRIDGE: TOURNAMENTS -> ABOUT */}
      <SectionCurveyBridge title="About the Society" theme="blue" />

      {/* ABOUT THE SOCIETY: MAKING DEBATE ACCESSIBLE TO ALL */}
      <SectionSlideReveal>
      <section ref={aboutSectionRef} id="about" className="space-y-4 sm:space-y-6 pt-1 sm:pt-2 scroll-mt-24 relative">
        {/* Meaningful Bangladeshi Topography & Jamdani Handloom Weave Backdrop */}
        <div
          className="absolute -top-12 -bottom-12 left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen pointer-events-none overflow-hidden -z-10 [mask-image:linear-gradient(to_bottom,transparent_0%,#000_15%,#000_85%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,#000_15%,#000_85%,transparent_100%)]"
          aria-hidden="true"
        >
          {/* 1. Authentic Bangladeshi Topographic Elevation Contours */}
          <svg
            className="block absolute top-4 sm:top-8 -left-6 sm:left-[2%] w-[320px] sm:w-[460px] h-48 sm:h-64 text-[#293581]/[0.024] dark:text-[#96CCDE]/[0.032] select-none pointer-events-none"
            viewBox="0 0 460 220"
            fill="none"
          >
            {/* Elevation Contour 1: Alluvial Floodplain & Coastal Delta (0-10m) */}
            <path d="M0 60 C 110 35, 220 95, 330 50 C 385 30, 425 55, 460 45" stroke="currentColor" strokeWidth="0.8" />
            <text x="15" y="52" fill="currentColor" fontSize="7.5" fontWeight="700" opacity="0.4" className="font-editorial-bn">
              ০ - ১০ মি. উপকূলীয় বদ্বীপ ও প্লাবনভূমি • ALLUVIAL DELTA PLAINS
            </text>

            {/* Elevation Contour 2: Barind & Madhupur Elevated Terraces (15-30m) */}
            <path d="M0 110 C 120 75, 230 145, 340 100 C 390 80, 430 105, 460 95" stroke="currentColor" strokeWidth="0.65" strokeDasharray="5 5" />
            <text x="15" y="102" fill="currentColor" fontSize="7.5" fontWeight="700" opacity="0.4" className="font-editorial-bn">
              ১৫ - ৩০ মি. বরেন্দ্র ও মধুপুর গড় • BARIND & MADHUPUR TRACTS
            </text>

            {/* Elevation Contour 3: Sylhet & Chittagong Hill Ranges (300-1000m) */}
            <path d="M0 160 C 130 115, 240 195, 350 150 C 400 130, 435 155, 460 145" stroke="currentColor" strokeWidth="0.8" />
            <text x="15" y="152" fill="currentColor" fontSize="7.5" fontWeight="700" opacity="0.4" className="font-editorial-bn">
              ৩০০ - ১০০০ মি. পার্বত্য চট্টগ্রাম ও সিলেট শৈলশিরা • HILL TRACTS
            </text>
          </svg>

          {/* 2. Authentic Jamdani Geometric Warp-and-Weft Filigree (ঐতিহ্যবাহী জামদানি জ্যামিতিক নকশা) */}
          <svg
            className="block absolute top-8 -right-8 sm:right-[3%] w-[260px] sm:w-[380px] h-[240px] sm:h-[320px] text-[#006A4E]/[0.022] dark:text-[#96CCDE]/[0.028] select-none pointer-events-none"
            viewBox="0 0 380 320"
            fill="none"
          >
            {/* Jamdani Diamond Weave Warp & Weft Grid */}
            <g stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 6" opacity="0.35">
              <line x1="190" y1="20" x2="60" y2="150" />
              <line x1="190" y1="20" x2="320" y2="150" />
              <line x1="60" y1="150" x2="190" y2="280" />
              <line x1="320" y1="150" x2="190" y2="280" />

              <line x1="190" y1="60" x2="100" y2="150" />
              <line x1="190" y1="60" x2="280" y2="150" />
              <line x1="100" y1="150" x2="190" y2="240" />
              <line x1="280" y1="150" x2="190" y2="240" />

              <circle cx="190" cy="150" r="3" fill="currentColor" opacity="0.4" />
              <circle cx="190" cy="150" r="14" stroke="currentColor" strokeWidth="0.5" fill="none" opacity="0.25" />
            </g>
            <text x="190" y="304" textAnchor="middle" fill="currentColor" fontSize="8" fontWeight="700" opacity="0.4" className="font-editorial-bn">
              ঐতিহ্যবাহী জামদানি বুনন • JAMDANI WEAVE LATTICE
            </text>
          </svg>
        </div>

        <div className="border-b border-slate-200/80 dark:border-white/10 pb-3 sm:pb-4 space-y-1 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="space-y-0.5 sm:space-y-1 max-w-3xl">
              <LiquidInkHeading
                as="h2"
                text="Making Debate Accessible to All"
                segments={["Making Debate", "Accessible", "to All"]}
                delayMs={85}
                className="text-xl sm:text-2xl md:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug"
              />
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-sans leading-relaxed mt-1">
                BDS believes every voice deserves a platform. We work to make debating accessible to all, bringing together students from schools, colleges, and universities to share ideas, challenge perspectives, and grow through meaningful discourse—regardless of institution or experience.
              </p>
            </div>
            <Link
              href="/resources"
              className="hidden lg:inline-flex min-h-[40px] px-4 py-1.5 rounded-full btn-bds-secondary text-sm font-bold items-center justify-center gap-2 shrink-0 shadow-xs active:scale-95 transition-all group"
            >
              <span>Debate Resources</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* Slogan Manifesto Box + Landscape Left-to-Right Core Pillars Tree */}
        <div className="space-y-5 lg:space-y-0">
          {/* Slogan & Identity Box */}
          <div className="rounded-3xl p-5 sm:p-7 lg:p-8 bg-gradient-to-br from-[#0B2545] via-[#152950] to-[#293581] text-white shadow-[0_18px_45px_-10px_rgba(11,37,69,0.38)] dark:shadow-[0_24px_55px_-10px_rgba(0,0,0,0.85)] flex flex-col justify-center space-y-5 relative overflow-hidden border border-white/15">
            {/* Subtle Dot Matrix & Ambient Glow */}
            <div
              className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#96CCDE_1px,transparent_1px)] [background-size:20px_20px]"
              aria-hidden="true"
            />
            <div
              className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-[#4374DA]/30 blur-3xl pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -bottom-20 -left-20 w-64 h-64 rounded-full bg-[#96CCDE]/20 blur-3xl pointer-events-none"
              aria-hidden="true"
            />

            {/* Authentic Cartographic 8-Division Map of Bangladesh in Background */}
            <div className="absolute -bottom-6 -right-6 w-52 h-auto text-[#96CCDE]/[0.09] pointer-events-none select-none">
              {aboutMapVisible && <BangladeshDivisionalMap />}
            </div>

            {/* Subtle Bengali Riverine Wave Watermark at Bottom */}
            <svg
              className="absolute bottom-0 left-0 right-0 w-full h-24 text-[#96CCDE]/10 pointer-events-none animate-bengal-wave"
              viewBox="0 0 600 100"
              fill="none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 65 C 150 35, 300 90, 450 55 C 525 38, 570 65, 600 50" stroke="currentColor" strokeWidth="2" />
              <path d="M0 82 C 180 55, 360 95, 540 70 C 570 65, 590 75, 600 72" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 5" />
            </svg>

            <div className="space-y-4 relative z-10">
              {/* Expressive Bangla Slogan */}
              <div className="flex flex-col items-center text-center">
                <h3 className="text-2xl sm:text-3xl md:text-[34px] font-bold font-editorial-bn text-white leading-tight tracking-normal text-center">
                  “বিতর্ক হোক সবার জন্য{" "}
                  <span className="text-[#96CCDE]">উন্মুক্ত</span>”
                </h3>
              </div>

              {/* Glass Callout Box for English Slogan & Identity */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.08] backdrop-blur-md border border-white/15 space-y-2 shadow-[0_4px_16px_-4px_rgba(0,0,0,0.25)]">
                <h4 className="text-base sm:text-lg lg:text-xl font-bold text-[#D1E8E7] font-editorial-en leading-snug">
                  Debate Is for Everyone. Opportunity Should Be, Too.
                </h4>
                <p className="text-xs sm:text-sm text-slate-200/95 font-sans leading-relaxed">
                  This gives BDS a clear identity built around breaking institutional, geographical, and social barriers to debating.
                </p>
              </div>
            </div>
          </div>

          {/* 4 Core Pillars Landscape Tree */}
          <CorePillarsTree />
        </div>
      </section>
      </SectionSlideReveal>

      {/* SUTA (CONNECTING THREAD) CURVEY BRIDGE: ABOUT -> LEADERSHIP */}
      <SectionCurveyBridge title="Leadership" theme="green" />

      {/* EXECUTIVE COMMITTEE 2026–27: REFINED MOBILE, TAB & PC EDITORIAL SHOWCASE */}
      <SectionSlideReveal>
      <section className="space-y-4 sm:space-y-5">
        <div className="border-b border-slate-200/80 dark:border-white/10 pb-3 sm:pb-4 space-y-1 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="space-y-0.5 sm:space-y-1">
              <LiquidInkHeading
                as="h2"
                text={`Executive Committee ${homeTenureShort}`}
                segments={["Executive", "Committee", homeTenureShort]}
                delayMs={85}
                className="text-xl sm:text-2xl md:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug"
              />
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-sans mt-0.5 sm:mt-1">
                Stewarding the national debating movement with integrity, equity, and organizational excellence.
              </p>
            </div>
            <Link
              href="/leadership"
              className="hidden lg:inline-flex min-h-[40px] px-4 py-1.5 rounded-full btn-bds-secondary text-sm font-bold items-center justify-center gap-2 shrink-0 shadow-xs active:scale-95 transition-all group"
            >
              <span>Full Directory</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* Flush Top Showcase on Mobile/Tab & Side-by-Side Split on Desktop */}
        {homePanel && hasTenurePanelContent(homePanel) && (
          <ExecutivePanelShowcase
            variant="home"
            panel={homePanel}
            tenure={homePanel.tenure}
          />
        )}
        </section>
      </SectionSlideReveal>
      </div>
    </div>
  );
}
