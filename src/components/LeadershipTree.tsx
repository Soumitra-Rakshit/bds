"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CommitteeType, LeadershipMember } from "@/content/siteContent";
import { X, Building2, Calendar } from "lucide-react";
import { haptics } from "@/lib/haptics";
import { detectPortraitObjectPosition } from "@/lib/portraitFocus";

interface LeadershipTreeProps {
  members: LeadershipMember[];
  variant?: CommitteeType;
}

interface TierGroup {
  key: string;
  label: string;
  tooltipDetail: string;
  members: LeadershipMember[];
}

interface BoxRect {
  cx: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

interface CardGeo {
  id: string;
  mIdx: number;
  slot: BoxRect;
  dx: number;
  dy: number;
  fanX: number;
  fanY: number;
  fanRot: number;
  fanScale: number;
}

interface TierGeo {
  tIdx: number;
  tierDocTop: number;
  tierHeight: number;
  pill: BoxRect;
  cards: CardGeo[];
  startY: number;
  endY: number;
}

type BreakpointMode = "mobile" | "tablet" | "pc";

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function groupLeadershipTiers(
  members: LeadershipMember[],
  variant: CommitteeType = "executive"
): TierGroup[] {
  const tier1: LeadershipMember[] = [];
  const tier2: LeadershipMember[] = [];
  const tier3: LeadershipMember[] = [];

  if (variant === "sub-executive") {
    for (const m of members) {
      const role = (m.role || "").trim();
      if (/^(?:strategic\s+advisor|advisor|director|deputy\s+director|treasurer)\b/i.test(role)) {
        tier1.push(m);
      } else if (/head|secretary|coordinator|officer/i.test(role)) {
        tier2.push(m);
      } else {
        tier3.push(m);
      }
    }

    return [
      {
        key: "regional-directorate",
        label: "Regional Directorate",
        tooltipDetail:
          "Strategic Advisor, Regional Director, Deputy Director & Treasurer leading regional operations.",
        members: tier1,
      },
      {
        key: "department-heads",
        label: "Department Heads & Secretariat",
        tooltipDetail:
          "Wing heads and secretariat officers coordinating debate development, outreach, training, media, adjudication & membership.",
        members: tier2,
      },
      {
        key: "regional-officers",
        label: "Regional Officers",
        tooltipDetail:
          "Sub-executive committee officers supporting regional initiatives and tournaments.",
        members: tier3,
      },
    ].filter((t) => t.members.length > 0);
  }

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
    {
      key: "presidential",
      label: "Presidential Panel",
      tooltipDetail:
        "Chairman, Deputy Chairman, Co-Chairman & Treasurer stewarding national governance.",
      members: tier1,
    },
    {
      key: "directorate",
      label: "Directors",
      tooltipDetail:
        "Functional directors leading tournament operations, tabulation, equity, media, IT & training.",
      members: tier2,
    },
    {
      key: "executive",
      label: "Executive Officers",
      tooltipDetail:
        "Core executive officers coordinating inter-wing administration, logistics & outreach.",
      members: tier3,
    },
  ].filter((t) => t.members.length > 0);
}

