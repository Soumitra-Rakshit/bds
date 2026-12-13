"use client";

import { useCallback, useEffect, useRef } from "react";
import Link from "next/link";

const CX = 617;
const CY = 617;

const INNER_STATIC_RADII = [17.59, 36.4, 55.06] as const;
const ANIMATED_RADII: readonly number[] = Array.from({ length: 22 }, (_, i) =>
  Number((73.74 + i * 18.718).toFixed(2))
);
const OUTER_STATIC_RADII = [485.43, 504.21, 522.98, 541.75] as const;
const ALL_CIRCLE_RADII: readonly number[] = [
  ...INNER_STATIC_RADII,
  ...ANIMATED_RADII,
  ...OUTER_STATIC_RADII,
];

function inZero(dx: number, dy: number): boolean {
  const outer = (dx / 170) * (dx / 170) + (dy / 228) * (dy / 228) <= 1;
  if (!outer) return false;
  const innerHole = (dx / 68) * (dx / 68) + (dy / 120) * (dy / 120) < 1;
  return !innerHole;
}

function inFourLocal(u: number, dy: number): boolean {
  if (u < 0 || u > 276 || dy < -226 || dy > 226) return false;
  // Vertical stem
  if (u >= 156 && u <= 232) return true;
  // Horizontal crossbar
  if (dy >= 52 && dy <= 124) return true;
  // Diagonal stroke from top of stem down-left to left tip of crossbar
  if (dy >= -226 && dy <= 124) {
    const t = (dy + 226) / 278;
    const uLeft = 156 * (1 - t);
    if (u >= uLeft && u <= uLeft + 82) return true;
  }
  return false;
}

