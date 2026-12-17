"use client";

import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  getTournamentCategories,
  formatDateRange,
  formatTournamentDescription,
  sanitizeFeeDisplay,
  getActiveEventForm,
  getActiveEventForms,
} from "@/content/siteContent";
import BlurUpImage from "@/components/BlurUpImage";
import TournamentTapeRollCanvas from "@/components/TournamentTapeRollCanvas";
import { canOptimizeWithNextImage } from "@/lib/imageOptimization";
const TournamentSwipeDeck = dynamic(() => import("@/components/TournamentSwipeDeck"), {
  ssr: false,
});
import { haptics } from "@/lib/haptics";
import { shouldSkipHeavyWebGL } from "@/lib/perfTier";
import { useCMS } from "@/context/CMSContext";
import {
  Calendar,
  MapPin,
  Users,
  Trophy,
  Clock,
  ExternalLink,
  Globe,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Tag,
} from "lucide-react";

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

export type ShowcaseMode = "slide" | "cards" | "grid";

export interface ShowcaseTournamentItem {
  id: string;
  isBds?: boolean;
  title: string;
  organizer?: string;
  city?: string;
  locationType?: string;
  venue?: string;
  venueMapUrl?: string;
  isLocationTba?: boolean;
  categories?: string[];
  category?: string;
  format?: string;
  dates?: string;
  startDate?: string;
  endDate?: string;
  teamFee?: string;
  isFeeTba?: boolean;
  totalSlots?: number | string;
  isSlotsTba?: boolean;
  imageUrl?: string;
  status?: string;
  description?: string;
  facebookEventUrl?: string;
  isFacebookUrlTba?: boolean;
  preRegUrl?: string;
  isPreRegTba?: boolean;
  activeFormType?: string;
  preRegForm?: unknown;
  slotConfirmationForm?: unknown;
}

interface ShowcaseModeToggleProps {
  value: ShowcaseMode;
  onChange: (mode: ShowcaseMode) => void;
  modes?: ShowcaseMode[];
  compact?: boolean;
}

function StripIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 14" fill="none" className={className} aria-hidden="true">
      <rect x="1" y="3" width="3" height="8" rx="0.8" stroke="currentColor" strokeWidth="1.4" opacity="0.55" />
      <rect x="5.5" y="1.5" width="7" height="11" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <rect x="14" y="3" width="3" height="8" rx="0.8" stroke="currentColor" strokeWidth="1.4" opacity="0.55" />
    </svg>
  );
}

function CardsStackIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="4.5" width="9" height="9.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5 2.5h6.5a2 2 0 0 1 2 2V11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}

