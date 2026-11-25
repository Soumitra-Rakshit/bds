"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LeadershipMember } from "@/content/siteContent";
import { X, Building2, Calendar } from "lucide-react";
import { haptics } from "@/lib/haptics";

interface LeadershipTreeProps {
  members: LeadershipMember[];
}

interface TierGroup {
  key: string;
  label: string;
  members: LeadershipMember[];
}

interface BranchPath {
  id: string;
  d: string;
  tierIndex: number;
  toId: string;
}

function groupLeadershipTiers(members: LeadershipMember[]): TierGroup[] {
  const tier1: LeadershipMember[] = [];
  const tier2: LeadershipMember[] = [];
  const tier3: LeadershipMember[] = [];

  for (const m of members) {
    const role = (m.role || "").trim();
    if (/chairman|co[\s-]?chair|deputy\s+chair|vice\s+chair|treasurer/i.test(role)) {
      tier1.push(m);
    } else if (/director|equity|secretary|head/i.test(role)) {
      tier2.push(m);
    } else {
      tier3.push(m);
    }
  }

  return [
    { key: "presidential", label: "Presidential Panel", members: tier1 },
    { key: "directorate", label: "Directors", members: tier2 },
    { key: "executive", label: "Executive Officers", members: tier3 },
  ].filter((t) => t.members.length > 0);
}

