"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Calendar, FileText, Trophy } from "lucide-react";

const GUIDE_RADII = [120, 175, 232, 290, 348, 406, 462] as const;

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
  { id: "a1", r: 120, startDeg: 18, endDeg: 134, direction: "cw", duration: "36s", delay: "-4s", strokeWidth: 1.5, opacity: 0.42 },
  { id: "a2", r: 120, startDeg: 196, endDeg: 302, direction: "ccw", duration: "44s", delay: "-12s", strokeWidth: 2.1, opacity: 0.34 },
  { id: "a3", r: 175, startDeg: 42, endDeg: 164, direction: "ccw", duration: "48s", delay: "-9s", strokeWidth: 1.6, opacity: 0.38 },
  { id: "a4", r: 175, startDeg: 215, endDeg: 332, direction: "cw", duration: "54s", delay: "-22s", strokeWidth: 2.2, opacity: 0.3 },
  { id: "a5", r: 232, startDeg: 8, endDeg: 98, direction: "cw", duration: "58s", delay: "-15s", strokeWidth: 1.4, opacity: 0.36 },
  { id: "a6", r: 232, startDeg: 132, endDeg: 244, direction: "ccw", duration: "62s", delay: "-7s", strokeWidth: 2.4, opacity: 0.28 },
  { id: "a7", r: 232, startDeg: 274, endDeg: 344, direction: "cw", duration: "46s", delay: "-19s", strokeWidth: 1.3, opacity: 0.32 },
  { id: "a8", r: 290, startDeg: 24, endDeg: 148, direction: "ccw", duration: "68s", delay: "-28s", strokeWidth: 1.8, opacity: 0.34 },
  { id: "a9", r: 290, startDeg: 184, endDeg: 288, direction: "cw", duration: "72s", delay: "-11s", strokeWidth: 2.5, opacity: 0.26 },
  { id: "a10", r: 290, startDeg: 312, endDeg: 356, direction: "ccw", duration: "52s", delay: "-6s", strokeWidth: 1.35, opacity: 0.3 },
  { id: "a11", r: 348, startDeg: 52, endDeg: 176, direction: "cw", duration: "76s", delay: "-31s", strokeWidth: 1.5, opacity: 0.3 },
  { id: "a12", r: 348, startDeg: 204, endDeg: 318, direction: "ccw", duration: "82s", delay: "-17s", strokeWidth: 2.2, opacity: 0.24 },
  { id: "a13", r: 406, startDeg: 14, endDeg: 112, direction: "ccw", duration: "86s", delay: "-24s", strokeWidth: 1.4, opacity: 0.26 },
  { id: "a14", r: 406, startDeg: 146, endDeg: 256, direction: "cw", duration: "90s", delay: "-40s", strokeWidth: 2.0, opacity: 0.22 },
  { id: "a15", r: 406, startDeg: 286, endDeg: 348, direction: "ccw", duration: "64s", delay: "-14s", strokeWidth: 1.25, opacity: 0.24 },
  { id: "a16", r: 462, startDeg: 36, endDeg: 142, direction: "cw", duration: "94s", delay: "-36s", strokeWidth: 1.5, opacity: 0.24 },
  { id: "a17", r: 462, startDeg: 178, endDeg: 274, direction: "ccw", duration: "88s", delay: "-21s", strokeWidth: 1.8, opacity: 0.22 },
  { id: "a18", r: 462, startDeg: 304, endDeg: 352, direction: "cw", duration: "74s", delay: "-8s", strokeWidth: 1.25, opacity: 0.22 },
];

const RULER_TICKS = ["00", "10", "20", "30", "40", "50", "60", "70", "80", "90"] as const;

