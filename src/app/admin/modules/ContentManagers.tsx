"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import {
  NoticeItem,
  ResourceItem,
  TournamentItem,
  CircuitTournamentItem,
  TournamentCategory,
  TOURNAMENT_CATEGORIES,
  TOURNAMENT_CATEGORY_META,
  TOURNAMENT_FORMATS,
  TOURNAMENT_FORMAT_META,
  BANGLADESH_DIVISIONS,
  SUPPORTED_CURRENCIES,
  getTournamentCategories,
  formatDateRange,
  formatFeeString,
  parseFeeString,
} from "@/content/siteContent";
import { uploadWithLosslessCompression, formatBytes } from "@/lib/clientCompression";

type Notify = (msg: string) => void;

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                  */
/* ------------------------------------------------------------------ */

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
  return (
    <ul className="wp-views">
      {views.map((v, i) => (
        <li key={v.id}>
          <button type="button" className={current === v.id ? "is-current" : ""} onClick={() => onChange(v.id)}>
            {v.label} <span className="wp-views-count">({v.count})</span>
          </button>
          {i < views.length - 1 && <span className="wp-views-sep"> | </span>}
        </li>
      ))}
    </ul>
  );
}

function Upload({
  value,
  onChange,
  folder,
  accept,
  label,
  preview,
}: {
  value?: string;
  onChange: (url: string, file?: File) => void;
  folder: "banners" | "resources";
  accept: string;
  label: string;
  preview?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const pick = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    setMsg("");
    const res = await uploadWithLosslessCompression(file, folder);
    setBusy(false);
    if (res.success && res.url) {
      onChange(res.url, file);
      setMsg(
        res.bytesSaved > 0
          ? `Uploaded ${formatBytes(res.originalSize)} → ${formatBytes(res.compressedSize)}`
          : `Uploaded ${formatBytes(res.originalSize)}`
      );
    } else {
      setMsg(res.error || "Upload failed.");
    }
  };

  return (
    <div className="wp-upload">
      {preview && value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="wp-upload-preview" />
      )}
      {!preview && value && (
        <div className="wp-upload-file">
          <a href={value} target="_blank" rel="noopener noreferrer">{value.split("/").pop()}</a>
        </div>
      )}
      <label className={`wp-btn ${busy ? "is-busy" : ""}`}>
        {busy ? "Uploading…" : value ? `Replace ${label}` : `Upload ${label}`}
        <input
          type="file"
          accept={accept}
          disabled={busy}
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {value && (
        <button type="button" className="wp-link wp-danger" onClick={() => onChange("")}>
          Remove
        </button>
      )}
      {msg && <div className="wp-hint" role="status">{msg}</div>}
      <input
        type="text"
        placeholder="…or paste a link (https://)"
        value={value && !value.startsWith("/uploads/") ? value : ""}
        onChange={(e) => onChange(e.target.value.trim())}
      />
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

/* ------------------------------------------------------------------ */
/* NOTICES                                                              */
/* ------------------------------------------------------------------ */

const NOTICE_CATEGORIES = ["General", "Tournament", "Administrative", "Result", "Opportunity"];

export function NoticesManager({ notify, autoNew }: { notify: Notify; autoNew?: number }) {
  const cms = useCMS();
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [editor, setEditor] = useState<{ id: string | null; form: Omit<NoticeItem, "id" | "date">; iso: string } | null>(null);

  const open = (n?: NoticeItem) => {
    setErr("");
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
    return cms.notices.filter((n) => !s || n.title.toLowerCase().includes(s) || n.summary.toLowerCase().includes(s));
  }, [cms.notices, q]);

  const save = () => {
    if (!editor) return;
    if (!editor.form.title.trim()) return setErr("Add a title before publishing.");
    if (!editor.form.summary.trim()) return setErr("Add a short summary — it is what visitors read on the notices page.");
    const date = new Date(editor.iso + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const payload = { ...editor.form, title: editor.form.title.trim(), date };
    if (editor.id) {
      cms.updateNotice(editor.id, payload);
      notify("Notice updated. Live on the site.");
    } else {
      cms.addNotice(payload);
      notify("Notice published. Live on the site.");
    }
    setEditor(null);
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
                <input type="date" value={editor.iso} onChange={(e) => setEditor({ ...editor, iso: e.target.value })} />
              </Field>
              <Field label="Category">
                <input list="notice-cats" value={f.category || ""} onChange={(e) => set({ category: e.target.value })} />
                <datalist id="notice-cats">
                  {Array.from(new Set([...NOTICE_CATEGORIES, ...cms.notices.map((n) => n.category || "")])).filter(Boolean).map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
            </Box>
            <Box title="Attachment (optional)">
              <Upload folder="resources" accept=".pdf,.doc,.docx,image/*" label="file" value={f.fileUrl} onChange={(url) => set({ fileUrl: url })} />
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
        <h1 className="wp-h1">Notices</h1>
        <button type="button" className="wp-btn wp-btn-ghost" onClick={() => open()}>Add New</button>
      </div>
      <div className="wp-toolbar">
        <span className="wp-count">{list.length} {list.length === 1 ? "item" : "items"}</span>
        <input type="search" placeholder="Search notices" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <table className="wp-table">
        <thead>
          <tr><th>Title</th><th>Category</th><th>Date</th><th>File</th></tr>
        </thead>
        <tbody>
          {list.map((n) => (
            <tr key={n.id}>
              <td data-label="Title">
                <button type="button" className="wp-rowtitle" onClick={() => open(n)}>{n.title}</button>
                <div className="wp-actions">
                  <button type="button" onClick={() => open(n)}>Edit</button>
                  <span> | </span>
                  <button
                    type="button"
                    className="wp-danger"
                    onClick={() => {
                      if (confirm(`Delete “${n.title}”? It disappears from the site immediately.`)) {
                        cms.deleteNotice(n.id);
                        notify("Notice deleted.");
                      }
                    }}
                  >
                    Delete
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
            <tr><td colSpan={4} className="wp-empty">{q ? "No notices match your search." : "No notices yet. Use Add New to publish the first one."}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* RESOURCES                                                            */
/* ------------------------------------------------------------------ */

const RESOURCE_CATEGORIES = ["Constitution", "Debate Guidelines", "Directives & Policies", "Educational Resources"];

export function ResourcesManager({ notify, autoNew }: { notify: Notify; autoNew?: number }) {
  const cms = useCMS();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [err, setErr] = useState("");
  const [editor, setEditor] = useState<{ id: string | null; form: Omit<ResourceItem, "id" | "updatedAt"> } | null>(null);

  const open = (r?: ResourceItem) => {
    setErr("");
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
    return cms.resources.filter(
      (r) => (cat === "all" || r.category === cat) && (!s || r.title.toLowerCase().includes(s) || r.description.toLowerCase().includes(s))
    );
  }, [cms.resources, q, cat]);

  const save = () => {
    if (!editor) return;
    const f = editor.form;
    if (!f.title.trim()) return setErr("Add a title before publishing.");
    if (!f.fileUrl) return setErr("Upload a file or paste a link so visitors can open this resource.");
    const updatedAt = new Date().toLocaleDateString("en-GB", { month: "short", year: "numeric" });
    const payload = { ...f, title: f.title.trim(), updatedAt };
    if (editor.id) {
      cms.updateResource(editor.id, payload);
      notify("Resource updated. Live on the site.");
    } else {
      cms.addResource(payload);
      notify("Resource published. Live on the site.");
    }
    setEditor(null);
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
                accept=".pdf,.doc,.docx"
                label="document"
                value={f.fileUrl}
                onChange={(url, file) => {
                  const name = file?.name || f.fileName || "";
                  const ext = name.toLowerCase().split(".").pop();
                  set({
                    fileUrl: url,
                    fileName: file ? file.name : url ? f.fileName : "",
                    format: ext === "pdf" ? "PDF" : ext === "doc" || ext === "docx" ? "DOCX" : url && !file ? "Link" : f.format,
                  });
                }}
              />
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
                <input list="res-cats" value={f.category} onChange={(e) => set({ category: e.target.value })} />
                <datalist id="res-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Format">
                <select value={f.format} onChange={(e) => set({ format: e.target.value as ResourceItem["format"] })}>
                  <option value="PDF">PDF</option>
                  <option value="DOCX">DOCX</option>
                  <option value="Link">Web link</option>
                </select>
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
        <h1 className="wp-h1">Resources</h1>
        <button type="button" className="wp-btn wp-btn-ghost" onClick={() => open()}>Add New</button>
      </div>
      <div className="wp-toolbar">
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <span className="wp-count">{list.length} {list.length === 1 ? "item" : "items"}</span>
        <input type="search" placeholder="Search resources" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <table className="wp-table">
        <thead><tr><th>Title</th><th>Category</th><th>Format</th><th>Updated</th></tr></thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id}>
              <td data-label="Title">
                <button type="button" className="wp-rowtitle" onClick={() => open(r)}>{r.title}</button>
                <div className="wp-actions">
                  <button type="button" onClick={() => open(r)}>Edit</button>
                  <span> | </span>
                  <button
                    type="button"
                    className="wp-danger"
                    onClick={() => {
                      if (confirm(`Delete “${r.title}”? It disappears from the site immediately.`)) {
                        cms.deleteResource(r.id);
                        notify("Resource deleted.");
                      }
                    }}
                  >
                    Delete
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
          {list.length === 0 && <tr><td colSpan={4} className="wp-empty">{q || cat !== "all" ? "No resources match." : "No resources yet. Use Add New to upload one."}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* EVENTS (BDS tournaments + public debate calendar with approvals)     */
/* ------------------------------------------------------------------ */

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
  isSignature: boolean;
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
    isSignature: false,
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
    isSignature: kind === "bds" ? Boolean((item as TournamentItem).isSignature) : false,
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
    ? { ...base, status: f.status as TournamentItem["status"], isSignature: f.isSignature }
    : { ...base, status: f.status as CircuitTournamentItem["status"] };
}

function statusLabel(kind: Kind, s: string) {
  if (kind === "circuit") {
    if (s === "Pending Review") return "Awaiting approval";
    if (s === "Verified") return "Published";
    if (s === "Event Not Launched") return "Published · no event link yet";
  }
  return s;
}

export function EventsManager({ kind, notify, autoNew }: { kind: Kind; notify: Notify; autoNew?: number }) {
  const cms = useCMS();
  const isBds = kind === "bds";
  const items = (isBds ? cms.tournaments : cms.circuitTournaments) as (TournamentItem | CircuitTournamentItem)[];
  const noun = isBds ? "tournament" : "event";

  const [view, setView] = useState("all");
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [editor, setEditor] = useState<{ id: string | null; form: EventForm } | null>(null);

  const open = (it?: TournamentItem | CircuitTournamentItem) => {
    setErr("");
    setEditor(it ? { id: it.id, form: toForm(it, kind) } : { id: null, form: blankForm(kind) });
  };
  useAutoNew(autoNew, () => open());

  const pending = !isBds ? (items as CircuitTournamentItem[]).filter((c) => c.status === "Pending Review") : [];

  const views = isBds
    ? [
        { id: "all", label: "All", count: items.length },
        { id: "Pre-Registration Open", label: "Open", count: items.filter((i) => i.status === "Pre-Registration Open").length },
        { id: "Pre-Registration Scheduled", label: "Scheduled", count: items.filter((i) => i.status === "Pre-Registration Scheduled").length },
        { id: "Registration Closed", label: "Closed", count: items.filter((i) => i.status === "Registration Closed").length },
      ]
    : [
        { id: "all", label: "All", count: items.length },
        { id: "Pending Review", label: "Awaiting approval", count: pending.length },
        { id: "published", label: "Published", count: items.length - pending.length },
      ];

  const list = items.filter((i) => {
    const s = q.trim().toLowerCase();
    const inView = view === "all" || (view === "published" ? i.status !== "Pending Review" : i.status === view);
    return inView && (!s || i.title.toLowerCase().includes(s) || (i.organizer || "").toLowerCase().includes(s) || (i.city || "").toLowerCase().includes(s));
  });

  const validate = (f: EventForm): string => {
    if (!f.title.trim()) return "Add a title.";
    if (!isBds && !f.organizer.trim()) return "Add the organizer.";
    if (f.categories.length === 0) return "Pick at least one category.";
    if (f.startDate && f.endDate && f.endDate < f.startDate) return "The end date is before the start date.";
    if (f.format === "Custom" && !f.customFormat.trim()) return "Name the custom debate format.";
    return "";
  };

  const save = (approve = false) => {
    if (!editor) return;
    const msg = validate(editor.form);
    if (msg) return setErr(msg);
    const payload = toPayload(editor.form, kind);
    if (isBds) {
      if (editor.id) cms.updateTournament(editor.id, payload as Partial<TournamentItem>);
      else cms.addTournament(payload as Omit<TournamentItem, "id">);
      notify(editor.id ? "Tournament updated. Live on the site." : "Tournament published. Live on the site.");
    } else if (editor.id) {
      cms.updateCircuitTournament(editor.id, payload as Partial<CircuitTournamentItem>);
      if (approve) cms.approveCircuitTournament(editor.id);
      notify(approve ? "Approved. The event is now on the public calendar." : "Event updated. Live on the site.");
    } else {
      cms.addCircuitTournament({ ...(payload as Omit<CircuitTournamentItem, "id">), status: "Verified" });
      notify("Event published. Live on the site.");
    }
    setEditor(null);
  };

  const remove = (it: TournamentItem | CircuitTournamentItem) => {
    const rejecting = !isBds && it.status === "Pending Review";
    const ask = rejecting ? `Reject and delete the submission “${it.title}”?` : `Delete “${it.title}”? It disappears from the site immediately.`;
    if (!confirm(ask)) return;
    if (isBds) cms.deleteTournament(it.id);
    else cms.deleteCircuitTournament(it.id);
    notify(rejecting ? "Submission rejected." : `${isBds ? "Tournament" : "Event"} deleted.`);
  };

  const duplicate = (it: TournamentItem) => {
    const { id: _id, ...rest } = it;
    cms.addTournament({ ...rest, title: `${it.title} (copy)`, status: "Pre-Registration Scheduled", isSignature: false });
    notify("Copy created. Edit its dates and publish when ready.");
  };

  /* ---------------- editor ---------------- */
  if (editor) {
    const f = editor.form;
    const set = (patch: Partial<EventForm>) => setEditor({ ...editor, form: { ...f, ...patch } });
    const original = editor.id ? items.find((i) => i.id === editor.id) : undefined;
    const isPending = !isBds && original?.status === "Pending Review";
    const physical = f.locationType === "Offline" || f.locationType === "Hybrid";

    const actions = (
      <>
        <button type="button" className="wp-link" onClick={() => setEditor(null)}>Cancel</button>
        {isPending ? (
          <>
            <button type="button" className="wp-btn" onClick={() => save(false)}>Save draft</button>
            <button type="button" className="wp-btn wp-btn-primary" onClick={() => save(true)}>Approve &amp; publish</button>
          </>
        ) : (
          <button type="button" className="wp-btn wp-btn-primary" onClick={() => save(false)}>{editor.id ? "Update" : "Publish"}</button>
        )}
      </>
    );

    return (
      <div className="wp-wrap">
        <div className="wp-head">
          <h1 className="wp-h1">{editor.id ? `Edit ${isBds ? "Tournament" : "Event"}` : `Add New ${isBds ? "Tournament" : "Event"}`}</h1>
          <button type="button" className="wp-btn" onClick={() => setEditor(null)}>← All {isBds ? "Tournaments" : "Events"}</button>
        </div>
        {isPending && <Notice tone="info">This event was submitted from the public site and is <strong>not visible</strong> yet. Check the details, then approve it.</Notice>}
        {err && <Notice tone="error">{err}</Notice>}

        <div className="wp-editor">
          <div className="wp-editor-main">
            <input className="wp-title-input" placeholder={`${isBds ? "Tournament" : "Event"} name`} value={f.title} onChange={(e) => set({ title: e.target.value })} autoFocus />

            <Box title="About">
              <textarea rows={5} placeholder="Short description shown on the event card" value={f.description} onChange={(e) => set({ description: e.target.value })} />
            </Box>

            <Box title="Date &amp; place">
              <div className="wp-grid">
                <Field label="Starts"><input type="date" value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} /></Field>
                <Field label="Ends"><input type="date" value={f.endDate} min={f.startDate} onChange={(e) => set({ endDate: e.target.value })} /></Field>
                <Field label="Mode">
                  <select value={f.locationType} onChange={(e) => set({ locationType: e.target.value as EventForm["locationType"] })}>
                    <option value="Offline">In person</option>
                    <option value="Online">Online</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="TBA">To be announced</option>
                  </select>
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
                  <select value={f.format} onChange={(e) => set({ format: e.target.value })}>
                    {TOURNAMENT_FORMATS.map((t) => <option key={t} value={t}>{TOURNAMENT_FORMAT_META[t].full} ({t})</option>)}
                    <option value="Custom">Other…</option>
                  </select>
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
                    <select disabled={f.isFeeTba} value={f.feeCurrency} onChange={(e) => set({ feeCurrency: e.target.value })} aria-label="Currency">
                      {SUPPORTED_CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
                    </select>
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
                <Field label="Registration link" hint={isBds ? "Leave empty to use BDS’s built-in pre-registration form." : undefined}>
                  <input disabled={f.isPreRegTba} value={f.preRegUrl} onChange={(e) => set({ preRegUrl: e.target.value })} placeholder="https://forms.gle/…" />
                  <label className="wp-check"><input type="checkbox" checked={f.isPreRegTba} onChange={(e) => set({ isPreRegTba: e.target.checked })} /><span>Not announced yet</span></label>
                </Field>
                <Field label="Facebook event" hint={!isBds ? "Events with a link are listed as launched." : undefined}>
                  <input disabled={f.isFacebookUrlTba} value={f.facebookEventUrl} onChange={(e) => set({ facebookEventUrl: e.target.value })} placeholder="https://facebook.com/events/…" />
                  <label className="wp-check"><input type="checkbox" checked={f.isFacebookUrlTba} onChange={(e) => set({ isFacebookUrlTba: e.target.checked })} /><span>Not announced yet</span></label>
                </Field>
              </div>
            </Box>
          </div>

          <div className="wp-editor-side">
            <Box title="Publish" foot={actions}>
              {isBds ? (
                <>
                  <Field label="Registration status">
                    <select value={f.status} onChange={(e) => set({ status: e.target.value })}>
                      <option>Pre-Registration Open</option>
                      <option>Pre-Registration Scheduled</option>
                      <option>Registration Closed</option>
                    </select>
                  </Field>
                  <label className="wp-check"><input type="checkbox" checked={f.isSignature} onChange={(e) => set({ isSignature: e.target.checked })} /><span>Feature as the signature event</span></label>
                </>
              ) : (
                <div className="wp-status-line">Status: <strong>{statusLabel(kind, original?.status || "Verified")}</strong></div>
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

  /* ---------------- list ---------------- */
  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <h1 className="wp-h1">{isBds ? "BDS Tournaments" : "Debate Calendar"}</h1>
        <button type="button" className="wp-btn wp-btn-ghost" onClick={() => open()}>Add New</button>
      </div>

      {!isBds && pending.length > 0 && view !== "Pending Review" && (
        <Notice tone="info">
          <strong>{pending.length}</strong> {pending.length === 1 ? "event is" : "events are"} waiting for your approval.{" "}
          <button type="button" className="wp-link" onClick={() => setView("Pending Review")}>Review now</button>
        </Notice>
      )}

      <Views views={views} current={view} onChange={setView} />
      <div className="wp-toolbar">
        <span className="wp-count">{list.length} {list.length === 1 ? "item" : "items"}</span>
        <input type="search" placeholder={`Search ${isBds ? "tournaments" : "events"}`} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <table className="wp-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>{isBds ? "Dates" : "Organizer"}</th>
            <th>{isBds ? "Place" : "Dates · place"}</th>
            <th>{isBds ? "Registration" : "Status"}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((it) => {
            const isPending = !isBds && it.status === "Pending Review";
            return (
              <tr key={it.id} className={isPending ? "is-pending" : ""}>
                <td data-label="Title">
                  <button type="button" className="wp-rowtitle" onClick={() => open(it)}>{it.title}</button>
                  {isBds && (it as TournamentItem).isSignature && <span className="wp-tag">Signature</span>}
                  <div className="wp-actions">
                    {isPending && (
                      <>
                        <button
                          type="button"
                          className="wp-ok"
                          onClick={() => {
                            cms.approveCircuitTournament(it.id);
                            notify("Approved. The event is now on the public calendar.");
                          }}
                        >
                          Approve
                        </button>
                        <span> | </span>
                      </>
                    )}
                    <button type="button" onClick={() => open(it)}>{isPending ? "Review" : "Edit"}</button>
                    {isBds && (
                      <>
                        <span> | </span>
                        <button type="button" onClick={() => duplicate(it as TournamentItem)}>Duplicate</button>
                      </>
                    )}
                    <span> | </span>
                    <button type="button" className="wp-danger" onClick={() => remove(it)}>{isPending ? "Reject" : "Delete"}</button>
                    {!isPending && (
                      <>
                        <span> | </span>
                        <Link href={isBds ? "/events" : "/tournaments"} target="_blank">View</Link>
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
                    <select
                      className="wp-inline-select"
                      value={it.status}
                      aria-label={`Status of ${it.title}`}
                      onChange={(e) => {
                        cms.updateTournament(it.id, { status: e.target.value as TournamentItem["status"] });
                        notify("Status updated. Live on the site.");
                      }}
                    >
                      <option>Pre-Registration Open</option>
                      <option>Pre-Registration Scheduled</option>
                      <option>Registration Closed</option>
                    </select>
                  ) : (
                    <span className={`wp-status ${isPending ? "is-pending" : ""}`}>{statusLabel(kind, it.status)}</span>
                  )}
                </td>
              </tr>
            );
          })}
          {list.length === 0 && (
            <tr>
              <td colSpan={4} className="wp-empty">
                {q || view !== "all" ? `No ${noun}s match.` : `No ${noun}s yet. Use Add New to create the first one.`}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
