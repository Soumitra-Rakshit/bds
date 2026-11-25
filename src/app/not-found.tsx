"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calendar, Compass, FileText, Home, Trophy } from "lucide-react";

const QUICK_DESTINATIONS = [
  {
    href: "/events",
    title: "BDS Tournaments",
    subtitle: "Official championships & pre-registration",
    icon: Trophy,
  },
  {
    href: "/tournaments",
    title: "Debate Calendar",
    subtitle: "Nationwide circuit directory & schedules",
    icon: Calendar,
  },
  {
    href: "/notices",
    title: "Notices & Circulars",
    subtitle: "Announcements, rules & official updates",
    icon: FileText,
  },
];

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
    <section className="relative min-h-[72vh] flex items-center justify-center py-10 sm:py-16 px-4 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div
          className="bds-404-pulse w-[280px] h-[280px] sm:w-[420px] sm:h-[420px] rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(67,116,218,0.16) 0%, rgba(150,204,222,0.08) 48%, transparent 72%)",
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-2xl mx-auto text-center">
        <div className="relative mx-auto mb-6 sm:mb-8 w-52 h-36 sm:w-64 sm:h-44 flex items-center justify-center bds-404-float">
          <svg
            aria-hidden="true"
            viewBox="0 0 220 220"
            className="bds-404-orbit absolute w-40 h-40 sm:w-48 sm:h-48 text-[#4374DA]/25 dark:text-[#96CCDE]/20"
            fill="none"
          >
            <circle
              cx="110"
              cy="110"
              r="98"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeDasharray="6 8"
            />
            <circle
              cx="110"
              cy="110"
              r="74"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.55"
            />
            <circle cx="110" cy="12" r="3.5" fill="currentColor" />
          </svg>

          <div className="relative flex flex-col items-center">
            <span className="text-7xl sm:text-8xl font-bold tracking-tight font-editorial-en bg-gradient-to-br from-[#0B2545] via-[#293581] to-[#4374DA] dark:from-white dark:via-[#96CCDE] dark:to-[#4374DA] bg-clip-text text-transparent select-none">
              404
            </span>
          </div>
        </div>

        <div
          className="bds-404-fade-up inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/75 dark:bg-[#0E1A34]/75 backdrop-blur-xl border border-slate-200/80 dark:border-white/15 shadow-xs text-xs font-semibold text-[#293581] dark:text-[#96CCDE] mb-4"
          style={{ animationDelay: "60ms" }}
        >
          <Compass className="w-3.5 h-3.5" strokeWidth={1.8} />
          <span>Page Not Found</span>
        </div>

        <h1
          className="bds-404-fade-up text-2xl sm:text-4xl font-bold font-editorial-en text-[#0B2545] dark:text-white tracking-tight mb-3"
          style={{ animationDelay: "120ms" }}
        >
          This page could not be found
        </h1>

        <p
          className="bds-404-fade-up text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-lg mx-auto leading-relaxed mb-2"
          style={{ animationDelay: "180ms" }}
        >
          The address you entered may have been moved, removed, or is not publicly available.
        </p>

        <p
          className="bds-404-fade-up text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-8 font-editorial-bn font-medium"
          style={{ animationDelay: "220ms" }}
        >
          অনুরোধকৃত পৃষ্ঠাটি খুঁজে পাওয়া যায়নি অথবা এটি স্থানান্তর করা হয়েছে।
        </p>

        <div
          className="bds-404-fade-up flex flex-wrap items-center justify-center gap-3 mb-10"
          style={{ animationDelay: "260ms" }}
        >
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full btn-bds-primary text-xs sm:text-sm font-bold shadow-md active:scale-95 transition"
          >
            <Home className="w-4 h-4" strokeWidth={1.8} />
            <span>Return to Homepage</span>
          </Link>

          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 text-[#0B2545] dark:text-white border border-slate-200/90 dark:border-white/15 backdrop-blur-xl text-xs sm:text-sm font-semibold shadow-xs active:scale-95 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.8} />
            <span>Go Back</span>
          </button>
        </div>

        <div
          className="bds-404-fade-up grid grid-cols-1 sm:grid-cols-3 gap-3 text-left"
          style={{ animationDelay: "320ms" }}
        >
          {QUICK_DESTINATIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group p-4 rounded-2xl bg-white/70 dark:bg-[#0E1A34]/65 hover:bg-white/90 dark:hover:bg-[#132347]/80 border border-slate-200/80 dark:border-white/12 backdrop-blur-xl shadow-xs hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="w-9 h-9 rounded-xl bg-[#4374DA]/10 dark:bg-[#96CCDE]/10 text-[#293581] dark:text-[#96CCDE] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                  <Icon className="w-4 h-4" strokeWidth={1.8} />
                </div>
                <div className="text-sm font-semibold text-[#0B2545] dark:text-white mb-0.5">
                  {item.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                  {item.subtitle}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
