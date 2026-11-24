"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { secureFetch } from "@/lib/securityClient";

type Notify = (msg: string) => void;

interface TournamentSheetRoute {
  id: string;
  tournamentTitle: string;
  enabled: boolean;
  sheetUrl: string;
  webhookUrl: string;
  sheetTabName: string;
  webhookSecret: string;
  autoCreateSummary: boolean;
  syncStatusUpdates: boolean;
}

interface GoogleSheetsConfig {
  enabled: boolean;
  sheetUrl: string;
  webhookUrl: string;
  sheetTabName: string;
  webhookSecret: string;
  autoCreateSummary: boolean;
  syncStatusUpdates: boolean;
  tournamentRoutes: TournamentSheetRoute[];
  lastSyncAt: number;
  lastSyncOk: boolean | null;
  lastSyncError: string | null;
  totalSynced: number;
}

const DEFAULT_CONFIG: GoogleSheetsConfig = {
  enabled: false,
  sheetUrl: "",
  webhookUrl: "",
  sheetTabName: "BDS Pre-Registrations",
  webhookSecret: "",
  autoCreateSummary: true,
  syncStatusUpdates: true,
  tournamentRoutes: [],
  lastSyncAt: 0,
  lastSyncOk: null,
  lastSyncError: null,
  totalSynced: 0,
};

function formatTime(ms: number): string {
  if (!ms) return "Never";
  try {
    return new Date(ms).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Unknown";
  }
}

