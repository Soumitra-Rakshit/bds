"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowDownToLine, CheckCircle2, Image as ImageIcon, RefreshCw } from "lucide-react";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import { autoCropPortraitFile } from "@/lib/portraitFocus";
import { useCMS } from "@/context/CMSContext";
import { TrashSection } from "./TrashManager";
import { AdminBulkBar, AdminExpandableSearch, AdminSelect, AdminViewsBar } from "../components/AdminPolish";
import AdminDatePicker from "../components/AdminDatePicker";
import AdminSortHeader, { sortItemsByState, type SortState } from "../components/AdminSortHeader";
import {
  NoticeItem,
  ResourceItem,
  TournamentItem,
  CircuitTournamentItem,
  LeadershipMember,
  CommitteeType,
  getCommitteeType,
  isExecutiveMember,
  isSubExecutiveMember,
  getCommitteeRegion,
  TournamentCategory,
  PreRegFormConfig,
  EventFormPhase,
  createDefaultPreRegForm,
  createDefaultSlotConfirmationForm,
  TOURNAMENT_CATEGORIES,
  TOURNAMENT_CATEGORY_META,
  TOURNAMENT_FORMATS,
  TOURNAMENT_FORMAT_META,
  BANGLADESH_DIVISIONS,
  SUPPORTED_CURRENCIES,
  getActiveEventForms,
  getEventSlug,
  getFormSlug,
  getTournamentCategories,
  formatDateRange,
  formatFeeString,
  parseFeeString,
  normalizeTenureKey,
  sortTenuresDescending,
  resolveLeadershipTenurePanel,
  hasTenurePanelContent,
} from "@/content/siteContent";
import { uploadWithLosslessCompression, formatBytes } from "@/lib/clientCompression";
import { secureFetch } from "@/lib/securityClient";

async function scanDocumentMetadata(
  fileUrl: string,
  fileName: string,
  kind: "notice" | "resource"
): Promise<{ success: boolean; title?: string; description?: string; format?: string; source?: string }> {
  try {
    const res = await secureFetch("/api/cms/extract-document", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileUrl, fileName, kind }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.success) {
      return data;
    }
    return { success: false };
  } catch {
    return { success: false };
  }
}

type Notify = (msg: string) => void;

/* Small shared pieces */

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="wp-field">
      <span className="wp-label">{label}</span>
      {children}
      {hint && <span className="wp-hint">{hint}</span>}
    </label>
  );
}

function Box({ title, children, foot }: { title: string; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <section className="wp-box">
      <h2 className="wp-box-head">{title}</h2>
      <div className="wp-box-body">{children}</div>
      {foot && <div className="wp-box-foot">{foot}</div>}
    </section>
  );
}

function Views({
  views,
  current,
  onChange,
}: {
  views: { id: string; label: string; count: number }[];
  current: string;
  onChange: (id: string) => void;
}) {
  return <AdminViewsBar variant="pill" views={views} current={current} onChange={onChange} />;
}

function isManagedUploadUrl(url?: string): boolean {
  if (!url) return false;
  return (
    url.startsWith("/uploads/") ||
    url.startsWith("/images/") ||
    url.startsWith("data:") ||
    url.includes(".supabase.co/storage/")
  );
}

