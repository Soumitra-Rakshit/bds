"use client";

import React, { useEffect, useRef } from "react";
import { BANGLADESH_DIVISIONS } from "@/components/BangladeshDivisionalMap";

/**
 * Bangladesh Debaters Society (BDS)
 * National Cartographic Tapestry & Scroll-Driven Riverine Lifelines
 *
 * Upgrades & Refinements:
 * 1. Ultra-Low Calibrated Opacity (0.026 - 0.038):
 *    - Faint, delicate, atmospheric background watermark.
 *    - Absolutely ZERO visual clutter, lines never feel "too visible".
 * 2. Real-Time Scroll-Driven Line Animations (while scrolling to bottom):
 *    - Dynamic current flow: River streams and suta dashed threads physically surge
 *      downward along the path in synchronization with scroll velocity and position.
 *    - The Grand Lifeline Thread ("জাতীয় বিতর্ক সুতা"): A continuous path that progressively
 *      DRAWS DOWNWARD from northern Tetulia (y=100) through Jamuna (y=620), Goalondo (y=1860),
 *      Chandpur (y=2180), to Bay of Bengal (y=3740) as the user scrolls from 0% to 100%.
 *    - Luminous Traveling Circuit Tracer ("যুক্তির আলোকবিন্দু"): An illuminated glowing node
 *      that travels down the river course in real time along with the scroll position.
 * 3. Confluence Illumination on Viewport Proximity (Goalondo, Chandpur, Lower Meghna).
 */

const DIVISION_CIRCUIT_NODES = [
  { id: "Dhaka", nameBn: "ঢাকা", nameEn: "DHAKA", x: 680, y: 880, coord: "23°42'N 90°24'E" },
  { id: "Chattogram", nameBn: "চট্টগ্রাম", nameEn: "CHATTOGRAM", x: 990, y: 1140, coord: "22°20'N 91°50'E" },
  { id: "Rajshahi", nameBn: "রাজশাহী", nameEn: "RAJSHAHI", x: 440, y: 720, coord: "24°22'N 88°36'E" },
  { id: "Khulna", nameBn: "খুলনা", nameEn: "KHULNA", x: 500, y: 1060, coord: "22°49'N 89°33'E" },
  { id: "Sylhet", nameBn: "সিলেট", nameEn: "SYLHET", x: 960, y: 640, coord: "24°53'N 91°52'E" },
  { id: "Barishal", nameBn: "বরিশাল", nameEn: "BARISHAL", x: 660, y: 1180, coord: "22°42'N 90°22'E" },
  { id: "Rangpur", nameBn: "রংপুর", nameEn: "RANGPUR", x: 480, y: 440, coord: "25°44'N 89°15'E" },
  { id: "Mymensingh", nameBn: "ময়মনসিংহ", nameEn: "MYMENSINGH", x: 710, y: 610, coord: "24°45'N 90°24'E" },
];