function in404Stencil(dx: number, dy: number): boolean {
  return inZero(dx, dy) || inFourLocal(dx + 468, dy) || inFourLocal(dx - 192, dy);
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const toRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const startRad = toRad(startDeg);
  const endRad = toRad(endDeg);
  const x1 = (cx + r * Math.cos(startRad)).toFixed(2);
  const y1 = (cy + r * Math.sin(startRad)).toFixed(2);
  const x2 = (cx + r * Math.cos(endRad)).toFixed(2);
  const y2 = (cy + r * Math.sin(endRad)).toFixed(2);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

function buildRingArcPaths(r: number): string[] {
  const steps = 720;
  const stepDeg = 360 / steps;
  const hits: boolean[] = new Array(steps);

  for (let s = 0; s < steps; s++) {
    const deg = s * stepDeg;
    const rad = ((deg - 90) * Math.PI) / 180;
    const dx = r * Math.cos(rad);
    const dy = r * Math.sin(rad);
    hits[s] = in404Stencil(dx, dy);
  }

  const intervals: Array<{ start: number; end: number }> = [];
  let inSeg = false;
  let segStart = 0;

  for (let s = 0; s < steps; s++) {
    if (hits[s] && !inSeg) {
      inSeg = true;
      segStart = s * stepDeg;
    } else if (!hits[s] && inSeg) {
      inSeg = false;
      intervals.push({ start: segStart, end: (s - 1) * stepDeg });
    }
  }
  if (inSeg) {
    intervals.push({ start: segStart, end: 360 });
  }

  // Merge wrap-around interval across 0° / 360° (12 o'clock) so top arcs have no seam
  if (intervals.length > 1 && intervals[0].start === 0 && intervals[intervals.length - 1].end === 360) {
    const last = intervals.pop()!;
    intervals[0] = { start: last.start - 360, end: intervals[0].end };
  }

  return intervals
    .filter((seg) => seg.end - seg.start >= 2.5)
    .map((seg) => describeArc(CX, CY, r, seg.start, seg.end));
}

const RING_ARC_LAYERS: readonly (readonly string[])[] = ANIMATED_RADII.map((r) => buildRingArcPaths(r));

type EaseName = "power1InOut" | "power2InOut" | "sineInOut";

function evalEase(name: EaseName, t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  switch (name) {
    case "power1InOut":
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    case "power2InOut":
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case "sineInOut":
      return -(Math.cos(Math.PI * t) - 1) / 2;
  }
}

function power2Out(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(1 - t, 3);
}

interface RingAnimState {
  mode: "loop" | "snap";
  elapsed: number;
  currentAngle: number;
  startAngle: number;
  alignDuration: number;
  holdDuration: number;
  targetRotation: number;
  spinDuration: number;
  spinEase: EaseName;
  snapFromAngle: number;
  snapDuration: number;
}

const EASE_CHOICES: readonly EaseName[] = ["power1InOut", "power2InOut", "sineInOut"];
const SPEED_TIERS = [2, 3, 4, 5, 6] as const;

function createLoopParams(ringIndex: number, fromAlignedZero: boolean): Omit<
  RingAnimState,
  "snapFromAngle" | "snapDuration"
> {
  const r = ANIMATED_RADII[ringIndex];
  const k = r / 1084;
  let tierIdx = Math.floor(k * SPEED_TIERS.length * 1.5) % SPEED_TIERS.length;
  if (Math.random() > 0.7) {
    tierIdx = (tierIdx + 1) % SPEED_TIERS.length;
  }
  const v = SPEED_TIERS[tierIdx];
  const dir = Math.random() > 0.5 ? 1 : -1;
  const turns = Math.random() > 0.6 ? 2 : 1;
  const targetRotation = dir * 360 * turns;
  const spinDuration = 25 * v * turns;
  const spinEase = EASE_CHOICES[Math.floor(Math.random() * EASE_CHOICES.length)];
  const startAngle = fromAlignedZero ? 0 : (Math.random() - 0.5) * 80;

  return {
    mode: "loop",
    elapsed: 0,
    currentAngle: startAngle,
    startAngle,
    alignDuration: fromAlignedZero ? 0 : 2.5,
    holdDuration: fromAlignedZero ? 1.6 : 0.6,
    targetRotation,
    spinDuration,
    spinEase,
  };
}

export default function NotFound() {
  const ringRefs = useRef<Array<SVGGElement | null>>([]);
  const statesRef = useRef<RingAnimState[]>([]);
  const isSnappingRef = useRef(false);
  const lastTriggerAtRef = useRef(0);

  const triggerSnapTo404 = useCallback(() => {
    const now = Date.now();
    if (isSnappingRef.current || now - lastTriggerAtRef.current < 400) return;
    lastTriggerAtRef.current = now;
    isSnappingRef.current = true;

    const states = statesRef.current;
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      const normalized = ((((st.currentAngle % 360) + 360) % 360) + 180) % 360 - 180;
      st.mode = "snap";
      st.elapsed = 0;
      st.snapFromAngle = normalized;
      st.currentAngle = normalized;
      st.snapDuration = 1.1;
    }
  }, []);

  useEffect(() => {
    statesRef.current = ANIMATED_RADII.map((_, idx) => ({
      ...createLoopParams(idx, false),
      snapFromAngle: 0,
      snapDuration: 1.1,
    }));

    // Apply initial scattered offsets immediately on first client frame
    for (let i = 0; i < statesRef.current.length; i++) {
      const el = ringRefs.current[i];
      if (el) {
        el.setAttribute("transform", `rotate(${statesRef.current[i].currentAngle.toFixed(3)} ${CX} ${CY})`);
      }
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      if (!document.hidden && rawDt > 0) {
        const dt = Math.min(rawDt, 0.1);
        const states = statesRef.current;
        let anyStillSnapping = false;

        for (let i = 0; i < states.length; i++) {
          const st = states[i];
          st.elapsed += dt;

          if (st.mode === "snap") {
            const p = st.elapsed / st.snapDuration;
            if (p >= 1) {
              const next = createLoopParams(i, true);
              Object.assign(st, next);
              st.currentAngle = 0;
            } else {
              anyStillSnapping = true;
              st.currentAngle = st.snapFromAngle * (1 - power2Out(p));
            }
          } else {
            const totalCycle = st.alignDuration + st.holdDuration + st.spinDuration;
            if (st.elapsed >= totalCycle) {
              const next = createLoopParams(i, true);
              Object.assign(st, next);
              st.currentAngle = 0;
            } else if (st.elapsed < st.alignDuration) {
              const p = st.elapsed / st.alignDuration;
              st.currentAngle = st.startAngle * (1 - evalEase("power1InOut", p));
            } else if (st.elapsed < st.alignDuration + st.holdDuration) {
              st.currentAngle = 0;
            } else {
              const spinT = (st.elapsed - st.alignDuration - st.holdDuration) / st.spinDuration;
              st.currentAngle = st.targetRotation * evalEase(st.spinEase, spinT);
            }
          }

          const el = ringRefs.current[i];
          if (el) {
            el.setAttribute("transform", `rotate(${st.currentAngle.toFixed(3)} ${CX} ${CY})`);
          }
        }

        if (isSnappingRef.current && !anyStillSnapping) {
          isSnappingRef.current = false;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <section
      onClick={triggerSnapTo404}
      className="relative w-screen left-1/2 -translate-x-1/2 -mt-7 sm:-mt-8 lg:-mt-10 -mb-12 sm:-mb-16 lg:-mb-20 min-h-[calc(100svh-84px)] flex flex-col justify-end items-center overflow-hidden select-none"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 1234 1234"
          fill="none"
          className="bds-404-iyo-svg absolute -left-[20%] -top-[20%] w-[140%] h-[140%] text-[#0B2545]/28 dark:text-white/25"
        >
          {ALL_CIRCLE_RADII.map((r) => (
            <circle
              key={`c-${r}`}
              cx={CX}
              cy={CY}
              r={r}
              stroke="currentColor"
              strokeWidth="0.75"
            />
          ))}

          {RING_ARC_LAYERS.map((paths, idx) => (
            <g
              key={`r-${ANIMATED_RADII[idx]}`}
              ref={(el) => {
                ringRefs.current[idx] = el;
              }}
            >
              {paths.map((d, segIdx) => (
                <path
                  key={segIdx}
                  d={d}
                  stroke="currentColor"
                  strokeWidth="5.7"
                  strokeLinecap="round"
                />
              ))}
            </g>
          ))}
        </svg>
      </div>

      <div className="relative z-10 flex flex-col items-center text-center px-4 pb-10 sm:pb-14">
        <Link
          href="/"
          onMouseEnter={triggerSnapTo404}
          aria-label="Bangladesh Debaters Society — Home"
          className="inline-flex items-center justify-center mb-6 sm:mb-7 hover:opacity-85 transition-opacity"
        >
          <img
            src="/bds-logo-light-trimmed.png"
            alt="Bangladesh Debaters Society"
            className="h-8 sm:h-10 w-auto dark:hidden"
          />
          <img
            src="/bds-logo-dark-trimmed.png"
            alt="Bangladesh Debaters Society"
            className="hidden dark:block h-8 sm:h-10 w-auto"
          />
        </Link>

        <p className="text-[13px] sm:text-[14.5px] leading-[1.5] text-slate-500 dark:text-[#8A94A6]">
          <span className="block">Looks like this page doesn&rsquo;t exist (yet). Just like a blank</span>
          <span className="block">space on the debate floor, there&rsquo;s nothing to respond to. Go</span>
          <span className="block">
            back to{" "}
            <Link
              href="/"
              onMouseEnter={triggerSnapTo404}
              className="text-[#0B2545] dark:text-slate-200 underline decoration-current/60 underline-offset-4 hover:opacity-80 transition-opacity"
            >
              home
            </Link>{" "}
            and rejoin the conversation.
          </span>
        </p>
      </div>
    </section>
  );
}
