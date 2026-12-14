"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CircuitTournamentItem,
  getTournamentCategories,
  formatDateRange,
  formatTournamentDescription,
  sanitizeFeeDisplay,
  getActiveEventForm,
  getActiveEventForms,
} from "@/content/siteContent";
import BlurUpImage from "@/components/BlurUpImage";
import EventPhotoLightbox from "@/components/EventPhotoLightbox";
import { haptics } from "@/lib/haptics";
import { useCMS } from "@/context/CMSContext";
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
  RotateCcw,
} from "lucide-react";

interface TournamentSwipeDeckProps {
  tournaments: CircuitTournamentItem[];
  todayStr: string;
  getTournamentEndDateKey: (t: CircuitTournamentItem) => string;
  onOpenPreRegister: (title: string, formId?: string) => void;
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
  const { tournamentForms } = useCMS();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  // 2-phase arc-out & tuck-back-into-stack (mirrors the PC Hero Memories deck)
  const [flipState, setFlipState] = useState<{ phase: "out" | "tuck"; dir: -1 | 1; y: number } | null>(null);
  const exiting = flipState;
  const dragValRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const topCardRef = useRef<HTMLDivElement | null>(null);
  const nextCardRef = useRef<HTMLDivElement | null>(null);
  const grainRef = useRef<HTMLDivElement | null>(null);
  const flipTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [accents, setAccents] = useState<Record<string, [number, number, number]>>({});
  const [flippedId, setFlippedId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);