const QUICK_DESTINATIONS = [
  {
    href: "/events",
    label: "BDS Tournaments",
    icon: Trophy,
  },
  {
    href: "/tournaments",
    label: "Debate Calendar",
    icon: Calendar,
  },
  {
    href: "/notices",
    label: "Notices & Circulars",
    icon: FileText,
  },
] as const;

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
  const router = useRouter();

  const handleGoBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  return (
    <section className="relative min-h-[78vh] flex flex-col justify-between overflow-hidden">
      {/* Top Institutional Metadata Strip */}
      <div className="relative z-10 w-full px-4 sm:px-8 pt-6 sm:pt-8 pb-3 text-center">
        <p className="text-[10px] sm:text-[11px] font-mono tracking-[0.26em] uppercase text-slate-500 dark:text-slate-400">
          404 · Bangladesh Debaters Society · Page Not Found
        </p>
      </div>

      {/* Upper Architectural Hairline with Centered Calibration Tick */}
      <div aria-hidden="true" className="relative z-10 w-full border-t border-slate-300/75 dark:border-white/15">
        <svg
          viewBox="0 0 16 10"
          className="w-4 h-2.5 mx-auto -mt-[9px] text-slate-400 dark:text-white/45"
          fill="none"
        >
          <path d="M8 0V9M1 9H15" stroke="currentColor" strokeWidth="1" />
        </svg>
      </div>

      {/* Main Framed Stage */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden py-12 sm:py-16 px-4">
        {/* Left Counter-Drifting Calibration Ruler (Desktop) */}
        <div
          aria-hidden="true"
          className="hidden lg:flex absolute left-6 xl:left-10 inset-y-4 w-6 overflow-hidden bds-404-ruler-mask pointer-events-none select-none opacity-30 dark:opacity-25"
        >
          <div className="bds-404-ruler-up flex flex-col items-center">
            {[...RULER_TICKS, ...RULER_TICKS].map((tick, idx) => (
              <div
                key={`left-${idx}`}
                className="h-14 flex flex-col items-center justify-center gap-2 font-mono text-[10px] tracking-widest text-slate-500 dark:text-[#96CCDE]"
              >
                <span className="-rotate-90">{tick}</span>
                <span className="w-1 h-1 rounded-full bg-current opacity-50" />
              </div>
            ))}
          </div>
        </div>

        {/* Right Counter-Drifting Calibration Ruler (Desktop) */}
        <div
          aria-hidden="true"
          className="hidden lg:flex absolute right-6 xl:right-10 inset-y-4 w-6 overflow-hidden bds-404-ruler-mask pointer-events-none select-none opacity-30 dark:opacity-25"
        >
          <div className="bds-404-ruler-down flex flex-col items-center">
            {[...RULER_TICKS, ...RULER_TICKS].map((tick, idx) => (
              <div
                key={`right-${idx}`}
                className="h-14 flex flex-col items-center justify-center gap-2 font-mono text-[10px] tracking-widest text-slate-500 dark:text-[#96CCDE]"
              >
                <span className="rotate-90">{tick}</span>
                <span className="w-1 h-1 rounded-full bg-current opacity-50" />
              </div>
            ))}
          </div>
        </div>

        {/* Soft Center Ambient Glow */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className="bds-404-pulse w-[300px] h-[300px] sm:w-[460px] sm:h-[460px] rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(67,116,218,0.14) 0%, rgba(150,204,222,0.08) 46%, transparent 72%)",
            }}
          />
        </div>

        {/* Concentric Acoustic Mandala (iyo.ai/404 Inspiration) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bds-404-mandala-mask"
        >
          <svg
            viewBox="0 0 1000 1000"
            className="w-[520px] h-[520px] sm:w-[760px] sm:h-[760px] lg:w-[920px] lg:h-[920px] text-[#293581] dark:text-[#96CCDE]"
            fill="none"
          >
            {GUIDE_RADII.map((r) => (
              <circle
                key={`guide-${r}`}
                cx="500"
                cy="500"
                r={r}
                stroke="currentColor"
                strokeWidth="0.75"
                strokeOpacity="0.2"
              />
            ))}

            {MANDALA_ARCS.map((arc) => {
              const arcStyle = {
                transformOrigin: "500px 500px",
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
                    d={describeArc(500, 500, arc.r, arc.startDeg, arc.endDeg)}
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

        {/* Foreground Institutional Editorial Content */}
        <div className="relative z-10 w-full max-w-xl mx-auto text-center">
          <div className="rounded-3xl px-5 py-7 sm:px-8 sm:py-9 bg-[#f6fafc]/72 dark:bg-[#080E1E]/68 backdrop-blur-md border border-slate-200/60 dark:border-white/10 shadow-xs">
            <Link
              href="/"
              className="bds-404-fade-up inline-flex items-center justify-center min-h-[44px] px-3 mb-3 rounded-full hover:opacity-85 transition-opacity"
              aria-label="Bangladesh Debaters Society — Home"
            >
              <img
                src="/bds-logo-light-trimmed.png"
                alt="Bangladesh Debaters Society"
                className="h-8 sm:h-9 w-auto dark:hidden"
              />
              <img
                src="/bds-logo-dark-trimmed.png"
                alt="Bangladesh Debaters Society"
                className="hidden dark:block h-8 sm:h-9 w-auto"
              />
            </Link>

            <div
              className="bds-404-fade-up flex items-center justify-center gap-3 mb-3"
              style={{ animationDelay: "60ms" }}
            >
              <span className="h-px w-8 bg-slate-300 dark:bg-white/20" />
              <span className="text-4xl sm:text-5xl font-semibold font-editorial-en tracking-tight bg-gradient-to-br from-[#0B2545] via-[#293581] to-[#4374DA] dark:from-white dark:via-[#96CCDE] dark:to-[#4374DA] bg-clip-text text-transparent select-none">
                404
              </span>
              <span className="h-px w-8 bg-slate-300 dark:bg-white/20" />
            </div>

            <h1
              className="bds-404-fade-up text-2xl sm:text-4xl font-bold font-editorial-en text-[#0B2545] dark:text-white tracking-tight mb-3"
              style={{ animationDelay: "120ms" }}
            >
              A quiet pause on the floor.
            </h1>

            <p
              className="bds-404-fade-up text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed mb-3"
              style={{ animationDelay: "180ms" }}
            >
              Looks like this page doesn&rsquo;t exist — or has been moved from the record. Just like an unspoken point of order, there&rsquo;s nothing to respond to here. Return{" "}
              <Link
                href="/"
                className="font-semibold text-[#293581] dark:text-[#96CCDE] underline decoration-[#4374DA]/50 underline-offset-4 hover:decoration-[#4374DA] transition-colors"
              >
                home
              </Link>{" "}
              to rejoin the debate.
            </p>

            <p
              className="bds-404-fade-up text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto font-editorial-bn font-medium"
              style={{ animationDelay: "220ms" }}
            >
              অনুরোধকৃত পৃষ্ঠাটি খুঁজে পাওয়া যায়নি অথবা এটি স্থানান্তর করা হয়েছে।
            </p>
          </div>
        </div>
      </div>

      {/* Lower Architectural Hairline with Centered Calibration Tick */}
      <div aria-hidden="true" className="relative z-10 w-full border-t border-slate-300/75 dark:border-white/15">
        <svg
          viewBox="0 0 16 10"
          className="w-4 h-2.5 mx-auto -mt-px text-slate-400 dark:text-white/45"
          fill="none"
        >
          <path d="M1 1H15M8 1V10" stroke="currentColor" strokeWidth="1" />
        </svg>
      </div>

      {/* Bottom Monumental Editorial CTA & Liquid-Glass Quick Links */}
      <div className="relative z-10 w-full px-4 sm:px-8 pt-6 pb-10 sm:pb-12 flex flex-col items-center gap-6">
        <Link
          href="/"
          className="group inline-flex items-center justify-center gap-2.5 min-h-[44px] px-4 py-2 font-editorial-en text-2xl sm:text-4xl font-normal tracking-tight text-[#0B2545] dark:text-[#F8FAFC] hover:text-[#293581] dark:hover:text-[#96CCDE] transition-colors"
        >
          <span className="relative">
            <span className="italic">T</span>ake{" "}
            <span className="italic">M</span>e{" "}
            <span className="italic">B</span>ack{" "}
            <span className="italic">H</span>ome
            <span
              aria-hidden="true"
              className="block h-px w-0 group-hover:w-full bg-current transition-all duration-300 ease-out"
            />
          </span>
          <ArrowUpRight
            className="w-5 h-5 sm:w-6 sm:h-6 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
            strokeWidth={1.8}
          />
        </Link>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 text-[#0B2545] dark:text-white border border-slate-200/90 dark:border-white/15 backdrop-blur-xl text-xs sm:text-sm font-semibold shadow-xs hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.8} />
            <span>Go Back</span>
          </button>

          {QUICK_DESTINATIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-white/75 dark:bg-[#0E1A34]/75 hover:bg-white dark:hover:bg-[#132347] text-[#0B2545] dark:text-slate-100 border border-slate-200/85 dark:border-white/15 backdrop-blur-xl text-xs sm:text-sm font-medium shadow-xs hover:-translate-y-0.5 active:scale-95 transition-all"
              >
                <Icon className="w-4 h-4 text-[#293581] dark:text-[#96CCDE]" strokeWidth={1.8} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