export default function LeadershipTree({ members }: LeadershipTreeProps) {
  const tiers = useMemo(() => groupLeadershipTiers(members), [members]);
  const treeRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tierRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const mobileTierRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const tabletTierRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [paths, setPaths] = useState<BranchPath[]>([]);
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });
  const [revealedTiers, setRevealedTiers] = useState<Record<number, boolean>>({ 0: true });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<LeadershipMember | null>(null);

  // Per-tier scroll-triggered progressive reveal across Mobile, Tablet, and PC
  useEffect(() => {
    setRevealedTiers({ 0: true });
    if (
      typeof IntersectionObserver === "undefined" ||
      (typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      const all: Record<number, boolean> = {};
      tiers.forEach((_, i) => (all[i] = true));
      setRevealedTiers(all);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.tierIndex);
            if (!Number.isNaN(idx)) {
              setRevealedTiers((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
              observer.unobserve(entry.target);
            }
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    [tierRefs.current, mobileTierRefs.current, tabletTierRefs.current].forEach((refMap) => {
      Object.values(refMap).forEach((el) => {
        if (el) observer.observe(el);
      });
    });

    return () => observer.disconnect();
  }, [tiers]);

  // Escape key to close profile modal
  useEffect(() => {
    if (!selectedMember) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedMember(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedMember]);

  // Unified curved cubic Bézier SVG branch calculation for Mobile, Tablet, and PC
  useLayoutEffect(() => {
    const computePaths = () => {
      const container = treeRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      if (cRect.width === 0) return;

      const nextPaths: BranchPath[] = [];

      const getBox = (id: string) => {
        const el = nodeRefs.current[id];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          cx: r.left - cRect.left + r.width / 2,
          top: r.top - cRect.top,
          bottom: r.bottom - cRect.top,
        };
      };

      for (let t = 0; t < tiers.length - 1; t++) {
        const parentTier = tiers[t];
        const childTier = tiers[t + 1];
        const parentBoxes = parentTier.members
          .map((m) => ({ id: m.id, box: getBox(m.id) }))
          .filter(
            (x): x is { id: string; box: NonNullable<ReturnType<typeof getBox>> } =>
              Boolean(x.box)
          );

        if (parentBoxes.length === 0) continue;

        const trunkX =
          parentBoxes.length === 1
            ? parentBoxes[0].box.cx
            : parentBoxes.reduce((acc, p) => acc + p.box.cx, 0) / parentBoxes.length;
        const trunkY = Math.max(...parentBoxes.map((p) => p.box.bottom));

        for (const child of childTier.members) {
          const cBox = getBox(child.id);
          if (!cBox) continue;
          const midY = trunkY + (cBox.top - trunkY) * 0.55;
          const d = `M ${trunkX.toFixed(1)} ${trunkY.toFixed(1)} C ${trunkX.toFixed(1)} ${midY.toFixed(1)}, ${cBox.cx.toFixed(1)} ${midY.toFixed(1)}, ${cBox.cx.toFixed(1)} ${cBox.top.toFixed(1)}`;
          nextPaths.push({
            id: `branch-${t}-${child.id}`,
            d,
            tierIndex: t + 1,
            toId: child.id,
          });
        }
      }

      setSvgSize({ width: cRect.width, height: cRect.height });
      setPaths(nextPaths);
    };

    computePaths();
    const raf = requestAnimationFrame(computePaths);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(computePaths) : null;
    if (ro && treeRef.current) ro.observe(treeRef.current);
    window.addEventListener("resize", computePaths);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", computePaths);
    };
  }, [tiers]);

  return (
    <>
      {/* 1. Mobile Left-Spine Org-Tree (< sm) */}
      <div className="sm:hidden relative px-2 py-4 select-none">
        {tiers.map((tier, tIdx) => {
          const isTierRevealed = Boolean(revealedTiers[tIdx]);
          const isLastTier = tIdx === tiers.length - 1;

          return (
            <div
              key={`mobile-${tier.key}`}
              ref={(el) => {
                mobileTierRefs.current[tIdx] = el;
              }}
              data-tier-index={tIdx}
              className="relative"
            >
              {/* Tier Node Header */}
              <div
                className={`flex items-center gap-3 relative z-10 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isTierRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
                }`}
              >
                <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#293581] to-[#4374DA] flex items-center justify-center shadow-sm border border-white/80 dark:border-white/20 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-white" />
                </div>
                <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-[#293581] dark:text-[#96CCDE] bg-white/90 dark:bg-white/[0.06] border border-[#4374DA]/25 dark:border-white/15 backdrop-blur-md shadow-xs">
                  {tier.label}
                </span>
              </div>

              {/* Indented Branch Rows */}
              <div className="relative ml-3 pl-6 pt-3 pb-5 space-y-3">
                {tier.members.map((member, mIdx) => {
                  const isLastMemberInTier = mIdx === tier.members.length - 1;
                  const hideBottomTail = isLastTier && isLastMemberInTier;

                  return (
                    <div key={`mobile-${member.id}`} className="relative">
                      {/* Continuous Vertical Trunk Rail */}
                      <div
                        className={`absolute -left-6 w-[2px] bg-gradient-to-b from-[#4374DA]/45 to-[#4374DA]/35 dark:from-[#96CCDE]/35 dark:to-[#96CCDE]/25 ${
                          hideBottomTail ? "-top-3 h-[33px]" : "-top-3 -bottom-3"
                        }`}
                        aria-hidden="true"
                      />

                      {/* Curved Branch Elbow into Card */}
                      <svg
                        width="24"
                        height="26"
                        viewBox="0 0 24 26"
                        className="absolute -left-6 top-0 pointer-events-none overflow-visible text-[#4374DA]/65 dark:text-[#96CCDE]/60"
                        aria-hidden="true"
                      >
                        <path
                          d="M 1 0 C 1 14, 7 20, 22 20"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        <circle cx="22" cy="20" r="2.6" fill="currentColor" />
                      </svg>

                      <button
                        type="button"
                        onClick={() => {
                          haptics.light();
                          setSelectedMember(member);
                        }}
                        style={{
                          transitionDelay: isTierRevealed ? `${mIdx * 45}ms` : "0ms",
                        }}
                        className={`editorial-card rounded-2xl p-3 text-left w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus:outline-none active:scale-[0.985] ${
                          isTierRevealed
                            ? "opacity-100 translate-x-0"
                            : "opacity-0 translate-x-3 pointer-events-none"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="shrink-0 w-9 h-9 rounded-full bg-gradient-to-tr from-[#293581] to-[#4374DA] text-white flex items-center justify-center font-extrabold text-xs shadow-sm border border-white/80 dark:border-white/20 mt-0.5">
                            {member.initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#4374DA] dark:text-[#96CCDE] leading-snug">
                              {member.role}
                            </div>
                            <div className="font-bold text-xs text-[#0B2545] dark:text-white font-editorial-en leading-snug mt-0.5">
                              {member.name}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {member.tenure}
                            </div>
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. Tablet Center-Spine Bilateral Tree (sm to < lg) */}
      <div
        className="hidden sm:block lg:hidden relative px-4 py-6 select-none"
        onMouseLeave={() => setHoveredId(null)}
      >
        {tiers.map((tier, tIdx) => {
          const isTierRevealed = Boolean(revealedTiers[tIdx]);
          const isLastTier = tIdx === tiers.length - 1;
          const pairs: Array<[LeadershipMember, LeadershipMember]> = [];
          for (let i = 0; i + 1 < tier.members.length; i += 2) {
            pairs.push([tier.members[i], tier.members[i + 1]]);
          }
          const oddMember =
            tier.members.length % 2 === 1 ? tier.members[tier.members.length - 1] : null;

          const renderTabletCard = (member: LeadershipMember, idxInTier: number) => {
            const isHovered = hoveredId === member.id;
            const isBlurred = hoveredId !== null && !isHovered;

            return (
              <button
                type="button"
                onMouseEnter={() => setHoveredId(member.id)}
                onFocus={() => setHoveredId(member.id)}
                onBlur={() => setHoveredId(null)}
                onClick={() => {
                  haptics.light();
                  setSelectedMember(member);
                }}
                style={{
                  transitionDelay: isTierRevealed && !hoveredId ? `${idxInTier * 45}ms` : "0ms",
                }}
                className={`group relative rounded-2xl p-3.5 text-left w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus:outline-none editorial-card ${
                  !isTierRevealed
                    ? "opacity-0 translate-y-4 scale-95 pointer-events-none"
                    : isHovered
                    ? "opacity-100 scale-[1.03] -translate-y-0.5 shadow-xl !bg-white/95 dark:!bg-[#0B162C]/95 border-[#4374DA]/70 dark:border-[#96CCDE]/70 z-20"
                    : isBlurred
                    ? "opacity-80 scale-[0.985]"
                    : "opacity-100 translate-y-0 scale-100 hover:-translate-y-0.5"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="shrink-0 w-10 h-10 rounded-full bg-gradient-to-tr from-[#293581] to-[#4374DA] text-white flex items-center justify-center font-extrabold text-xs shadow-sm border border-white/80 dark:border-white/20 mt-0.5">
                    {member.initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#4374DA] dark:text-[#96CCDE] leading-snug">
                      {member.role}
                    </div>
                    <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en leading-snug mt-0.5">
                      {member.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {member.tenure}
                    </div>
                  </div>
                </div>
              </button>
            );
          };

          return (
            <div
              key={`tablet-${tier.key}`}
              ref={(el) => {
                tabletTierRefs.current[tIdx] = el;
              }}
              data-tier-index={tIdx}
              className="relative"
            >
              {/* Centered Tier Pill Node */}
              <div className="flex justify-center relative z-10 pb-5">
                {tIdx > 0 && (
                  <div
                    className="absolute -top-5 left-1/2 -translate-x-1/2 w-[2px] h-5 bg-[#4374DA]/35 dark:bg-[#96CCDE]/25"
                    aria-hidden="true"
                  />
                )}
                <div
                  className={`px-3.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest text-[#293581] dark:text-[#96CCDE] bg-white/90 dark:bg-white/[0.06] border border-[#4374DA]/25 dark:border-white/15 backdrop-blur-md shadow-xs transition-all duration-500 ${
                    isTierRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
                  }`}
                >
                  {tier.label}
                </div>
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[2px] h-5 bg-[#4374DA]/35 dark:bg-[#96CCDE]/25"
                  aria-hidden="true"
                />
              </div>

              {/* Paired Bilateral Rows */}
              {pairs.map(([leftMember, rightMember], pIdx) => {
                const isLastPair = pIdx === pairs.length - 1;
                const stopTrunkAtJunction = isLastTier && isLastPair && !oddMember;
                const leftHighlighted = hoveredId === leftMember.id;
                const rightHighlighted = hoveredId === rightMember.id;

                return (
                  <div
                    key={`tablet-pair-${leftMember.id}-${rightMember.id}`}
                    className="grid grid-cols-[1fr_56px_1fr] items-center pb-4 relative"
                  >
                    <div className="col-start-1">{renderTabletCard(leftMember, pIdx * 2)}</div>

                    {/* Center Gutter with Vertical Spine & Bilateral SVG Branches */}
                    <div className="col-start-2 relative self-stretch flex items-center justify-center">
                      <div
                        className={`absolute left-1/2 -translate-x-1/2 w-[2px] bg-[#4374DA]/35 dark:bg-[#96CCDE]/25 ${
                          stopTrunkAtJunction ? "top-0 h-1/2" : "inset-y-0"
                        }`}
                        aria-hidden="true"
                      />
                      <svg
                        width="56"
                        height="44"
                        viewBox="0 0 56 44"
                        className="relative z-10 overflow-visible pointer-events-none"
                        aria-hidden="true"
                      >
                        <path
                          d="M 28 6 C 28 22, 16 22, 2 22"
                          fill="none"
                          stroke={leftHighlighted ? "#4374DA" : "currentColor"}
                          strokeWidth={leftHighlighted ? 2.4 : 1.6}
                          strokeLinecap="round"
                          className={
                            leftHighlighted
                              ? "text-[#4374DA] dark:text-[#96CCDE]"
                              : "text-[#4374DA]/45 dark:text-[#96CCDE]/35"
                          }
                        />
                        <path
                          d="M 28 6 C 28 22, 40 22, 54 22"
                          fill="none"
                          stroke={rightHighlighted ? "#4374DA" : "currentColor"}
                          strokeWidth={rightHighlighted ? 2.4 : 1.6}
                          strokeLinecap="round"
                          className={
                            rightHighlighted
                              ? "text-[#4374DA] dark:text-[#96CCDE]"
                              : "text-[#4374DA]/45 dark:text-[#96CCDE]/35"
                          }
                        />
                        <circle
                          cx="28"
                          cy="6"
                          r="3"
                          className="fill-[#293581] dark:fill-[#96CCDE]"
                        />
                        <circle
                          cx="2"
                          cy="22"
                          r="2.6"
                          className={
                            leftHighlighted
                              ? "fill-[#4374DA] dark:fill-[#96CCDE]"
                              : "fill-[#4374DA]/70 dark:fill-[#96CCDE]/65"
                          }
                        />
                        <circle
                          cx="54"
                          cy="22"
                          r="2.6"
                          className={
                            rightHighlighted
                              ? "fill-[#4374DA] dark:fill-[#96CCDE]"
                              : "fill-[#4374DA]/70 dark:fill-[#96CCDE]/65"
                          }
                        />
                      </svg>
                    </div>

                    <div className="col-start-3">{renderTabletCard(rightMember, pIdx * 2 + 1)}</div>
                  </div>
                );
              })}

              {/* Odd Trailing Member Centered on Spine */}
              {oddMember && (
                <div className="flex flex-col items-center relative pt-4 pb-5">
                  <div
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-4 bg-[#4374DA]/45 dark:bg-[#96CCDE]/35"
                    aria-hidden="true"
                  />
                  <div className="w-[calc(50%-28px)] min-w-[240px]">
                    {renderTabletCard(oddMember, tier.members.length - 1)}
                  </div>
                  {!isLastTier && (
                    <div
                      className="w-[2px] h-5 bg-[#4374DA]/35 dark:bg-[#96CCDE]/25"
                      aria-hidden="true"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 3. PC Responsive Canopy Tree (>= lg, unchanged) */}
      <div
        ref={treeRef}
        className="hidden lg:block relative px-2 sm:px-4 lg:px-6 py-6 sm:py-8 select-none overflow-visible"
        onMouseLeave={() => setHoveredId(null)}
      >
        {/* Curved SVG Branch Connectors */}
        {svgSize.width > 0 && (
          <svg
            width={svgSize.width}
            height={svgSize.height}
            viewBox={`0 0 ${svgSize.width} ${svgSize.height}`}
            className="absolute inset-0 pointer-events-none z-0 overflow-visible"
            aria-hidden="true"
          >
            {paths.map((p, idx) => {
              const isBranchVisible = Boolean(revealedTiers[p.tierIndex]);
              const isHighlighted = hoveredId === p.toId;
              const isDimmed = hoveredId !== null && !isHighlighted;
              return (
                <path
                  key={p.id}
                  d={p.d}
                  fill="none"
                  pathLength={1}
                  stroke={isHighlighted ? "#4374DA" : "currentColor"}
                  strokeWidth={isHighlighted ? 2.4 : 1.5}
                  strokeLinecap="round"
                  className={
                    isHighlighted
                      ? "text-[#4374DA] dark:text-[#96CCDE]"
                      : "text-slate-300 dark:text-white/15"
                  }
                  style={{
                    strokeDasharray: 1,
                    strokeDashoffset: isBranchVisible ? 0 : 1,
                    opacity: !isBranchVisible ? 0 : isDimmed ? 0.42 : isHighlighted ? 0.95 : 0.78,
                    transitionProperty: "stroke-dashoffset, opacity, stroke-width, stroke",
                    transitionDuration: "820ms, 260ms, 260ms, 260ms",
                    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                    transitionDelay: `${(idx % 8) * 35}ms, 0ms, 0ms, 0ms`,
                  }}
                />
              );
            })}
          </svg>
        )}

        {/* Hierarchical Tier Rows */}
        <div className="relative z-10 space-y-16 sm:space-y-20 lg:space-y-24">
          {tiers.map((tier, tIdx) => {
            const isTierRevealed = Boolean(revealedTiers[tIdx]);
            const isPresidential = tier.key === "presidential";
            const isDirectorate = tier.key === "directorate";

            return (
              <div
                key={tier.key}
                ref={(el) => {
                  tierRefs.current[tIdx] = el;
                }}
                data-tier-index={tIdx}
                className="space-y-4"
              >
                <div
                  className={`flex items-center justify-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isTierRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
                  }`}
                >
                  <span className="px-3.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 bg-white/85 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10 backdrop-blur-md">
                    {tier.label}
                  </span>
                </div>

                <div
                  className={
                    isPresidential
                      ? "grid grid-cols-2 lg:grid-cols-4 max-w-5xl mx-auto gap-3 sm:gap-4 lg:gap-5"
                      : isDirectorate
                      ? "flex flex-wrap justify-center gap-3 sm:gap-4 lg:gap-5 max-w-6xl mx-auto"
                      : "grid grid-cols-1 sm:grid-cols-3 max-w-3xl mx-auto gap-3 sm:gap-4 lg:gap-5"
                  }
                >
                  {tier.members.map((member, mIdx) => {
                    const isHovered = hoveredId === member.id;
                    const isBlurred = hoveredId !== null && !isHovered;

                    return (
                      <button
                        key={member.id}
                        ref={(el) => {
                          nodeRefs.current[member.id] = el;
                        }}
                        type="button"
                        onMouseEnter={() => setHoveredId(member.id)}
                        onFocus={() => setHoveredId(member.id)}
                        onBlur={() => setHoveredId(null)}
                        onClick={() => {
                          haptics.light();
                          setSelectedMember(member);
                        }}
                        style={{
                          transitionDelay: isTierRevealed && !hoveredId ? `${mIdx * 45}ms` : "0ms",
                        }}
                        className={`group relative rounded-2xl p-3.5 text-left transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus:outline-none editorial-card ${
                          isDirectorate ? "w-full sm:w-[240px] lg:w-[258px]" : "w-full"
                        } ${
                          !isTierRevealed
                            ? "opacity-0 blur-[8px] translate-y-6 scale-90 pointer-events-none"
                            : isHovered
                            ? "opacity-100 blur-0 scale-[1.04] -translate-y-1 shadow-xl !bg-white/95 dark:!bg-[#0B162C]/95 border-[#4374DA]/70 dark:border-[#96CCDE]/70 z-20"
                            : isBlurred
                            ? "opacity-80 blur-[0.5px] scale-[0.985]"
                            : "opacity-100 blur-0 translate-y-0 scale-100 hover:-translate-y-0.5"
                        }`}
                      >
                        <div className="flex items-start gap-2.5 sm:gap-3">
                          <div
                            className={`shrink-0 rounded-full bg-gradient-to-tr from-[#293581] to-[#4374DA] text-white flex items-center justify-center font-extrabold shadow-sm border border-white/80 dark:border-white/20 mt-0.5 ${
                              isPresidential ? "w-11 h-11 text-xs sm:text-sm" : "w-9 h-9 sm:w-10 sm:h-10 text-xs"
                            }`}
                          >
                            {member.initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#4374DA] dark:text-[#96CCDE] leading-snug">
                              {member.role}
                            </div>
                            <div className="font-bold text-xs sm:text-sm text-[#0B2545] dark:text-white font-editorial-en leading-snug mt-0.5">
                              {member.name}
                            </div>
                            <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {member.tenure}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Leader Profile Spotlight Modal */}
      {selectedMember &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedMember.name}
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedMember(null);
            }}
            className="fixed inset-0 z-[9998] bg-black/55 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
          >
            <div className="glass-surface-elevated bg-white/95 dark:bg-[#080E1E]/95 backdrop-blur-2xl w-full max-w-md rounded-3xl p-6 shadow-2xl border border-white/60 dark:border-white/15 space-y-5 relative">
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                aria-label="Close profile"
                className="absolute right-4 top-4 w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-white/10 text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex flex-col items-center text-center space-y-3 pt-1">
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#293581] to-[#4374DA] text-white flex items-center justify-center font-extrabold text-lg shadow-md border-2 border-white dark:border-white/20">
                  {selectedMember.initials}
                </div>
                <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-[#4374DA]/10 text-[#293581] dark:bg-[#4374DA]/20 dark:text-[#96CCDE] border border-[#4374DA]/25 uppercase tracking-wider">
                  {selectedMember.role}
                </span>
                <h3 className="text-xl font-bold font-editorial-en text-[#0B2545] dark:text-white">
                  {selectedMember.name}
                </h3>
              </div>

              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-white/[0.04] rounded-2xl p-3.5 border border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE] shrink-0" />
                  <span>{selectedMember.institution}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE] shrink-0" />
                  <span>Tenure: {selectedMember.tenure}</span>
                </div>
              </div>

              {selectedMember.bio && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedMember.bio}
                </p>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
