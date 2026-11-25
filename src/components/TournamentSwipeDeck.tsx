"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CircuitTournamentItem,
  getTournamentCategories,
  formatDateRange,
  sanitizeFeeDisplay,
} from "@/content/siteContent";
import BlurUpImage from "@/components/BlurUpImage";
import { haptics } from "@/lib/haptics";
import {
  Calendar,
  MapPin,
  Trophy,
  Users,
  ExternalLink,
  CheckCircle,
  Clock,
  ArrowRight,
  Globe,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface TournamentSwipeDeckProps {
  tournaments: CircuitTournamentItem[];
  todayStr: string;
  getTournamentEndDateKey: (t: CircuitTournamentItem) => string;
  onOpenPreRegister: (title: string) => void;
  showControls?: boolean;
}

const FALLBACK_ACCENTS: [number, number, number][] = [
  [67, 116, 218],  // BDS Royal Blue
  [16, 185, 129],  // Emerald
  [139, 92, 246],  // Violet
  [245, 158, 11],  // Amber Gold
  [14, 165, 233],  // Sky Cyan
  [244, 63, 94],   // Crimson Rose
];

function hashAccent(key: string): [number, number, number] {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return FALLBACK_ACCENTS[Math.abs(h) % FALLBACK_ACCENTS.length];
}

function sampleDominantRgb(img: HTMLImageElement, fallbackKey: string): [number, number, number] {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return hashAccent(fallbackKey);
    ctx.drawImage(img, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    let bestScore = -1;
    let bestRgb: [number, number, number] = hashAccent(fallbackKey);
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const lum = (r + g + b) / 3;
      if (lum < 28 || lum > 235) continue;
      const score = sat * 2.2 + (1 - Math.abs(lum - 128) / 128);
      if (score > bestScore) {
        bestScore = score;
        bestRgb = [r, g, b];
      }
    }
    return bestRgb;
  } catch {
    return hashAccent(fallbackKey);
  }
}

