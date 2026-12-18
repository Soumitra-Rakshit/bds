"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { haptics } from "@/lib/haptics";

interface SectionCurveyBridgeProps {
  title: string;
  subtitle?: string;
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
  const containerRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsDesktop(window.innerWidth >= 1024);
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      setRevealed(true);
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -2% 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const colorClass =
    theme === "green"
      ? "text-[#006A4E]/[0.14] dark:text-[#96CCDE]/[0.16]"
      : "text-[#4374DA]/[0.14] dark:text-[#96CCDE]/[0.16]";

  const ringBorderClass =
    theme === "green"
      ? "border-[#006A4E]/30 dark:border-[#96CCDE]/30 hover:border-[#006A4E]/60 dark:hover:border-[#96CCDE]/60"
      : "border-[#4374DA]/30 dark:border-[#96CCDE]/30 hover:border-[#4374DA]/60 dark:hover:border-[#96CCDE]/60";

  const handleBridgeClick = () => {
    haptics.light();
    const nextSection = containerRef.current?.nextElementSibling as HTMLElement | null;
    if (nextSection) {
      nextSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative py-2 sm:py-3 mb-2 sm:mb-3 flex items-center justify-center select-none ${className}`}
    >
      <div className="w-full max-w-4xl h-12 relative flex items-center justify-center">
        {/* Serpentine Riverine & Suta Connecting Wings */}
        <svg
          className={`w-full h-12 pointer-events-none ${colorClass}`}
          viewBox="0 0 800 48"
          fill="none"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`gradL_${gradId}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
              <stop offset="25%" stopColor="currentColor" stopOpacity="0.5" />
              <stop offset="75%" stopColor="currentColor" stopOpacity="0.95" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.28" />
            </linearGradient>

            <linearGradient id={`gradR_${gradId}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
              <stop offset="25%" stopColor="currentColor" stopOpacity="0.95" />
              <stop offset="75%" stopColor="currentColor" stopOpacity="0.5" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* LEFT SERPENTINE WING */}
          <path
            id={`pathL_${gradId}`}
            d="M 25 24 C 75 38, 130 10, 190 28 C 235 40, 275 18, 305 24"
            stroke={`url(#gradL_${gradId})`}
            strokeWidth="1.4"
            strokeLinecap="round"
            pathLength={1}
            style={{
              strokeDasharray: 1,
              strokeDashoffset: revealed ? 0 : 1,
              transition: "stroke-dashoffset 850ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
          <path
            d="M 55 24 C 105 12, 160 36, 220 18 C 265 8, 295 32, 305 24"
            stroke={`url(#gradL_${gradId})`}
            strokeWidth="0.85"
            strokeDasharray="4 6"
            opacity={revealed ? 0.28 : 0}
            strokeLinecap="round"
            className="animate-pillar-flow transition-opacity duration-700"
          />
          {/* Traveling Luminous Tracer Bead (Left -> Center) */}
          {revealed && isDesktop && (
            <circle r="1.8" fill="currentColor" opacity="0.28">
              <animateMotion dur="6.5s" repeatCount="indefinite" rotate="auto">
                <mpath href={`#pathL_${gradId}`} />
              </animateMotion>
            </circle>
          )}
          <circle
            cx="25"
            cy="24"
            r="2.2"
            fill="currentColor"
            style={{ opacity: revealed ? 0.26 : 0, transition: "opacity 500ms ease 250ms" }}
          />
          <circle
            cx="25"
            cy="24"
            r="5"
            stroke="currentColor"
            strokeWidth="0.6"
            style={{ opacity: revealed ? 0.14 : 0, transition: "opacity 500ms ease 300ms" }}
          />

          {/* RIGHT SERPENTINE WING */}
          <path
            id={`pathR_${gradId}`}
            d="M 495 24 C 525 18, 565 40, 610 28 C 670 10, 725 38, 775 24"
            stroke={`url(#gradR_${gradId})`}
            strokeWidth="1.4"
            strokeLinecap="round"
            pathLength={1}
            style={{
              strokeDasharray: 1,
              strokeDashoffset: revealed ? 0 : 1,
              transition: "stroke-dashoffset 850ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
          <path
            d="M 495 24 C 505 32, 535 8, 580 18 C 640 36, 695 12, 745 24"
            stroke={`url(#gradR_${gradId})`}
            strokeWidth="0.85"
            strokeDasharray="4 6"
            opacity={revealed ? 0.28 : 0}
            strokeLinecap="round"
            className="animate-pillar-flow transition-opacity duration-700"
          />
          {/* Traveling Luminous Tracer Bead (Center -> Right) */}
          {revealed && isDesktop && (
            <circle r="1.8" fill="currentColor" opacity="0.28">
              <animateMotion dur="6.5s" begin="0.4s" repeatCount="indefinite" rotate="auto">
                <mpath href={`#pathR_${gradId}`} />
              </animateMotion>
            </circle>
          )}
          <circle
            cx="775"
            cy="24"
            r="2.2"
            fill="currentColor"
            style={{ opacity: revealed ? 0.26 : 0, transition: "opacity 500ms ease 250ms" }}
          />
          <circle
            cx="775"
            cy="24"
            r="5"
            stroke="currentColor"
            strokeWidth="0.6"
            style={{ opacity: revealed ? 0.14 : 0, transition: "opacity 500ms ease 300ms" }}
          />
        </svg>

        {/* Interactive Central Architectural Capsule (Main Title Only, No Tooltip) */}
        <div className="absolute z-20 flex flex-col items-center">
          <button
            type="button"
            onClick={handleBridgeClick}
            aria-label={`Jump to ${title} section`}
            className={`group inline-flex items-center px-3.5 sm:px-4 py-1 sm:py-1.5 rounded-full bg-white/95 dark:bg-[#071326]/95 border backdrop-blur-md shadow-[0_6px_18px_-6px_rgba(11,37,69,0.14)] dark:shadow-[0_8px_20px_-6px_rgba(0,0,0,0.6)] cursor-pointer focus:outline-none active:scale-95 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${ringBorderClass} ${
              revealed ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-1.5"
            }`}
          >
            <span className="text-[10px] sm:text-[11px] font-sans font-bold tracking-wider uppercase text-[#0B2545] dark:text-white whitespace-nowrap">
              {title}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
