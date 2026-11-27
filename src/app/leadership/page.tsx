"use client";

import React, { useState } from "react";
import { useCMS } from "@/context/CMSContext";
import { LeadershipMember } from "@/content/siteContent";
import BlurUpImage from "@/components/BlurUpImage";
import LeadershipTree from "@/components/LeadershipTree";
import SegmentedToggle from "@/components/SegmentedToggle";
import LiquidInkHeading from "@/components/LiquidInkHeading";

export default function LeadershipPage() {
  const { leadership } = useCMS();
  const [selectedTenure, setSelectedTenure] = useState("all");
  const [viewMode, setViewMode] = useState<"tree" | "grid">("tree");

  const allTenures = React.useMemo(() => {
    const set = new Set<string>();
    leadership.forEach((l) => {
      if (l.tenure && l.tenure.trim()) set.add(l.tenure.trim());
    });
    return Array.from(set).sort().reverse();
  }, [leadership]);

  const displayMembers: LeadershipMember[] =
    selectedTenure === "all"
      ? leadership
      : leadership.filter((l) => l.tenure === selectedTenure || l.tenure.includes(selectedTenure));

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <LiquidInkHeading
            as="h1"
            text="Executive Committee & Tenures"
            segments={["Executive", "Committee", "& Tenures"]}
            className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight"
          />
          <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2 max-w-2xl leading-relaxed">
            Official leadership registry and executive governance of the Bangladesh Debaters Society.
          </p>
        </div>

        {/* Tenure Switcher */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Tenure:</span>
          <select
            value={selectedTenure}
            onChange={(e) => setSelectedTenure(e.target.value)}
            className="glass-input min-h-[42px] px-4 py-2 rounded-full text-xs sm:text-sm font-bold text-[#0B2545] dark:text-white focus:outline-none cursor-pointer"
          >
            <option value="all" className="bg-white dark:bg-slate-900">All Executive Records ({leadership.length})</option>
            {allTenures.map((ten) => (
              <option key={ten} value={ten} className="bg-white dark:bg-slate-900">
                {ten} Executive Committee
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Official Executive Committee 2026–27 Side-by-Side Showcase + External Vertical Switcher */}
      <div className="flex items-center gap-4">
        <div className="flex-1 min-w-0 editorial-card rounded-[32px] p-5 sm:p-7 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-7 order-1 lg:order-2">
            <div className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-slate-900 shadow-lg">
              <img
                src="/images/bds-executive-committee-2026-27.jpg"
                alt="Bangladesh Debaters Society Executive Committee 2026–27"
                className="w-full h-auto object-contain block"
                loading="eager"
                decoding="sync"
              />
            </div>
          </div>

          <div className="lg:col-span-5 order-2 lg:order-1 space-y-4 text-left">
            <blockquote className="pl-4 border-l-4 border-[#4374DA] dark:border-[#96CCDE] text-base sm:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en leading-snug">
              “Leadership is not a title; it is a responsibility to maintain what has been accomplished, to improve what is already there, and to create what comes next.”
            </blockquote>

            <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-sans">
              <p>
                With that responsibility comes the <strong className="text-slate-900 dark:text-white font-semibold">Bangladesh Debaters Society Executive Committee for 2026–27</strong>. This team of leaders from different institutions, experiences and backgrounds start the new term with one shared vision: To elevate the bar of arguing in Bangla and English in Bangladesh.
              </p>
              <p>
                The next few years require more than ambition. They will want honesty in leadership, fairness in competition, openness in governance and inclusivity in community.
              </p>
              <p>
                This Executive Committee continues the work of its predecessors, and leads the Society to a bolder, stronger, and more distinguished future.
              </p>
            </div>

            <div className="pt-2">
              <span className="inline-block text-sm sm:text-base font-bold text-[#4374DA] dark:text-[#96CCDE] font-editorial-en tracking-tight">
                And the next chapter begins.
              </span>
            </div>
          </div>
        </div>

        {/* Draggable Vertical Tree / Grid Switcher beside the entire block (Tablet & PC) */}
        <div className="hidden sm:flex shrink-0">
          <SegmentedToggle
            ariaLabel="Leadership View Mode"
            orientation="vertical"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: "tree", label: "Tree" },
              { value: "grid", label: "Grid" },
            ]}
          />
        </div>
      </div>

      {/* Mobile Tree / Grid Switcher */}
      <div className="flex justify-center sm:hidden">
        <SegmentedToggle
          ariaLabel="Leadership View Mode"
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: "tree", label: "Tree" },
            { value: "grid", label: "Grid" },
          ]}
        />
      </div>

      {/* Leadership Tree or Grid View */}
      <div key={viewMode} className="bds-tree-view-enter">
        {viewMode === "tree" ? (
          <LeadershipTree members={displayMembers} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {displayMembers.map((member) => (
          <div
            key={member.id}
            className="bds-cv-auto editorial-card rounded-3xl p-6 sm:p-7 text-center flex flex-col justify-between space-y-4 text-[#0B2545] dark:text-white"
          >
            <div className="space-y-4">
              <div className="w-16 h-16 rounded-full mx-auto bg-gradient-to-tr from-[#293581] to-[#4374DA] text-white flex items-center justify-center font-extrabold text-base shadow-md border-2 border-white dark:border-white/20">
                {member.initials}
              </div>

              <div>
                <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/25 uppercase tracking-wider">
                  {member.role}
                </span>
                <h2 className="text-lg sm:text-xl font-bold mt-2 font-editorial-en text-[#0B2545] dark:text-white">{member.name}</h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">{member.institution}</p>
                <div className="text-xs text-[#4374DA] dark:text-[#96CCDE] font-semibold mt-1.5">
                  Tenure: {member.tenure}
                </div>
              </div>
            </div>

            {member.bio && (
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed pt-3 border-t border-slate-200/60 dark:border-white/10">
                {member.bio}
              </p>
            )}
          </div>
        ))}
          </div>
        )}
      </div>

    </div>
  );
}
