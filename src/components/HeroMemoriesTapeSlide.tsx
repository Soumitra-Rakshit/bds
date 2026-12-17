"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HERO_MEMORIES, type HeroMemoryItem } from "@/content/heroMemories";
import TournamentTapeRollCanvas, { type OilyTrailNode, type TapeRollItem } from "@/components/TournamentTapeRollCanvas";
import BlurUpImage from "@/components/BlurUpImage";
import { haptics } from "@/lib/haptics";
import { canOptimizeWithNextImage } from "@/lib/imageOptimization";
import { shouldSkipHeavyWebGL } from "@/lib/perfTier";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const RELATIVE_SLOTS = [-3, -2, -1, 0, 1, 2, 3];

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
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let totalW = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const lum = (r + g + b) / 3;
      if (lum < 26 || lum > 225) continue;
      const w = Math.pow(sat, 1.6) * 3.0 + 0.15;
      sumR += r * w;
      sumG += g * w;
      sumB += b * w;
      totalW += w;
    }
    if (totalW > 0) {
      return [
        Math.round(sumR / totalW),
        Math.round(sumG / totalW),
        Math.round(sumB / totalW),
      ];
    }
    return hashAccent(fallbackKey);
  } catch {
    return hashAccent(fallbackKey);
  }
}

interface HeroMemoriesTapeSlideProps {
  memories?: HeroMemoryItem[];
  className?: string;
  initialStep?: number;
  onSlideReady?: () => void;
}

