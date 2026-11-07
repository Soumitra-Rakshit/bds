"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useCMS } from "@/context/CMSContext";
import { BookOpen, FileText, Download, Search, ExternalLink, X } from "lucide-react";

export default function ResourcesPage() {
  const { resources } = useCMS();
  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);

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

  // Dynamically derive rotating placeholder examples strictly from the active resources database
  const placeholderExamples = useMemo(() => {
    if (!resources || resources.length === 0) {
      return ["Search resources..."];
    }

    const items: string[] = [];

    // 1. Available Categories from database
    const uniqueCats = Array.from(
      new Set(resources.map((r) => r.category).filter(Boolean))
    );
    uniqueCats.forEach((cat) => {
      items.push(`Search ${cat}...`);
    });

    // 2. Actual uploaded file names or titles from database
    resources.forEach((r) => {
      if (r.fileName && r.fileName.trim()) {
        items.push(`Search ${r.fileName.trim()}...`);
      } else if (r.fileUrl) {
        try {
          const parts = r.fileUrl.split("/");
          const last = parts[parts.length - 1];
          if (
            last &&
            (last.endsWith(".pdf") ||
              last.endsWith(".docx") ||
              last.endsWith(".doc") ||
              last.includes("."))
          ) {
            items.push(`Search ${decodeURIComponent(last)}...`);
          }
        } catch {
          // ignore parsing error
        }
      }

      // Also add title as search cue if reasonably concise
      if (r.title && r.title.length <= 48) {
        items.push(`Search ${r.title}...`);
      }
    });

    const unique = Array.from(new Set(items));
    return unique.length > 0 ? unique : ["Search resources..."];
  }, [resources]);

  // Rotate placeholder text every 3.2 seconds (pauses when user is focused or typing)
  useEffect(() => {
    if (isFocused || placeholderExamples.length <= 1) return;
    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % placeholderExamples.length);
    }, 3200);
    return () => clearInterval(interval);
  }, [placeholderExamples, isFocused]);

  const activePlaceholder =
    placeholderExamples[placeholderIndex % placeholderExamples.length] || "Search resources...";

  // Real-time filtering matching title, description, category, and fileName
  const filteredResources = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return (resources || []).filter((res) => {
      const matchesCat = selectedCat === "ALL" || res.category === selectedCat;
      if (!matchesCat) return false;

      if (!q) return true;

      const titleMatch = res.title?.toLowerCase().includes(q);
      const descMatch = res.description?.toLowerCase().includes(q);
      const catMatch = res.category?.toLowerCase().includes(q);
      const fileNameMatch = res.fileName?.toLowerCase().includes(q);
      const fileUrlMatch = res.fileUrl?.toLowerCase().includes(q);

      return titleMatch || descMatch || catMatch || fileNameMatch || fileUrlMatch;
    });
  }, [resources, selectedCat, searchQuery]);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* 1. Header (Tagline completely removed, updated description) */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
            Debating Resources & Rulebooks
          </h1>
          <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2.5 max-w-2xl leading-relaxed">
            Organization Constitution, Debate Guidelines, Official Documents & Educational Resources.
          </p>
        </div>

        <div className="text-xs font-semibold px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 w-fit shrink-0">
          Showing <strong>{filteredResources.length}</strong> resources
        </div>
      </div>

      {/* 2. Filter Pills and Dynamic Search Bar */}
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

        {/* Dynamic Rotating Search Input */}
        <div className="relative w-full sm:w-80 md:w-96 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activePlaceholder}
            className="w-full pl-9 pr-9 py-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:transition-opacity placeholder:duration-300 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-white/20 shadow-sm"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              aria-label="Clear search query"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-full transition"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Resources Grid */}
      {filteredResources.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-[#0B172A] rounded-3xl border border-slate-200/80 dark:border-white/10 p-8 space-y-3">
          <FileText className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="font-bold text-base text-slate-700 dark:text-slate-200 font-editorial-en">
            No Resources Matching "{searchQuery || selectedCat}"
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Try adjusting your search query or reset the category filter to view all official documents.
          </p>
          {(searchQuery || selectedCat !== "ALL") && (
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCat("ALL");
              }}
              className="mt-2 px-4 py-1.5 rounded-full bg-[#0B2545] dark:bg-amber-400 text-white dark:text-[#0B2545] text-xs font-bold transition shadow-sm"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7">
          {filteredResources.map((doc) => (
            <div
              key={doc.id}
              className="editorial-card rounded-3xl p-6 sm:p-7 space-y-4 text-[#0B2545] dark:text-white flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/50 dark:text-amber-300 uppercase">
                    {doc.category}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {doc.format} • {doc.updatedAt}
                  </span>
                </div>

                <h2 className="text-base sm:text-lg font-bold font-editorial-en flex items-start gap-2 leading-snug">
                  <BookOpen className="w-4 h-4 text-amber-500 shrink-0 mt-1" />
                  <span>{doc.title}</span>
                </h2>

                {/* Display official file name if present */}
                {doc.fileName && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-white/5 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                    <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span className="truncate max-w-[280px] sm:max-w-[360px]">{doc.fileName}</span>
                  </div>
                )}

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {doc.description}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {doc.fileName ? `File: ${doc.format}` : "Official Document"}
                </div>

                {doc.fileUrl ? (
                  <a
                    href={doc.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Resource</span>
                  </a>
                ) : (
                  <button
                    onClick={() => alert(`Accessing: ${doc.title}`)}
                    className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Details</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
