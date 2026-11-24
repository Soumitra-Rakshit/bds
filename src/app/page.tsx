"use client";

import React, { useMemo, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import HeroCartographicMap from "@/components/HeroCartographicMap";
import HeroKineticHeadline from "@/components/HeroKineticHeadline";
import SectionCurveyBridge from "@/components/SectionCurveyBridge";
import HeroArchitecturalBackdrop from "@/components/HeroArchitecturalBackdrop";

const BangladeshWaterPortrait = dynamic(() => import("@/components/BangladeshWaterPortrait"), {
  ssr: false,
  loading: () => <div className="w-full h-80 rounded-3xl" />,
});
const SutaMapBackdrop = dynamic(() => import("@/components/SutaMapBackdrop"), { ssr: false });
const BangladeshDivisionalMap = dynamic(() => import("@/components/BangladeshDivisionalMap"), { ssr: false });
import { useCMS } from "@/context/CMSContext";
import { getTournamentCategories, sanitizeFeeDisplay, formatDateRange } from "@/content/siteContent";
import BlurUpImage from "@/components/BlurUpImage";
import {
  ArrowRight,
  ArrowDown,
  Users,
  Calendar,
  MapPin,
  ExternalLink,
  CheckCircle,
  Clock,
  Tag,
  Globe,
} from "lucide-react";

export default function HomePage() {
  const { tournaments, notices, circuitTournaments, openPreRegisterModal } = useCMS();
  const heroSectionRef = useRef<HTMLElement | null>(null);

  // Live user local date in YYYY-MM-DD (never frozen at build time)
  const getLocalTodayIso = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  const [todayStr, setTodayStr] = useState<string>("");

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
    const hash = window.location.hash;
    if (hash === "#about") {
      const timer = setTimeout(() => {
        const el = document.getElementById("about");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 120);
      return () => clearTimeout(timer);
    }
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

  const displayedNotices = notices.slice(0, 5);

  return (
    <div className="relative space-y-8 sm:space-y-12 lg:space-y-16">
      {/* 🧵 Continuous National "সুতা" (Threads) & 8-Division Cartographic Map Artworks Backdrop */}
      <SutaMapBackdrop />

      {/* HERO SECTION: 100% SEAMLESS FULL-VIEWPORT MERGED BANGLADESHI MAP, REGIONAL DIVISIONS & DEBATE CANVAS */}
      <section ref={heroSectionRef} className="relative pt-1 sm:pt-2 pb-6 sm:pb-10 group/hero">
        {/* Full-Viewport 100vw Edge-to-Edge Architectural Atmosphere (Clean, Meaningful, Zero Clutter) */}
        <div
          className="absolute -top-32 -bottom-16 left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen pointer-events-none overflow-hidden -z-10 [mask-image:linear-gradient(to_bottom,#000_0%,#000_80%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,#000_0%,#000_80%,transparent_100%)]"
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
          <HeroCartographicMap />

          {/* 5. Subtle Vector Blueprint Shapes (Jatiya Sangsad, Shaheed Minar, Curzon Hall, Sriti Soudho & Motifs) */}
          <HeroArchitecturalBackdrop />

          {/* 6. Full-Width Floating, Scrolling & Vanishing Calligraphic Debate Tapestry */}
          <div className="absolute top-0 bottom-0 left-0 w-full flex flex-col justify-start gap-1.5 sm:gap-2 pt-1 pb-4 pointer-events-none select-none opacity-[0.072] dark:opacity-[0.095] font-editorial-bn font-medium text-xs sm:text-[13px] md:text-sm text-[#0B2545] dark:text-[#96CCDE] tracking-widest overflow-hidden [mask-image:radial-gradient(ellipse_90%_82%_at_50%_42%,black_38%,transparent_100%)] [-webkit-mask-image:radial-gradient(ellipse_90%_82%_at_50%_42%,black_38%,transparent_100%)]">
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
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column (Clean Editorial Typography on Mobile, Tablet & Desktop) */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-6 text-left">
            <div className="space-y-1">
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.16] text-[#0B2545] dark:text-white font-editorial-en">
                Where ideas collide,
              </h1>
              <HeroKineticHeadline />
            </div>

            <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl font-sans">
              Since 2026, the Bangladesh Debaters Society (BDS) has been working to strengthen debating culture across Bangladesh. By connecting students from schools, colleges, and universities across the country, BDS aims to make debate more accessible and inclusive while encouraging critical thinking, confident expression, and the free exchange of ideas.
            </p>

            {/* Primary Action Button */}
            <div className="pt-1">
              <div className="flex items-center w-full sm:w-auto">
                <Link
                  href="/#about"
                  className="w-full sm:w-auto min-h-[46px] sm:min-h-[46px] px-8 rounded-full btn-bds-primary text-sm font-bold flex items-center justify-center gap-2.5 shadow-md active:scale-[0.98] transition-all group"
                >
                  <span>Discover the Society</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Bangladesh Cartographic Water Portrait with Living BDS Emblem & Animated Words (Desktop Only; Hidden on Mobile & Tab) */}
          <div className="hero-crest-container lg:col-span-5 hidden lg:flex flex-col items-center justify-center text-center select-none relative lg:my-2 overflow-visible">
            <BangladeshWaterPortrait />
          </div>
        </div>
      </section>

      {/* 🧵 SUTA (CONNECTING THREAD) CURVEY BRIDGE: HERO -> OFFICIAL BULLETINS */}
      <SectionCurveyBridge title="Official Bulletins" theme="blue" />

      {/* OFFICIAL NOTICES & CIRCULARS (DUDS-INSPIRED ARCHITECTURAL SURFACE & SMOOTH ANIMATIONS) */}
      {displayedNotices.length > 0 && (
        <section className="relative rounded-[32px] p-5 sm:p-8 lg:p-10 overflow-hidden border border-[#96CCDE]/50 dark:border-white/10 bg-gradient-to-br from-[#F0F6FC]/95 via-white/95 to-[#E6F0FA]/90 dark:from-[#0B162C]/95 dark:via-[#080E1E]/95 dark:to-[#0D1F3D]/90 shadow-[0_16px_45px_-12px_rgba(11,37,69,0.14)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)] transition-all duration-300">
          {/* Architectural Dot-Matrix Grid Pattern (DUDS-Inspired) */}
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
                <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug">
                  Notices
                </h2>
              </div>
              <Link
                href="/notices"
                className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 rounded-full btn-bds-secondary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 shadow-xs transition-all group"
              >
                <span><span className="hidden xs:inline">View All </span>Notices</span>
                <span className="px-2 py-0.5 rounded-full bg-[#4374DA]/15 dark:bg-white/10 text-[#293581] dark:text-[#96CCDE] text-xs font-extrabold">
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
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Latest Circular</span>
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

                  <div className="pt-3.5 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Official BDS Directive
                    </span>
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

              {/* Remaining 4 Notices (Notice #2 to #5) */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-2.5 sm:gap-3">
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
            </div>
          </div>
        </section>
      )}

      {/* 🧵 SUTA (CONNECTING THREAD) CURVEY BRIDGE: NOTICES -> TOURNAMENTS */}
      <SectionCurveyBridge title="Debate Calendar" theme="green" />

      {/* UPCOMING DEBATE TOURNAMENTS: BALANCED EDITORIAL GRID */}
      <section className="space-y-4 sm:space-y-5">
        <div className="border-b border-slate-200/80 dark:border-white/10 pb-3 sm:pb-4 space-y-1 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="space-y-0.5 sm:space-y-1">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug">
                Upcoming Debate Tournaments
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-sans mt-0.5 sm:mt-1 hidden sm:block">
                Unified schedule of debating tournaments, invitationals, and nationals across Bangladesh.
              </p>
            </div>
            <Link
              href="/tournaments"
              className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 rounded-full btn-bds-secondary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 shadow-xs transition-all group"
            >
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4374DA] dark:text-[#96CCDE]" />
              <span><span className="hidden xs:inline">View Full </span>Calendar</span>
              <span className="px-2 py-0.5 rounded-full bg-[#4374DA]/15 dark:bg-white/10 text-[#293581] dark:text-[#96CCDE] text-xs font-extrabold">
                {totalTournamentsCount}
              </span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-sans sm:hidden pt-1">
            Unified schedule of debating tournaments, invitationals, and nationals across Bangladesh.
          </p>
        </div>

        {/* 3-Column Balanced Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {unifiedUpcomingTournaments.slice(0, 3).map((tournament) => (
            <div
              key={tournament.id}
              className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4 transition-all duration-300 group shadow-[0_10px_28px_-6px_rgba(11,37,69,0.12)] dark:shadow-[0_14px_32px_-6px_rgba(0,0,0,0.6)]"
            >
              <div className="space-y-4">
                {/* Visual Banner / Poster (Always uses event cover or official BDS Default Cover) */}
                <div className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-900 shadow-sm">
                  <BlurUpImage
                    src={tournament.imageUrl || "/images/bds-default-cover.jpg"}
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
                          <span>{tournament.venue ? `Online (${tournament.venue})` : "Online (Virtual)"}</span>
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
      </section>

      {/* 🧵 SUTA (CONNECTING THREAD) CURVEY BRIDGE: TOURNAMENTS -> ABOUT */}
      <SectionCurveyBridge title="About the Society" theme="blue" />

      {/* ABOUT THE SOCIETY: MAKING DEBATE ACCESSIBLE TO ALL */}
      <section id="about" className="space-y-4 sm:space-y-6 pt-1 sm:pt-2 scroll-mt-24 relative">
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
            <text x="15" y="52" fill="currentColor" fontSize="7.5" fontWeight="600" opacity="0.4" className="font-editorial-bn">
              ০ - ১০ মি. উপকূলীয় বদ্বীপ ও প্লাবনভূমি • ALLUVIAL DELTA PLAINS
            </text>

            {/* Elevation Contour 2: Barind & Madhupur Elevated Terraces (15-30m) */}
            <path d="M0 110 C 120 75, 230 145, 340 100 C 390 80, 430 105, 460 95" stroke="currentColor" strokeWidth="0.65" strokeDasharray="5 5" />
            <text x="15" y="102" fill="currentColor" fontSize="7.5" fontWeight="600" opacity="0.4" className="font-editorial-bn">
              ১৫ - ৩০ মি. বরেন্দ্র ও মধুপুর গড় • BARIND & MADHUPUR TRACTS
            </text>

            {/* Elevation Contour 3: Sylhet & Chittagong Hill Ranges (300-1000m) */}
            <path d="M0 160 C 130 115, 240 195, 350 150 C 400 130, 435 155, 460 145" stroke="currentColor" strokeWidth="0.8" />
            <text x="15" y="152" fill="currentColor" fontSize="7.5" fontWeight="600" opacity="0.4" className="font-editorial-bn">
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
            <text x="190" y="304" textAnchor="middle" fill="currentColor" fontSize="8" fontWeight="600" opacity="0.4" className="font-editorial-bn">
              ঐতিহ্যবাহী জামদানি বুনন • JAMDANI WEAVE LATTICE
            </text>
          </svg>
        </div>

        <div className="border-b border-slate-200/80 dark:border-white/10 pb-3 sm:pb-4 space-y-1 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="space-y-0.5 sm:space-y-1 max-w-3xl">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug">
                Making Debate Accessible to All
              </h2>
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

        {/* Slogan Manifesto Box & 4 Core Pillars with Sequential Box-to-Box Flow Graphics */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-6 items-stretch">
          {/* Left Slogan & Identity Box (Clean Identity Without Redundant Contact CTA) */}
          <div className="lg:col-span-5 rounded-3xl p-5 sm:p-7 lg:p-8 bg-gradient-to-br from-[#0B2545] via-[#152950] to-[#293581] text-white shadow-[0_18px_45px_-10px_rgba(11,37,69,0.38)] dark:shadow-[0_24px_55px_-10px_rgba(0,0,0,0.85)] flex flex-col justify-center space-y-5 relative overflow-hidden border border-white/15">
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
              <BangladeshDivisionalMap />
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
              <div className="space-y-2.5">
                <h3 className="text-2xl sm:text-3xl md:text-[34px] font-bold font-editorial-bn text-white leading-tight tracking-normal">
                  “বিতর্ক হোক সবার জন্য{" "}
                  <span className="text-[#96CCDE]">উন্মুক্ত</span>”
                </h3>

                {/* Acoustic Soundwave Divider (Matching Official BDS Artwork) */}
                <div className="flex items-center gap-1.5 opacity-80" aria-hidden="true">
                  <span className="w-8 sm:w-10 h-[1.5px] bg-[#96CCDE]/45 rounded-full" />
                  <span className="w-1 h-2 bg-[#96CCDE] rounded-full animate-[soundwavePulse_1.1s_ease-in-out_infinite]" />
                  <span className="w-1 h-3.5 bg-[#D1E8E7] rounded-full animate-[soundwavePulse_0.9s_ease-in-out_0.2s_infinite]" />
                  <span className="w-1 h-2.5 bg-[#96CCDE] rounded-full animate-[soundwavePulse_1.3s_ease-in-out_0.4s_infinite]" />
                  <span className="w-1 h-3 bg-[#D1E8E7] rounded-full animate-[soundwavePulse_1s_ease-in-out_0.1s_infinite]" />
                  <span className="w-8 sm:w-10 h-[1.5px] bg-[#96CCDE]/45 rounded-full" />
                </div>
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

          {/* Right 4 Core Pillars Grid */}
          <div className="lg:col-span-7 relative">
            {/* Continuous Architectural Serpentine Flow Graphic Connecting Box 1 -> 2 -> 3 -> 4 */}
            <svg
              className="hidden sm:block absolute inset-0 w-full h-full pointer-events-none select-none z-0 text-[#4374DA]/[0.16] dark:text-[#96CCDE]/[0.18]"
              viewBox="0 0 600 400"
              fill="none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {/* Top Row Flow (Box 1 -> Box 2) */}
              <path
                d="M 140 95 C 240 65, 360 125, 460 95"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeDasharray="6 6"
              />
              {/* Diagonal Transition Flow (Box 2 -> Box 3) */}
              <path
                d="M 460 115 C 490 195, 110 205, 140 285"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeDasharray="5 5"
              />
              {/* Bottom Row Flow (Box 3 -> Box 4) */}
              <path
                d="M 140 305 C 240 275, 360 335, 460 305"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeDasharray="6 6"
              />
            </svg>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-4 lg:gap-5">
              {/* Box 1 */}
              <div className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between border-t-4 border-t-[#4374DA] shadow-[0_10px_28px_-6px_rgba(11,37,69,0.12)] dark:shadow-[0_14px_32px_-6px_rgba(0,0,0,0.6)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden">
                <svg
                  className="absolute bottom-0 left-0 right-0 w-full h-10 text-[#4374DA]/[0.07] dark:text-[#96CCDE]/[0.08] pointer-events-none select-none"
                  viewBox="0 0 300 40"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M0 28 C 90 12, 180 38, 300 18" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M0 35 C 110 20, 200 40, 300 26" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
                </svg>
                <div className="space-y-2 relative z-10">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#4374DA] dark:text-[#96CCDE] font-sans">
                    Core Pillar 01
                  </div>
                  <h3 className="font-bold text-lg sm:text-xl font-editorial-en text-[#0B2545] dark:text-white leading-snug tracking-tight">
                    Tournament Organisation & Collaboration
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-sans leading-relaxed pt-0.5">
                    Organising our own debating tournaments while collaborating with educational institutions and debating clubs to plan, coordinate, and deliver successful competitions through shared expertise, resources, and organisational support.
                  </p>
                </div>
              </div>

              {/* Mobile Sequential Flow Arrow (Pillar 01 -> Pillar 02) */}
              <div className="flex sm:hidden flex-col items-center justify-center -my-2 py-0.5" aria-hidden="true">
                <div className="w-0.5 h-3 bg-gradient-to-b from-[#4374DA]/60 to-[#293581]/70 dark:from-[#96CCDE]/50 dark:to-[#96CCDE]/80 rounded-full" />
                <div className="flex items-center justify-center w-7 h-7 -my-0.5 rounded-full bg-white/95 dark:bg-[#071326]/95 border border-[#4374DA]/35 dark:border-[#96CCDE]/40 shadow-xs text-[#4374DA] dark:text-[#96CCDE]">
                  <ArrowDown className="w-3.5 h-3.5 animate-bds-down" />
                </div>
                <div className="w-0.5 h-3 bg-gradient-to-b from-[#293581]/70 to-[#293581]/20 dark:from-[#96CCDE]/80 dark:to-[#96CCDE]/20 rounded-full" />
              </div>

              {/* Box 2 */}
              <div className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between border-t-4 border-t-[#293581] dark:border-t-[#96CCDE] shadow-[0_10px_28px_-6px_rgba(11,37,69,0.12)] dark:shadow-[0_14px_32px_-6px_rgba(0,0,0,0.6)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden">
                <svg
                  className="absolute bottom-0 left-0 right-0 w-full h-10 text-[#293581]/[0.07] dark:text-[#96CCDE]/[0.08] pointer-events-none select-none"
                  viewBox="0 0 300 40"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M0 18 C 110 36, 200 10, 300 28" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M0 26 C 120 40, 210 18, 300 35" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
                </svg>
                <div className="space-y-2 relative z-10">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#293581] dark:text-[#96CCDE] font-sans">
                    Core Pillar 02
                  </div>
                  <h3 className="font-bold text-lg sm:text-xl font-editorial-en text-[#0B2545] dark:text-white leading-snug tracking-tight">
                    Workshops & Adjudication Training
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-sans leading-relaxed pt-0.5">
                    Conducting regular speaker bootcamps, novice clinics, motion analysis sessions, and adjudication accreditation seminars for emerging debaters.
                  </p>
                </div>
              </div>

              {/* Mobile Sequential Flow Arrow (Pillar 02 -> Pillar 03) */}
              <div className="flex sm:hidden flex-col items-center justify-center -my-2 py-0.5" aria-hidden="true">
                <div className="w-0.5 h-3 bg-gradient-to-b from-[#293581]/60 to-[#293581]/80 dark:from-[#96CCDE]/50 dark:to-[#96CCDE]/80 rounded-full" />
                <div className="flex items-center justify-center w-7 h-7 -my-0.5 rounded-full bg-white/95 dark:bg-[#071326]/95 border border-[#293581]/35 dark:border-[#96CCDE]/40 shadow-xs text-[#293581] dark:text-[#96CCDE]">
                  <ArrowDown className="w-3.5 h-3.5 animate-bds-down" />
                </div>
                <div className="w-0.5 h-3 bg-gradient-to-b from-[#293581]/80 to-[#293581]/20 dark:from-[#96CCDE]/80 dark:to-[#96CCDE]/20 rounded-full" />
              </div>

              {/* Box 3 */}
              <div className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between border-t-4 border-t-[#293581] dark:border-t-[#96CCDE] shadow-[0_10px_28px_-6px_rgba(11,37,69,0.12)] dark:shadow-[0_14px_32px_-6px_rgba(0,0,0,0.6)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden">
                <svg
                  className="absolute bottom-0 left-0 right-0 w-full h-10 text-[#293581]/[0.07] dark:text-[#96CCDE]/[0.08] pointer-events-none select-none"
                  viewBox="0 0 300 40"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M0 28 C 90 12, 180 38, 300 18" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M0 35 C 110 20, 200 40, 300 26" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
                </svg>
                <div className="space-y-2 relative z-10">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#293581] dark:text-[#96CCDE] font-sans">
                    Core Pillar 03
                  </div>
                  <h3 className="font-bold text-lg sm:text-xl font-editorial-en text-[#0B2545] dark:text-white leading-snug tracking-tight">
                    Debate Standards & Circuit Development
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-sans leading-relaxed pt-0.5">
                    Promoting fair adjudication, transparent tabulation, and constructive feedback while adapting international debating best practices to the Bangladeshi context. Working to strengthen local debating standards, encourage a healthy competitive culture, and support the long-term development of the national debate circuit.
                  </p>
                </div>
              </div>

              {/* Mobile Sequential Flow Arrow (Pillar 03 -> Pillar 04) */}
              <div className="flex sm:hidden flex-col items-center justify-center -my-2 py-0.5" aria-hidden="true">
                <div className="w-0.5 h-3 bg-gradient-to-b from-[#293581]/60 to-[#4374DA]/70 dark:from-[#96CCDE]/50 dark:to-[#96CCDE]/80 rounded-full" />
                <div className="flex items-center justify-center w-7 h-7 -my-0.5 rounded-full bg-white/95 dark:bg-[#071326]/95 border border-[#4374DA]/35 dark:border-[#96CCDE]/40 shadow-xs text-[#4374DA] dark:text-[#96CCDE]">
                  <ArrowDown className="w-3.5 h-3.5 animate-bds-down" />
                </div>
                <div className="w-0.5 h-3 bg-gradient-to-b from-[#4374DA]/70 to-[#4374DA]/20 dark:from-[#96CCDE]/80 dark:to-[#96CCDE]/20 rounded-full" />
              </div>

              {/* Box 4 */}
              <div className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between border-t-4 border-t-[#4374DA] shadow-[0_10px_28px_-6px_rgba(11,37,69,0.12)] dark:shadow-[0_14px_32px_-6px_rgba(0,0,0,0.6)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden">
                <svg
                  className="absolute bottom-0 left-0 right-0 w-full h-10 text-[#4374DA]/[0.07] dark:text-[#96CCDE]/[0.08] pointer-events-none select-none"
                  viewBox="0 0 300 40"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M0 18 C 110 36, 200 10, 300 28" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M0 26 C 120 40, 210 18, 300 35" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
                </svg>
                <div className="space-y-2 relative z-10">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#4374DA] dark:text-[#96CCDE] font-sans">
                    Core Pillar 04
                  </div>
                  <h3 className="font-bold text-lg sm:text-xl font-editorial-en text-[#0B2545] dark:text-white leading-snug tracking-tight">
                    Inclusive Debating Culture
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-sans leading-relaxed pt-0.5">
                    Promoting diverse debating formats, including Asian Parliamentary (AP), British Parliamentary (BP), Australs, and Traditional formats, in both Bangla and English. We strive to make these formats accessible and relevant to students across Bangladesh by embracing local perspectives, linguistic diversity, and the realities of our debating community.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 🧵 SUTA (CONNECTING THREAD) CURVEY BRIDGE: ABOUT -> LEADERSHIP */}
      <SectionCurveyBridge title="Leadership" theme="green" />

      {/* EXECUTIVE COMMITTEE 2026–27: REFINED MOBILE, TAB & PC EDITORIAL SHOWCASE */}
      <section className="space-y-4 sm:space-y-5">
        <div className="border-b border-slate-200/80 dark:border-white/10 pb-3 sm:pb-4 space-y-1 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="space-y-0.5 sm:space-y-1">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug">
                Executive Committee <span className="whitespace-nowrap">2026–27</span>
              </h2>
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
        <div className="editorial-card rounded-[28px] sm:rounded-[32px] overflow-hidden p-0 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-8 items-center shadow-[0_16px_45px_-10px_rgba(11,37,69,0.14)] dark:shadow-[0_20px_55px_-12px_rgba(0,0,0,0.7)]">
          {/* Panel Image: Edge-to-Edge Flush Top Banner on Mobile/Tab, Framed Right Column on Desktop */}
          <div className="lg:col-span-7 order-1 lg:order-2 w-full">
            <Link
              href="/leadership"
              className="block lg:rounded-2xl overflow-hidden border-b lg:border border-slate-200/80 dark:border-white/10 bg-slate-900 shadow-sm lg:shadow-lg group"
            >
              <img
                src="/images/bds-executive-committee-2026-27.jpg"
                alt="Bangladesh Debaters Society Executive Committee 2026–27"
                className="w-full h-auto object-contain block transition-transform duration-500 group-hover:scale-[1.015]"
                loading="lazy"
                decoding="async"
              />
            </Link>
          </div>

          {/* Editorial Leadership Narrative */}
          <div className="lg:col-span-5 order-2 lg:order-1 p-5 sm:p-7 lg:p-0 space-y-4 text-left">
            <blockquote className="p-3.5 sm:p-4 rounded-2xl bg-[#4374DA]/[0.06] dark:bg-white/[0.04] border-l-4 border-[#4374DA] dark:border-[#96CCDE] text-sm sm:text-base lg:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en leading-snug shadow-xs">
              “Leadership is not a title; it is a responsibility to maintain what has been accomplished, to improve what is already there, and to create what comes next.”
            </blockquote>

            <div className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-sans">
              <p>
                With that responsibility comes the <strong className="text-slate-900 dark:text-white font-semibold">Bangladesh Debaters Society Executive Committee for 2026–27</strong>. This team of leaders from different institutions, experiences and backgrounds start the new term with one shared vision: To elevate the bar of arguing in Bangla and English in Bangladesh.
              </p>
              <p>
                The next few years require more than ambition. They will want honesty in leadership, fairness in competition, openness in governance and inclusivity in community.
              </p>
              <p>
                This Executive Committee continues the work of its predecessors, and leads the Society to a bolder, stronger, and more distinguished future.
              </p>
            </div>

            <div className="pt-2 border-t border-slate-200/60 dark:border-white/10">
              <span className="inline-block text-sm sm:text-base font-bold text-[#4374DA] dark:text-[#96CCDE] font-editorial-en tracking-tight">
                And the next chapter begins.
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
