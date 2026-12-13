"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  ArrowLeft,
  Eye,
  Copy,
  Trash2,
  Edit3,
  CheckCircle2,
  FileText,
  Globe,
  FileEdit,
  Link2,
  SlidersHorizontal,
  ChevronDown,
  Check,
} from "lucide-react";
import { haptics } from "@/lib/haptics";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import PreRegisterModal from "@/components/PreRegisterModal";
import { useCMS } from "@/context/CMSContext";
import {
  EventFormPhase,
  TournamentFormDocument,
  createBlankTournamentForm,
  createDefaultPreRegForm,
  createDefaultSlotConfirmationForm,
  createDefaultAdjudicatorForm,
} from "@/content/siteContent";
import { AdminExpandableSearch, AdminViewsBar } from "../components/AdminPolish";
import PreRegFormBuilder from "./PreRegFormBuilder";
import { TrashSection } from "./TrashManager";

interface FormBuilderHubProps {
  notify: (msg: string) => void;
}

const KIND_LABELS: Record<EventFormPhase, string> = {
  pre_registration: "Pre-Registration",
  slot_confirmation: "Slot Confirmation",
  adjudicator: "Adjudicator",
  custom: "Custom",
};

function buildFormLink(formId: string): string {
  const path = `/events?form=${encodeURIComponent(formId)}`;
  if (typeof window === "undefined") return path;
  const { protocol, hostname, port } = window.location;
  const publicHost = hostname.replace(/^(desk|admin|executive)\./i, "");
  const portPart = port ? `:${port}` : "";
  return `${protocol}//${publicHost}${portPart}${path}`;
}

const TEMPLATE_CARDS: {
  id: string;
  title: string;
  subtitle: string;
  kind: EventFormPhase;
  accent: string;
  isBlank?: boolean;
  build: () => ReturnType<typeof createBlankTournamentForm>;
}[] = [
  {
    id: "tpl-blank",
    title: "Blank Form",
    subtitle: "Start from scratch",
    kind: "custom",
    accent: "#4374DA",
    isBlank: true,
    build: createBlankTournamentForm,
  },
  {
    id: "tpl-prereg",
    title: "Pre-Registration Form",
    subtitle: "3v3 Team & Speakers",
    kind: "pre_registration",
    accent: "#4374DA",
    build: () => createDefaultPreRegForm(),
  },
  {
    id: "tpl-slot",
    title: "Slot Confirmation & Payment",
    subtitle: "bKash / Nagad / Receipt",
    kind: "slot_confirmation",
    accent: "#059669",
    build: () => createDefaultSlotConfirmationForm(),
  },
  {
    id: "tpl-adj",
    title: "Adjudicator Information Form",
    subtitle: "CA / DCA / Invited / IA",
    kind: "adjudicator",
    accent: "#4F46E5",
    build: () => createDefaultAdjudicatorForm(),
  },
];

const TEMPLATE_FAN_SLOTS = [
  { tx: 0, ty: 0, rz: 0, scale: 1, blur: 0, opacity: 1 },
  { tx: 14, ty: -5, rz: 2.8, scale: 0.945, blur: 0.6, opacity: 0.9 },
  { tx: 26, ty: -9, rz: 5.2, scale: 0.89, blur: 1.3, opacity: 0.76 },
];

