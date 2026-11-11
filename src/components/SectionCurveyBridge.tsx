"use client";

import React, { useId } from "react";

interface SectionCurveyBridgeProps {
  title: string;
  theme?: "blue" | "green";
  className?: string;
}

export default function SectionCurveyBridge({
  title,
  theme = "blue",
  className = "",
}: SectionCurveyBridgeProps) {
  const rawId = useId();
  const gradId = rawId.replace(/[:]/g, "");

  const colorClass =
    theme === "green"
      ? "text-[#006A4E]/30 dark:text-[#96CCDE]/35"
      : "text-[#4374DA]/30 dark:text-[#96CCDE]/35";

  return (
    <div
      className={`relative py-2 flex items-center justify-center pointer-events-none select-none -my-2 sm:-my-3 ${className}`}
      aria-hidden="true"
    >
      <div className="w-full max-w-4xl h-10 relative flex items-center justify-center">
        <svg
          className={`w-full h-10 ${colorClass}`}
          viewBox="0 0 800 40"
          fill="none"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id={`gradL_${gradId}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
              <stop offset="25%" stopColor="currentColor" stopOpacity="0.45" />
              <stop offset="75%" stopColor="currentColor" stopOpacity="0.9" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.2" />
            </linearGradient>

            <linearGradient id={`gradR_${gradId}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.2" />
              <stop offset="25%" stopColor="currentColor" stopOpacity="0.9" />
              <stop offset="75%" stopColor="currentColor" stopOpacity="0.45" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* ============================================================== */}
          {/* LEFT CURVEY DESIGN WING: Serpentine Rivers & Echoing Harmonics */}
          {/* ============================================================== */}
          {/* Primary S-Curve Wave Line */}
          <path
            d="M 25 20 C 75 34, 130 6, 190 24 C 235 36, 275 14, 320 20"
            stroke={`url(#gradL_${gradId})`}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          {/* Secondary Echoing Harmonic Filament (Curved Dashed Accent) */}
          <path
            d="M 55 20 C 105 8, 160 32, 220 14 C 265 4, 295 28, 320 20"
            stroke={`url(#gradL_${gradId})`}
            strokeWidth="0.75"
            strokeDasharray="4 5"
            opacity="0.6"
            strokeLinecap="round"
          />
          {/* Left Decorative Terminal Loop */}
          <circle cx="25" cy="20" r="2.5" fill="currentColor" opacity="0.6" />
          <circle cx="25" cy="20" r="5.5" stroke="currentColor" strokeWidth="0.6" opacity="0.3" />

          {/* ============================================================== */}
          {/* RIGHT CURVEY DESIGN WING: Serpentine Rivers & Echoing Harmonics*/}
          {/* ============================================================== */}
          {/* Primary S-Curve Wave Line */}
          <path
            d="M 480 20 C 525 14, 565 36, 610 24 C 670 6, 725 34, 775 20"
            stroke={`url(#gradR_${gradId})`}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          {/* Secondary Echoing Harmonic Filament (Curved Dashed Accent) */}
          <path
            d="M 480 20 C 505 28, 535 4, 580 14 C 640 32, 695 8, 745 20"
            stroke={`url(#gradR_${gradId})`}
            strokeWidth="0.75"
            strokeDasharray="4 5"
            opacity="0.6"
            strokeLinecap="round"
          />
          {/* Right Decorative Terminal Loop */}
          <circle cx="775" cy="20" r="2.5" fill="currentColor" opacity="0.6" />
          <circle cx="775" cy="20" r="5.5" stroke="currentColor" strokeWidth="0.6" opacity="0.3" />
        </svg>

        {/* Central Dignified Architectural Title Capsule Box */}
        <span className="absolute px-3.5 sm:px-4 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-sans font-bold tracking-wider uppercase text-[#0B2545]/85 dark:text-[#96CCDE] bg-white/95 dark:bg-[#071326]/95 border border-slate-200/90 dark:border-white/15 backdrop-blur-md shadow-xs z-10 transition-colors">
          {title}
        </span>
      </div>
    </div>
  );
}