export function LeaderAvatar({
  name,
  initials,
  imageUrl,
  className = "w-10 h-10 text-xs",
}: {
  name: string;
  initials?: string;
  imageUrl?: string;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [objectPos, setObjectPos] = useState("50% 20%");

  useEffect(() => {
    setImgFailed(false);
    setRetryCount(0);
    setObjectPos("50% 20%");
  }, [imageUrl]);

  const cleanUrl = imageUrl?.trim();
  const srcUrl =
    cleanUrl && retryCount > 0
      ? `${cleanUrl}${cleanUrl.includes("?") ? "&" : "?"}_r=${retryCount}`
      : cleanUrl;

  const fallbackInitials =
    initials?.trim() ||
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 3) ||
    "BD";

  if (srcUrl && !imgFailed) {
    return (
      <div
        className={`relative rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 ${className}`}
      >
        <img
          src={srcUrl}
          alt={name}
          className="block w-full h-full object-cover"
          style={{ objectPosition: objectPos }}
          loading="eager"
          decoding="async"
          onLoad={(e) => {
            const el = e.currentTarget;
            void detectPortraitObjectPosition(el).then((pos) => {
              setObjectPos(pos);
            });
          }}
          onError={() => {
            if (retryCount < 1) {
              setTimeout(() => setRetryCount((c) => c + 1), 1200);
            } else {
              setImgFailed(true);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-full bg-gradient-to-tr from-[#293581] to-[#4374DA] text-white flex items-center justify-center font-extrabold ${className}`}
    >
      {fallbackInitials}
    </div>
  );
}

export default function LeadershipTree({
  members,
  variant = "executive",
}: LeadershipTreeProps) {
  const tiers = useMemo(() => groupLeadershipTiers(members, variant), [members, variant]);

  // Mobile (< sm) container
  const mobileRootRef = useRef<HTMLDivElement>(null);

  // Tablet (sm .. < lg) sticky runway containers
  const tabletRunwayRef = useRef<HTMLDivElement>(null);
  const tabletStageRef = useRef<HTMLDivElement>(null);
  const tabletInnerRef = useRef<HTMLDivElement>(null);

  // PC (>= lg) sticky runway containers
  const pcRunwayRef = useRef<HTMLDivElement>(null);
  const pcStageRef = useRef<HTMLDivElement>(null);
  const pcInnerRef = useRef<HTMLDivElement>(null);

  const tierWrapperRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pillSlotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const tierPillRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const animRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // PC SVG refs
  const pcSvgRef = useRef<SVGSVGElement | null>(null);
  const pcBranchPathRefs = useRef<Record<string, SVGPathElement | null>>({});
  const pcTrunkPathRefs = useRef<Record<string, SVGPathElement | null>>({});

  // Tablet spine & bilateral SVG refs
  const tabletTopConnRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const tabletSpineRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const tabletBilateralPathRefs = useRef<Record<string, SVGPathElement | null>>({});
  const tabletBilateralDotRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const tabletOddConnRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const tabletOddTailRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Mobile spine & elbow SVG refs
  const mobileRailRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const mobileElbowPathRefs = useRef<Record<string, SVGPathElement | null>>({});
  const mobileElbowDotRefs = useRef<Record<string, SVGCircleElement | null>>({});

  const geoRef = useRef<{
    mode: BreakpointMode;
    tiers: TierGeo[];
    excessHeight: number;
    scrubRunwayPx: number;
    stickyTop: number;
    leadInPx: number;
  }>({
    mode: "pc",
    tiers: [],
    excessHeight: 0,
    scrubRunwayPx: 1500,
    stickyTop: 104,
    leadInPx: 96,
  });

  const targetURef = useRef<number[]>([]);
  const smoothURef = useRef<number[]>([]);
  const targetPanPRef = useRef<number>(0);
  const smoothPanPRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const appliedHeightsRef = useRef<{ stageH: number; runwayH: number; mode: BreakpointMode }>({
    stageH: 0,
    runwayH: 0,
    mode: "pc",
  });

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<LeadershipMember | null>(null);
  const [activeBreakpoint, setActiveBreakpoint] = useState<BreakpointMode>("pc");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mqLg = window.matchMedia("(min-width: 1024px)");
    const mqSm = window.matchMedia("(min-width: 640px)");
    const sync = () => {
      setActiveBreakpoint(mqLg.matches ? "pc" : mqSm.matches ? "tablet" : "mobile");
    };
    sync();
    mqLg.addEventListener("change", sync);
    mqSm.addEventListener("change", sync);
    return () => {
      mqLg.removeEventListener("change", sync);
      mqSm.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    hoveredIdRef.current = hoveredId;
  }, [hoveredId]);

  // Escape key to close profile modal
  useEffect(() => {
    if (!selectedMember) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedMember(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedMember]);

  // Apply continuous scroll-scrubbed visuals directly to DOM refs (0 React re-renders during scroll)
  const applyVisuals = React.useCallback(
    (uArr: number[], panP: number) => {
      const { mode, tiers: tierGeos, excessHeight } = geoRef.current;
      if (tierGeos.length === 0) return;
      const curHovered = hoveredIdRef.current;

      // Apply smooth vertical camera pan on PC & Tablet when tree height exceeds viewport
      if (mode === "pc" && pcInnerRef.current) {
        const panY = -excessHeight * easeInOutCubic(clamp01(panP));
        pcInnerRef.current.style.transform =
          Math.abs(panY) > 0.1 ? `translate3d(0, ${panY.toFixed(2)}px, 0)` : "translate3d(0, 0, 0)";
      } else if (mode === "tablet" && tabletInnerRef.current) {
        const panY = -excessHeight * easeInOutCubic(clamp01(panP));
        tabletInnerRef.current.style.transform =
          Math.abs(panY) > 0.1 ? `translate3d(0, ${panY.toFixed(2)}px, 0)` : "translate3d(0, 0, 0)";
      }

      for (let t = 0; t < tierGeos.length; t++) {
        const tg = tierGeos[t];
        const tierData = tiers[t];
        if (!tierData) continue;

        const u = clamp01(uArr[t] ?? 0);
        const trunkP = t === 0 ? 1 : clamp01(u / 0.34);
        const pillP = t === 0 ? 1 : clamp01((u - 0.12) / 0.22);
        const distP = t === 0 ? u : clamp01((u - 0.28) / 0.72);

        // Animate Tier Tooltip Pill
        const pillEl = tierPillRefs.current[`${mode}-${t}`];
        if (pillEl) {
          if (t === 0) {
            pillEl.style.opacity = "1";
            pillEl.style.visibility = "visible";
            pillEl.style.transform = "translate3d(0, 0, 0) scale(1)";
            pillEl.style.pointerEvents = "auto";
          } else {
            const pEase = easeInOutCubic(pillP);
            const py = (1 - pEase) * (mode === "mobile" ? -8 : -14);
            const pScale = 0.9 + 0.1 * pEase;
            pillEl.style.opacity = pEase.toFixed(3);
            pillEl.style.visibility = pEase <= 0.004 ? "hidden" : "visible";
            pillEl.style.transform = `translate3d(0, ${py.toFixed(2)}px, 0) scale(${pScale.toFixed(3)})`;
            pillEl.style.pointerEvents = pEase > 0.35 ? "auto" : "none";
          }
        }

        // Tablet inter-tier top connector & lower pill stem
        if (mode === "tablet" && t > 0) {
          const topConn = tabletTopConnRefs.current[t];
          if (topConn) {
            topConn.style.transform = `translateX(-50%) scaleY(${trunkP.toFixed(4)})`;
            topConn.style.opacity = trunkP.toFixed(3);
          }
        }

        const count = tg.cards.length;
        const maxStagger = count > 1 ? 0.24 : 0;

        for (let i = 0; i < count; i++) {
          const cg = tg.cards[i];
          const stagger = count > 1 ? (i / (count - 1)) * maxStagger : 0;
          const localP = clamp01((distP - stagger) / (1 - maxStagger));
          const ease = easeInOutCubic(localP);
          const inv = 1 - ease;

          const tx = (cg.dx + cg.fanX) * inv;
          const ty = (cg.dy + cg.fanY) * inv;
          const sc = 1 - (1 - cg.fanScale) * inv;
          const rot = cg.fanRot * inv;

          const deckBaseOp =
            t === 0
              ? i === 0
                ? 1
                : Math.max(0.74, 1 - i * 0.075)
              : pillP * (i === 0 ? 1 : Math.max(0.7, 1 - i * 0.08));
          const opacity = deckBaseOp + (1 - deckBaseOp) * ease;
          const isCardHovered = curHovered === cg.id;
          const isCardDimmed = curHovered !== null && !isCardHovered && mode !== "mobile";
          const finalOp = isCardDimmed ? opacity * 0.8 : opacity;

          const animEl = animRefs.current[`${mode}-${cg.id}`];
          if (animEl) {
            animEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
            animEl.style.opacity = finalOp.toFixed(3);
            animEl.style.visibility = finalOp <= 0.004 ? "hidden" : "visible";
            animEl.style.zIndex = isCardHovered ? "50" : String(40 - i);
            animEl.style.pointerEvents =
              (t === 0 || pillP > 0.45) && (i === 0 || ease > 0.35) ? "auto" : "none";
          }

          const liveCx = cg.slot.cx + tx;
          const liveTop = cg.slot.top + ty;

          // PC Canopy Branch (Tooltip Pill bottom nib -> live card top)
          if (mode === "pc") {
            const pathEl = pcBranchPathRefs.current[`branch-${t}-${cg.id}`];
            if (pathEl) {
              const startX = tg.pill.cx;
              const startY = tg.pill.bottom + 3;
              const endX = liveCx;
              const endY = liveTop;
              const midY = startY + (endY - startY) * 0.52;
              const d = `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${startX.toFixed(1)} ${midY.toFixed(1)}, ${endX.toFixed(1)} ${midY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
              pathEl.setAttribute("d", d);

              const branchP = clamp01(distP * 1.15 - stagger * 0.5);
              pathEl.style.strokeDashoffset = (1 - branchP).toFixed(4);
              const baseOp = isCardDimmed ? 0.38 : isCardHovered ? 0.96 : 0.82;
              pathEl.style.opacity = (branchP * baseOp).toFixed(3);
            }
          }

          // Tablet Bilateral Branch
          if (mode === "tablet") {
            const branchP = clamp01(distP * 1.18 - stagger * 0.55);
            const bPath = tabletBilateralPathRefs.current[`${t}-${cg.id}`];
            if (bPath) {
              bPath.style.strokeDashoffset = (1 - branchP).toFixed(4);
              bPath.style.opacity = (branchP * (isCardDimmed ? 0.38 : 0.9)).toFixed(3);
            }
            const bDot = tabletBilateralDotRefs.current[`${t}-${cg.id}`];
            if (bDot) {
              bDot.style.opacity = clamp01((branchP - 0.55) / 0.45).toFixed(3);
            }
          }

          // Mobile Left-Spine Rail & Curved Elbow
          if (mode === "mobile") {
            const branchP = clamp01(distP * 1.18 - stagger * 0.55);
            const rail = mobileRailRefs.current[`${t}-${cg.id}`];
            if (rail) {
              rail.style.transform = `scaleY(${branchP.toFixed(4)})`;
              rail.style.opacity = (branchP * 0.85).toFixed(3);
            }
            const elbow = mobileElbowPathRefs.current[`${t}-${cg.id}`];
            if (elbow) {
              elbow.style.strokeDashoffset = (1 - branchP).toFixed(4);
              elbow.style.opacity = (branchP * 0.95).toFixed(3);
            }
            const dot = mobileElbowDotRefs.current[`${t}-${cg.id}`];
            if (dot) {
              dot.style.opacity = clamp01((branchP - 0.5) / 0.5).toFixed(3);
            }
          }
        }

        // Tablet row spine segments & odd trailing connectors
        if (mode === "tablet") {
          const pairCount = Math.floor(count / 2);
          for (let pIdx = 0; pIdx < pairCount; pIdx++) {
            const rowStagger = count > 1 ? ((pIdx * 2) / (count - 1)) * maxStagger : 0;
            const rowP = clamp01(distP * 1.15 - rowStagger * 0.45);
            const spineEl = tabletSpineRefs.current[`${t}-${pIdx}`];
            if (spineEl) {
              spineEl.style.transform = `translateX(-50%) scaleY(${rowP.toFixed(4)})`;
              spineEl.style.opacity = rowP.toFixed(3);
            }
          }
          const oddConn = tabletOddConnRefs.current[t];
          if (oddConn) {
            const oddP = clamp01(distP * 1.1 - 0.15);
            oddConn.style.transform = `translateX(-50%) scaleY(${oddP.toFixed(4)})`;
            oddConn.style.opacity = oddP.toFixed(3);
          }
          const oddTail = tabletOddTailRefs.current[t];
          if (oddTail) {
            const tailP = clamp01((distP - 0.5) / 0.5);
            oddTail.style.transform = `scaleY(${tailP.toFixed(4)})`;
            oddTail.style.opacity = tailP.toFixed(3);
          }
        }

        // PC Collector Trunk Paths from Tier t-1 bottom-row cards -> Tier t Tooltip Pill top
        if (mode === "pc" && t > 0) {
          const prevTierGeo = tierGeos[t - 1];
          const prevCards = prevTierGeo?.cards || [];
          const maxBottom =
            prevCards.length > 0 ? Math.max(...prevCards.map((c) => c.slot.bottom)) : 0;
          const bottomRowIds = new Set(
            prevCards
              .filter((c) => Math.abs(c.slot.bottom - maxBottom) < 28)
              .map((c) => c.id)
          );

          for (const parentCard of prevCards) {
            const trunkPath = pcTrunkPathRefs.current[`trunk-${t}-${parentCard.id}`];
            if (!trunkPath) continue;

            if (!bottomRowIds.has(parentCard.id)) {
              trunkPath.style.opacity = "0";
              continue;
            }

            const prevU = clamp01(uArr[t - 1] ?? 0);
            const prevDistP = t - 1 === 0 ? prevU : clamp01((prevU - 0.28) / 0.72);
            const pCount = prevCards.length;
            const pMaxStag = pCount > 1 ? 0.24 : 0;
            const pStag = pCount > 1 ? (parentCard.mIdx / (pCount - 1)) * pMaxStag : 0;
            const pEase = easeInOutCubic(clamp01((prevDistP - pStag) / (1 - pMaxStag)));
            const pInv = 1 - pEase;
            const pTx = (parentCard.dx + parentCard.fanX) * pInv;
            const pTy = (parentCard.dy + parentCard.fanY) * pInv;
            const pSc = 1 - (1 - parentCard.fanScale) * pInv;

            const px = parentCard.slot.cx + pTx;
            const py = parentCard.slot.top + pTy + parentCard.slot.height * pSc;
            const pillCx = tg.pill.cx;
            const pillTop = tg.pill.top - 2;
            const midY = py + (pillTop - py) * 0.55;

            const d = `M ${px.toFixed(1)} ${py.toFixed(1)} C ${px.toFixed(1)} ${midY.toFixed(1)}, ${pillCx.toFixed(1)} ${midY.toFixed(1)}, ${pillCx.toFixed(1)} ${pillTop.toFixed(1)}`;
            trunkPath.setAttribute("d", d);
            trunkPath.style.strokeDashoffset = (1 - trunkP).toFixed(4);
            trunkPath.style.opacity = (trunkP * 0.76).toFixed(3);
          }
        }
      }
    },
    [tiers]
  );

  // Measure un-transformed layout geometry & configure sticky runway on PC/Tablet
  const measureGeometry = React.useCallback(() => {
    if (typeof window === "undefined") return;

    const pcVis = (pcRunwayRef.current?.offsetWidth ?? 0) > 0;
    const tabVis = !pcVis && (tabletRunwayRef.current?.offsetWidth ?? 0) > 0;
    const mode: BreakpointMode = pcVis ? "pc" : tabVis ? "tablet" : "mobile";

    const innerEl =
      mode === "pc"
        ? pcInnerRef.current
        : mode === "tablet"
        ? tabletInnerRef.current
        : mobileRootRef.current;

    if (!innerEl) return;
    const innerRect = innerEl.getBoundingClientRect();
    if (innerRect.width === 0) return;

    const vh = window.innerHeight || 800;
    const scrollY = window.scrollY;
    const stickyTop = mode === "pc" ? 104 : 96;
    const leadInPx = mode === "pc" ? 96 : 84;
    let excessHeight = 0;
    let scrubRunwayPx = 0;

    if (mode === "pc" || mode === "tablet") {
      const naturalTreeHeight = Math.ceil(innerEl.offsetHeight || innerRect.height || 600);
      const availVh = Math.max(420, vh - stickyTop - 24);
      excessHeight = Math.max(0, naturalTreeHeight - availVh);
      const stageHeight = Math.min(naturalTreeHeight, availVh);
      scrubRunwayPx = tiers.length * (mode === "pc" ? 500 : 420);
      const runwayHeight = stageHeight + scrubRunwayPx;

      const stageEl = mode === "pc" ? pcStageRef.current : tabletStageRef.current;
      const runwayEl = mode === "pc" ? pcRunwayRef.current : tabletRunwayRef.current;

      const prev = appliedHeightsRef.current;
      if (
        prev.mode !== mode ||
        Math.abs(prev.stageH - stageHeight) > 1 ||
        Math.abs(prev.runwayH - runwayHeight) > 1
      ) {
        if (stageEl) stageEl.style.height = `${stageHeight}px`;
        if (runwayEl) runwayEl.style.height = `${runwayHeight}px`;
        appliedHeightsRef.current = { stageH: stageHeight, runwayH: runwayHeight, mode };
      }

      if (mode === "pc" && pcSvgRef.current) {
        pcSvgRef.current.setAttribute("width", String(innerRect.width));
        pcSvgRef.current.setAttribute("height", String(naturalTreeHeight));
        pcSvgRef.current.setAttribute("viewBox", `0 0 ${innerRect.width} ${naturalTreeHeight}`);
      }
    }

    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const measuredTiers: TierGeo[] = [];

    for (let t = 0; t < tiers.length; t++) {
      const tier = tiers[t];
      const tierEl = tierWrapperRefs.current[`${mode}-${t}`];
      const pillSlotEl = pillSlotRefs.current[`${mode}-${t}`];
      if (!tierEl || !pillSlotEl) continue;

      const tierRect = tierEl.getBoundingClientRect();
      const pillRect = pillSlotEl.getBoundingClientRect();

      const pillBox: BoxRect = {
        cx: pillRect.left - innerRect.left + pillRect.width / 2,
        top: pillRect.top - innerRect.top,
        bottom: pillRect.bottom - innerRect.top,
        width: pillRect.width,
        height: pillRect.height,
      };

      const rawSlots: Array<{ id: string; mIdx: number; slot: BoxRect }> = [];
      for (let mIdx = 0; mIdx < tier.members.length; mIdx++) {
        const member = tier.members[mIdx];
        const slotEl = slotRefs.current[`${mode}-${member.id}`];
        if (!slotEl) continue;
        const sRect = slotEl.getBoundingClientRect();
        rawSlots.push({
          id: member.id,
          mIdx,
          slot: {
            cx: sRect.left - innerRect.left + sRect.width / 2,
            top: sRect.top - innerRect.top,
            bottom: sRect.bottom - innerRect.top,
            width: sRect.width,
            height: sRect.height,
          },
        });
      }

      if (rawSlots.length === 0) continue;

      const stackAnchorCx = mode === "mobile" ? rawSlots[0].slot.cx : innerRect.width / 2;
      const stackAnchorTop = Math.min(...rawSlots.map((s) => s.slot.top));
      const count = rawSlots.length;
      const mid = (count - 1) / 2;

      const cards: CardGeo[] = rawSlots.map(({ id, mIdx, slot }) => {
        const dx = stackAnchorCx - slot.cx;
        const dy = stackAnchorTop - slot.top;
        const fanX =
          mode === "mobile"
            ? Math.min(mIdx, 5) * 3.5
            : (mIdx - mid) * (count > 6 ? 5 : 9);
        const fanY =
          mode === "mobile"
            ? Math.min(mIdx, 5) * 5
            : Math.min(mIdx, 6) * 5;
        const fanRot =
          mode === "mobile"
            ? Math.min(mIdx, 5) * 1.1
            : (mIdx - mid) * (count > 6 ? 1.2 : 2.2);
        const fanScale =
          mode === "mobile"
            ? Math.max(0.88, 1 - mIdx * 0.022)
            : Math.max(0.86, 1 - mIdx * 0.026);

        return {
          id,
          mIdx,
          slot,
          dx,
          dy,
          fanX,
          fanY,
          fanRot,
          fanScale,
        };
      });

      const tierDocTop = tierRect.top + scrollY;
      const tierHeight = tierRect.height;

      let rawStart = 0;
      let rawEnd = 0;
      if (mode === "mobile") {
        if (t === 0) {
          rawStart = Math.max(14, tierDocTop - vh * 0.8);
          rawEnd = rawStart + Math.max(210, tierHeight * 0.72);
        } else {
          const prevEnd = measuredTiers[t - 1]?.endY ?? 240;
          rawStart = Math.max(prevEnd - 24, tierDocTop - vh * 0.82);
          rawEnd = rawStart + Math.max(230, tierHeight * 0.76 + 80);
        }
      }

      measuredTiers.push({
        tIdx: t,
        tierDocTop,
        tierHeight,
        pill: pillBox,
        cards,
        startY: rawStart,
        endY: rawEnd,
      });
    }

    // Mobile bottom-of-page safety clamp
    if (mode === "mobile" && measuredTiers.length > 0) {
      const usableMax = Math.max(72, maxScroll - 32);
      const lastEnd = measuredTiers[measuredTiers.length - 1].endY;
      if (lastEnd > usableMax) {
        const firstStart = measuredTiers[0].startY;
        const clampedFirstStart = Math.min(firstStart, usableMax * 0.1);
        const totalSpan = Math.max(1, lastEnd - firstStart);
        const targetSpan = Math.max(40, usableMax - clampedFirstStart);
        for (const tg of measuredTiers) {
          tg.startY = clampedFirstStart + ((tg.startY - firstStart) / totalSpan) * targetSpan;
          tg.endY = clampedFirstStart + ((tg.endY - firstStart) / totalSpan) * targetSpan;
        }
      }
    }

    geoRef.current = {
      mode,
      tiers: measuredTiers,
      excessHeight,
      scrubRunwayPx,
      stickyTop,
      leadInPx,
    };
  }, [tiers]);

  // Continuous critically-damped scroll loop (halts immediately when scrolling stops; reverses identically on scroll up)
  useLayoutEffect(() => {
    if (typeof window === "undefined") return;

    const computeTargets = () => {
      const { mode, tiers: tierGeos, scrubRunwayPx, stickyTop, leadInPx } = geoRef.current;
      const n = tierGeos.length;
      if (n === 0) return;

      if (mode === "pc" || mode === "tablet") {
        const runwayEl = mode === "pc" ? pcRunwayRef.current : tabletRunwayRef.current;
        if (!runwayEl) return;

        const rRect = runwayEl.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const scrollY = window.scrollY;
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
        const runwayDocTop = rRect.top + scrollY;
        const pStartScrollY = Math.max(0, runwayDocTop - (stickyTop + leadInPx));
        const maxAvailableSpan = Math.max(320, maxScroll - pStartScrollY - 20);
        const effectiveSpan = Math.min(scrubRunwayPx + leadInPx, maxAvailableSpan);

        const scrolledInto = (stickyTop + leadInPx) - rRect.top;
        const P = clamp01(scrolledInto / Math.max(1, effectiveSpan));

        if (n === 1) {
          targetURef.current = [P];
          targetPanPRef.current = P;
        } else if (n === 2) {
          targetURef.current = [clamp01(P / 0.5), clamp01((P - 0.46) / 0.54)];
          targetPanPRef.current = clamp01((P - 0.35) / 0.55);
        } else {
          const nextU: number[] = [];
          nextU.push(clamp01(P / 0.3));
          nextU.push(clamp01((P - 0.28) / 0.4));
          for (let i = 2; i < n; i++) {
            const segStart = 0.66 + ((i - 2) / Math.max(1, n - 2)) * 0.1;
            nextU.push(clamp01((P - segStart) / Math.max(0.15, 1 - segStart)));
          }
          targetURef.current = nextU;
          targetPanPRef.current = clamp01((P - 0.3) / 0.58);
        }
        return;
      }

      // Mobile (< sm): direct document scroll windows
      const y = window.scrollY;
      targetURef.current = tierGeos.map((tg) => {
        const span = Math.max(1, tg.endY - tg.startY);
        return clamp01((y - tg.startY) / span);
      });
      targetPanPRef.current = 0;
    };

    measureGeometry();
    computeTargets();
    smoothURef.current = [...targetURef.current];
    smoothPanPRef.current = targetPanPRef.current;
    applyVisuals(smoothURef.current, smoothPanPRef.current);

    let lastTs = 0;
    const tick = (now: number) => {
      if (!lastTs) lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const alpha = 1 - Math.exp(-22 * dt);
      const targets = targetURef.current;
      const smooths = smoothURef.current;
      let anyMoving = false;

      for (let i = 0; i < targets.length; i++) {
        const tVal = targets[i] ?? 0;
        const sVal = smooths[i] ?? tVal;
        const diff = tVal - sVal;
        if (Math.abs(diff) > 0.0008) {
          smooths[i] = sVal + diff * alpha;
          anyMoving = true;
        } else {
          smooths[i] = tVal;
        }
      }

      const panDiff = targetPanPRef.current - smoothPanPRef.current;
      if (Math.abs(panDiff) > 0.0008) {
        smoothPanPRef.current += panDiff * alpha;
        anyMoving = true;
      } else {
        smoothPanPRef.current = targetPanPRef.current;
      }

      applyVisuals(smooths, smoothPanPRef.current);

      if (anyMoving) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        lastTs = 0;
      }
    };

    const onScroll = () => {
      computeTargets();
      if (rafRef.current === null) {
        lastTs = 0;
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      measureGeometry();
      computeTargets();
      smoothURef.current = [...targetURef.current];
      smoothPanPRef.current = targetPanPRef.current;
      applyVisuals(smoothURef.current, smoothPanPRef.current);
    };

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    if (ro) {
      if (pcInnerRef.current) ro.observe(pcInnerRef.current);
      if (tabletInnerRef.current) ro.observe(tabletInnerRef.current);
      if (mobileRootRef.current) ro.observe(mobileRootRef.current);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("load", onResize, { passive: true });

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      ro?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("load", onResize);
    };
  }, [tiers, activeBreakpoint, measureGeometry, applyVisuals]);

  // Re-apply visuals immediately on hover changes without resetting scroll progress
  useLayoutEffect(() => {
    applyVisuals(smoothURef.current, smoothPanPRef.current);
  }, [hoveredId, applyVisuals]);

  const renderTierTooltipPill = (tier: TierGroup, tIdx: number, mode: BreakpointMode) => {
    return (
      <div
        ref={(el) => {
          pillSlotRefs.current[`${mode}-${tIdx}`] = el;
        }}
        className={`relative z-30 flex flex-col ${
          mode === "mobile" ? "items-start" : "items-center"
        }`}
      >
        <div
          ref={(el) => {
            tierPillRefs.current[`${mode}-${tIdx}`] = el;
          }}
          className={`relative flex flex-col ${
            mode === "mobile" ? "items-start" : "items-center"
          } will-change-transform`}
        >
          <div className="relative inline-flex items-center px-3.5 py-1.5 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#293581] dark:text-[#96CCDE] bg-white/95 dark:bg-[#0B162C]/90 border border-[#4374DA]/30 dark:border-[#96CCDE]/25 backdrop-blur-md shadow-xs">
            <span>{tier.label}</span>
            {mode !== "mobile" && (
              <span
                className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-white dark:bg-[#0B162C] border-r border-b border-[#4374DA]/30 dark:border-[#96CCDE]/25"
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* 1. Mobile Left-Spine Org-Tree (< sm) */}
      {activeBreakpoint === "mobile" && (
        <div ref={mobileRootRef} className="sm:hidden relative px-2 pt-4 pb-12 select-none">
        {tiers.map((tier, tIdx) => {
          const isLastTier = tIdx === tiers.length - 1;

          return (
            <div
              key={`mobile-${tier.key}`}
              ref={(el) => {
                tierWrapperRefs.current[`mobile-${tIdx}`] = el;
              }}
              className="relative"
            >
              {/* Tier Node Header */}
              <div className="flex items-center gap-3 relative z-20">
                <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#293581] to-[#4374DA] flex items-center justify-center shadow-sm border border-white/80 dark:border-white/20 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-white" />
                </div>
                {renderTierTooltipPill(tier, tIdx, "mobile")}
              </div>

              {/* Indented Branch Rows */}
              <div className="relative ml-3 pl-6 pt-3 pb-5 space-y-3">
                {tier.members.map((member, mIdx) => {
                  const isLastMemberInTier = mIdx === tier.members.length - 1;
                  const hideBottomTail = isLastTier && isLastMemberInTier;

                  return (
                    <div
                      key={`mobile-${member.id}`}
                      ref={(el) => {
                        slotRefs.current[`mobile-${member.id}`] = el;
                      }}
                      className="relative"
                    >
                      {/* Continuous Vertical Trunk Rail */}
                      <div
                        ref={(el) => {
                          mobileRailRefs.current[`${tIdx}-${member.id}`] = el;
                        }}
                        style={{ transformOrigin: "top" }}
                        className={`absolute -left-6 w-[2px] bg-gradient-to-b from-[#4374DA]/50 to-[#4374DA]/35 dark:from-[#96CCDE]/40 dark:to-[#96CCDE]/25 ${
                          hideBottomTail ? "-top-3 h-[33px]" : "-top-3 -bottom-3"
                        }`}
                        aria-hidden="true"
                      />

                      {/* Curved Branch Elbow into Card */}
                      <svg
                        width="24"
                        height="26"
                        viewBox="0 0 24 26"
                        className="absolute -left-6 top-0 pointer-events-none overflow-visible text-[#4374DA]/70 dark:text-[#96CCDE]/65"
                        aria-hidden="true"
                      >
                        <path
                          ref={(el) => {
                            mobileElbowPathRefs.current[`${tIdx}-${member.id}`] = el;
                          }}
                          d="M 1 0 C 1 14, 7 20, 22 20"
                          fill="none"
                          pathLength={1}
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          style={{ strokeDasharray: 1 }}
                        />
                        <circle
                          ref={(el) => {
                            mobileElbowDotRefs.current[`${tIdx}-${member.id}`] = el;
                          }}
                          cx="22"
                          cy="20"
                          r="2.6"
                          fill="currentColor"
                        />
                      </svg>

                      <div
                        ref={(el) => {
                          animRefs.current[`mobile-${member.id}`] = el;
                        }}
                        className="will-change-transform"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            haptics.light();
                            setSelectedMember(member);
                          }}
                          className="bds-leadership-card editorial-card rounded-2xl p-3 text-left w-full cursor-pointer focus:outline-none active:scale-[0.985] transition-shadow"
                        >
                          <div className="flex items-start gap-2.5">
                            <LeaderAvatar
                              name={member.name}
                              initials={member.initials}
                              imageUrl={member.imageUrl}
                              className="shrink-0 w-9 h-9 text-xs shadow-sm border border-white/80 dark:border-white/20 mt-0.5"
                            />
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
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        </div>
      )}

      {/* 2. Tablet Sticky Scroll-Scrubbed Bilateral Tree (sm to < lg) */}
      {activeBreakpoint === "tablet" && (
        <div
          ref={tabletRunwayRef}
          className="hidden sm:block lg:hidden relative select-none"
          onMouseLeave={() => setHoveredId(null)}
        >
        <div ref={tabletStageRef} className="sticky top-[96px] overflow-visible">
          <div
            ref={tabletInnerRef}
            className="relative px-4 pt-4 pb-8 overflow-visible will-change-transform"
          >
            {tiers.map((tier, tIdx) => {
              const isLastTier = tIdx === tiers.length - 1;
              const pairs: Array<[LeadershipMember, LeadershipMember]> = [];
              for (let i = 0; i + 1 < tier.members.length; i += 2) {
                pairs.push([tier.members[i], tier.members[i + 1]]);
              }
              const oddMember =
                tier.members.length % 2 === 1 ? tier.members[tier.members.length - 1] : null;

              const renderTabletCard = (member: LeadershipMember) => {
                const isHovered = hoveredId === member.id;

                return (
                  <div
                    ref={(el) => {
                      slotRefs.current[`tablet-${member.id}`] = el;
                    }}
                  >
                    <div
                      ref={(el) => {
                        animRefs.current[`tablet-${member.id}`] = el;
                      }}
                      className="will-change-transform"
                    >
                      <button
                        type="button"
                        onMouseEnter={() => setHoveredId(member.id)}
                        onFocus={() => setHoveredId(member.id)}
                        onBlur={() => setHoveredId(null)}
                        onClick={() => {
                          haptics.light();
                          setSelectedMember(member);
                        }}
                        className={`bds-leadership-card editorial-card group relative rounded-2xl p-3.5 text-left w-full cursor-pointer focus:outline-none transition-shadow duration-200 ${
                          isHovered
                            ? "shadow-xl !bg-white/95 dark:!bg-[#0B162C]/95 border-[#4374DA]/70 dark:border-[#96CCDE]/70"
                            : ""
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <LeaderAvatar
                            name={member.name}
                            initials={member.initials}
                            imageUrl={member.imageUrl}
                            className="shrink-0 w-10 h-10 text-xs shadow-sm border border-white/80 dark:border-white/20 mt-0.5"
                          />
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
                    </div>
                  </div>
                );
              };

              return (
                <div
                  key={`tablet-${tier.key}`}
                  ref={(el) => {
                    tierWrapperRefs.current[`tablet-${tIdx}`] = el;
                  }}
                  className="relative"
                >
                  {/* Centered Tier Pill Node */}
                  <div className="flex justify-center relative z-20 pb-6">
                    {tIdx > 0 && (
                      <div
                        ref={(el) => {
                          tabletTopConnRefs.current[tIdx] = el;
                        }}
                        style={{ transformOrigin: "top" }}
                        className="absolute -top-5 left-1/2 -translate-x-1/2 w-[2px] h-5 bg-[#4374DA]/40 dark:bg-[#96CCDE]/30"
                        aria-hidden="true"
                      />
                    )}
                    {renderTierTooltipPill(tier, tIdx, "tablet")}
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
                        <div className="col-start-1">{renderTabletCard(leftMember)}</div>

                        {/* Center Gutter with Vertical Spine & Bilateral SVG Branches */}
                        <div className="col-start-2 relative self-stretch flex items-center justify-center">
                          <div
                            ref={(el) => {
                              tabletSpineRefs.current[`${tIdx}-${pIdx}`] = el;
                            }}
                            style={{ transformOrigin: "top" }}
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
                              ref={(el) => {
                                tabletBilateralPathRefs.current[`${tIdx}-${leftMember.id}`] = el;
                              }}
                              d="M 28 6 C 28 22, 16 22, 2 22"
                              fill="none"
                              pathLength={1}
                              stroke={leftHighlighted ? "#4374DA" : "currentColor"}
                              strokeWidth={leftHighlighted ? 2.4 : 1.6}
                              strokeLinecap="round"
                              style={{ strokeDasharray: 1 }}
                              className={
                                leftHighlighted
                                  ? "text-[#4374DA] dark:text-[#96CCDE]"
                                  : "text-[#4374DA]/45 dark:text-[#96CCDE]/35"
                              }
                            />
                            <path
                              ref={(el) => {
                                tabletBilateralPathRefs.current[`${tIdx}-${rightMember.id}`] = el;
                              }}
                              d="M 28 6 C 28 22, 40 22, 54 22"
                              fill="none"
                              pathLength={1}
                              stroke={rightHighlighted ? "#4374DA" : "currentColor"}
                              strokeWidth={rightHighlighted ? 2.4 : 1.6}
                              strokeLinecap="round"
                              style={{ strokeDasharray: 1 }}
                              className={
                                rightHighlighted
                                  ? "text-[#4374DA] dark:text-[#96CCDE]"
                                  : "text-[#4374DA]/45 dark:text-[#96CCDE]/35"
                              }
                            />
                            <circle
                              ref={(el) => {
                                tabletBilateralDotRefs.current[`${tIdx}-${leftMember.id}`] = el;
                              }}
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
                              ref={(el) => {
                                tabletBilateralDotRefs.current[`${tIdx}-${rightMember.id}`] = el;
                              }}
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

                        <div className="col-start-3">{renderTabletCard(rightMember)}</div>
                      </div>
                    );
                  })}

                  {/* Odd Trailing Member Centered on Spine */}
                  {oddMember && (
                    <div className="flex flex-col items-center relative pt-4 pb-5">
                      <div
                        ref={(el) => {
                          tabletOddConnRefs.current[tIdx] = el;
                        }}
                        style={{ transformOrigin: "top" }}
                        className="absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-4 bg-[#4374DA]/45 dark:bg-[#96CCDE]/35"
                        aria-hidden="true"
                      />
                      <div className="w-[calc(50%-28px)] min-w-[240px]">
                        {renderTabletCard(oddMember)}
                      </div>
                      {!isLastTier && (
                        <div
                          ref={(el) => {
                            tabletOddTailRefs.current[tIdx] = el;
                          }}
                          style={{ transformOrigin: "top" }}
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
        </div>
        </div>
      )}

      {/* 3. PC Sticky Scroll-Scrubbed Canopy Tree (>= lg) */}
      {activeBreakpoint === "pc" && (
        <div
          ref={pcRunwayRef}
          className="hidden lg:block relative select-none"
          onMouseLeave={() => setHoveredId(null)}
        >
        <div ref={pcStageRef} className="sticky top-[104px] overflow-visible">
          <div
            ref={pcInnerRef}
            className="relative px-2 sm:px-4 lg:px-6 pt-4 pb-8 overflow-visible will-change-transform"
          >
            {/* Dynamic Live-Scrubbed SVG Branch Connectors */}
            <svg
              ref={pcSvgRef}
              className="absolute inset-0 pointer-events-none z-0 overflow-visible"
              aria-hidden="true"
            >
              {/* Collector Trunks between Tiers */}
              {tiers.map((tier, tIdx) => {
                if (tIdx === 0) return null;
                const prevTier = tiers[tIdx - 1];
                return prevTier.members.map((parentMember) => (
                  <path
                    key={`trunk-${tIdx}-${parentMember.id}`}
                    ref={(el) => {
                      pcTrunkPathRefs.current[`trunk-${tIdx}-${parentMember.id}`] = el;
                    }}
                    d=""
                    fill="none"
                    pathLength={1}
                    stroke="currentColor"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    className="text-[#4374DA]/45 dark:text-[#96CCDE]/30"
                    style={{ strokeDasharray: 1 }}
                  />
                ));
              })}

              {/* Expanding Canopy Branches from Tooltip Pill to Tier Cards */}
              {tiers.map((tier, tIdx) =>
                tier.members.map((member) => {
                  const isHighlighted = hoveredId === member.id;
                  return (
                    <path
                      key={`branch-${tIdx}-${member.id}`}
                      ref={(el) => {
                        pcBranchPathRefs.current[`branch-${tIdx}-${member.id}`] = el;
                      }}
                      d=""
                      fill="none"
                      pathLength={1}
                      stroke={isHighlighted ? "#4374DA" : "currentColor"}
                      strokeWidth={isHighlighted ? 2.4 : 1.6}
                      strokeLinecap="round"
                      className={
                        isHighlighted
                          ? "text-[#4374DA] dark:text-[#96CCDE]"
                          : "text-[#4374DA]/40 dark:text-[#96CCDE]/25"
                      }
                      style={{ strokeDasharray: 1 }}
                    />
                  );
                })
              )}
            </svg>

            {/* Hierarchical Tier Rows */}
            <div className="relative z-10 space-y-16 lg:space-y-20">
              {tiers.map((tier, tIdx) => {
                const isPresidential = tier.key === "presidential";
                const isDirectorate = tier.key === "directorate";

                return (
                  <div
                    key={tier.key}
                    ref={(el) => {
                      tierWrapperRefs.current[`pc-${tIdx}`] = el;
                    }}
                    className="space-y-8 lg:space-y-10"
                  >
                    <div className="flex items-center justify-center">
                      {renderTierTooltipPill(tier, tIdx, "pc")}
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
                      {tier.members.map((member) => {
                        const isHovered = hoveredId === member.id;

                        return (
                          <div
                            key={member.id}
                            ref={(el) => {
                              slotRefs.current[`pc-${member.id}`] = el;
                            }}
                            className={isDirectorate ? "w-full sm:w-[240px] lg:w-[258px]" : "w-full"}
                          >
                            <div
                              ref={(el) => {
                                animRefs.current[`pc-${member.id}`] = el;
                              }}
                              className="will-change-transform"
                            >
                              <button
                                type="button"
                                onMouseEnter={() => setHoveredId(member.id)}
                                onFocus={() => setHoveredId(member.id)}
                                onBlur={() => setHoveredId(null)}
                                onClick={() => {
                                  haptics.light();
                                  setSelectedMember(member);
                                }}
                                className={`bds-leadership-card editorial-card group relative rounded-2xl p-3.5 text-left w-full cursor-pointer focus:outline-none transition-shadow duration-200 ${
                                  isHovered
                                    ? "shadow-xl !bg-white/95 dark:!bg-[#0B162C]/95 border-[#4374DA]/70 dark:border-[#96CCDE]/70"
                                    : ""
                                }`}
                              >
                                <div className="flex items-start gap-2.5 sm:gap-3">
                                  <LeaderAvatar
                                    name={member.name}
                                    initials={member.initials}
                                    imageUrl={member.imageUrl}
                                    className={`shrink-0 shadow-sm border border-white/80 dark:border-white/20 mt-0.5 ${
                                      isPresidential
                                        ? "w-11 h-11 text-xs sm:text-sm"
                                        : "w-9 h-9 sm:w-10 sm:h-10 text-xs"
                                    }`}
                                  />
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
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </div>
      )}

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
                <LeaderAvatar
                  name={selectedMember.name}
                  initials={selectedMember.initials}
                  imageUrl={selectedMember.imageUrl}
                  className="w-20 h-20 text-lg shadow-md border-2 border-white dark:border-white/20"
                />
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
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
