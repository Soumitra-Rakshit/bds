"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useCMS } from "@/context/CMSContext";
import { searchResourcesWithAI } from "@/lib/resourcesAIBrain";
import { BookOpen, FileText, Download, ExternalLink, Search, X } from "lucide-react";

export default function ResourcesPage() {
  const { resources } = useCMS();
  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Dynamically derive category pills from active database resources
  const categories = useMemo(() => {
    const cats = new Set<string>();
    (resources || []).forEach((r) => {
      if (r.category && r.category.trim()) cats.add(r.category.trim());
    });
    return ["ALL", ...Array.from(cats)];
  }, [resources]);

  // Keep selected category valid if resources update
  useEffect(() => {
    if (selectedCat !== "ALL" && !categories.includes(selectedCat)) {
      setSelectedCat("ALL");
    }
  }, [categories, selectedCat]);

  // Real-time semantic AI filtering matching title, description, category, and fileName
  const filteredResults = useMemo(() => {
    return searchResourcesWithAI(resources, searchQuery, selectedCat);
  }, [resources, selectedCat, searchQuery]);

  const filteredResources = useMemo(() => {
    return filteredResults.map((r) => r.resource);
  }, [filteredResults]);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* 1. Header */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
            Debating Resources & Rulebooks
          </h1>
          <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2.5 max-w-2xl leading-relaxed">
            Organization Constitution, Debate Guidelines, Directives & Educational Resources.
          </p>
        </div>

        <div className="text-xs font-semibold px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 w-fit shrink-0">
          Showing <strong>{filteredResources.length}</strong> resources
        </div>
      </div>

      {/* 2. Filter Pills and AI Predictive Ajax Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Dynamic Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCat(cat)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                selectedCat === cat
                  ? "bg-[#0B2545] text-white dark:bg-white dark:text-[#0B2545] shadow-sm font-bold"
                  : "bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10"
              }`}
            >
              {cat === "ALL" ? "All Categories" : cat}
            </button>
          ))}
        </div>

        {/* Search Bar with Intelligent Backend Logic */}
        <div className="relative w-full sm:w-64 md:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Handbook..."
            className="w-full pl-9 pr-9 py-2 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20 transition-all shadow-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Resources Grid */}
      {filteredResources.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-[#0B172A] rounded-3xl border border-slate-200/80 dark:border-white/10 p-8 space-y-3">
          <FileText className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="font-bold text-base text-slate-700 dark:text-slate-200 font-editorial-en">
            No Resources Matching &ldquo;{searchQuery || selectedCat}&rdquo;
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Try adjusting your search query or select another category.
          </p>
          {(searchQuery || selectedCat !== "ALL") && (
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCat("ALL");
              }}
              className="text-xs font-bold text-blue-600 dark:text-amber-400 hover:underline pt-1 inline-block"
            >
              Reset Filters & View All
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {filteredResources.map((res) => {
            const isExternalLink = res.format === "Link" || (res.fileUrl && !res.fileUrl.startsWith("/") && !res.fileUrl.includes(".pdf") && !res.fileUrl.includes(".docx"));

            return (
              <div
                key={res.id}
                className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-5 border border-slate-200/80 dark:border-white/10 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl group"
              >
                {/* Header & Badges */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-[#0B2545]/10 text-[#0B2545] dark:bg-amber-400/10 dark:text-amber-300 border border-[#0B2545]/20 dark:border-amber-400/20 uppercase tracking-wide">
                      {res.category}
                    </span>

                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-white/10 uppercase">
                      {res.format || "PDF"}
                    </span>
                  </div>

                  <h3 className="font-bold text-base sm:text-lg text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug group-hover:text-blue-600 dark:group-hover:text-amber-400 transition-colors">
                    {res.title}
                  </h3>

                  {res.description && (
                    <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {res.description}
                    </p>
                  )}
                </div>

                {/* Footer Action */}
                <div className="pt-4 border-t border-slate-100 dark:border-white/5 flex items-center justify-between gap-3">
                  <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate max-w-[200px] sm:max-w-[240px]">
                    {res.fileName || "Official Document"}
                  </div>

                  {isExternalLink ? (
                    <a
                      href={res.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-[#0B2545] dark:text-white text-xs font-bold transition shadow-sm shrink-0"
                    >
                      <span>Open Link</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <a
                      href={res.fileUrl}
                      download={res.fileName || true}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs font-bold transition shadow-sm shrink-0 active:scale-95"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
