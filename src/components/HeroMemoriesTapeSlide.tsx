"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HERO_MEMORIES, type HeroMemoryItem } from "@/content/heroMemories";
import TournamentTapeRollCanvas, { type TapeRollItem } from "@/components/TournamentTapeRollCanvas";
import BlurUpImage from "@/components/BlurUpImage";
import { haptics } from "@/lib/haptics";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const RELATIVE_SLOTS = [-3, -2, -1, 0, 1, 2, 3];

interface HeroMemoriesTapeSlideProps {
  memories?: HeroMemoryItem[];
  className?: string;
}

function HeroMemoriesTapeSlide({
  memories = HERO_MEMORIES,
  className = "",
}: HeroMemoriesTapeSlideProps) {
  const tapeItems = useMemo<TapeRollItem[]>(
    () =>
      memories.map((m) => ({
        id: m.id,
        title: m.title,
        imageUrl: m.src,
      })),
    [memories]
  );

  const count = tapeItems.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const [baseOffsetIdx, setBaseOffsetIdx] = useState(0);
  const [dims, setDims] = useState({
    vw: 390,
    cardW: 214,
    cardH: 285,
    stageH: 422,
    isMobileOrTablet: true,
  });
  const [dimsReady, setDimsReady] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [useDomFallback, setUseDomFallback] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const orbitRef = useRef<HTMLDivElement>(null);
  const slotRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const imgRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const cardFrameRefMap = useRef<Map<number, HTMLDivElement>>(new Map());
  const chromaRefMap = useRef<Map<number, HTMLDivElement>>(new Map());

  const offsetRef = useRef(0);
  const goalRef = useRef(0);
  const velocityRef = useRef(0);
  const pullRef = useRef(0);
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

  const handleWebglFallback = useCallback(() => setUseDomFallback(true), []);

  useIsomorphicLayoutEffect(() => {
    const updateDims = () => {
      const vw = window.innerWidth;
      const isMobileOrTablet = vw < 1024;
      if (vw < 640) {
        const cardW = Math.min(225, Math.max(176, Math.round(vw * 0.55)));
        const cardH = Math.round(cardW * (4 / 3));
        const stageH = Math.round(cardH * 1.48);
        setDims({ vw, cardW, cardH, stageH, isMobileOrTablet });
      } else {
        const cardW = Math.min(276, Math.max(230, Math.round(vw * 0.34)));
        const cardH = Math.round(cardW * (4 / 3));
        const stageH = Math.round(cardH * 1.48);
        setDims({ vw, cardW, cardH, stageH, isMobileOrTablet });
      }
      setDimsReady(true);
    };
    updateDims();
    window.addEventListener("resize", updateDims);
    return () => window.removeEventListener("resize", updateDims);
  }, []);

  const applySlotTransforms = useCallback(() => {
    if (!dims.isMobileOrTablet || count === 0) return;
    const currentBase = Math.round(offsetRef.current);
    const slots = count >= 3 ? RELATIVE_SLOTS : count === 2 ? [0, 1] : [0];
    const cameraScale = 1 / (1 + pullRef.current * 0.9);
    const stepX = dims.cardW + (dims.vw >= 640 ? 18 : 14);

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
            ? `${14 + Math.round(curveAmt * 18)}px / ${14 + Math.round(curveAmt * 28)}px`
            : "14px";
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
  }, [dims.isMobileOrTablet, count, dims.cardW, dims.vw]);

  useIsomorphicLayoutEffect(() => {
    applySlotTransforms();
  }, [baseOffsetIdx, applySlotTransforms]);

  const stepBy = useCallback(
    (delta: number) => {
      if (count <= 1) return;
      if (count < 3) {
        goalRef.current = Math.max(0, Math.min(count - 1, Math.round(goalRef.current + delta)));
      } else {
        goalRef.current = Math.round(goalRef.current + delta);
      }
    },
    [count]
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
        const k = isWheelingRef.current ? 7.2 : 5.8;
        const n = offsetRef.current - goalRef.current;
        const r = (velocityRef.current + k * n) * dt;
        const e = Math.exp(-k * dt);
        offsetRef.current = goalRef.current + (n + r) * e;
        velocityRef.current = (velocityRef.current - r * k) * e;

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
        haptics.squeeze();
      }

      if (useDomFallback) {
        applySlotTransforms();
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
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [dims.isMobileOrTablet, count, applySlotTransforms, useDomFallback]);

  // Device gyroscope 3D tilt for mobile & tablet
  useEffect(() => {
    if (!dims.isMobileOrTablet || count === 0) return;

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
  }, [dims.isMobileOrTablet, count]);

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

      isWheelingRef.current = true;
      wheelAccum += delta;

      const stepX = dims.cardW + (dims.vw >= 640 ? 18 : 14);
      let nextGoal = goalRef.current + delta / stepX;
      if (count < 3) nextGoal = Math.max(0, Math.min(count - 1, nextGoal));
      goalRef.current = nextGoal;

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
      }, 140);
    };

    stageEl.addEventListener("wheel", onWheel, { passive: false });
    return () => stageEl.removeEventListener("wheel", onWheel);
  }, [dims.isMobileOrTablet, count, dims.cardW, dims.vw]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || count <= 1) return;
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartOffsetRef.current = offsetRef.current;
    dragMovedRef.current = false;
    lastDragXRef.current = e.clientX;
    lastDragTimeRef.current = performance.now();
    dragVelRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stageRef.current && e.pointerType !== "touch") {
      const rect = stageRef.current.getBoundingClientRect();
      targetOrbitXRef.current = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      targetOrbitYRef.current = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    }

    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 5 && !dragMovedRef.current) {
      dragMovedRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    }

    const stepX = dims.cardW + (dims.vw >= 640 ? 18 : 14);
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
  };

  if (count === 0 || !dims.isMobileOrTablet) return null;

  const slots = count >= 3 ? RELATIVE_SLOTS : count === 2 ? [0, 1] : [0];
  const activeMemory = memories[activeIndex] || memories[0];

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
      }}
      style={{
        height: `${dims.stageH}px`,
        touchAction: "pan-y",
        perspective: useDomFallback ? "780px" : undefined,
        perspectiveOrigin: useDomFallback ? "50% 50%" : undefined,
      }}
      className={`relative left-1/2 -translate-x-1/2 w-screen -mt-12 -mb-10 sm:-mt-16 sm:-mb-12 overflow-x-clip overflow-y-visible flex items-center justify-center cursor-grab active:cursor-grabbing select-none ${className}`}
      aria-roledescription="carousel"
      aria-label="BDS Organizational Memories 3D Tape Slide"
    >
      {/* Ambient Artwork-Tinted Center Shadow */}
      <img
        src={activeMemory.src}
        alt=""
        aria-hidden="true"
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
          {!canvasReady && (
            <div
              aria-hidden="true"
              style={{
                width: `${dims.cardW}px`,
                height: `${dims.cardH}px`,
              }}
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[14px] overflow-hidden border border-slate-200/80 dark:border-white/15 bg-slate-900 shadow-lg z-[5]"
            >
              <img
                src={activeMemory.src}
                alt={activeMemory.alt}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          {dimsReady && (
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
              onFallbackNeeded={handleWebglFallback}
              onReady={() => setCanvasReady(true)}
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
                className="absolute"
              >
                <div
                  ref={(el) => {
                    if (el) cardFrameRefMap.current.set(slotIdx, el);
                    else cardFrameRefMap.current.delete(slotIdx);
                  }}
                  className="relative z-10 w-full h-full rounded-[14px] overflow-hidden border border-slate-200/80 dark:border-white/15 bg-slate-900"
                >
                  <div
                    ref={(el) => {
                      if (el) imgRefMap.current.set(slotIdx, el);
                      else imgRefMap.current.delete(slotIdx);
                    }}
                    className="w-full h-full will-change-transform"
                  >
                    <BlurUpImage
                      src={item.src}
                      alt={item.alt}
                      fallbackText={item.title}
                      className="w-full h-full object-cover pointer-events-none select-none"
                      containerClassName="w-full h-full"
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
