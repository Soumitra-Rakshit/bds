"use client";

import React, { useState, useMemo, useEffect } from "react";
import dynamic from "next/dynamic";
import { useCMS } from "@/context/CMSContext";
import { searchResourcesWithAI } from "@/lib/resourcesAIBrain";
import { safeHref } from "@/lib/securityClient";
import LiquidInkHeading from "@/components/LiquidInkHeading";

const ResourceAISearch = dynamic(() => import("@/components/ResourceAISearch"), { ssr: false });
import { BookOpen, FileText, Download, ExternalLink, Search, X } from "lucide-react";

export default function ResourcesPage() {
  const { resources } = useCMS();
  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [focusTrigger, setFocusTrigger] = useState(0);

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
          <LiquidInkHeading
            as="h1"
            text="Debating Resources & Rulebooks"
            segments={["Debating", "Resources", "& Rulebooks"]}
            className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight"
          />
          <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 mt-2 max-w-2xl leading-relaxed">
            Organization Constitution, Debate Guidelines, Directives & Educational Resources.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-xs font-semibold px-3.5 py-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 w-fit shrink-0 border border-slate-200/60 dark:border-white/10">
            Showing <strong>{filteredResources.length}</strong> resources
          </div>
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
            className={`lg:hidden w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-200 active:scale-95 cursor-pointer shrink-0 ${
              isMobileSearchOpen || searchQuery.trim()
                ? "btn-bds-primary shadow-sm"
                : "glass-surface-subtle bg-white/80 dark:bg-white/5 text-slate-600 dark:text-slate-200 border-slate-200 dark:border-white/10"
            }`}
          >
            {isMobileSearchOpen || searchQuery.trim() ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Fluid Centered Expandable Search Bar */}
      <div
        className={`relative z-30 lg:hidden grid transition-[grid-template-rows,opacity,transform,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isMobileSearchOpen || searchQuery.trim()
            ? "!mt-2 grid-rows-[1fr] opacity-100 translate-y-0"
            : "!mt-0 grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none"
        }`}
      >
        <div className={isMobileSearchOpen || searchQuery.trim() ? "overflow-visible" : "overflow-hidden"}>
          <div className="py-1 px-1">
            <ResourceAISearch
              resources={resources}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCategory={selectedCat}
              onOpenChange={setIsSearchOpen}
              autoFocusTrigger={focusTrigger}
            />
          </div>
        </div>
      </div>

      {/* 2. Filter Pills and Desktop AI Predictive Search */}
      <div
        className={`relative z-10 lg:z-20 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-[filter,opacity] duration-300 ease-out ${
          isSearchOpen
            ? "blur-[3px] opacity-65 pointer-events-none select-none lg:blur-0 lg:opacity-100 lg:pointer-events-auto lg:select-auto"
            : "blur-0 opacity-100"
        }`}
      >
        {/* Dynamic Category Filter Pills (Wraps cleanly without horizontal overflow) */}
        <div className="w-full min-w-0 flex flex-wrap items-center gap-2 py-1">
          {categories.map((cat) => {
            const isSelected = selectedCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`min-h-[36px] px-3.5 py-1.5 lg:min-h-[40px] lg:px-5 lg:py-2 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer active:scale-95 ${
                  isSelected
                    ? "btn-bds-primary text-white font-bold shadow-sm scale-[1.01]"
                    : "bg-white dark:bg-white/[0.06] hover:bg-white/90 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-white/15 shadow-xs hover:shadow-sm"
                }`}
              >
                {cat === "ALL" ? "All Categories" : cat}
              </button>
            );
          })}
        </div>

        {/* Desktop Search Bar */}
        <div className="hidden lg:block shrink-0">
          <ResourceAISearch
            resources={resources}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCat}
            onOpenChange={setIsSearchOpen}
            desktopExpandable
          />
        </div>
      </div>

      {/* 3. Resources Grid */}
      <div
        className={`transition-[filter,opacity] duration-300 ease-out ${
          isSearchOpen
            ? "blur-[3px] opacity-65 pointer-events-none select-none"
            : "blur-0 opacity-100"
        }`}
      >
      {filteredResources.length === 0 ? (
        <div className="text-center py-16 editorial-card rounded-3xl p-8 space-y-3">
          <FileText className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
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
              className="text-xs font-bold text-[#4374DA] dark:text-[#96CCDE] hover:underline pt-1 inline-block cursor-pointer"
            >
              Reset Filters & View All
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredResources.map((res) => {
            const isExternalLink = res.format === "Link" || (res.fileUrl && !res.fileUrl.startsWith("/") && !res.fileUrl.includes(".pdf") && !res.fileUrl.includes(".docx"));

            return (
              <div
                key={res.id}
                className="editorial-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-5 transition-all duration-300 group"
              >
                {/* Header & Badges */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/20 uppercase tracking-wide">
                      {res.category}
                    </span>

                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-white/10 uppercase">
                      {res.format || "PDF"}
                    </span>
                  </div>

                  <h3 className="font-bold text-base sm:text-lg text-[#0B2545] dark:text-white font-editorial-en tracking-tight leading-snug group-hover:text-[#4374DA] dark:group-hover:text-[#96CCDE] transition-colors">
                    {res.title}
                  </h3>

                  {res.description && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {res.description}
                    </p>
                  )}
                </div>

                {/* Footer Action */}
                <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-3">
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate max-w-[200px] sm:max-w-[240px]">
                    {res.fileName || ""}
                  </div>

                  {isExternalLink ? (
                    <a
                      href={safeHref(res.fileUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl btn-bds-secondary text-xs sm:text-[13px] font-bold transition shadow-xs shrink-0"
                    >
                      <span>Open Link</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <a
                      href={safeHref(res.fileUrl)}
                      download={res.fileName || true}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl btn-bds-primary text-xs sm:text-[13px] font-bold transition shadow-xs shrink-0 active:scale-95"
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
    </div>
  );
}