  const downRef = useRef(false);
  const movedRef = useRef(false);
  const lockedRef = useRef<"x" | "y" | null>(null);
  const startRef = useRef({ x: 0, y: 0, t: 0 });
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);
  const lastBannerTapRef = useRef(0);
  const bannerTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setActiveIndex(0);
    setFlipState(null);
    setFlippedId(null);
    dragValRef.current = { x: 0, y: 0 };
  }, [tournaments.length]);

  useEffect(() => {
    const timers = flipTimersRef.current;
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  const total = tournaments.length;
  if (total === 0) return null;

  const visibleCount = Math.min(4, total);

  // Apple-Wallet style resting stack slot for a given depth
  const slotFor = (d: number) => {
    const scale = 1 - d * 0.055;
    const ty = -d * 11;
    return {
      transform: `translate3d(0, ${ty}px, 0) scale(${scale})`,
      opacity: Math.max(0.45, 1 - d * 0.14),
      blur: d * 1.1,
    };
  };

  const SPRING_BACK =
    "transform 560ms cubic-bezier(0.34, 1.36, 0.64, 1), opacity 360ms ease, filter 360ms ease";

  const applyDragFrame = () => {
    rafRef.current = null;
    const { x: dx, y: dy } = dragValRef.current;
    const progress = Math.min(1, Math.abs(dx) / 160);
    const topEl = topCardRef.current;
    if (topEl) {
      const yaw = Math.max(-12, Math.min(12, dx * 0.035));
      const blur = Math.min(7, Math.max(0, Math.abs(dx) - 20) / 22);
      topEl.style.opacity = String(Math.max(0.4, 1 - progress * 0.6).toFixed(3));
      topEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy * 0.38).toFixed(1)}px, 0) rotateZ(${(dx * 0.038).toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg) scale(${(1 + progress * 0.03).toFixed(4)})`;
      topEl.style.filter = blur > 0.1 ? `blur(${blur.toFixed(2)}px)` : "none";
    }
    if (grainRef.current) {
      grainRef.current.style.opacity = String(Math.min(1, Math.abs(dx) / 170) * 0.5);
    }
    const nextEl = nextCardRef.current;
    if (nextEl) {
      const d = 1 - progress;
      const s = slotFor(d);
      nextEl.style.transform = s.transform;
      nextEl.style.opacity = String(s.opacity);
      nextEl.style.filter = s.blur > 0.1 ? `blur(${s.blur.toFixed(2)}px)` : "none";
    }
  };

  const springBackDom = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    dragValRef.current = { x: 0, y: 0 };
    const topEl = topCardRef.current;
    if (topEl) {
      topEl.style.transition = SPRING_BACK;
      topEl.style.transform = "none";
      topEl.style.filter = "none";
      topEl.style.opacity = "1";
    }
    if (grainRef.current) grainRef.current.style.opacity = "0";
    const nextEl = nextCardRef.current;
    if (nextEl) {
      const s = slotFor(1);
      nextEl.style.transition = SPRING_BACK;
      nextEl.style.transform = s.transform;
      nextEl.style.opacity = String(s.opacity);
      nextEl.style.filter = `blur(${s.blur.toFixed(2)}px)`;
    }
  };

  // Card arcs out in the user's swipe direction (right -> right, left -> left), then glides & tucks back behind the stack
  const triggerAdvance = (dir: -1 | 1, exitY = 0) => {
    if (flipState || total <= 1) {
      springBackDom();
      return;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    // Clear imperative drag inline transitions so React's Phase 1/2 transitions run cleanly
    if (topCardRef.current) topCardRef.current.style.transition = "";
    if (nextCardRef.current) nextCardRef.current.style.transition = "";
    haptics.medium();
    setFlippedId(null);
    const y = Math.max(-90, Math.min(70, exitY));
    setFlipState({ phase: "out", dir, y });
    flipTimersRef.current.push(
      setTimeout(() => {
        setFlipState({ phase: "tuck", dir, y });
        flipTimersRef.current.push(
          setTimeout(() => {
            setActiveIndex((prev) => (prev + 1) % total);
            setFlipState(null);
            dragValRef.current = { x: 0, y: 0 };
            if (grainRef.current) grainRef.current.style.opacity = "0";
          }, 440)
        );
      }, 340)
    );
  };

  const stepPrev = () => {
    if (flipState || total <= 1) return;
    haptics.light();
    setFlippedId(null);
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const toggleFlip = (id: string) => {
    if (movedRef.current || longPressFiredRef.current || exiting) return;
    haptics.light();
    setFlippedId((prev) => (prev === id ? null : id));
  };

  const clearHoldTimer = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const handleCardClick = (e: React.MouseEvent, id: string, isTop: boolean) => {
    if (!isTop || movedRef.current || longPressFiredRef.current || exiting) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    toggleFlip(id);
  };

  const handleBannerPointerDown = (e: React.PointerEvent, src: string, title: string, isTop: boolean) => {
    if (!isTop || e.button !== 0) return;
    longPressFiredRef.current = false;
    clearHoldTimer();
    holdTimerRef.current = setTimeout(() => {
      if (!movedRef.current) {
        longPressFiredRef.current = true;
        haptics.medium();
        setLightbox({ src, title });
      }
    }, 420);
  };

  const handleBannerClick = (e: React.MouseEvent, id: string, src: string, title: string, isTop: boolean) => {
    e.stopPropagation();
    if (!isTop || movedRef.current || exiting) return;
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    const now = performance.now();
    if (now - lastBannerTapRef.current < 260) {
      if (bannerTapTimerRef.current) {
        clearTimeout(bannerTapTimerRef.current);
        bannerTapTimerRef.current = null;
      }
      lastBannerTapRef.current = 0;
      haptics.medium();
      setLightbox({ src, title });
    } else {
      lastBannerTapRef.current = now;
      if (bannerTapTimerRef.current) clearTimeout(bannerTapTimerRef.current);
      bannerTapTimerRef.current = setTimeout(() => {
        bannerTapTimerRef.current = null;
        toggleFlip(id);
      }, 260);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (exiting || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    downRef.current = true;
    movedRef.current = false;
    lockedRef.current = null;
    startRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!downRef.current || exiting) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    if (Math.hypot(dx, dy) > 14) {
      movedRef.current = true;
      clearHoldTimer();
    }

    if (!lockedRef.current) {
      if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 0.6) {
        lockedRef.current = "x";
        setIsDragging(true);
        if (topCardRef.current) topCardRef.current.style.transition = "none";
        if (nextCardRef.current) nextCardRef.current.style.transition = "none";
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
      dragValRef.current = { x: dx, y: dy };
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(applyDragFrame);
      }
    }
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    clearHoldTimer();
    if (!downRef.current) return;
    downRef.current = false;
    if (lockedRef.current === "x") {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      const useTracked = e.type === "pointercancel" || (e.clientX === 0 && dragValRef.current.x !== 0);
      const dx = useTracked ? dragValRef.current.x : (e.clientX - startRef.current.x);
      const dy = useTracked ? dragValRef.current.y : (e.clientY - startRef.current.y);
      const dt = Math.max(1, performance.now() - startRef.current.t);
      const velocity = Math.abs(dx) / dt;
      setIsDragging(false);
      lockedRef.current = null;

      if (Math.abs(dx) > 56 || (Math.abs(dx) > 22 && velocity > 0.32)) {
        triggerAdvance(dx > 0 ? 1 : -1, dy * 0.55);
      } else {
        springBackDom();
      }
    } else {
      setIsDragging(false);
      lockedRef.current = null;
    }
  };


  return (
    <div className="space-y-4 pt-1 pb-6">
      {/* Stacked Wallet / Tinder Deck with 3D Perspective */}
      <div
        className="relative h-[504px] sm:h-[524px] pt-8 max-w-[368px] sm:max-w-[420px] mx-auto select-none"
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
            let zIndex = visibleCount - depth;

            if (isTop) {
              if (flipState?.phase === "out") {
                // Phase 1: smooth arc out in the exact swipe direction (right -> right, left -> left) with blur & fade
                transform = `translate3d(${flipState.dir * 315}px, ${flipState.y - 16}px, 40px) rotateY(${-flipState.dir * 22}deg) rotateZ(${flipState.dir * 12}deg) scale(1.02)`;
                opacity = 0.42;
                blurPx = 7.5;
                zIndex = visibleCount + 2;
              } else if (flipState?.phase === "tuck") {
                // Phase 2: glide back from the swiped side & tuck behind the stack
                const back = slotFor(visibleCount - 1);
                transform = back.transform;
                opacity = back.opacity;
                blurPx = back.blur + 3;
                zIndex = 0;
              } else {
                transform = "none";
              }
            } else {
              // Stack upward like credit cards in an Apple Wallet; promote one slot while flipping
              const s = slotFor(flipState ? depth - 1 : depth);
              transform = s.transform;
              opacity = s.opacity;
              blurPx = s.blur;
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
            const isFlipped = isTop && flippedId === tournament.id;

            return (
              <div
                key={tournament.id}
                ref={isTop ? topCardRef : depth === 1 ? nextCardRef : undefined}
                onPointerDown={isTop ? onPointerDown : undefined}
                onPointerMove={isTop ? onPointerMove : undefined}
                onPointerUp={isTop ? onPointerEnd : undefined}
                onPointerCancel={isTop ? onPointerEnd : undefined}
                style={{
                  zIndex,
                  transform,
                  opacity,
                  filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : "none",
                  perspective: isTop && !isDragging && !exiting ? undefined : "1200px",
                  transition:
                    isDragging && depth <= 1
                      ? "none"
                      : flipState?.phase === "out"
                      ? "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease, filter 320ms ease"
                      : flipState?.phase === "tuck"
                      ? "transform 440ms cubic-bezier(0.34, 1.32, 0.64, 1), opacity 380ms ease, filter 380ms ease"
                      : SPRING_BACK,
                  touchAction: isTop ? "pan-y" : "none",
                  pointerEvents: isTop && !exiting ? "auto" : "none",
                  transformOrigin: "center top",
                  willChange: isTop && !isDragging && !exiting ? "auto" : "transform, opacity",
                }}
                className={`absolute inset-x-0 top-8 h-[528px] sm:h-[548px] ${
                  isTop ? "cursor-grab active:cursor-grabbing" : ""
                }`}
              >
                <div
                  style={{
                    transformStyle: "preserve-3d",
                    transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                    transition: "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                  className="relative w-full h-full"
                >
                  {/* FRONT FACE */}
                  <div
                    onClick={(e) => handleCardClick(e, tournament.id, isTop)}
                    style={{
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      borderColor: isTop ? `rgba(${ar}, ${ag}, ${ab}, 0.28)` : undefined,
                      boxShadow: isTop
                        ? `0 10px 22px -10px rgba(${ar}, ${ag}, ${ab}, 0.16), 0 4px 12px -6px rgba(11, 37, 69, 0.12)`
                        : undefined,
                      pointerEvents: isFlipped ? "none" : "auto",
                    }}
                    className="absolute inset-0 rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 bg-white dark:bg-[#0D162B] border border-slate-200/90 dark:border-white/15 shadow-[0_8px_18px_-10px_rgba(11,37,69,0.14)] dark:shadow-[0_10px_22px_-10px_rgba(0,0,0,0.5)] text-[#0B2545] dark:text-white flex flex-col justify-between overflow-hidden"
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
                      "radial-gradient(85% 65% at 18% 0%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 45%, transparent 78%)",
                    WebkitMaskImage:
                      "radial-gradient(85% 65% at 18% 0%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 45%, transparent 78%)",
                  }}
                  className="absolute inset-0 w-full h-full max-w-none object-cover blur-[44px] saturate-[180%] scale-125 opacity-[0.16] dark:opacity-[0.24] pointer-events-none z-0"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none z-0"
                  style={{
                    background: `radial-gradient(75% 58% at 16% 0%, rgba(${ar}, ${ag}, ${ab}, 0.15) 0%, rgba(${ar}, ${ag}, ${ab}, 0.04) 52%, transparent 100%)`,
                  }}
                />

                {/* Gradual Swipe Grain Overlay */}
                <div
                  ref={isTop ? grainRef : undefined}
                  aria-hidden="true"
                  className="absolute inset-0 bg-grainy-noise pointer-events-none z-20 transition-opacity duration-200"
                  style={{
                    opacity: isTop && flipState ? 0.5 : 0,
                  }}
                />

                <div className="relative z-10 flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-2 pb-2">
                  <div
                    onPointerDown={(e) =>
                      handleBannerPointerDown(
                        e,
                        tournament.imageUrl || "/images/bds-default-cover.jpg",
                        tournament.title,
                        isTop
                      )
                    }
                    onClick={(e) =>
                      handleBannerClick(
                        e,
                        tournament.id,
                        tournament.imageUrl || "/images/bds-default-cover.jpg",
                        tournament.title,
                        isTop
                      )
                    }
                    className="relative w-full h-32 sm:h-36 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-900 shrink-0 cursor-pointer"
                  >
                    <BlurUpImage
                      src={tournament.imageUrl || "/images/bds-default-cover.jpg"}
                      alt={tournament.title}
                      fallbackText={tournament.title}
                      className="w-full h-full object-cover"
                      containerClassName="w-full h-full"
                    />
                  </div>

                  <div>
                    <h2 className="text-base sm:text-lg font-bold font-editorial-en tracking-tight leading-snug line-clamp-2">
                      {tournament.title}
                    </h2>
                    <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-snug line-clamp-1">
                      Organized by:{" "}
                      <strong className="text-slate-700 dark:text-slate-200 font-semibold">
                        {tournament.organizer}
                      </strong>
                    </div>
                  </div>

                  <div className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 space-y-1 p-2.5 bg-slate-50/90 dark:bg-white/[0.04] rounded-xl border border-slate-200/80 dark:border-white/10">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 shrink-0">Category &amp; Format:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 text-right break-words leading-snug">
                        {getTournamentCategories(tournament).join(", ")} • {tournament.format || "AP"}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>Location:</span>
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 break-words leading-snug text-right">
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
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Schedule:</span>
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 text-right break-words leading-snug">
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
                <div className="relative z-10 pt-2.5 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center gap-2 w-full shrink-0">
                  {isBdsPreRegOpen && (
                    tournament.preRegUrl &&
                    !tournament.isPreRegTba &&
                    tournament.preRegUrl.trim() !== "" &&
                    tournament.preRegUrl.trim().toUpperCase() !== "TBA" ? (
                      <a
                        href={tournament.preRegUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-w-[130px] min-h-[44px] px-3 py-2 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] leading-tight flex items-center justify-center text-center gap-1.5 active:scale-[0.98] transition"
                      >
                        <span>{getActiveEventForm(tournament as any, tournamentForms).ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ) : (
                      getActiveEventForms(tournament as any, tournamentForms).map((formItem, fIdx) => (
                        <button
                          key={formItem.formId || `deck-form-${fIdx}`}
                          type="button"
                          onClick={() => onOpenPreRegister(tournament.title, formItem.formId)}
                          className={`flex-1 min-w-[130px] min-h-[44px] px-3 py-2 rounded-xl font-bold text-xs sm:text-[13px] leading-tight flex items-center justify-center text-center gap-1.5 active:scale-[0.98] transition cursor-pointer ${
                            fIdx === 0 ? "btn-bds-primary" : "btn-bds-shader"
                          }`}
                        >
                          <span>{formItem.ctaLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      ))
                    )
                  )}
                  {isCircuitPreReg && (
                    <a
                      href={tournament.preRegUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-[130px] min-h-[44px] px-3 py-2 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] leading-tight flex items-center justify-center text-center gap-1.5 active:scale-[0.98] transition"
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
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-[13px] leading-tight font-bold flex items-center justify-center text-center gap-1.5 active:scale-[0.98] transition ${
                        hasPreReg ? "flex-1 min-w-[130px] btn-bds-secondary" : "w-full btn-bds-primary shadow-xs"
                      }`}
                    >
                      <span>See the Event</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  ) : (
                    <div
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-[13px] font-medium flex items-center justify-center gap-1.5 border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 select-none ${
                        hasPreReg ? "flex-1 min-w-[130px]" : "w-full"
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span>Event Not Launched</span>
                    </div>
                  )}
                </div>
                  </div>

                  {/* BACK FACE (Event Description) */}
                  <div
                    onClick={(e) => handleCardClick(e, tournament.id, isTop)}
                    style={{
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "rotateY(180deg)",
                      borderColor: isTop ? `rgba(${ar}, ${ag}, ${ab}, 0.28)` : undefined,
                      boxShadow: isTop
                        ? `0 10px 22px -10px rgba(${ar}, ${ag}, ${ab}, 0.16), 0 4px 12px -6px rgba(11, 37, 69, 0.12)`
                        : undefined,
                      pointerEvents: isFlipped ? "auto" : "none",
                    }}
                    className="absolute inset-0 rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 bg-white dark:bg-[#0D162B] border border-slate-200/90 dark:border-white/15 shadow-[0_8px_18px_-10px_rgba(11,37,69,0.14)] dark:shadow-[0_10px_22px_-10px_rgba(0,0,0,0.5)] text-[#0B2545] dark:text-white flex flex-col justify-between overflow-hidden"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none z-0"
                      style={{
                        background: `radial-gradient(75% 58% at 16% 0%, rgba(${ar}, ${ag}, ${ab}, 0.13) 0%, rgba(${ar}, ${ag}, ${ab}, 0.03) 52%, transparent 100%)`,
                      }}
                    />

                    <div className="relative z-10 flex items-start justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-white/10 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={tournament.imageUrl || "/images/bds-default-cover.jpg"}
                          alt=""
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-bold font-editorial-en tracking-tight line-clamp-2 leading-snug">
                            {tournament.title}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                            {tournament.organizer}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFlip(tournament.id)}
                        aria-label="Flip card to front"
                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-200 flex items-center justify-center shrink-0 transition active:scale-95 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar py-3 text-[13.5px] sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line"
                    >
                      {formatTournamentDescription(tournament.description) ||
                        "No description provided for this tournament yet."}
                    </div>

                    <div className="relative z-10 pt-2.5 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center gap-2 w-full shrink-0">
                      {isBdsPreRegOpen && (
                        tournament.preRegUrl &&
                        !tournament.isPreRegTba &&
                        tournament.preRegUrl.trim() !== "" &&
                        tournament.preRegUrl.trim().toUpperCase() !== "TBA" ? (
                          <a
                            href={tournament.preRegUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 min-w-[130px] min-h-[44px] px-3 py-2 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] leading-tight flex items-center justify-center text-center gap-1.5 active:scale-[0.98] transition"
                          >
                            <span>{getActiveEventForm(tournament as any, tournamentForms).ctaLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        ) : (
                          getActiveEventForms(tournament as any, tournamentForms).map((formItem, fIdx) => (
                            <button
                              key={formItem.formId || `back-deck-form-${fIdx}`}
                              type="button"
                              onClick={() => onOpenPreRegister(tournament.title, formItem.formId)}
                              className={`flex-1 min-w-[130px] min-h-[44px] px-3 py-2 rounded-xl font-bold text-xs sm:text-[13px] leading-tight flex items-center justify-center text-center gap-1.5 active:scale-[0.98] transition cursor-pointer ${
                                fIdx === 0 ? "btn-bds-primary" : "btn-bds-shader"
                              }`}
                            >
                              <span>{formItem.ctaLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            </button>
                          ))
                        )
                      )}
                      {isCircuitPreReg && (
                        <a
                          href={tournament.preRegUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 min-w-[130px] min-h-[44px] px-3 py-2 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] leading-tight flex items-center justify-center text-center gap-1.5 active:scale-[0.98] transition"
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
                          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-[13px] leading-tight font-bold flex items-center justify-center text-center gap-1.5 active:scale-[0.98] transition ${
                            hasPreReg ? "flex-1 min-w-[130px] btn-bds-secondary" : "w-full btn-bds-primary shadow-xs"
                          }`}
                        >
                          <span>See the Event</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ) : (
                        <div
                          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-[13px] font-medium flex items-center justify-center gap-1.5 border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 select-none ${
                            hasPreReg ? "flex-1 min-w-[130px]" : "w-full"
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          <span>Event Not Launched</span>
                        </div>
                      )}
                    </div>
                  </div>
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

      <EventPhotoLightbox
        isOpen={Boolean(lightbox)}
        src={lightbox?.src || ""}
        title={lightbox?.title || ""}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
