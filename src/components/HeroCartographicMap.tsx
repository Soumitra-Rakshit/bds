"use client";

import React from "react";
import { BANGLADESH_DIVISIONS } from "@/components/BangladeshDivisionalMap";

/**
 * Bangladesh Debaters Society (BDS)
 * Hero Section Pure Cartographic Bangladesh Map Artwork
 *
 * Single responsive SVG container shared across Mobile, Tablet, and Desktop viewports
 * (dynamically loaded client-side to keep SSR HTML small and clean).
 */
const DIVISION_PINS = [
  { id: "Dhaka", x: 710, y: 1150 },
  { id: "Chattogram", x: 1140, y: 1580 },
  { id: "Rajshahi", x: 260, y: 780 },
  { id: "Khulna", x: 380, y: 1360 },
  { id: "Sylhet", x: 1180, y: 760 },
  { id: "Barishal", x: 720, y: 1520 },
  { id: "Rangpur", x: 280, y: 330 },
  { id: "Mymensingh", x: 740, y: 670 },
];

function HeroCartographicMap() {
  return (
    <div
      aria-hidden="true"
      className="absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 lg:left-0 xl:left-4 lg:translate-x-0 w-[320px] sm:w-[440px] md:w-[540px] xl:w-[640px] h-[400px] sm:h-[520px] md:h-[640px] lg:h-[600px] xl:h-[680px] pointer-events-none select-none overflow-hidden opacity-[0.035] dark:opacity-[0.045] lg:opacity-[0.04] lg:dark:opacity-[0.05] transition-opacity duration-700 z-0 [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_85%)] [-webkit-mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_85%)] lg:[mask-image:radial-gradient(ellipse_at_45%_50%,black_30%,transparent_80%)] lg:[-webkit-mask-image:radial-gradient(ellipse_at_45%_50%,black_30%,transparent_80%)]"
    >
      <svg
        viewBox="0 0 1550.242 2149.604"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full object-contain text-[#0B2545] dark:text-[#96CCDE] -rotate-[2deg] lg:-rotate-[3deg]"
      >
        {/* Subtle Coordinate Axis Guides (Desktop) */}
        <g className="hidden lg:block opacity-[0.20]">
          <line x1="80" y1="1220" x2="1470" y2="1220" stroke="currentColor" strokeWidth="0.7" strokeDasharray="6 10" />
          <line x1="710" y1="180" x2="710" y2="1980" stroke="currentColor" strokeWidth="0.7" strokeDasharray="6 10" />
        </g>

        {/* Authentic 8 Divisions Map Silhouette */}
        <g>
          {BANGLADESH_DIVISIONS.map((div) => (
            <path
              key={div.id}
              d={div.d}
              stroke="currentColor"
              strokeWidth="1.1"
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="currentColor"
              fillOpacity="0.015"
            />
          ))}
        </g>

        {/* Living River Lifelines */}
        <g className="text-[#4374DA] dark:text-[#96CCDE] opacity-[0.35] lg:opacity-40">
          {/* Padma River (পদ্মা) */}
          <path
            d="M 100 740 C 260 760, 420 840, 560 960 C 660 1050, 720 1140, 780 1280"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeDasharray="8 8"
            fill="none"
            className="animate-bds-flow-line"
          />
          {/* Jamuna & Brahmaputra River (যমুনা) */}
          <path
            d="M 400 100 C 420 300, 440 500, 480 700 C 520 860, 600 980, 720 1140"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeDasharray="8 8"
            fill="none"
            className="animate-bds-flow-line"
          />
          {/* Meghna River Estuary (মেঘনা) */}
          <path
            d="M 1140 720 C 1000 860, 900 1040, 840 1240 C 780 1460, 810 1680, 830 1920"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeDasharray="8 8"
            fill="none"
            className="animate-bds-flow-line"
          />
          {/* Karnaphuli River (কর্ণফুলী) */}
          <path
            d="M 1240 1440 C 1180 1520, 1140 1600, 1100 1660"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeDasharray="6 6"
            fill="none"
            className="animate-bds-flow-line"
          />
        </g>

        {/* 8 Divisional Pinpoint Nodes */}
        {DIVISION_PINS.map((b) => (
          <g key={`pin-${b.id}`} transform={`translate(${b.x}, ${b.y})`}>
            <circle
              cx="0"
              cy="0"
              r="10"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.7"
              className="animate-bds-map-beacon opacity-35 text-[#4374DA] dark:text-[#96CCDE]"
            />
            <circle cx="0" cy="0" r="2.6" fill="currentColor" opacity="0.5" />
          </g>
        ))}
      </svg>
    </div>
  );
}

export default React.memo(HeroCartographicMap);