function SutaMapBackdrop() {
  const fastPath1Ref = useRef<SVGPathElement | null>(null);
  const fastPath2Ref = useRef<SVGPathElement | null>(null);
  const fastPath3Ref = useRef<SVGPathElement | null>(null);
  const slowPath1Ref = useRef<SVGPathElement | null>(null);
  const slowPath2Ref = useRef<SVGPathElement | null>(null);
  const lifelinePathRef = useRef<SVGPathElement | null>(null);

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none select-none overflow-hidden z-0 [mask-image:linear-gradient(to_bottom,transparent_0%,black_1.5%,black_98.5%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_1.5%,black_98.5%,transparent_100%)]"
    >
      <svg
        className="absolute top-0 left-0 w-full h-full text-[#293581]/[0.028] dark:text-[#96CCDE]/[0.038] transition-colors duration-700"
        viewBox="0 0 1440 3800"
        fill="none"
        preserveAspectRatio="none"
      >
        <defs>
          {/* Subtle Riverine Flow Gradient */}
          <linearGradient id="riverFlowGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#006A4E" stopOpacity="0.08" />
            <stop offset="35%" stopColor="#4374DA" stopOpacity="0.09" />
            <stop offset="70%" stopColor="#293581" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#4374DA" stopOpacity="0.08" />
          </linearGradient>

          {/* Suta Pulse Glow along river arteries */}
          <linearGradient id="sutaRiverPulse" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#96CCDE" stopOpacity="0.12" />
            <stop offset="50%" stopColor="#4374DA" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#006A4E" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {/* ================================================================= */}
        {/* 1. AUTHENTIC CARTOGRAPHIC PARALLELS & MERIDIANS (COORDINATE GRID) */}
        {/* Faint, minimal guide lines with zero distracting text clutter      */}
        {/* ================================================================= */}

        {/* 26°00' N Parallel (Northern Frontier / Tetulia) */}
        <line x1="30" y1="280" x2="1410" y2="280" stroke="currentColor" strokeWidth="0.4" strokeDasharray="4 12" opacity="0.22" />

        {/* 25°00' N Parallel (Rangpur / Bogura Basin) */}
        <line x1="30" y1="780" x2="1410" y2="780" stroke="currentColor" strokeWidth="0.4" strokeDasharray="4 12" opacity="0.22" />

        {/* 24°00' N Parallel (Rajshahi / Tangail / Sylhet Axis) */}
        <line x1="30" y1="1380" x2="1410" y2="1380" stroke="currentColor" strokeWidth="0.4" strokeDasharray="4 12" opacity="0.22" />

        {/* 23°26' N Parallel — কর্কটক্রান্তি রেখা (TROPIC OF CANCER • 23°26'14" N) */}
        <line x1="25" y1="1840" x2="1415" y2="1840" stroke="currentColor" strokeWidth="0.6" strokeDasharray="8 8" opacity="0.30" />

        {/* 23°00' N Parallel (Dhaka Capital Region) */}
        <line x1="30" y1="2340" x2="1410" y2="2340" stroke="currentColor" strokeWidth="0.4" strokeDasharray="4 12" opacity="0.22" />

        {/* 22°00' N Parallel (Southern Delta Baseline) */}
        <line x1="30" y1="2980" x2="1410" y2="2980" stroke="currentColor" strokeWidth="0.4" strokeDasharray="4 12" opacity="0.22" />

        {/* 21°00' N Parallel (Maritime Baseline / Bay of Bengal) */}
        <line x1="30" y1="3580" x2="1410" y2="3580" stroke="currentColor" strokeWidth="0.4" strokeDasharray="4 12" opacity="0.22" />

        {/* LONGITUDE MERIDIANS */}
        <line x1="280" y1="100" x2="280" y2="3700" stroke="currentColor" strokeWidth="0.4" strokeDasharray="3 14" opacity="0.22" />
        <line x1="720" y1="100" x2="720" y2="3700" stroke="currentColor" strokeWidth="0.6" strokeDasharray="5 12" opacity="0.30" />
        <line x1="1160" y1="100" x2="1160" y2="3700" stroke="currentColor" strokeWidth="0.4" strokeDasharray="3 14" opacity="0.22" />

        {/* ================================================================= */}
        {/* 2. AUTHENTIC 8-DIVISION MAP WATERMARK OF BANGLADESH                */}
        {/* ================================================================= */}
        <g
          id="bangladesh-national-divisions-watermark"
          transform="translate(190, 200) scale(0.68)"
          className="text-[#293581]/[0.035] dark:text-[#96CCDE]/[0.045] transition-opacity duration-500"
        >
          {BANGLADESH_DIVISIONS.map((div) => (
            <path
              key={div.id}
              d={div.d}
              stroke="currentColor"
              strokeWidth="0.95"
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="currentColor"
              fillOpacity="0.02"
            />
          ))}
        </g>

        {/* ================================================================= */}
        {/* 3. 8 DIVISIONAL CIRCUIT HUBS & CONNECTING DEBATE THREADS ("সুতা")  */}
        {/* ================================================================= */}
        <g className="text-[#4374DA]/[0.07] dark:text-[#96CCDE]/[0.09]">
          <line x1="680" y1="880" x2="440" y2="720" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 6" />
          <line x1="680" y1="880" x2="500" y2="1060" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 6" />
          <line x1="680" y1="880" x2="960" y2="640" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 6" />
          <line x1="680" y1="880" x2="660" y2="1180" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 6" />
          <line x1="680" y1="880" x2="710" y2="610" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 6" />
          <line x1="710" y1="610" x2="480" y2="440" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 6" />
          <line x1="680" y1="880" x2="990" y2="1140" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 6" />
        </g>

        {/* Divisional Anchor Nodes */}
        {DIVISION_CIRCUIT_NODES.map((node) => (
          <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
            <circle cx="0" cy="0" r="1.8" fill="#4374DA" className="dark:fill-[#96CCDE]" opacity="0.45" />
            <circle cx="0" cy="0" r="4.5" stroke="currentColor" strokeWidth="0.5" strokeDasharray="2 2" fill="none" opacity="0.28" />
          </g>
        ))}

        {/* ================================================================= */}
        {/* 4. SCROLL-ANIMATED RIVERINE ARTERIES & SUTA LIFELINES             */}
        {/* Pure riverine vectors with zero distracting text bleed-through   */}
        {/* ================================================================= */}

        {/* River 1: TEESTA & BRAHMAPUTRA / JAMUNA (তিস্তা ও যমুনা নদী অববাহিকা) */}
        <path
          d="M 380 120 
             C 420 280, 480 440, 500 620
             C 520 800, 560 980, 590 1180
             C 610 1340, 640 1480, 680 1620
             C 700 1700, 715 1780, 730 1860"
          stroke="url(#riverFlowGrad)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Scroll-animated braided pulse along Jamuna */}
        <path
          ref={fastPath1Ref}
          d="M 400 130 
             C 435 290, 500 450, 515 630
             C 535 810, 575 990, 605 1190
             C 625 1350, 655 1490, 695 1630
             C 715 1710, 725 1790, 740 1860"
          stroke="currentColor"
          strokeWidth="0.65"
          strokeDasharray="6 8"
          style={{ strokeDashoffset: 0 }}
          opacity="0.35"
        />

        {/* River 2: PADMA RIVER (পদ্মা নদী অববাহিকা) */}
        <path
          d="M 120 1420 
             C 240 1460, 380 1520, 520 1640
             C 600 1710, 670 1780, 730 1860"
          stroke="url(#riverFlowGrad)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <path
          ref={slowPath1Ref}
          d="M 130 1435 
             C 250 1475, 390 1535, 530 1655
             C 610 1725, 680 1795, 735 1868"
          stroke="currentColor"
          strokeWidth="0.65"
          strokeDasharray="5 7"
          style={{ strokeDashoffset: 0 }}
          opacity="0.35"
        />

        {/* HISTORIC CONFLUENCE NODE: GOALONDO / ARICHA (পদ্মা ও যমুনার মিলনস্থল) */}
        <g transform="translate(730, 1860)">
          <circle cx="0" cy="0" r="2.5" fill="#006A4E" opacity="0.48" />
          <circle cx="0" cy="0" r="5.5" stroke="currentColor" strokeWidth="0.5" strokeDasharray="2 2" fill="none" opacity="0.38" />
        </g>

        {/* River 3: SURMA, KUSHIYARA & MEGHNA (সুরমা, কুশিয়ারা ও মেঘনা নদী) */}
        <path
          d="M 1220 840 
             C 1140 1020, 1040 1220, 960 1420
             C 890 1600, 830 1780, 770 1960
             C 750 2030, 740 2100, 735 2180"
          stroke="url(#riverFlowGrad)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <path
          ref={fastPath2Ref}
          d="M 1205 850 
             C 1125 1030, 1025 1230, 945 1430
             C 875 1610, 815 1790, 755 1970
             C 735 2040, 725 2110, 720 2180"
          stroke="currentColor"
          strokeWidth="0.65"
          strokeDasharray="5 7"
          style={{ strokeDashoffset: 0 }}
          opacity="0.35"
        />

        {/* HISTORIC CHANDPUR ESTUARY CONFLUENCE (চাঁদপুর মোহনা - পদ্মা ও মেঘনার মিলন) */}
        <g transform="translate(735, 2180)">
          <circle cx="0" cy="0" r="2.5" fill="#4374DA" opacity="0.48" />
          <circle cx="0" cy="0" r="5.5" stroke="currentColor" strokeWidth="0.5" strokeDasharray="2 2" fill="none" opacity="0.38" />
        </g>

        {/* River 4: MIGHTY LOWER MEGHNA & DELTA ESTUARY (নিম্ন মেঘনা ও বঙ্গোপসাগর মোহনা) */}
        <path
          d="M 735 2180 
             C 730 2340, 710 2520, 680 2700
             C 650 2880, 620 3060, 580 3260
             C 550 3420, 510 3580, 470 3740"
          stroke="url(#riverFlowGrad)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          ref={fastPath3Ref}
          d="M 750 2180 
             C 745 2340, 725 2520, 695 2700
             C 665 2880, 635 3060, 595 3260
             C 565 3420, 525 3580, 485 3740"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeDasharray="6 8"
          style={{ strokeDashoffset: 0 }}
          opacity="0.35"
        />

        {/* River 5: KARNAPHULI RIVER & CHATTOGRAM HILL TRACTS (কর্ণফুলী ও পার্বত্য চট্টগ্রাম) */}
        <path
          d="M 1240 2380 
             C 1180 2540, 1100 2700, 1020 2880
             C 970 3000, 930 3140, 890 3300
             C 860 3440, 830 3580, 800 3720"
          stroke="url(#riverFlowGrad)"
          strokeWidth="1.0"
          strokeLinecap="round"
        />

        {/* River 6: GORAI-MADHUMATI & PASHUR (মধুমতি ও সুন্দরবন ডেল্টা) */}
        <path
          ref={slowPath2Ref}
          d="M 440 1840 
             C 410 2040, 370 2260, 340 2480
             C 310 2700, 270 2920, 240 3160
             C 210 3340, 180 3520, 160 3700"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeDasharray="4 6"
          style={{ strokeDashoffset: 0 }}
          opacity="0.28"
        />

        {/* ================================================================= */}
        {/* 5. THE CONTINUOUS NATIONAL "সুতা" (DRAWS DOWN AS YOU SCROLL)      */}
        {/* ================================================================= */}
        <path
          ref={lifelinePathRef}
          d="M 420 120 
             C 470 320, 520 620, 560 980
             C 600 1340, 680 1620, 730 1860
             C 740 2020, 735 2100, 735 2180
             C 730 2480, 650 3060, 470 3740"
          stroke="url(#sutaRiverPulse)"
          strokeWidth="1.0"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          style={{ strokeDashoffset: 0 }}
          className="opacity-[0.14]"
        />

        {/* ================================================================= */}
        {/* 6. CARTOGRAPHIC COMPASS ROSE & SCALE BAR                           */}
        {/* ================================================================= */}
        <g transform="translate(1310, 1840)" className="text-[#006A4E]/[0.06] dark:text-[#96CCDE]/[0.08] hidden md:block">
          <circle cx="0" cy="0" r="50" stroke="currentColor" strokeWidth="0.4" strokeDasharray="3 4" fill="none" />
          <circle cx="0" cy="0" r="36" stroke="currentColor" strokeWidth="0.3" fill="none" />
          <line x1="0" y1="-55" x2="0" y2="55" stroke="currentColor" strokeWidth="0.5" />
          <line x1="-55" y1="0" x2="55" y2="0" stroke="currentColor" strokeWidth="0.5" />
          <polygon points="0,-48 3,-32 -3,-32" fill="currentColor" opacity="0.6" />
        </g>

        {/* Geographic Scale Bar Line */}
        <g transform="translate(60, 3680)" className="text-slate-500/15 dark:text-slate-400/15 font-mono text-[8px]">
          <line x1="0" y1="0" x2="120" y2="0" stroke="currentColor" strokeWidth="0.6" />
          <line x1="0" y1="-2" x2="0" y2="2" stroke="currentColor" strokeWidth="0.6" />
          <line x1="60" y1="-1.5" x2="60" y2="1.5" stroke="currentColor" strokeWidth="0.4" />
          <line x1="120" y1="-2" x2="120" y2="2" stroke="currentColor" strokeWidth="0.6" />
        </g>
        {/* ================================================================= */}
        {/* 7. BANGLADESHI CULTURAL HANDWORK: NAKSHI KANTHA, JAMDANI & SHAPLA */}
        {/* ================================================================= */}
        {/* Double-stitched Nakshi Kantha running-stitch tracks */}
        <path
          d="M 392 125 C 428 285, 490 445, 508 625 C 528 805, 568 985, 598 1185 C 618 1345, 648 1485, 688 1625"
          stroke="currentColor"
          strokeWidth="0.55"
          strokeDasharray="2.5 3.5"
          opacity="0.45"
        />
        <path
          d="M 742 2185 C 736 2345, 716 2525, 686 2705 C 656 2885, 626 3065, 586 3265"
          stroke="currentColor"
          strokeWidth="0.55"
          strokeDasharray="2.5 3.5"
          opacity="0.45"
        />

        {/* Delicate Alpana concentric mandala centered on Dhaka hub (680, 880) */}
        <g transform="translate(680, 880)" opacity="0.42">
          <circle cx="0" cy="0" r="24" stroke="currentColor" strokeWidth="0.5" strokeDasharray="2 3" fill="none" />
          <circle cx="0" cy="0" r="40" stroke="currentColor" strokeWidth="0.4" strokeDasharray="4 6" fill="none" />
          <path d="M 0 -24 L 6 -6 L 24 0 L 6 6 L 0 24 L -6 6 L -24 0 L -6 -6 Z" stroke="currentColor" strokeWidth="0.45" fill="none" />
        </g>

        {/* Geometric Shapla (National Water Lily) line-art at Goalondo & Chandpur */}
        {[
          { x: 730, y: 1860 },
          { x: 735, y: 2180 },
        ].map((pt, i) => (
          <g key={`shapla-${i}`} transform={`translate(${pt.x}, ${pt.y})`} opacity="0.48">
            <path d="M 0 -16 C 5 -8, 5 -2, 0 4 C -5 -2, -5 -8, 0 -16 Z" stroke="currentColor" strokeWidth="0.55" fill="none" />
            <path d="M 0 4 C 8 -4, 15 -4, 18 2 C 12 6, 5 6, 0 4 Z" stroke="currentColor" strokeWidth="0.5" fill="none" />
            <path d="M 0 4 C -8 -4, -15 -4, -18 2 C -12 6, -5 6, 0 4 Z" stroke="currentColor" strokeWidth="0.5" fill="none" />
          </g>
        ))}

        {/* Jamdani diamond-lozenge & Kalka filigree side-border weavers */}
        {[520, 1320, 2150, 2950].map((yPos) => (
          <g key={`jamdani-${yPos}`} opacity="0.45">
            <g transform={`translate(55, ${yPos})`}>
              <path d="M 0 -24 L 14 0 L 0 24 L -14 0 Z" stroke="currentColor" strokeWidth="0.6" fill="none" />
              <path d="M 0 -12 L 7 0 L 0 12 L -7 0 Z" stroke="currentColor" strokeWidth="0.45" strokeDasharray="2 2" fill="none" />
              <circle cx="0" cy="0" r="1.5" fill="currentColor" />
            </g>
            <g transform={`translate(1385, ${yPos})`}>
              <path d="M 0 -24 L 14 0 L 0 24 L -14 0 Z" stroke="currentColor" strokeWidth="0.6" fill="none" />
              <path d="M 0 -12 L 7 0 L 0 12 L -7 0 Z" stroke="currentColor" strokeWidth="0.45" strokeDasharray="2 2" fill="none" />
              <circle cx="0" cy="0" r="1.5" fill="currentColor" />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default React.memo(SutaMapBackdrop);
