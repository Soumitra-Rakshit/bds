"use client";

import React, { useMemo, useState, useCallback, useRef } from "react";
import Link from "next/link";
import BDSBrandLogo from "@/components/BDSBrandLogo";
import BangladeshDivisionalMap from "@/components/BangladeshDivisionalMap";
import { useCMS } from "@/context/CMSContext";
import { getTournamentCategories, sanitizeFeeDisplay } from "@/content/siteContent";
import BlurUpImage from "@/components/BlurUpImage";
import {
  ArrowRight,
  Users,
  Calendar,
  MapPin,
  ExternalLink,
  CheckCircle,
  Clock,
  Tag,
  Globe,
} from "lucide-react";

// Master Pool of 45+ Spell-Checked Authentic Bangla Debate Words, Formats, Clashes & Societal Topics
// Every click draws the next unique term from this pool (100% pure Bangla words, zero icons).
const MASTER_BANGLA_DEBATE_POOL: string[] = [
  "রিবার্টাল",
  "যুক্তিখণ্ডন",
  "পয়েন্ট অব ইনফরমেশন",
  "কেস বিল্ডিং",
  "ফ্রেমিং ও ক্ল্যাশ",
  "এশিয়ান পার্লামেন্টারি",
  "ব্রিটিশ পার্লামেন্টারি",
  "বারোয়ারি বিতর্ক",
  "সনাতনী বিতর্ক",
  "মাননীয় স্পিকার",
  "এই সংসদ মনে করে যে",
  "বার্ডেন অব প্রুফ",
  "তুলনামূলক বিশ্লেষণ",
  "উইপ স্পিচ",
  "রিপ্লাই স্পিচ",
  "ক্লোজিং এক্সটেনশন",
  "পয়েন্ট অব অর্ডার",
  "পয়েন্ট অব প্রিভিলেজ",
  "অস্ট্রালস বিতর্ক",
  "রম্য বিতর্ক",
  "মতপ্রকাশের স্বাধীনতা",
  "জলবায়ু ন্যায়বিচার",
  "কৃত্রিম বুদ্ধিমত্তা",
  "অর্থনৈতিক বৈষম্য",
  "সামাজিক দায়বদ্ধতা",
  "গণমাধ্যমের স্বাধীনতা",
  "নাগরিক অধিকার",
  "নারীর ক্ষমতায়ন",
  "আইনের শাসন",
  "গণতন্ত্র ও জবাবদিহিতা",
  "ট্যাব রুম",
  "ব্রেক রাউন্ড",
  "অ্যাডজুডিকেশন কোর",
  "ইক্যুইটি প্রোটোকল",
  "টিম বিল্ডার ড্রাফট",
  "ন্যাশনালস ও ইনভাইটেশনালস",
  "যুক্তির সংঘাত",
  "মুক্তচিন্তা ও প্রজ্ঞা",
  "সত্যের সন্ধান",
  "পাল্টা যুক্তি",
  "সমাপনী বক্তব্য",
  "নীতির সংঘাত",
  "মূল্যবোধের দ্বন্দ্ব",
  "বাকস্বাধীনতা",
  "চিন্তার বিপ্লব",
];

// 6 Outer-Halo Positions Around the Perimeter of the BDS Emblem (Strictly outside logo bounds so logo is never hidden)
const FLOATING_WORD_SLOTS = [
  { id: 0, positionClass: "-top-3 left-2 xl:left-0 animate-bangla-word-1", evadeDir: { x: -30, y: -24 } },
  { id: 1, positionClass: "-top-2 right-2 xl:right-0 animate-bangla-word-2", evadeDir: { x: 30, y: -24 } },
  { id: 2, positionClass: "top-1/3 -left-6 xl:-left-10 animate-bangla-word-3", evadeDir: { x: -38, y: -10 } },
  { id: 3, positionClass: "top-1/3 -right-6 xl:-right-10 animate-bangla-word-4", evadeDir: { x: 38, y: -10 } },
  { id: 4, positionClass: "-bottom-2 left-4 xl:left-2 animate-bangla-word-2", evadeDir: { x: -28, y: 28 } },
  { id: 5, positionClass: "-bottom-2 right-4 xl:right-2 animate-bangla-word-3", evadeDir: { x: 28, y: 28 } },
];