function randomSecret(): string {
  const arr = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < 16; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function buildAppsScript(secret: string, tabName: string): string {
  const safeSecret = (secret || "CHANGE_ME_SECRET").replace(/"/g, '\\"');
  const safeTab = (tabName || "BDS Pre-Registrations").replace(/"/g, '\\"');

  return `// ============================================================================
// Bangladesh Debaters Society (BDS) — Google Sheets Live Sync & Menu UI
// Paste into Google Sheets -> Extensions -> Apps Script -> Code.gs
// Deploy as Web App (Execute as: Me | Who has access: Anyone)
// ============================================================================

const BDS_SECRET = "${safeSecret}";
const DEFAULT_TAB_NAME = "${safeTab}";
const SUMMARY_TAB_NAME = "Summary";

const HEADERS = [
  "Timestamp",
  "Reference Code",
  "Tournament",
  "Team Name",
  "Institution",
  "Division",
  "Team Leader",
  "Leader Email",
  "Leader Phone",
  "Speaker 2",
  "Speaker 3",
  "Adjudicator",
  "Payment Slip",
  "Status",
  "Custom Answers"
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("BDS Registrations")
    .addItem("Format & Initialize Sheet", "setupBDSSheet")
    .addItem("Rebuild Summary Dashboard", "rebuildSummarySheet")
    .addSeparator()
    .addItem("Open Quick Stats Sidebar", "showBDSSidebar")
    .addToUi();
}

function getOrCreateResponseSheet(tabName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const name = tabName || DEFAULT_TAB_NAME;
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function setupBDSSheet(tabName) {
  const sheet = getOrCreateResponseSheet(tabName);
  const firstRow = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  const hasHeaders = firstRow[0] === HEADERS[0] && firstRow[1] === HEADERS[1];

  if (!hasHeaders) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }

  const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
  headerRange
    .setBackground("#15171A")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setFontSize(10)
    .setVerticalAlignment("middle");
  sheet.setRowHeight(1, 32);
  sheet.setFrozenRows(1);

  const widths = [155, 135, 190, 200, 190, 95, 150, 190, 130, 140, 140, 140, 170, 155, 220];
  widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));

  const statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["Pending Verification", "Confirmed", "Waitlisted", "Rejected"], true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, 14, 1000, 1).setDataValidation(statusRule);

  const statusCol = sheet.getRange(2, 14, 1000, 1);
  const rules = [
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Confirmed").setBackground("#ECFDF3").setFontColor("#067647").setRanges([statusCol]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Pending Verification").setBackground("#FFFAEB").setFontColor("#B54708").setRanges([statusCol]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Waitlisted").setBackground("#EFF6FF").setFontColor("#1D4ED8").setRanges([statusCol]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Rejected").setBackground("#FEF3F2").setFontColor("#B42318").setRanges([statusCol]).build()
  ];
  sheet.setConditionalFormatRules(rules);

  if (!sheet.getFilter()) {
    sheet.getRange(1, 1, Math.max(2, sheet.getLastRow()), HEADERS.length).createFilter();
  }
  return sheet;
}

function rebuildSummarySheet(tabName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const srcName = tabName || DEFAULT_TAB_NAME;
  let summary = ss.getSheetByName(SUMMARY_TAB_NAME);
  if (!summary) {
    summary = ss.insertSheet(SUMMARY_TAB_NAME);
  }
  summary.clear();

  const escaped = "'" + srcName.replace(/'/g, "''") + "'";
  const rows = [
    ["BDS Pre-Registrations Summary", ""],
    ["Total Registrations", "=COUNTA(" + escaped + "!B2:B)"],
    ["", ""],
    ["By Status", "Count"],
    ["Confirmed", "=COUNTIF(" + escaped + "!N2:N, \\"Confirmed\\")"],
    ["Pending Verification", "=COUNTIF(" + escaped + "!N2:N, \\"Pending Verification\\")"],
    ["Waitlisted", "=COUNTIF(" + escaped + "!N2:N, \\"Waitlisted\\")"],
    ["Rejected", "=COUNTIF(" + escaped + "!N2:N, \\"Rejected\\")"],
    ["", ""],
    ["By Division", "Count"],
    ["Open", "=COUNTIF(" + escaped + "!F2:F, \\"Open\\")"],
    ["IC", "=COUNTIF(" + escaped + "!F2:F, \\"IC\\")"],
    ["IS", "=COUNTIF(" + escaped + "!F2:F, \\"IS\\")"],
    ["ISC", "=COUNTIF(" + escaped + "!F2:F, \\"ISC\\")"],
    ["ISC Open", "=COUNTIF(" + escaped + "!F2:F, \\"ISC Open\\")"]
  ];
  summary.getRange(1, 1, rows.length, 2).setValues(rows);
  summary.getRange(1, 1, 1, 2).setBackground("#15171A").setFontColor("#FFFFFF").setFontWeight("bold");
  summary.getRange(4, 1, 1, 2).setBackground("#F8F8F9").setFontWeight("bold");
  summary.getRange(10, 1, 1, 2).setBackground("#F8F8F9").setFontWeight("bold");
  summary.setColumnWidth(1, 220);
  summary.setColumnWidth(2, 120);
}

function showBDSSidebar() {
  const sheet = getOrCreateResponseSheet(DEFAULT_TAB_NAME);
  const lastRow = sheet.getLastRow();
  const total = Math.max(0, lastRow - 1);
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;padding:12px;color:#15171A;">' +
    '<h3 style="margin:0 0 6px;">BDS Registrations</h3>' +
    '<p style="font-size:13px;color:#6E717A;margin:0 0 12px;">Live synced from BDS Rust Backend</p>' +
    '<div style="padding:12px;border:1px solid #E6E6EA;border-radius:8px;background:#F8F8F9;">' +
    '<div style="font-size:11px;color:#6E717A;text-transform:uppercase;">Total Rows</div>' +
    '<div style="font-size:24px;font-weight:600;">' + total + '</div>' +
    '</div>' +
    '</div>'
  ).setTitle("BDS Registrations");
  SpreadsheetApp.getUi().showSidebar(html);
}

function recordToRow(rec) {
  return [
    rec.created_at || new Date().toISOString(),
    rec.reference_code || "",
    rec.tournament_title || "BDS Tournament",
    rec.team_name || "",
    rec.institution || "",
    rec.division || "Open",
    rec.team_leader_name || "",
    rec.leader_email || "",
    rec.leader_phone || "",
    rec.speaker_2_name || "",
    rec.speaker_3_name || "",
    rec.adjudicator_name || "",
    rec.payment_slip_url || "",
    rec.status || "Pending Verification",
    rec.custom_answers ? JSON.stringify(rec.custom_answers) : ""
  ];
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (body.secret !== BDS_SECRET) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: "Invalid webhook secret." }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const tabName = body.sheetTabName || DEFAULT_TAB_NAME;
    const sheet = setupBDSSheet(tabName);
    const action = body.action || "append";

    if (action === "ping") {
      if (body.autoCreateSummary) rebuildSummarySheet(tabName);
      return ContentService.createTextOutput(JSON.stringify({ success: true, message: "Sheet formatted and ready." }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === "append" && body.record) {
      sheet.appendRow(recordToRow(body.record));
      if (body.autoCreateSummary) rebuildSummarySheet(tabName);
      return ContentService.createTextOutput(JSON.stringify({ success: true, syncedCount: 1 }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === "updateStatus" && body.referenceCode) {
      const lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        const refs = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
        for (let i = 0; i < refs.length; i++) {
          if (String(refs[i][0]).trim() === String(body.referenceCode).trim()) {
            sheet.getRange(i + 2, 14).setValue(body.status || "Pending Verification");
            break;
          }
        }
      }
      if (body.autoCreateSummary) rebuildSummarySheet(tabName);
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === "syncAll" && Array.isArray(body.records)) {
      const existingRefs = new Set();
      const lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        const refs = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
        refs.forEach((r) => existingRefs.add(String(r[0]).trim()));
      }
      const newRows = [];
      body.records.forEach((rec) => {
        const ref = String(rec.reference_code || "").trim();
        if (ref && !existingRefs.has(ref)) {
          newRows.push(recordToRow(rec));
          existingRefs.add(ref);
        }
      });
      if (newRows.length > 0) {
        sheet.getRange(sheet.getLastRow() + 1, 1, newRows.length, HEADERS.length).setValues(newRows);
      }
      if (body.autoCreateSummary) rebuildSummarySheet(tabName);
      return ContentService.createTextOutput(JSON.stringify({ success: true, syncedCount: newRows.length }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ success: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
}

export function GoogleSheetsSyncPanel({
  notify,
  totalRegistrations,
  tournaments,
  registrations,
}: {
  notify: Notify;
  totalRegistrations: number;
  tournaments: { id: string; title: string }[];
  registrations: { tournament_title?: string }[];
}) {
  const [config, setConfig] = useState<GoogleSheetsConfig>(DEFAULT_CONFIG);
  const [selectedTarget, setSelectedTarget] = useState<string>("default");
  const [newRouteTitle, setNewRouteTitle] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [error, setError] = useState("");

  const loadConfig = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await fetch("/api/registrations/sheets-config", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || `Failed to load Google Sheets settings (HTTP ${res.status}).`);
        return;
      }
      if (data.config) {
        setConfig({
          ...DEFAULT_CONFIG,
          ...data.config,
          tournamentRoutes: Array.isArray(data.config.tournamentRoutes)
            ? data.config.tournamentRoutes
            : [],
        });
      }
    } catch {
      setError("Could not reach the Rust backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const activeRoute = useMemo(
    () =>
      selectedTarget === "default"
        ? null
        : config.tournamentRoutes.find((r) => r.id === selectedTarget) || null,
    [config.tournamentRoutes, selectedTarget]
  );

  const activeFields = activeRoute ?? {
    enabled: config.enabled,
    sheetUrl: config.sheetUrl,
    webhookUrl: config.webhookUrl,
    sheetTabName: config.sheetTabName,
    webhookSecret: config.webhookSecret,
    autoCreateSummary: config.autoCreateSummary,
    syncStatusUpdates: config.syncStatusUpdates,
  };

  const activeRegCount = useMemo(() => {
    if (!activeRoute) return totalRegistrations;
    const norm = activeRoute.tournamentTitle.trim().toLowerCase();
    return registrations.filter(
      (r) => (r.tournament_title || "").trim().toLowerCase() === norm
    ).length;
  }, [activeRoute, registrations, totalRegistrations]);

  const unmappedTournaments = useMemo(() => {
    const mapped = new Set(
      config.tournamentRoutes.map((r) => r.tournamentTitle.trim().toLowerCase())
    );
    return tournaments.filter((t) => !mapped.has(t.title.trim().toLowerCase()));
  }, [tournaments, config.tournamentRoutes]);

  const appsScriptCode = useMemo(
    () => buildAppsScript(activeFields.webhookSecret, activeFields.sheetTabName),
    [activeFields.webhookSecret, activeFields.sheetTabName]
  );

  const updateActiveField = (patch: Partial<TournamentSheetRoute>) => {
    if (!activeRoute) {
      setConfig((c) => ({ ...c, ...patch }));
    } else {
      setConfig((c) => ({
        ...c,
        tournamentRoutes: c.tournamentRoutes.map((r) =>
          r.id === activeRoute.id ? { ...r, ...patch } : r
        ),
      }));
    }
  };

  const saveConfig = async (nextConfig: GoogleSheetsConfig, msg: string) => {
    try {
      setSaving(true);
      setError("");
      const res = await secureFetch("/api/registrations/sheets-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: nextConfig.enabled,
          sheetUrl: nextConfig.sheetUrl,
          webhookUrl: nextConfig.webhookUrl,
          sheetTabName: nextConfig.sheetTabName,
          webhookSecret: nextConfig.webhookSecret,
          autoCreateSummary: nextConfig.autoCreateSummary,
          syncStatusUpdates: nextConfig.syncStatusUpdates,
          tournamentRoutes: nextConfig.tournamentRoutes,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || "Failed to save Google Sheets settings.");
        return false;
      }
      if (data.config) {
        setConfig({
          ...DEFAULT_CONFIG,
          ...data.config,
          tournamentRoutes: Array.isArray(data.config.tournamentRoutes)
            ? data.config.tournamentRoutes
            : [],
        });
      }
      notify(msg);
      return true;
    } catch {
      setError("Failed to communicate with the Rust backend.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveConfig(
      config,
      activeRoute
        ? `Saved Google Sheet settings for “${activeRoute.tournamentTitle}”.`
        : "Default Google Sheet settings saved."
    );
  };

  const handleAddRoute = async () => {
    const title = newRouteTitle.trim();
    if (!title) return;
    if (
      config.tournamentRoutes.some(
        (r) => r.tournamentTitle.trim().toLowerCase() === title.toLowerCase()
      )
    ) {
      setError(`A sheet route for “${title}” already exists.`);
      return;
    }
    const newRoute: TournamentSheetRoute = {
      id: `route-${Date.now()}`,
      tournamentTitle: title,
      enabled: true,
      sheetUrl: "",
      webhookUrl: "",
      sheetTabName: title.slice(0, 60),
      webhookSecret: randomSecret(),
      autoCreateSummary: true,
      syncStatusUpdates: true,
    };
    const next = {
      ...config,
      tournamentRoutes: [...config.tournamentRoutes, newRoute],
    };
    setConfig(next);
    setNewRouteTitle("");
    setSelectedTarget(newRoute.id);
    await saveConfig(next, `Added Google Sheet route for “${title}”.`);
  };

  const handleDeleteRoute = async (route: TournamentSheetRoute) => {
    if (!confirm(`Remove Google Sheet route for “${route.tournamentTitle}”?`)) return;
    const next = {
      ...config,
      tournamentRoutes: config.tournamentRoutes.filter((r) => r.id !== route.id),
    };
    setConfig(next);
    setSelectedTarget("default");
    await saveConfig(next, `Removed route for “${route.tournamentTitle}”.`);
  };

  const handleTest = async () => {
    try {
      setTesting(true);
      setError("");
      const res = await secureFetch("/api/registrations/sheets-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(activeRoute ? { routeId: activeRoute.id } : {}),
      });
      const data = await res.json().catch(() => null);
      if (data?.config) setConfig((c) => ({ ...c, ...data.config }));
      if (!res.ok || !data?.success) {
        setError(data?.error || "Connection test failed.");
        return;
      }
      notify("Connected! Google Sheet headers, dropdowns & Summary tab formatted.");
    } catch {
      setError("Failed to test Google Sheets connection.");
    } finally {
      setTesting(false);
    }
  };

  const handleSyncAll = async () => {
    try {
      setSyncingAll(true);
      setError("");
      const res = await secureFetch("/api/registrations/sheets-sync-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(activeRoute ? { routeId: activeRoute.id } : {}),
      });
      const data = await res.json().catch(() => null);
      if (data?.config) setConfig((c) => ({ ...c, ...data.config }));
      if (!res.ok || !data?.success) {
        setError(data?.error || "Failed to sync registrations to Google Sheets.");
        return;
      }
      notify(`Synced ${data.syncedCount ?? activeRegCount} registration(s) to Google Sheets.`);
    } catch {
      setError("Failed to sync registrations to Google Sheets.");
    } finally {
      setSyncingAll(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptCode);
      setCopiedScript(true);
      notify("Apps Script copied to clipboard.");
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      notify("Select and copy the script manually.");
    }
  };

  return (
    <div className="wpa-subview-enter space-y-4">
      {error && (
        <div className="wp-notice is-error" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{error}</span>
        </div>
      )}

      {/* Event / Sheet Route Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTarget("default")}
            className={`wp-btn ${selectedTarget === "default" ? "wp-btn-primary" : ""}`}
          >
            <span>Default Sheet</span>
          </button>
          {config.tournamentRoutes.map((route) => (
            <button
              key={route.id}
              type="button"
              onClick={() => setSelectedTarget(route.id)}
              className={`wp-btn ${selectedTarget === route.id ? "wp-btn-primary" : ""}`}
            >
              <span>{route.tournamentTitle}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={newRouteTitle}
            onChange={(e) => setNewRouteTitle(e.target.value)}
            className="wp-inline-select"
            aria-label="Choose tournament to add"
          >
            <option value="">+ Add tournament…</option>
            {unmappedTournaments.map((t) => (
              <option key={t.id} value={t.title}>
                {t.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="wp-btn"
            onClick={handleAddRoute}
            disabled={!newRouteTitle.trim() || saving}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Add</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="wp-box">
        <div className="wp-box-head flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-[#15171A] shrink-0" strokeWidth={1.75} />
            <span className="truncate">
              {activeRoute
                ? `${activeRoute.tournamentTitle} — Google Sheet`
                : "Default Google Sheet (All Unmapped Events)"}
            </span>
            <span className={`wp-status ${!activeFields.enabled ? "is-pending" : ""}`}>
              {activeFields.enabled ? "Active" : "Paused"}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeRoute && (
              <button
                type="button"
                className="wp-btn wp-danger"
                onClick={() => handleDeleteRoute(activeRoute)}
                title="Remove this event route"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
            <button
              type="button"
              role="switch"
              aria-checked={activeFields.enabled}
              aria-label="Toggle Google Sheets Auto-Sync"
              disabled={saving || loading}
              onClick={() => {
                const nextEnabled = !activeFields.enabled;
                const nextConfig = !activeRoute
                  ? { ...config, enabled: nextEnabled }
                  : {
                      ...config,
                      tournamentRoutes: config.tournamentRoutes.map((r) =>
                        r.id === activeRoute.id ? { ...r, enabled: nextEnabled } : r
                      ),
                    };
                setConfig(nextConfig);
                saveConfig(
                  nextConfig,
                  `Google Sheets Auto-Sync turned ${nextEnabled ? "ON" : "OFF"}.`
                );
              }}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:opacity-50 ${
                activeFields.enabled
                  ? "bg-[#15171A] border-[#15171A]"
                  : "bg-[#E6E6EA] border-[#D4D4DC]"
              }`}
              style={{ minHeight: "20px", padding: "1px" }}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                  activeFields.enabled ? "translate-x-4" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="wp-box-body space-y-3">
          <div className="wp-grid">
            <label className="wp-field">
              <span className="wp-label">Google Sheet URL</span>
              <div className="wp-inline">
                <input
                  type="url"
                  value={activeFields.sheetUrl}
                  onChange={(e) => updateActiveField({ sheetUrl: e.target.value })}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  disabled={loading}
                />
                {activeFields.sheetUrl && (
                  <a
                    href={activeFields.sheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="wp-btn"
                    title="Open Google Sheet"
                  >
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </a>
                )}
              </div>
            </label>

            <label className="wp-field">
              <span className="wp-label">Apps Script Web App URL</span>
              <input
                type="url"
                value={activeFields.webhookUrl}
                onChange={(e) => updateActiveField({ webhookUrl: e.target.value })}
                placeholder="https://script.google.com/macros/s/.../exec"
                disabled={loading}
              />
            </label>

            <label className="wp-field">
              <span className="wp-label">Response Tab Name</span>
              <input
                type="text"
                value={activeFields.sheetTabName}
                onChange={(e) => updateActiveField({ sheetTabName: e.target.value })}
                placeholder="BDS Pre-Registrations"
                disabled={loading}
              />
            </label>

            <label className="wp-field">
              <span className="wp-label">Webhook Secret</span>
              <div className="wp-inline">
                <input
                  type={showSecret ? "text" : "password"}
                  value={activeFields.webhookSecret}
                  onChange={(e) => updateActiveField({ webhookSecret: e.target.value })}
                  disabled={loading}
                  className="font-mono"
                />
                <button
                  type="button"
                  className="wp-btn"
                  onClick={() => setShowSecret((s) => !s)}
                  aria-label={showSecret ? "Hide secret" : "Show secret"}
                >
                  {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <label className="wp-check">
              <input
                type="checkbox"
                checked={activeFields.autoCreateSummary}
                onChange={(e) => updateActiveField({ autoCreateSummary: e.target.checked })}
                disabled={loading}
              />
              <span>Summary tab</span>
            </label>
            <label className="wp-check">
              <input
                type="checkbox"
                checked={activeFields.syncStatusUpdates}
                onChange={(e) => updateActiveField({ syncStatusUpdates: e.target.checked })}
                disabled={loading}
              />
              <span>Sync status changes</span>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-[#EFEFF3] text-[12px]">
            <div>
              <div className="text-[#6E717A]">Last Sync</div>
              <div className="font-medium text-[#15171A] mt-0.5">{formatTime(config.lastSyncAt)}</div>
            </div>
            <div>
              <div className="text-[#6E717A]">Total Rows Pushed</div>
              <div className="font-mono font-semibold text-[#15171A] mt-0.5">{config.totalSynced}</div>
            </div>
            <div>
              <div className="text-[#6E717A]">Last Result</div>
              <div className="font-medium text-[#15171A] mt-0.5">
                {config.lastSyncOk === null
                  ? "Not tested"
                  : config.lastSyncOk
                  ? "Success"
                  : config.lastSyncError || "Error"}
              </div>
            </div>
          </div>
        </div>

        <div className="wp-box-foot">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="wp-btn"
              onClick={handleTest}
              disabled={testing || loading || !activeFields.webhookUrl.trim()}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? "animate-spin" : ""}`} strokeWidth={1.75} />
              <span>{testing ? "Testing…" : "Test & Format Sheet"}</span>
            </button>
            <button
              type="button"
              className="wp-btn"
              onClick={handleSyncAll}
              disabled={syncingAll || loading || !activeFields.webhookUrl.trim()}
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{syncingAll ? "Syncing…" : `Sync Existing (${activeRegCount})`}</span>
            </button>
          </div>
          <button type="submit" className="wp-btn wp-btn-primary" disabled={saving || loading}>
            {saving ? "Saving…" : "Save Settings"}
          </button>
        </div>
      </form>

      {/* Apps Script Setup */}
      <section className="wp-box">
        <div className="wp-box-head flex items-center justify-between gap-2">
          <span>
            Apps Script (Code.gs)
            {activeRoute ? ` — ${activeRoute.tournamentTitle}` : ""}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" className="wp-btn" onClick={() => setShowScript((s) => !s)}>
              <span>{showScript ? "Hide Script" : "Show Script"}</span>
            </button>
            <button type="button" className="wp-btn" onClick={handleCopyScript}>
              {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedScript ? "Copied" : "Copy Script"}</span>
            </button>
          </div>
        </div>
        {showScript && (
          <div className="wp-box-body">
            <pre className="p-3 rounded-[6px] bg-[#F8F8F9] border border-[#E6E6EA] text-[11.5px] font-mono text-[#15171A] overflow-x-auto max-h-64 m-0">
              <code>{appsScriptCode}</code>
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
