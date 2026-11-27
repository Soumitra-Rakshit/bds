"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import SectionSlideReveal from "@/components/SectionSlideReveal";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import TournamentCameraShowcase, {
  ShowcaseModeToggle,
  ShowcaseMode,
} from "@/components/TournamentCameraShowcase";
import { haptics } from "@/lib/haptics";
import { ArrowRight } from "lucide-react";

export default function EventsPage() {
  const { tournaments, openPreRegisterModal } = useCMS();
  const [filterFormat, setFilterFormat] = useState("all");
  const [timelineFilter, setTimelineFilter] = useState<"upcoming" | "past">("upcoming");
  const [viewMode, setViewMode] = useState<ShowcaseMode>("slide");

  const todayStr = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

  const bdsTournaments = useMemo(() => {
    return (tournaments || [])
      .filter((t) => {
        const tEnd = t.endDate || t.startDate;
        const isClosed = t.status === "Registration Closed";

        if (timelineFilter === "upcoming") {
          if (tEnd && tEnd < todayStr) return false;
          if (isClosed && (!tEnd || tEnd < todayStr)) return false;
        } else if (timelineFilter === "past") {
          const isPastDate = Boolean(tEnd && tEnd < todayStr);
          if (!isPastDate && !isClosed) return false;
        }

        if (filterFormat === "all") return true;
        return t.format === filterFormat;
      })
      .map((t) => ({ ...t, isBds: true }));
  }, [tournaments, timelineFilter, filterFormat, todayStr]);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <LiquidInkHeading
              as="h1"
              text="BDS Tournaments"
              segments={["BDS", "Tournaments"]}
              className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight"
            />
            <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2 max-w-2xl leading-relaxed">
              Signature championships, invitationals, and parliamentary tournaments organized by Bangladesh Debaters Society.
            </p>
          </div>

          {/* Controls: Timeline Toggle + Slide/Grid Switcher + Format Filter */}
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <div
              role="radiogroup"
              aria-label="Events Timeline Filter"
              className="relative inline-flex items-center p-1 rounded-full min-h-[40px] glass-surface-subtle bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs"
            >
              <div
                className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none block dark:hidden"
                style={{
                  transform: timelineFilter === "upcoming" ? "translateX(0)" : "translateX(100%)",
                  background: "linear-gradient(135deg, #FFFFFF 0%, #F0F4FF 100%)",
                  boxShadow:
                    "0 2px 8px -1px rgba(11, 37, 69, 0.16), 0 1px 3px 0 rgba(0, 0, 0, 0.08), inset 0 1px 1px 0 #FFFFFF",
                  border: "1px solid rgba(255, 255, 255, 0.9)",
                }}
              />
              <div
                className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none hidden dark:block"
                style={{
                  transform: timelineFilter === "upcoming" ? "translateX(0)" : "translateX(100%)",
                  background:
                    "linear-gradient(180deg, rgba(67, 116, 218, 0.28) 0%, rgba(20, 29, 58, 0.5) 100%)",
                  boxShadow:
                    "0 2px 8px 0 rgba(0, 0, 0, 0.35), inset 0 1px 1px 0 rgba(255, 255, 255, 0.15)",
                  border: "1px solid rgba(255, 255, 255, 0.14)",
                }}
              />
              <button
                type="button"
                role="radio"
                aria-checked={timelineFilter === "upcoming"}
                onClick={() => {
                  setTimelineFilter("upcoming");
                  haptics.light();
                }}
                className={`relative z-10 min-h-[32px] w-[86px] sm:w-[92px] flex items-center justify-center rounded-full text-xs font-bold transition-colors duration-200 cursor-pointer select-none active:scale-95 ${
                  timelineFilter === "upcoming"
                    ? "text-[#293581] dark:text-white"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                Upcoming
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={timelineFilter === "past"}
                onClick={() => {
                  setTimelineFilter("past");
                  haptics.light();
                }}
                className={`relative z-10 min-h-[32px] w-[86px] sm:w-[92px] flex items-center justify-center rounded-full text-xs font-bold transition-colors duration-200 cursor-pointer select-none active:scale-95 ${
                  timelineFilter === "past"
                    ? "text-[#293581] dark:text-white"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                Past
              </button>
            </div>

            <ShowcaseModeToggle
              value={viewMode}
              onChange={setViewMode}
              modes={["slide", "grid"]}
            />

            <div className="flex items-center gap-2">
              <select
                value={filterFormat}
                onChange={(e) => setFilterFormat(e.target.value)}
                className="glass-input min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold text-[#0B2545] dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-white dark:bg-slate-900">All Formats</option>
                <option value="AP" className="bg-white dark:bg-slate-900">Asian Parliamentary (AP 3v3)</option>
                <option value="BP" className="bg-white dark:bg-slate-900">British Parliamentary (BP 2v2)</option>
                <option value="Traditionals" className="bg-white dark:bg-slate-900">Traditional Debates</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Empty State or Camera Strip / Crosshair Grid Showcase */}
      {bdsTournaments.length === 0 ? (
        <div className="editorial-card rounded-3xl p-10 text-center space-y-2 bds-mode-enter">
          <h3 className="text-lg font-bold font-editorial-en text-[#0B2545] dark:text-white">
            No {timelineFilter === "upcoming" ? "Upcoming" : "Past"} Tournaments Found
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Try switching the timeline or format filter to explore other BDS tournaments.
          </p>
        </div>
      ) : (
        <TournamentCameraShowcase
          tournaments={bdsTournaments}
          todayStr={todayStr}
          getTournamentEndDateKey={(t) => t.endDate || t.startDate || ""}
          onOpenPreRegister={openPreRegisterModal}
          mode={viewMode}
          filterKey={`${timelineFilter}-${filterFormat}`}
        />
      )}

      {/* Gateway to National Debate Calendar */}
      <SectionSlideReveal>
        <div className="p-6 rounded-3xl editorial-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-base sm:text-lg text-[#0B2545] dark:text-white font-editorial-en">
              Looking for Independent Club &amp; University Tournaments?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Explore the unified schedule of verified debate festivals across all 64 districts in Bangladesh.
            </p>
          </div>

          <Link
            href="/tournaments"
            className="min-h-[44px] px-6 rounded-full btn-bds-shader text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shrink-0"
          >
            <span>Browse Debate Calendar</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </SectionSlideReveal>
    </div>
  );
}
