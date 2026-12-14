"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  ArrowLeft,
  Eye,
  Copy,
  Trash2,
  Pencil,
  CheckCircle2,
  FileText,
  Globe,
  FilePenLine,
  Link2,
  SlidersHorizontal,
  Table,
} from "lucide-react";
import { haptics } from "@/lib/haptics";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import PreRegisterModal from "@/components/PreRegisterModal";
import { useCMS } from "@/context/CMSContext";
import {
  EventFormPhase,
  PreRegFormConfig,
  TournamentFormDocument,
  createBlankTournamentForm,
  createDefaultPreRegForm,
  createDefaultSlotConfirmationForm,
  createDefaultAdjudicatorForm,
  getEventSlug,
  getFormSlug,
} from "@/content/siteContent";
import { AdminExpandableSearch, AdminSelect, AdminViewsBar } from "../components/AdminPolish";
import PreRegFormBuilder from "./PreRegFormBuilder";
import FormSheetConnector from "./FormSheetConnector";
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

function buildFormLink(
  form: TournamentFormDocument,
  tournaments: { id: string; title: string; activeFormId?: string; attachedFormIds?: string[] }[]
): string {
  const connected = tournaments.find(
    (t) =>
      t.activeFormId === form.id ||
      (Array.isArray(t.attachedFormIds) && t.attachedFormIds.includes(form.id))
  );
  const path = connected
    ? `/events/${encodeURIComponent(getEventSlug(connected))}/${encodeURIComponent(getFormSlug(form))}`
    : `/events?form=${encodeURIComponent(form.id)}`;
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
  const toolbarBlurRef = useRef<HTMLDivElement>(null);
  const toolbarPillRef = useRef<HTMLDivElement>(null);
  const isToolbarInteractingRef = useRef(false);
  const wakeToolbarSpringRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!editingId) return;
    const scroller = document.querySelector("main.wpa-main") as HTMLElement | null;
    let rafId = 0;
    let lastTs = 0;
    const getScrollY = () => (scroller ? scroller.scrollTop : 0) || window.scrollY || 0;
    let smoothP = Math.max(0, Math.min(1, getScrollY() / 88));
    let targetP = smoothP;
    let lastSb = "";

    const syncBlurBounds = () => {
      const blurEl = toolbarBlurRef.current;
      if (!blurEl || !scroller) return;
      const rect = scroller.getBoundingClientRect();
      blurEl.style.left = `${Math.max(0, Math.round(rect.left))}px`;
      blurEl.style.width = `${Math.max(0, Math.round(rect.width))}px`;
    };

    const applyToolbar = (p: number) => {
      const pill = toolbarPillRef.current;
      if (!pill) return;
      if (p <= 0.0008) {
        pill.style.transform = "translate3d(0, 0, 0) scale(1)";
        pill.style.opacity = "1";
        return;
      }
      const dy = -3.0 * p;
      const sc = 1 - 0.055 * p;
      const op = 1 - 0.03 * p;
      pill.style.transform = `translate3d(0, ${dy.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
      pill.style.opacity = op.toFixed(3);
    };

    const updateBlur = (y: number) => {
      const blurEl = toolbarBlurRef.current;
      if (!blurEl) return;
      const t = Math.max(0, Math.min(1, (y - 6) / 70));
      const next = (t * t * (3 - 2 * t)).toFixed(3);
      if (lastSb !== next) {
        lastSb = next;
        blurEl.style.setProperty("--sb", next);
      }
    };

    const tick = (now: number) => {
      if (!lastTs) lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const goal = isToolbarInteractingRef.current ? 0 : targetP;
      const alpha = 1 - Math.exp(-22.0 * dt);
      smoothP += (goal - smoothP) * alpha;

      if (Math.abs(goal - smoothP) < 0.0025) {
        smoothP = goal;
        applyToolbar(smoothP);
        rafId = 0;
        lastTs = 0;
        return;
      }

      applyToolbar(smoothP);
      rafId = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!rafId) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    };
    wakeToolbarSpringRef.current = wake;

    const onScroll = () => {
      const y = getScrollY();
      targetP = Math.max(0, Math.min(1, y / 88));
      updateBlur(y);
      wake();
    };

    syncBlurBounds();
    const initialY = getScrollY();
    updateBlur(initialY);
    applyToolbar(smoothP);

    scroller?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", syncBlurBounds, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" && scroller ? new ResizeObserver(syncBlurBounds) : null;
    if (ro && scroller) ro.observe(scroller);
    const sideEl = document.querySelector(".wpa-side");
    sideEl?.addEventListener("transitionend", syncBlurBounds);
    return () => {
      scroller?.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", syncBlurBounds);
      ro?.disconnect();
      sideEl?.removeEventListener("transitionend", syncBlurBounds);
      if (rafId) cancelAnimationFrame(rafId);
      wakeToolbarSpringRef.current = null;
    };
  }, [editingId]);
  const [editorPane, setEditorPane] = useState<"questions" | "sheet">("questions");
  const [viewTab, setViewTab] = useState<"all" | "published" | "draft" | "trash">("all");
  const [kindFilter, setKindFilter] = useState<EventFormPhase | "all">("all");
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

  // Instant local draft buffer for the active form so typing never lags or gets overwritten by background CMS syncs
  const [localConfig, setLocalConfig] = useState<PreRegFormConfig | null>(null);
  const pendingConfigRef = useRef<{ id: string; config: PreRegFormConfig } | null>(null);
  const configDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!editingId) {
      setLocalConfig(null);
      pendingConfigRef.current = null;
      return;
    }
    const found = cms.tournamentForms.find((f) => f.id === editingId);
    if (found) {
      setLocalConfig(found.config);
      pendingConfigRef.current = null;
    }
    // Only re-initialize when switching to a different form ID
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  const flushPendingConfig = () => {
    if (configDebounceRef.current) {
      window.clearTimeout(configDebounceRef.current);
      configDebounceRef.current = null;
    }
    const pending = pendingConfigRef.current;
    if (pending) {
      pendingConfigRef.current = null;
      cms.updateTournamentForm(pending.id, {
        name: pending.config.title,
        config: pending.config,
      });
    }
  };

  useEffect(() => {
    return () => {
      if (configDebounceRef.current) {
        window.clearTimeout(configDebounceRef.current);
        configDebounceRef.current = null;
      }
      const pending = pendingConfigRef.current;
      if (pending) {
        pendingConfigRef.current = null;
        cms.updateTournamentForm(pending.id, {
          name: pending.config.title,
          config: pending.config,
        });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLocalConfigChange = (formId: string, nextConfig: PreRegFormConfig) => {
    setLocalConfig(nextConfig);
    pendingConfigRef.current = { id: formId, config: nextConfig };
    if (configDebounceRef.current) {
      window.clearTimeout(configDebounceRef.current);
    }
    configDebounceRef.current = window.setTimeout(() => {
      configDebounceRef.current = null;
      const pending = pendingConfigRef.current;
      if (pending && pending.id === formId) {
        pendingConfigRef.current = null;
        cms.updateTournamentForm(formId, {
          name: pending.config.title,
          config: pending.config,
        });
      }
    }, 400);
  };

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
    if (res.success) {
      try {
        const gRes = await fetch("/api/auth/google/status", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const gData = await gRes.json().catch(() => null);
        if (gRes.ok && gData?.connected) {
          const cols = created.config.fields
            .filter((f) => f.type !== "section" && f.type !== "image_block" && f.type !== "title_block")
            .map((f) => ({ key: f.key, label: f.label || f.key }));
          const reqHeaders: Record<string, string> = { "Content-Type": "application/json" };
          if (typeof document !== "undefined") {
            const m = document.cookie.match(/(?:^|;\s*)bds_csrf=([^;]+)/);
            if (m) reqHeaders["x-bds-csrf"] = decodeURIComponent(m[1]);
          }
          const sheetRes = await fetch("/api/registrations/sheets-auto-create", {
            method: "POST",
            credentials: "same-origin",
            headers: reqHeaders,
            body: JSON.stringify({
              formId: created.id,
              formName: created.name,
              sheetTabName: created.name,
              autoCreateSummary: true,
              columns: cols,
            }),
          });
          const sheetData = await sheetRes.json().catch(() => null);
          if (sheetRes.ok && sheetData?.success) {
            cms.updateTournamentForm(created.id, {
              sheetSync: {
                enabled: true,
                mode: "oauth",
                spreadsheetId: sheetData.spreadsheetId,
                sheetUrl: sheetData.sheetUrl,
                sheetTabName: sheetData.sheetTabName || created.name,
                webhookUrl: "",
                webhookSecret: "",
                autoCreateSummary: true,
              },
            });
            await cms.flushPushNow();
            setIsSaving(false);
            notify(`Created "${created.name}" and auto-created its Google Sheet.`);
            return;
          }
        }
      } catch {
        // Non-blocking: keep the created form even if auto-sheet fails
      }
      setIsSaving(false);
      notify(`Created "${created.name}" as a draft.`);
    } else {
      setIsSaving(false);
      notify(res.error || "Created locally, but could not save to server. Please retry.");
    }
  };

  if (editingForm) {
    const connectedTo = connectionsByFormId.get(editingForm.id) || [];
    const isPublished = editingForm.status === "published";

    return (
      <div className="wp-wrap">
        {/* Progressive Top Scroll Blur (matching frontend ScrollHeaderBlur) */}
        <div
          ref={toolbarBlurRef}
          aria-hidden="true"
          className="hidden lg:block pointer-events-none fixed top-0 z-20 h-[84px]"
          style={{ ["--sb" as string]: 0 } as React.CSSProperties}
        >
          <div
            className="absolute inset-0"
            style={{
              backdropFilter: "blur(4px) saturate(145%)",
              WebkitBackdropFilter: "blur(4px) saturate(145%)",
              opacity: "var(--sb)",
              maskImage: "linear-gradient(to bottom, #000 0%, #000 52%, transparent 98%)",
              WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 52%, transparent 98%)",
              transform: "translateZ(0)",
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              backdropFilter: "blur(14px) saturate(180%)",
              WebkitBackdropFilter: "blur(14px) saturate(180%)",
              opacity: "var(--sb)",
              maskImage: "linear-gradient(to bottom, #000 0%, #000 24%, transparent 68%)",
              WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 24%, transparent 68%)",
              transform: "translateZ(0)",
            }}
          />
          <div
            className="absolute inset-0 bg-gradient-to-b from-[#f6fafc]/58 via-[#f6fafc]/18 to-transparent dark:from-[#080E1E]/64 dark:via-[#080E1E]/22 dark:to-transparent"
            style={{ opacity: "var(--sb)" }}
          />
        </div>

        {/* Editor Toolbar (Non-sticky on mobile/tablet; centered liquid-glass pill that shrinks on scroll & expands on top/interaction on desktop) */}
        <div className="lg:sticky lg:top-2.5 lg:z-30 max-w-5xl mx-auto w-full">
        <div
          ref={toolbarPillRef}
          onMouseEnter={() => {
            isToolbarInteractingRef.current = true;
            wakeToolbarSpringRef.current?.();
          }}
          onMouseLeave={() => {
            isToolbarInteractingRef.current = false;
            wakeToolbarSpringRef.current?.();
          }}
          onFocusCapture={() => {
            isToolbarInteractingRef.current = true;
            wakeToolbarSpringRef.current?.();
          }}
          onBlurCapture={() => {
            isToolbarInteractingRef.current = false;
            wakeToolbarSpringRef.current?.();
          }}
          className="origin-top will-change-transform flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-3 p-3 sm:p-3.5 lg:px-3.5 lg:py-2 rounded-2xl lg:rounded-full bg-white/80 dark:bg-[#0D1628]/80 backdrop-blur-[24px] backdrop-saturate-[220%] border border-white/80 dark:border-white/15 shadow-[0_20px_45px_-15px_rgba(11,37,69,0.14),0_0_0_1px_rgba(255,255,255,0.6),inset_0_1.5px_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_20px_45px_-15px_rgba(0,0,0,0.45),inset_0_1px_1px_0_rgba(255,255,255,0.12)]"
        >
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <button
              type="button"
              className="wp-btn"
              onClick={() => {
                flushPendingConfig();
                setEditingId(null);
                void cms.flushPushNow().then((res) => {
                  if (!res.success) {
                    notify(res.error || "Could not save form to server. Please retry.");
                  }
                });
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Back to Forms</span>
            </button>

            <AdminSelect
              ariaLabel="Form category"
              value={editingForm.kind}
              onChange={(v) =>
                cms.updateTournamentForm(editingForm.id, { kind: v as EventFormPhase })
              }
              options={[
                { value: "pre_registration", label: "Pre-Registration" },
                { value: "slot_confirmation", label: "Slot Confirmation" },
                { value: "adjudicator", label: "Adjudicator" },
                { value: "custom", label: "Custom" },
              ]}
            />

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
                <Link2 className="w-3 h-3" strokeWidth={1.6} />
                Live on {connectedTo.length} {connectedTo.length === 1 ? "event" : "events"}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
            <button
              type="button"
              className="wp-btn justify-center"
              onClick={() => {
                const link = buildFormLink(editingForm, cms.tournaments);
                navigator.clipboard
                  ?.writeText(link)
                  .then(() => notify("Form link copied! Paste it in a BDS Tournament to connect."))
                  .catch(() => {});
              }}
            >
              <Link2 className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Copy Link</span>
            </button>

            <button
              type="button"
              className={`wp-btn justify-center ${editorPane === "sheet" ? "wp-btn-primary" : ""}`}
              onClick={() => {
                flushPendingConfig();
                setEditorPane((p) => (p === "sheet" ? "questions" : "sheet"));
              }}
            >
              <Table className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{editorPane === "sheet" ? "Questions" : "Google Sheet"}</span>
              {editingForm.sheetSync?.enabled && editingForm.sheetSync?.webhookUrl && (
                <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className="wp-btn justify-center"
              onClick={() => {
                flushPendingConfig();
                setPreviewDoc(
                  localConfig
                    ? { ...editingForm, name: localConfig.title, config: localConfig }
                    : editingForm
                );
              }}
            >
              <Eye className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Preview</span>
            </button>

            <button
              type="button"
              className="wp-btn justify-center"
              disabled={isSaving}
              onClick={async () => {
                flushPendingConfig();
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
              className={`wp-btn justify-center ${isPublished ? "" : "wp-btn-primary"}`}
              disabled={isSaving}
              onClick={async () => {
                flushPendingConfig();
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
                  <FilePenLine className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>Move to Draft</span>
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>Publish Form</span>
                </>
              )}
            </button>
          </div>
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

        {editorPane === "sheet" ? (
          <FormSheetConnector
            key={editingForm.id}
            form={editingForm}
            onUpdateSheetSync={(next) =>
              cms.updateTournamentForm(editingForm.id, { sheetSync: next })
            }
            onFlushCms={() => cms.flushPushNow()}
            notify={notify}
          />
        ) : (
          <PreRegFormBuilder
            key={editingForm.id}
            value={localConfig || editingForm.config}
            onChange={(nextConfig) => handleLocalConfigChange(editingForm.id, nextConfig)}
            hidePresets
          />
        )}

        {/* Bottom Action Bar (Convenient Save/Preview after long forms) */}
        <div className="p-3.5 sm:p-4 rounded-2xl border border-[var(--wp-line)] bg-[var(--wp-card-solid)] flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs font-medium text-[var(--wp-muted)]">
            {editingForm.config.fields.length} {editingForm.config.fields.length === 1 ? "block" : "blocks"} · {isPublished ? "Published" : "Draft"}
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              className="wp-btn"
              onClick={() => {
                flushPendingConfig();
                setPreviewDoc(
                  localConfig
                    ? { ...editingForm, name: localConfig.title, config: localConfig }
                    : editingForm
                );
              }}
            >
              <Eye className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Preview</span>
            </button>
            <button
              type="button"
              className="wp-btn"
              disabled={isSaving}
              onClick={async () => {
                flushPendingConfig();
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
                flushPendingConfig();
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
                  <FilePenLine className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>Move to Draft</span>
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>Publish Form</span>
                </>
              )}
            </button>
          </div>
        </div>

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
            <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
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
                        <Eye className="w-3 h-3" strokeWidth={1.6} />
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
                    <Plus className="w-5 h-5" strokeWidth={1.6} />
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
            <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto flex-nowrap min-w-0">
              <AdminSelect
                ariaLabel="Filter by form type"
                value={kindFilter}
                onChange={(v) => setKindFilter(v as EventFormPhase | "all")}
                icon={<SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.6} />}
                options={[
                  { value: "all", label: "All Types" },
                  { value: "pre_registration", label: "Pre-Registration" },
                  { value: "slot_confirmation", label: "Slot Confirmation" },
                  { value: "adjudicator", label: "Adjudicator" },
                  { value: "custom", label: "Custom" },
                ]}
                className="min-w-0 shrink max-w-[52%] sm:max-w-none"
              />

              <div className="shrink-0 flex justify-end">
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
            <FileText className="w-8 h-8 mx-auto text-[var(--wp-muted)] opacity-60" strokeWidth={1.4} />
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

                      {doc.sheetSync?.enabled && doc.sheetSync?.webhookUrl && (
                        <div className="pt-1 flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <Table className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                          <span>Google Sheet connected</span>
                        </div>
                      )}
                      {connectedTo.length > 0 && (
                        <div className="pt-1 flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 truncate">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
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
                        <Pencil className="w-3.5 h-3.5" strokeWidth={1.6} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="wp-btn"
                        onClick={() => setPreviewDoc(doc)}
                        title="Preview form"
                      >
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </button>
                      <button
                        type="button"
                        className="wp-btn"
                        onClick={() => {
                          const link = buildFormLink(doc, cms.tournaments);
                          navigator.clipboard
                            ?.writeText(link)
                            .then(() => notify("Form link copied! Paste it in a BDS Tournament to connect."))
                            .catch(() => {});
                        }}
                        title="Copy form link"
                      >
                        <Link2 className="w-3.5 h-3.5" strokeWidth={1.6} />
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
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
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
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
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
