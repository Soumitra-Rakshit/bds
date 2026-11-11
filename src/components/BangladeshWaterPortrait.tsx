"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import BDSBrandLogo from "@/components/BDSBrandLogo";
import { haptics } from "@/lib/haptics";

/**
 * Bangladesh Debaters Society (BDS)
 * Hero Living Debate Tapestry & Independent Brand Crest
 *
 * Upgrades:
 * 1. Ultra-Low Opacity Background Orbit Lines (text-[#4374DA]/[0.045]):
 *    - Faint, non-distracting, delicate guide lines passing cleanly behind the crest.
 * 2. Elevated Word Works:
 *    - Curated, prestigious Bengali debate terms reflecting parliamentary debate and democratic thought.
 *    - Water-drop liquid glass styling with delicate category indicator beads.
 *    - Interactive click-to-cycle with smooth motion blur settling.
 * 3. Independent BDS Logo at centerpiece (z-30).
 */

export interface DebateTermItem {
  text: string;
  category: "political" | "society" | "moral" | "philosophy" | "speaker" | "logic" | "format";
}

export const BANGLA_DEBATE_TERMS_MASTER: DebateTermItem[] = [
  // 🏛️ Political & Governance
  { text: "আইনের শাসন", category: "political" },
  { text: "সাংবিধানিক স্বাধিকার", category: "political" },
  { text: "ক্ষমতার পৃথকীকরণ", category: "political" },
  { text: "অবাধ ভোটাধিকার", category: "political" },
  { text: "আমলাতান্ত্রিক জবাবদিহিতা", category: "political" },
  { text: "রাজনৈতিক পরমতসহিষ্ণুতা", category: "political" },
  { text: "অর্থনৈতিক বিকেন্দ্রীকরণ", category: "political" },
  { text: "নাগরিক প্রতিরোধ", category: "political" },

  // 🌍 Societal Problems & Human Rights
  { text: "শিক্ষা বাণিজ্যিকীকরণ রোধ", category: "society" },
  { text: "মেধা পাচার সংকট", category: "society" },
  { text: "জলবায়ু সুবিচার", category: "society" },
  { text: "প্রান্তিক জনগোষ্ঠীর সুরক্ষা", category: "society" },
  { text: "শ্রমিকের ন্যায্য মজুরি", category: "society" },
  { text: "নারীর নিরাপত্তা ও সমতা", category: "society" },
  { text: "স্বাস্থ্যখাতের সিন্ডিকেট বিলোপ", category: "society" },
  { text: "ডিজিটাল বৈষম্য নিরসন", category: "society" },
  { text: "সামাজিক ন্যায়বিচার", category: "society" },

  // ⚖️ Moral & Ethical Philosophy
  { text: "উপযোগিতাবাদ বনাম নীতিশাস্ত্র", category: "moral" },
  { text: "মানবিক মর্যাদার অলঙ্ঘনীয়তা", category: "moral" },
  { text: "জৈব-নৈতিকতার সীমারেখা", category: "moral" },
  { text: "সংশোধনমূলক বিচারব্যবস্থা", category: "moral" },
  { text: "শরণার্থী আশ্রয়ের মানবিক দায়", category: "moral" },
  { text: "হুইসেলব্লোয়ার সুরক্ষা", category: "moral" },
  { text: "যুদ্ধের নৈতিক মানদণ্ড", category: "moral" },
  { text: "প্রজন্মগত নৈতিক দায়িত্ব", category: "moral" },

  // 💡 Ideology & Democratic Thought
  { text: "গণতান্ত্রিক সমাজতন্ত্র", category: "philosophy" },
  { text: "কল্যাণকামী রাষ্ট্রব্যবস্থা", category: "philosophy" },
  { text: "ধর্মনিরপেক্ষ বহুত্ববাদ", category: "philosophy" },
  { text: "কর্তৃত্ববাদের প্রতিরোধ", category: "philosophy" },
  { text: "টেকসই উন্নয়ন দর্শন", category: "philosophy" },
  { text: "উত্তর-ঔপনিবেশিক সাংস্কৃতিক মুক্তি", category: "philosophy" },
  { text: "মুক্তবুদ্ধির চর্চা", category: "philosophy" },
  { text: "চিন্তার বিপ্লবী অভিযাত্রা", category: "philosophy" },
  { text: "সত্যের অন্বেষণ", category: "philosophy" },
  { text: "ব্যক্তিস্বাতন্ত্র্য ও সামষ্টিক কল্যাণ", category: "philosophy" },

  // 🎙️ Parliamentary Roles & Debate Logic
  { text: "মাননীয় স্পিকার", category: "speaker" },
  { text: "পয়েন্ট অব ইনফরমেশন", category: "speaker" },
  { text: "যুক্তির সংঘাত", category: "logic" },
  { text: "তুলনামূলক বিশ্লেষণ", category: "logic" },
  { text: "বিকল্প প্রস্তাবনা", category: "logic" },
  { text: "কার্যকারণ সম্পর্ক", category: "logic" },
  { text: "যুক্তিখণ্ডন ও রিবার্টাল", category: "logic" },
  { text: "উইপ সামারি স্পিচ", category: "speaker" },
  { text: "অ্যাডজুডিকেশন কোর", category: "format" },
  { text: "প্রমাণের নীতিগত দায়ভার", category: "logic" },
  { text: "ফ্রমিং ও প্রত্যক্ষ সংঘর্ষ", category: "logic" },
  { text: "টিম বিল্ডার ড্রাফট", category: "format" },
  { text: "বিতর্ক সবার জন্য উন্মুক্ত", category: "philosophy" },
];

