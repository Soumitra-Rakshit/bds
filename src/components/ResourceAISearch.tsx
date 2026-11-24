"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { ResourceItem } from "@/content/siteContent";
import { haptics } from "@/lib/haptics";
import { searchResourcesWithAI } from "@/lib/resourcesAIBrain";
import { getResourceSearchPredictions } from "@/lib/resourceSearchPredict";
import type { SearchPrediction } from "@/lib/noticeSearchPredict";
import { Search, X, FileText, Download, ExternalLink, CornerDownLeft } from "lucide-react";

interface ResourceAISearchProps {
  resources: ResourceItem[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedCategory?: string;
  onSelectResource?: (resource: ResourceItem) => void;
  onOpenChange?: (open: boolean) => void;
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  const last = q.split(/\s+/).pop() || "";
  const i = last ? text.toLowerCase().lastIndexOf(last) : -1;
  if (i < 0 || !last) return <>{text}</>;
  return (
    <>
      <span className="font-semibold text-slate-900 dark:text-white">{text.slice(0, i + last.length)}</span>
      <span className="text-slate-500 dark:text-slate-400">{text.slice(i + last.length)}</span>
    </>
  );
}

export default function ResourceAISearch({
  resources,
  searchQuery,
  onSearchChange,
  selectedCategory = "ALL",
  onSelectResource,
  onOpenChange,
}: ResourceAISearchProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const predictions: SearchPrediction[] = useMemo(
    () => getResourceSearchPredictions(searchQuery, resources, 6),
    [searchQuery, resources]
  );

  const files = useMemo(() => {
    if (!searchQuery.trim()) {
      return resources.slice(0, 4);
    }
    return searchResourcesWithAI(resources, searchQuery, selectedCategory)
      .slice(0, 4)
      .map((r) => r.resource);
  }, [searchQuery, resources, selectedCategory]);

  useEffect(() => setActiveIdx(-1), [searchQuery]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const top = predictions[0];
  const ghostSuffix =
    top && top.query.toLowerCase().startsWith(searchQuery.toLowerCase()) && top.kind !== "phrase"
      ? top.query.slice(searchQuery.length)
      : "";

  const apply = (p: SearchPrediction) => {
    haptics.selection();
    onSearchChange(p.query);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIsOpen(true);
      setActiveIdx((i) => Math.min(predictions.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(-1, i - 1));
    } else if (e.key === "Enter" && activeIdx >= 0 && predictions[activeIdx]) {
      e.preventDefault();
      apply(predictions[activeIdx]);
    } else if (
      (e.key === "Tab" || (e.key === "ArrowRight" && inputRef.current?.selectionStart === searchQuery.length)) &&
      ghostSuffix
    ) {
      e.preventDefault();
      onSearchChange(top.query);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  const showPanel = isOpen && (predictions.length > 0 || files.length > 0);

  useEffect(() => {
    onOpenChange?.(showPanel);
  }, [showPanel, onOpenChange]);

  useEffect(() => {
    return () => onOpenChange?.(false);
  }, [onOpenChange]);

  return (
    <div ref={containerRef} className="relative w-full max-w-full sm:w-80 md:w-96 shrink-0">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />

        <div className="relative w-full">
          {/* Inline ghost completion */}
          {ghostSuffix && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pl-10 pr-12 flex items-center text-base sm:text-sm pointer-events-none whitespace-pre overflow-hidden z-[1]"
            >
              <span className="invisible">{searchQuery}</span>
              <span className="text-slate-400 dark:text-slate-500">{ghostSuffix}</span>
            </div>
          )}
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
            autoComplete="off"
            spellCheck={false}
            className="glass-input relative z-[2] w-full min-h-[44px] pl-10 pr-12 py-2.5 rounded-full text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all shadow-sm"
          />
        </div>

        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1 z-[3]">
          {searchQuery ? (
            <button
              type="button"
              onClick={() => {
                haptics.light();
                onSearchChange("");
                inputRef.current?.focus();
              }}
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white transition cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {showPanel && (
        <div className="glass-surface-elevated bg-white/95 dark:bg-[#0B1224]/95 backdrop-blur-2xl border border-slate-200/80 dark:border-white/15 !absolute top-full right-0 sm:left-auto left-0 w-full sm:w-[420px] max-w-[calc(100vw-2rem)] mt-2 z-[100] rounded-2xl shadow-2xl max-h-[70vh] overflow-y-auto no-scrollbar animate-fade-in py-1.5">
          {/* Word / phrase predictions */}
          {predictions.length > 0 && (
            <ul className="px-1.5 pb-1">
              {predictions.map((p, i) => (
                <li key={p.query + i}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => apply(p)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-sm transition-colors ${
                      activeIdx === i ? "bg-slate-900/[0.05] dark:bg-white/10" : "hover:bg-slate-900/[0.04] dark:hover:bg-white/5"
                    }`}
                  >
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate flex-1 min-w-0">
                      {p.kind === "correction" && (
                        <span className="text-slate-400 mr-1.5 text-xs">Did you mean</span>
                      )}
                      <Highlight text={p.label} query={searchQuery} />
                    </span>
                    {activeIdx === i && <CornerDownLeft className="w-3 h-3 text-slate-400 shrink-0" />}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Matching files */}
          {files.length > 0 && (
            <div className={`px-1.5 ${predictions.length > 0 ? "pt-1.5 border-t border-slate-200/60 dark:border-white/10" : ""}`}>
              <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {searchQuery.trim() ? "Resources" : "Latest"}
              </div>
              {files.map((resource) => {
                const isExternalLink =
                  resource.format === "Link" ||
                  Boolean(
                    resource.fileUrl &&
                      !resource.fileUrl.startsWith("/") &&
                      !resource.fileUrl.includes(".pdf") &&
                      !resource.fileUrl.includes(".docx")
                  );
                return (
                  <div
                    key={resource.id}
                    onClick={() => {
                      if (onSelectResource) onSelectResource(resource);
                      else onSearchChange(resource.title);
                      setIsOpen(false);
                    }}
                    className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-slate-900/[0.04] dark:hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {resource.title}
                      </div>
                      <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <span>{resource.category}</span>
                        {resource.format && <span>• {resource.format}</span>}
                      </div>
                    </div>
                    {resource.fileUrl && (
                      <a
                        href={resource.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={isExternalLink ? undefined : (resource.fileName || true)}
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-900/[0.05] dark:hover:bg-white/10 transition shrink-0"
                        title={isExternalLink ? "Open link" : "Download"}
                      >
                        {isExternalLink ? (
                          <ExternalLink className="w-3.5 h-3.5" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
