"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, X, Calendar, MapPin, Users } from "lucide-react";
import { useCMS } from "@/context/CMSContext";
import {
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

export default function LeadershipPage() {
  const { leadership, leadershipTenures, leadershipTenurePanels } = useCMS();
  const [viewMode, setViewMode] = useState<"tree" | "grid">("tree");
  const [committeeSection, setCommitteeSection] = useState<"all" | "executive" | "sub-executive">("all");
  const [selectedSubRegion, setSelectedSubRegion] = useState<string>("all");
  const [selectedSubTerm, setSelectedSubTerm] = useState<string>("all");
  const [tenureDialogOpen, setTenureDialogOpen] = useState(false);

  const executiveMembers = React.useMemo(
    () => leadership.filter((l) => isExecutiveMember(l)),
    [leadership]
  );

  const subExecutiveMembers = React.useMemo(
    () => leadership.filter((l) => isSubExecutiveMember(l)),
    [leadership]
  );

  const subRegions = React.useMemo(() => {
    const set = new Set<string>();
    subExecutiveMembers.forEach((m) => set.add(getCommitteeRegion(m)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [subExecutiveMembers]);

  const subTerms = React.useMemo(
    () => sortTenuresDescending(subExecutiveMembers.map((m) => m.tenure)),
    [subExecutiveMembers]
  );

  const allTenures = React.useMemo(() => {
    return sortTenuresDescending([
      ...executiveMembers.map((l) => l.tenure),
      ...leadershipTenures,
      ...leadershipTenurePanels.map((p) => p.tenure),
    ]);
  }, [executiveMembers, leadershipTenures, leadershipTenurePanels]);

  const [selectedTenure, setSelectedTenure] = useState<string>(() => allTenures[0] || "all");
  const hasUserPickedTenureRef = React.useRef(false);

  useEffect(() => {
    if (!hasUserPickedTenureRef.current && allTenures.length > 0) {
      setSelectedTenure(allTenures[0]);
    }
  }, [allTenures]);

  useEffect(() => {
    if (!tenureDialogOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTenureDialogOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tenureDialogOpen]);

  const activeTenureLabel =
    committeeSection === "sub-executive" && selectedSubRegion !== "all"
      ? `${selectedSubRegion}${selectedSubTerm !== "all" ? ` (${selectedSubTerm})` : ""}`
      : committeeSection === "sub-executive"
      ? `Sub-Executive Committees (${subExecutiveMembers.length})`
      : selectedTenure === "all"
      ? `All Executive Records (${executiveMembers.length})`
      : `${selectedTenure} Executive Committee`;

  const selectedKey = normalizeTenureKey(selectedTenure);
  const displayMembers: LeadershipMember[] =
    selectedTenure === "all"
      ? executiveMembers
      : executiveMembers.filter(
          (l) =>
            normalizeTenureKey(l.tenure || "") === selectedKey ||
            (l.tenure || "").includes(selectedTenure)
        );

  const filteredSubMembers = React.useMemo(() => {
    const termKey = normalizeTenureKey(selectedSubTerm);
    return subExecutiveMembers.filter((m) => {
      const regMatch = selectedSubRegion === "all" || getCommitteeRegion(m) === selectedSubRegion;
      const termMatch =
        selectedSubTerm === "all" || normalizeTenureKey(m.tenure || "") === termKey;
      return regMatch && termMatch;
    });
  }, [subExecutiveMembers, selectedSubRegion, selectedSubTerm]);

  const groupedSubCommittees = React.useMemo(() => {
    const map = new Map<string, { region: string; term: string; members: LeadershipMember[] }>();
    for (const m of filteredSubMembers) {
      const region = getCommitteeRegion(m);
      const term = (m.tenure || "2026–27").trim();
      const key = `${region}::${normalizeTenureKey(term)}`;
      const existing = map.get(key);
      if (existing) {
        existing.members.push(m);
      } else {
        map.set(key, { region, term, members: [m] });
      }
    }
    return Array.from(map.values());
  }, [filteredSubMembers]);

  const activePanel = React.useMemo(() => {
    if (selectedTenure === "all") {
      for (const ten of allTenures) {
        const candidate = resolveLeadershipTenurePanel(ten, leadershipTenurePanels);
        if (hasTenurePanelContent(candidate)) return candidate;
      }
      return resolveLeadershipTenurePanel(allTenures[0] || "2026–2027", leadershipTenurePanels);
    }
    return resolveLeadershipTenurePanel(selectedTenure, leadershipTenurePanels);
  }, [selectedTenure, allTenures, leadershipTenurePanels]);

  const showShowcase = Boolean(activePanel && hasTenurePanelContent(activePanel));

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

        {/* Tenure Switcher Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Tenure:</span>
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

        {/* Glassy Modern Tenure Selector Dialog */}
        {tenureDialogOpen &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Select Leadership Tenure"
              onClick={(e) => {
                if (e.target === e.currentTarget) setTenureDialogOpen(false);
              }}
              className="fixed inset-0 z-[9998] bg-black/55 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
            >
              <div className="glass-surface-elevated bg-white/95 dark:bg-[#080E1E]/95 backdrop-blur-2xl w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl border border-white/60 dark:border-white/15 space-y-4 relative">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en">
                      Select Executive Tenure
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Filter the executive committee registry by term.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTenureDialogOpen(false)}
                    aria-label="Close tenure dialog"
                    className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-200 flex items-center justify-center transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-0.5">
                  {allTenures.map((ten, idx) => {
                    const active = selectedTenure === ten;
                    return (
                      <button
                        key={ten}
                        type="button"
                        onClick={() => {
                          haptics.selection();
                          hasUserPickedTenureRef.current = true;
                          setCommitteeSection("all");
                          setSelectedTenure(ten);
                          setTenureDialogOpen(false);
                        }}
                        className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                          active
                            ? "bg-[#293581] text-white border-[#293581] dark:bg-[#4374DA] dark:border-[#96CCDE]/40 shadow-md"
                            : "bg-slate-50/90 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-[#0B2545] dark:text-slate-100 border-slate-200/80 dark:border-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xs sm:text-sm font-bold truncate">
                            {ten} Executive Committee
                          </span>
                          {idx === 0 && (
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
                        </div>
                        {active && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      hasUserPickedTenureRef.current = true;
                      setCommitteeSection("all");
                      setSelectedTenure("all");
                      setTenureDialogOpen(false);
                    }}
                    className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                      committeeSection !== "sub-executive" && selectedTenure === "all"
                        ? "bg-[#293581] text-white border-[#293581] dark:bg-[#4374DA] dark:border-[#96CCDE]/40 shadow-md"
                        : "bg-slate-50/90 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-[#0B2545] dark:text-slate-100 border-slate-200/80 dark:border-white/10"
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-bold">
                      All Executive Records ({executiveMembers.length})
                    </span>
                    {committeeSection !== "sub-executive" && selectedTenure === "all" && (
                      <Check className="w-4 h-4 shrink-0" />
                    )}
                  </button>

                  {groupedSubCommittees.length > 0 && (
                    <div className="pt-3 mt-2 border-t border-slate-200/80 dark:border-white/10 space-y-2">
                      <div className="px-1 text-[10px] font-bold uppercase tracking-widest text-[#4374DA] dark:text-[#96CCDE]">
                        Sub-Executive Committees
                      </div>
                      {subRegions.map((reg) => {
                        const regCount = subExecutiveMembers.filter(
                          (m) => getCommitteeRegion(m) === reg
                        ).length;
                        const active =
                          committeeSection === "sub-executive" && selectedSubRegion === reg;
                        return (
                          <button
                            key={reg}
                            type="button"
                            onClick={() => {
                              haptics.selection();
                              setCommitteeSection("sub-executive");
                              setSelectedSubRegion(reg);
                              setSelectedSubTerm("all");
                              setTenureDialogOpen(false);
                            }}
                            className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                              active
                                ? "bg-[#293581] text-white border-[#293581] dark:bg-[#4374DA] dark:border-[#96CCDE]/40 shadow-md"
                                : "bg-slate-50/90 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-[#0B2545] dark:text-slate-100 border-slate-200/80 dark:border-white/10"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <MapPin className="w-3.5 h-3.5 shrink-0 opacity-80" />
                              <span className="text-xs sm:text-sm font-bold truncate">
                                {reg} ({regCount})
                              </span>
                            </div>
                            {active && <Check className="w-4 h-4 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>

      {/* Committee Section Filter Bar */}
      {subExecutiveMembers.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-full glass-surface border border-slate-200/80 dark:border-white/10">
            {(
              [
                { id: "all", label: "All Committees", count: leadership.length },
                { id: "executive", label: "Executive Committee", count: executiveMembers.length },
                {
                  id: "sub-executive",
                  label: "Sub-Executive Committees",
                  count: subExecutiveMembers.length,
                },
              ] as const
            ).map((tab) => {
              const active = committeeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setCommitteeSection(tab.id);
                  }}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    active
                      ? "bg-[#293581] text-white dark:bg-[#4374DA] shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/10"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {committeeSection !== "sub-executive" && (
        <>
      {/* Executive Committee Showcase (Per-Tenure Dynamic Panel) + External Vertical Switcher */}
      {showShowcase && activePanel ? (
        <div className="flex items-center gap-4">
          <div key={activePanel.tenure} className="flex-1 min-w-0 bds-tree-view-enter">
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
      <div key={viewMode} className="bds-tree-view-enter">
        {viewMode === "tree" ? (
          <LeadershipTree members={displayMembers} />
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
                className="w-16 h-16 mx-auto text-base shadow-md border-2 border-white dark:border-white/20"
              />

              <div>
                <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/25 uppercase tracking-wider">
                  {member.role}
                </span>
                <h2 className="text-lg sm:text-xl font-bold mt-2 font-editorial-en text-[#0B2545] dark:text-white">{member.name}</h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">{member.institution}</p>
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
        </>
      )}

      {/* Sub-Executive Committees Section (Regional & Specialized Wings) */}
      {committeeSection !== "executive" && subExecutiveMembers.length > 0 && (
        <section
          aria-labelledby="sub-executive-heading"
          className="pt-4 sm:pt-6 border-t border-slate-200/80 dark:border-white/10 space-y-6 sm:space-y-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/20 mb-2">
                <Users className="w-3.5 h-3.5" />
                <span>Sub-Executive Committees</span>
              </span>
              <h2
                id="sub-executive-heading"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en"
              >
                Regional &amp; Sub-Executive Committees
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
                Regional executive leadership expanding debate culture, training, and adjudication standards across Bangladesh.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {subRegions.length > 0 && (
                <div className="inline-flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setSelectedSubRegion("all");
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                      selectedSubRegion === "all"
                        ? "bg-[#293581] text-white border-[#293581] dark:bg-[#4374DA] dark:border-[#96CCDE]/40"
                        : "glass-input text-[#0B2545] dark:text-slate-200 border-slate-200/80 dark:border-white/10"
                    }`}
                  >
                    All Regions
                  </button>
                  {subRegions.map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setSelectedSubRegion(reg);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
                        selectedSubRegion === reg
                          ? "bg-[#293581] text-white border-[#293581] dark:bg-[#4374DA] dark:border-[#96CCDE]/40"
                          : "glass-input text-[#0B2545] dark:text-slate-200 border-slate-200/80 dark:border-white/10"
                      }`}
                    >
                      <MapPin className="w-3 h-3 opacity-80" />
                      <span>{reg}</span>
                    </button>
                  ))}
                </div>
              )}

              {subTerms.length > 1 && (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedSubTerm("all")}
                    className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                      selectedSubTerm === "all"
                        ? "bg-[#293581] text-white border-[#293581]"
                        : "glass-input text-[#0B2545] dark:text-slate-200"
                    }`}
                  >
                    All Terms
                  </button>
                  {subTerms.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setSelectedSubTerm(term)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                        selectedSubTerm === term
                          ? "bg-[#293581] text-white border-[#293581]"
                          : "glass-input text-[#0B2545] dark:text-slate-200"
                      }`}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}

              {committeeSection === "sub-executive" && (
                <SegmentedToggle
                  ariaLabel="Sub-Executive View Mode"
                  value={viewMode}
                  onChange={setViewMode}
                  options={[
                    { value: "tree", label: "Tree" },
                    { value: "grid", label: "Grid" },
                  ]}
                />
              )}
            </div>
          </div>

          {groupedSubCommittees.map((group) => (
            <div key={`${group.region}-${group.term}`} className="space-y-6">
              <div className="editorial-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#4374DA] dark:text-[#96CCDE]">
                    Sub-Executive Committee
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold font-editorial-en text-[#0B2545] dark:text-white">
                    {group.region}
                  </h3>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="px-3 py-1 rounded-full bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/20">
                    Term: {group.term}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                    {group.members.length} {group.members.length === 1 ? "Member" : "Members"}
                  </span>
                </div>
              </div>

              {viewMode === "tree" ? (
                <LeadershipTree members={group.members} variant="sub-executive" />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
                  {group.members.map((member) => (
                    <div
                      key={member.id}
                      className="bds-cv-auto editorial-card rounded-3xl p-5 sm:p-6 text-center flex flex-col justify-between space-y-4 text-[#0B2545] dark:text-white"
                    >
                      <div className="space-y-3.5">
                        {member.imageUrl?.trim() ? (
                          <div className="w-28 h-28 mx-auto rounded-2xl overflow-hidden border-2 border-white dark:border-white/20 shadow-md bg-slate-100 dark:bg-slate-800">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={member.imageUrl.trim()}
                              alt={member.name}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                        ) : (
                          <LeaderAvatar
                            name={member.name}
                            initials={member.initials}
                            className="w-20 h-20 mx-auto text-base shadow-md border-2 border-white dark:border-white/20"
                          />
                        )}

                        <div>
                          <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-bold bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/25 uppercase tracking-wider">
                            {member.role}
                          </span>
                          <h4 className="text-base sm:text-lg font-bold mt-2 font-editorial-en text-[#0B2545] dark:text-white">
                            {member.name}
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {getCommitteeRegion(member)}
                          </p>
                          <div className="text-[11px] text-[#4374DA] dark:text-[#96CCDE] font-semibold mt-1">
                            Term: {member.tenure}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

    </div>
  );
}