export function FormBuilderHub({ notify }: FormBuilderHubProps) {
  const cms = useCMS();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewTab, setViewTab] = useState<"all" | "published" | "draft" | "trash">("all");
  const [kindFilter, setKindFilter] = useState<EventFormPhase | "all">("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!filterOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [filterOpen]);
  const [search, setSearch] = useState("");
  const [previewDoc, setPreviewDoc] = useState<TournamentFormDocument | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [stackIdx, setStackIdx] = useState(0);
  const [isStackDragging, setIsStackDragging] = useState(false);
  const [stackFlip, setStackFlip] = useState<{ phase: "out" | "tuck"; dir: -1 | 1 } | null>(null);
  const stackDownRef = React.useRef(false);
  const stackLockedRef = React.useRef<"x" | "y" | null>(null);
  const stackStartRef = React.useRef({ x: 0, y: 0, t: 0 });
  const stackDragValRef = React.useRef({ x: 0, y: 0 });
  const stackRafRef = React.useRef<number | null>(null);
  const stackSuppressClickRef = React.useRef(false);
  const stackTopCardRef = React.useRef<HTMLDivElement | null>(null);
  const stackNextCardRef = React.useRef<HTMLDivElement | null>(null);
  const stackTemplates = useMemo(() => TEMPLATE_CARDS.filter((t) => !t.isBlank), []);

  const triggerStackStep = (dir: -1 | 1) => {
    if (stackFlip || stackTemplates.length <= 1) return;
    if (dir === -1) haptics.medium();
    else haptics.light();
    setStackFlip({ phase: "out", dir });
    window.setTimeout(() => {
      setStackFlip({ phase: "tuck", dir });
      window.setTimeout(() => {
        setStackIdx((prev) => (prev + 1) % stackTemplates.length);
        setStackFlip(null);
        stackDragValRef.current = { x: 0, y: 0 };
      }, 220);
    }, 200);
  };

  const applyStackDragFrame = () => {
    stackRafRef.current = null;
    const { x: dx, y: dy } = stackDragValRef.current;
    const progress = Math.min(1, Math.abs(dx) / 130);
    if (stackTopCardRef.current) {
      const yaw = Math.max(-14, Math.min(14, dx * 0.045));
      const scale = 1 + progress * 0.05;
      stackTopCardRef.current.style.transform = `translate3d(${dx}px, ${dy * 0.35}px, 0) rotateZ(${dx * 0.045}deg) rotateY(${yaw}deg) scale(${scale.toFixed(4)})`;
    }
    if (stackNextCardRef.current) {
      const s = TEMPLATE_FAN_SLOTS[1];
      const t = 1 - progress;
      stackNextCardRef.current.style.transform = `translate3d(${(s.tx * t).toFixed(1)}px, ${(s.ty * t).toFixed(1)}px, 0) rotateZ(${(s.rz * t).toFixed(2)}deg) scale(${(1 - (1 - s.scale) * t).toFixed(4)})`;
      stackNextCardRef.current.style.opacity = String(s.opacity + (1 - s.opacity) * progress);
    }
  };

  const resetStackDomTransforms = () => {
    if (stackRafRef.current !== null) {
      cancelAnimationFrame(stackRafRef.current);
      stackRafRef.current = null;
    }
    stackDragValRef.current = { x: 0, y: 0 };
    if (stackTopCardRef.current) {
      stackTopCardRef.current.style.transform = "translate3d(0, 0, 0) rotateZ(0deg) rotateY(0deg) scale(1)";
    }
    if (stackNextCardRef.current) {
      const s = TEMPLATE_FAN_SLOTS[1];
      stackNextCardRef.current.style.transform = `translate3d(${s.tx}px, ${s.ty}px, 0) rotateZ(${s.rz}deg) scale(${s.scale})`;
      stackNextCardRef.current.style.opacity = String(s.opacity);
    }
  };

  const onStackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stackFlip || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    stackDownRef.current = true;
    stackLockedRef.current = null;
    stackDragValRef.current = { x: 0, y: 0 };
    stackStartRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  const onStackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stackFlip || !stackDownRef.current) return;
    const dx = e.clientX - stackStartRef.current.x;
    const dy = e.clientY - stackStartRef.current.y;
    if (!stackLockedRef.current) {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 0.6) {
        stackLockedRef.current = "x";
        setIsStackDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      } else if (Math.abs(dy) > 12) {
        stackLockedRef.current = "y";
        stackDownRef.current = false;
        return;
      }
    }
    if (stackLockedRef.current === "x") {
      stackDragValRef.current = { x: dx, y: dy };
      if (stackRafRef.current === null) {
        stackRafRef.current = requestAnimationFrame(applyStackDragFrame);
      }
    }
  };

  const onStackPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stackDownRef.current) return;
    stackDownRef.current = false;
    if (stackLockedRef.current === "x") {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      const dx = e.clientX - stackStartRef.current.x;
      const dt = Math.max(1, performance.now() - stackStartRef.current.t);
      const velocity = Math.abs(dx) / dt;
      setIsStackDragging(false);
      stackLockedRef.current = null;
      stackSuppressClickRef.current = true;
      window.setTimeout(() => {
        stackSuppressClickRef.current = false;
      }, 150);

      if (Math.abs(dx) > 48 || (Math.abs(dx) > 20 && velocity > 0.3)) {
        triggerStackStep(dx > 0 ? 1 : -1);
      } else {
        resetStackDomTransforms();
      }
    } else {
      setIsStackDragging(false);
      stackLockedRef.current = null;
    }
  };

  const editingForm = useMemo(
    () => cms.tournamentForms.find((f) => f.id === editingId) || null,
    [cms.tournamentForms, editingId]
  );

  // Map formId -> connected BDS tournaments
  const connectionsByFormId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const t of cms.tournaments) {
      const ids = new Set<string>();
      if (t.activeFormId) ids.add(t.activeFormId);
      if (Array.isArray(t.attachedFormIds)) {
        for (const aid of t.attachedFormIds) {
          if (aid) ids.add(aid);
        }
      }
      for (const fid of ids) {
        const list = map.get(fid) || [];
        list.push(t.title);
        map.set(fid, list);
      }
    }
    return map;
  }, [cms.tournaments]);

  const counts = useMemo(() => {
    const all = cms.tournamentForms.length;
    const published = cms.tournamentForms.filter((f) => f.status === "published").length;
    const draft = cms.tournamentForms.filter((f) => f.status === "draft").length;
    const trash = cms.trash.filter((t) => t.entityType === "tournamentForm").length;
    return { all, published, draft, trash };
  }, [cms.tournamentForms, cms.trash]);

  const filteredForms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cms.tournamentForms.filter((f) => {
      if (viewTab === "published" && f.status !== "published") return false;
      if (viewTab === "draft" && f.status !== "draft") return false;
      if (kindFilter !== "all" && f.kind !== kindFilter) return false;
      if (q) {
        const hay = `${f.name} ${f.config.title} ${KIND_LABELS[f.kind]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cms.tournamentForms, viewTab, kindFilter, search]);

  const handleCreateFromTemplate = async (tpl: (typeof TEMPLATE_CARDS)[number]) => {
    const config = tpl.build();
    const created = cms.addTournamentForm({
      name: tpl.isBlank ? "Untitled Form" : tpl.title,
      kind: tpl.kind,
      status: "draft",
      config,
    });
    setEditingId(created.id);
    setIsSaving(true);
    const res = await cms.flushPushNow();
    setIsSaving(false);
    if (res.success) {
      notify(`Created "${created.name}" as a draft.`);
    } else {
      notify(res.error || "Created locally, but could not save to server. Please retry.");
    }
  };

  if (editingForm) {
    const connectedTo = connectionsByFormId.get(editingForm.id) || [];
    const isPublished = editingForm.status === "published";

    return (
      <div className="wp-wrap">
        {/* Sticky Editor Toolbar */}
        <div
          className="sticky top-2 z-20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 rounded-2xl border border-[var(--wp-line)] bg-[var(--wp-card)] shadow-sm"
        >
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <button
              type="button"
              className="wp-btn"
              disabled={isSaving}
              onClick={async () => {
                setIsSaving(true);
                const res = await cms.flushPushNow();
                setIsSaving(false);
                if (!res.success) {
                  notify(res.error || "Could not save form to server. Please retry.");
                  return;
                }
                setEditingId(null);
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Forms</span>
            </button>

            <input
              type="text"
              aria-label="Form name"
              value={editingForm.config.title || editingForm.name}
              onChange={(e) => {
                const nextVal = e.target.value;
                cms.updateTournamentForm(editingForm.id, {
                  name: nextVal,
                  config: { ...editingForm.config, title: nextVal },
                });
              }}
              placeholder="Form title..."
              className="font-semibold text-sm px-3 py-2 rounded-lg border border-[var(--wp-line)] bg-[var(--wp-surface)] w-full sm:w-auto sm:min-w-[220px]"
            />

            <select
              aria-label="Form category"
              value={editingForm.kind}
              onChange={(e) =>
                cms.updateTournamentForm(editingForm.id, { kind: e.target.value as EventFormPhase })
              }
              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[var(--wp-line)] bg-[var(--wp-surface)]"
            >
              <option value="pre_registration">Pre-Registration</option>
              <option value="slot_confirmation">Slot Confirmation</option>
              <option value="adjudicator">Adjudicator</option>
              <option value="custom">Custom</option>
            </select>

            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                isPublished
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
              }`}
            >
              {isPublished ? "Published" : "Draft"}
            </span>

            {connectedTo.length > 0 && (
              <span
                className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 inline-flex items-center gap-1"
                title={`Live on: ${connectedTo.join(", ")}`}
              >
                <Link2 className="w-3 h-3" />
                Live on {connectedTo.length} {connectedTo.length === 1 ? "event" : "events"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              className="wp-btn"
              onClick={() => {
                const link = buildFormLink(editingForm.id);
                navigator.clipboard
                  ?.writeText(link)
                  .then(() => notify("Form link copied! Paste it in a BDS Tournament to connect."))
                  .catch(() => {});
              }}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Copy Form Link</span>
            </button>

            <button
              type="button"
              className="wp-btn"
              onClick={() => setPreviewDoc(editingForm)}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>

            <button
              type="button"
              className="wp-btn"
              disabled={isSaving}
              onClick={async () => {
                setIsSaving(true);
                const res = await cms.flushPushNow();
                setIsSaving(false);
                if (res.success) {
                  notify("Form saved & synced to cloud!");
                } else {
                  notify(res.error || "Could not save form to server. Please retry.");
                }
              }}
            >
              <span>
                {isSaving || cms.syncState === "saving"
                  ? "Saving…"
                  : cms.syncState === "error"
                  ? "Save Failed — Retry"
                  : cms.syncState === "saved"
                  ? "Saved"
                  : "Save"}
              </span>
            </button>

            <button
              type="button"
              className={`wp-btn ${isPublished ? "" : "wp-btn-primary"}`}
              disabled={isSaving}
              onClick={async () => {
                const nextStatus = isPublished ? "draft" : "published";
                cms.updateTournamentForm(editingForm.id, { status: nextStatus });
                setIsSaving(true);
                const res = await cms.flushPushNow();
                setIsSaving(false);
                if (res.success) {
                  notify(
                    nextStatus === "published"
                      ? `"${editingForm.name}" published & saved! You can now select it in BDS Tournaments.`
                      : `"${editingForm.name}" moved to Drafts & saved.`
                  );
                } else {
                  notify(res.error || "Could not save form to server. Please retry.");
                }
              }}
            >
              {isPublished ? (
                <>
                  <FileEdit className="w-3.5 h-3.5" />
                  <span>Move to Draft</span>
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5" />
                  <span>Publish Form</span>
                </>
              )}
            </button>
          </div>
        </div>

        {cms.syncState === "error" || cms.syncState === "unauthorized" ? (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
            <span>
              {cms.syncState === "unauthorized"
                ? "Session expired — sign in again to save form changes."
                : cms.syncError || "Could not sync form changes to cloud database."}
            </span>
            {cms.syncState === "error" && (
              <button
                type="button"
                className="wp-btn"
                disabled={isSaving}
                onClick={async () => {
                  setIsSaving(true);
                  const res = await cms.flushPushNow();
                  setIsSaving(false);
                  if (res.success) notify("Form synced to cloud!");
                  else notify(res.error || "Retry failed.");
                }}
              >
                Retry Save
              </button>
            )}
          </div>
        ) : null}

        <PreRegFormBuilder
          value={editingForm.config}
          onChange={(nextConfig) =>
            cms.updateTournamentForm(editingForm.id, {
              name: nextConfig.title,
              config: nextConfig,
            })
          }
          hidePresets
        />

        {previewDoc && (
          <PreRegisterModal
            isOpen={true}
            tournamentTitle={previewDoc.name}
            forcedFormConfig={previewDoc.config}
            forcedFormKind={previewDoc.kind}
            previewOnly
            onClose={() => setPreviewDoc(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="wp-wrap">
      {/* Header */}
      <div className="wp-head">
        <div>
          <LiquidInkHeading
            as="h1"
            text="Form Builder"
            segments={["Form", "Builder"]}
            className="wp-h1"
            delayMs={40}
            staggerMs={110}
          />
        </div>
      </div>

      {/* Google Forms-Style Template Gallery */}
      <section className="p-4 sm:p-5 rounded-2xl border border-[var(--wp-line)] bg-[var(--wp-surface)] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--wp-muted)]">
            Start a new form
          </h2>
          <button
            type="button"
            onClick={() => handleCreateFromTemplate(TEMPLATE_CARDS[0])}
            className="wp-btn wp-btn-shader lg:hidden"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Blank Form</span>
          </button>
        </div>

        {/* Mobile & Tablet: Interactive 3D Fan-Stack for Templates (Matches Frontend HeroMemoriesDeck) */}
        <div className="lg:hidden space-y-3 pt-1">
          <div
            className="relative h-[196px] w-[calc(100%-26px)] max-w-[330px] mx-auto select-none"
            style={{ perspective: "1200px", touchAction: "pan-y" }}
          >
            {Array.from({ length: stackTemplates.length })
              .map((_, idx) => stackTemplates.length - 1 - idx)
              .map((depth) => {
                const itemIndex = (stackIdx + depth) % stackTemplates.length;
                const tpl = stackTemplates[itemIndex];
                const isTop = depth === 0;
                const isSecond = depth === 1;
                const slot = TEMPLATE_FAN_SLOTS[Math.min(depth, TEMPLATE_FAN_SLOTS.length - 1)];

                let transform = `translate3d(${slot.tx}px, ${slot.ty}px, 0) rotateZ(${slot.rz}deg) scale(${slot.scale})`;
                let opacity = slot.opacity;
                let blurPx = slot.blur;
                let zIndex = stackTemplates.length - depth;

                if (isTop && stackFlip) {
                  if (stackFlip.phase === "out") {
                    transform = `translate3d(${stackFlip.dir * 230}px, -18px, 50px) rotateY(${-stackFlip.dir * 28}deg) rotateZ(${stackFlip.dir * 12}deg) scale(1.05)`;
                    opacity = 0.9;
                    blurPx = 3;
                    zIndex = stackTemplates.length + 2;
                  } else {
                    transform = "translate3d(22px, -8px, -70px) rotateY(0deg) rotateZ(5deg) scale(0.84)";
                    opacity = 0.55;
                    blurPx = 2;
                    zIndex = 0;
                  }
                } else if (!isTop && stackFlip) {
                  const promoted = TEMPLATE_FAN_SLOTS[Math.max(0, depth - 1)];
                  transform = `translate3d(${promoted.tx}px, ${promoted.ty}px, 0) rotateZ(${promoted.rz}deg) scale(${promoted.scale})`;
                  opacity = promoted.opacity;
                  blurPx = promoted.blur;
                }

                return (
                  <div
                    key={tpl.id}
                    ref={isTop ? stackTopCardRef : isSecond ? stackNextCardRef : undefined}
                    onPointerDown={isTop ? onStackPointerDown : undefined}
                    onPointerMove={isTop ? onStackPointerMove : undefined}
                    onPointerUp={isTop ? onStackPointerEnd : undefined}
                    onPointerCancel={isTop ? onStackPointerEnd : undefined}
                    onClick={() => {
                      if (stackSuppressClickRef.current) return;
                      if (isTop) {
                        handleCreateFromTemplate(tpl);
                      } else {
                        setStackIdx(itemIndex);
                      }
                    }}
                    role="button"
                    tabIndex={isTop ? 0 : -1}
                    style={{
                      zIndex,
                      transform,
                      opacity,
                      filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
                      transition: isTop && isStackDragging
                        ? "none"
                        : "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease, filter 280ms ease",
                    }}
                    className="absolute inset-x-0 top-0 rounded-xl border border-[var(--wp-line)] bg-[var(--wp-card-solid)] shadow-md overflow-hidden cursor-grab active:cursor-grabbing flex flex-col justify-between will-change-transform"
                  >
                    <div
                      className="h-28 p-2.5 flex flex-col justify-between relative bg-slate-50/70 dark:bg-slate-900/40"
                      style={{ borderTop: `4px solid ${tpl.accent}` }}
                    >
                      <div className="h-full w-full rounded-lg border border-[var(--wp-line)] bg-[var(--wp-card)] p-2 flex flex-col justify-between overflow-hidden shadow-2xs">
                        <div className="text-[9px] font-bold truncate" style={{ color: tpl.accent }}>
                          {tpl.title}
                        </div>
                        {tpl.kind === "pre_registration" && (
                          <div className="space-y-1 text-[8px] text-[var(--wp-muted)]">
                            <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] truncate">Team Name</div>
                            <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] flex items-center justify-between">
                              <span>Category / Division</span>
                              <span>▾</span>
                            </div>
                            <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] truncate">Team Leader</div>
                          </div>
                        )}
                        {tpl.kind === "slot_confirmation" && (
                          <div className="space-y-1 text-[8px] text-[var(--wp-muted)]">
                            <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] truncate">Reference Code</div>
                            <div className="flex items-center gap-2 px-0.5">
                              <span>● bKash</span>
                              <span>○ Nagad</span>
                            </div>
                            <div className="px-1.5 py-0.5 rounded border border-dashed border-[var(--wp-line)] text-center truncate">
                              Upload Receipt
                            </div>
                          </div>
                        )}
                        {tpl.kind === "adjudicator" && (
                          <div className="space-y-1 text-[8px] text-[var(--wp-muted)]">
                            <div className="flex items-center gap-1.5 truncate">
                              <span>● Core</span>
                              <span>○ Deputy Core</span>
                            </div>
                            <div className="flex items-center gap-1.5 truncate">
                              <span>○ Invited</span>
                              <span>○ Independent</span>
                            </div>
                            <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] truncate">Full Name (for Tab)</div>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="p-3 border-t border-[var(--wp-line)] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--wp-text)] truncate">{tpl.title}</div>
                        <div className="text-[11px] text-[var(--wp-muted)] truncate mt-0.5">{tpl.subtitle}</div>
                      </div>
                      <button
                        type="button"
                        className="wp-btn shrink-0"
                        style={{ padding: "4px 8px", fontSize: "11px" }}
                        title={`Preview ${tpl.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          const nowIso = new Date().toISOString();
                          setPreviewDoc({
                            id: tpl.id,
                            name: tpl.title,
                            kind: tpl.kind,
                            status: "draft",
                            config: tpl.build(),
                            createdAt: nowIso,
                            updatedAt: nowIso,
                          });
                        }}
                      >
                        <Eye className="w-3 h-3" />
                        <span>Preview</span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Desktop: 4-Column Template Grid */}
        <div className="hidden lg:grid lg:grid-cols-4 gap-4 sm:gap-5">
          {TEMPLATE_CARDS.map((tpl) => (
            <div
              key={tpl.id}
              onClick={() => handleCreateFromTemplate(tpl)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleCreateFromTemplate(tpl);
                }
              }}
              className="group text-left rounded-xl border border-[var(--wp-line)] bg-[var(--wp-card)] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] cursor-pointer flex flex-col justify-between"
            >
              {/* Miniature Form Preview */}
              <div
                className="h-28 p-2.5 flex flex-col justify-between relative bg-slate-50/70 dark:bg-slate-900/40"
                style={{
                  borderTop: `4px solid ${tpl.accent}`,
                }}
              >
                {tpl.isBlank ? (
                  <div className="m-auto w-10 h-10 rounded-full bg-[var(--wp-blue)]/10 text-[var(--wp-blue)] flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Plus className="w-5 h-5" />
                  </div>
                ) : (
                  <div className="h-full w-full rounded-lg border border-[var(--wp-line)] bg-[var(--wp-card)] p-2 flex flex-col justify-between overflow-hidden shadow-2xs">
                    <div className="text-[9px] font-bold truncate" style={{ color: tpl.accent }}>
                      {tpl.title}
                    </div>
                    {tpl.kind === "pre_registration" && (
                      <div className="space-y-1 text-[8px] text-[var(--wp-muted)]">
                        <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] truncate">Team Name</div>
                        <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] flex items-center justify-between">
                          <span>Category / Division</span>
                          <span>▾</span>
                        </div>
                        <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] truncate">Team Leader</div>
                      </div>
                    )}
                    {tpl.kind === "slot_confirmation" && (
                      <div className="space-y-1 text-[8px] text-[var(--wp-muted)]">
                        <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] truncate">Reference Code</div>
                        <div className="flex items-center gap-2 px-0.5">
                          <span>● bKash</span>
                          <span>○ Nagad</span>
                        </div>
                        <div className="px-1.5 py-0.5 rounded border border-dashed border-[var(--wp-line)] text-center truncate">
                          Upload Receipt
                        </div>
                      </div>
                    )}
                    {tpl.kind === "adjudicator" && (
                      <div className="space-y-1 text-[8px] text-[var(--wp-muted)]">
                        <div className="flex items-center gap-1.5 truncate">
                          <span>● Core</span>
                          <span>○ Deputy Core</span>
                        </div>
                        <div className="flex items-center gap-1.5 truncate">
                          <span>○ Invited</span>
                          <span>○ Independent</span>
                        </div>
                        <div className="px-1.5 py-0.5 rounded border border-[var(--wp-line)] truncate">Full Name (for Tab)</div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="p-3 border-t border-[var(--wp-line)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--wp-text)] truncate">
                    {tpl.title}
                  </div>
                  <div className="text-[11px] text-[var(--wp-muted)] truncate mt-0.5">
                    {tpl.subtitle}
                  </div>
                </div>
                {!tpl.isBlank && (
                  <button
                    type="button"
                    className="wp-btn shrink-0"
                    style={{ padding: "4px 8px", fontSize: "11px" }}
                    title={`Preview ${tpl.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const nowIso = new Date().toISOString();
                      setPreviewDoc({
                        id: tpl.id,
                        name: tpl.title,
                        kind: tpl.kind,
                        status: "draft",
                        config: tpl.build(),
                        createdAt: nowIso,
                        updatedAt: nowIso,
                      });
                    }}
                  >
                    <Eye className="w-3 h-3" />
                    <span>Preview</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Your Forms Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AdminViewsBar
            variant="pill"
            current={viewTab}
            onChange={(v) => setViewTab(v as typeof viewTab)}
            views={[
              { id: "all", label: "All Forms", count: counts.all },
              { id: "published", label: "Published", count: counts.published },
              { id: "draft", label: "Drafts", count: counts.draft },
              { id: "trash", label: "Trash", count: counts.trash },
            ]}
          />

          {viewTab !== "trash" && (
            <div className="flex items-center justify-end gap-2 w-full sm:w-auto flex-nowrap">
              <div ref={filterRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    setFilterOpen((prev) => !prev);
                  }}
                  aria-label="Filter by form type"
                  aria-expanded={filterOpen}
                  aria-haspopup="listbox"
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-semibold border transition-all cursor-pointer active:scale-95 ${
                    kindFilter !== "all"
                      ? "bg-[var(--wp-blue)]/10 border-[var(--wp-blue)]/35 text-[var(--wp-blue)]"
                      : "bg-[var(--wp-card)] border-[var(--wp-line)] text-[var(--wp-text)] hover:bg-[var(--wp-surface-hover)]"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[120px] sm:max-w-[150px]">
                    {kindFilter === "all"
                      ? "All Types"
                      : kindFilter === "pre_registration"
                      ? "Pre-Registration"
                      : kindFilter === "slot_confirmation"
                      ? "Slot Confirmation"
                      : kindFilter === "adjudicator"
                      ? "Adjudicator"
                      : "Custom"}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform duration-200 ${
                      filterOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {filterOpen && (
                  <div
                    role="listbox"
                    aria-label="Form type filter"
                    className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-52 rounded-2xl border border-[var(--wp-line)] bg-[var(--wp-card)]/95 backdrop-blur-xl shadow-[0_16px_40px_-12px_rgba(11,37,69,0.25)] dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.65)] p-1.5 z-50"
                  >
                    {(
                      [
                        { value: "all", label: "All Types" },
                        { value: "pre_registration", label: "Pre-Registration" },
                        { value: "slot_confirmation", label: "Slot Confirmation" },
                        { value: "adjudicator", label: "Adjudicator" },
                        { value: "custom", label: "Custom" },
                      ] as const
                    ).map((opt) => {
                      const active = kindFilter === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            haptics.light();
                            setKindFilter(opt.value);
                            setFilterOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? "bg-[var(--wp-blue)]/12 text-[var(--wp-blue)] font-semibold"
                              : "text-[var(--wp-text)] hover:bg-[var(--wp-surface-hover)]"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex justify-end">
                <AdminExpandableSearch
                  value={search}
                  onChange={setSearch}
                  placeholder="Search forms..."
                  ariaLabel="Search forms"
                />
              </div>
            </div>
          )}
        </div>

        {viewTab === "trash" ? (
          <TrashSection entityType="tournamentForm" notify={notify} />
        ) : filteredForms.length === 0 ? (
          <div className="p-10 text-center rounded-2xl border border-dashed border-[var(--wp-line)] bg-[var(--wp-card)] space-y-2">
            <FileText className="w-8 h-8 mx-auto text-[var(--wp-muted)] opacity-60" />
            <p className="text-sm font-semibold text-[var(--wp-text)]">
              No forms found
            </p>
            <p className="text-xs text-[var(--wp-muted)]">
              Click any template above to create your first BDS Tournament form.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {filteredForms.map((doc) => {
              const accent = doc.config.accentColor || "#4374DA";
              const connectedTo = connectionsByFormId.get(doc.id) || [];
              const isPublished = doc.status === "published";

              return (
                <div
                  key={doc.id}
                  className="rounded-2xl border border-[var(--wp-line)] bg-[var(--wp-card)] overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  {/* Card Top Preview */}
                  <div
                    onClick={() => setEditingId(doc.id)}
                    className="cursor-pointer"
                  >
                    {doc.config.headerImageUrl ? (
                      <div className="h-24 overflow-hidden border-b border-[var(--wp-line)]">
                        <img
                          src={doc.config.headerImageUrl}
                          alt={doc.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div
                        className="h-14 px-4 flex items-center justify-between"
                        style={{
                          borderTop: `4px solid ${accent}`,
                          background: `linear-gradient(135deg, ${accent}14 0%, transparent 100%)`,
                        }}
                      >
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                          style={{ background: `${accent}1A`, color: accent }}
                        >
                          {KIND_LABELS[doc.kind]}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isPublished
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {isPublished ? "Published" : "Draft"}
                        </span>
                      </div>
                    )}

                    <div className="p-4 sm:p-5 space-y-1.5">
                      <h3 className="text-sm font-bold text-[var(--wp-text)] truncate">
                        {doc.config.title || doc.name || "Untitled Form"}
                      </h3>
                      <p className="text-xs text-[var(--wp-muted)]">
                        {doc.config.fields.length}{" "}
                        {doc.config.fields.length === 1 ? "question" : "questions"} · Updated{" "}
                        {new Date(doc.updatedAt).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </p>

                      {connectedTo.length > 0 && (
                        <div className="pt-1 flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 truncate">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            Connected: {connectedTo.join(", ")}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="px-4 py-3 border-t border-[var(--wp-line)] bg-[var(--wp-surface)] flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="wp-btn"
                        onClick={() => setEditingId(doc.id)}
                        title="Edit form"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="wp-btn"
                        onClick={() => setPreviewDoc(doc)}
                        title="Preview form"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        className="wp-btn"
                        onClick={() => {
                          const link = buildFormLink(doc.id);
                          navigator.clipboard
                            ?.writeText(link)
                            .then(() => notify("Form link copied! Paste it in a BDS Tournament to connect."))
                            .catch(() => {});
                        }}
                        title="Copy form link"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        className="wp-btn"
                        onClick={() => {
                          const copy = cms.duplicateTournamentForm(doc.id);
                          if (copy) notify(`Duplicated "${doc.name}" as draft.`);
                        }}
                        title="Duplicate form"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="wp-btn"
                        disabled={isSaving}
                        onClick={async () => {
                          const nextStatus = isPublished ? "draft" : "published";
                          cms.updateTournamentForm(doc.id, { status: nextStatus });
                          setIsSaving(true);
                          const res = await cms.flushPushNow();
                          setIsSaving(false);
                          if (res.success) {
                            notify(
                              nextStatus === "published"
                                ? `"${doc.name}" published & saved!`
                                : `"${doc.name}" moved to Drafts.`
                            );
                          } else {
                            notify(res.error || "Could not save form to server. Please retry.");
                          }
                        }}
                      >
                        {isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        className="wp-btn"
                        onClick={() => {
                          cms.deleteTournamentForm(doc.id);
                          notify(`Moved "${doc.name}" to Trash.`);
                        }}
                        title="Move to Trash"
                        style={{ color: "var(--wp-red, #B42318)" }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {previewDoc && (
        <PreRegisterModal
          isOpen={true}
          tournamentTitle={previewDoc.name}
          forcedFormConfig={previewDoc.config}
          forcedFormKind={previewDoc.kind}
          previewOnly
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
}