// 7 Non-Overlapping Structured Orbital Anchors around the Emblem (Reduced by 1 from 8)
// Symmetrically spaced: 4 on left flank, 3 on right flank
// Generous vertical and horizontal clearance so they NEVER collide with each other or the crest
interface OrbitSlot {
  id: number;
  labelPositionClass: string;
  animClass: string;
  evadeDir: { x: number; y: number };
}

const ORBIT_SLOTS: OrbitSlot[] = [
  // 4 on Left Flank (facing hero headline):
  // Slot 0: Upper-Top Left
  {
    id: 0,
    labelPositionClass: "top-1 left-0 sm:top-2 sm:left-1 lg:top-3 lg:-left-6",
    animClass: "animate-bangla-word-1",
    evadeDir: { x: -18, y: -10 },
  },
  // Slot 1: Mid-Upper Left
  {
    id: 1,
    labelPositionClass: "top-[27%] -left-2 sm:left-0 lg:-left-12 -translate-y-1/2",
    animClass: "animate-bangla-word-3",
    evadeDir: { x: -22, y: -4 },
  },
  // Slot 2: Mid-Lower Left
  {
    id: 2,
    labelPositionClass: "top-[58%] -left-2 sm:left-0 lg:-left-12 -translate-y-1/2",
    animClass: "animate-bangla-word-2",
    evadeDir: { x: -22, y: 4 },
  },
  // Slot 3: Bottom Left
  {
    id: 3,
    labelPositionClass: "bottom-1 left-0 sm:bottom-2 sm:left-1 lg:bottom-3 lg:-left-6",
    animClass: "animate-bangla-word-4",
    evadeDir: { x: -18, y: 12 },
  },

  // 3 on Right Flank (clean, uncluttered balance):
  // Slot 4: Top Right
  {
    id: 4,
    labelPositionClass: "top-2 right-0 sm:top-4 sm:right-1 lg:top-5 lg:-right-6",
    animClass: "animate-bangla-word-2",
    evadeDir: { x: 18, y: -10 },
  },
  // Slot 5: Mid Right (Centered vertically on right flank)
  {
    id: 5,
    labelPositionClass: "top-[48%] -right-2 sm:right-0 lg:-right-12 -translate-y-1/2",
    animClass: "animate-bangla-word-4",
    evadeDir: { x: 22, y: 0 },
  },
  // Slot 6: Bottom Right
  {
    id: 6,
    labelPositionClass: "bottom-2 right-0 sm:bottom-4 sm:right-1 lg:bottom-5 lg:-right-6",
    animClass: "animate-bangla-word-3",
    evadeDir: { x: 18, y: 12 },
  },
];

