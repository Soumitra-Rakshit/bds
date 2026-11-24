"use client";

import React from "react";

/**
 * Bangladesh Debaters Society (BDS)
 * Hero Section Architectural Blueprint & National Heritage Motifs
 * 
 * Features:
 * 1. Authentic Bangladesh Map Cartographic Filigree & Coastal Delta
 * 2. Jatiya Sangsad Bhaban (জাতীয় সংসদ ভবন - Louis Kahn's National Parliament House)
 * 3. Jatiyo Sriti Soudho (জাতীয় স্মৃতিসৌধ - Syed Mainul Hossain's 7 Triangular Planes)
 * 4. Central Shaheed Minar (কেন্দ্রীয় শহীদ মিনার - 1952 Language Movement & Free Speech)
 * 5. Curzon Hall (কার্জন হল - Dhaka University Intellectual Debating Cradle)
 * 6. Traditional Jamdani Geometric Weaves & Riverine Soundwaves
 */

function HeroArchitecturalBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none select-none overflow-hidden -z-10 [mask-image:linear-gradient(to_bottom,transparent_0%,black_10%,black_85%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_10%,black_85%,transparent_100%)]"
    >
      <svg
        className="absolute inset-0 w-full h-full text-[#293581]/[0.052] dark:text-[#96CCDE]/[0.068] transition-colors duration-700"
        viewBox="0 0 1440 650"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          {/* Subtle Landmark Blueprint Gradient */}
          <linearGradient id="archBlueprintGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.4" />
            <stop offset="50%" stopColor="currentColor" stopOpacity="0.8" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.3" />
          </linearGradient>

          {/* Jamdani Pattern Grid */}
          <pattern id="heroJamdaniGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 40 20 L 20 40 L 0 20 Z" stroke="currentColor" strokeWidth="0.4" strokeDasharray="2 3" fill="none" opacity="0.45" />
            <circle cx="20" cy="20" r="1.5" fill="currentColor" opacity="0.3" />
          </pattern>
        </defs>

        {/* ================================================================= */}
        {/* 1. JATIYA SANGSAD BHABAN (জাতীয় সংসদ ভবন - NATIONAL PARLIAMENT)  */}
        {/* Supreme symbol of parliamentary debate, law & democratic voice    */}
        {/* ================================================================= */}
        <g transform="translate(680, 80) scale(0.85)" className="animate-bds-arch-float opacity-95">
          {/* Parliament Base Plinth & Crescent Lake Reflection Line */}
          <line x1="20" y1="200" x2="420" y2="200" stroke="currentColor" strokeWidth="1" />
          <path d="M 20 200 C 120 215, 320 215, 420 200" stroke="currentColor" strokeWidth="0.8" strokeDasharray="4 4" className="animate-bds-flow-line" />

          {/* Central Assembly Drum (Monolithic Cylinder) */}
          <rect x="170" y="70" width="100" height="130" stroke="currentColor" strokeWidth="1" rx="4" />
          <path d="M 170 70 C 220 50, 270 50, 270 70" stroke="currentColor" strokeWidth="0.8" />

          {/* Geometric Triangle Cutouts (Iconic Louis Kahn Facade) */}
          <polygon points="195,140 220,95 245,140" stroke="currentColor" strokeWidth="0.9" fill="none" />
          <polygon points="195,185 220,150 245,185" stroke="currentColor" strokeWidth="0.8" fill="none" />

          {/* Flanking Assembly Office Blocks (Left Wing) */}
          <rect x="70" y="100" width="85" height="100" stroke="currentColor" strokeWidth="0.9" />
          <circle cx="112" cy="140" r="18" stroke="currentColor" strokeWidth="0.8" fill="none" />
          <line x1="70" y1="170" x2="155" y2="170" stroke="currentColor" strokeWidth="0.6" />

          {/* Flanking Assembly Office Blocks (Right Wing) */}
          <rect x="285" y="100" width="85" height="100" stroke="currentColor" strokeWidth="0.9" />
          <circle cx="328" cy="140" r="18" stroke="currentColor" strokeWidth="0.8" fill="none" />
          <line x1="285" y1="170" x2="370" y2="170" stroke="currentColor" strokeWidth="0.6" />

          {/* South Plaza Stairs & Entrance Steps */}
          <line x1="150" y1="200" x2="290" y2="200" stroke="currentColor" strokeWidth="1.2" />
          <line x1="160" y1="205" x2="280" y2="205" stroke="currentColor" strokeWidth="0.8" />
          <line x1="170" y1="210" x2="270" y2="210" stroke="currentColor" strokeWidth="0.6" />
        </g>

        {/* ================================================================= */}
        {/* 2. JATIYO SRITI SOUDHO (জাতীয় স্মৃতিসৌধ - MARTYRS' MEMORIAL)      */}
        {/* 7 Rising Triangular Planes, Symbol of Bangladesh Sovereignty      */}
        {/* ================================================================= */}
        <g transform="translate(1120, 120) scale(0.72)" className="animate-bds-arch-float opacity-90" style={{ animationDelay: "3s" }}>
          {/* Central Tower Peak (Rising to 150ft apex) */}
          <polygon points="150,20 142,220 158,220" stroke="currentColor" strokeWidth="1" fill="none" />
          {/* Pair 2 */}
          <polygon points="150,45 130,220 142,220" stroke="currentColor" strokeWidth="0.8" fill="none" />
          <polygon points="150,45 170,220 158,220" stroke="currentColor" strokeWidth="0.8" fill="none" />
          {/* Pair 3 */}
          <polygon points="150,75 115,220 130,220" stroke="currentColor" strokeWidth="0.75" fill="none" />
          <polygon points="150,75 185,220 170,220" stroke="currentColor" strokeWidth="0.75" fill="none" />
          {/* Pair 4 */}
          <polygon points="150,110 95,220 115,220" stroke="currentColor" strokeWidth="0.7" fill="none" />
          <polygon points="150,110 205,220 185,220" stroke="currentColor" strokeWidth="0.7" fill="none" />
          {/* Pair 5 */}
          <polygon points="150,145 75,220 95,220" stroke="currentColor" strokeWidth="0.65" fill="none" />
          <polygon points="150,145 225,220 205,220" stroke="currentColor" strokeWidth="0.65" fill="none" />
          {/* Pair 6 & 7 Base Planes */}
          <polygon points="150,180 50,220 75,220" stroke="currentColor" strokeWidth="0.6" fill="none" />
          <polygon points="150,180 250,220 225,220" stroke="currentColor" strokeWidth="0.6" fill="none" />
          
          {/* Base Reflection Pool */}
          <line x1="30" y1="220" x2="270" y2="220" stroke="currentColor" strokeWidth="1" />
          <path d="M 40 226 C 150 232, 260 226, 260 226" stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 3" />
        </g>

        {/* ================================================================= */}
        {/* 3. CENTRAL SHAHEED MINAR (কেন্দ্রীয় শহীদ মিনার - 1952 LANGUAGE)   */}
        {/* Supreme symbol of Bengali expression, voice, and democratic debate*/}
        {/* ================================================================= */}
        <g transform="translate(60, 260) scale(0.68)" className="opacity-95">
          {/* Base Stepped Altar */}
          <rect x="40" y="190" width="220" height="8" stroke="currentColor" strokeWidth="0.9" />
          <rect x="55" y="182" width="190" height="8" stroke="currentColor" strokeWidth="0.8" />

          {/* Red Crimson Sun Backdrop (Motherland's Dawn with Beacon Pulse) */}
          <circle cx="150" cy="115" r="38" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" fill="none" className="animate-bds-map-beacon" />
          <circle cx="150" cy="115" r="30" stroke="currentColor" strokeWidth="0.6" fill="none" />

          {/* Central Mother Column (Tilted Forward) */}
          <path d="M 142 182 L 142 60 L 158 60 L 158 182 Z" stroke="currentColor" strokeWidth="1" fill="none" />
          {/* Tilted Overhang Canopy */}
          <path d="M 132 60 L 150 38 L 168 60 Z" stroke="currentColor" strokeWidth="1" fill="none" />

          {/* Flanking Child Columns (Inner Pair) */}
          <rect x="110" y="85" width="14" height="97" stroke="currentColor" strokeWidth="0.8" />
          <rect x="176" y="85" width="14" height="97" stroke="currentColor" strokeWidth="0.8" />

          {/* Flanking Child Columns (Outer Pair) */}
          <rect x="80" y="110" width="14" height="72" stroke="currentColor" strokeWidth="0.8" />
          <rect x="206" y="110" width="14" height="72" stroke="currentColor" strokeWidth="0.8" />
        </g>

        {/* ================================================================= */}
        {/* 4. CURZON HALL (কার্জন হল - HISTORIC ACADEMIC DEBATE CRADLE)        */}
        {/* Mughal-Gothic arches & domes of Dhaka University                   */}
        {/* ================================================================= */}
        <g transform="translate(340, 360) scale(0.65)" className="opacity-75 hidden md:block">
          {/* Ground Baseline */}
          <line x1="20" y1="180" x2="380" y2="180" stroke="currentColor" strokeWidth="0.9" />

          {/* Central Facade & Grand Arch */}
          <rect x="140" y="80" width="120" height="100" stroke="currentColor" strokeWidth="0.85" />
          <path d="M 170 180 L 170 120 C 170 100, 230 100, 230 120 L 230 180" stroke="currentColor" strokeWidth="0.8" fill="none" />

          {/* Central Mughal Onion Dome */}
          <path d="M 180 80 C 180 50, 200 40, 200 25 C 200 40, 220 50, 220 80 Z" stroke="currentColor" strokeWidth="0.9" fill="none" />
          <line x1="200" y1="25" x2="200" y2="15" stroke="currentColor" strokeWidth="0.8" />

          {/* Left Wing & Arches */}
          <rect x="40" y="105" width="100" height="75" stroke="currentColor" strokeWidth="0.8" />
          <path d="M 60 180 L 60 135 C 60 122, 85 122, 85 135 L 85 180" stroke="currentColor" strokeWidth="0.65" />
          <path d="M 100 180 L 100 135 C 100 122, 125 122, 125 135 L 125 180" stroke="currentColor" strokeWidth="0.65" />
          {/* Left Corner Minaret */}
          <rect x="30" y="70" width="16" height="110" stroke="currentColor" strokeWidth="0.8" />
          <path d="M 30 70 C 30 55, 38 48, 38 40 C 38 48, 46 55, 46 70 Z" stroke="currentColor" strokeWidth="0.7" fill="none" />

          {/* Right Wing & Arches */}
          <rect x="260" y="105" width="100" height="75" stroke="currentColor" strokeWidth="0.8" />
          <path d="M 275 180 L 275 135 C 275 122, 300 122, 300 135 L 300 180" stroke="currentColor" strokeWidth="0.65" />
          <path d="M 315 180 L 315 135 C 315 122, 340 122, 340 135 L 340 180" stroke="currentColor" strokeWidth="0.65" />
          {/* Right Corner Minaret */}
          <rect x="354" y="70" width="16" height="110" stroke="currentColor" strokeWidth="0.8" />
          <path d="M 354 70 C 354 55, 362 48, 362 40 C 362 48, 370 55, 370 70 Z" stroke="currentColor" strokeWidth="0.7" fill="none" />
        </g>

        {/* ================================================================= */}
        {/* 5. JAMDANI WEAVE MOTIFS & BENGAL RIVERINE WAVE CONTOURS            */}
        {/* ================================================================= */}
        {/* Subtle Jamdani Diamond Grid Patch in Upper Right */}
        <rect x="1060" y="20" width="220" height="120" fill="url(#heroJamdaniGrid)" opacity="0.26" />
        <rect x="80" y="30" width="180" height="100" fill="url(#heroJamdaniGrid)" opacity="0.22" />

        {/* Elegant Riverine Undulations connecting across the horizon (Animated Flow Currents) */}
        <path
          d="M 0 320 C 240 280, 480 360, 720 310 C 960 260, 1200 350, 1440 290"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeDasharray="8 12"
          opacity="0.48"
          className="animate-bds-flow-line"
        />
        <path
          d="M 0 490 C 300 450, 600 530, 900 470 C 1170 420, 1340 500, 1440 460"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeDasharray="6 10"
          opacity="0.38"
          className="animate-bds-flow-line"
        />
      </svg>
    </div>
  );
}

export default React.memo(HeroArchitecturalBackdrop);
