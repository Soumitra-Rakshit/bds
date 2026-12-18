"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, X, Calendar } from "lucide-react";
import { useCMS } from "@/context/CMSContext";
import {
  CommitteeType,
  LeadershipMember,
  sortTenuresDescending,
  normalizeTenureKey,
  resolveLeadershipTenurePanel,
  hasTenurePanelContent,
  isExecutiveMember,
  isSubExecutiveMember,
  getCommitteeRegion,
} from "@/content/siteContent";
import LeadershipTree, { LeaderAvatar } from "@/components/LeadershipTree";
import ExecutivePanelShowcase from "@/components/ExecutivePanelShowcase";
import SegmentedToggle from "@/components/SegmentedToggle";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import { haptics } from "@/lib/haptics";

interface CommitteeOption {
  key: string;
  type: CommitteeType;
  tenure: string;
  region?: string;
  label: string;
  isLatest?: boolean;
}

export default function LeadershipPage() {
  const { leadership, leadershipTenures, leadershipTenurePanels } = useCMS();
  const [viewMode, setViewMode] = useState<"tree" | "grid">("tree");
  const [tenureDialogOpen, setTenureDialogOpen] = useState(false);

  const executiveMembers = React.useMemo(
    () => leadership.filter((l) => isExecutiveMember(l)),
    [leadership]
  );

  const subExecutiveMembers = React.useMemo(
    () => leadership.filter((l) => isSubExecutiveMember(l)),
    [leadership]
  );

  const execTenures = React.useMemo(() => {
    const execMemberKeys = new Set(
      executiveMembers.map((l) => normalizeTenureKey(l.tenure || "")).filter(Boolean)
    );
    const execPanelKeys = new Set(
      leadershipTenurePanels
        .filter((p) => !isSubExecutiveMember(p) && hasTenurePanelContent(p))
        .map((p) => normalizeTenureKey(p.tenure || ""))
        .filter(Boolean)
    );
    return sortTenuresDescending([
      ...executiveMembers.map((l) => l.tenure),
      ...leadershipTenures.filter((t) => {
        const k = normalizeTenureKey(t);
        return execMemberKeys.has(k) || execPanelKeys.has(k);
      }),
      ...leadershipTenurePanels
        .filter((p) => !isSubExecutiveMember(p))
        .map((p) => p.tenure),
    ]);
  }, [executiveMembers, leadershipTenures, leadershipTenurePanels]);

  const committeeOptions = React.useMemo<CommitteeOption[]>(() => {
    const isPanelLatest = (type: CommitteeType, tenure: string, region?: string) => {
      const p = resolveLeadershipTenurePanel(tenure, leadershipTenurePanels, {
        committeeType: type,
        region,
      });
      return p?.isLatest === true;
    };

    const opts: CommitteeOption[] = execTenures.map((ten) => ({
      key: `exec::${normalizeTenureKey(ten)}`,
      type: "executive",
      tenure: ten,
      label: `${ten} Executive Committee`,
      isLatest: isPanelLatest("executive", ten),
    }));

    const subSeen = new Map<string, CommitteeOption>();
    for (const m of subExecutiveMembers) {
      const region = getCommitteeRegion(m);
      const tenure = (m.tenure || "2026–27").trim();
      const key = `sub::${region.toLowerCase()}::${normalizeTenureKey(tenure)}`;
      if (!subSeen.has(key)) {
        subSeen.set(key, {
          key,
          type: "sub-executive",
          tenure,
          region,
          label: `${region} (${tenure})`,
          isLatest: isPanelLatest("sub-executive", tenure, region),
        });
      }
    }
    for (const p of leadershipTenurePanels) {
      if (!isSubExecutiveMember(p) || !p.region?.trim()) continue;
      const region = p.region.trim();
      const tenure = (p.tenure || "2026–27").trim();
      const key = `sub::${region.toLowerCase()}::${normalizeTenureKey(tenure)}`;
      if (!subSeen.has(key)) {
        subSeen.set(key, {
          key,
          type: "sub-executive",
          tenure,
          region,
          label: `${region} (${tenure})`,
          isLatest: p.isLatest === true,
        });
      }
    }

    const subList = Array.from(subSeen.values()).sort((a, b) => {
      const ya = parseInt((a.tenure.match(/\d{4}/) || ["0"])[0], 10);
      const yb = parseInt((b.tenure.match(/\d{4}/) || ["0"])[0], 10);
      if (yb !== ya) return yb - ya;
      return a.label.localeCompare(b.label);
    });

    const combined = [...opts, ...subList];
    const hasExplicitLatest = combined.some((o) => o.isLatest);
    if (!hasExplicitLatest && combined.length > 0) {
      combined[0].isLatest = true;
    }
    return combined;
  }, [execTenures, subExecutiveMembers, leadershipTenurePanels]);

  const [selectedOptionKey, setSelectedOptionKey] = useState<string>(() => {
    const latestOpt = committeeOptions.find((o) => o.isLatest);
    return latestOpt?.key || committeeOptions[0]?.key || "all";
  });
  const hasUserPickedRef = React.useRef(false);

  useEffect(() => {
    if (!hasUserPickedRef.current && committeeOptions.length > 0) {
      const latestOpt = committeeOptions.find((o) => o.isLatest);
      setSelectedOptionKey(latestOpt?.key || committeeOptions[0].key);
    }
  }, [committeeOptions]);

  useEffect(() => {
    if (!tenureDialogOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTenureDialogOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tenureDialogOpen]);

  const selectedOption = React.useMemo(
    () => committeeOptions.find((o) => o.key === selectedOptionKey) || null,
    [committeeOptions, selectedOptionKey]
  );

  const activeTenureLabel =
    selectedOptionKey === "all" || !selectedOption
      ? `All Committee Records (${leadership.length})`
      : selectedOption.label;

  const displayMembers: LeadershipMember[] = React.useMemo(() => {
    if (selectedOptionKey === "all" || !selectedOption) {
      return leadership;
    }
    const targetTermKey = normalizeTenureKey(selectedOption.tenure);
    if (selectedOption.type === "sub-executive") {
      const targetRegion = (selectedOption.region || "").trim().toLowerCase();
      return subExecutiveMembers.filter(
        (m) =>
          getCommitteeRegion(m).toLowerCase() === targetRegion &&
          normalizeTenureKey(m.tenure || "") === targetTermKey
      );
    }
    return executiveMembers.filter(
      (l) =>
        normalizeTenureKey(l.tenure || "") === targetTermKey ||
        (l.tenure || "").includes(selectedOption.tenure)
    );
  }, [selectedOptionKey, selectedOption, leadership, executiveMembers, subExecutiveMembers]);

  const activePanel = React.useMemo(() => {
    if (selectedOptionKey === "all" || !selectedOption) {
      for (const opt of committeeOptions) {
        const candidate = resolveLeadershipTenurePanel(opt.tenure, leadershipTenurePanels, {
          committeeType: opt.type,
          region: opt.region,
        });
        if (hasTenurePanelContent(candidate)) return candidate;
      }
      return resolveLeadershipTenurePanel(
        execTenures[0] || "2026–2027",
        leadershipTenurePanels
      );
    }
    return resolveLeadershipTenurePanel(selectedOption.tenure, leadershipTenurePanels, {
      committeeType: selectedOption.type,
      region: selectedOption.region,
    });
  }, [selectedOptionKey, selectedOption, committeeOptions, execTenures, leadershipTenurePanels]);

  const showShowcase = Boolean(activePanel && hasTenurePanelContent(activePanel));
  const treeVariant: CommitteeType =
    selectedOption?.type === "sub-executive" ? "sub-executive" : "executive";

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

        {/* Committee / Tenure Switcher Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Committee:</span>
          <button
            type="button"
            onClick={() => {
              haptics.light();
              setTenureDialogOpen(true);
            }}
            aria-haspopup="dialog"
            aria-expanded={tenureDialogOpen}
            className="glass-input min-h-[42px] px-4 py-2 rounded-full text-xs sm:text-sm font-bold text-[#0B2545] dark:text-white inline-flex items-center gap-2 cursor-pointer active:scale-[0.98] transition"
          >
            <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE] shrink-0" />
            <span>{activeTenureLabel}</span>
            <ChevronDown className="w-4 h-4 opacity-70 shrink-0" />
          </button>
        </div>

        {/* Glassy Modern Committee & Tenure Selector Dialog */}
        {tenureDialogOpen &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Select Committee & Tenure"
              onClick={(e) => {
                if (e.target === e.currentTarget) setTenureDialogOpen(false);
              }}
              className="fixed inset-0 z-[9998] bg-black/55 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
            >
              <div className="glass-surface-elevated bg-white/95 dark:bg-[#080E1E]/95 backdrop-blur-2xl w-full max-w-lg rounded-3xl p-5 sm:p-6 shadow-2xl border border-white/60 dark:border-white/15 space-y-4 relative">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en">
                      Select Committee &amp; Tenure
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Switch between Executive and Sub-Executive committees by term.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTenureDialogOpen(false)}
                    aria-label="Close committee dialog"
                    className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-200 flex items-center justify-center transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-0.5">
                  {committeeOptions.map((opt) => {
                    const active = selectedOptionKey === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          haptics.selection();
                          hasUserPickedRef.current = true;
                          setSelectedOptionKey(opt.key);
                          setTenureDialogOpen(false);
                        }}
                        className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                          active
                            ? "bg-[#293581] text-white border-[#293581] dark:bg-[#4374DA] dark:border-[#96CCDE]/40 shadow-md"
                            : "bg-slate-50/90 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-[#0B2545] dark:text-slate-100 border-slate-200/80 dark:border-white/10"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                          <span className="text-xs sm:text-sm font-bold leading-snug break-words">
                            {opt.label}
                          </span>
                          {opt.isLatest && (
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                                active
                                  ? "bg-white/20 text-white"
                                  : "bg-[#4374DA]/12 text-[#293581] dark:bg-[#96CCDE]/15 dark:text-[#96CCDE]"
                              }`}
                            >
                              Latest
                            </span>
                          )}
                          {opt.type === "sub-executive" && (
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                                active
                                  ? "bg-white/20 text-white"
                                  : "bg-[#4374DA]/12 text-[#293581] dark:bg-[#96CCDE]/15 dark:text-[#96CCDE]"
                              }`}
                            >
                              Sub-Executive
                            </span>
                          )}
                        </div>
                        {active && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      hasUserPickedRef.current = true;
                      setSelectedOptionKey("all");
                      setTenureDialogOpen(false);
                    }}
                    className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                      selectedOptionKey === "all"
                        ? "bg-[#293581] text-white border-[#293581] dark:bg-[#4374DA] dark:border-[#96CCDE]/40 shadow-md"
                        : "bg-slate-50/90 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-[#0B2545] dark:text-slate-100 border-slate-200/80 dark:border-white/10"
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-bold">
                      All Committee Records ({leadership.length})
                    </span>
                    {selectedOptionKey === "all" && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>

      {/* Executive / Sub-Executive Committee Showcase (Per-Selection Dynamic Panel) + External Vertical Switcher */}
      {showShowcase && activePanel ? (
        <div className="flex items-center gap-4">
          <div key={activePanel.id || selectedOptionKey} className="flex-1 min-w-0 bds-tree-view-enter">
            <ExecutivePanelShowcase
              variant="leadership"
              panel={activePanel}
              tenure={activePanel.tenure}
            />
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
      ) : (
        <div className="hidden sm:flex justify-end">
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
      )}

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
      <div key={`${selectedOptionKey}-${viewMode}`} className="bds-tree-view-enter">
        {viewMode === "tree" ? (
          <LeadershipTree members={displayMembers} variant={treeVariant} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayMembers.map((member) => (
              <div
                key={member.id}
                className="bds-cv-auto editorial-card rounded-3xl p-6 sm:p-7 text-center flex flex-col justify-between space-y-4 text-[#0B2545] dark:text-white"
              >
                <div className="space-y-4">
                  <LeaderAvatar
                    name={member.name}
                    initials={member.initials}
                    imageUrl={member.imageUrl}
                    className="w-20 h-20 mx-auto text-base shadow-md border-2 border-white dark:border-white/20"
                  />

                  <div>
                    <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/25 uppercase tracking-wider">
                      {member.role}
                    </span>
                    <h2 className="text-lg sm:text-xl font-bold mt-2 font-editorial-en text-[#0B2545] dark:text-white">
                      {member.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                      {isSubExecutiveMember(member) ? getCommitteeRegion(member) : member.institution}
                    </p>
                    <div className="text-xs text-[#4374DA] dark:text-[#96CCDE] font-semibold mt-1.5">
                      Tenure: {member.tenure}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