function Grid2x2Icon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="9" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="2" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="9" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function ShowcaseModeToggle({
  value,
  onChange,
  modes = ["slide", "cards", "grid"],
  compact = false,
}: ShowcaseModeToggleProps) {
  const activeIdx = Math.max(0, modes.indexOf(value));
  const labels: Record<ShowcaseMode, string> = {
    slide: "Slide",
    cards: "Cards",
    grid: "Grid",
  };

  return (
    <div
      role="radiogroup"
      aria-label="Tournament View Mode"
      className={`inline-flex items-center p-1 rounded-full glass-surface-subtle bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs gap-0.5 ${
        compact ? "h-[38px]" : "h-[40px]"
      }`}
    >
      {modes.map((m) => {
        const isActive = value === m;
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={labels[m]}
            onClick={() => {
              if (value !== m) {
                haptics.squeeze();
                onChange(m);
              }
            }}
            className={`relative flex items-center justify-center rounded-full font-bold transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer select-none active:scale-95 ${
              compact ? "h-[28px] text-[10.5px] min-[430px]:text-[11px]" : "h-[30px] text-xs"
            } ${
              isActive
                ? compact
                  ? "px-1.5 min-[430px]:px-2.5 sm:px-3 gap-1 sm:gap-1.5 text-[#293581] dark:text-white bg-gradient-to-br from-white to-[#F0F4FF] dark:from-[#4374DA]/35 dark:to-[#141D3A]/60 border border-white/90 dark:border-[#96CCDE]/20 shadow-[0_2px_8px_-1px_rgba(11,37,69,0.16)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
                  : "px-2.5 sm:px-3 gap-1.5 text-[#293581] dark:text-white bg-gradient-to-br from-white to-[#F0F4FF] dark:from-[#4374DA]/35 dark:to-[#141D3A]/60 border border-white/90 dark:border-[#96CCDE]/20 shadow-[0_2px_8px_-1px_rgba(11,37,69,0.16)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
                : compact
                ? "px-0.5 min-[400px]:px-1 min-[430px]:px-1.5 sm:px-2 border border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                : "px-2 border border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            {m === "slide" && <StripIcon className="w-3.5 h-3.5 shrink-0" />}
            {m === "cards" && <CardsStackIcon className="w-3.5 h-3.5 shrink-0" />}
            {m === "grid" && <Grid2x2Icon className="w-3.5 h-3.5 shrink-0" />}
            {isActive && <span>{labels[m]}</span>}
          </button>
        );
      })}
    </div>
  );
}

function CrosshairPlus({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 14 14"
      fill="none"
      className={`w-3.5 h-3.5 text-[#293581] dark:text-[#96CCDE] ${className}`}
      aria-hidden="true"
    >
      <path d="M7 1V13M1 7H13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

interface TournamentCameraShowcaseProps {
  tournaments: ShowcaseTournamentItem[];
  todayStr: string;
  getTournamentEndDateKey: (t: ShowcaseTournamentItem) => string;
  onOpenPreRegister: (title: string, formId?: string) => void;
  mode: ShowcaseMode;
  filterKey?: string;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const RELATIVE_SLOTS = [-3, -2, -1, 0, 1, 2, 3];

export default function TournamentCameraShowcase({
  tournaments,
  todayStr,
  getTournamentEndDateKey,
  onOpenPreRegister,
  mode,
  filterKey = "",
}: TournamentCameraShowcaseProps) {
  const { tournamentForms } = useCMS();
  const [renderedMode, setRenderedMode] = useState<ShowcaseMode>(mode);
  const [phase, setPhase] = useState<"idle" | "exiting" | "entering">("idle");
  const [filterPulse, setFilterPulse] = useState(false);

  const [activeIndex, setActiveIndex] = useState(0);
  const [baseOffsetIdx, setBaseOffsetIdx] = useState(0);
  const [isDetailFlipped, setIsDetailFlipped] = useState(false);

  const [detailIndex, setDetailIndex] = useState(0);

  useEffect(() => {
    setIsDetailFlipped(false);
    const t = setTimeout(() => setDetailIndex(activeIndex), 90);
    return () => clearTimeout(t);
  }, [activeIndex, filterKey]);

  const stageRef = useRef<HTMLDivElement>(null);
  const orbitRef = useRef<HTMLDivElement>(null);
  const slotRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const imgRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const cardFrameRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const chromaRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const parallaxRefs = useRef<(HTMLDivElement | null)[]>([]);

  const offsetRef = useRef(2.4);
  const goalRef = useRef(2.4);
  const velocityRef = useRef(0);
  const pullRef = useRef(0);
  const introRollingRef = useRef(true);
  const introStartedRef = useRef(false);
  const orbitXRef = useRef(0);
  const orbitYRef = useRef(0);
  const targetOrbitXRef = useRef(0);
  const targetOrbitYRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isWheelingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const dragMovedRef = useRef(false);
  const lastDragXRef = useRef(0);
  const lastDragTimeRef = useRef(0);
  const dragVelRef = useRef(0);
  const wheelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIndexRef = useRef(0);
  const baseIdxRef = useRef(0);
  const wakeLoopRef = useRef<(() => void) | null>(null);

  const wakeMotion = useCallback(() => {
    wakeLoopRef.current?.();
  }, []);

  const [dims, setDims] = useState({ vw: 1280, cardW: 438, cardH: 272, pitch: 468 });
  const [dimsReady, setDimsReady] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [useDomFallback, setUseDomFallback] = useState(false);
  const [accents, setAccents] = useState<Record<string, [number, number, number]>>({});
  const triggerIntroRoll = useCallback(() => {
    if (!introStartedRef.current) {
      introStartedRef.current = true;
      if (shouldSkipHeavyWebGL()) {
        introRollingRef.current = false;
        offsetRef.current = 0;
        goalRef.current = 0;
        velocityRef.current = 0;
      } else if (tournaments.length >= 3) {
        goalRef.current = 0;
        velocityRef.current = -1.6;
      } else {
        introRollingRef.current = false;
        offsetRef.current = 0;
        goalRef.current = 0;
        velocityRef.current = 0;
      }
      wakeMotion();
      if (typeof window !== "undefined") {
        (window as Window & { __bdsSliderReadyPath?: string }).__bdsSliderReadyPath =
          window.location.pathname.replace(/\/$/, "") || "/";
        window.dispatchEvent(new Event("bds:slider-ready"));
      }
    }
  }, [tournaments.length, wakeMotion]);

  const handleWebglFallback = useCallback(() => {
    setUseDomFallback(true);
    triggerIntroRoll();
  }, [triggerIntroRoll]);

  useIsomorphicLayoutEffect(() => {
    if (shouldSkipHeavyWebGL()) {
      setUseDomFallback(true);
      offsetRef.current = 0;
      goalRef.current = 0;
      velocityRef.current = 0;
      pullRef.current = 0;
      introRollingRef.current = false;
      introStartedRef.current = true;
    }
    const updateDims = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setIsDesktop(vw >= 1024);
      if (vw < 640) {
        const cardW = Math.min(252, Math.max(198, Math.round(vw * 0.64)));
        const cardH = Math.round(cardW * 0.625);
        setDims({ vw, cardW, cardH, pitch: cardW + 14 });
      } else if (vw < 1024) {
        const cardW = Math.min(372, Math.max(288, Math.round(vw * 0.48)));
        const cardH = Math.round(cardW * 0.62);
        setDims({ vw, cardW, cardH, pitch: cardW + 18 });
      } else {
        const cardH = Math.min(268, Math.max(195, Math.round(vh * 0.32)));
        const cardW = Math.round(cardH * 1.613);
        setDims({ vw, cardW, cardH, pitch: cardW + 26 });
      }
      setDimsReady(true);
    };
    updateDims();
    window.addEventListener("resize", updateDims);
    return () => window.removeEventListener("resize", updateDims);
  }, []);

  useEffect(() => {
    if (renderedMode !== "slide") setCanvasReady(false);
  }, [renderedMode]);

  // Mode transition state machine (Slide <-> Grid <-> Cards)
  useEffect(() => {
    if (mode === renderedMode) return;
    setPhase("exiting");
    const t1 = setTimeout(() => {
      setRenderedMode(mode);
      setPhase("entering");
      const t2 = setTimeout(() => setPhase("idle"), 520);
      return () => clearTimeout(t2);
    }, 240);
    return () => clearTimeout(t1);
  }, [mode, renderedMode]);

  // Reset strip position on filter change with smooth optical focus-rack
  useEffect(() => {
    if (!introStartedRef.current && count >= 3) {
      offsetRef.current = 2.4;
      goalRef.current = 2.4;
      velocityRef.current = 0;
    } else {
      offsetRef.current = 0;
      goalRef.current = 0;
      velocityRef.current = 0;
    }
    pullRef.current = 0;
    activeIndexRef.current = 0;
    baseIdxRef.current = 0;
    setActiveIndex(0);
    setBaseOffsetIdx(0);
    if (filterKey) {
      setFilterPulse(true);
      const t = setTimeout(() => setFilterPulse(false), 380);
      return () => clearTimeout(t);
    }
  }, [filterKey]);

  const count = tournaments.length;

  const applySlotTransforms = useCallback(() => {
    if (renderedMode !== "slide" || count === 0) return;
    const currentBase = Math.round(offsetRef.current);
    const slots = count >= 3 ? RELATIVE_SLOTS : count === 2 ? [0, 1] : [0];
    const cameraScale = 1 / (1 + pullRef.current * 0.9);
    const stepX = dims.cardW + (dims.vw >= 1024 ? 26 : dims.vw >= 640 ? 18 : 14);

    for (let i = 0; i < slots.length; i++) {
      const slotIdx = count >= 3 ? currentBase + slots[i] : slots[i];
      const slotEl = slotRefMap.current.get(slotIdx);
      if (!slotEl) continue;

      const rel = slotIdx - offsetRef.current;
      const absRel = Math.abs(rel);

      const focusScale = Math.max(0.62, 1.07 - Math.pow(absRel, 0.9) * 0.25);
      const scale = focusScale * cameraScale;
      const flareY = 1 + Math.pow(Math.max(0, absRel - 0.35), 1.85) * 0.16;
      const squeezeAmt = Math.min(0.055, Math.abs(velocityRef.current) * 0.018);
      const speedStretch =
        1 + Math.min(0.14, Math.abs(velocityRef.current) * 0.038 * Math.min(1, absRel));
      const scaleX = scale * speedStretch * (1 + squeezeAmt * 1.35);
      const scaleY = scale * flareY * (1 - squeezeAmt);
      const skewX = Math.max(
        -7.5,
        Math.min(7.5, velocityRef.current * -2.2 * Math.min(1, absRel))
      );
      const x = rel * stepX * cameraScale;
      const z = 36 - Math.pow(absRel, 1.2) * 105 - pullRef.current * 140;
      const centerTiltWeight = Math.max(0, 1 - absRel * 1.4);
      const tiltY = orbitXRef.current * 9 * centerTiltWeight;
      const tiltX = orbitYRef.current * -6.5 * centerTiltWeight;
      const rotY = Math.max(-54, Math.min(54, -rel * 30)) + tiltY;
      const blurPx = Math.min(
        8.5,
        Math.pow(Math.max(0, absRel - 0.14), 1.38) * 2.5 + pullRef.current * 2.0
      );
      const chromaPx =
        absRel > 0.72 || Math.abs(velocityRef.current) > 0.35
          ? Math.min(7, Math.max(0, absRel - 0.65) * 3.4 + Math.abs(velocityRef.current) * 1.35)
          : 0;
      const alpha = Math.max(0, Math.min(1, 1 - Math.max(0, absRel - 0.25) * 0.2));

      slotEl.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(
        1
      )}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${tiltX.toFixed(
        2
      )}deg) skewX(${skewX.toFixed(2)}deg) scale3d(${scaleX.toFixed(4)}, ${scaleY.toFixed(
        4
      )}, 1)`;
      slotEl.style.opacity = alpha.toFixed(3);
      const filterParts: string[] = [];
      if (blurPx > 0.12) filterParts.push(`blur(${blurPx.toFixed(2)}px)`);
      if (chromaPx > 0.25) {
        filterParts.push(
          `drop-shadow(${chromaPx.toFixed(1)}px 0 0 rgba(56,189,248,0.55)) drop-shadow(${(
            -chromaPx
          ).toFixed(1)}px 0 0 rgba(244,63,94,0.48))`
        );
      }
      slotEl.style.filter = filterParts.length > 0 ? filterParts.join(" ") : "none";
      slotEl.style.zIndex = String(10 - Math.round(absRel));

      const cardFrame = cardFrameRefMap.current.get(slotIdx);
      if (cardFrame) {
        const curveAmt = Math.max(0, Math.min(1, absRel - 0.6));
        cardFrame.style.borderRadius =
          curveAmt > 0.05
            ? `${16 + Math.round(curveAmt * 18)}px / ${16 + Math.round(curveAmt * 28)}px`
            : "16px";
      }

      const chromaEl = chromaRefMap.current.get(slotIdx);
      if (chromaEl) {
        if (chromaPx > 0.25) {
          chromaEl.style.opacity = Math.min(1, chromaPx / 5).toFixed(2);
          chromaEl.style.boxShadow = `inset ${chromaPx.toFixed(
            1
          )}px 0 14px rgba(56,189,248,0.55), inset ${(-chromaPx).toFixed(
            1
          )}px 0 14px rgba(244,63,94,0.48)`;
        } else {
          chromaEl.style.opacity = "0";
        }
      }

      const imgWrap = imgRefMap.current.get(slotIdx);
      if (imgWrap) {
        const imgScale = 1 + Math.min(0.08, absRel * 0.035 + pullRef.current * 0.08);
        imgWrap.style.transform = `scale(${imgScale.toFixed(4)})`;
      }
    }
  }, [renderedMode, count, dims.cardW, dims.vw]);

  useLayoutEffect(() => {
    applySlotTransforms();
  }, [baseOffsetIdx, applySlotTransforms]);

  const stepBy = useCallback(
    (delta: number) => {
      if (count <= 1) return;
      introRollingRef.current = false;
      if (count < 3) {
        goalRef.current = Math.max(0, Math.min(count - 1, Math.round(goalRef.current + delta)));
      } else {
        goalRef.current = Math.round(goalRef.current + delta);
      }
      wakeMotion();
    },
    [count, wakeMotion]
  );

  // Keyboard navigation in Slide mode
  useEffect(() => {
    if (renderedMode !== "slide" || count <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") stepBy(1);
      else if (e.key === "ArrowLeft") stepBy(-1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [renderedMode, count, stepBy]);

  // 60-144fps Critically-Damped Spring + Velocity Camera Pull RAF Loop (pauses when offscreen or hidden)
  useEffect(() => {
    if (renderedMode !== "slide" || count === 0) return;

    let rafId = 0;
    let lastTime = performance.now();
    let inView = true;
    let disposed = false;

    const tick = (now: number) => {
      rafId = 0;
      if (disposed || !inView || document.hidden) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (isDraggingRef.current) {
        offsetRef.current = goalRef.current;
        const targetPull = 0.22 * (1 - Math.exp(-Math.abs(dragVelRef.current) / 3.4));
        pullRef.current += (targetPull - pullRef.current) * (1 - Math.pow(1 - 0.22, dt * 60));
      } else {
        const k = introRollingRef.current ? 3.8 : isWheelingRef.current ? 7.2 : 5.8;
        const n = offsetRef.current - goalRef.current;
        const r = (velocityRef.current + k * n) * dt;
        const e = Math.exp(-k * dt);
        offsetRef.current = goalRef.current + (n + r) * e;
        velocityRef.current = (velocityRef.current - r * k) * e;

        if (
          introRollingRef.current &&
          introStartedRef.current &&
          Math.abs(offsetRef.current - goalRef.current) < 0.08 &&
          Math.abs(velocityRef.current) < 0.12
        ) {
          introRollingRef.current = false;
        }

        const targetPull = 0.26 * (1 - Math.exp(-Math.abs(velocityRef.current) / 3.4));
        const pullRate =
          targetPull > pullRef.current
            ? 1 - Math.pow(1 - 0.19, dt * 60)
            : 1 - Math.pow(1 - 0.048, dt * 60);
        pullRef.current += (targetPull - pullRef.current) * pullRate;

        const orbitRate = 1 - Math.pow(0.93, dt * 60);
        orbitXRef.current += (targetOrbitXRef.current - orbitXRef.current) * orbitRate;
        orbitYRef.current += (targetOrbitYRef.current - orbitYRef.current) * orbitRate;
      }

      if (useDomFallback && orbitRef.current) {
        orbitRef.current.style.transform = `rotateY(${(
          orbitXRef.current * 3.5
        ).toFixed(2)}deg) rotateX(${(orbitYRef.current * -2).toFixed(2)}deg)`;
      }

      const currentBase = Math.round(offsetRef.current);
      if (currentBase !== baseIdxRef.current) {
        baseIdxRef.current = currentBase;
        if (useDomFallback) {
          setBaseOffsetIdx(currentBase);
        }
      }

      const wrappedActive =
        count >= 3
          ? ((currentBase % count) + count) % count
          : Math.max(0, Math.min(count - 1, currentBase));

      if (wrappedActive !== activeIndexRef.current) {
        activeIndexRef.current = wrappedActive;
        setActiveIndex(wrappedActive);
        if (!introRollingRef.current) {
          haptics.squeeze();
        }
      }

      if (useDomFallback) {
        applySlotTransforms();
      }

      const settled =
        !isDraggingRef.current &&
        !isWheelingRef.current &&
        Math.abs(offsetRef.current - goalRef.current) < 0.0015 &&
        Math.abs(velocityRef.current) < 0.0015 &&
        pullRef.current < 0.0015 &&
        Math.abs(orbitXRef.current - targetOrbitXRef.current) < 0.0015 &&
        Math.abs(orbitYRef.current - targetOrbitYRef.current) < 0.0015;

      if (settled) {
        offsetRef.current = goalRef.current;
        velocityRef.current = 0;
        pullRef.current = 0;
        orbitXRef.current = targetOrbitXRef.current;
        orbitYRef.current = targetOrbitYRef.current;
        if (useDomFallback) {
          applySlotTransforms();
        }
        return;
      }

      if (!disposed && inView && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (!disposed && inView && !document.hidden && !rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    wakeLoopRef.current = startLoop;
    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else if (inView) startLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    let io: IntersectionObserver | null = null;
    const stageEl = stageRef.current;
    if (stageEl && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          inView = Boolean(entries[0]?.isIntersecting);
          if (inView) startLoop();
          else stopLoop();
        },
        { rootMargin: "240px 0px" }
      );
      io.observe(stageEl);
    } else {
      startLoop();
    }

    return () => {
      disposed = true;
      stopLoop();
      if (wakeLoopRef.current === startLoop) {
        wakeLoopRef.current = null;
      }
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [renderedMode, count, applySlotTransforms, useDomFallback]);

  // Subtle vertical image parallax in Grid mode
  useEffect(() => {
    if (renderedMode !== "grid" || count === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafId = 0;
    const updateParallax = () => {
      rafId = 0;
      const vh = window.innerHeight || 800;
      for (const el of parallaxRefs.current) {
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > vh) continue;
        const center = rect.top + rect.height / 2;
        const shift = (0.5 - center / vh) * 18;
        el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0) scale(1.09)`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [renderedMode, count]);

  // Device gyroscope 3D tilt for mobile & tablet in Slide mode
  useEffect(() => {
    if (renderedMode !== "slide" || count === 0) return;
    if (typeof window === "undefined" || window.innerWidth >= 1024 || shouldSkipHeavyWebGL()) {
      return;
    }
    const policy = (document as Document & {
      featurePolicy?: { allowsFeature?: (f: string) => boolean };
      permissionsPolicy?: { allowsFeature?: (f: string) => boolean };
    }).permissionsPolicy || (document as Document & { featurePolicy?: { allowsFeature?: (f: string) => boolean } }).featurePolicy;
    if (policy?.allowsFeature && !policy.allowsFeature("gyroscope")) {
      return;
    }

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma === "number") {
        targetOrbitXRef.current = Math.max(-1, Math.min(1, e.gamma / 28));
      }
      if (typeof e.beta === "number") {
        targetOrbitYRef.current = Math.max(-1, Math.min(1, (e.beta - 45) / 28));
      }
    };

    window.addEventListener("deviceorientation", onOrientation, true);
    return () => window.removeEventListener("deviceorientation", onOrientation, true);
  }, [renderedMode, count]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || count <= 1) return;
    introRollingRef.current = false;
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartOffsetRef.current = offsetRef.current;
    dragMovedRef.current = false;
    lastDragXRef.current = e.clientX;
    lastDragTimeRef.current = performance.now();
    dragVelRef.current = 0;
    wakeMotion();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      targetOrbitXRef.current = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      targetOrbitYRef.current = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      wakeMotion();
    }

    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 5 && !dragMovedRef.current) {
      dragMovedRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    }

    const stepX = dims.cardW + (dims.vw >= 1024 ? 26 : dims.vw >= 640 ? 18 : 14);
    const now = performance.now();
    const dtMs = Math.max(1, now - lastDragTimeRef.current);
    dragVelRef.current = ((e.clientX - lastDragXRef.current) / dtMs) * (1000 / stepX);
    lastDragXRef.current = e.clientX;
    lastDragTimeRef.current = now;

    let nextGoal = dragStartOffsetRef.current - dx / stepX;
    if (count < 3) {
      if (nextGoal < 0) nextGoal *= 0.22;
      else if (nextGoal > count - 1) nextGoal = count - 1 + (nextGoal - (count - 1)) * 0.22;
    }
    goalRef.current = nextGoal;
    wakeMotion();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (dragMovedRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }

    const flick = Math.max(-1, Math.min(1, dragVelRef.current * 0.22));
    let settled = Math.round(goalRef.current - flick);
    if (count < 3) settled = Math.max(0, Math.min(count - 1, settled));
    velocityRef.current = -dragVelRef.current;
    goalRef.current = settled;
    wakeMotion();
  };

  // Native non-passive mouse-wheel slide triggering when pointer is over Slide stage
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || renderedMode !== "slide" || count <= 1) return;

    let wheelAccum = 0;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      let delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= 320;
      if (Math.abs(delta) < 1) return;

      e.preventDefault();
      e.stopPropagation();

      introRollingRef.current = false;
      isWheelingRef.current = true;
      wheelAccum += delta;

      const stepX = dims.cardW + (dims.vw >= 1024 ? 26 : dims.vw >= 640 ? 18 : 14);
      let nextGoal = goalRef.current + delta / stepX;
      if (count < 3) nextGoal = Math.max(0, Math.min(count - 1, nextGoal));
      goalRef.current = nextGoal;
      wakeMotion();

      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = setTimeout(() => {
        isWheelingRef.current = false;
        let snapped = Math.round(goalRef.current);
        if (snapped === Math.round(offsetRef.current) && Math.abs(wheelAccum) >= 36) {
          snapped += wheelAccum > 0 ? 1 : -1;
        }
        if (count < 3) snapped = Math.max(0, Math.min(count - 1, snapped));
        goalRef.current = snapped;
        wheelAccum = 0;
        wakeMotion();
      }, 140);
    };

    stageEl.addEventListener("wheel", onWheel, { passive: false });
    return () => stageEl.removeEventListener("wheel", onWheel);
  }, [renderedMode, count, dims.cardW, dims.vw, wakeMotion]);

  const renderActions = (tournament: ShowcaseTournamentItem) => {
    const endKey = getTournamentEndDateKey(tournament);
    const isEnded = Boolean(endKey && endKey < todayStr);
    const isBds = Boolean(
      tournament.isBds || tournament.organizer === "Bangladesh Debaters Society"
    );
    const isBdsPreRegOpen = !isEnded && isBds && tournament.status === "Pre-Registration Open";
    const isCircuitPreReg =
      !isEnded &&
      !isBds &&
      Boolean(
        tournament.preRegUrl &&
          !tournament.isPreRegTba &&
          tournament.preRegUrl.trim() !== "" &&
          tournament.preRegUrl.trim().toUpperCase() !== "TBA"
      );
    const hasPreReg = isBdsPreRegOpen || isCircuitPreReg;
    const hasEventUrl = Boolean(
      tournament.facebookEventUrl &&
        !tournament.isFacebookUrlTba &&
        tournament.facebookEventUrl.trim() !== "" &&
        tournament.facebookEventUrl.trim().toUpperCase() !== "TBA"
    );

    return (
      <div className="relative z-10 pt-3 border-t border-slate-200/60 dark:border-white/10 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-2.5 w-full">
        {isBdsPreRegOpen &&
          (tournament.preRegUrl &&
          !tournament.isPreRegTba &&
          tournament.preRegUrl.trim() !== "" &&
          tournament.preRegUrl.trim().toUpperCase() !== "TBA" ? (
            <a
              href={tournament.preRegUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto sm:flex-1 sm:min-w-[140px] min-w-0 min-h-[42px] px-3.5 py-2 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] leading-tight flex items-center justify-center text-center gap-1.5 sm:whitespace-nowrap active:scale-[0.98] transition shadow-xs"
            >
              <span>{getActiveEventForm(tournament as never, tournamentForms).ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </a>
          ) : (
            getActiveEventForms(tournament as never, tournamentForms).map((formItem, fIdx) => (
              <button
                key={formItem.formId || `form-${fIdx}`}
                type="button"
                onClick={() => onOpenPreRegister(tournament.title, formItem.formId)}
                className={`w-full sm:w-auto sm:flex-1 sm:min-w-[140px] min-w-0 min-h-[42px] px-3.5 py-2 rounded-xl font-bold text-xs sm:text-[13px] leading-tight flex items-center justify-center text-center gap-1.5 sm:whitespace-nowrap active:scale-[0.98] transition shadow-xs cursor-pointer ${
                  fIdx === 0 ? "btn-bds-primary" : "btn-bds-shader"
                }`}
              >
                <span>{formItem.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            ))
          ))}

        {isCircuitPreReg && (
          <a
            href={tournament.preRegUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Pre-register for ${tournament.title}`}
            className="w-full sm:w-auto sm:flex-1 min-w-0 min-h-[42px] px-3.5 py-2 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] leading-tight flex items-center justify-center text-center gap-1.5 sm:whitespace-nowrap active:scale-[0.98] transition shadow-xs"
          >
            <span>Pre-Register</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </a>
        )}

        {hasEventUrl ? (
          <a
            href={tournament.facebookEventUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`See ${tournament.title} event on Facebook`}
            className={`min-w-0 min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-[13px] leading-tight font-bold flex items-center justify-center text-center gap-1.5 sm:whitespace-nowrap active:scale-[0.98] transition ${
              hasPreReg ? "w-full sm:w-auto sm:flex-1 btn-bds-secondary" : "w-full btn-bds-primary shadow-xs"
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
          >
            <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
            <span>Event Not Launched</span>
          </div>
        )}
      </div>
    );
  };

  if (count === 0) return null;

  const phaseStyle: React.CSSProperties =
    phase === "exiting"
      ? renderedMode === "slide"
        ? {
            opacity: 0,
            transform: "scale(0.94)",
            transition: "transform 200ms ease-in, opacity 180ms ease-in",
          }
        : {
            opacity: 0,
            transform: "translate3d(0, -24px, 0)",
            transition: "transform 200ms ease-in, opacity 180ms ease-in",
          }
      : phase === "entering"
      ? {
          opacity: 1,
          transform: "none",
          transition: "transform 360ms cubic-bezier(0.16, 1, 0.3, 1), opacity 280ms ease",
        }
      : {
          opacity: filterPulse ? 0.82 : 1,
          transition: "opacity 200ms ease",
        };

  if (renderedMode === "cards" && !isDesktop) {
    return (
      <div style={phaseStyle}>
        <TournamentSwipeDeck
          tournaments={tournaments as never}
          todayStr={todayStr}
          getTournamentEndDateKey={getTournamentEndDateKey as never}
          onOpenPreRegister={onOpenPreRegister}
        />
      </div>
    );
  }

  if (renderedMode === "grid") {
    return (
      <div style={phaseStyle} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {tournaments.map((tournament, idx) => {
          const cats = getTournamentCategories(tournament as never);
          return (
            <div
              key={tournament.id}
              style={{ animationDelay: `${Math.min(Math.floor(idx / 3) * 90 + (idx % 3) * 45, 360)}ms` }}
              className="relative bds-cv-auto bds-grid-row-rise editorial-card rounded-3xl p-5 sm:p-6 gap-4 text-[#0B2545] dark:text-white flex flex-col justify-between overflow-visible group transition-all duration-300"
            >
              {/* 4 Corner Hover Crosshairs */}
              <div className="pointer-events-none absolute -top-1.5 -left-1.5 opacity-0 group-hover:opacity-100 -translate-x-2 -translate-y-2 group-hover:translate-x-0 group-hover:translate-y-0 transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] z-20">
                <CrosshairPlus />
              </div>
              <div className="pointer-events-none absolute -top-1.5 -right-1.5 opacity-0 group-hover:opacity-100 translate-x-2 -translate-y-2 group-hover:translate-x-0 group-hover:translate-y-0 transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] z-20">
                <CrosshairPlus />
              </div>
              <div className="pointer-events-none absolute -bottom-1.5 -left-1.5 opacity-0 group-hover:opacity-100 -translate-x-2 translate-y-2 group-hover:translate-x-0 group-hover:translate-y-0 transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] z-20">
                <CrosshairPlus />
              </div>
              <div className="pointer-events-none absolute -bottom-1.5 -right-1.5 opacity-0 group-hover:opacity-100 translate-x-2 translate-y-2 group-hover:translate-x-0 group-hover:translate-y-0 transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] z-20">
                <CrosshairPlus />
              </div>

              <div className="relative z-10 space-y-4">
                {/* Clean Banner with Scroll Parallax & Kinetic Progress Rule */}
                <div className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-900">
                  <div
                    ref={(el) => {
                      parallaxRefs.current[idx] = el;
                    }}
                    className="w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] will-change-transform"
                  >
                    <BlurUpImage
                      src={tournament.imageUrl || "/images/bds-default-cover.jpg"}
                      alt={tournament.title}
                      sizes="(max-width: 640px) 92vw, (max-width: 1024px) 50vw, 420px"
                      fallbackText={tournament.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      containerClassName="w-full h-full"
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/15">
                    <div className="h-full bg-[#4374DA] dark:bg-[#96CCDE] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]" />
                  </div>
                </div>

                <div>
                  <h2 className="text-lg sm:text-xl font-bold font-editorial-en tracking-tight group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors line-clamp-2">
                    {tournament.title}
                  </h2>
                  <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                    Organized by:{" "}
                    <strong className="text-slate-700 dark:text-slate-200 font-semibold">
                      {tournament.organizer || "Bangladesh Debaters Society"}
                    </strong>
                  </div>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-2 p-3.5 bg-slate-50/90 dark:bg-white/[0.04] rounded-2xl border border-slate-200/80 dark:border-white/10">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                      <Tag className="w-3.5 h-3.5 text-slate-400" />
                      <span>Category &amp; Format:</span>
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-right break-words leading-snug">
                      {cats.join(", ")} • {tournament.format || "AP"}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>Location:</span>
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-right break-words leading-snug">
                      {tournament.isLocationTba || tournament.locationType === "TBA" ? (
                        <span className="text-amber-600 dark:text-amber-400 font-bold">TBA</span>
                      ) : tournament.locationType === "Online" ? (
                        <span className="text-[#4374DA] dark:text-[#96CCDE] font-bold inline-flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          <span>Online (Virtual)</span>
                        </span>
                      ) : (
                        [tournament.venue, tournament.city].filter(Boolean).join(", ") || "Bangladesh"
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Schedule:</span>
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                      {tournament.startDate
                        ? formatDateRange(tournament.startDate, tournament.endDate)
                        : tournament.dates}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                      <Trophy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Registration Fee:</span>
                    </span>
                    <strong
                      className={`text-right font-bold ${
                        tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA"
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      {tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA"
                        ? "TBA"
                        : sanitizeFeeDisplay(tournament.teamFee || "TBA")}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>Total Slots:</span>
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                      {tournament.isSlotsTba || String(tournament.totalSlots).toUpperCase() === "TBA"
                        ? "TBA"
                        : `${tournament.totalSlots || 32} Teams Cap`}
                    </span>
                  </div>
                </div>
              </div>

              {renderActions(tournament)}
            </div>
          );
        })}
      </div>
    );
  }

  // SLIDE MODE (WebGL Curved Camera-Tape Roll + Barrel Lens + Water Reflection + RGB Prism)
  const slots = count >= 3 ? RELATIVE_SLOTS : count === 2 ? [0, 1] : [0];
  const activeTournament = tournaments[detailIndex] || tournaments[activeIndex] || tournaments[0];
  const activeCats = getTournamentCategories(activeTournament as never);
  const [ar, ag, ab] = accents[activeTournament.id] || hashAccent(activeTournament.id);
  const rawActiveImg = activeTournament.imageUrl || "/images/bds-default-cover.jpg";
  const blurBgSrc = canOptimizeWithNextImage(rawActiveImg)
    ? `/_next/image?url=${encodeURIComponent(rawActiveImg)}&w=96&q=50`
    : rawActiveImg;
  const stageH = dims.cardH + (dims.vw >= 1024 ? 188 : dims.vw >= 640 ? 148 : 124);

  return (
    <div style={phaseStyle} className="space-y-2 sm:space-y-3 select-none">
      {/* Full-Bleed Concave Wide-Angle Camera Tape Roll */}
      <div
        ref={stageRef}
        data-wheel-carousel="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={(e) => {
          if (useDomFallback || dragMovedRef.current) return;
          const rect = stageRef.current?.getBoundingClientRect();
          if (!rect) return;
          const dxFromCenter = e.clientX - (rect.left + rect.width / 2);
          if (Math.abs(dxFromCenter) > dims.cardW * 0.52 && count > 1) {
            stepBy(dxFromCenter > 0 ? 1 : -1);
          } else {
            haptics.squeeze();
            setIsDetailFlipped((prev) => !prev);
          }
        }}
        onDragStart={(e) => e.preventDefault()}
        onPointerLeave={() => {
          targetOrbitXRef.current = 0;
          targetOrbitYRef.current = 0;
          wakeMotion();
        }}
        style={{
          height: `${stageH}px`,
          touchAction: "pan-y",
          perspective: useDomFallback ? "780px" : undefined,
          perspectiveOrigin: useDomFallback ? "50% 50%" : undefined,
        }}
        className="relative left-1/2 -translate-x-1/2 w-screen -my-10 sm:-my-12 lg:-my-14 overflow-x-clip overflow-y-visible flex items-center justify-center cursor-grab active:cursor-grabbing"
      >
        {/* Ambient Artwork-Tinted Center Shadow */}
        <img
          src={blurBgSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
          style={{
            width: `${dims.cardW}px`,
            height: `${dims.cardH}px`,
          }}
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-3xl object-cover blur-[38px] saturate-[190%] opacity-[0.34] dark:opacity-[0.52] transition-opacity duration-500 z-0"
        />

        {!useDomFallback ? (
          <>
            {dimsReady && (
              <TournamentTapeRollCanvas
                items={tournaments}
                cardW={dims.cardW}
                cardH={dims.cardH}
                stageW={dims.vw}
                stageH={stageH}
                offsetRef={offsetRef}
                velocityRef={velocityRef}
                pullRef={pullRef}
                orbitXRef={orbitXRef}
                orbitYRef={orbitYRef}
                filterBlur={filterPulse ? 1 : 0}
                onFallbackNeeded={handleWebglFallback}
                onReady={() => {
                  setCanvasReady(true);
                  triggerIntroRoll();
                }}
              />
            )}
          </>
        ) : (
          <div
            ref={orbitRef}
            className="relative w-full h-full flex items-center justify-center"
            style={{ transformStyle: "preserve-3d" }}
          >
            {slots.map((slotOffset) => {
              const slotIdx = count >= 3 ? baseOffsetIdx + slotOffset : slotOffset;
              const itemIdx =
                count >= 3
                  ? ((slotIdx % count) + count) % count
                  : Math.max(0, Math.min(count - 1, slotIdx));
              const item = tournaments[itemIdx];
              if (!item) return null;

              return (
                <div
                  key={slotIdx}
                  ref={(el) => {
                    if (el) slotRefMap.current.set(slotIdx, el);
                    else slotRefMap.current.delete(slotIdx);
                  }}
                  onClick={() => {
                    if (dragMovedRef.current) return;
                    const rel = slotIdx - offsetRef.current;
                    if (Math.abs(rel) >= 0.45) {
                      stepBy(Math.round(rel));
                    }
                  }}
                  style={{
                    width: `${dims.cardW}px`,
                    height: `${dims.cardH}px`,
                    willChange: "transform, opacity",
                  }}
                  className="absolute"
                >
                  <div
                    ref={(el) => {
                      if (el) cardFrameRefMap.current.set(slotIdx, el);
                      else cardFrameRefMap.current.delete(slotIdx);
                    }}
                    className="relative z-10 w-full h-full rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/15 bg-slate-900"
                  >
                    <div
                      ref={(el) => {
                        if (el) imgRefMap.current.set(slotIdx, el);
                        else imgRefMap.current.delete(slotIdx);
                      }}
                      className="w-full h-full will-change-transform"
                    >
                      <BlurUpImage
                        src={item.imageUrl || "/images/bds-default-cover.jpg"}
                        alt={item.title}
                        sizes="(max-width: 640px) 92vw, (max-width: 1024px) 50vw, 420px"
                        fallbackText={item.title}
                        className="w-full h-full object-cover pointer-events-none"
                        containerClassName="w-full h-full"
                      />
                    </div>
                    <div
                      ref={(el) => {
                        if (el) chromaRefMap.current.set(slotIdx, el);
                        else chromaRefMap.current.delete(slotIdx);
                      }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-150"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact Dissolving Editorial Caption & Spec Card (Swipeable & Click-to-Flip) */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button, a")) return;
          handlePointerDown(e);
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ perspective: "1200px", touchAction: "pan-y" }}
        className="relative z-20 max-w-2xl mx-auto cursor-grab active:cursor-grabbing select-none"
      >
        <div
          style={{
            transformStyle: "preserve-3d",
            transform: isDetailFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
            transition: "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className="relative"
        >
          {/* FRONT FACE */}
          <div
            aria-hidden={isDetailFlipped}
            inert={isDetailFlipped || undefined}
            onClick={(e) => {
              if (dragMovedRef.current) return;
              if ((e.target as HTMLElement).closest("button, a")) return;
              haptics.squeeze();
              setIsDetailFlipped((prev) => !prev);
            }}
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(0deg)",
              borderColor: `rgba(${ar}, ${ag}, ${ab}, 0.22)`,
              boxShadow: `0 18px 42px -14px rgba(${ar}, ${ag}, ${ab}, 0.16), 0 10px 24px -10px rgba(11, 37, 69, 0.12)`,
              pointerEvents: isDetailFlipped ? "none" : "auto",
            }}
            className="relative rounded-3xl p-4 sm:p-5 bg-white dark:bg-[#0D162B] border border-slate-200/90 dark:border-white/15 text-[#0B2545] dark:text-white overflow-hidden"
          >
            <img
              src={blurBgSrc}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              crossOrigin={blurBgSrc.startsWith("/") ? undefined : "anonymous"}
              onLoad={(e) => {
                if (!accents[activeTournament.id]) {
                  const rgb = sampleDominantRgb(e.currentTarget, activeTournament.id);
                  setAccents((prev) => ({ ...prev, [activeTournament.id]: rgb }));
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
              className="absolute inset-0 m-0 w-full h-full max-w-none object-cover blur-[44px] saturate-[180%] scale-125 opacity-[0.12] dark:opacity-[0.20] pointer-events-none z-0 transition-opacity duration-500"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 m-0 pointer-events-none z-0 transition-opacity duration-500"
              style={{
                background: `radial-gradient(70% 55% at 16% 0%, rgba(${ar}, ${ag}, ${ab}, 0.13) 0%, rgba(${ar}, ${ag}, ${ab}, 0.04) 52%, transparent 100%)`,
              }}
            />

            <div className="relative z-10 space-y-3">
              <div className="flex items-start justify-between gap-4">
              <div key={activeTournament.id} className="space-y-1 min-w-0 bds-detail-switch-in">
                <h2 className="text-xl sm:text-2xl font-bold font-editorial-en text-[#0B2545] dark:text-white leading-snug line-clamp-2 min-h-[2.75em]">
                  {activeTournament.title}
                </h2>
                <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                  Organized by:{" "}
                  <strong className="text-slate-700 dark:text-slate-200 font-semibold">
                    {activeTournament.organizer || "Bangladesh Debaters Society"}
                  </strong>
                </div>
              </div>

              {count > 1 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => stepBy(-1)}
                    aria-label="Previous tournament"
                    className="w-9 h-9 rounded-full bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-slate-200/80 dark:border-white/15 flex items-center justify-center text-[#0B2545] dark:text-white active:scale-95 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepBy(1)}
                    aria-label="Next tournament"
                    className="w-9 h-9 rounded-full bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-slate-200/80 dark:border-white/15 flex items-center justify-center text-[#0B2545] dark:text-white active:scale-95 transition cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div
              key={`${activeTournament.id}-specs`}
              className="relative z-10 grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 bds-detail-switch-in"
            >
              <div>
                <span className="text-slate-400 block mb-0.5">Category &amp; Format</span>
                <strong className="text-slate-800 dark:text-slate-200 font-semibold break-words leading-snug block">
                  {activeCats.join(", ")} • {activeTournament.format || "AP"}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Location</span>
                <strong className="text-slate-800 dark:text-slate-200 font-semibold break-words leading-snug block">
                  {activeTournament.isLocationTba || activeTournament.locationType === "TBA"
                    ? "TBA"
                    : activeTournament.locationType === "Online"
                    ? "Online (Virtual)"
                    : [activeTournament.venue, activeTournament.city].filter(Boolean).join(", ") ||
                      "Bangladesh"}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Schedule</span>
                <strong className="text-slate-800 dark:text-slate-200 font-semibold block">
                  {activeTournament.startDate
                    ? formatDateRange(activeTournament.startDate, activeTournament.endDate)
                    : activeTournament.dates || "TBA"}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Fee</span>
                <strong className="text-slate-800 dark:text-slate-200 font-bold block">
                  {activeTournament.isFeeTba || activeTournament.teamFee?.trim().toUpperCase() === "TBA"
                    ? "TBA"
                    : sanitizeFeeDisplay(activeTournament.teamFee || "TBA")}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Slots</span>
                <strong className="text-slate-800 dark:text-slate-200 font-semibold block">
                  {activeTournament.isSlotsTba ||
                  String(activeTournament.totalSlots).toUpperCase() === "TBA"
                    ? "TBA"
                    : `${activeTournament.totalSlots || 32} Teams`}
                </strong>
              </div>
            </div>

              <div key={`${activeTournament.id}-actions`} className="bds-detail-switch-in">
                {renderActions(activeTournament)}
              </div>
            </div>
          </div>

          {/* BACK FACE */}
          <div
            aria-hidden={!isDetailFlipped}
            inert={!isDetailFlipped || undefined}
            onClick={(e) => {
              if (dragMovedRef.current) return;
              if ((e.target as HTMLElement).closest("button, a")) return;
              haptics.squeeze();
              setIsDetailFlipped((prev) => !prev);
            }}
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
              borderColor: `rgba(${ar}, ${ag}, ${ab}, 0.22)`,
              boxShadow: `0 18px 42px -14px rgba(${ar}, ${ag}, ${ab}, 0.16), 0 10px 24px -10px rgba(11, 37, 69, 0.12)`,
              pointerEvents: isDetailFlipped ? "auto" : "none",
            }}
            className="absolute inset-0 rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3 bg-white dark:bg-[#0D162B] border border-slate-200/90 dark:border-white/15 text-[#0B2545] dark:text-white overflow-hidden"
          >
            {isDetailFlipped && (
              <img
                src={blurBgSrc}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
                style={{
                  maskImage:
                    "radial-gradient(85% 65% at 18% 0%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 45%, transparent 78%)",
                  WebkitMaskImage:
                    "radial-gradient(85% 65% at 18% 0%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 45%, transparent 78%)",
                }}
                className="absolute inset-0 w-full h-full max-w-none object-cover blur-[44px] saturate-[180%] scale-125 opacity-[0.10] dark:opacity-[0.18] pointer-events-none z-0"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none z-0"
              style={{
                background: `radial-gradient(70% 55% at 16% 0%, rgba(${ar}, ${ag}, ${ab}, 0.11) 0%, rgba(${ar}, ${ag}, ${ab}, 0.03) 52%, transparent 100%)`,
              }}
            />

            <div
              key={`${activeTournament.id}-back`}
              onWheel={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="relative z-10 flex-1 min-h-0 space-y-2.5 overflow-y-auto overscroll-contain no-scrollbar pr-1 bds-detail-switch-in"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#4374DA] dark:text-[#96CCDE]">
                  Tournament Details
                </span>
                <button
                  type="button"
                  onClick={() => {
                    haptics.squeeze();
                    setIsDetailFlipped(false);
                  }}
                  aria-label="Flip card to front"
                  className="w-8 h-8 rounded-full bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-slate-200/80 dark:border-white/15 text-slate-600 dark:text-slate-200 flex items-center justify-center shrink-0 transition active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
              <h3 className="text-lg sm:text-xl font-bold font-editorial-en text-[#0B2545] dark:text-white leading-snug">
                {activeTournament.title}
              </h3>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {activeTournament.organizer || "Bangladesh Debaters Society"} •{" "}
                {activeCats.join(", ")} • {activeTournament.format || "AP"} •{" "}
                {activeTournament.startDate
                  ? formatDateRange(activeTournament.startDate, activeTournament.endDate)
                  : activeTournament.dates || "TBA"}
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-[1.7] whitespace-pre-line">
                {formatTournamentDescription(activeTournament.description) ||
                  `Official ${activeTournament.format || "AP"} debating tournament organized by ${
                    activeTournament.organizer || "Bangladesh Debaters Society"
                  }.`}
              </p>
              {activeTournament.venueMapUrl && (
                <a
                  href={activeTournament.venueMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4374DA] dark:text-[#96CCDE] hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Open Venue on Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div key={`${activeTournament.id}-actions`} className="relative z-10 bds-detail-switch-in">
              {renderActions(activeTournament)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