export default function HomePage() {
  const { tournaments, notices, circuitTournaments, openPreRegisterModal } = useCMS();
  const totalTournamentsCount = (tournaments?.length || 0) + (circuitTournaments?.length || 0);

  // Each of the 6 outer-halo words holds an index into MASTER_BANGLA_DEBATE_POOL; poolCursor advances on every click
  const [slotPoolIndices, setSlotPoolIndices] = useState<number[]>([0, 1, 2, 3, 4, 5]);
  const [poolCursor, setPoolCursor] = useState<number>(6);
  const [switchingSlot, setSwitchingSlot] = useState<number | null>(null);

  // PC Interactive Mouse Evasion & Shift State per slot
  const [slotEvasions, setSlotEvasions] = useState<Record<number, { x: number; y: number }>>({});
  const evadeTimersRef = useRef<Record<number, NodeJS.Timeout>>({});

  const handleCycleWord = useCallback((slotIndex: number) => {
    setSwitchingSlot(slotIndex);
    setTimeout(() => {
      setPoolCursor((prevCursor) => {
        const nextWordIdx = prevCursor % MASTER_BANGLA_DEBATE_POOL.length;
        setSlotPoolIndices((prevSlots) => {
          const updated = [...prevSlots];
          updated[slotIndex] = nextWordIdx;
          return updated;
        });
        return prevCursor + 1;
      });
      setSwitchingSlot(null);
    }, 140);
  }, []);

  // When user moves mouse pointer over a word on PC: smoothly evades outward and shifts to next term
  const handleWordEvadeAndCycle = useCallback((slotIndex: number) => {
    const slot = FLOATING_WORD_SLOTS[slotIndex];
    if (!slot) return;

    if (evadeTimersRef.current[slotIndex]) {
      clearTimeout(evadeTimersRef.current[slotIndex]);
    }

    setSlotEvasions((prev) => ({
      ...prev,
      [slotIndex]: { x: slot.evadeDir.x, y: slot.evadeDir.y },
    }));

    handleCycleWord(slotIndex);

    // Smoothly glide back to resting anchor after fluid evasion
    evadeTimersRef.current[slotIndex] = setTimeout(() => {
      setSlotEvasions((prev) => ({
        ...prev,
        [slotIndex]: { x: 0, y: 0 },
      }));
    }, 800);
  }, [handleCycleWord]);

  const handleEmblemClick = useCallback(() => {
    setSwitchingSlot(-1);
    setTimeout(() => {
      setPoolCursor((prevCursor) => {
        const nextSlots = FLOATING_WORD_SLOTS.map(
          (_, i) => (prevCursor + i) % MASTER_BANGLA_DEBATE_POOL.length
        );
        setSlotPoolIndices(nextSlots);
        return prevCursor + FLOATING_WORD_SLOTS.length;
      });
      setSwitchingSlot(null);
    }, 140);
  }, []);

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
      imageUrl: t.imageUrl || "/images/bds-default-cover.jpg",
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
        imageUrl: c.imageUrl || "/images/bds-default-cover.jpg",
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
    <div className="space-y-8 sm:space-y-12 lg:space-y-16">
      {/* HERO SECTION: 100% SEAMLESS FULL-VIEWPORT MERGED BANGLADESHI MAP, REGIONAL DIVISIONS & DEBATE CANVAS */}
      <section className="relative pt-3 sm:pt-5 pb-6 sm:pb-10 group/hero">
        {/* Full-Viewport 100vw Edge-to-Edge Animated Bangladeshi Backdrop (Zero Side Cropping, Seamless Merge) */}
        <div
          className="absolute -top-32 -bottom-16 left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen pointer-events-none overflow-hidden -z-10 [mask-image:linear-gradient(to_bottom,#000_0%,#000_82%,transparent_100%)]"
          aria-hidden="true"
        >
          {/* 1. Seamless Full-Width Atmospheric Wash */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#EAF3FA]/65 via-[#F2F8FC]/40 to-transparent dark:from-[#071326]/70 dark:via-[#081529]/40 dark:to-transparent" />

          {/* 2. Subtle Full-Width Architectural Dot Matrix */}
          <div className="absolute inset-0 opacity-[0.14] dark:opacity-[0.10] bg-[radial-gradient(#4374DA_1.1px,transparent_1.1px)] dark:bg-[radial-gradient(#96CCDE_1.1px,transparent_1.1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_95%_85%_at_50%_45%,#000_50%,transparent_100%)]" />

          {/* 3. Authentic Cartographic 8-Division Vector Map of Bangladesh (Visible on Mobile, Tab & PC) */}
          <div className="block absolute top-2 sm:-top-8 -left-4 sm:left-[4%] md:left-[6%] w-[260px] sm:w-[380px] md:w-[440px] h-auto text-[#006A4E]/[0.055] dark:text-[#96CCDE]/[0.06] pointer-events-none select-none">
            <BangladeshDivisionalMap />
          </div>

          {/* 4. Ultra-Low Transparency Regional Division Map Contours & Topographic Lines (Visible on Mobile, Tab & PC) */}
          <svg
            className="block absolute top-14 sm:top-0 -right-8 sm:right-[2%] lg:right-[4%] w-[260px] sm:w-[360px] lg:w-[460px] h-[300px] sm:h-[400px] lg:h-[480px] text-[#293581]/[0.05] dark:text-[#96CCDE]/[0.055] pointer-events-none select-none"
            viewBox="0 0 420 440"
            fill="none"
          >
            {/* Sylhet & Chattogram Hill Tracts Regional Topographic Contours */}
            <path
              d="M180 35 C 245 28, 310 52, 340 105 C 365 155, 345 225, 375 285 C 395 335, 385 395, 355 425 C 315 390, 295 330, 255 295 C 215 260, 165 275, 135 235 C 105 195, 130 135, 115 85 C 125 50, 150 40, 180 35 Z"
              stroke="currentColor"
              strokeWidth="1.2"
              fill="currentColor"
              fillOpacity="0.14"
            />
            <path
              d="M205 65 C 255 60, 300 80, 320 125 C 340 165, 325 220, 350 270 C 365 310, 360 360, 335 385"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="5 5"
            />
            {/* Parallel Riverine Contour Ribbons */}
            <path d="M10 110 C 120 110, 170 35, 290 35 C 360 35, 395 85, 420 85" stroke="currentColor" strokeWidth="1.1" />
            <path d="M10 124 C 125 124, 175 49, 290 49 C 355 49, 390 99, 420 99" stroke="currentColor" strokeWidth="1.1" />
            <path d="M10 138 C 130 138, 180 63, 290 63 C 350 63, 385 113, 420 113" stroke="currentColor" strokeWidth="1.1" />
          </svg>

          {/* 5. Very Low-Transparency Left-Flank Bangla Debate & Regional Watermark Tapestry (Visible on Mobile, Tab & PC) */}
          <div className="flex flex-col gap-2 sm:gap-2.5 absolute top-20 sm:top-24 left-3 sm:left-[1.5%] xl:left-[2.5%] text-left font-editorial-bn text-[#293581]/[0.06] dark:text-[#96CCDE]/[0.065] select-none [mask-image:linear-gradient(to_right,#000_55%,transparent_100%)]">
            <span className="text-xs sm:text-base xl:text-lg font-bold tracking-wider animate-bangla-stream">
              মতপ্রকাশের স্বাধীনতা বনাম রাষ্ট্রীয় নিরাপত্তা • জলবায়ু ন্যায়বিচার • বৈশ্বিক দায়বদ্ধতা
            </span>
            <span className="text-[11px] sm:text-sm xl:text-base font-bold tracking-wider animate-bangla-stream-reverse">
              এশিয়ান পার্লামেন্টারি • ব্রিটিশ পার্লামেন্টারি • অস্ট্রালস • সনাতনী বিতর্ক • বারোয়ারি বিতর্ক
            </span>
            <span className="text-xs sm:text-base xl:text-lg font-bold tracking-wider animate-bangla-stream">
              কৃত্রিম বুদ্ধিমত্তা ও মানবিক নৈতিকতা • অর্থনৈতিক বৈষম্য • সম্পদের সুষম বণ্টন
            </span>
            <span className="text-[11px] sm:text-sm xl:text-base font-bold tracking-wider animate-bangla-stream-reverse">
              নীতির সংঘাত • মূল্যবোধের দ্বন্দ্ব • তুলনামূলক বিশ্লেষণ • প্রমাণের দায়ভার • কার্যকারণ সম্পর্ক
            </span>
            <span className="text-xs sm:text-base xl:text-lg font-bold tracking-wider animate-bangla-stream">
              কেস বিল্ডিং • ফ্রেমিং • যুক্তিখণ্ডন ও রিবার্টাল • ক্লোজিং এক্সটেনশন • উইপ স্পিচ • রিপ্লাই স্পিচ
            </span>
            <span className="text-[11px] sm:text-sm xl:text-base font-bold tracking-wider animate-bangla-stream-reverse">
              ঢাকা • চট্টগ্রাম • রাজশাহী • খুলনা • সিলেট • বরিশাল • রংপুর • ময়মনসিংহ
            </span>
          </div>

          {/* 6. Very Low-Transparency Right-Flank Bangla Debate & Regional Watermark Tapestry (Visible on Mobile, Tab & PC) */}
          <div className="flex flex-col gap-2 sm:gap-2.5 absolute bottom-8 sm:bottom-auto sm:top-20 right-3 sm:right-[1.5%] xl:right-[2.5%] text-right font-editorial-bn text-[#006A4E]/[0.06] dark:text-[#96CCDE]/[0.065] select-none [mask-image:linear-gradient(to_left,#000_55%,transparent_100%)]">
            <span className="text-xs sm:text-base xl:text-lg font-bold tracking-wider animate-bangla-stream-reverse">
              বিতর্ক হোক সবার জন্য উন্মুক্ত • যুক্তির সংঘাত • চিন্তার বিপ্লব • সত্যের সন্ধান
            </span>
            <span className="text-[11px] sm:text-sm xl:text-base font-bold tracking-wider animate-bangla-stream">
              মাননীয় স্পিকার • এই সংসদ মনে করে যে • পয়েন্ট অব ইনফরমেশন • পাল্টা প্রস্তাবনা
            </span>
            <span className="text-xs sm:text-base xl:text-lg font-bold tracking-wider animate-bangla-stream-reverse">
              প্রযুক্তির একচেটিয়াকরণ ও ব্যক্তিগত গোপনীয়তা • সাইবার নীতি • ডিজিটাল অধিকার
            </span>
            <span className="text-[11px] sm:text-sm xl:text-base font-bold tracking-wider animate-bangla-stream">
              শিক্ষাব্যবস্থার সংস্কার ও মেধার মূল্যায়ন • নারীর ক্ষমতায়ন • কাঠামোগত সমতা
            </span>
            <span className="text-xs sm:text-base xl:text-lg font-bold tracking-wider animate-bangla-stream-reverse">
              ট্যাব রুম • ব্রেক রাউন্ড • অ্যাডজুডিকেশন কোর • ইক্যুইটি প্রোটোকল • টিম বিল্ডার ড্রাফট
            </span>
            <span className="text-[11px] sm:text-sm xl:text-base font-bold tracking-wider animate-bangla-stream">
              পদ্মা • মেঘনা • যমুনা • ব্রহ্মপুত্র • কর্ণফুলী • তিস্তা • সুরমা • মধুমতি
            </span>
          </div>

          {/* 7. Subtle Riverine Contour Waves at Base */}
          <svg
            className="w-[106%] -left-[3%] absolute bottom-0 h-28 sm:h-36 text-[#293581]/[0.07] dark:text-[#96CCDE]/[0.08] animate-bengal-wave"
            viewBox="0 0 1440 160"
            fill="none"
            preserveAspectRatio="none"
          >
            <path d="M0 112 C 260 76, 520 148, 780 106 C 1040 66, 1240 138, 1440 102" stroke="currentColor" strokeWidth="1.4" />
            <path d="M0 132 C 300 98, 600 158, 900 122 C 1150 92, 1320 146, 1440 126" stroke="currentColor" strokeWidth="1.1" strokeDasharray="8 6" />
          </svg>
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column (Clean Editorial Typography on Mobile, Tablet & Desktop) */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-6 text-left">
            <div className="space-y-1">
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.16] text-[#0B2545] dark:text-white font-editorial-en">
                Where ideas collide,
              </h1>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.22] pb-1 text-[#4374DA] dark:text-[#96CCDE] font-editorial-en">
                understanding begins.
              </h2>
            </div>

            <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl font-sans">
              Since 2026, the Bangladesh Debaters Society (BDS) has been working to strengthen debating culture across Bangladesh. By connecting students from schools, colleges, and universities across the country, BDS aims to make debate more accessible and inclusive while encouraging critical thinking, confident expression, and the free exchange of ideas.
            </p>

            {/* Primary Action: Full-width flex on mobile (DUDS style), pill on tablet/desktop */}
            <div className="pt-1 flex items-center w-full sm:w-auto">
              <Link
                href="/#about"
                className="w-full sm:w-auto min-h-[46px] sm:min-h-[46px] px-8 rounded-full btn-bds-primary text-sm font-bold flex items-center justify-center gap-2.5 shadow-md active:scale-[0.98] transition-all group"
              >
                <span>Discover the Society</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          </div>

          {/* Right Column (Desktop Only lg:flex): 100% Unobstructed BDS Logo (z-20) + Outer-Halo Pure Bangla Words (Hidden on Mobile & Tablet) */}
          <div className="hero-crest-container lg:col-span-5 hidden lg:flex flex-col items-center justify-center text-center select-none relative my-2 overflow-visible min-h-[430px] group/crest">
            {/* Soft Ambient Watercolor Glow Behind the Bangladesh Map Crest */}
            <div
              className="absolute w-80 h-80 xl:w-96 xl:h-96 rounded-full bg-gradient-to-tr from-[#006A4E]/15 via-[#4374DA]/12 to-[#F42A41]/12 dark:from-[#006A4E]/22 dark:via-[#4374DA]/18 dark:to-[#F42A41]/15 blur-3xl pointer-events-none"
              aria-hidden="true"
            />

            {/* 6 Outer-Halo Pure Bangla Debate Words (Strictly Outside Logo Bounds, Low Opacity, Zero Icons/Boxes) */}
            {FLOATING_WORD_SLOTS.map((slot, idx) => {
              const poolIdx = slotPoolIndices[idx] ?? idx;
              const banglaWord = MASTER_BANGLA_DEBATE_POOL[poolIdx % MASTER_BANGLA_DEBATE_POOL.length];
              const isSwitching = switchingSlot === idx || switchingSlot === -1;
              const evasion = slotEvasions[idx] || { x: 0, y: 0 };
              const hasEvaded = evasion.x !== 0 || evasion.y !== 0;

              return (
                <button
                  key={slot.id}
                  type="button"
                  onMouseEnter={() => handleWordEvadeAndCycle(idx)}
                  onClick={() => handleCycleWord(idx)}
                  style={{
                    transform: `translate3d(${evasion.x}px, ${evasion.y}px, 0)`,
                  }}
                  className={`absolute ${slot.positionClass} z-10 px-2 py-1 font-editorial-bn text-sm xl:text-[15px] font-bold tracking-wide text-[#0B2545]/40 hover:text-[#4374DA] dark:text-[#96CCDE]/40 dark:hover:text-[#D1E8E7] word-evade-glide cursor-pointer focus:outline-none whitespace-nowrap select-none ${
                    isSwitching
                      ? "opacity-0 scale-90"
                      : hasEvaded
                      ? "opacity-95 scale-105 text-[#4374DA] dark:text-[#96CCDE]"
                      : "opacity-100 hover:text-[#4374DA]"
                  }`}
                >
                  {banglaWord}
                </button>
              );
            })}

            {/* Full Uncut Living Official BDS Emblem (Always on Top at z-20, 100% Unobstructed) */}
            <button
              type="button"
              onClick={handleEmblemClick}
              aria-label="Bangladesh Debaters Society Emblem"
              className="animate-hero-logo-float transition-transform duration-500 hover:scale-[1.03] active:scale-[0.98] flex flex-col items-center overflow-visible p-2 relative z-20 cursor-pointer focus:outline-none"
            >
              <BDSBrandLogo
                className="w-80 h-80 lg:w-[390px] lg:h-[390px] xl:w-[430px] xl:h-[430px]"
                size={430}
                variant="full"
                priority
              />
            </button>
          </div>
        </div>
      </section>

      {/* OFFICIAL NOTICES & CIRCULARS (DUDS-INSPIRED ARCHITECTURAL SURFACE & SMOOTH ANIMATIONS) */}
      {displayedNotices.length > 0 && (
        <section className="relative rounded-[32px] p-5 sm:p-8 lg:p-10 overflow-hidden border border-[#96CCDE]/50 dark:border-white/10 bg-gradient-to-br from-[#F0F6FC]/95 via-white/95 to-[#E6F0FA]/90 dark:from-[#0B162C]/95 dark:via-[#080E1E]/95 dark:to-[#0D1F3D]/90 shadow-[0_24px_60px_-15px_rgba(11,37,69,0.08)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.55)] transition-all duration-300">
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
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 pb-2.5 sm:pb-3.5 gap-2 sm:gap-4">
              <h2 className="text-lg xs:text-xl sm:text-2xl lg:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight">
                Official Notices & Circulars
              </h2>
              <Link
                href="/notices"
                className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 rounded-full btn-bds-secondary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 shadow-xs active:scale-95 transition-all group"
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
                <div className="lg:col-span-5 editorial-card rounded-3xl p-4 sm:p-6 flex flex-col justify-between space-y-4 border-l-4 border-l-[#4374DA] dark:border-l-[#96CCDE] group transition-all duration-300 hover:-translate-y-1">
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
                    className="editorial-card rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-all duration-300 hover:translate-x-1 group cursor-pointer"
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

      {/* UPCOMING DEBATE TOURNAMENTS: BALANCED EDITORIAL GRID */}
      <section className="space-y-4 sm:space-y-5">
        <div className="border-b border-slate-200/80 dark:border-white/10 pb-2.5 sm:pb-3.5 space-y-1 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div>
              <h2 className="text-lg xs:text-xl sm:text-2xl lg:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight">
                Upcoming Debate Tournaments
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 sm:mt-1 hidden sm:block">
                Unified schedule of debating tournaments, invitationals, and nationals across Bangladesh.
              </p>
            </div>
            <Link
              href="/tournaments"
              className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 rounded-full btn-bds-secondary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 shadow-xs active:scale-95 transition-all group"
            >
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4374DA] dark:text-[#96CCDE]" />
              <span><span className="hidden xs:inline">View Full </span>Calendar</span>
              <span className="px-2 py-0.5 rounded-full bg-[#4374DA]/15 dark:bg-white/10 text-[#293581] dark:text-[#96CCDE] text-xs font-extrabold">
                {totalTournamentsCount}
              </span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 sm:hidden">
            Unified schedule of debating tournaments, invitationals, and nationals across Bangladesh.
          </p>
        </div>

        {/* 3-Column Balanced Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {unifiedUpcomingTournaments.slice(0, 3).map((tournament) => (
            <div
              key={tournament.id}
              className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4 transition-all duration-300 group"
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

      {/* ABOUT THE SOCIETY: MAKING DEBATE ACCESSIBLE TO ALL */}
      <section id="about" className="space-y-4 sm:space-y-6 pt-1 sm:pt-2 scroll-mt-24 relative">
        {/* Subtle Edge-to-Edge Atmospheric Bangladeshi Heritage & Debate Backdrop (Visible on Mobile, Tab & PC) */}
        <div
          className="absolute -top-12 -bottom-12 left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen pointer-events-none overflow-hidden -z-10 [mask-image:linear-gradient(to_bottom,transparent_0%,#000_15%,#000_85%,transparent_100%)]"
          aria-hidden="true"
        >
          {/* Very Subtle River Flow Lines on Left Flank */}
          <svg
            className="block absolute top-6 sm:top-1/4 -left-6 sm:-left-10 w-[260px] sm:w-[380px] h-36 sm:h-48 text-[#293581]/[0.045] dark:text-[#96CCDE]/[0.05] select-none pointer-events-none"
            viewBox="0 0 380 180"
            fill="none"
          >
            <path d="M0 45 C 90 20, 190 75, 280 40 C 330 20, 360 45, 380 35" stroke="currentColor" strokeWidth="1.2" />
            <path d="M0 75 C 100 45, 200 105, 290 70 C 335 50, 365 75, 380 65" stroke="currentColor" strokeWidth="1" strokeDasharray="5 5" />
            <path d="M0 105 C 110 70, 210 135, 300 95 C 340 75, 368 100, 380 90" stroke="currentColor" strokeWidth="1.2" />
          </svg>

          {/* Very Subtle Regional Contour Watermark on Right Flank (Visible on Mobile, Tab & PC) */}
          <svg
            className="block absolute top-12 -right-8 sm:right-0 w-[240px] sm:w-[360px] h-[260px] sm:h-[340px] text-[#006A4E]/[0.04] dark:text-[#96CCDE]/[0.045] select-none pointer-events-none"
            viewBox="0 0 360 340"
            fill="none"
          >
            <circle cx="260" cy="140" r="110" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
            <circle cx="260" cy="140" r="75" stroke="currentColor" strokeWidth="0.8" />
            <path d="M120 180 C 180 150, 240 190, 320 160" stroke="currentColor" strokeWidth="1.2" />
            <path d="M140 210 C 200 180, 260 220, 340 190" stroke="currentColor" strokeWidth="1" strokeDasharray="6 6" />
          </svg>

          {/* Subtle Bangla Debate & Cultural Heritage Stream Across Mobile, Tab & PC */}
          <div className="flex flex-col gap-3 absolute bottom-10 left-4 right-4 sm:left-[4%] sm:right-[4%] font-editorial-bn text-[#293581]/[0.045] dark:text-[#96CCDE]/[0.05] select-none">
            <span className="text-xs sm:text-sm font-bold tracking-wider animate-bangla-stream text-left">
              যুক্তির আলোয় প্রজন্মের মেলবন্ধন • মুক্তবুদ্ধির চর্চা • সমতার মঞ্চ • জাতীয় বিতর্ক আন্দোলন
            </span>
            <span className="text-xs sm:text-sm font-bold tracking-wider animate-bangla-stream-reverse text-right">
              স্কুল থেকে বিশ্ববিদ্যালয় • বাংলা ও ইংরেজি ধারা • ন্যায্য বিচার • স্বচ্ছ ট্যাবুলেশন
            </span>
          </div>
        </div>

        <div className="border-b border-slate-200/80 dark:border-white/10 pb-2.5 sm:pb-3.5 space-y-1 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="space-y-0.5 sm:space-y-1 max-w-3xl">
              <div className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-[#4374DA] dark:text-[#96CCDE]">
                About the Society
              </div>
              <h2 className="text-lg xs:text-xl sm:text-2xl lg:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight">
                Making Debate Accessible to All
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5 hidden sm:block">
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
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed sm:hidden pt-0.5">
            BDS believes every voice deserves a platform. We work to make debating accessible to all, bringing together students from schools, colleges, and universities to share ideas, challenge perspectives, and grow through meaningful discourse—regardless of institution or experience.
          </p>
        </div>

        {/* Slogan Manifesto Box & 4 Core Pillars with Sequential Box-to-Box Flow Graphics */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-6 items-stretch">
          {/* Left Slogan & Identity Box (Clean Identity Without Redundant Contact CTA) */}
          <div className="lg:col-span-5 rounded-3xl p-5 sm:p-7 lg:p-8 bg-gradient-to-br from-[#0B2545] via-[#152950] to-[#293581] text-white shadow-xl flex flex-col justify-center space-y-5 relative overflow-hidden border border-white/15">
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
                <h3 className="text-2xl sm:text-3xl md:text-[32px] font-bold font-editorial-bn text-white leading-snug tracking-wide">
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
              <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.08] backdrop-blur-md border border-white/15 space-y-1.5">
                <h4 className="text-sm sm:text-base lg:text-lg font-bold text-[#D1E8E7] font-editorial-en leading-snug">
                  Debate Is for Everyone. Opportunity Should Be, Too.
                </h4>
                <p className="text-xs sm:text-sm text-slate-200/95 leading-relaxed">
                  This gives BDS a clear identity built around breaking institutional, geographical, and social barriers to debating.
                </p>
              </div>
            </div>
          </div>

          {/* Right 4 Core Pillars Grid with Continuous Box-to-Box Flow Graphics */}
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

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-0 sm:gap-4 lg:gap-5">
              {/* Box 1 */}
              <div className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-center border-t-4 border-t-[#4374DA] hover:-translate-y-1 active:scale-[0.98] transition-all duration-300 relative overflow-hidden">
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
                  <h3 className="font-bold text-base sm:text-lg font-editorial-en text-[#0B2545] dark:text-white">
                    Tournament Organisation & Collaboration
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Organising our own debating tournaments while collaborating with educational institutions and debating clubs to plan, coordinate, and deliver successful competitions through shared expertise, resources, and organisational support.
                  </p>
                </div>
              </div>

              {/* Mobile Flow Connector (Box 1 -> Box 2) */}
              <div className="sm:hidden flex flex-col items-center justify-center h-6 -my-0.5 relative z-20 pointer-events-none" aria-hidden="true">
                <svg className="w-8 h-6 text-[#4374DA]/45 dark:text-[#96CCDE]/45" viewBox="0 0 32 24" fill="none">
                  <path d="M16 0 C 16 8, 20 12, 16 20" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
                  <path d="M12 16 L16 21 L20 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              {/* Box 2 */}
              <div className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-center border-t-4 border-t-[#293581] dark:border-t-[#96CCDE] hover:-translate-y-1 active:scale-[0.98] transition-all duration-300 relative overflow-hidden">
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
                  <h3 className="font-bold text-base sm:text-lg font-editorial-en text-[#0B2545] dark:text-white">
                    Workshops & Adjudication Training
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Conducting regular speaker bootcamps, novice clinics, motion analysis sessions, and adjudication accreditation seminars for emerging debaters.
                  </p>
                </div>
              </div>

              {/* Mobile Flow Connector (Box 2 -> Box 3) */}
              <div className="sm:hidden flex flex-col items-center justify-center h-6 -my-0.5 relative z-20 pointer-events-none" aria-hidden="true">
                <svg className="w-8 h-6 text-[#4374DA]/45 dark:text-[#96CCDE]/45" viewBox="0 0 32 24" fill="none">
                  <path d="M16 0 C 12 8, 16 12, 16 20" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
                  <path d="M12 16 L16 21 L20 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              {/* Box 3 */}
              <div className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-center border-t-4 border-t-[#293581] dark:border-t-[#96CCDE] hover:-translate-y-1 active:scale-[0.98] transition-all duration-300 relative overflow-hidden">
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
                  <h3 className="font-bold text-base sm:text-lg font-editorial-en text-[#0B2545] dark:text-white">
                    Debate Standards & Circuit Development
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Promoting fair adjudication, transparent tabulation, and constructive feedback while adapting international debating best practices to the Bangladeshi context. Working to strengthen local debating standards, encourage a healthy competitive culture, and support the long-term development of the national debate circuit.
                  </p>
                </div>
              </div>

              {/* Mobile Flow Connector (Box 3 -> Box 4) */}
              <div className="sm:hidden flex flex-col items-center justify-center h-6 -my-0.5 relative z-20 pointer-events-none" aria-hidden="true">
                <svg className="w-8 h-6 text-[#4374DA]/45 dark:text-[#96CCDE]/45" viewBox="0 0 32 24" fill="none">
                  <path d="M16 0 C 16 8, 20 12, 16 20" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
                  <path d="M12 16 L16 21 L20 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              {/* Box 4 */}
              <div className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-center border-t-4 border-t-[#4374DA] hover:-translate-y-1 active:scale-[0.98] transition-all duration-300 relative overflow-hidden">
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
                  <h3 className="font-bold text-base sm:text-lg font-editorial-en text-[#0B2545] dark:text-white">
                    Inclusive Debating Culture
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Promoting diverse debating formats, including Asian Parliamentary (AP), British Parliamentary (BP), Australs, and Traditional formats, in both Bangla and English. We strive to make these formats accessible and relevant to students across Bangladesh by embracing local perspectives, linguistic diversity, and the realities of our debating community.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EXECUTIVE COMMITTEE 2026–27: REFINED MOBILE, TAB & PC EDITORIAL SHOWCASE */}
      <section className="space-y-4 sm:space-y-5">
        <div className="border-b border-slate-200/80 dark:border-white/10 pb-2.5 sm:pb-3.5 space-y-1 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div>
              <h2 className="text-lg xs:text-xl sm:text-2xl lg:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight">
                Executive Committee <span className="whitespace-nowrap">2026–27</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 sm:mt-1 hidden sm:block">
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
          <p className="text-xs text-slate-600 dark:text-slate-400 sm:hidden">
            Stewarding the national debating movement with integrity, equity, and organizational excellence.
          </p>
        </div>

        {/* Flush Top Showcase on Mobile/Tab & Side-by-Side Split on Desktop */}
        <div className="editorial-card rounded-[28px] sm:rounded-[32px] overflow-hidden p-0 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-8 items-center">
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
                loading="eager"
                decoding="sync"
              />
            </Link>
          </div>

          {/* Editorial Leadership Narrative */}
          <div className="lg:col-span-5 order-2 lg:order-1 p-5 sm:p-7 lg:p-0 space-y-4 text-left">
            <blockquote className="p-3.5 sm:p-4 rounded-2xl bg-[#4374DA]/[0.06] dark:bg-white/[0.04] border-l-4 border-[#4374DA] dark:border-[#96CCDE] text-sm sm:text-base lg:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en leading-snug">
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
