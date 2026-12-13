"use client";

import type { CSSProperties } from "react";
import Link from "next/link";

const GUIDE_RADII = [
  24, 48, 72, 98, 124, 152, 180, 208, 236, 264,
  294, 324, 354, 384, 414, 444, 474, 504, 534, 564,
] as const;

interface MandalaArc {
  id: string;
  r: number;
  startDeg: number;
  endDeg: number;
  direction: "cw" | "ccw";
  duration: string;
  delay: string;
  strokeWidth: number;
  opacity: number;
}

const MANDALA_ARCS: readonly MandalaArc[] = [
  { id: "a1", r: 72, startDeg: 14, endDeg: 112, direction: "cw", duration: "42s", delay: "-6s", strokeWidth: 3.2, opacity: 0.44 },
  { id: "a2", r: 72, startDeg: 190, endDeg: 286, direction: "ccw", duration: "48s", delay: "-14s", strokeWidth: 2.8, opacity: 0.36 },
  { id: "a3", r: 98, startDeg: 45, endDeg: 162, direction: "ccw", duration: "52s", delay: "-9s", strokeWidth: 3.6, opacity: 0.42 },
  { id: "a4", r: 98, startDeg: 224, endDeg: 320, direction: "cw", duration: "46s", delay: "-21s", strokeWidth: 2.9, opacity: 0.34 },
  { id: "a5", r: 124, startDeg: 12, endDeg: 94, direction: "cw", duration: "56s", delay: "-18s", strokeWidth: 4.2, opacity: 0.46 },
  { id: "a6", r: 124, startDeg: 138, endDeg: 248, direction: "ccw", duration: "62s", delay: "-7s", strokeWidth: 3.1, opacity: 0.36 },
  { id: "a7", r: 152, startDeg: 64, endDeg: 178, direction: "ccw", duration: "58s", delay: "-24s", strokeWidth: 3.8, opacity: 0.42 },
  { id: "a8", r: 152, startDeg: 212, endDeg: 304, direction: "cw", duration: "64s", delay: "-12s", strokeWidth: 4.6, opacity: 0.38 },
  { id: "a9", r: 180, startDeg: 26, endDeg: 122, direction: "cw", duration: "68s", delay: "-31s", strokeWidth: 3.2, opacity: 0.36 },
  { id: "a10", r: 180, startDeg: 164, endDeg: 274, direction: "ccw", duration: "72s", delay: "-15s", strokeWidth: 4.4, opacity: 0.44 },
  { id: "a11", r: 208, startDeg: 82, endDeg: 196, direction: "ccw", duration: "66s", delay: "-28s", strokeWidth: 3.5, opacity: 0.38 },
  { id: "a12", r: 208, startDeg: 238, endDeg: 342, direction: "cw", duration: "74s", delay: "-9s", strokeWidth: 4.8, opacity: 0.4 },
  { id: "a13", r: 236, startDeg: 18, endDeg: 108, direction: "cw", duration: "76s", delay: "-34s", strokeWidth: 3.0, opacity: 0.34 },
  { id: "a14", r: 236, startDeg: 146, endDeg: 256, direction: "ccw", duration: "82s", delay: "-19s", strokeWidth: 4.2, opacity: 0.42 },
  { id: "a15", r: 264, startDeg: 52, endDeg: 168, direction: "ccw", duration: "78s", delay: "-41s", strokeWidth: 3.6, opacity: 0.36 },
  { id: "a16", r: 264, startDeg: 204, endDeg: 312, direction: "cw", duration: "84s", delay: "-11s", strokeWidth: 5.0, opacity: 0.38 },
  { id: "a17", r: 294, startDeg: 8, endDeg: 86, direction: "cw", duration: "86s", delay: "-27s", strokeWidth: 3.2, opacity: 0.34 },
  { id: "a18", r: 294, startDeg: 124, endDeg: 226, direction: "ccw", duration: "90s", delay: "-16s", strokeWidth: 4.4, opacity: 0.38 },
  { id: "a19", r: 294, startDeg: 266, endDeg: 348, direction: "cw", duration: "70s", delay: "-38s", strokeWidth: 2.8, opacity: 0.3 },
  { id: "a20", r: 324, startDeg: 38, endDeg: 144, direction: "ccw", duration: "92s", delay: "-22s", strokeWidth: 3.8, opacity: 0.36 },
  { id: "a21", r: 324, startDeg: 188, endDeg: 292, direction: "cw", duration: "96s", delay: "-45s", strokeWidth: 4.8, opacity: 0.34 },
  { id: "a22", r: 354, startDeg: 22, endDeg: 118, direction: "cw", duration: "88s", delay: "-13s", strokeWidth: 3.1, opacity: 0.32 },
  { id: "a23", r: 354, startDeg: 162, endDeg: 264, direction: "ccw", duration: "98s", delay: "-32s", strokeWidth: 4.2, opacity: 0.36 },
  { id: "a24", r: 384, startDeg: 68, endDeg: 176, direction: "ccw", duration: "94s", delay: "-48s", strokeWidth: 3.4, opacity: 0.3 },
  { id: "a25", r: 384, startDeg: 218, endDeg: 324, direction: "cw", duration: "102s", delay: "-25s", strokeWidth: 4.6, opacity: 0.34 },
  { id: "a26", r: 414, startDeg: 16, endDeg: 102, direction: "cw", duration: "104s", delay: "-39s", strokeWidth: 2.9, opacity: 0.28 },
  { id: "a27", r: 414, startDeg: 144, endDeg: 246, direction: "ccw", duration: "108s", delay: "-17s", strokeWidth: 4.0, opacity: 0.32 },
  { id: "a28", r: 444, startDeg: 48, endDeg: 152, direction: "ccw", duration: "106s", delay: "-52s", strokeWidth: 3.6, opacity: 0.28 },
  { id: "a29", r: 444, startDeg: 196, endDeg: 306, direction: "cw", duration: "110s", delay: "-29s", strokeWidth: 5.2, opacity: 0.3 },
  { id: "a30", r: 474, startDeg: 24, endDeg: 116, direction: "cw", duration: "112s", delay: "-44s", strokeWidth: 2.8, opacity: 0.26 },
  { id: "a31", r: 474, startDeg: 168, endDeg: 268, direction: "ccw", duration: "104s", delay: "-20s", strokeWidth: 3.8, opacity: 0.28 },
  { id: "a32", r: 504, startDeg: 74, endDeg: 184, direction: "ccw", duration: "114s", delay: "-36s", strokeWidth: 3.2, opacity: 0.26 },
  { id: "a33", r: 504, startDeg: 226, endDeg: 332, direction: "cw", duration: "116s", delay: "-58s", strokeWidth: 4.4, opacity: 0.28 },
  { id: "a34", r: 534, startDeg: 12, endDeg: 96, direction: "cw", duration: "110s", delay: "-23s", strokeWidth: 2.6, opacity: 0.24 },
  { id: "a35", r: 534, startDeg: 148, endDeg: 252, direction: "ccw", duration: "116s", delay: "-49s", strokeWidth: 3.6, opacity: 0.26 },
  { id: "a36", r: 564, startDeg: 58, endDeg: 164, direction: "ccw", duration: "114s", delay: "-33s", strokeWidth: 3.0, opacity: 0.24 },
];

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

