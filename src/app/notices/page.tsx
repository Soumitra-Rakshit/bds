"use client";

import React, { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { useCMS } from "@/context/CMSContext";
import { NoticeItem } from "@/content/siteContent";
import { searchNoticesWithAI } from "@/lib/noticeAIBrain";
import SegmentedToggle from "@/components/SegmentedToggle";
import NoticeNotificationStack from "@/components/NoticeNotificationStack";
import LiquidInkHeading from "@/components/LiquidInkHeading";

const NoticeAISearch = dynamic(() => import("@/components/NoticeAISearch"), { ssr: false });
import {
  FileText,
  Calendar,
  ChevronDown,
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
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [mobileViewMode, setMobileViewMode] = useState<"deck" | "grid">("deck");
  const [isDesktop, setIsDesktop] = useState<boolean>(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const toggleNotice = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Always sort notices strictly newest-first by date (preserving order for equal dates)
  const sortedNotices = useMemo(() => {
    const parseNoticeDate = (raw?: string) => {
      if (!raw) return 0;
      const normalized = raw.trim().replace(/\bSept\.?\b/i, "Sep");
      const t = Date.parse(normalized);
      return Number.isFinite(t) ? t : 0;
    };
    return [...(notices || [])].sort(
      (a, b) => parseNoticeDate(b.date) - parseNoticeDate(a.date)
    );
  }, [notices]);

  // Semantic AI Brain Search Scoring & Sorting (preserves newest-first order on empty query & score ties)
  const searchResults = searchNoticesWithAI(sortedNotices, searchQuery);
  const filteredNotices = searchResults.map((r) => r.notice);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-4 sm:pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <LiquidInkHeading
            as="h1"
            text="Notices & Circulars"
            segments={["Notices", "& Circulars"]}
            className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight"
          />
          <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2 max-w-2xl leading-relaxed">
            Official executive notices, directives, tournament circulars, and updates.
          </p>
        </div>

        {/* Mobile & Tablet Live Counter & View Switcher (PC controls live in toolbar row below) */}
        <div className="flex lg:hidden items-center gap-2.5 self-start sm:self-auto shrink-0">
          <div className="text-xs font-semibold px-3.5 py-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 w-fit border border-slate-200/60 dark:border-white/10">
            Showing <strong>{filteredNotices.length}</strong> circulars
          </div>

          {/* Mobile & Tablet Cards / Grid Switcher + Expandable Search Icon */}
          <div className="flex items-center gap-2 shrink-0">
            <SegmentedToggle
              ariaLabel="Notices View Mode"
              size="xs"
              value={mobileViewMode}
              onChange={setMobileViewMode}
              options={[
                { value: "deck", label: "Cards" },
                { value: "grid", label: "Grid" },
              ]}
            />
            <button
              type="button"
              aria-label={isMobileSearchOpen || searchQuery.trim() ? "Close search" : "Open search"}
              onClick={() => {
                if (isMobileSearchOpen || searchQuery.trim()) {
                  setSearchQuery("");
                  setIsMobileSearchOpen(false);
                } else {
                  setIsMobileSearchOpen(true);
                  setFocusTrigger((n) => n + 1);
                }
              }}
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-200 active:scale-95 cursor-pointer shrink-0 ${
                isMobileSearchOpen || searchQuery.trim()
                  ? "btn-bds-primary shadow-sm"
                  : "glass-surface-subtle bg-white/80 dark:bg-white/5 text-slate-600 dark:text-slate-200 border-slate-200 dark:border-white/10"
              }`}
            >
              {isMobileSearchOpen || searchQuery.trim() ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Search Bar with Predictive AI Search Component */}
      <div
        className={`relative z-30 lg:hidden grid transition-[grid-template-rows,opacity,transform,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isMobileSearchOpen || searchQuery.trim()
            ? "!mt-2 grid-rows-[1fr] opacity-100 translate-y-0"
            : "!mt-0 grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none"
        }`}
      >
        <div className={isMobileSearchOpen || searchQuery.trim() ? "overflow-visible" : "overflow-hidden"}>
          <div className="py-1 px-1">
            <NoticeAISearch
              notices={notices}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onOpenChange={setIsSearchOpen}
              autoFocusTrigger={focusTrigger}
            />
          </div>
        </div>
      </div>

      <div className="relative z-20 hidden lg:flex items-center justify-between gap-4">
        <NoticeAISearch
          notices={notices}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenChange={setIsSearchOpen}
          desktopExpandable
        />

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="text-xs font-semibold px-3.5 py-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 w-fit border border-slate-200/60 dark:border-white/10">
            Showing <strong>{filteredNotices.length}</strong> circulars
          </div>

          <div className="flex items-center p-1 rounded-full bg-slate-100 dark:bg-white/10 border border-slate-200/60 dark:border-white/10">
            <button
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-full transition cursor-pointer ${
                viewMode === "list"
                  ? "bg-white dark:bg-slate-800 text-[#293581] dark:text-[#96CCDE] shadow-sm"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
              title="List Ledger View"
              aria-label="List Ledger View"
            >
              <LayoutList className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-full transition cursor-pointer ${
                viewMode === "grid"
                  ? "bg-white dark:bg-slate-800 text-[#293581] dark:text-[#96CCDE] shadow-sm"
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

      {/* Notices Feed */}
      <div
        className={`transition-[filter,opacity] duration-300 ease-out ${
          isSearchOpen
            ? "blur-[3px] opacity-65 pointer-events-none select-none"
            : "blur-0 opacity-100"
        }`}
      >
        {filteredNotices.length === 0 ? (
          <div className="text-center py-16 editorial-card rounded-3xl p-6 space-y-2">
            <FileText className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">No Circulars Found</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Try modifying your search query or clear the filter.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile & Tablet: Swipeable Cards Deck or Editorial Grid */}
            {!isDesktop && (
              <div className="lg:hidden">
              {mobileViewMode === "deck" ? (
                <NoticeNotificationStack notices={filteredNotices} showControls={true} fullContent={true} />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredNotices.map((notice: NoticeItem) => {
                    const isDocOrPdf = Boolean(
                      notice.fileUrl &&
                        (notice.fileUrl.endsWith(".pdf") ||
                          notice.fileUrl.endsWith(".doc") ||
                          notice.fileUrl.endsWith(".docx") ||
                          notice.fileUrl.includes(".pdf?") ||
                          notice.fileUrl.includes("/docs/"))
                    );
                    const isExpanded = expandedIds.has(notice.id);

                    return (
                      <div
                        key={notice.id}
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onClick={() => notice.summary && toggleNotice(notice.id)}
                        onKeyDown={(e) => {
                          if ((e.key === "Enter" || e.key === " ") && notice.summary) {
                            e.preventDefault();
                            toggleNotice(notice.id);
                          }
                        }}
                        className={`editorial-card rounded-3xl p-5 flex flex-col justify-between space-y-4 transition-all duration-300 group ${
                          notice.summary ? "cursor-pointer" : ""
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                              <span>{notice.date}</span>
                            </div>
                            {notice.summary && (
                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                  isExpanded ? "rotate-180 text-[#4374DA] dark:text-[#96CCDE]" : ""
                                }`}
                              />
                            )}
                          </div>

                          <h2 className="text-base font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition">
                            {notice.title}
                          </h2>

                          {notice.summary && (
                            <div className="grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
                              {!isExpanded ? (
                                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                                  {notice.summary}
                                </p>
                              ) : (
                                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                                  {notice.summary}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-end">
                          {isDocOrPdf ? (
                            <a
                              href={notice.fileUrl}
                              download
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="min-h-[40px] px-4 rounded-xl btn-bds-primary font-bold text-xs flex items-center gap-1.5 shadow-xs active:scale-95 transition"
                            >
                              <span>Download PDF</span>
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          ) : (
                            <a
                              href={notice.fileUrl || "https://facebook.com/BangladeshDebatersSociety"}
                              target={notice.fileUrl?.startsWith("http") ? "_blank" : undefined}
                              rel={notice.fileUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
                              onClick={(e) => e.stopPropagation()}
                              className="min-h-[40px] px-4 rounded-xl btn-bds-secondary font-bold text-xs flex items-center gap-1.5 shadow-xs active:scale-95 transition"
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
            )}

            {/* Desktop: List Ledger or Editorial Grid */}
            {isDesktop && (
              <div className="hidden lg:block">
              {viewMode === "list" ? (
          /* High-Density Executive Ledger Rows */
          <div className="space-y-3.5">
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
              const isExpanded = expandedIds.has(notice.id);

              return (
                <div
                  key={notice.id}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  onClick={() => notice.summary && toggleNotice(notice.id)}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && notice.summary) {
                      e.preventDefault();
                      toggleNotice(notice.id);
                    }
                  }}
                  className={`editorial-card rounded-2xl p-4 sm:p-5 transition-all duration-300 group ${
                    notice.summary ? "cursor-pointer" : ""
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Left: Date Tile + Title & Summary Preview */}
                    <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                      {/* Dual-Tier Calendar Date Box (Properly boxed, non-clipping) */}
                      <div className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-2xl bg-white dark:bg-[#0E1A34] border border-slate-200/90 dark:border-white/15 overflow-hidden flex flex-col items-center shrink-0 shadow-xs group-hover:border-[#4374DA]/50 transition select-none">
                        <div className="w-full bg-[#4374DA] text-white text-[10px] font-black uppercase tracking-wider py-0.5 text-center leading-none">
                          {month}
                        </div>
                        <div className="w-full flex-1 flex items-center justify-center font-black text-lg text-[#0B2545] dark:text-white leading-none tracking-tight">
                          {day}
                        </div>
                      </div>

                      {/* Metadata, Title & Preview */}
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {notice.date || year}
                          </span>
                          {notice.summary && (
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                isExpanded ? "rotate-180 text-[#4374DA] dark:text-[#96CCDE]" : ""
                              }`}
                            />
                          )}
                        </div>

                        <h2 className="text-sm sm:text-base font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition">
                          {notice.title}
                        </h2>

                        {notice.summary && !isExpanded && (
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-1">
                            {notice.summary}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right: Direct Action Button */}
                    <div className="shrink-0 flex items-center self-stretch md:self-center pt-3 md:pt-0 border-t md:border-t-0 border-slate-200/60 dark:border-white/10">
                      {isDocOrPdf ? (
                        <a
                          href={notice.fileUrl}
                          download
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="w-full md:w-auto min-h-[40px] px-4 rounded-xl btn-bds-primary font-bold text-xs sm:text-[13px] flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition whitespace-nowrap"
                        >
                          <span>Download PDF</span>
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <a
                          href={notice.fileUrl || "https://facebook.com/BangladeshDebatersSociety"}
                          target={notice.fileUrl?.startsWith("http") ? "_blank" : undefined}
                          rel={notice.fileUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full md:w-auto min-h-[40px] px-4 rounded-xl btn-bds-secondary font-bold text-xs sm:text-[13px] flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition whitespace-nowrap"
                        >
                          <span>See the Notice</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Smoothly Animated Expanded Full Summary */}
                  {notice.summary && (
                    <div
                      className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isExpanded
                          ? "grid-rows-[1fr] opacity-100 mt-4"
                          : "grid-rows-[0fr] opacity-0 mt-0 pointer-events-none"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="pt-3.5 border-t border-slate-200/70 dark:border-white/10 pl-0 sm:pl-[72px]">
                          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                            {notice.summary}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Multi-Column Editorial Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredNotices.map((notice: NoticeItem) => {
              const isDocOrPdf = Boolean(
                notice.fileUrl &&
                  (notice.fileUrl.endsWith(".pdf") ||
                    notice.fileUrl.endsWith(".doc") ||
                    notice.fileUrl.endsWith(".docx") ||
                    notice.fileUrl.includes(".pdf?") ||
                    notice.fileUrl.includes("/docs/"))
              );
              const isExpanded = expandedIds.has(notice.id);

              return (
                <div
                  key={notice.id}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  onClick={() => notice.summary && toggleNotice(notice.id)}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && notice.summary) {
                      e.preventDefault();
                      toggleNotice(notice.id);
                    }
                  }}
                  className={`editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4 transition-all duration-300 group ${
                    notice.summary ? "cursor-pointer" : ""
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE]" />
                        <span>{notice.date}</span>
                      </div>
                      {notice.summary && (
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            isExpanded ? "rotate-180 text-[#4374DA] dark:text-[#96CCDE]" : ""
                          }`}
                        />
                      )}
                    </div>

                    <h2 className="text-base sm:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition">
                      {notice.title}
                    </h2>

                    {notice.summary && !isExpanded && (
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                        {notice.summary}
                      </p>
                    )}

                    {notice.summary && (
                      <div
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
                        }`}
                      >
                        <div className="overflow-hidden">
                          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                            {notice.summary}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-end">
                    {isDocOrPdf ? (
                      <a
                        href={notice.fileUrl}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="min-h-[40px] px-4 rounded-xl btn-bds-primary font-bold text-xs flex items-center gap-1.5 shadow-xs active:scale-95 transition"
                      >
                        <span>Download PDF</span>
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <a
                        href={notice.fileUrl || "https://facebook.com/BangladeshDebatersSociety"}
                        target={notice.fileUrl?.startsWith("http") ? "_blank" : undefined}
                        rel={notice.fileUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
                        onClick={(e) => e.stopPropagation()}
                        className="min-h-[40px] px-4 rounded-xl btn-bds-secondary font-bold text-xs flex items-center gap-1.5 shadow-xs active:scale-95 transition"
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
            )}
          </>
        )}
      </div>
    </div>
  );
}
