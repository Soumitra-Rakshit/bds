"use client";

import React, { useState } from "react";
import { useCMS } from "@/context/CMSContext";
import { LeadershipMember } from "@/content/siteContent";
import { Users, Award, Shield } from "lucide-react";

export default function LeadershipPage() {
  const { leadership } = useCMS();
  const [selectedTenure, setSelectedTenure] = useState("all");

  const tenures = ["all", "2025–2026", "2025-2026", "1991"];

  const displayMembers: LeadershipMember[] =
    selectedTenure === "all"
      ? leadership
      : leadership.filter((l) => l.tenure === selectedTenure || l.tenure.includes(selectedTenure));

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-bold uppercase tracking-wider border border-amber-500/20 w-fit mb-2">
            Society Governance
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
            Executive Tenures & Council
          </h1>
          <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2.5 max-w-2xl leading-relaxed">
            Official leadership registry and constitutional governance across tenures
          </p>
        </div>

        {/* Tenure Switcher */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs font-bold text-slate-500">Tenure:</span>
          <select
            value={selectedTenure}
            onChange={(e) => setSelectedTenure(e.target.value)}
            className="px-4 py-2 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-bold text-[#0B2545] dark:text-white shadow-sm focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20"
          >
            <option value="all">All Executive Records</option>
            <option value="2025–2026">2025–2026 (Current Council)</option>
            <option value="1991">1991 (Founding Council)</option>
          </select>
        </div>
      </div>

      {/* Leadership Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 sm:gap-7">
        {displayMembers.map((member) => (
          <div
            key={member.id}
            className="editorial-card rounded-3xl p-7 text-center space-y-4 text-[#0B2545] dark:text-white"
          >
            <div className="w-16 h-16 rounded-full mx-auto bg-gradient-to-tr from-[#0B2545] to-[#134074] text-amber-300 flex items-center justify-center font-extrabold text-sm shadow-md border-2 border-white dark:border-slate-700">
              {member.initials}
            </div>

            <div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 uppercase tracking-wider">
                {member.role}
              </span>
              <h2 className="text-base sm:text-lg font-bold mt-1.5 font-editorial-en">{member.name}</h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">{member.institution}</p>
              <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-1">
                Tenure: {member.tenure}
              </div>
            </div>

            {member.bio && (
              <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800">
                {member.bio}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Advisory & Constitution Banner */}
      <div className="editorial-card rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-left">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">
              Constitutional Council Registry
            </div>
            <div className="text-xs text-slate-500">
              All tenures and leadership appointments are archived under BDS Bylaws since 1991.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
