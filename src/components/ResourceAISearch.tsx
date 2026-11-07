"use client";

import React, { useState, useEffect, useRef } from "react";
import { ResourceItem } from "@/content/siteContent";
import {
  predictResourceWord,
  getResourceAIHints,
  searchResourcesWithAI,
  ResourceAIHint,
  ResourceSearchResult,
} from "@/lib/resourcesAIBrain";
import {
  Search,
  Sparkles,
  X,
  FileText,
  Download,
  ExternalLink,
  CornerDownLeft,
} from "lucide-react";

interface ResourceAISearchProps {
  resources: ResourceItem[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedCategory?: string;
  onSelectResource?: (resource: ResourceItem) => void;
}

export default function ResourceAISearch({
  resources,
  searchQuery,
  onSearchChange,
  selectedCategory = "ALL",
  onSelectResource,
}: ResourceAISearchProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [predictedWord, setPredictedWord] = useState("");
  const [aiHints, setAiHints] = useState<ResourceAIHint[]>([]);
  const [liveResults, setLiveResults] = useState<ResourceSearchResult[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Update predictions and live matching resources as search query changes
  useEffect(() => {
    const prediction = predictResourceWord(searchQuery);
    setPredictedWord(prediction);

    const hints = getResourceAIHints(searchQuery);
    setAiHints(hints);

    const results = searchResourcesWithAI(resources, searchQuery, selectedCategory);
    setLiveResults(results.slice(0, 4));
  }, [searchQuery, resources, selectedCategory]);

  // Click outside listener to close dropdown cleanly
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Handle Tab / ArrowRight key to accept predictive ghost text
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      (e.key === "Tab" || (e.key === "ArrowRight" && inputRef.current?.selectionStart === searchQuery.length)) &&
      predictedWord
    ) {
      e.preventDefault();
      onSearchChange(predictedWord);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  const handleApplyHint = (targetQuery: string) => {
    onSearchChange(targetQuery);
    inputRef.current?.focus();
  };

  // Compute ghost completion suffix
  const ghostSuffix =
    predictedWord && predictedWord.toLowerCase().startsWith(searchQuery.toLowerCase())
      ? predictedWord.slice(searchQuery.length)
      : "";

  return (
    <div ref={containerRef} className="relative w-full sm:w-80 md:w-96 shrink-0">
      {/* Search Input Container */}
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />

        <div className="relative w-full">
          {/* Ghost Text Overlay for Predictive Word Completion */}
          {ghostSuffix && isOpen && (
            <div
              aria-hidden="true"
              className="absolute left-9 top-1/2 -translate-y-1/2 pointer-events-none text-xs sm:text-sm text-slate-400/50 dark:text-slate-500 font-normal whitespace-pre overflow-hidden pr-12 select-none"
            >
              <span className="invisible">{searchQuery}</span>
              <span className="text-amber-500/70 dark:text-amber-400/70 font-semibold">{ghostSuffix}</span>
              <span className="hidden sm:inline-block ml-2 text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
                Tab ⇥
              </span>
            </div>
          )}

          {/* Actual User Input */}
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search Handbook & Rulebooks..."
            className="w-full min-h-[44px] pl-9 pr-14 py-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20 transition-all shadow-sm"
          />
        </div>

        {/* Action Controls in Input Tail */}
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {searchQuery ? (
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                inputRef.current?.focus();
              }}
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/20 select-none">
              <Sparkles className="w-3 h-3" />
              <span>AI Brain</span>
            </div>
          )}
        </div>
      </div>

      {/* Ajax Predictive Dropdown Panel */}
      {isOpen && (
        <div className="absolute top-full right-0 sm:left-auto left-0 w-full sm:w-[420px] mt-2 z-50 rounded-2xl bg-white/95 dark:bg-[#071324]/95 backdrop-blur-2xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden divide-y divide-slate-100 dark:divide-white/5 animate-fade-in">
          {/* Section 1: AI Brain Predictive Hints */}
          <div className="p-3 sm:p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                <span>AI Brain Handbook Hints</span>
              </span>
              {ghostSuffix && (
                <button
                  type="button"
                  onClick={() => onSearchChange(predictedWord)}
                  className="text-[10.5px] text-amber-600 dark:text-amber-400 font-bold hover:underline flex items-center gap-1"
                >
                  <span>Complete: &ldquo;{predictedWord}&rdquo;</span>
                  <CornerDownLeft className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {aiHints.map((hint, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleApplyHint(hint.targetQuery)}
                  className="text-left px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-amber-500/10 hover:border-amber-500/30 dark:hover:bg-amber-400/10 text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-white/10 text-[11px] transition flex items-center gap-1.5 group"
                >
                  <span className="font-semibold group-hover:text-amber-600 dark:group-hover:text-amber-400">
                    {hint.text}
                  </span>
                  <span className="text-[9.5px] text-slate-400 dark:text-slate-500 font-normal">
                    • {hint.categoryReason}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Section 2: Live Ajax Matched Resources Preview */}
          {searchQuery.trim().length > 0 && (
            <div className="p-3 sm:p-4 space-y-2 bg-slate-50/50 dark:bg-black/20">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-500" />
                  <span>Instant Matches ({liveResults.length})</span>
                </span>
                <span className="text-[10px] text-slate-400">Real-time Ajax</span>
              </div>

              {liveResults.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No resources matched &ldquo;{searchQuery}&rdquo;. Try clicking one of the suggested hints above.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {liveResults.map(({ resource, matchType }) => (
                    <div
                      key={resource.id}
                      onClick={() => {
                        if (onSelectResource) onSelectResource(resource);
                        setIsOpen(false);
                      }}
                      className="p-2.5 rounded-xl bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200/60 dark:border-white/5 transition flex items-center justify-between gap-3 cursor-pointer group"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border border-slate-200 dark:border-white/10 uppercase">
                            {resource.category}
                          </span>
                          {matchType === "semantic" && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 font-bold border border-purple-500/20">
                              AI Intent
                            </span>
                          )}
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-amber-400 transition">
                          {resource.title}
                        </h4>
                      </div>

                      {resource.fileUrl && (
                        <div className="shrink-0 flex items-center">
                          <a
                            href={resource.fileUrl}
                            download
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:text-blue-600 transition"
                            title="Download File"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Section 3: Keyboard shortcuts hint */}
          <div className="px-3.5 py-2 bg-slate-100/70 dark:bg-black/40 flex items-center justify-between text-[10.5px] text-slate-500">
            <span>Press <kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/10 font-mono text-[9.5px]">Tab ⇥</kbd> to accept predicted word</span>
            <span>ESC to close</span>
          </div>
        </div>
      )}
    </div>
  );
}