function Upload({
  value,
  onChange,
  folder,
  accept,
  label,
  preview,
  previewFit = "cover",
  allowUrlInput = true,
  preprocessFile,
}: {
  value?: string;
  onChange: (url: string, file?: File) => void;
  folder: "banners" | "resources";
  accept: string;
  label: string;
  preview?: boolean;
  previewFit?: "cover" | "contain";
  allowUrlInput?: boolean;
  preprocessFile?: (file: File) => Promise<File>;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [uploadedName, setUploadedName] = useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const isManaged = isManagedUploadUrl(value);

  const pick = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    setMsg("");
    try {
      const processed = preprocessFile ? await preprocessFile(file) : file;
      const res = await uploadWithLosslessCompression(processed, folder);
      if (res.success && res.url) {
        setUploadedName(file.name);
        onChange(res.url, file);
      } else {
        setMsg(res.error || "Upload failed.");
      }
    } finally {
      setBusy(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <div className="wp-upload">
      {preview && value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt=""
          className="wp-upload-preview"
          style={
            previewFit === "contain"
              ? { objectFit: "contain", background: "rgba(15, 23, 42, 0.9)" }
              : undefined
          }
        />
      )}
      {!preview && value && (
        <div className="wp-upload-file">
          <a href={value} target="_blank" rel="noopener noreferrer">
            {uploadedName || value.split("/").pop()}
          </a>
        </div>
      )}
      <button
        type="button"
        disabled={busy}
        className={`wp-btn ${busy ? "is-busy" : ""}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          inputRef.current?.click();
        }}
      >
        {busy ? "Uploading…" : value ? `Replace ${label}` : `Upload ${label}`}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={busy}
        className="sr-only"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void pick(file);
        }}
      />
      {value && (
        <button
          type="button"
          className="wp-link wp-danger"
          onClick={() => {
            setUploadedName("");
            setMsg("");
            onChange("");
          }}
        >
          Remove
        </button>
      )}
      {msg && <div className="wp-hint" role="status">{msg}</div>}
      {allowUrlInput && !isManaged && (
        <input
          type="text"
          placeholder="…or paste a link (https://)"
          value={value || ""}
          onChange={(e) => onChange(e.target.value.trim())}
        />
      )}
    </div>
  );
}

function localIso(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function useAutoNew(token: number | undefined, open: () => void) {
  useEffect(() => {
    if (token) open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
}

function Notice({ tone, children }: { tone: "error" | "info" | "success"; children: React.ReactNode }) {
  return <div className={`wp-notice is-${tone}`} role={tone === "error" ? "alert" : "status"}>{children}</div>;
}

/* NOTICES */

const NOTICE_CATEGORIES = ["General", "Tournament", "Administrative", "Result", "Opportunity"];

export function NoticesManager({ notify, autoNew }: { notify: Notify; autoNew?: number }) {
  const cms = useCMS();
  const [view, setView] = useState<"all" | "trash">("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortState | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [scanState, setScanState] = useState<"idle" | "scanning" | "done" | "error">("idle");
  const [editor, setEditor] = useState<{ id: string | null; form: Omit<NoticeItem, "id" | "date">; iso: string } | null>(null);
  const trashCount = cms.trash.filter((t) => t.entityType === "notice").length;

  useEffect(() => {
    setSelectedIds([]);
  }, [view, q]);

  const open = (n?: NoticeItem) => {
    setErr("");
    setScanState("idle");
    if (n) {
      const t = Date.parse(n.date);
      setEditor({
        id: n.id,
        iso: isNaN(t) ? localIso(new Date()) : localIso(new Date(t)),
        form: { title: n.title, category: n.category || "General", summary: n.summary, fileUrl: n.fileUrl || "" },
      });
    } else {
      setEditor({ id: null, iso: localIso(new Date()), form: { title: "", category: "General", summary: "", fileUrl: "" } });
    }
  };
  useAutoNew(autoNew, () => open());

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const filtered = cms.notices.filter((n) => !s || n.title.toLowerCase().includes(s) || n.summary.toLowerCase().includes(s));
    return sortItemsByState(filtered, sort, {
      title: (n) => n.title || "",
      category: (n) => n.category || "General",
      date: (n) => {
        const t = Date.parse(n.date || "");
        return Number.isFinite(t) ? t : 0;
      },
      file: (n) => (n.fileUrl ? 1 : 0),
    });
  }, [cms.notices, q, sort]);

  const save = async () => {
    if (!editor) return;
    if (!editor.form.title.trim()) return setErr("Add a title before publishing.");
    if (!editor.form.summary.trim()) return setErr("Add a short summary — it is what visitors read on the notices page.");
    const date = new Date(editor.iso + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const payload = { ...editor.form, title: editor.form.title.trim(), date };
    const isEdit = Boolean(editor.id);
    if (editor.id) {
      cms.updateNotice(editor.id, payload);
    } else {
      cms.addNotice(payload);
    }
    setEditor(null);
    const res = await cms.flushPushNow();
    if (res.success) {
      notify(isEdit ? "Notice updated. Live on the site." : "Notice published. Live on the site.");
    } else {
      notify(res.error || "Save failed — check connection or sign in again.");
    }
  };

  if (editor) {
    const f = editor.form;
    const set = (patch: Partial<typeof f>) => setEditor({ ...editor, form: { ...f, ...patch } });
    return (
      <div className="wp-wrap">
        <div className="wp-head">
          <h1 className="wp-h1">{editor.id ? "Edit Notice" : "Add New Notice"}</h1>
          <button type="button" className="wp-btn" onClick={() => setEditor(null)}>← All Notices</button>
        </div>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="wp-editor">
          <div className="wp-editor-main">
            <input
              className="wp-title-input"
              placeholder="Notice title"
              value={f.title}
              onChange={(e) => set({ title: e.target.value })}
              autoFocus
            />
            <Box title="Summary">
              <textarea rows={9} placeholder="What do members and delegates need to know?" value={f.summary} onChange={(e) => set({ summary: e.target.value })} />
            </Box>
          </div>
          <div className="wp-editor-side">
            <Box
              title="Publish"
              foot={
                <>
                  <button type="button" className="wp-link" onClick={() => setEditor(null)}>Cancel</button>
                  <button type="button" className="wp-btn wp-btn-primary" onClick={save}>{editor.id ? "Update" : "Publish"}</button>
                </>
              }
            >
              <Field label="Date">
                <AdminDatePicker
                  ariaLabel="Notice date"
                  value={editor.iso}
                  onChange={(iso) => setEditor({ ...editor, iso })}
                />
              </Field>
              <Field label="Category">
                <AdminSelect
                  ariaLabel="Notice category"
                  value={f.category || "General"}
                  onChange={(v) => set({ category: v })}
                  options={Array.from(new Set([...NOTICE_CATEGORIES, ...cms.notices.map((n) => n.category || "")]))
                    .filter(Boolean)
                    .map((c) => ({ value: c, label: c }))}
                  className="w-full !rounded-xl !h-10"
                />
              </Field>
            </Box>
            <Box title="Attachment (optional)">
              <Upload
                folder="resources"
                accept="application/pdf,.pdf,application/msword,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx,image/*"
                label="file"
                value={f.fileUrl}
                onChange={async (url, file) => {
                  set({ fileUrl: url });
                  if (!url) {
                    setScanState("idle");
                    return;
                  }
                  if (file || (!f.title.trim() && !f.summary.trim() && url.startsWith("http"))) {
                    setScanState("scanning");
                    const res = await scanDocumentMetadata(url, file?.name || "", "notice");
                    if (res.success) {
                      setEditor((prev) => {
                        if (!prev) return prev;
                        return {
                          ...prev,
                          form: {
                            ...prev.form,
                            title: prev.form.title.trim() ? prev.form.title : res.title || prev.form.title,
                            summary: prev.form.summary.trim() ? prev.form.summary : res.description || prev.form.summary,
                          },
                        };
                      });
                      setScanState("done");
                    } else {
                      setScanState("error");
                    }
                  }
                }}
              />
              {f.fileUrl && scanState === "scanning" && (
                <div className="mt-2 text-[11px] text-[var(--wp-muted)]" role="status">
                  Reading document…
                </div>
              )}
              {f.fileUrl && scanState === "error" && (
                <div className="mt-2 text-[11px] text-amber-400" role="status">
                  Could not auto-read this PDF. Please enter title and summary manually.
                </div>
              )}
              {f.fileUrl && scanState === "done" && !f.title.trim() && !f.summary.trim() && (
                <div className="mt-2 text-[11px] text-amber-400" role="status">
                  No readable text detected in this PDF. Please enter title and summary manually.
                </div>
              )}
            </Box>
          </div>
        </div>
        <div className="wp-stickybar">
          <button type="button" className="wp-btn" onClick={() => setEditor(null)}>Cancel</button>
          <button type="button" className="wp-btn wp-btn-primary" onClick={save}>{editor.id ? "Update" : "Publish"}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <LiquidInkHeading as="h1" text="Notices" className="wp-h1" delayMs={40} staggerMs={110} />
        <button type="button" className="wp-btn wp-btn-shader" onClick={() => open()}>
          <span>Add New</span>
        </button>
      </div>
      <Views
        views={[
          { id: "all", label: "All", count: cms.notices.length },
          { id: "trash", label: "Trash", count: trashCount },
        ]}
        current={view}
        onChange={(v) => setView(v as "all" | "trash")}
      />
      {view === "trash" ? (
        <div key="notice-trash" className="wpa-subview-enter">
          <TrashSection entityType="notice" notify={notify} />
        </div>
      ) : (
        <div key={`notice-${view}`} className="wpa-subview-enter space-y-4">
      <div className="wp-toolbar">
        <span className="wp-count">{list.length} {list.length === 1 ? "item" : "items"}</span>
        <AdminExpandableSearch
          ariaLabel="Search notices"
          value={q}
          onChange={setQ}
          options={list.map((n) => ({
            id: n.id,
            title: n.title,
            meta: `${n.category || "Notice"} · ${n.date}`,
          }))}
          onSelectOption={(opt) => {
            const target = list.find((n) => n.id === opt.id);
            if (target) open(target);
          }}
        />
      </div>
      {(() => {
        const visibleIds = list.map((n) => n.id);
        const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
        return (
          <>
            <AdminBulkBar
              totalCount={visibleIds.length}
              selectedCount={selectedIds.filter((id) => visibleIds.includes(id)).length}
              allSelected={allSelected}
              onToggleAll={() => setSelectedIds(allSelected ? [] : visibleIds)}
              onClear={() => setSelectedIds([])}
              onBulkTrash={async () => {
                const targetIds = selectedIds.filter((id) => visibleIds.includes(id));
                if (targetIds.length === 0) return;
                if (!confirm(`Move ${targetIds.length} selected notice(s) to Trash?`)) return;
                const moved = await cms.bulkDeleteToTrash("notice", targetIds);
                setSelectedIds([]);
                const res = await cms.flushPushNow();
                if (res.success) {
                  notify(`Moved ${moved} notice(s) to Trash.`);
                } else {
                  notify(res.error || "Save failed — check connection or sign in again.");
                }
              }}
            />
            <table className="wp-table">
              <thead>
                <tr>
                  <th className="wp-check-cell">
                    <input
                      type="checkbox"
                      className="wpa-checkbox"
                      aria-label="Select all notices"
                      checked={allSelected}
                      onChange={() => setSelectedIds(allSelected ? [] : visibleIds)}
                    />
                  </th>
                  <AdminSortHeader label="Title" sortKey="title" sort={sort} onChange={setSort} />
                  <AdminSortHeader label="Category" sortKey="category" sort={sort} onChange={setSort} />
                  <AdminSortHeader label="Date" sortKey="date" sort={sort} onChange={setSort} isDate />
                  <AdminSortHeader label="File" sortKey="file" sort={sort} onChange={setSort} />
                </tr>
              </thead>
              <tbody>
                {list.map((n) => (
                  <tr key={n.id}>
                    <td className="wp-check-cell">
                      <input
                        type="checkbox"
                        className="wpa-checkbox"
                        aria-label={`Select ${n.title}`}
                        checked={selectedIds.includes(n.id)}
                        onChange={(e) => {
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, n.id]))
                              : prev.filter((id) => id !== n.id)
                          );
                        }}
                      />
                    </td>
                    <td data-label="Title">
                      <button type="button" className="wp-rowtitle" onClick={() => open(n)}>{n.title}</button>
                      <div className="wp-actions">
                        <button type="button" onClick={() => open(n)}>Edit</button>
                        <span> | </span>
                        <button
                          type="button"
                          className="wp-danger"
                          onClick={async () => {
                            if (confirm(`Move “${n.title}” to Trash?`)) {
                              cms.deleteNotice(n.id);
                              const res = await cms.flushPushNow();
                              if (res.success) {
                                notify(`Notice moved to Trash. Auto-deletes after ${cms.trashRetentionDays} days.`);
                              } else {
                                notify(res.error || "Save failed — check connection or sign in again.");
                              }
                            }
                          }}
                        >
                          Move to Trash
                        </button>
                        <span> | </span>
                        <Link href="/notices" target="_blank">View</Link>
                      </div>
                    </td>
                    <td data-label="Category">{n.category || "—"}</td>
                    <td data-label="Date">{n.date}</td>
                    <td data-label="File">{n.fileUrl ? <a href={n.fileUrl} target="_blank" rel="noopener noreferrer">Open</a> : "—"}</td>
                  </tr>
                ))}
                {list.length === 0 && (
                  <tr><td colSpan={5} className="wp-empty">{q ? "No notices match your search." : "No notices yet. Use Add New to publish the first one."}</td></tr>
                )}
              </tbody>
            </table>
          </>
        );
      })()}
        </div>
      )}
    </div>
  );
}

/* RESOURCES */

const RESOURCE_CATEGORIES = ["Constitution", "Debate Guidelines", "Directives & Policies", "Educational Resources"];

export function ResourcesManager({ notify, autoNew }: { notify: Notify; autoNew?: number }) {
  const cms = useCMS();
  const [view, setView] = useState<"all" | "trash">("all");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState<SortState | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [scanState, setScanState] = useState<"idle" | "scanning" | "done" | "error">("idle");
  const [editor, setEditor] = useState<{ id: string | null; form: Omit<ResourceItem, "id" | "updatedAt"> } | null>(null);
  const trashCount = cms.trash.filter((t) => t.entityType === "resource").length;

  useEffect(() => {
    setSelectedIds([]);
  }, [view, q, cat]);

  const open = (r?: ResourceItem) => {
    setErr("");
    setScanState("idle");
    setEditor(
      r
        ? { id: r.id, form: { title: r.title, category: r.category, format: r.format, fileUrl: r.fileUrl || "", fileName: r.fileName || "", description: r.description } }
        : { id: null, form: { title: "", category: "Debate Guidelines", format: "PDF", fileUrl: "", fileName: "", description: "" } }
    );
  };
  useAutoNew(autoNew, () => open());

  const cats = useMemo(() => Array.from(new Set([...RESOURCE_CATEGORIES, ...cms.resources.map((r) => r.category)])), [cms.resources]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const filtered = cms.resources.filter(
      (r) => (cat === "all" || r.category === cat) && (!s || r.title.toLowerCase().includes(s) || r.description.toLowerCase().includes(s))
    );
    return sortItemsByState(filtered, sort, {
      title: (r) => r.title || "",
      category: (r) => r.category || "",
      format: (r) => r.format || "",
      updated: (r) => {
        const t = Date.parse(r.updatedAt || "");
        return Number.isFinite(t) ? t : 0;
      },
    });
  }, [cms.resources, q, cat, sort]);

  const save = async () => {
    if (!editor) return;
    const f = editor.form;
    if (!f.title.trim()) return setErr("Add a title before publishing.");
    if (!f.fileUrl) return setErr("Upload a file or paste a link so visitors can open this resource.");
    const updatedAt = new Date().toLocaleDateString("en-GB", { month: "short", year: "numeric" });
    const payload = { ...f, title: f.title.trim(), updatedAt };
    const isEdit = Boolean(editor.id);
    if (editor.id) {
      cms.updateResource(editor.id, payload);
    } else {
      cms.addResource(payload);
    }
    setEditor(null);
    const res = await cms.flushPushNow();
    if (res.success) {
      notify(isEdit ? "Resource updated. Live on the site." : "Resource published. Live on the site.");
    } else {
      notify(res.error || "Save failed — check connection or sign in again.");
    }
  };

  if (editor) {
    const f = editor.form;
    const set = (patch: Partial<typeof f>) => setEditor({ ...editor, form: { ...f, ...patch } });
    return (
      <div className="wp-wrap">
        <div className="wp-head">
          <h1 className="wp-h1">{editor.id ? "Edit Resource" : "Add New Resource"}</h1>
          <button type="button" className="wp-btn" onClick={() => setEditor(null)}>← All Resources</button>
        </div>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="wp-editor">
          <div className="wp-editor-main">
            <input className="wp-title-input" placeholder="Resource title" value={f.title} onChange={(e) => set({ title: e.target.value })} autoFocus />
            <Box title="Description">
              <textarea rows={5} placeholder="One or two sentences on what this document covers." value={f.description} onChange={(e) => set({ description: e.target.value })} />
            </Box>
            <Box title="File">
              <Upload
                folder="resources"
                accept="application/pdf,.pdf,application/msword,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx"
                label="document"
                value={f.fileUrl}
                onChange={async (url, file) => {
                  const name = file?.name || f.fileName || "";
                  const ext = name.toLowerCase().split(".").pop();
                  const nextFormat: ResourceItem["format"] =
                    ext === "pdf" ? "PDF" : ext === "doc" || ext === "docx" ? "DOCX" : url && !file ? "Link" : f.format;
                  set({
                    fileUrl: url,
                    fileName: file ? file.name : url ? f.fileName : "",
                    format: nextFormat,
                  });
                  if (!url) {
                    setScanState("idle");
                    return;
                  }
                  if (file || (!f.title.trim() && !f.description.trim() && url.startsWith("http"))) {
                    setScanState("scanning");
                    const res = await scanDocumentMetadata(url, file?.name || "", "resource");
                    if (res.success) {
                      setEditor((prev) => {
                        if (!prev) return prev;
                        return {
                          ...prev,
                          form: {
                            ...prev.form,
                            title: prev.form.title.trim() ? prev.form.title : res.title || prev.form.title,
                            description: prev.form.description.trim() ? prev.form.description : res.description || prev.form.description,
                            format: (res.format as ResourceItem["format"]) || prev.form.format,
                          },
                        };
                      });
                      setScanState("done");
                    } else {
                      setScanState("error");
                    }
                  }
                }}
              />
              {f.fileUrl && scanState === "scanning" && (
                <div className="mt-2 text-[11px] text-[var(--wp-muted)]" role="status">
                  Reading document…
                </div>
              )}
              {f.fileUrl && scanState === "error" && (
                <div className="mt-2 text-[11px] text-amber-400" role="status">
                  Could not auto-read this PDF. Please enter title and description manually.
                </div>
              )}
              {f.fileUrl && scanState === "done" && !f.title.trim() && !f.description.trim() && (
                <div className="mt-2 text-[11px] text-amber-400" role="status">
                  No readable text detected in this PDF. Please enter title and description manually.
                </div>
              )}
            </Box>
          </div>
          <div className="wp-editor-side">
            <Box
              title="Publish"
              foot={
                <>
                  <button type="button" className="wp-link" onClick={() => setEditor(null)}>Cancel</button>
                  <button type="button" className="wp-btn wp-btn-primary" onClick={save}>{editor.id ? "Update" : "Publish"}</button>
                </>
              }
            >
              <Field label="Category">
                <AdminSelect
                  ariaLabel="Resource category"
                  value={f.category}
                  onChange={(v) => set({ category: v })}
                  options={cats.map((c) => ({ value: c, label: c }))}
                  className="w-full !rounded-xl !h-10"
                />
              </Field>
              <Field label="Format">
                <AdminSelect
                  ariaLabel="Resource format"
                  value={f.format}
                  onChange={(v) => set({ format: v as ResourceItem["format"] })}
                  options={[
                    { value: "PDF", label: "PDF" },
                    { value: "DOCX", label: "DOCX" },
                    { value: "Link", label: "Web link" },
                  ]}
                  className="w-full !rounded-xl !h-10"
                />
              </Field>
            </Box>
          </div>
        </div>
        <div className="wp-stickybar">
          <button type="button" className="wp-btn" onClick={() => setEditor(null)}>Cancel</button>
          <button type="button" className="wp-btn wp-btn-primary" onClick={save}>{editor.id ? "Update" : "Publish"}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <LiquidInkHeading as="h1" text="Resources" className="wp-h1" delayMs={40} staggerMs={110} />
        <button type="button" className="wp-btn wp-btn-shader" onClick={() => open()}>
          <span>Add New</span>
        </button>
      </div>
      <Views
        views={[
          { id: "all", label: "All", count: cms.resources.length },
          { id: "trash", label: "Trash", count: trashCount },
        ]}
        current={view}
        onChange={(v) => setView(v as "all" | "trash")}
      />
      {view === "trash" ? (
        <div key="resource-trash" className="wpa-subview-enter">
          <TrashSection entityType="resource" notify={notify} />
        </div>
      ) : (
        <div key={`resource-${view}`} className="wpa-subview-enter space-y-4">
      <div className="wp-toolbar">
        <AdminSelect
          ariaLabel="Filter by category"
          value={cat}
          onChange={setCat}
          options={[
            { value: "all", label: "All categories" },
            ...cats.map((c) => ({ value: c, label: c })),
          ]}
        />
        <span className="wp-count">{list.length} {list.length === 1 ? "item" : "items"}</span>
        <AdminExpandableSearch
          ariaLabel="Search resources"
          value={q}
          onChange={setQ}
          options={list.map((r) => ({
            id: r.id,
            title: r.title,
            meta: `${r.category} · ${r.format}`,
          }))}
          onSelectOption={(opt) => {
            const target = list.find((r) => r.id === opt.id);
            if (target) open(target);
          }}
        />
      </div>
      {(() => {
        const visibleIds = list.map((r) => r.id);
        const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
        return (
          <>
            <AdminBulkBar
              totalCount={visibleIds.length}
              selectedCount={selectedIds.filter((id) => visibleIds.includes(id)).length}
              allSelected={allSelected}
              onToggleAll={() => setSelectedIds(allSelected ? [] : visibleIds)}
              onClear={() => setSelectedIds([])}
              onBulkTrash={async () => {
                const targetIds = selectedIds.filter((id) => visibleIds.includes(id));
                if (targetIds.length === 0) return;
                if (!confirm(`Move ${targetIds.length} selected resource(s) to Trash?`)) return;
                const moved = await cms.bulkDeleteToTrash("resource", targetIds);
                setSelectedIds([]);
                notify(`Moved ${moved} resource(s) to Trash.`);
              }}
            />
            <table className="wp-table">
              <thead>
                <tr>
                  <th className="wp-check-cell">
                    <input
                      type="checkbox"
                      className="wpa-checkbox"
                      aria-label="Select all resources"
                      checked={allSelected}
                      onChange={() => setSelectedIds(allSelected ? [] : visibleIds)}
                    />
                  </th>
                  <AdminSortHeader label="Title" sortKey="title" sort={sort} onChange={setSort} />
                  <AdminSortHeader label="Category" sortKey="category" sort={sort} onChange={setSort} />
                  <AdminSortHeader label="Format" sortKey="format" sort={sort} onChange={setSort} />
                  <AdminSortHeader label="Updated" sortKey="updated" sort={sort} onChange={setSort} isDate />
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id}>
                    <td className="wp-check-cell">
                      <input
                        type="checkbox"
                        className="wpa-checkbox"
                        aria-label={`Select ${r.title}`}
                        checked={selectedIds.includes(r.id)}
                        onChange={(e) => {
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, r.id]))
                              : prev.filter((id) => id !== r.id)
                          );
                        }}
                      />
                    </td>
                    <td data-label="Title">
                      <button type="button" className="wp-rowtitle" onClick={() => open(r)}>{r.title}</button>
                      <div className="wp-actions">
                        <button type="button" onClick={() => open(r)}>Edit</button>
                        <span> | </span>
                        <button
                          type="button"
                          className="wp-danger"
                          onClick={async () => {
                            if (confirm(`Move “${r.title}” to Trash?`)) {
                              cms.deleteResource(r.id);
                              const res = await cms.flushPushNow();
                              if (res.success) {
                                notify(`Resource moved to Trash. Auto-deletes after ${cms.trashRetentionDays} days.`);
                              } else {
                                notify(res.error || "Save failed — check connection or sign in again.");
                              }
                            }
                          }}
                        >
                          Move to Trash
                        </button>
                        <span> | </span>
                        {r.fileUrl ? <a href={r.fileUrl} target="_blank" rel="noopener noreferrer">Open file</a> : <span className="wp-muted">No file</span>}
                      </div>
                    </td>
                    <td data-label="Category">{r.category}</td>
                    <td data-label="Format">{r.format}</td>
                    <td data-label="Updated">{r.updatedAt}</td>
                  </tr>
                ))}
                {list.length === 0 && <tr><td colSpan={5} className="wp-empty">{q || cat !== "all" ? "No resources match." : "No resources yet. Use Add New to upload one."}</td></tr>}
              </tbody>
            </table>
          </>
        );
      })()}
        </div>
      )}
    </div>
  );
}

/* EVENTS (BDS tournaments + public debate calendar with approvals) */

type Kind = "bds" | "circuit";

interface EventForm {
  title: string;
  organizer: string;
  locationType: "Offline" | "Online" | "Hybrid" | "TBA";
  city: string;
  venue: string;
  venueMapUrl: string;
  categories: TournamentCategory[];
  format: string;
  customFormat: string;
  startDate: string;
  endDate: string;
  feeAmount: number | string;
  feeCurrency: string;
  feeNote: string;
  isFeeTba: boolean;
  totalSlots: number | string;
  isSlotsTba: boolean;
  slotsFilled: number;
  facebookEventUrl: string;
  isFacebookUrlTba: boolean;
  preRegUrl: string;
  isPreRegTba: boolean;
  imageUrl: string;
  description: string;
  status: string;
  activeFormId: string;
  attachedFormIds: string[];
  activeFormType: EventFormPhase;
  preRegForm: PreRegFormConfig;
  slotConfirmationForm: PreRegFormConfig;
}

const isTba = (v?: string) => (v || "").trim().toUpperCase() === "TBA";

function blankForm(kind: Kind): EventForm {
  return {
    title: "",
    organizer: kind === "bds" ? "Bangladesh Debaters Society" : "",
    locationType: "Offline",
    city: "Dhaka",
    venue: "",
    venueMapUrl: "",
    categories: ["Open"],
    format: "AP",
    customFormat: "",
    startDate: "",
    endDate: "",
    feeAmount: kind === "bds" ? 2500 : 2000,
    feeCurrency: "BDT",
    feeNote: "/ Team",
    isFeeTba: false,
    totalSlots: kind === "bds" ? 64 : 32,
    isSlotsTba: false,
    slotsFilled: 0,
    facebookEventUrl: "",
    isFacebookUrlTba: false,
    preRegUrl: "",
    isPreRegTba: false,
    imageUrl: "",
    description: "",
    status: kind === "bds" ? "Pre-Registration Open" : "Verified",
    activeFormId: "",
    attachedFormIds: [],
    activeFormType: "pre_registration",
    preRegForm: createDefaultPreRegForm(["Open"]),
    slotConfirmationForm: createDefaultSlotConfirmationForm(["Open"]),
  };
}

function toForm(item: TournamentItem | CircuitTournamentItem, kind: Kind): EventForm {
  const fee = parseFeeString(item.teamFee);
  const custom = !TOURNAMENT_FORMATS.includes(item.format as never);
  const locTba = item.locationType === "TBA" || item.city === "TBA" || Boolean(item.isLocationTba);
  const slotsTba = item.totalSlots === "TBA" || Boolean(item.isSlotsTba);
  return {
    title: item.title,
    organizer: item.organizer || (kind === "bds" ? "Bangladesh Debaters Society" : ""),
    locationType: item.locationType || (item.city?.toLowerCase().includes("online") ? "Online" : locTba ? "TBA" : "Offline"),
    city: item.city && item.city !== "TBA" && !item.city.toLowerCase().includes("online") ? item.city : "Dhaka",
    venue: item.venue || "",
    venueMapUrl: item.venueMapUrl || "",
    categories: getTournamentCategories(item),
    format: custom ? "Custom" : item.format || "AP",
    customFormat: custom ? item.format : "",
    startDate: item.startDate || "",
    endDate: item.endDate || "",
    feeAmount: fee.amount,
    feeCurrency: fee.currency,
    feeNote: fee.note,
    isFeeTba: fee.isTba || Boolean(item.isFeeTba),
    totalSlots: slotsTba ? "" : item.totalSlots ?? "",
    isSlotsTba: slotsTba,
    slotsFilled: item.slotsFilled || 0,
    facebookEventUrl: isTba(item.facebookEventUrl) ? "" : item.facebookEventUrl || "",
    isFacebookUrlTba: isTba(item.facebookEventUrl) || Boolean(item.isFacebookUrlTba),
    preRegUrl: isTba(item.preRegUrl) ? "" : item.preRegUrl || "",
    isPreRegTba: isTba(item.preRegUrl) || Boolean(item.isPreRegTba),
    imageUrl: item.imageUrl || "",
    description: item.description || "",
    status: item.status,
    activeFormId: kind === "bds" ? (item as TournamentItem).activeFormId || "" : "",
    attachedFormIds: kind === "bds" && Array.isArray((item as TournamentItem).attachedFormIds)
      ? [...((item as TournamentItem).attachedFormIds || [])]
      : [],
    activeFormType:
      kind === "bds" && (item as TournamentItem).activeFormType === "slot_confirmation"
        ? "slot_confirmation"
        : "pre_registration",
    preRegForm:
      kind === "bds" && (item as TournamentItem).preRegForm
        ? (item as TournamentItem).preRegForm!
        : createDefaultPreRegForm(getTournamentCategories(item)),
    slotConfirmationForm:
      kind === "bds" && (item as TournamentItem).slotConfirmationForm
        ? (item as TournamentItem).slotConfirmationForm!
        : createDefaultSlotConfirmationForm(getTournamentCategories(item)),
  };
}

function toPayload(f: EventForm, kind: Kind) {
  const format = f.format === "Custom" && f.customFormat.trim() ? f.customFormat.trim() : f.format === "Custom" ? "AP" : f.format;
  const city = f.locationType === "Online" ? "Online" : f.locationType === "TBA" ? "TBA" : f.city || "Dhaka";
  const base = {
    title: f.title.trim(),
    organizer: f.organizer.trim() || (kind === "bds" ? "Bangladesh Debaters Society" : ""),
    locationType: f.locationType,
    city,
    venue: f.locationType === "Online" || f.locationType === "TBA" ? "" : f.venue,
    venueMapUrl: f.locationType === "Online" || f.locationType === "TBA" ? "" : f.venueMapUrl,
    isLocationTba: f.locationType === "TBA",
    category: f.categories.join(", "),
    categories: f.categories,
    format,
    customFormat: f.format === "Custom" ? f.customFormat : "",
    startDate: f.startDate,
    endDate: f.endDate,
    dates: formatDateRange(f.startDate, f.endDate),
    teamFee: formatFeeString(f.feeAmount, f.feeCurrency, f.feeNote, f.isFeeTba),
    feeAmount: f.feeAmount,
    feeCurrency: f.feeCurrency,
    feeNote: f.feeNote,
    isFeeTba: f.isFeeTba,
    totalSlots: f.isSlotsTba ? ("TBA" as const) : Number(f.totalSlots) || 0,
    isSlotsTba: f.isSlotsTba,
    slotsFilled: Number(f.slotsFilled) || 0,
    facebookEventUrl: f.isFacebookUrlTba ? "TBA" : f.facebookEventUrl.trim(),
    isFacebookUrlTba: f.isFacebookUrlTba,
    preRegUrl: f.isPreRegTba ? "TBA" : f.preRegUrl.trim(),
    isPreRegTba: f.isPreRegTba,
    imageUrl: f.imageUrl,
    description: f.description,
  };
  return kind === "bds"
    ? {
        ...base,
        status: f.status as TournamentItem["status"],
        activeFormId: f.activeFormId || undefined,
        attachedFormIds: f.attachedFormIds.length > 0 ? f.attachedFormIds : undefined,
        activeFormType: f.activeFormType,
        preRegForm: f.preRegForm,
        slotConfirmationForm: f.slotConfirmationForm,
      }
    : { ...base, status: f.status as CircuitTournamentItem["status"] };
}

function statusLabel(kind: Kind, s: string) {
  if (kind === "circuit") {
    if (s === "Pending Review") return "Pending Review (Awaiting Approval)";
    if (s === "Verified") return "Verified (Approved)";
    if (s === "Event Not Launched") return "Event Not Launched";
    if (s === "Pre-Registration Open") return "Pre-Reg Open";
    if (s === "Registration Closed") return "Reg Closed";
  }
  return s;
}

function getPublicBaseOrigin(): string {
  if (typeof window === "undefined") return "";
  const { protocol, hostname, port } = window.location;
  const publicHost = hostname.replace(/^(desk|admin|executive)\./i, "");
  const portPart = port ? `:${port}` : "";
  return `${protocol}//${publicHost}${portPart}`;
}

function buildShareableEventUrl(t: { id: string; title: string }): string {
  return `${getPublicBaseOrigin()}/events/${encodeURIComponent(getEventSlug(t))}`;
}

function buildShareableFormUrl(
  t: { id: string; title: string },
  formOrSlug: string | { id: string; name: string; kind: EventFormPhase; config: PreRegFormConfig }
): string {
  const formSlug = typeof formOrSlug === "string" ? formOrSlug : getFormSlug(formOrSlug);
  return `${getPublicBaseOrigin()}/events/${encodeURIComponent(getEventSlug(t))}/${encodeURIComponent(formSlug)}`;
}

export function EventsManager({
  kind,
  notify,
  autoNew,
  onOpenFormBuilder,
}: {
  kind: Kind;
  notify: Notify;
  autoNew?: number;
  onOpenFormBuilder?: () => void;
}) {
  const cms = useCMS();
  const isBds = kind === "bds";
  const items = (isBds ? cms.tournaments : cms.circuitTournaments) as (TournamentItem | CircuitTournamentItem)[];
  const noun = isBds ? "tournament" : "external tournament";

  const [view, setView] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortState | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [editor, setEditor] = useState<{ id: string | null; form: EventForm } | null>(null);
  const [fbAutoFillStatus, setFbAutoFillStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [fbAutoFillError, setFbAutoFillError] = useState("");
  const lastFetchedFbUrlRef = useRef("");
  const [copyFormPicker, setCopyFormPicker] = useState<{
    eventId: string;
    eventTitle: string;
    forms: { id: string; slug: string; label: string; ctaLabel: string }[];
  } | null>(null);

  useEffect(() => {
    setSelectedIds([]);
  }, [view, q, kind]);

  const open = (it?: TournamentItem | CircuitTournamentItem) => {
    setErr("");
    setFbAutoFillStatus("idle");
    setFbAutoFillError("");
    lastFetchedFbUrlRef.current = "";
    setEditor(it ? { id: it.id, form: toForm(it, kind) } : { id: null, form: blankForm(kind) });
  };
  useAutoNew(autoNew, () => open());

  const handleFbAutoFill = useCallback(async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    if (lastFetchedFbUrlRef.current === trimmed && fbAutoFillStatus === "success") return;

    lastFetchedFbUrlRef.current = trimmed;
    setFbAutoFillStatus("loading");
    setFbAutoFillError("");

    try {
      const normalized = /^(www\.|m\.|web\.)?facebook\.com\/|^fb\.me\//i.test(trimmed)
        ? `https://${trimmed}`
        : trimmed;
      const res = await fetch("/api/cms/fb-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalized }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data) {
        lastFetchedFbUrlRef.current = "";
        setFbAutoFillStatus("error");
        setFbAutoFillError(
          json?.error || "Could not auto-read this event — please fill in details manually."
        );
        return;
      }

      const d = json.data;
      setEditor((prev) => {
        if (!prev) return prev;
        const nextFormatRaw = typeof d.format === "string" ? d.format : "";
        const isKnownFormat = TOURNAMENT_FORMATS.includes(nextFormatRaw as (typeof TOURNAMENT_FORMATS)[number]);
        return {
          ...prev,
          form: {
            ...prev.form,
            ...(d.title ? { title: d.title } : {}),
            ...(d.organizer ? { organizer: d.organizer } : {}),
            ...(d.startDate ? { startDate: d.startDate } : {}),
            ...(d.endDate ? { endDate: d.endDate } : {}),
            ...(d.venue ? { venue: d.venue } : {}),
            ...(d.city ? { city: d.city } : {}),
            ...(d.locationType === "Online" || d.locationType === "Hybrid" || d.locationType === "Offline"
              ? { locationType: d.locationType }
              : {}),
            ...(nextFormatRaw
              ? isKnownFormat
                ? { format: nextFormatRaw, customFormat: "" }
                : { format: "Custom", customFormat: nextFormatRaw }
              : {}),
            ...(Array.isArray(d.categories) && d.categories.length > 0
              ? { categories: d.categories as TournamentCategory[] }
              : {}),
            ...(d.imageUrl ? { imageUrl: d.imageUrl } : {}),
            ...(d.description ? { description: d.description } : {}),
            ...(d.feeAmount
              ? {
                  feeAmount: d.feeAmount,
                  isFeeTba: false,
                  ...(d.feeCurrency ? { feeCurrency: d.feeCurrency } : {}),
                }
              : {}),
            ...(d.totalSlots ? { totalSlots: d.totalSlots, isSlotsTba: false } : {}),
            ...(d.preRegUrl && !(isBds && prev.form.activeFormId)
              ? { preRegUrl: d.preRegUrl, isPreRegTba: false }
              : {}),
            ...(d.facebookEventUrl
              ? { facebookEventUrl: d.facebookEventUrl, isFacebookUrlTba: false }
              : {}),
          },
        };
      });

      setFbAutoFillStatus("success");
      notify("Event details auto-filled from Facebook link.");
    } catch {
      lastFetchedFbUrlRef.current = "";
      setFbAutoFillStatus("error");
      setFbAutoFillError("Could not reach auto-fill service — please fill in details manually.");
    }
  }, [fbAutoFillStatus, isBds, notify]);

  const activeFbUrl = editor?.form.facebookEventUrl || "";
  const activeFbTba = editor?.form.isFacebookUrlTba ?? false;
  useEffect(() => {
    if (!editor || activeFbTba) return;
    const candidate = activeFbUrl.trim();
    if (!candidate) return;
    const looksLikeFbEvent =
      /^(https:\/\/)?(www\.|m\.|web\.)?facebook\.com\/(events\/(?:s\/[^/]+\/)?\d+|share\/)/i.test(candidate) ||
      /^(https:\/\/)?fb\.me\/e\//i.test(candidate);
    if (!looksLikeFbEvent) return;

    const timer = setTimeout(() => {
      void handleFbAutoFill(candidate);
    }, 500);
    return () => clearTimeout(timer);
  }, [editor, activeFbUrl, activeFbTba, handleFbAutoFill]);

  const pending = !isBds ? (items as CircuitTournamentItem[]).filter((c) => c.status === "Pending Review") : [];
  const trashEntityType = isBds ? "tournament" : "circuit";
  const trashCount = cms.trash.filter((t) => t.entityType === trashEntityType).length;

  const views = isBds
    ? [
        { id: "all", label: "All", count: items.length },
        { id: "Pre-Registration Open", label: "Open", count: items.filter((i) => i.status === "Pre-Registration Open").length },
        { id: "Pre-Registration Scheduled", label: "Scheduled", count: items.filter((i) => i.status === "Pre-Registration Scheduled").length },
        { id: "Registration Closed", label: "Closed", count: items.filter((i) => i.status === "Registration Closed").length },
        { id: "trash", label: "Trash", count: trashCount },
      ]
    : [
        { id: "all", label: "All", count: items.length },
        { id: "Pending Review", label: "Pending Approval", count: pending.length },
        { id: "Verified", label: "Approved / Verified", count: items.filter((i) => i.status === "Verified").length },
        { id: "Event Not Launched", label: "Event Not Launched", count: items.filter((i) => i.status === "Event Not Launched").length },
        { id: "trash", label: "Trash", count: trashCount },
      ];

  const list = sortItemsByState(
    items.filter((i) => {
      const s = q.trim().toLowerCase();
      const inView =
        view === "all"
          ? true
          : view === "published"
          ? i.status !== "Pending Review"
          : i.status === view;
      return inView && (!s || i.title.toLowerCase().includes(s) || (i.organizer || "").toLowerCase().includes(s) || (i.city || "").toLowerCase().includes(s));
    }),
    sort,
    {
      title: (i) => i.title || "",
      col2: (i) => (isBds ? (Date.parse(i.startDate || i.dates || "") || 0) : (i.organizer || "")),
      col3: (i) => (isBds ? (i.city || i.venue || "") : (Date.parse(i.startDate || i.dates || "") || 0)),
      col4: (i) => i.status || "",
    }
  );

  const validate = (f: EventForm): string => {
    if (!f.title.trim()) return "Add a title.";
    if (!isBds && !f.organizer.trim()) return "Add the organizer.";
    if (f.categories.length === 0) return "Pick at least one category.";
    if (f.startDate && f.endDate && f.endDate < f.startDate) return "The end date is before the start date.";
    if (f.format === "Custom" && !f.customFormat.trim()) return "Name the custom debate format.";
    return "";
  };

  const save = async (approve = false) => {
    if (!editor) return;
    const msg = validate(editor.form);
    if (msg) return setErr(msg);
    const payload = toPayload(editor.form, kind);
    const isEdit = Boolean(editor.id);
    if (isBds) {
      if (editor.id) cms.updateTournament(editor.id, payload as Partial<TournamentItem>);
      else cms.addTournament(payload as Omit<TournamentItem, "id">);
    } else if (editor.id) {
      const finalStatus = approve ? "Verified" : (payload as CircuitTournamentItem).status;
      cms.updateCircuitTournament(editor.id, { ...payload, status: finalStatus } as Partial<CircuitTournamentItem>);
      if (approve) cms.approveCircuitTournament(editor.id);
    } else {
      await cms.addCircuitTournament({ ...(payload as Omit<CircuitTournamentItem, "id">), status: approve ? "Verified" : (payload as CircuitTournamentItem).status || "Verified" });
    }
    setEditor(null);
    const res = await cms.flushPushNow();
    if (!res.success) {
      notify(res.error || "Save failed — check connection or sign in again.");
      return;
    }
    if (isBds) {
      notify(isEdit ? "Tournament updated. Live on the site." : "Tournament published. Live on the site.");
    } else if (isEdit) {
      notify(approve ? "Approved! External tournament is now live on directory." : "External tournament updated. Live on directory.");
    } else {
      notify("External tournament published. Live on directory.");
    }
  };

  const remove = async (it: TournamentItem | CircuitTournamentItem) => {
    const rejecting = !isBds && it.status === "Pending Review";
    const ask = rejecting ? `Reject and move “${it.title}” to Trash?` : `Move “${it.title}” to Trash?`;
    if (!confirm(ask)) return;
    if (isBds) cms.deleteTournament(it.id);
    else cms.deleteCircuitTournament(it.id);
    notify(
      rejecting
        ? `Submission moved to Trash. Auto-deletes after ${cms.trashRetentionDays} days.`
        : `${isBds ? "Tournament" : "External tournament"} moved to Trash. Auto-deletes after ${cms.trashRetentionDays} days.`
    );
    const res = await cms.flushPushNow();
    if (!res.success) {
      notify(res.error || "Sync failed — check connection or sign in again.");
    }
  };

  const duplicate = async (it: TournamentItem) => {
    const { id: _id, ...rest } = it;
    cms.addTournament({ ...rest, title: `${it.title} (copy)`, status: "Pre-Registration Scheduled" });
    const res = await cms.flushPushNow();
    if (res.success) {
      notify("Copy created. Edit its dates and publish when ready.");
    } else {
      notify(res.error || "Save failed — check connection or sign in again.");
    }
  };

  if (editor) {
    const f = editor.form;
    const set = (patch: Partial<EventForm>) => setEditor({ ...editor, form: { ...f, ...patch } });
    const original = editor.id ? items.find((i) => i.id === editor.id) : undefined;
    const isPending = !isBds && (original?.status === "Pending Review" || f.status === "Pending Review");
    const physical = f.locationType === "Offline" || f.locationType === "Hybrid";
    const hasExternalPreRegLink = Boolean(
      !f.isPreRegTba && f.preRegUrl.trim() && f.preRegUrl.trim().toUpperCase() !== "TBA"
    );
    const hasConnectedBdsForm = Boolean(isBds && (f.activeFormId || f.attachedFormIds.length > 0));

    const actions = (
      <>
        <button type="button" className="wp-link" onClick={() => setEditor(null)}>Cancel</button>
        {isPending ? (
          <>
            <button type="button" className="wp-btn" onClick={() => save(false)}>Save Draft</button>
            <button type="button" className="wp-btn wp-btn-primary" onClick={() => save(true)}>Approve &amp; Publish</button>
          </>
        ) : (
          <button type="button" className="wp-btn wp-btn-primary" onClick={() => save(false)}>
            {editor.id ? "Update & Save" : "Publish"}
          </button>
        )}
      </>
    );

    return (
      <div className="wp-wrap">
        <div className="wp-head">
          <h1 className="wp-h1">{editor.id ? `Edit ${isBds ? "Tournament" : "External Tournament"}` : `Add New ${isBds ? "Tournament" : "External Tournament"}`}</h1>
          <div className="flex items-center gap-2 flex-wrap">
            {isBds && editor.id && (
              <button
                type="button"
                className="wp-btn"
                onClick={() => {
                  const url = buildShareableEventUrl({
                    id: editor.id!,
                    title: f.title || editor.id!,
                  });
                  navigator.clipboard?.writeText(url).then(() => notify("Event link copied!")).catch(() => {});
                }}
              >
                Copy Event Link
              </button>
            )}
            <button type="button" className="wp-btn" onClick={() => setEditor(null)}>← All {isBds ? "Tournaments" : "External Tournaments"}</button>
          </div>
        </div>
        {isPending && (
          <Notice tone="info">
            This tournament is <strong>awaiting approval</strong>. Check the details below and click &ldquo;Approve &amp; Publish&rdquo; to publish it live to the public directory.
          </Notice>
        )}
        {err && <Notice tone="error">{err}</Notice>}

        <div className="wp-editor">
          <div className="wp-editor-main">
            <Box title="Facebook Event Link (Auto-Fill)">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    disabled={f.isFacebookUrlTba}
                    value={f.facebookEventUrl}
                    onChange={(e) => {
                      set({ facebookEventUrl: e.target.value });
                      if (fbAutoFillError) setFbAutoFillError("");
                      if (fbAutoFillStatus !== "idle") setFbAutoFillStatus("idle");
                    }}
                    placeholder="https://www.facebook.com/events/..."
                    className="flex-1"
                  />
                  {!f.isFacebookUrlTba && (
                    <button
                      type="button"
                      className="wp-btn wp-btn-primary shrink-0"
                      disabled={fbAutoFillStatus === "loading" || !f.facebookEventUrl.trim()}
                      onClick={() => void handleFbAutoFill(f.facebookEventUrl)}
                    >
                      {fbAutoFillStatus === "loading" ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" strokeWidth={1.6} />
                      ) : (
                        <ArrowDownToLine className="w-3.5 h-3.5" strokeWidth={1.6} />
                      )}
                      <span>{fbAutoFillStatus === "loading" ? "Fetching…" : "Auto-Fill"}</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="wp-check">
                    <input
                      type="checkbox"
                      checked={f.isFacebookUrlTba}
                      onChange={(e) => {
                        set({
                          isFacebookUrlTba: e.target.checked,
                          facebookEventUrl: e.target.checked ? "TBA" : "",
                        });
                      }}
                    />
                    <span>Mark as TBA</span>
                  </label>
                  {fbAutoFillStatus === "success" && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>Details fetched from Facebook</span>
                    </span>
                  )}
                </div>
                {fbAutoFillStatus === "error" && fbAutoFillError && (
                  <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">{fbAutoFillError}</p>
                )}
              </Box>

            <input className="wp-title-input" placeholder="Tournament Title" value={f.title} onChange={(e) => set({ title: e.target.value })} autoFocus />

            <Box title="About">
              <textarea rows={5} placeholder="Short description shown on the event card" value={f.description} onChange={(e) => set({ description: e.target.value })} />
            </Box>

            <Box title="Date &amp; place">
              <div className="wp-grid">
                <Field label="Starts">
                  <AdminDatePicker
                    ariaLabel="Start date"
                    value={f.startDate}
                    onChange={(iso) => set({ startDate: iso })}
                    clearable
                  />
                </Field>
                <Field label="Ends">
                  <AdminDatePicker
                    ariaLabel="End date"
                    value={f.endDate}
                    min={f.startDate}
                    onChange={(iso) => set({ endDate: iso })}
                    clearable
                  />
                </Field>
                <Field label="Mode">
                  <AdminSelect
                    ariaLabel="Event mode"
                    value={f.locationType}
                    onChange={(v) => set({ locationType: v as EventForm["locationType"] })}
                    options={[
                      { value: "Offline", label: "In person" },
                      { value: "Online", label: "Online" },
                      { value: "Hybrid", label: "Hybrid" },
                      { value: "TBA", label: "To be announced" },
                    ]}
                    className="w-full !rounded-xl !h-10"
                  />
                </Field>
                {physical && (
                  <Field label="City / division">
                    <input list="bd-divisions" value={f.city} onChange={(e) => set({ city: e.target.value })} />
                    <datalist id="bd-divisions">{BANGLADESH_DIVISIONS.map((d) => <option key={d} value={d} />)}</datalist>
                  </Field>
                )}
                {physical && <Field label="Venue"><input value={f.venue} onChange={(e) => set({ venue: e.target.value })} placeholder="e.g. Dhaka University campus" /></Field>}
                {physical && <Field label="Map link"><input value={f.venueMapUrl} onChange={(e) => set({ venueMapUrl: e.target.value })} placeholder="https://maps.google.com/…" /></Field>}
              </div>
            </Box>

            <Box title="Competition">
              <div className="wp-grid">
                <Field label={isBds ? "Organizer" : "Organizer (required)"}>
                  <input value={f.organizer} onChange={(e) => set({ organizer: e.target.value })} />
                </Field>
                <Field label="Debate format">
                  <AdminSelect
                    ariaLabel="Debate format"
                    value={f.format}
                    onChange={(v) => set({ format: v })}
                    options={[
                      ...TOURNAMENT_FORMATS.map((t) => ({
                        value: t,
                        label: `${TOURNAMENT_FORMAT_META[t].full} (${t})`,
                      })),
                      { value: "Custom", label: "Other…" },
                    ]}
                    className="w-full !rounded-xl !h-10"
                  />
                </Field>
                {f.format === "Custom" && <Field label="Format name"><input value={f.customFormat} onChange={(e) => set({ customFormat: e.target.value })} /></Field>}
              </div>
              <fieldset className="wp-fieldset">
                <legend className="wp-label">Categories</legend>
                <div className="wp-checks">
                  {TOURNAMENT_CATEGORIES.map((c) => (
                    <label key={c} className="wp-check">
                      <input
                        type="checkbox"
                        checked={f.categories.includes(c)}
                        onChange={(e) => set({ categories: e.target.checked ? [...f.categories, c] : f.categories.filter((x) => x !== c) })}
                      />
                      <span>{TOURNAMENT_CATEGORY_META[c].full}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </Box>

            <Box title="Registration">
              <div className="wp-grid">
                <Field label="Fee per team">
                  <div className="wp-inline">
                    <input type="number" min={0} disabled={f.isFeeTba} value={f.feeAmount} onChange={(e) => set({ feeAmount: e.target.value })} />
                    <AdminSelect
                      ariaLabel="Currency"
                      disabled={f.isFeeTba}
                      value={f.feeCurrency}
                      onChange={(v) => set({ feeCurrency: v })}
                      options={SUPPORTED_CURRENCIES.map((c) => ({ value: c.code, label: c.code }))}
                      className="!rounded-xl !h-10 shrink-0"
                    />
                  </div>
                  <label className="wp-check"><input type="checkbox" checked={f.isFeeTba} onChange={(e) => set({ isFeeTba: e.target.checked })} /><span>Fee not announced yet</span></label>
                </Field>
                <Field label="Team slots">
                  <div className="wp-inline">
                    <input type="number" min={0} disabled={f.isSlotsTba} value={f.totalSlots} onChange={(e) => set({ totalSlots: e.target.value })} />
                    {isBds && <input type="number" min={0} aria-label="Slots filled" title="Slots filled" value={f.slotsFilled} onChange={(e) => set({ slotsFilled: Number(e.target.value) })} />}
                  </div>
                  <span className="wp-hint">{isBds ? "Total · filled so far" : "Total"}</span>
                  <label className="wp-check"><input type="checkbox" checked={f.isSlotsTba} onChange={(e) => set({ isSlotsTba: e.target.checked })} /><span>Slots not announced yet</span></label>
                </Field>
                <Field
                  label="Registration link"
                  hint={
                    isBds
                      ? hasConnectedBdsForm
                        ? "Disabled because a dedicated BDS Form Builder form is connected below. Disconnect the form to use an external link."
                        : "Optional external registration link (e.g. Google Forms). Leave empty to connect a dedicated BDS form below."
                      : undefined
                  }
                >
                  <input
                    disabled={f.isPreRegTba || hasConnectedBdsForm}
                    value={f.preRegUrl}
                    onChange={(e) => set({ preRegUrl: e.target.value })}
                    placeholder="https://forms.gle/…"
                    style={{ opacity: hasConnectedBdsForm ? 0.55 : 1 }}
                  />
                  <label className="wp-check" style={{ opacity: hasConnectedBdsForm ? 0.55 : 1 }}>
                    <input
                      type="checkbox"
                      disabled={hasConnectedBdsForm}
                      checked={f.isPreRegTba}
                      onChange={(e) => set({ isPreRegTba: e.target.checked })}
                    />
                    <span>Not announced yet</span>
                  </label>
                </Field>
              </div>
            </Box>

            {isBds && (() => {
              const allForms = cms.tournamentForms;
              const getFormLabel = (tf: (typeof allForms)[number]) =>
                tf.config.title?.trim() || tf.name || "Untitled Form";
              const publishedForms = allForms.filter((tf) => tf.status === "published");
              const draftForms = allForms.filter((tf) => tf.status !== "published");
              const primaryForm = allForms.find((tf) => tf.id === f.activeFormId) || null;
              const secondaryId = f.attachedFormIds[0] || "";
              const secondaryForm =
                secondaryId && secondaryId !== f.activeFormId
                  ? allForms.find((tf) => tf.id === secondaryId) || null
                  : null;
              const connectedFormsList = [primaryForm, secondaryForm].filter(
                (x): x is NonNullable<typeof x> => Boolean(x)
              );

              return (
                <Box title="Connected Forms">
                  {hasExternalPreRegLink && (
                    <div
                      style={{
                        padding: "8px 12px",
                        marginBottom: "10px",
                        borderRadius: "8px",
                        border: "1px solid #F59E0B55",
                        background: "#FEF3C733",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#B45309",
                      }}
                    >
                      Disabled because an external Registration Link is set above. Clear the external link to connect a BDS form.
                    </div>
                  )}
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                      opacity: hasExternalPreRegLink ? 0.55 : 1,
                      pointerEvents: hasExternalPreRegLink ? "none" : "auto",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      {onOpenFormBuilder && (
                        <button
                          type="button"
                          className="wp-btn"
                          disabled={hasExternalPreRegLink}
                          onClick={onOpenFormBuilder}
                        >
                          Open Form Builder →
                        </button>
                      )}
                    </div>

                    <div className="wp-grid">
                      <Field label="Primary Form">
                        <AdminSelect
                          ariaLabel="Primary connected registration form"
                          disabled={hasExternalPreRegLink}
                          value={f.activeFormId}
                          onChange={(v) => {
                            const picked = allForms.find((tf) => tf.id === v);
                            set({
                              activeFormId: v,
                              attachedFormIds: f.attachedFormIds.filter((id) => id && id !== v),
                              activeFormType: picked?.kind || "pre_registration",
                            });
                          }}
                          options={[
                            { value: "", label: "— No form connected —" },
                            ...publishedForms.map((tf) => ({
                              value: tf.id,
                              label: `${getFormLabel(tf)} (Published)`,
                            })),
                            ...draftForms.map((tf) => ({
                              value: tf.id,
                              label: `${getFormLabel(tf)} (Draft)`,
                            })),
                          ]}
                          className="w-full !rounded-xl !h-10"
                        />
                      </Field>

                      <Field label="Second Form (Optional)">
                        <AdminSelect
                          ariaLabel="Second connected registration form"
                          disabled={hasExternalPreRegLink}
                          value={secondaryId}
                          onChange={(v) => {
                            set({
                              attachedFormIds: v && v !== f.activeFormId ? [v] : [],
                            });
                          }}
                          options={[
                            { value: "", label: "— None —" },
                            ...publishedForms
                              .filter((tf) => tf.id !== f.activeFormId)
                              .map((tf) => ({
                                value: tf.id,
                                label: `${getFormLabel(tf)} (Published)`,
                              })),
                            ...draftForms
                              .filter((tf) => tf.id !== f.activeFormId)
                              .map((tf) => ({
                                value: tf.id,
                                label: `${getFormLabel(tf)} (Draft)`,
                              })),
                          ]}
                          className="w-full !rounded-xl !h-10"
                        />
                      </Field>
                    </div>

                    {connectedFormsList
                      .filter((cf) => cf.status !== "published")
                      .map((cf) => (
                        <div
                          key={`draft-${cf.id}`}
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                            padding: "8px 12px",
                            borderRadius: "8px",
                            border: "1px solid #F59E0B55",
                            background: "#FEF3C733",
                          }}
                        >
                          <span className="wp-hint" style={{ margin: 0, color: "#B45309", fontWeight: 600 }}>
                            “{getFormLabel(cf)}” is currently a Draft. Publish it so participants can submit.
                          </span>
                          <button
                            type="button"
                            className="wp-btn wp-btn-primary"
                            onClick={() => {
                              cms.updateTournamentForm(cf.id, { status: "published" });
                              notify(`"${getFormLabel(cf)}" published!`);
                            }}
                          >
                            Publish Form Now
                          </button>
                        </div>
                      ))}

                    {/* Shareable Direct Links */}
                    {editor.id && connectedFormsList.length > 0 ? (
                      connectedFormsList.map((cf) => {
                        const url = buildShareableFormUrl({ id: editor.id!, title: f.title || editor.id! }, cf);
                        return (
                          <div
                            key={`share-${cf.id}`}
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              padding: "8px 12px",
                              borderRadius: "8px",
                              border: "1px solid var(--wp-line, #E6E6EA)",
                              background: "var(--wp-card, #FFFFFF)",
                            }}
                          >
                            <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                              <span className="wp-hint" style={{ margin: 0, display: "block", fontWeight: 600 }}>
                                Connected: {getFormLabel(cf)}
                              </span>
                              <code style={{ fontSize: "11px", color: "var(--wp-muted, #6E717A)", wordBreak: "break-all" }}>
                                {url}
                              </code>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                              <button
                                type="button"
                                className="wp-btn"
                                onClick={() => {
                                  navigator.clipboard?.writeText(url).then(() => notify("Shareable form link copied!")).catch(() => {});
                                }}
                              >
                                Copy Link
                              </button>
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="wp-btn"
                              >
                                Open
                              </a>
                            </div>
                          </div>
                        );
                      })
                    ) : !editor.id && connectedFormsList.length > 0 ? (
                      <p className="wp-hint" style={{ margin: 0 }}>
                        Publish this event to generate shareable direct links for the connected forms.
                      </p>
                    ) : null}
                  </div>
                </Box>
              );
            })()}
          </div>

          <div className="wp-editor-side">
            <Box title="Publish &amp; Status" foot={actions}>
              {isBds ? (
                <>
                  <Field label="Registration status">
                    <AdminSelect
                      ariaLabel="Registration status"
                      value={f.status}
                      onChange={(v) => set({ status: v })}
                      options={[
                        { value: "Pre-Registration Open", label: "Pre-Registration Open" },
                        { value: "Pre-Registration Scheduled", label: "Pre-Registration Scheduled" },
                        { value: "Registration Closed", label: "Registration Closed" },
                      ]}
                      className="w-full !rounded-xl !h-10"
                    />
                  </Field>
                </>
              ) : (
                <>
                  <Field label="Directory Verification Status">
                    <AdminSelect
                      ariaLabel="Directory Verification Status"
                      value={f.status}
                      onChange={(v) => set({ status: v })}
                      options={[
                        { value: "Verified", label: "Verified (Approved & Live)" },
                        { value: "Pending Review", label: "Pending Review (Awaiting Approval)" },
                        { value: "Event Not Launched", label: "Event Not Launched" },
                        { value: "Pre-Registration Open", label: "Pre-Registration Open" },
                        { value: "Registration Closed", label: "Registration Closed" },
                      ]}
                      className="w-full !rounded-xl !h-10"
                    />
                  </Field>
                  {isPending && (
                    <div className="wp-notice is-info" style={{ marginTop: "8px", padding: "8px", fontSize: "12px" }}>
                      <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                      <span><strong>Awaiting Approval</strong>: This submission is hidden from the public directory until approved.</span>
                    </div>
                  )}
                </>
              )}
            </Box>
            <Box title="Banner image">
              <Upload folder="banners" accept="image/*" label="image" preview value={f.imageUrl} onChange={(url) => set({ imageUrl: url })} />
            </Box>
          </div>
        </div>
        <div className="wp-stickybar">{actions}</div>
      </div>
    );
  }

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <LiquidInkHeading
          as="h1"
          text={isBds ? "BDS Tournaments" : "External Tournaments"}
          segments={isBds ? ["BDS", "Tournaments"] : ["External", "Tournaments"]}
          className="wp-h1"
          delayMs={40}
          staggerMs={110}
        />
        <button type="button" className="wp-btn wp-btn-shader" onClick={() => open()}>
          <span>Add New</span>
        </button>
      </div>

      {!isBds && pending.length > 0 && view !== "Pending Review" && (
        <Notice tone="info">
          <strong>{pending.length}</strong> external {pending.length === 1 ? "tournament is" : "tournaments are"} waiting for approval.{" "}
          <button type="button" className="wp-link" onClick={() => setView("Pending Review")}>Review &amp; approve now</button>
        </Notice>
      )}

      <Views views={views} current={view} onChange={setView} />
      {view === "trash" ? (
        <div key="events-trash" className="wpa-subview-enter">
          <TrashSection entityType={trashEntityType} notify={notify} />
        </div>
      ) : (
        <div key={`events-${view}`} className="wpa-subview-enter space-y-4">
      <div className="wp-toolbar">
        <span className="wp-count">{list.length} {list.length === 1 ? "item" : "items"}</span>
        <AdminExpandableSearch
          ariaLabel={`Search ${isBds ? "tournaments" : "external tournaments"}`}
          value={q}
          onChange={setQ}
          options={list.map((it) => ({
            id: it.id,
            title: it.title,
            meta: `${isBds ? it.dates || "Date TBA" : it.organizer || "External"} · ${it.status}`,
          }))}
          onSelectOption={(opt) => {
            const target = list.find((it) => it.id === opt.id);
            if (target) open(target);
          }}
        />
      </div>

      {(() => {
        const visibleIds = list.map((it) => it.id);
        const selectedVisible = selectedIds.filter((id) => visibleIds.includes(id));
        const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
        const selectedPendingCount = !isBds
          ? list.filter((it) => selectedVisible.includes(it.id) && it.status === "Pending Review").length
          : 0;
        return (
          <>
            <AdminBulkBar
              totalCount={visibleIds.length}
              selectedCount={selectedVisible.length}
              allSelected={allSelected}
              onToggleAll={() => setSelectedIds(allSelected ? [] : visibleIds)}
              onClear={() => setSelectedIds([])}
              extraActions={
                selectedPendingCount > 0 ? (
                  <button
                    type="button"
                    className="wpa-bulk-pill is-primary"
                    onClick={() => {
                      const pendingIds = list
                        .filter((it) => selectedVisible.includes(it.id) && it.status === "Pending Review")
                        .map((it) => it.id);
                      pendingIds.forEach((id) => cms.approveCircuitTournament(id));
                      setSelectedIds([]);
                      notify(`Approved ${pendingIds.length} external tournament(s)!`);
                    }}
                  >
                    <span>Approve Selected ({selectedPendingCount})</span>
                  </button>
                ) : null
              }
              onBulkTrash={async () => {
                if (selectedVisible.length === 0) return;
                if (!confirm(`Move ${selectedVisible.length} selected ${noun}(s) to Trash?`)) return;
                const moved = await cms.bulkDeleteToTrash(trashEntityType, selectedVisible);
                setSelectedIds([]);
                notify(`Moved ${moved} ${noun}(s) to Trash.`);
              }}
            />

      <table className="wp-table">
        <thead>
          <tr>
            <th className="wp-check-cell">
              <input
                type="checkbox"
                className="wpa-checkbox"
                aria-label={`Select all ${noun}s`}
                checked={allSelected}
                onChange={() => setSelectedIds(allSelected ? [] : visibleIds)}
              />
            </th>
            <AdminSortHeader label="Title" sortKey="title" sort={sort} onChange={setSort} />
            <AdminSortHeader label={isBds ? "Dates" : "Organizer"} sortKey="col2" sort={sort} onChange={setSort} isDate={isBds} />
            <AdminSortHeader label={isBds ? "Place" : "Dates · place"} sortKey="col3" sort={sort} onChange={setSort} isDate={!isBds} />
            <AdminSortHeader label={isBds ? "Registration" : "Status & Actions"} sortKey="col4" sort={sort} onChange={setSort} />
          </tr>
        </thead>
        <tbody>
          {list.map((it) => {
            const isPending = !isBds && it.status === "Pending Review";
            return (
              <tr key={it.id} className={isPending ? "is-pending" : ""}>
                <td className="wp-check-cell">
                  <input
                    type="checkbox"
                    className="wpa-checkbox"
                    aria-label={`Select ${it.title}`}
                    checked={selectedIds.includes(it.id)}
                    onChange={(e) => {
                      setSelectedIds((prev) =>
                        e.target.checked
                          ? Array.from(new Set([...prev, it.id]))
                          : prev.filter((id) => id !== it.id)
                      );
                    }}
                  />
                </td>
                <td data-label="Title">
                  <button type="button" className="wp-rowtitle" onClick={() => open(it)}>{it.title}</button>
                  <div className="wp-actions">
                    {isPending ? (
                      <>
                        <button
                          type="button"
                          className="wp-ok"
                          style={{ fontWeight: "700" }}
                          onClick={() => {
                            cms.approveCircuitTournament(it.id);
                            notify(`Approved “${it.title}”! Published live on external tournaments directory.`);
                          }}
                        >
                          Approve
                        </button>
                        <span> | </span>
                        <button type="button" onClick={() => open(it)}>Review / Edit</button>
                        <span> | </span>
                        <button type="button" className="wp-danger" onClick={() => remove(it)}>Reject</button>
                        <span> | </span>
                        <Link href="/tournaments" target="_blank">View Directory</Link>
                      </>
                    ) : (
                      <>
                        <button type="button" onClick={() => open(it)}>Edit</button>
                        {isBds && (
                          <>
                            <span> | </span>
                            <button type="button" onClick={() => duplicate(it as TournamentItem)}>Duplicate</button>
                            <span> | </span>
                            <button
                              type="button"
                              onClick={() => {
                                const url = buildShareableEventUrl(it);
                                navigator.clipboard?.writeText(url).then(() => notify("Event link copied!")).catch(() => {});
                              }}
                            >
                              Copy Event Link
                            </button>
                            {!(it.preRegUrl && !it.isPreRegTba && it.preRegUrl.trim() !== "" && it.preRegUrl.trim().toUpperCase() !== "TBA") && (
                              <>
                                <span> | </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const forms = getActiveEventForms(it as TournamentItem, cms.tournamentForms);
                                    if (forms.length <= 1) {
                                      const fm = forms[0];
                                      const matchedDoc = fm?.formId
                                        ? cms.tournamentForms.find((tf) => tf.id === fm.formId)
                                        : undefined;
                                      const targetSlug = matchedDoc
                                        ? getFormSlug(matchedDoc)
                                        : fm?.phase === "slot_confirmation"
                                        ? "slot-confirmation"
                                        : fm?.phase === "adjudicator"
                                        ? "adjudicator"
                                        : "pre-reg";
                                      const url = buildShareableFormUrl(it, targetSlug);
                                      navigator.clipboard?.writeText(url).then(() => notify("Form link copied!")).catch(() => {});
                                      return;
                                    }
                                    setCopyFormPicker({
                                      eventId: it.id,
                                      eventTitle: it.title,
                                      forms: forms.map((fm, idx) => {
                                        const matchedDoc = fm.formId
                                          ? cms.tournamentForms.find((tf) => tf.id === fm.formId)
                                          : undefined;
                                        const slug = matchedDoc
                                          ? getFormSlug(matchedDoc)
                                          : fm.phase === "slot_confirmation"
                                          ? "slot-confirmation"
                                          : fm.phase === "adjudicator"
                                          ? "adjudicator"
                                          : "pre-reg";
                                        return {
                                          id: fm.formId || fm.phase,
                                          slug,
                                          label: `Form ${idx + 1}: ${fm.config.title?.trim() || fm.ctaLabel}`,
                                          ctaLabel: fm.ctaLabel,
                                        };
                                      }),
                                    });
                                  }}
                                >
                                  Copy Form Link
                                </button>
                              </>
                            )}
                          </>
                        )}
                        <span> | </span>
                        <button type="button" className="wp-danger" onClick={() => remove(it)}>Delete</button>
                        <span> | </span>
                        <Link href={isBds ? `/events/${encodeURIComponent(getEventSlug(it))}` : "/tournaments"} target="_blank">View</Link>
                      </>
                    )}
                  </div>
                </td>
                <td data-label={isBds ? "Dates" : "Organizer"}>{isBds ? it.dates || "—" : it.organizer || "—"}</td>
                <td data-label={isBds ? "Place" : "Dates · place"}>
                  {isBds ? it.city || "—" : `${it.dates || "Date TBA"} · ${it.city || "TBA"}`}
                </td>
                <td data-label={isBds ? "Registration" : "Status"}>
                  {isBds ? (
                    <AdminSelect
                      ariaLabel={`Status of ${it.title}`}
                      value={it.status}
                      onChange={(v) => {
                        cms.updateTournament(it.id, { status: v as TournamentItem["status"] });
                        notify("Status updated. Live on the site.");
                      }}
                      options={[
                        { value: "Pre-Registration Open", label: "Pre-Registration Open" },
                        { value: "Pre-Registration Scheduled", label: "Pre-Registration Scheduled" },
                        { value: "Registration Closed", label: "Registration Closed" },
                      ]}
                      className="!h-8 !px-2.5"
                    />
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <AdminSelect
                        ariaLabel={`Status of ${it.title}`}
                        value={it.status}
                        onChange={(v) => {
                          const newStatus = v as CircuitTournamentItem["status"];
                          cms.updateCircuitTournament(it.id, { status: newStatus });
                          notify(`Status updated to "${newStatus}". Live on directory.`);
                        }}
                        options={[
                          { value: "Verified", label: "Verified (Approved)" },
                          { value: "Pending Review", label: "Pending Review" },
                          { value: "Event Not Launched", label: "Event Not Launched" },
                          { value: "Pre-Registration Open", label: "Pre-Reg Open" },
                          { value: "Registration Closed", label: "Reg Closed" },
                        ]}
                        className="!h-8 !px-2.5"
                      />
                      {isPending && (
                        <button
                          type="button"
                          className="wp-btn wp-btn-primary"
                          style={{ minHeight: "26px", padding: "0 8px", fontSize: "11px", fontWeight: "600" }}
                          onClick={() => {
                            cms.approveCircuitTournament(it.id);
                            notify(`Approved “${it.title}”! Published live on directory.`);
                          }}
                        >
                          Approve
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
          {list.length === 0 && (
            <tr>
              <td colSpan={5} className="wp-empty">
                {q || view !== "all" ? `No ${noun}s match.` : `No ${noun}s yet. Use Add New to create the first one.`}
              </td>
            </tr>
          )}
        </tbody>
      </table>
          </>
        );
      })()}
        </div>
      )}
      {copyFormPicker && (
        <div
          className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCopyFormPicker(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--wp-line)] bg-[var(--wp-card-solid)] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-sm font-bold text-[var(--wp-text)] m-0">
                Choose Form Link to Copy
              </h3>
              <p className="text-xs text-[var(--wp-muted)] m-0 mt-1">
                {copyFormPicker.eventTitle} has 2 connected forms.
              </p>
            </div>
            <div className="space-y-2">
              {copyFormPicker.forms.map((fm) => (
                <button
                  key={fm.id}
                  type="button"
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--wp-line)] bg-[var(--wp-surface)] hover:border-[var(--wp-blue)] text-left transition cursor-pointer"
                  onClick={() => {
                    const url = buildShareableFormUrl(
                      { id: copyFormPicker.eventId, title: copyFormPicker.eventTitle },
                      fm.slug
                    );
                    navigator.clipboard?.writeText(url).then(() => notify(`Copied link for "${fm.ctaLabel}"!`)).catch(() => {});
                    setCopyFormPicker(null);
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--wp-text)] truncate">{fm.label}</div>
                    <div className="text-[11px] text-[var(--wp-muted)] truncate">Button: {fm.ctaLabel}</div>
                  </div>
                  <span className="wp-btn !min-h-[30px] !px-3 text-xs shrink-0">Copy Link</span>
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <button type="button" className="wp-btn" onClick={() => setCopyFormPicker(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* LEADERSHIP & TENURES */

interface LeaderForm {
  name: string;
  role: string;
  committeeType: CommitteeType;
  region: string;
  tenure: string;
  customTenure: string;
  imageUrl: string;
}

interface PanelEditorState {
  panelKey: string;
  committeeType: CommitteeType;
  region: string;
  tenure: string;
  isLatest: boolean;
  photoUrl: string;
  caption: string;
  description: string;
  endingLine: string;
  dirty: boolean;
}

export function LeadershipManager({ notify, autoNew }: { notify: Notify; autoNew?: number }) {
  const cms = useCMS();
  const [q, setQ] = useState("");
  const [committeeFilter, setCommitteeFilter] = useState<"all" | CommitteeType>("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [selectedTenure, setSelectedTenure] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedIds([]);
  }, [selectedTenure, committeeFilter, regionFilter, q]);
  const [isAddingTenure, setIsAddingTenure] = useState(false);
  const [newTenureInput, setNewTenureInput] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [editor, setEditor] = useState<{ id: string | null; form: LeaderForm } | null>(null);
  const [panelEditor, setPanelEditor] = useState<PanelEditorState | null>(null);

  // Compute executive tenures (for Panel Showcase & Executive tabs) and all tenures/terms
  const execTenures = useMemo(() => {
    const sorted = sortTenuresDescending([
      ...cms.leadership.filter((l) => isExecutiveMember(l)).map((l) => l.tenure),
      ...cms.leadershipTenures,
      ...cms.leadershipTenurePanels.map((p) => p.tenure),
    ]);
    return sorted.length > 0 ? sorted : ["2026–2027"];
  }, [cms.leadership, cms.leadershipTenures, cms.leadershipTenurePanels]);

  const allTenures = useMemo(() => {
    const sorted = sortTenuresDescending([
      ...cms.leadership.map((l) => l.tenure),
      ...cms.leadershipTenures,
      ...cms.leadershipTenurePanels.map((p) => p.tenure),
    ]);
    return sorted.length > 0 ? sorted : ["2026–2027"];
  }, [cms.leadership, cms.leadershipTenures, cms.leadershipTenurePanels]);

  const knownRegions = useMemo(() => {
    const set = new Set<string>();
    cms.leadership.forEach((l) => {
      if (isSubExecutiveMember(l) && l.region?.trim()) {
        set.add(l.region.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [cms.leadership]);

  const defaultTenure = execTenures[0] || "2026–2027";

  const panelOptions = useMemo(() => {
    const opts: {
      key: string;
      committeeType: CommitteeType;
      region: string;
      tenure: string;
      label: string;
    }[] = execTenures.map((ten, idx) => ({
      key: `exec::${normalizeTenureKey(ten)}`,
      committeeType: "executive",
      region: "",
      tenure: ten,
      label: `${ten} Executive Committee${idx === 0 ? " (Current)" : ""}`,
    }));

    const subSeen = new Set<string>();
    cms.leadership.forEach((l) => {
      if (!isSubExecutiveMember(l)) return;
      const reg = getCommitteeRegion(l);
      const ten = (l.tenure || "2026–27").trim();
      const key = `sub::${reg.toLowerCase()}::${normalizeTenureKey(ten)}`;
      if (!subSeen.has(key)) {
        subSeen.add(key);
        opts.push({
          key,
          committeeType: "sub-executive",
          region: reg,
          tenure: ten,
          label: `${reg} (${ten}) — Sub-Executive`,
        });
      }
    });
    cms.leadershipTenurePanels.forEach((p) => {
      if (!isSubExecutiveMember(p) || !p.region?.trim()) return;
      const reg = p.region.trim();
      const ten = (p.tenure || "2026–27").trim();
      const key = `sub::${reg.toLowerCase()}::${normalizeTenureKey(ten)}`;
      if (!subSeen.has(key)) {
        subSeen.add(key);
        opts.push({
          key,
          committeeType: "sub-executive",
          region: reg,
          tenure: ten,
          label: `${reg} (${ten}) — Sub-Executive`,
        });
      }
    });

    return opts;
  }, [execTenures, cms.leadership, cms.leadershipTenurePanels]);

  const loadPanelForm = useCallback(
    (opt: { key: string; committeeType: CommitteeType; region: string; tenure: string }): PanelEditorState => {
      const resolved = resolveLeadershipTenurePanel(opt.tenure, cms.leadershipTenurePanels, {
        committeeType: opt.committeeType,
        region: opt.region,
      });
      return {
        panelKey: opt.key,
        committeeType: opt.committeeType,
        region: opt.region,
        tenure: opt.tenure,
        isLatest: resolved?.isLatest === true,
        photoUrl: resolved?.photoUrl || "",
        caption: resolved?.caption || "",
        description: resolved?.description || "",
        endingLine: resolved?.endingLine || "",
        dirty: false,
      };
    },
    [cms.leadershipTenurePanels]
  );

  const openPanelEditor = (targetTenure?: string) => {
    setErr("");
    setEditor(null);
    const chosenTenure =
      targetTenure ||
      (selectedTenure !== "all" && selectedTenure !== "trash"
        ? selectedTenure
        : defaultTenure);
    const matchedOpt =
      panelOptions.find((o) => normalizeTenureKey(o.tenure) === normalizeTenureKey(chosenTenure)) ||
      panelOptions[0] || {
        key: `exec::${normalizeTenureKey(chosenTenure)}`,
        committeeType: "executive" as CommitteeType,
        region: "",
        tenure: chosenTenure,
      };
    setPanelEditor(loadPanelForm(matchedOpt));
  };

  const switchPanelOption = (nextKey: string) => {
    if (!nextKey || nextKey === panelEditor?.panelKey) return;
    if (
      panelEditor?.dirty &&
      !confirm("You have unsaved changes for this committee panel. Switch anyway?")
    ) {
      return;
    }
    setErr("");
    if (nextKey === "NEW") {
      setPanelEditor({
        panelKey: "NEW",
        committeeType: "sub-executive",
        region: "",
        tenure: "2026–27",
        isLatest: false,
        photoUrl: "",
        caption: "",
        description: "",
        endingLine: "",
        dirty: true,
      });
      return;
    }
    const nextOpt = panelOptions.find((o) => o.key === nextKey);
    if (!nextOpt) return;
    setPanelEditor(loadPanelForm(nextOpt));
  };

  const savePanel = async () => {
    if (!panelEditor || saving) return;
    if (!panelEditor.tenure.trim()) {
      return setErr("Please enter a term / tenure (e.g. 2026–27 or 2027–2028).");
    }
    if (panelEditor.committeeType === "sub-executive" && !panelEditor.region.trim()) {
      return setErr("Please enter the region / committee name (e.g. Chattogram Regional Committee).");
    }
    setSaving(true);
    setErr("");
    try {
      cms.upsertLeadershipTenurePanel({
        tenure: panelEditor.tenure,
        committeeType: panelEditor.committeeType,
        region: panelEditor.region || undefined,
        isLatest: panelEditor.isLatest,
        photoUrl: panelEditor.photoUrl,
        caption: panelEditor.caption,
        description: panelEditor.description,
        endingLine: panelEditor.endingLine,
      });
      const res = await cms.flushPushNow();
      if (res.success) {
        const savedLabel =
          panelEditor.committeeType === "sub-executive" && panelEditor.region
            ? `${panelEditor.region} (${panelEditor.tenure})`
            : panelEditor.tenure;
        const savedTenure = panelEditor.tenure;
        setPanelEditor(null);
        setSelectedTenure(savedTenure);
        notify(`Saved panel showcase for "${savedLabel}". Live on the site.`);
      } else {
        setErr(res.error || "Save failed — check connection or sign in again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const open = (leader?: LeadershipMember, presetTenure?: string) => {
    setErr("");
    setPanelEditor(null);
    if (leader) {
      setEditor({
        id: leader.id,
        form: {
          name: leader.name || "",
          role: leader.role || "",
          committeeType: getCommitteeType(leader),
          region: leader.region || "",
          tenure: leader.tenure || defaultTenure,
          customTenure: "",
          imageUrl: leader.imageUrl || "",
        },
      });
    } else {
      const presetType: CommitteeType =
        committeeFilter === "sub-executive" ? "sub-executive" : "executive";
      const activeTenure =
        presetTenure ||
        (selectedTenure !== "all" && selectedTenure !== "trash"
          ? selectedTenure
          : presetType === "sub-executive"
          ? "2026–27"
          : defaultTenure);
      setEditor({
        id: null,
        form: {
          name: "",
          role: "",
          committeeType: presetType,
          region:
            presetType === "sub-executive"
              ? regionFilter !== "all"
                ? regionFilter
                : knownRegions[0] || ""
              : "",
          tenure: activeTenure,
          customTenure: "",
          imageUrl: "",
        },
      });
    }
  };
  useAutoNew(autoNew, () => open());

  const handleCreateTenure = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTenureInput.trim();
    if (!clean) return;
    cms.addLeadershipTenure(clean);
    setSelectedTenure(clean);
    setIsAddingTenure(false);
    setNewTenureInput("");
    const res = await cms.flushPushNow();
    if (res.success) {
      notify(`Created new tenure "${clean}". You can now add leaders to this tenure.`);
    } else {
      notify(res.error || "Save failed — check connection or sign in again.");
    }
  };

  const [leaderSort, setLeaderSort] = useState<SortState | null>(null);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const selectedKey = normalizeTenureKey(selectedTenure);
    const filtered = cms.leadership.filter((l) => {
      const matchesType =
        committeeFilter === "all" || getCommitteeType(l) === committeeFilter;
      const matchesRegion =
        regionFilter === "all" ||
        (l.region || "").trim().toLowerCase() === regionFilter.toLowerCase();
      const matchesTenure =
        selectedTenure === "all" ||
        normalizeTenureKey(l.tenure || "") === selectedKey;
      const matchesSearch =
        !s ||
        l.name.toLowerCase().includes(s) ||
        l.role.toLowerCase().includes(s) ||
        (l.region || "").toLowerCase().includes(s);
      return matchesType && matchesRegion && matchesTenure && matchesSearch;
    });
    return sortItemsByState(filtered, leaderSort, {
      name: (l) => l.name || "",
      committee: (l) => `${getCommitteeType(l)} ${getCommitteeRegion(l)}`,
      role: (l) => l.role || "",
      tenure: (l) => l.tenure || "",
    });
  }, [cms.leadership, committeeFilter, regionFilter, selectedTenure, q, leaderSort]);

  const activeTenurePanel = useMemo(() => {
    if (selectedTenure === "all" || selectedTenure === "trash") return null;
    return resolveLeadershipTenurePanel(selectedTenure, cms.leadershipTenurePanels);
  }, [selectedTenure, cms.leadershipTenurePanels]);

  const save = async () => {
    if (!editor || saving) return;
    const f = editor.form;
    if (!f.name.trim()) return setErr("Please enter the leader's full name.");
    if (!f.role.trim()) return setErr("Please enter the role or designation.");
    if (f.committeeType === "sub-executive" && !f.region.trim()) {
      return setErr("Please enter the regional committee name (e.g. Rangpur Regional Committee).");
    }

    const finalTenure = f.tenure === "NEW" ? f.customTenure.trim() : f.tenure.trim();
    if (!finalTenure) return setErr("Please select or specify a term / tenure session.");

    const derivedInitials =
      f.name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
        .slice(0, 3) || "BD";

    const cleanRegion = f.committeeType === "sub-executive" ? f.region.trim() : undefined;
    const payload: Omit<LeadershipMember, "id"> = {
      name: f.name.trim(),
      role: f.role.trim(),
      initials: derivedInitials,
      institution:
        f.committeeType === "sub-executive" && cleanRegion
          ? `${cleanRegion}, Bangladesh Debaters Society`
          : "Executive Committee, Bangladesh Debaters Society",
      tenure: finalTenure,
      committeeType: f.committeeType,
      region: cleanRegion,
      bio: undefined,
      imageUrl: f.imageUrl.trim() || undefined,
    };

    const isEdit = Boolean(editor.id);
    setSaving(true);
    setErr("");
    try {
      if (editor.id) {
        cms.updateLeadership(editor.id, payload);
      } else {
        cms.addLeadership(payload);
      }
      const res = await cms.flushPushNow();
      if (res.success) {
        setEditor(null);
        notify(isEdit ? `Updated leadership profile for "${payload.name}". Live on the site.` : `Added "${payload.name}" to ${payload.tenure}. Live on the site.`);
      } else {
        setErr(res.error || "Save failed — check connection or sign in again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async (leader: LeadershipMember) => {
    if (confirm(`Move "${leader.name}" (${leader.role}) to Trash?`)) {
      cms.deleteLeadership(leader.id);
      notify(`Moved "${leader.name}" to Trash. Auto-deletes after ${cms.trashRetentionDays} days.`);
      const res = await cms.flushPushNow();
      if (!res.success) {
        notify(res.error || "Sync failed — check connection or sign in again.");
      }
    }
  };

  const leadershipTrashCount = cms.trash.filter((t) => t.entityType === "leadership").length;

  // Views for Tenures
  const views = [
    { id: "all", label: "All Tenures", count: cms.leadership.length },
    ...allTenures.map((ten) => ({
      id: ten,
      label: ten,
      count: cms.leadership.filter(
        (l) => normalizeTenureKey(l.tenure || "") === normalizeTenureKey(ten)
      ).length,
    })),
    { id: "trash", label: "Trash", count: leadershipTrashCount },
  ];

  if (panelEditor) {
    const patchPanel = (patch: Partial<PanelEditorState>) =>
      setPanelEditor((prev) => (prev ? { ...prev, ...patch, dirty: true } : prev));

    const panelActions = (
      <>
        <button type="button" className="wp-link" onClick={() => setPanelEditor(null)}>
          Cancel
        </button>
        <button
          type="button"
          className="wp-btn wp-btn-primary"
          disabled={saving}
          onClick={savePanel}
        >
          {saving ? "Saving..." : "Save Panel Showcase"}
        </button>
      </>
    );

    return (
      <div className="wp-wrap">
        <div className="wp-head">
          <h1 className="wp-h1">Executive Panel Showcase</h1>
          <button type="button" className="wp-btn" onClick={() => setPanelEditor(null)}>
            ← All Leadership Records
          </button>
        </div>
        {err && <Notice tone="error">{err}</Notice>}

        <div className="wp-editor">
          <div className="wp-editor-main">
            <Box title="Executive Caption / Quote">
              <Field
                label="Featured Quote / Caption"
                hint="Displayed in the highlighted quote block beside the executive panel photo."
              >
                <textarea
                  rows={3}
                  placeholder="e.g. “Leadership is not a title; it is a responsibility...”"
                  value={panelEditor.caption}
                  onChange={(e) => patchPanel({ caption: e.target.value })}
                />
              </Field>
            </Box>

            <Box title="Committee Description">
              <Field
                label="Description Paragraphs"
                hint="Separate paragraphs with a blank line. Wrap words in **double asterisks** for bold text."
              >
                <textarea
                  rows={7}
                  placeholder="Write the committee introduction and vision paragraphs..."
                  value={panelEditor.description}
                  onChange={(e) => patchPanel({ description: e.target.value })}
                />
              </Field>
            </Box>

            <Box title="Ending Line">
              <Field
                label="Closing Statement"
                hint="Highlighted accent line shown at the bottom of the committee section."
              >
                <input
                  type="text"
                  placeholder="e.g. And the next chapter begins."
                  value={panelEditor.endingLine}
                  onChange={(e) => patchPanel({ endingLine: e.target.value })}
                />
              </Field>
            </Box>
          </div>

          <div className="wp-editor-side">
            <Box title="Committee Panel" foot={panelActions}>
              <Field label="Select Committee / Tenure Panel">
                <AdminSelect
                  ariaLabel="Select Committee Panel"
                  value={panelEditor.panelKey}
                  onChange={switchPanelOption}
                  options={[
                    ...panelOptions.map((opt) => ({
                      value: opt.key,
                      label: opt.label,
                    })),
                    { value: "NEW", label: "+ Create New Committee / Region Panel..." },
                  ]}
                  className="w-full !rounded-xl !h-10"
                />
              </Field>

              <Field label="Committee Type">
                <AdminSelect
                  ariaLabel="Panel Committee Type"
                  value={panelEditor.committeeType}
                  onChange={(v) =>
                    patchPanel({
                      committeeType: v as CommitteeType,
                      region: v === "sub-executive" ? panelEditor.region : "",
                    })
                  }
                  options={[
                    { value: "executive", label: "Executive Committee" },
                    { value: "sub-executive", label: "Sub-Executive Committee" },
                  ]}
                  className="w-full !rounded-xl !h-10"
                />
              </Field>

              {panelEditor.committeeType === "sub-executive" && (
                <Field
                  label="Region / Committee Name"
                  hint="Type a new region name (e.g. Sylhet Regional Committee) or pick an existing one."
                >
                  <input
                    type="text"
                    list="bds-panel-regions"
                    placeholder="e.g. Rangpur Regional Committee"
                    value={panelEditor.region}
                    onChange={(e) => patchPanel({ region: e.target.value })}
                  />
                  <datalist id="bds-panel-regions">
                    {knownRegions.map((reg) => (
                      <option key={reg} value={reg} />
                    ))}
                  </datalist>
                </Field>
              )}

              {panelEditor.panelKey === "NEW" && (
                <Field label="Term / Tenure" hint="e.g. 2026–27 or 2027–2028">
                  <input
                    type="text"
                    placeholder="e.g. 2026–27"
                    value={panelEditor.tenure}
                    onChange={(e) => patchPanel({ tenure: e.target.value })}
                  />
                </Field>
              )}

              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  padding: "10px 12px",
                  borderRadius: "12px",
                  border: "1px solid var(--wp-line)",
                  cursor: "pointer",
                  fontSize: "12.5px",
                  color: "var(--wp-text)",
                }}
              >
                <input
                  type="checkbox"
                  className="wpa-checkbox"
                  style={{ marginTop: "2px" }}
                  checked={panelEditor.isLatest}
                  onChange={(e) => patchPanel({ isLatest: e.target.checked })}
                />
                <span>
                  <strong>Mark as Latest (Featured)</strong>
                  <span className="wp-hint" style={{ display: "block", marginTop: "2px" }}>
                    Shows the LATEST badge on /leadership and sets this panel as the default featured committee.
                  </span>
                </span>
              </label>

              <span className="wp-hint">
                Shown on the Leadership page when &ldquo;
                {panelEditor.committeeType === "sub-executive" && panelEditor.region
                  ? `${panelEditor.region} (${panelEditor.tenure})`
                  : panelEditor.tenure}
                &rdquo; is selected
                {panelEditor.isLatest ? " (and featured on the Home page)." : "."}
              </span>
            </Box>

            <Box title="Executive Panel Photo">
              <Upload
                folder="banners"
                accept="image/*"
                label="panel photo"
                preview
                previewFit="contain"
                allowUrlInput={false}
                value={panelEditor.photoUrl}
                onChange={(url) => patchPanel({ photoUrl: url })}
              />
              <span className="wp-hint">
                Upload the executive committee group or banner photo for this tenure.
              </span>
            </Box>
          </div>
        </div>
        <div className="wp-stickybar">{panelActions}</div>
      </div>
    );
  }

  if (editor) {
    const f = editor.form;
    const set = (patch: Partial<LeaderForm>) => setEditor({ ...editor, form: { ...f, ...patch } });

    const actions = (
      <>
        <button type="button" className="wp-link" onClick={() => setEditor(null)}>Cancel</button>
        <button type="button" className="wp-btn wp-btn-primary" disabled={saving} onClick={save}>
          {saving ? "Saving..." : editor.id ? "Update Leadership Profile" : "Save Executive Leader"}
        </button>
      </>
    );

    return (
      <div className="wp-wrap">
        <div className="wp-head">
          <h1 className="wp-h1">{editor.id ? "Edit Leadership Profile" : "Add New Executive Leader"}</h1>
          <button type="button" className="wp-btn" onClick={() => setEditor(null)}>← All Leadership Records</button>
        </div>
        {err && <Notice tone="error">{err}</Notice>}

        <div className="wp-editor">
          <div className="wp-editor-main">
            <input
              className="wp-title-input"
              placeholder="Leader's Full Name (e.g. Soumitra Rakshit)"
              value={f.name}
              onChange={(e) => set({ name: e.target.value })}
              autoFocus
            />

            <Box title="Committee Portfolio & Role">
              <Field label="Committee Type">
                <AdminSelect
                  ariaLabel="Committee Type"
                  value={f.committeeType}
                  onChange={(v) =>
                    set({
                      committeeType: v as CommitteeType,
                      region:
                        v === "sub-executive"
                          ? f.region || knownRegions[0] || ""
                          : "",
                    })
                  }
                  options={[
                    { value: "executive", label: "Executive Committee" },
                    { value: "sub-executive", label: "Sub-Executive Committee" },
                  ]}
                  className="w-full !rounded-xl !h-10"
                />
              </Field>

              {f.committeeType === "sub-executive" && (
                <Field
                  label="Region / Committee Name"
                  hint="e.g. Rangpur Regional Committee, Chattogram Regional Committee"
                >
                  <input
                    type="text"
                    list="bds-subexec-regions"
                    placeholder="e.g. Rangpur Regional Committee"
                    value={f.region}
                    onChange={(e) => set({ region: e.target.value })}
                  />
                  <datalist id="bds-subexec-regions">
                    {knownRegions.map((reg) => (
                      <option key={reg} value={reg} />
                    ))}
                  </datalist>
                </Field>
              )}

              <Field label="Role / Designation">
                <input
                  type="text"
                  placeholder={
                    f.committeeType === "sub-executive"
                      ? "e.g. Director, Rangpur Region"
                      : "e.g. Deputy Chairman"
                  }
                  value={f.role}
                  onChange={(e) => set({ role: e.target.value })}
                />
              </Field>
            </Box>
          </div>

          <div className="wp-editor-side">
            <Box title="Tenure Assignment" foot={actions}>
              <Field label="Tenure Period">
                <AdminSelect
                  ariaLabel="Tenure Period"
                  value={f.tenure}
                  onChange={(v) => set({ tenure: v })}
                  options={[
                    ...allTenures.map((ten) => ({
                      value: ten,
                      label: `${ten}${ten === allTenures[0] ? " (Current Committee)" : ""}`,
                    })),
                    { value: "NEW", label: "+ Create New Tenure Period..." },
                  ]}
                  className="w-full !rounded-xl !h-10"
                />
              </Field>

              {f.tenure === "NEW" && (
                <Field label="Specify New Tenure Period">
                  <input
                    placeholder="e.g. 2027–2028"
                    value={f.customTenure}
                    onChange={(e) => set({ customTenure: e.target.value })}
                    autoFocus
                  />
                  <span className="wp-hint">Use en-dash format (e.g. 2027–2028).</span>
                </Field>
              )}
            </Box>

            <Box title="Leader Photo (optional)">
              <Upload
                folder="banners"
                accept="image/*"
                label="portrait"
                preview
                preprocessFile={autoCropPortraitFile}
                value={f.imageUrl}
                onChange={(url) => set({ imageUrl: url })}
              />
              <span className="wp-hint">If no photo is uploaded, their official initials badge is displayed on the public leadership directory.</span>
            </Box>
          </div>
        </div>
        <div className="wp-stickybar">{actions}</div>
      </div>
    );
  }

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <LiquidInkHeading
          as="h1"
          text="Executive Leadership & Tenures"
          segments={["Executive Leadership", "& Tenures"]}
          className="wp-h1"
          delayMs={40}
          staggerMs={110}
        />
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginLeft: "auto" }}>
          <button
            type="button"
            className="wp-btn wp-btn-ghost"
            onClick={() => openPanelEditor()}
          >
            Edit Panel Showcase
          </button>
          <button
            type="button"
            className="wp-btn wp-btn-ghost"
            onClick={() => setIsAddingTenure(!isAddingTenure)}
          >
            + New Tenure Session
          </button>
          <button
            type="button"
            className="wp-btn wp-btn-primary"
            onClick={() => open()}
          >
            Add Committee Member
          </button>
        </div>
      </div>

      {/* New Tenure Creation Mini-Form */}
      {isAddingTenure && (
        <form
          onSubmit={handleCreateTenure}
          className="wp-notice is-info"
          style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}
        >
          <span style={{ fontWeight: "600" }}>Create New Tenure Period:</span>
          <input
            type="text"
            placeholder="e.g. 2027–2028"
            value={newTenureInput}
            onChange={(e) => setNewTenureInput(e.target.value)}
            style={{ width: "160px", minHeight: "32px", padding: "4px 8px" }}
            autoFocus
          />
          <button type="submit" className="wp-btn wp-btn-primary" style={{ minHeight: "32px" }}>
            Add Tenure
          </button>
          <button
            type="button"
            className="wp-link"
            onClick={() => {
              setIsAddingTenure(false);
              setNewTenureInput("");
            }}
          >
            Cancel
          </button>
        </form>
      )}

      {/* Tenure views */}
      <Views views={views} current={selectedTenure} onChange={setSelectedTenure} />

      {selectedTenure === "trash" ? (
        <div key="leadership-trash" className="wpa-subview-enter">
          <TrashSection entityType="leadership" notify={notify} />
        </div>
      ) : (
        <div key={`leadership-${selectedTenure}`} className="wpa-subview-enter space-y-4">
      {selectedTenure !== "all" && (
        <div
          className="wp-box"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
            padding: "12px 16px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: "1 1 260px" }}>
            <div
              style={{
                width: "76px",
                height: "48px",
                borderRadius: "10px",
                overflow: "hidden",
                border: "1px solid var(--wp-line)",
                background: "rgba(15, 23, 42, 0.9)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {activeTenurePanel?.photoUrl?.trim() ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeTenurePanel.photoUrl.trim()}
                  alt={`${selectedTenure} panel`}
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              ) : (
                <ImageIcon className="w-4 h-4 opacity-50 text-slate-300" />
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: "13px", color: "var(--wp-text)" }}>
                {selectedTenure} Panel Showcase
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "var(--wp-muted)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  maxWidth: "560px",
                }}
              >
                {activeTenurePanel?.caption?.trim() ||
                  (hasTenurePanelContent(activeTenurePanel)
                    ? activeTenurePanel?.endingLine?.trim() || "Panel photo & copy configured."
                    : "No panel photo or description configured for this tenure yet.")}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="wp-btn wp-btn-ghost"
            onClick={() => openPanelEditor(selectedTenure)}
          >
            Edit Panel
          </button>
        </div>
      )}
      <div className="wp-toolbar" style={{ flexWrap: "wrap", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          {(
            [
              { id: "all", label: `All (${cms.leadership.length})` },
              {
                id: "executive",
                label: `Executive (${cms.leadership.filter((l) => isExecutiveMember(l)).length})`,
              },
              {
                id: "sub-executive",
                label: `Sub-Executive (${cms.leadership.filter((l) => isSubExecutiveMember(l)).length})`,
              },
            ] as const
          ).map((tab) => {
            const active = committeeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCommitteeFilter(tab.id);
                  if (tab.id === "executive") setRegionFilter("all");
                }}
                className={active ? "wp-btn wp-btn-primary" : "wp-btn wp-btn-ghost"}
                style={{ minHeight: "32px", fontSize: "12px", padding: "4px 12px" }}
              >
                {tab.label}
              </button>
            );
          })}
          {committeeFilter !== "executive" && knownRegions.length > 0 && (
            <AdminSelect
              ariaLabel="Filter by Region"
              value={regionFilter}
              onChange={setRegionFilter}
              options={[
                { value: "all", label: "All Regions" },
                ...knownRegions.map((reg) => ({ value: reg, label: reg })),
              ]}
              className="!rounded-xl !h-8 !text-xs"
            />
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginLeft: "auto" }}>
          <span className="wp-count">{list.length} {list.length === 1 ? "leader" : "leaders"}</span>
          <AdminExpandableSearch
            ariaLabel="Search leadership"
            value={q}
            onChange={setQ}
            options={list.map((l) => ({
              id: l.id,
              title: l.name,
              meta: `${l.role} · ${getCommitteeRegion(l)} · ${l.tenure}`,
            }))}
            onSelectOption={(opt) => {
              const target = list.find((l) => l.id === opt.id);
              if (target) open(target);
            }}
          />
        </div>
      </div>
      {(() => {
        const visibleIds = list.map((l) => l.id);
        const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
        return (
          <>
            <AdminBulkBar
              totalCount={visibleIds.length}
              selectedCount={selectedIds.filter((id) => visibleIds.includes(id)).length}
              allSelected={allSelected}
              onToggleAll={() => setSelectedIds(allSelected ? [] : visibleIds)}
              onClear={() => setSelectedIds([])}
              onBulkTrash={async () => {
                const targetIds = selectedIds.filter((id) => visibleIds.includes(id));
                if (targetIds.length === 0) return;
                if (!confirm(`Move ${targetIds.length} selected leader profile(s) to Trash?`)) return;
                const moved = await cms.bulkDeleteToTrash("leadership", targetIds);
                setSelectedIds([]);
                notify(`Moved ${moved} leader profile(s) to Trash.`);
                const res = await cms.flushPushNow();
                if (!res.success) {
                  notify(res.error || "Sync failed — check connection or sign in again.");
                }
              }}
            />
            <table className="wp-table">
              <thead>
                <tr>
                  <th className="wp-check-cell">
                    <input
                      type="checkbox"
                      className="wpa-checkbox"
                      aria-label="Select all leaders"
                      checked={allSelected}
                      onChange={() => setSelectedIds(allSelected ? [] : visibleIds)}
                    />
                  </th>
                  <AdminSortHeader label="Name" sortKey="name" sort={leaderSort} onChange={setLeaderSort} />
                  <AdminSortHeader label="Committee & Region" sortKey="committee" sort={leaderSort} onChange={setLeaderSort} />
                  <AdminSortHeader label="Role / Designation" sortKey="role" sort={leaderSort} onChange={setLeaderSort} />
                  <AdminSortHeader label="Term / Tenure" sortKey="tenure" sort={leaderSort} onChange={setLeaderSort} />
                </tr>
              </thead>
              <tbody>
                {list.map((l) => (
                  <tr key={l.id}>
                    <td className="wp-check-cell">
                      <input
                        type="checkbox"
                        className="wpa-checkbox"
                        aria-label={`Select ${l.name}`}
                        checked={selectedIds.includes(l.id)}
                        onChange={(e) => {
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, l.id]))
                              : prev.filter((id) => id !== l.id)
                          );
                        }}
                      />
                    </td>
                    <td data-label="Name">
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div
                          style={{
                            width: "30px",
                            height: "30px",
                            borderRadius: "50%",
                            background: "linear-gradient(135deg, #4374DA 0%, #293581 100%)",
                            color: "#fff",
                            fontWeight: 700,
                            fontSize: "11px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                            overflow: "hidden",
                          }}
                        >
                          {l.imageUrl?.trim() ? (
                            <img
                              src={l.imageUrl.trim()}
                              alt={l.name}
                              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }}
                            />
                          ) : (
                            l.initials || l.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div>
                          <button type="button" className="wp-rowtitle" onClick={() => open(l)}>
                            {l.name}
                          </button>
                          <div className="wp-actions">
                            <button type="button" onClick={() => open(l)}>Edit</button>
                            <span> | </span>
                            <button
                              type="button"
                              className="wp-danger"
                              onClick={() => remove(l)}
                            >
                              Delete
                            </button>
                            <span> | </span>
                            <Link href="/leadership" target="_blank">View Public</Link>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td data-label="Committee & Region">
                      {isSubExecutiveMember(l) ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span className="wp-tag" style={{ background: "rgba(67, 116, 218, 0.14)", color: "#4374DA" }}>
                            Sub-Executive
                          </span>
                          <span style={{ fontSize: "11px", color: "var(--wp-muted)" }}>
                            {getCommitteeRegion(l)}
                          </span>
                        </div>
                      ) : (
                        <span className="wp-tag">Executive Committee</span>
                      )}
                    </td>
                    <td data-label="Role / Designation">
                      <strong style={{ color: "var(--wp-text)" }}>{l.role}</strong>
                    </td>
                    <td data-label="Term / Tenure">
                      <span className="wp-tag">{l.tenure}</span>
                    </td>
                  </tr>
                ))}
                {list.length === 0 && (
                  <tr>
                    <td colSpan={5} className="wp-empty">
                      {q || selectedTenure !== "all" || committeeFilter !== "all" || regionFilter !== "all"
                        ? "No committee leaders found for this filter."
                        : "No leadership records found. Click 'Add Committee Member' to add one."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </>
        );
      })()}
        </div>
      )}
    </div>
  );
}
