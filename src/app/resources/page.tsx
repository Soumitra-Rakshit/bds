"use client";

import React, { useState } from "react";
import { useCMS } from "@/context/CMSContext";
import { BookOpen, FileText, Download, Scale, Search, ExternalLink } from "lucide-react";

export default function ResourcesPage() {
  const { resources } = useCMS();
  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const categories = ["ALL", "Handbook", "Rubric", "Motions", "Constitution"];

  const filteredResources = resources.filter((res) => {
    const matchesCat = selectedCat === "ALL" || res.category === selectedCat;
    const matchesSearch =
      res.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      res.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] sm:text-xs font-bold uppercase tracking-wider border border-amber-500/20 w-fit mb-2">
            Official Knowledge Repository
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
            Debating Resources & Rulebooks
          </h1>
          <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2.5 max-w-2xl leading-relaxed">
            National Constitution, Parliamentary Rulebooks, Speaker Scales & Motions Bank.
          </p>
        </div>

        <div className="text-xs font-semibold px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 w-fit shrink-0">
          Showing <strong>{filteredResources.length}</strong> resources
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar w-full sm:w-auto pb-1">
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
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search handbooks, rubrics..."
            className="w-full pl-9 pr-4 py-2 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-white/20"
          />
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7">
        {filteredResources.map((doc) => (
          <div
            key={doc.id}
            className="editorial-card rounded-3xl p-6 sm:p-7 space-y-4 text-[#0B2545] dark:text-white flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/50 dark:text-amber-300 uppercase">
                  {doc.category}
                </span>
                <span className="text-[11px] text-slate-500 font-mono">{doc.format} • {doc.updatedAt}</span>
              </div>

              <h2 className="text-base font-bold font-editorial-en flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{doc.title}</span>
              </h2>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{doc.description}</p>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              {doc.fileUrl ? (
                <a
                  href={doc.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-1.5 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Document</span>
                </a>
              ) : (
                <button
                  onClick={() => alert(`Accessing: ${doc.title}`)}
                  className="px-4 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>View Details</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