interface BangladeshWaterPortraitProps {
  className?: string;
  isCompactOnMobile?: boolean;
}

export default function BangladeshWaterPortrait({
  className = "",
  isCompactOnMobile = false,
}: BangladeshWaterPortraitProps) {
  const [slotIndices, setSlotIndices] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [poolCursor, setPoolCursor] = useState<number>(7);
  const [blurringSlot, setBlurringSlot] = useState<number | null>(null);

  const [slotEvasions, setSlotEvasions] = useState<Record<number, { x: number; y: number }>>({});
  const evadeTimersRef = useRef<Record<number, NodeJS.Timeout>>({});

  const cycleWordWithBlur = useCallback((slotIndex: number) => {
    haptics.selection();
    // 1. Enter blur phase (smooth optical blur dissolve)
    setBlurringSlot(slotIndex);

    setTimeout(() => {
      // 2. Switch word in background while blurred
      setPoolCursor((prevCursor) => {
        const nextTermIdx = prevCursor % BANGLA_DEBATE_TERMS_MASTER.length;
        setSlotIndices((prev) => {
          const updated = [...prev];
          updated[slotIndex] = nextTermIdx;
          return updated;
        });
        return prevCursor + 1;
      });

      // 3. Smooth optical de-blur back to crisp focus
      setTimeout(() => {
        setBlurringSlot(null);
      }, 50);
    }, 240);
  }, []);

  const cycleAllWordsWithBlur = useCallback(() => {
    haptics.medium();
    setBlurringSlot(-1);

    setTimeout(() => {
      setPoolCursor((prevCursor) => {
        const newIndices = ORBIT_SLOTS.map(
          (_, i) => (prevCursor + i) % BANGLA_DEBATE_TERMS_MASTER.length
        );
        setSlotIndices(newIndices);
        return prevCursor + ORBIT_SLOTS.length;
      });

      setTimeout(() => {
        setBlurringSlot(null);
      }, 60);
    }, 240);
  }, []);

  const handleWordEvadeAndCycle = useCallback((slotIndex: number) => {
    const slot = ORBIT_SLOTS[slotIndex];
    if (!slot) return;

    if (evadeTimersRef.current[slotIndex]) {
      clearTimeout(evadeTimersRef.current[slotIndex]);
    }

    setSlotEvasions((prev) => ({
      ...prev,
      [slotIndex]: { x: slot.evadeDir.x, y: slot.evadeDir.y },
    }));

    cycleWordWithBlur(slotIndex);

    evadeTimersRef.current[slotIndex] = setTimeout(() => {
      setSlotEvasions((prev) => ({
        ...prev,
        [slotIndex]: { x: 0, y: 0 },
      }));
    }, 750);
  }, [cycleWordWithBlur]);

  useEffect(() => {
    return () => {
      Object.values(evadeTimersRef.current).forEach((t) => clearTimeout(t));
    };
  }, []);

  return (
    <div
      className={`relative flex items-center justify-center select-none overflow-visible group/crest ${
        isCompactOnMobile
          ? "w-full max-w-[360px] sm:max-w-[420px] lg:max-w-[480px] min-h-[380px] sm:min-h-[440px] lg:min-h-[480px]"
          : "w-full min-h-[400px] sm:min-h-[460px] lg:min-h-[510px]"
      } ${className}`}
    >
      {/* ================================================================= */}
      {/* 1. SOFT AMBIENT AIRY GLOW (ULTRA LOW OPACITY, ZERO CONGESTION)     */}
      {/* ================================================================= */}
      <div
        className="absolute inset-0 pointer-events-none -z-10 flex items-center justify-center overflow-visible"
        aria-hidden="true"
      >
        <div className="absolute w-[300px] h-[300px] sm:w-[380px] sm:h-[380px] lg:w-[450px] lg:h-[450px] rounded-full bg-gradient-to-tr from-[#4374DA]/[0.05] via-[#96CCDE]/[0.06] to-[#293581]/[0.04] dark:from-[#4374DA]/[0.08] dark:via-[#96CCDE]/[0.06] dark:to-[#0D182E]/[0.08] blur-3xl opacity-60" />
      </div>

      {/* ================================================================= */}
      {/* 🌊 RADIATING CONCENTRIC WATER-RIPPLE WAVES EMANATING FROM BEHIND LOGO */}
      {/* Very low default opacity (barely visible), smoothly increases on hover, zero harsh borders */}
      {/* ================================================================= */}
      <div
        className="absolute inset-0 pointer-events-none flex items-center justify-center -z-10 overflow-visible opacity-[0.14] group-hover/crest:opacity-[0.38] transition-opacity duration-700 ease-out"
        aria-hidden="true"
      >
        {/* Soft Ambient Radiance Core Glow behind Crest */}
        <div className="absolute w-[220px] h-[220px] sm:w-[280px] sm:h-[280px] lg:w-[320px] lg:h-[320px] rounded-full bg-gradient-to-tr from-[#4374DA]/10 via-[#96CCDE]/15 to-[#006A4E]/10 blur-3xl pointer-events-none" />

        {/* Concentric Water Wave Circle 1: Originating directly behind logo (feathered hairline, no harsh borders) */}
        <div className="absolute w-[210px] h-[210px] sm:w-[270px] sm:h-[270px] lg:w-[320px] lg:h-[320px] rounded-full border border-[#4374DA]/25 dark:border-[#96CCDE]/30 animate-water-ripple-1 pointer-events-none" />

        {/* Concentric Water Wave Circle 2: Staggered outward expansion */}
        <div className="absolute w-[250px] h-[250px] sm:w-[320px] sm:h-[320px] lg:w-[380px] lg:h-[380px] rounded-full border border-[#96CCDE]/30 dark:border-[#96CCDE]/30 animate-water-ripple-2 pointer-events-none" />

        {/* Concentric Water Wave Circle 3: Resonating third wave */}
        <div className="absolute w-[290px] h-[290px] sm:w-[370px] sm:h-[370px] lg:w-[440px] lg:h-[440px] rounded-full border border-[#006A4E]/20 dark:border-[#96CCDE]/25 animate-water-ripple-3 pointer-events-none" />

        {/* Concentric Water Wave Circle 4: Outermost dissipating orbit */}
        <div className="absolute w-[340px] h-[340px] sm:w-[430px] sm:h-[430px] lg:w-[500px] lg:h-[500px] rounded-full border border-[#4374DA]/15 dark:border-[#96CCDE]/20 animate-water-ripple-4 pointer-events-none" />
      </div>

      {/* ================================================================= */}
      {/* 2. FAINT, DELICATE BACKGROUND ORBITS & THREADS (NOT TOO VISIBLE)   */}
      {/* ================================================================= */}
      <div
        className="absolute inset-0 pointer-events-none flex items-center justify-center -z-10 overflow-visible"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 540 540"
          fill="none"
          className="w-[340px] sm:w-[430px] lg:w-[500px] h-[340px] sm:h-[430px] lg:h-[500px] text-[#4374DA]/[0.045] dark:text-[#96CCDE]/[0.055] transition-all duration-700"
        >
          {/* Subtle Outer Concentric Ring */}
          <circle cx="270" cy="270" r="235" stroke="currentColor" strokeWidth="0.5" strokeDasharray="4 8" opacity="0.4" />

          {/* Primary Orbital Guide Ring */}
          <circle cx="270" cy="270" r="195" stroke="currentColor" strokeWidth="0.65" opacity="0.55" />

          {/* Inner Accent Ring */}
          <circle cx="270" cy="270" r="150" stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 5" opacity="0.35" />

          {/* Whispering Crosshair Guides */}
          <line x1="270" y1="35" x2="270" y2="505" stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 8" opacity="0.25" />
          <line x1="35" y1="270" x2="505" y2="270" stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 8" opacity="0.25" />

          {/* Subtle Coordinate Ticks */}
          <circle cx="270" cy="75" r="1.5" fill="currentColor" opacity="0.4" />
          <circle cx="270" cy="465" r="1.5" fill="currentColor" opacity="0.4" />
          <circle cx="75" cy="270" r="1.5" fill="currentColor" opacity="0.4" />
          <circle cx="465" cy="270" r="1.5" fill="currentColor" opacity="0.4" />

          {/* Suta Filament Thread Sweeping Behind Emblem */}
          <path
            d="M 50 380 C 160 360, 220 200, 320 230 C 420 260, 480 180, 520 120"
            stroke="currentColor"
            strokeWidth="0.75"
            strokeDasharray="6 8"
            opacity="0.45"
          />
        </svg>
      </div>

      {/* ================================================================= */}
      {/* 3. 7 ELEVATED BENGALI DEBATE WORD CAPSULES (BESPOKE WORD WORKS)    */}
      {/* ================================================================= */}
      {ORBIT_SLOTS.map((slot, idx) => {
        const poolIdx = slotIndices[idx] ?? idx;
        const item = BANGLA_DEBATE_TERMS_MASTER[poolIdx % BANGLA_DEBATE_TERMS_MASTER.length];
        const isBlurring = blurringSlot === idx || blurringSlot === -1;
        const evasion = slotEvasions[idx] || { x: 0, y: 0 };
        const hasEvaded = evasion.x !== 0 || evasion.y !== 0;

        return (
          <button
            key={slot.id}
            type="button"
            data-haptic="selection"
            onClick={() => cycleWordWithBlur(idx)}
            onMouseEnter={() => handleWordEvadeAndCycle(idx)}
            aria-label={`Debate term: ${item.text}`}
            style={{
              transform: `translate3d(${evasion.x}px, ${evasion.y}px, 0)`,
            }}
            className={`absolute ${slot.labelPositionClass} ${slot.animClass} z-20 group/capsule
              px-3.5 sm:px-4 py-1 sm:py-1.5 rounded-full font-editorial-bn text-xs sm:text-[13px] lg:text-[13.5px] font-bold tracking-wide
              bg-white/94 dark:bg-[#071326]/92 backdrop-blur-md
              border border-slate-200/90 dark:border-white/18
              text-[#0B2545] dark:text-[#E0F2FE]
              hover:text-[#4374DA] dark:hover:text-[#96CCDE]
              hover:border-[#4374DA]/60 dark:hover:border-[#96CCDE]/50
              hover:bg-white dark:hover:bg-[#0B1E3B]
              shadow-[0_2px_12px_rgba(11,37,69,0.07)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.55)]
              hover:shadow-[0_4px_18px_rgba(67,116,218,0.20)]
              transition-[filter,opacity,transform,box-shadow,border-color,color,background-color] duration-300 ease-out
              cursor-pointer focus:outline-none whitespace-nowrap select-none active:scale-95
              inline-flex items-center justify-center text-center
              ${
                isBlurring
                  ? "opacity-30 filter blur-[9px] scale-[0.94] pointer-events-none"
                  : hasEvaded
                  ? "opacity-100 scale-105 filter blur-0 text-[#4374DA] dark:text-[#96CCDE] border-[#4374DA]"
                  : "opacity-95 filter blur-0"
              }`}
          >
            <span>{item.text}</span>
          </button>
        );
      })}

      {/* ================================================================= */}
      {/* 4. OFFICIAL INDEPENDENT BDS BRAND CREST (CENTERPIECE AT Z-30)     */}
      {/* ================================================================= */}
      <button
        type="button"
        data-haptic="medium"
        onClick={cycleAllWordsWithBlur}
        aria-label="Bangladesh Debaters Society Emblem - Click to cycle debate vocabulary"
        className="animate-hero-logo-float transition-transform duration-500 hover:scale-[1.03] active:scale-[0.97] flex flex-col items-center justify-center overflow-visible p-1 sm:p-2 relative z-30 cursor-pointer focus:outline-none group/emblem"
      >
        <BDSBrandLogo
          className="w-52 h-52 sm:w-72 sm:h-72 md:w-80 md:h-80 lg:w-[390px] lg:h-[390px] xl:w-[430px] xl:h-[430px]"
          size={430}
          variant="full"
          priority
        />

        {/* Ambient Hover Ring around Crest */}
        <span className="absolute inset-0 rounded-full border border-[#4374DA]/0 group-hover/emblem:border-[#4374DA]/20 dark:group-hover/emblem:border-[#96CCDE]/20 transition-all duration-500 pointer-events-none scale-105" />
      </button>
    </div>
  );
}