function HeroMemoriesTapeSlide({
  memories = HERO_MEMORIES,
  className = "",
  initialStep = 0,
  onSlideReady,
}: HeroMemoriesTapeSlideProps) {
  const tapeItems = useMemo<TapeRollItem[]>(
    () =>
      memories.map((m) => ({
        id: m.id,
        title: m.title,
        imageUrl: m.originalSrc || m.src,
      })),
    [memories]
  );

  const count = tapeItems.length;

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (count > 0 && activeIndex >= count) {
      setActiveIndex(0);
      activeIndexRef.current = 0;
    }
  }, [activeIndex, count]);
  const [baseOffsetIdx, setBaseOffsetIdx] = useState(0);
  const [dims, setDims] = useState({
    vw: 390,
    cardW: 256,
    cardH: 302,
    stageH: 441,
    isMobileOrTablet: true,
  });
  const [dimsReady, setDimsReady] = useState(false);
  const [useDomFallback, setUseDomFallback] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [accents, setAccents] = useState<Record<string, [number, number, number]>>({});

  const stageRef = useRef<HTMLDivElement>(null);
  const orbitRef = useRef<HTMLDivElement>(null);
  const slotRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const imgRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const cardFrameRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const chromaRefMap = useRef<Map<number, HTMLDivElement>>(new Map());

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
  const baseGammaRef = useRef<number | null>(null);
  const baseBetaRef = useRef<number | null>(null);
  const gyroRequestedRef = useRef(false);
  const gyroHandlerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);
  const oilyTrailRef = useRef<OilyTrailNode[]>(
    Array.from({ length: 6 }, () => ({ x: 0.5, y: 0.5, strength: 0, radius: 0.098 }))
  );
  const oilyActiveRef = useRef(false);
  const oilyPointerUvRef = useRef({ x: 0.5, y: 0.5 });
  const lastTrailDropRef = useRef({ x: 0.5, y: 0.5, t: 0 });
  const wakeLoopRef = useRef<(() => void) | null>(null);
  const hasInteractedRef = useRef(false);
  const slideReadySentRef = useRef(false);
  const initialStepRef = useRef(initialStep);

  const markInteracted = useCallback(() => {
    if (!hasInteractedRef.current) {
      hasInteractedRef.current = true;
      setHasInteracted(true);
    }
  }, []);

  const notifySlideReady = useCallback(() => {
    if (slideReadySentRef.current) return;
    slideReadySentRef.current = true;
    onSlideReady?.();
  }, [onSlideReady]);

  const wakeMotion = useCallback(() => {
    wakeLoopRef.current?.();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("bds:tape-wake"));
    }
  }, []);

  const handleWebglFallback = useCallback(() => {
    setUseDomFallback(true);
    if (!introStartedRef.current) {
      introStartedRef.current = true;
      const step = initialStepRef.current;
      if (shouldSkipHeavyWebGL()) {
        offsetRef.current = step;
        goalRef.current = step;
        velocityRef.current = 0;
        pullRef.current = 0;
        introRollingRef.current = false;
      } else {
        goalRef.current = step;
        velocityRef.current = step === 0 ? -1.6 : step > 0 ? 1.4 : -1.4;
      }
    }
    wakeMotion();
    notifySlideReady();
    if (typeof window !== "undefined") {
      (window as Window & { __bdsSliderReadyPath?: string }).__bdsSliderReadyPath =
        window.location.pathname.replace(/\/$/, "") || "/";
      window.dispatchEvent(new Event("bds:slider-ready"));
    }
  }, [wakeMotion, notifySlideReady]);

  const handleCanvasReady = useCallback(() => {
    if (!introStartedRef.current) {
      introStartedRef.current = true;
      const step = initialStepRef.current;
      goalRef.current = step;
      velocityRef.current = step === 0 ? -1.6 : step > 0 ? 1.4 : -1.4;
    }
    wakeMotion();
    notifySlideReady();
    if (typeof window !== "undefined") {
      (window as Window & { __bdsSliderReadyPath?: string }).__bdsSliderReadyPath =
        window.location.pathname.replace(/\/$/, "") || "/";
      window.dispatchEvent(new Event("bds:slider-ready"));
    }
  }, [wakeMotion, notifySlideReady]);

  useEffect(() => {
    if (dimsReady && useDomFallback) {
      notifySlideReady();
    }
  }, [dimsReady, useDomFallback, notifySlideReady]);

  useIsomorphicLayoutEffect(() => {
    const liteMode = shouldSkipHeavyWebGL();
    const step = initialStepRef.current;
    if (liteMode) {
      setUseDomFallback(true);
      offsetRef.current = step;
      goalRef.current = step;
      baseIdxRef.current = step;
      setBaseOffsetIdx(step);
      const wrapped =
        count >= 3
          ? ((step % count) + count) % count
          : Math.max(0, Math.min(Math.max(0, count - 1), step));
      activeIndexRef.current = wrapped;
      setActiveIndex(wrapped);
      velocityRef.current = 0;
      pullRef.current = 0;
      introRollingRef.current = false;
      introStartedRef.current = true;
    } else if (step !== 0) {
      hasInteractedRef.current = true;
      setHasInteracted(true);
      offsetRef.current = 0;
      goalRef.current = step;
      velocityRef.current = step > 0 ? 1.4 : -1.4;
      introRollingRef.current = false;
      introStartedRef.current = true;
    }
    const updateDims = () => {
      const vw = window.innerWidth;
      const isMobileOrTablet = vw < 1024;
      if (vw < 640) {
        const cardW = Math.min(272, Math.max(216, Math.round(vw * 0.66)));
        const cardH = Math.min(318, Math.max(252, Math.round(cardW * 1.18)));
        const stageH = Math.round(cardH * 1.46);
        setDims({ vw, cardW, cardH, stageH, isMobileOrTablet });
      } else {
        const cardW = Math.min(334, Math.max(276, Math.round(vw * 0.42)));
        const cardH = Math.min(392, Math.max(324, Math.round(cardW * 1.18)));
        const stageH = Math.round(cardH * 1.46);
        setDims({ vw, cardW, cardH, stageH, isMobileOrTablet });
      }
      setDimsReady(true);
    };
    updateDims();
    window.addEventListener("resize", updateDims);
    return () => window.removeEventListener("resize", updateDims);
  }, []);

  // Sample dominant color for the active memory image (deferred tiny thumbnail on capable hardware only)
  useEffect(() => {
    if (!dims.isMobileOrTablet || count === 0) return;
    if (shouldSkipHeavyWebGL()) return;
    const active = memories[activeIndex];
    if (!active || accents[active.id]) return;
    const rawSrc = active.src || active.originalSrc;
    if (!rawSrc) return;
    const sampleSrc = canOptimizeWithNextImage(rawSrc)
      ? `/_next/image?url=${encodeURIComponent(rawSrc)}&w=64&q=75`
      : rawSrc;

    let cancelled = false;
    let idleId: number | null = null;
    const timer = setTimeout(() => {
      const runSample = () => {
        if (cancelled) return;
        const img = new window.Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          if (cancelled) return;
          const rgb = sampleDominantRgb(img, active.id);
          setAccents((prev) => (prev[active.id] ? prev : { ...prev, [active.id]: rgb }));
        };
        img.src = sampleSrc;
      };
      const winIdle = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      if (typeof winIdle.requestIdleCallback === "function") {
        idleId = winIdle.requestIdleCallback(runSample, { timeout: 1200 });
      } else {
        runSample();
      }
    }, 600);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (idleId !== null) {
        const winIdle = window as Window & { cancelIdleCallback?: (id: number) => void };
        winIdle.cancelIdleCallback?.(idleId);
      }
    };
  }, [activeIndex, memories, count, dims.isMobileOrTablet, accents]);

  const activeRelativeSlots = useMemo(() => {
    if (count < 3) return count === 2 ? [0, 1] : [0];
    if (useDomFallback && dims.vw < 640 && !hasInteracted) return [-1, 0, 1];
    if (useDomFallback && dims.vw < 640) return [-2, -1, 0, 1, 2];
    return RELATIVE_SLOTS;
  }, [count, useDomFallback, dims.vw, hasInteracted]);

  const applySlotTransforms = useCallback(() => {
    if (!dims.isMobileOrTablet || count === 0) return;
    const currentBase = Math.round(offsetRef.current);
    const slots = activeRelativeSlots;
    const cameraScale = 1 / (1 + pullRef.current * 0.9);
    const stepX = dims.cardW + (dims.vw >= 640 ? 22 : 18);

    for (let i = 0; i < slots.length; i++) {
      const slotIdx = count >= 3 ? currentBase + slots[i] : slots[i];
      const slotEl = slotRefMap.current.get(slotIdx);
      if (!slotEl) continue;

      const rel = slotIdx - offsetRef.current;
      const absRel = Math.abs(rel);

      const focusScale = Math.max(0.56, 1.0 - Math.pow(absRel, 0.95) * 0.24);
      const scale = focusScale * cameraScale;
      const taperY = 1 - Math.pow(Math.max(0, absRel - 0.25), 1.4) * 0.14;
      const squeezeAmt = Math.min(0.055, Math.abs(velocityRef.current) * 0.018);
      const speedStretch =
        1 + Math.min(0.14, Math.abs(velocityRef.current) * 0.038 * Math.min(1, absRel));
      const scaleX = scale * speedStretch * (1 + squeezeAmt * 1.35);
      const scaleY = scale * taperY * (1 - squeezeAmt);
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

      const isLiteOrSoftware =
        document.documentElement.dataset.perfTier === "lite" || shouldSkipHeavyWebGL();

      slotEl.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(
        1
      )}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${tiltX.toFixed(
        2
      )}deg) skewX(${skewX.toFixed(2)}deg) scale3d(${scaleX.toFixed(4)}, ${scaleY.toFixed(
        4
      )}, 1)`;
      slotEl.style.opacity = alpha.toFixed(3);
      if (isLiteOrSoftware) {
        slotEl.style.filter = "none";
      } else {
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
      }
      slotEl.style.zIndex = String(10 - Math.round(absRel));

      const cardFrame = cardFrameRefMap.current.get(slotIdx);
      if (cardFrame) {
        const curveAmt = Math.max(0, Math.min(1, absRel - 0.6));
        cardFrame.style.borderRadius =
          curveAmt > 0.05
            ? `${14 + Math.round(curveAmt * 18)}px / ${14 + Math.round(curveAmt * 28)}px`
            : "14px";
      }

      const chromaEl = chromaRefMap.current.get(slotIdx);
      if (chromaEl) {
        if (!isLiteOrSoftware && chromaPx > 0.25) {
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
  }, [dims.isMobileOrTablet, count, dims.cardW, dims.vw, activeRelativeSlots]);

  useIsomorphicLayoutEffect(() => {
    applySlotTransforms();
  }, [baseOffsetIdx, applySlotTransforms]);

  const stepBy = useCallback(
    (delta: number) => {
      if (count <= 1) return;
      markInteracted();
      introRollingRef.current = false;
      if (count < 3) {
        goalRef.current = Math.max(0, Math.min(count - 1, Math.round(goalRef.current + delta)));
      } else {
        goalRef.current = Math.round(goalRef.current + delta);
      }
      wakeMotion();
    },
    [count, wakeMotion, markInteracted]
  );

  // 60-144fps Critically-Damped Spring + Velocity Camera Pull RAF Loop
  useEffect(() => {
    if (!dims.isMobileOrTablet || count === 0) return;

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
      }

      const orbitRate = 1 - Math.pow(0.948, dt * 60);
      orbitXRef.current += (targetOrbitXRef.current - orbitXRef.current) * orbitRate;
      orbitYRef.current += (targetOrbitYRef.current - orbitYRef.current) * orbitRate;

      const trail = oilyTrailRef.current;
      if (oilyActiveRef.current) {
        const moveRate = 1 - Math.pow(0.68, dt * 60);
        const attackRate = 1 - Math.pow(0.76, dt * 60);
        trail[0].x += (oilyPointerUvRef.current.x - trail[0].x) * moveRate;
        trail[0].y += (oilyPointerUvRef.current.y - trail[0].y) * moveRate;
        trail[0].strength += (1.0 - trail[0].strength) * attackRate;
        trail[0].radius = 0.155;
        const tailDecay = Math.pow(0.958, dt * 60);
        for (let i = 1; i < 6; i++) {
          trail[i].strength *= tailDecay;
          trail[i].radius = Math.max(0.092, trail[i].radius - dt * 0.024);
        }
      } else {
        const releaseDecay = Math.pow(0.948, dt * 60);
        for (let i = 0; i < 6; i++) {
          trail[i].strength *= releaseDecay;
        }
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

      let maxTrail = 0;
      for (let i = 0; i < 6; i++) {
        if (trail[i].strength > maxTrail) maxTrail = trail[i].strength;
      }

      const settled =
        !isDraggingRef.current &&
        !oilyActiveRef.current &&
        !isWheelingRef.current &&
        Math.abs(offsetRef.current - goalRef.current) < 0.0015 &&
        Math.abs(velocityRef.current) < 0.0015 &&
        pullRef.current < 0.0015 &&
        Math.abs(orbitXRef.current - targetOrbitXRef.current) < 0.0015 &&
        Math.abs(orbitYRef.current - targetOrbitYRef.current) < 0.0015 &&
        maxTrail < 0.004;

      if (settled) {
        offsetRef.current = goalRef.current;
        velocityRef.current = 0;
        pullRef.current = 0;
        orbitXRef.current = targetOrbitXRef.current;
        orbitYRef.current = targetOrbitYRef.current;
        for (let i = 0; i < 6; i++) trail[i].strength = 0;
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
  }, [dims.isMobileOrTablet, count, applySlotTransforms, useDomFallback]);

  // Slow, weighted device gyroscope 3D tilt for mobile & tablet (with iOS permission & devicemotion fallback)
  const isGyroPermitted = useCallback(() => {
    if (typeof window === "undefined" || shouldSkipHeavyWebGL()) return false;
    if (typeof document !== "undefined") {
      const docPolicy = document as Document & {
        featurePolicy?: { allowsFeature?: (f: string) => boolean };
        permissionsPolicy?: { allowsFeature?: (f: string) => boolean };
      };
      const policy = docPolicy.permissionsPolicy || docPolicy.featurePolicy;
      if (policy?.allowsFeature && !policy.allowsFeature("gyroscope")) {
        return false;
      }
    }
    return true;
  }, []);

  const requestGyroIfNeeded = useCallback(() => {
    if (gyroRequestedRef.current || !isGyroPermitted()) return;
    gyroRequestedRef.current = true;
    const doe = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    if (typeof doe?.requestPermission === "function") {
      doe
        .requestPermission()
        .then((res) => {
          if (res === "granted" && gyroHandlerRef.current) {
            window.addEventListener("deviceorientation", gyroHandlerRef.current, true);
          }
        })
        .catch(() => {});
    }
    const dme = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    if (typeof dme?.requestPermission === "function") {
      dme.requestPermission().catch(() => {});
    }
  }, [isGyroPermitted]);

  useEffect(() => {
    if (!dims.isMobileOrTablet || count === 0) return;
    if (!isGyroPermitted()) return;

    let hasOrientationReading = false;
    let baseAx: number | null = null;
    let baseAy: number | null = null;

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      if (Math.abs(e.gamma) < 0.01 && Math.abs(e.beta) < 0.01) return;
      hasOrientationReading = true;
      if (baseGammaRef.current === null) baseGammaRef.current = e.gamma;
      if (baseBetaRef.current === null) baseBetaRef.current = e.beta;
      const deltaGamma = e.gamma - baseGammaRef.current;
      const deltaBeta = e.beta - baseBetaRef.current;
      targetOrbitXRef.current = Math.max(-1, Math.min(1, deltaGamma / 14));
      targetOrbitYRef.current = Math.max(-1, Math.min(1, deltaBeta / 14));
      wakeMotion();
    };
    gyroHandlerRef.current = onOrientation;

    const onMotion = (e: DeviceMotionEvent) => {
      if (hasOrientationReading) return;
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x === null || acc.y === null) return;
      if (baseAx === null) baseAx = acc.x;
      if (baseAy === null) baseAy = acc.y;
      targetOrbitXRef.current = Math.max(-1, Math.min(1, (acc.x - baseAx) / 2.8));
      targetOrbitYRef.current = Math.max(-1, Math.min(1, (acc.y - baseAy) / 2.8));
      wakeMotion();
    };

    const doe = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    if (typeof doe?.requestPermission !== "function") {
      window.addEventListener("deviceorientation", onOrientation, true);
    }
    window.addEventListener("devicemotion", onMotion, true);

    const onFirstTouch = () => requestGyroIfNeeded();
    window.addEventListener("touchstart", onFirstTouch, { passive: true, once: true });

    return () => {
      window.removeEventListener("deviceorientation", onOrientation, true);
      window.removeEventListener("devicemotion", onMotion, true);
      window.removeEventListener("touchstart", onFirstTouch);
    };
  }, [dims.isMobileOrTablet, count, isGyroPermitted, requestGyroIfNeeded, wakeMotion]);

  // Horizontal wheel/trackpad slide support without blocking vertical page scroll
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || !dims.isMobileOrTablet || count <= 1) return;

    let wheelAccum = 0;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      let delta = e.deltaX;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= 320;
      if (Math.abs(delta) < 1) return;

      e.preventDefault();
      e.stopPropagation();

      markInteracted();
      introRollingRef.current = false;
      isWheelingRef.current = true;
      wheelAccum += delta;

      const stepX = dims.cardW + (dims.vw >= 640 ? 22 : 18);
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
  }, [dims.isMobileOrTablet, count, dims.cardW, dims.vw, wakeMotion, markInteracted]);

  const updateOilyFromPointer = useCallback((clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 1 || rect.height <= 1) return;
    const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    oilyActiveRef.current = true;
    oilyPointerUvRef.current = { x: u, y: v };
    wakeMotion();

    const now = performance.now();
    const last = lastTrailDropRef.current;
    const dist = Math.hypot(u - last.x, v - last.y);
    if (dist > 0.035 || now - last.t > 45) {
      const trail = oilyTrailRef.current;
      for (let i = 5; i >= 1; i--) {
        trail[i] = { ...trail[i - 1] };
      }
      trail[1].radius = 0.125 + Math.random() * 0.065;
      trail[1].x = Math.max(0, Math.min(1, trail[1].x + (Math.random() - 0.5) * 0.022));
      trail[1].y = Math.max(0, Math.min(1, trail[1].y + (Math.random() - 0.5) * 0.022));
      lastTrailDropRef.current = { x: u, y: v, t: now };
    }
  }, [wakeMotion]);

  // Cross-element drag / touch-through oily B&W tracking (works even if drag starts outside the picture)
  useEffect(() => {
    if (!dims.isMobileOrTablet || count === 0) return;

    const checkAndTrack = (clientX: number, clientY: number) => {
      if (window.scrollY > 520) {
        oilyActiveRef.current = false;
        return;
      }
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 1 || rect.height <= 1) return;
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        updateOilyFromPointer(clientX, clientY);
      } else {
        oilyActiveRef.current = false;
      }
    };

    const onWinPointerMove = (e: PointerEvent) => checkAndTrack(e.clientX, e.clientY);
    const onWinTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) checkAndTrack(t.clientX, t.clientY);
    };
    const onWinEnd = () => {
      oilyActiveRef.current = false;
    };

    window.addEventListener("pointermove", onWinPointerMove, { passive: true });
    window.addEventListener("touchmove", onWinTouchMove, { passive: true });
    window.addEventListener("pointerup", onWinEnd, { passive: true });
    window.addEventListener("pointercancel", onWinEnd, { passive: true });
    window.addEventListener("touchend", onWinEnd, { passive: true });
    window.addEventListener("touchcancel", onWinEnd, { passive: true });

    return () => {
      window.removeEventListener("pointermove", onWinPointerMove);
      window.removeEventListener("touchmove", onWinTouchMove);
      window.removeEventListener("pointerup", onWinEnd);
      window.removeEventListener("pointercancel", onWinEnd);
      window.removeEventListener("touchend", onWinEnd);
      window.removeEventListener("touchcancel", onWinEnd);
    };
  }, [dims.isMobileOrTablet, count, updateOilyFromPointer]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    requestGyroIfNeeded();
    if (e.button !== 0 || count <= 1) return;
    markInteracted();
    updateOilyFromPointer(e.clientX, e.clientY);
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
    if (stageRef.current && e.pointerType !== "touch") {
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

    const stepX = dims.cardW + (dims.vw >= 640 ? 22 : 18);
    const now = performance.now();
    const dtMs = Math.max(1, now - lastDragTimeRef.current);
    dragVelRef.current = (((e.clientX - lastDragXRef.current) / dtMs) * (1000 / stepX)) * 1.12;
    lastDragXRef.current = e.clientX;
    lastDragTimeRef.current = now;

    let nextGoal = dragStartOffsetRef.current - (dx * 1.12) / stepX;
    if (count < 3) {
      if (nextGoal < 0) nextGoal *= 0.22;
      else if (nextGoal > count - 1) nextGoal = count - 1 + (nextGoal - (count - 1)) * 0.22;
    }
    goalRef.current = nextGoal;
    wakeMotion();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    oilyActiveRef.current = false;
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

  if (count === 0 || !dims.isMobileOrTablet) return null;

  const slots = activeRelativeSlots;
  const activeMemory = memories[activeIndex] || memories[0];
  const [ar, ag, ab] = accents[activeMemory.id] || hashAccent(activeMemory.id);

  return (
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
        }
      }}
      onDragStart={(e) => e.preventDefault()}
      onPointerLeave={() => {
        targetOrbitXRef.current = 0;
        targetOrbitYRef.current = 0;
        oilyActiveRef.current = false;
      }}
      style={{
        height: `${dims.stageH}px`,
        marginTop: `${-Math.round((dims.stageH - dims.cardH) * 0.44)}px`,
        marginBottom: `${-Math.round((dims.stageH - dims.cardH) * 0.30)}px`,
        touchAction: "pan-y",
        perspective: useDomFallback ? "780px" : undefined,
        perspectiveOrigin: useDomFallback ? "50% 50%" : undefined,
      }}
      className={`relative left-1/2 -translate-x-1/2 w-screen overflow-x-clip overflow-y-visible flex items-center justify-center cursor-grab active:cursor-grabbing select-none ${className}`}
      role="region"
      aria-roledescription="carousel"
      aria-label="BDS Organizational Memories 3D Tape Slide"
    >
      {/* Layer 1: Tighter Photo-Tinted Ambient Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[42px] saturate-[210%] opacity-55 dark:opacity-70 transition-all duration-700 z-0"
        style={{
          width: `${Math.round(dims.cardW * 1.22)}px`,
          height: `${Math.round(dims.cardH * 1.15)}px`,
          background: `radial-gradient(circle at 50% 48%, rgba(${ar}, ${ag}, ${ab}, 0.48) 0%, rgba(${ar}, ${ag}, ${ab}, 0.18) 52%, transparent 78%)`,
        }}
      />

      {/* Layer 2: Focused Corner-Hugging Glow + Colored Drop Shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[24px] blur-[20px] saturate-[195%] opacity-50 dark:opacity-65 transition-all duration-700 z-0"
        style={{
          width: `${Math.round(dims.cardW * 1.02)}px`,
          height: `${Math.round(dims.cardH * 1.02)}px`,
          background: `radial-gradient(circle at 50% 50%, rgba(${ar}, ${ag}, ${ab}, 0.42) 0%, rgba(${ar}, ${ag}, ${ab}, 0.20) 60%, transparent 86%)`,
          boxShadow: `0 20px 44px -8px rgba(${ar}, ${ag}, ${ab}, 0.44), 0 0 28px rgba(${ar}, ${ag}, ${ab}, 0.24)`,
        }}
      />

      {!useDomFallback ? (
        dimsReady && (
          <TournamentTapeRollCanvas
            items={tapeItems}
            cardW={dims.cardW}
            cardH={dims.cardH}
            stageW={dims.vw}
            stageH={dims.stageH}
            offsetRef={offsetRef}
            velocityRef={velocityRef}
            pullRef={pullRef}
            orbitXRef={orbitXRef}
            orbitYRef={orbitYRef}
            filterBlur={0}
            sideCurveMode="shrink"
            preserveAspect={true}
            oilyTrailRef={oilyTrailRef}
            onFallbackNeeded={handleWebglFallback}
            onReady={handleCanvasReady}
          />
        )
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
            const item = memories[itemIdx];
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
                className="absolute flex items-center justify-center"
              >
                <div
                  ref={(el) => {
                    if (el) cardFrameRefMap.current.set(slotIdx, el);
                    else cardFrameRefMap.current.delete(slotIdx);
                  }}
                  className="relative z-10 w-full h-full rounded-[14px] overflow-hidden"
                >
                  <div
                    ref={(el) => {
                      if (el) imgRefMap.current.set(slotIdx, el);
                      else imgRefMap.current.delete(slotIdx);
                    }}
                    className="w-full h-full will-change-transform flex items-center justify-center"
                  >
                    <BlurUpImage
                      src={item.src || item.originalSrc}
                      alt={item.alt}
                      sizes="(max-width: 640px) 272px, 334px"
                      priority={slotOffset === 0}
                      fallbackText={item.title}
                      className="w-full h-full object-contain rounded-[14px] pointer-events-none select-none"
                      containerClassName="w-full h-full flex items-center justify-center"
                    />
                  </div>
                  <div
                    ref={(el) => {
                      if (el) chromaRefMap.current.set(slotIdx, el);
                      else chromaRefMap.current.delete(slotIdx);
                    }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-75 opacity-0"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default React.memo(HeroMemoriesTapeSlide);
