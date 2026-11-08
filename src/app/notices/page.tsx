"use client";

import React, { useState } from "react";
import { useCMS } from "@/context/CMSContext";
import { NoticeItem } from "@/content/siteContent";
import { searchNoticesWithAI } from "@/lib/noticeAIBrain";
import {
  FileText,
  Calendar,
  Download,
  ExternalLink,
  LayoutList,
  LayoutGrid,
  Search,
  X,
} from "lucide-react";

export default function NoticesPage() {
  const { notices } = useCMS();
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  // Semantic AI Brain Search Scoring & Sorting
  const searchResults = searchNoticesWithAI(notices, searchQuery);
  const filteredNotices = searchResults.map((r) => r.notice);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
            Notices & Circulars
          </h1>
          <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2.5 max-w-2xl leading-relaxed">
            Official executive notices, reports and updates.
          </p>
        </div>

        {/* Live Counter & View Switcher */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <div className="text-xs font-semibold px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 w-fit">
            Showing <strong>{filteredNotices.length}</strong> circulars
          </div>

          <div className="flex items-center p-0.5 rounded-full bg-slate-100 dark:bg-white/10 border border-slate-200/60 dark:border-white/10">
            <button
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-full transition ${
                viewMode === "list"
                  ? "bg-white dark:bg-slate-800 text-[#0B2545] dark:text-amber-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
              title="List Ledger View"
              aria-label="List Ledger View"
            >
              <LayoutList className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-full transition ${
                viewMode === "grid"
                  ? "bg-white dark:bg-slate-800 text-[#0B2545] dark:text-amber-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
              title="Editorial Grid View"
              aria-label="Editorial Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Search Bar with Intelligent Backend Logic */}
      <div className="relative w-full max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search circulars..."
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

      {/* Notices Feed */}
      <div>
        {filteredNotices.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-white/10 p-6 space-y-2">
            <FileText className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="font-bold text-sm text-slate-700 dark:text-slate-300">No Circulars Found</h3>
            <p className="text-xs text-slate-500">
              Try modifying your search query or clear the filter.
            </p>
          </div>
        ) : viewMode === "list" ? (
          /* High-Density Executive Ledger Rows */
          <div className="space-y-3">
            {filteredNotices.map((notice: NoticeItem) => {
              const isDocOrPdf = Boolean(
                notice.fileUrl &&
                  (notice.fileUrl.endsWith(".pdf") ||
                    notice.fileUrl.endsWith(".doc") ||
                    notice.fileUrl.endsWith(".docx") ||
                    notice.fileUrl.includes(".pdf?") ||
                    notice.fileUrl.includes("/docs/"))
              );

              const dateParts = (notice.date || "").split(" ");
              const day = dateParts[0] || "01";
              const month = (dateParts[1] || "OCT").toUpperCase();
              const year = dateParts[2] || "2026";

              return (
                <div
                  key={notice.id}
                  className="editorial-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition hover:-translate-y-0.5 hover:shadow-md border border-slate-200/80 dark:border-white/10 group"
                >
                  {/* Left: Date Tile + Title */}
                  <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                    {/* Calendar Date Tile */}
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200/90 dark:from-white/10 dark:to-white/5 border border-slate-300/60 dark:border-white/10 flex flex-col items-center justify-center shrink-0 shadow-sm group-hover:border-blue-400/50 transition">
                      <span className="text-base sm:text-lg font-black text-[#0B2545] dark:text-amber-400 leading-none">
                        {day}
                      </span>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 mt-0.5 leading-none">
                        {month}
                      </span>
                    </div>

                    {/* Metadata & Title (Zero tags / categories) */}
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {notice.date || year}
                        </span>
                      </div>

                      <h2 className="text-sm sm:text-base font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug group-hover:text-blue-600 dark:group-hover:text-amber-300 transition">
                        {notice.title}
                      </h2>
                    </div>
                  </div>

                  {/* Right: Direct Action Button */}
                  <div className="shrink-0 flex items-center self-stretch md:self-center pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-white/5">
                    {isDocOrPdf ? (
                      <a
                        href={notice.fileUrl}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full md:w-auto py-2 px-4 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white dark:bg-white/10 dark:hover:bg-white/20 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition whitespace-nowrap"
                      >
                        <span>Download PDF</span>
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <a
                        href={notice.fileUrl || "https://facebook.com/BangladeshDebatersSociety"}
                        target={notice.fileUrl?.startsWith("http") ? "_blank" : undefined}
                        rel={notice.fileUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
                        className="w-full md:w-auto py-2 px-4 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white dark:bg-white/10 dark:hover:bg-white/20 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition whitespace-nowrap"
                      >
                        <span>See the Notice</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Multi-Column Editorial Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredNotices.map((notice: NoticeItem) => {
              const isDocOrPdf = Boolean(
                notice.fileUrl &&
                  (notice.fileUrl.endsWith(".pdf") ||
                    notice.fileUrl.endsWith(".doc") ||
                    notice.fileUrl.endsWith(".docx") ||
                    notice.fileUrl.includes(".pdf?") ||
                    notice.fileUrl.includes("/docs/"))
              );

              return (
                <div
                  key={notice.id}
                  className="editorial-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4 transition hover:-translate-y-1 hover:shadow-lg border border-slate-200/80 dark:border-white/10 group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{notice.date}</span>
                    </div>

                    <h2 className="text-base sm:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug group-hover:text-blue-600 dark:group-hover:text-amber-300 transition">
                      {notice.title}
                    </h2>

                    {notice.summary && (
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                        {notice.summary}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-end">
                    {isDocOrPdf ? (
                      <a
                        href={notice.fileUrl}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-1.5 px-3.5 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white dark:bg-white/10 dark:hover:bg-white/20 dark:text-white font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition"
                      >
                        <span>Download PDF</span>
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <a
                        href={notice.fileUrl || "https://facebook.com/BangladeshDebatersSociety"}
                        target={notice.fileUrl?.startsWith("http") ? "_blank" : undefined}
                        rel={notice.fileUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
                        className="py-1.5 px-3.5 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white dark:bg-white/10 dark:hover:bg-white/20 dark:text-white font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition"
                      >
                        <span>See the Notice</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