export default function TournamentSwipeDeck({
  tournaments,
  todayStr,
  getTournamentEndDateKey,
  onOpenPreRegister,
  showControls = true,
}: TournamentSwipeDeckProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exiting, setExiting] = useState<{ dir: -1 | 1; y: number } | null>(null);
  const [accents, setAccents] = useState<Record<string, [number, number, number]>>({});

  const downRef = useRef(false);
  const lockedRef = useRef<"x" | "y" | null>(null);
  const startRef = useRef({ x: 0, y: 0, t: 0 });

  useEffect(() => {
    setActiveIndex(0);
    setDrag({ x: 0, y: 0 });
    setExiting(null);
  }, [tournaments.length]);

  const total = tournaments.length;
  if (total === 0) return null;

  const triggerAdvance = (dir: -1 | 1, exitY = 0) => {
    if (exiting || total <= 1) {
      setDrag({ x: 0, y: 0 });
      return;
    }
    haptics.medium();
    setExiting({ dir, y: Math.max(-260, Math.min(160, exitY)) });
    setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % total);
      setExiting(null);
      setDrag({ x: 0, y: 0 });
    }, 320);
  };

  const stepPrev = () => {
    if (exiting || total <= 1) return;
    haptics.light();
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (exiting || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    downRef.current = true;
    lockedRef.current = null;
    startRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!downRef.current || exiting) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;

    if (!lockedRef.current) {
      if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 0.6) {
        lockedRef.current = "x";
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      } else if (Math.abs(dy) > 12) {
        lockedRef.current = "y";
        downRef.current = false;
        return;
      }
    }

    if (lockedRef.current === "x") {
      setDrag({ x: dx, y: dy });
    }
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!downRef.current) return;
    downRef.current = false;
    if (lockedRef.current === "x") {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      const dx = e.clientX - startRef.current.x;
      const dy = e.clientY - startRef.current.y;
      const dt = Math.max(1, performance.now() - startRef.current.t);
      const velocity = Math.abs(dx) / dt;
      setIsDragging(false);
      lockedRef.current = null;

      if (Math.abs(dx) > 75 || (Math.abs(dx) > 24 && velocity > 0.38)) {
        triggerAdvance(dx > 0 ? 1 : -1, dy * 1.7);
      } else {
        setDrag({ x: 0, y: 0 });
      }
    } else {
      setIsDragging(false);
      lockedRef.current = null;
    }
  };

  const visibleCount = Math.min(4, total);
  const dragProgress = Math.min(1, Math.abs(drag.x) / 140);

  return (
    <div className="space-y-4 pt-1 pb-6">
      {/* Stacked Wallet / Tinder Deck with 3D Perspective */}
      <div
        className="relative h-[556px] sm:h-[580px] pt-10 max-w-[440px] sm:max-w-[490px] mx-auto select-none"
        style={{ perspective: "1100px" }}
      >
        {Array.from({ length: visibleCount })
          .map((_, idx) => visibleCount - 1 - idx)
          .map((depth) => {
            const itemIndex = (activeIndex + depth) % total;
            const tournament = tournaments[itemIndex];
            const isTop = depth === 0;

            let transform = "";
            let opacity = 1;
            let blurPx = 0;
            const dist = isTop ? Math.hypot(drag.x, drag.y * 0.65) : 0;
            const swipeRatio = isTop ? Math.min(1, dist / 190) : 0;

            if (isTop) {
              if (exiting) {
                const yaw = exiting.dir * 14;
                transform = `translate3d(${exiting.dir * 420}px, ${exiting.y}px, 0) rotateZ(${exiting.dir * 16}deg) rotateY(${yaw}deg) scale(0.94)`;
                opacity = 0;
                blurPx = 5;
              } else if (isDragging) {
                const yaw = Math.max(-14, Math.min(14, drag.x * 0.04));
                transform = `translate3d(${drag.x}px, ${drag.y * 0.65}px, 0) rotateZ(${drag.x * 0.045}deg) rotateY(${yaw}deg)`;
                blurPx = swipeRatio * 3.5;
                opacity = Math.max(0.25, 1 - Math.max(0, dist - 55) / 220);
              } else {
                transform = "translate3d(0, 0, 0) rotateZ(0deg) rotateY(0deg) scale(1)";
              }
            } else {
              // Stack upward like credit cards in an Apple Wallet
              const effDepth = Math.max(0, depth - (exiting ? 1 : dragProgress));
              const scale = 1 - effDepth * 0.055;
              const ty = -effDepth * 14;
              blurPx = effDepth * 1.1;
              opacity = Math.max(0.45, 1 - effDepth * 0.14);
              transform = `translate3d(0, ${ty}px, 0) scale(${scale})`;
            }

            const endKey = getTournamentEndDateKey(tournament);
            const isEnded = Boolean(endKey && endKey < todayStr);
            const isBds = Boolean(
              (tournament as { isBds?: boolean }).isBds ||
                tournament.organizer === "Bangladesh Debaters Society"
            );
            const isBdsPreRegOpen =
              !isEnded && isBds && tournament.status === "Pre-Registration Open";
            const isCircuitPreReg =
              !isEnded &&
              !isBds &&
              Boolean(
                tournament.preRegUrl &&
                  !tournament.isPreRegTba &&
                  tournament.preRegUrl.trim() !== "TBA"
              );
            const hasPreReg = isBdsPreRegOpen || isCircuitPreReg;
            const [ar, ag, ab] = accents[tournament.id] || hashAccent(tournament.id);

            return (
              <div
                key={tournament.id}
                onPointerDown={isTop ? onPointerDown : undefined}
                onPointerMove={isTop ? onPointerMove : undefined}
                onPointerUp={isTop ? onPointerEnd : undefined}
                onPointerCancel={isTop ? onPointerEnd : undefined}
                style={{
                  zIndex: visibleCount - depth,
                  transform,
                  opacity,
                  filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : "none",
                  borderColor: isTop ? `rgba(${ar}, ${ag}, ${ab}, 0.35)` : undefined,
                  boxShadow: isTop
                    ? `0 24px 52px -12px rgba(${ar}, ${ag}, ${ab}, 0.34), 0 12px 28px -10px rgba(11, 37, 69, 0.22)`
                    : undefined,
                  transition:
                    isTop && isDragging
                      ? "none"
                      : exiting
                      ? "transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease, filter 280ms ease"
                      : "transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease, filter 300ms ease, box-shadow 380ms ease",
                  touchAction: isTop ? "pan-y" : "none",
                  pointerEvents: isTop && !exiting ? "auto" : "none",
                  transformOrigin: "center top",
                  willChange: "transform, opacity",
                }}
                className={`absolute inset-x-0 top-10 h-[504px] sm:h-[528px] rounded-3xl p-4 sm:p-5 bg-white dark:bg-[#0D162B] border border-slate-200/90 dark:border-white/15 shadow-[0_18px_40px_-14px_rgba(11,37,69,0.22)] dark:shadow-[0_20px_44px_-14px_rgba(0,0,0,0.7)] text-[#0B2545] dark:text-white flex flex-col justify-between overflow-hidden ${
                  isTop ? "cursor-grab active:cursor-grabbing" : ""
                }`}
              >
                {/* Banner-Matched Ambient Color Glow + Radial Chromatic Wash */}
                <img
                  src={tournament.imageUrl || "/images/bds-default-cover.jpg"}
                  alt=""
                  aria-hidden="true"
                  crossOrigin="anonymous"
                  onLoad={(e) => {
                    if (!accents[tournament.id]) {
                      const rgb = sampleDominantRgb(e.currentTarget, tournament.id);
                      setAccents((prev) => ({ ...prev, [tournament.id]: rgb }));
                    }
                  }}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                  style={{
                    maskImage:
                      "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 48%, rgba(0,0,0,0.14) 82%, transparent 100%)",
                    WebkitMaskImage:
                      "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 48%, rgba(0,0,0,0.14) 82%, transparent 100%)",
                  }}
                  className="absolute inset-0 w-full h-full max-w-none object-cover blur-[44px] saturate-[200%] scale-125 opacity-[0.34] dark:opacity-[0.46] pointer-events-none z-0"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none z-0"
                  style={{
                    background: `radial-gradient(120% 75% at 50% 8%, rgba(${ar}, ${ag}, ${ab}, 0.24) 0%, rgba(${ar}, ${ag}, ${ab}, 0.08) 55%, transparent 100%)`,
                  }}
                />

                {/* Gradual Swipe Grain Overlay */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-grainy-noise pointer-events-none z-20 transition-opacity duration-150"
                  style={{
                    opacity: isTop ? (exiting ? 0.55 : isDragging ? swipeRatio * 0.45 : 0) : 0,
                  }}
                />

                <div className="relative z-10 space-y-3 min-h-0">
                  <div className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-900 shrink-0">
                    <BlurUpImage
                      src={tournament.imageUrl || "/images/bds-default-cover.jpg"}
                      alt={tournament.title}
                      fallbackText={tournament.title}
                      className="w-full h-full object-cover"
                      containerClassName="w-full h-full"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
                      <div className="flex flex-wrap items-center gap-1">
                        {getTournamentCategories(tournament)
                          .slice(0, 2)
                          .map((cat) => (
                            <span
                              key={cat}
                              className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider backdrop-blur-md bg-black/65 text-white border border-white/20"
                            >
                              {cat}
                            </span>
                          ))}
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider backdrop-blur-md bg-[#293581]/90 text-white border border-white/20">
                          {tournament.format}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold backdrop-blur-md bg-black/65 border flex items-center gap-1 shrink-0 ${
                          tournament.status === "Verified" ||
                          tournament.status === "Pre-Registration Open"
                            ? "text-emerald-300 border-emerald-400/30"
                            : "text-amber-300 border-amber-400/30"
                        }`}
                      >
                        {tournament.status === "Verified" ||
                        tournament.status === "Pre-Registration Open" ? (
                          <CheckCircle className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Clock className="w-3 h-3 text-amber-400" />
                        )}
                        <span>
                          {tournament.status === "Pre-Registration Open"
                            ? "Pre-Reg Open"
                            : tournament.status}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-lg sm:text-xl font-bold font-editorial-en tracking-tight line-clamp-2">
                      {tournament.title}
                    </h2>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                      Organized by:{" "}
                      <strong className="text-slate-700 dark:text-slate-200 font-semibold">
                        {tournament.organizer}
                      </strong>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 p-3 bg-slate-50/90 dark:bg-white/[0.04] rounded-2xl border border-slate-200/80 dark:border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>Location:</span>
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate text-right">
                        {tournament.isLocationTba || tournament.locationType === "TBA" ? (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">TBA</span>
                        ) : tournament.locationType === "Online" ? (
                          <span className="text-[#4374DA] dark:text-[#96CCDE] font-bold inline-flex items-center gap-1">
                            <Globe className="w-3 h-3" />
                            Online
                          </span>
                        ) : (
                          [tournament.venue, tournament.city].filter(Boolean).join(", ") ||
                          "Bangladesh"
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Schedule:</span>
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 text-right truncate">
                        {tournament.startDate
                          ? formatDateRange(tournament.startDate, tournament.endDate)
                          : tournament.dates}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                        <Trophy className="w-3.5 h-3.5 text-slate-400" />
                        <span>Fee:</span>
                      </span>
                      <strong className="text-right font-bold text-slate-800 dark:text-slate-200">
                        {tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA"
                          ? "TBA"
                          : sanitizeFeeDisplay(tournament.teamFee || "TBA")}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>Slots:</span>
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                        {tournament.isSlotsTba ||
                        String(tournament.totalSlots).toUpperCase() === "TBA"
                          ? "TBA"
                          : `${tournament.totalSlots} Teams`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="relative z-10 pt-2.5 border-t border-slate-200/60 dark:border-white/10 flex items-center gap-2 w-full shrink-0">
                  {isBdsPreRegOpen && (
                    <button
                      type="button"
                      onClick={() => onOpenPreRegister(tournament.title)}
                      className="flex-1 min-h-[42px] px-3.5 rounded-xl btn-bds-primary font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition cursor-pointer"
                    >
                      <span>Pre-Register</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                  {isCircuitPreReg && (
                    <a
                      href={tournament.preRegUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[42px] px-3.5 rounded-xl btn-bds-primary font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                    >
                      <span>Pre-Register</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  )}
                  {tournament.facebookEventUrl &&
                  !tournament.isFacebookUrlTba &&
                  tournament.facebookEventUrl.trim() !== "" &&
                  tournament.facebookEventUrl.trim().toUpperCase() !== "TBA" ? (
                    <a
                      href={tournament.facebookEventUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition ${
                        hasPreReg ? "flex-1 btn-bds-secondary" : "w-full btn-bds-primary shadow-xs"
                      }`}
                    >
                      <span>See the Event</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  ) : (
                    <div
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 select-none ${
                        hasPreReg ? "flex-1" : "w-full"
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span>Event Not Launched</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
      </div>

      {/* Deck Navigation Controls */}
      {showControls && (
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={stepPrev}
          disabled={total <= 1}
          aria-label="Previous tournament"
          className="w-10 h-10 rounded-full glass-surface-subtle bg-white/85 dark:bg-white/10 border border-slate-200 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="px-3.5 py-1.5 rounded-full text-xs font-bold glass-surface-subtle bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[#0B2545] dark:text-white tabular-nums">
          {activeIndex + 1} / {total}
        </span>
        <button
          type="button"
          onClick={() => triggerAdvance(-1)}
          disabled={total <= 1}
          aria-label="Next tournament"
          className="w-10 h-10 rounded-full glass-surface-subtle bg-white/85 dark:bg-white/10 border border-slate-200 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      )}
    </div>
  );
}
