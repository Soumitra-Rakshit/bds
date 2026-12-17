"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { shouldSkipHeavyWebGL } from "@/lib/perfTier";

interface LiquidInkHeadingProps {
  /** Semantic heading tag to render */
  as?: "h1" | "h2" | "h3";
  /** Full accessible text (also used if `segments` is omitted) */
  text: string;
  /** Optional phrase chunks that coalesce in a left-to-right / line-by-line wave (modeled on bleibtgleich.dev) */
  segments?: string[];
  /** Existing Tailwind typography & color classes — preserved 1:1 */
  className?: string;
  /** Optional lead-in delay (ms) after entering viewport */
  delayMs?: number;
  /** Stagger between consecutive phrase segments (ms) */
  staggerMs?: number;
}

/**
 * Bleibtgleich-inspired SVG Liquid-Ink Metaball Heading Reveal (`<feGaussianBlur>` + `<feColorMatrix>`).
 *
 * - On capable desktop hardware, phrase segments emerge from liquid-ink droplets and settle into sharp text.
 * - On mobile/lite/reduced-motion viewports, settles via a zero-reflow GPU-composited opacity+transform reveal.
 */
export default function LiquidInkHeading({
  as: Tag = "h2",
  text,
  segments,
  className = "",
  delayMs = 45,
  staggerMs = 135,
}: LiquidInkHeadingProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  // Stabilize inline `segments={[...]}` prop via primitive key so parent re-renders never interrupt an active reveal!
  const partsKey =
    segments && segments.length > 0 ? segments.join("\u0001") : text.trim();
  const parts = useMemo(() => {
    return partsKey.includes("\u0001")
      ? partsKey.split("\u0001")
      : partsKey.split(/\s+/);
  }, [partsKey]);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const spanRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const blurRefs = useRef<Array<SVGFEGaussianBlurElement | null>>([]);
  const matrixRefs = useRef<Array<SVGFEColorMatrixElement | null>>([]);

  const [filterMounted, setFilterMounted] = useState(false);
  const stateRef = useRef<"armed" | "animating" | "settled">("settled");
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const el = headingRef.current;
    if (!el) return;

    const useSimpleReveal = shouldSkipHeavyWebGL() || window.innerWidth < 1024;

    const cancelPending = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (safetyTimerRef.current !== null) {
        clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = null;
      }
    };

    const setSpansHidden = () => {
      for (let i = 0; i < parts.length; i++) {
        const sp = spanRefs.current[i];
        if (!sp) continue;
        sp.style.transition = "";
        sp.style.opacity = "0";
        sp.style.filter = "none";
        sp.style.transform = "translate3d(0, 6px, 0)";
      }
    };

    const setSpansSettled = () => {
      for (let i = 0; i < parts.length; i++) {
        const sp = spanRefs.current[i];
        if (!sp) continue;
        sp.style.filter = "";
        sp.style.removeProperty("-webkit-filter");
        sp.style.transition = "";
        sp.style.opacity = "1";
        sp.style.transform = "";
      }
    };

    const finishReveal = () => {
      cancelPending();
      stateRef.current = "settled";
      setSpansSettled();
      if (!useSimpleReveal) {
        // Unmount <svg><defs> two frames AFTER spans have repainted unfiltered so Blink never caches a stale filter layer
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            setFilterMounted(false);
          });
        });
      }
    };

    const startSimpleReveal = (extraDelay: number) => {
      cancelPending();
      stateRef.current = "settled";
      for (let i = 0; i < parts.length; i++) {
        const sp = spanRefs.current[i];
        if (!sp) continue;
        const totalDelay = Math.max(0, extraDelay) + i * 45;
        sp.style.filter = "";
        sp.style.transition = `opacity 380ms ease ${totalDelay}ms, transform 380ms cubic-bezier(0.22, 1, 0.36, 1) ${totalDelay}ms`;
        sp.style.opacity = "1";
        sp.style.transform = "translate3d(0, 0, 0)";
      }
    };

    const startReveal = (extraDelay: number) => {
      if (useSimpleReveal) {
        startSimpleReveal(extraDelay);
        return;
      }
      // Only skip if an active timer or rAF loop is genuinely running
      if (
        stateRef.current === "animating" &&
        (rafRef.current !== null || timerRef.current !== null)
      ) {
        return;
      }
      cancelPending();
      stateRef.current = "animating";
      setSpansHidden();
      setFilterMounted(true);

      const maxSigma = 9.0;
      const durationMs = parts.length === 1 ? 900 : 880;
      const totalRunMs = extraDelay + durationMs + Math.max(0, parts.length - 1) * staggerMs;

      // Fail-safe guarantee: even if a backgrounded tab throttles rAF, always settle to crisp text
      safetyTimerRef.current = setTimeout(() => {
        if (stateRef.current === "animating") {
          finishReveal();
        }
      }, totalRunMs + 450);

      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        // Wait one rAF so React commits the <svg><defs> filter nodes into the DOM
        rafRef.current = requestAnimationFrame(() => {
          const t0 = performance.now();
          let frameParity = 0;

          const tick = (now: number) => {
            frameParity ^= 1;
            const elapsed = now - t0;
            let allDone = true;

            for (let i = 0; i < parts.length; i++) {
              const sp = spanRefs.current[i];
              const blurNode = blurRefs.current[i];
              const matNode = matrixRefs.current[i];
              if (!sp) continue;

              const localElapsed = elapsed - i * staggerMs;
              if (localElapsed <= 0) {
                allDone = false;
                sp.style.opacity = "0";
                sp.style.filter = "none";
                sp.style.transform = "translate3d(0, 6px, 0)";
                continue;
              }

              const t = Math.min(1, localElapsed / durationMs);
              if (t < 1) {
                allDone = false;
                const eased = 1 - Math.pow(1 - t, 2.5);
                const dy = (1 - eased) * 6;
                const op = Math.min(1, t * 5.6);

                const sigma = Math.pow(1 - t, 1.85) * maxSigma;

                let gain: number;
                let offset: number;
                if (t < 0.78) {
                  const u = t / 0.78;
                  gain = 22.0 - u * 8.0;
                  const thresh = 0.56 - Math.pow(u, 0.72) * 0.24;
                  offset = -gain * thresh;
                } else {
                  const v = (t - 0.78) / 0.22;
                  const sv = v * v * (3 - 2 * v);
                  gain = 14.0 + (1.0 - 14.0) * sv;
                  offset = -4.48 * (1.0 - sv);
                }

                if (blurNode && matNode) {
                  blurNode.setAttribute("stdDeviation", sigma.toFixed(2));
                  matNode.setAttribute(
                    "values",
                    `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${gain.toFixed(2)} ${offset.toFixed(2)}`
                  );
                  sp.style.filter = `url("#bds-goo-${safeId}-${i}")`;
                } else {
                  sp.style.filter = `blur(${sigma.toFixed(2)}px)`;
                }

                // Micro-oscillate sub-thousandth opacity (< 1) so Blink re-rasterizes the mutated SVG filter even at static scrollY = 0
                const liveOp = Math.min(0.998, op) + frameParity * 0.001;
                sp.style.opacity = liveOp.toFixed(4);
                sp.style.transform = `translate3d(0, ${dy.toFixed(2)}px, 0)`;
              } else {
                sp.style.filter = "";
                sp.style.opacity = "1";
                sp.style.transform = "";
              }
            }

            if (!allDone) {
              rafRef.current = requestAnimationFrame(tick);
            } else {
              finishReveal();
            }
          };

          rafRef.current = requestAnimationFrame(tick);
        });
      }, Math.max(0, extraDelay));
    };

    if (useSimpleReveal) {
      stateRef.current = "settled";
      setSpansSettled();
      return () => cancelPending();
    }

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      stateRef.current = "armed";
      setSpansHidden();
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;

          if (entry.isIntersecting) {
            if (stateRef.current === "armed") {
              startReveal(delayMs);
            }
          } else {
            const curVh = window.innerHeight || 800;
            if (entry.boundingClientRect.top > curVh * 1.02 && stateRef.current === "settled") {
              stateRef.current = "armed";
              setSpansHidden();
            }
          }
        },
        { threshold: 0.14, rootMargin: "0px 0px -8% 0px" }
      );
      io.observe(el);
    } else {
      stateRef.current = "settled";
      setSpansSettled();
    }

    return () => {
      cancelPending();
      if (stateRef.current === "animating") {
        stateRef.current = "armed";
      }
      io?.disconnect();
    };
  }, [parts, safeId, delayMs, staggerMs]);

  return (
    <Tag ref={headingRef} aria-label={text} className={className}>
      {filterMounted && (
        <svg
          aria-hidden="true"
          width="0"
          height="0"
          style={{
            position: "absolute",
            width: 0,
            height: 0,
            pointerEvents: "none",
            overflow: "hidden",
          }}
        >
          <defs>
            {parts.map((_, idx) => (
              <filter
                key={idx}
                id={`bds-goo-${safeId}-${idx}`}
                colorInterpolationFilters="sRGB"
                x="-18%"
                y="-35%"
                width="136%"
                height="170%"
              >
                <feGaussianBlur
                  ref={(node) => {
                    blurRefs.current[idx] = node;
                  }}
                  in="SourceGraphic"
                  stdDeviation="7"
                  result="blur"
                />
                <feColorMatrix
                  ref={(node) => {
                    matrixRefs.current[idx] = node;
                  }}
                  in="blur"
                  mode="matrix"
                  values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -12.3"
                />
              </filter>
            ))}
          </defs>
        </svg>
      )}

      {parts.map((segment, idx) => (
        <React.Fragment key={`${segment}-${idx}`}>
          <span
            ref={(node) => {
              spanRefs.current[idx] = node;
            }}
            aria-hidden="true"
            className="inline-block"
          >
            {segment}
          </span>
          {idx < parts.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </Tag>
  );
}