export default function NotFound() {
  return (
    <section className="relative min-h-[76vh] sm:min-h-[80vh] flex flex-col justify-end items-center overflow-hidden px-4 pb-10 sm:pb-14">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[43%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(96vw,620px)] h-[min(96vw,620px)] sm:w-[min(92vw,780px)] sm:h-[min(92vw,780px)] lg:w-[860px] lg:h-[860px] flex items-center justify-center bds-404-mandala-mask"
      >
        <svg
          viewBox="0 0 1200 1200"
          className="w-full h-full text-[#172243] dark:text-[#cbd5e1]"
          fill="none"
        >
          {GUIDE_RADII.map((r) => (
            <circle
              key={`guide-${r}`}
              cx="600"
              cy="600"
              r={r}
              stroke="currentColor"
              strokeWidth="0.75"
              strokeOpacity="0.16"
            />
          ))}

          {MANDALA_ARCS.map((arc) => {
            const arcStyle = {
              transformOrigin: "600px 600px",
              ["--arc-dur" as string]: arc.duration,
              ["--arc-delay" as string]: arc.delay,
            } as CSSProperties;

            return (
              <g
                key={arc.id}
                className={arc.direction === "cw" ? "bds-404-arc-cw" : "bds-404-arc-ccw"}
                style={arcStyle}
              >
                <path
                  d={describeArc(600, 600, arc.r, arc.startDeg, arc.endDeg)}
                  stroke="currentColor"
                  strokeWidth={arc.strokeWidth}
                  strokeOpacity={arc.opacity}
                  strokeLinecap="round"
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="relative z-10 flex flex-col items-center text-center mt-auto">
        <Link
          href="/"
          aria-label="Bangladesh Debaters Society — Home"
          className="inline-flex items-center justify-center min-h-[44px] mb-3 hover:opacity-80 transition-opacity"
        >
          <img
            src="/bds-logo-light-trimmed.png"
            alt="Bangladesh Debaters Society"
            className="h-9 sm:h-11 w-auto dark:hidden"
          />
          <img
            src="/bds-logo-dark-trimmed.png"
            alt="Bangladesh Debaters Society"
            className="hidden dark:block h-9 sm:h-11 w-auto"
          />
        </Link>

        <p className="max-w-[420px] text-[13.5px] sm:text-[15px] leading-[1.65] text-slate-600 dark:text-slate-400">
          Looks like this page doesn&rsquo;t exist (yet). Just like a blank space on the debate floor, there&rsquo;s nothing to respond to. Go back to{" "}
          <Link
            href="/"
            className="text-[#0B2545] dark:text-slate-200 underline decoration-current/60 underline-offset-4 hover:opacity-75 transition-opacity"
          >
            home
          </Link>{" "}
          and rejoin the conversation.
        </p>
      </div>
    </section>
  );
}
