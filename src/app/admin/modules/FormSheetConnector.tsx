"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, ExternalLink, PlusCircle, RefreshCw, Send, Table } from "lucide-react";
import { FormSheetSyncConfig, TournamentFormDocument } from "@/content/siteContent";
import { secureFetch } from "@/lib/securityClient";

interface FormSheetConnectorProps {
  form: TournamentFormDocument;
  onUpdateSheetSync: (next: FormSheetSyncConfig) => void;
  onFlushCms: () => Promise<{ success: boolean; error?: string }>;
  notify: (msg: string) => void;
}

function generateSecret(): string {
  const arr = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < 16; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

const LAYOUT_FIELD_TYPES = new Set(["section", "image_block", "note"]);

function buildFormAppsScript(
  secret: string,
  tabName: string,
  formName: string,
  columns: { key: string; label: string }[]
): string {
  const safeSecret = (secret || "CHANGE_ME_SECRET").replace(/"/g, '\\"');
  const safeTab = (tabName || formName || "Form Responses").replace(/"/g, '\\"');
  const safeForm = (formName || "BDS Form").replace(/"/g, '\\"');
  const colsJson = JSON.stringify(columns);

  return `// ============================================================================
// ${safeForm} — Google Sheets Live Table & Auto-Formatter
// Paste into Google Sheets -> Extensions -> Apps Script -> Code.gs
// Deploy as Web App (Execute as: Me | Who has access: Anyone)

const BDS_SECRET = "${safeSecret}";
const DEFAULT_TAB_NAME = "${safeTab}";
const SUMMARY_TAB_NAME = "Summary";
const FORM_COLUMNS = ${colsJson};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("BDS Form Sync")
    .addItem("Format & Initialize Table", "setupFormSheet")
    .addItem("Rebuild Summary Tab", "rebuildSummarySheet")
    .addToUi();
}

function getHeaders(cols) {
  const list = Array.isArray(cols) && cols.length ? cols : FORM_COLUMNS;
  return ["Timestamp", "Reference Code"].concat(list.map((c) => c.label || c.key)).concat(["Status"]);
}

function getOrCreateSheet(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  return sheet;
}

function setupFormSheet(tabName, cols) {
  const sheet = getOrCreateSheet(tabName || DEFAULT_TAB_NAME);
  const headers = getHeaders(cols);
  const existingLastCol = Math.max(sheet.getLastColumn(), headers.length);
  const firstRow = sheet.getRange(1, 1, 1, existingLastCol).getValues()[0];
  const hasHeaders = firstRow[0] === "Timestamp" && firstRow[1] === "Reference Code";

  if (!hasHeaders) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    headers.forEach((h, idx) => {
      if (firstRow[idx] !== h) sheet.getRange(1, idx + 1).setValue(h);
    });
  }

  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange
    .setBackground("#15171A")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setFontSize(10)
    .setVerticalAlignment("middle")
    .setWrap(true);
  sheet.setRowHeight(1, 34);
  sheet.setFrozenRows(1);

  for (let i = 1; i <= headers.length; i++) {
    sheet.setColumnWidth(i, i <= 2 ? 150 : i === headers.length ? 155 : 190);
  }

  if (sheet.getBandings().length === 0) {
    sheet.getRange(1, 1, Math.max(20, sheet.getLastRow() + 10), headers.length)
      .applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, true, false);
  }

  const statusColIdx = headers.length;
  const statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["Pending Verification", "Confirmed", "Waitlisted", "Rejected"], true)
    .setAllowInvalid(false)
    .build();
  const statusRange = sheet.getRange(2, statusColIdx, 1000, 1);
  statusRange.setDataValidation(statusRule);

  const rules = [
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Confirmed").setBackground("#ECFDF3").setFontColor("#067647").setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Pending Verification").setBackground("#FFFAEB").setFontColor("#B54708").setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Waitlisted").setBackground("#EFF6FF").setFontColor("#1D4ED8").setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo("Rejected").setBackground("#FEF3F2").setFontColor("#B42318").setRanges([statusRange]).build()
  ];
  sheet.setConditionalFormatRules(rules);

  if (!sheet.getFilter()) {
    sheet.getRange(1, 1, Math.max(2, sheet.getLastRow()), headers.length).createFilter();
  }
  return sheet;
}

function rebuildSummarySheet(tabName, cols) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const srcName = tabName || DEFAULT_TAB_NAME;
  const headers = getHeaders(cols);
  const statusColLetter = columnToLetter(headers.length);
  const summary = getOrCreateSheet(SUMMARY_TAB_NAME);
  summary.clear();

  const escaped = "'" + srcName.replace(/'/g, "''") + "'";
  const rows = [
    ["${safeForm} — Summary", ""],
    ["Total Responses", "=COUNTA(" + escaped + "!B2:B)"],
    ["", ""],
    ["Status", "Count"],
    ["Confirmed", "=COUNTIF(" + escaped + "!" + statusColLetter + "2:" + statusColLetter + ", \\"Confirmed\\")"],
    ["Pending Verification", "=COUNTIF(" + escaped + "!" + statusColLetter + "2:" + statusColLetter + ", \\"Pending Verification\\")"],
    ["Waitlisted", "=COUNTIF(" + escaped + "!" + statusColLetter + "2:" + statusColLetter + ", \\"Waitlisted\\")"],
    ["Rejected", "=COUNTIF(" + escaped + "!" + statusColLetter + "2:" + statusColLetter + ", \\"Rejected\\")"]
  ];
  summary.getRange(1, 1, rows.length, 2).setValues(rows);
  summary.getRange(1, 1, 1, 2).setBackground("#15171A").setFontColor("#FFFFFF").setFontWeight("bold");
  summary.getRange(4, 1, 1, 2).setBackground("#F8F8F9").setFontWeight("bold");
  summary.setColumnWidth(1, 220);
  summary.setColumnWidth(2, 120);
}

function columnToLetter(col) {
  let temp = "", letter = "";
  while (col > 0) {
    temp = (col - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    col = (col - temp - 1) / 26;
  }
  return letter;
}

function resolveFieldValue(rec, key) {
  const custom = rec.custom_answers || {};
  if (custom[key] !== undefined && custom[key] !== null) {
    return Array.isArray(custom[key]) ? custom[key].join(", ") : String(custom[key]);
  }
  const map = {
    teamName: rec.team_name,
    institution: rec.institution,
    division: rec.division,
    teamLeaderName: rec.team_leader_name,
    leaderEmail: rec.leader_email,
    leaderPhone: rec.leader_phone,
    speaker2Name: rec.speaker_2_name,
    speaker3Name: rec.speaker_3_name,
    adjudicatorName: rec.adjudicator_name,
    paymentSlipUrl: rec.payment_slip_url
  };
  if (map[key] !== undefined && map[key] !== null) return String(map[key]);
  if (rec[key] !== undefined && rec[key] !== null) return String(rec[key]);
  return "";
}

function recordToRow(rec, cols) {
  const list = Array.isArray(cols) && cols.length ? cols : FORM_COLUMNS;
  return [rec.created_at || new Date().toISOString(), rec.reference_code || ""]
    .concat(list.map((c) => resolveFieldValue(rec, c.key)))
    .concat([rec.status || "Pending Verification"]);
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (body.secret !== BDS_SECRET) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: "Invalid webhook secret." }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const tabName = body.sheetTabName || DEFAULT_TAB_NAME;
    const cols = Array.isArray(body.columns) && body.columns.length ? body.columns : FORM_COLUMNS;
    const sheet = setupFormSheet(tabName, cols);
    const action = body.action || "append";

    if (action === "ping") {
      if (body.autoCreateSummary) rebuildSummarySheet(tabName, cols);
      return ContentService.createTextOutput(JSON.stringify({ success: true, message: "Table formatted and ready." }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === "append" && body.record) {
      sheet.appendRow(recordToRow(body.record, cols));
      if (body.autoCreateSummary) rebuildSummarySheet(tabName, cols);
      return ContentService.createTextOutput(JSON.stringify({ success: true, syncedCount: 1 }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === "updateStatus" && body.referenceCode) {
      const lastRow = sheet.getLastRow();
      const statusColIdx = getHeaders(cols).length;
      if (lastRow >= 2) {
        const refs = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
        for (let i = 0; i < refs.length; i++) {
          if (String(refs[i][0]).trim() === String(body.referenceCode).trim()) {
            sheet.getRange(i + 2, statusColIdx).setValue(body.status || "Pending Verification");
            break;
          }
        }
      }
      if (body.autoCreateSummary) rebuildSummarySheet(tabName, cols);
      return ContentService.createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === "syncAll" && Array.isArray(body.records)) {
      const existingRefs = new Set();
      const lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        sheet.getRange(2, 2, lastRow - 1, 1).getValues().forEach((r) => existingRefs.add(String(r[0]).trim()));
      }
      const newRows = [];
      body.records.forEach((rec) => {
        const ref = String(rec.reference_code || "").trim();
        if (ref && !existingRefs.has(ref)) {
          newRows.push(recordToRow(rec, cols));
          existingRefs.add(ref);
        }
      });
      if (newRows.length > 0) {
        sheet.getRange(sheet.getLastRow() + 1, 1, newRows.length, getHeaders(cols).length).setValues(newRows);
      }
      if (body.autoCreateSummary) rebuildSummarySheet(tabName, cols);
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

export default function FormSheetConnector({
  form,
  onUpdateSheetSync,
  onFlushCms,
  notify,
}: FormSheetConnectorProps) {
  const initial = form.sheetSync || {
    enabled: false,
    sheetUrl: "",
    webhookUrl: "",
    sheetTabName: form.name || "Form Responses",
    webhookSecret: generateSecret(),
    autoCreateSummary: true,
  };

  const [draft, setDraft] = useState<FormSheetSyncConfig>(initial);
  const [copiedScript, setCopiedScript] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [autoCreating, setAutoCreating] = useState(false);
  const [googleConnected, setGoogleConnected] = useState<boolean | null>(null);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/google/status", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (active && d?.success) {
          setGoogleConnected(Boolean(d.connected));
          setGoogleEmail(d.email || null);
        }
      })
      .catch(() => {
        if (active) setGoogleConnected(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const columns = useMemo(
    () =>
      form.config.fields
        .filter((f) => !LAYOUT_FIELD_TYPES.has(f.type))
        .map((f) => ({ key: f.key, label: f.label || f.key })),
    [form.config.fields]
  );

  const appsScript = useMemo(
    () => buildFormAppsScript(draft.webhookSecret, draft.sheetTabName, form.name, columns),
    [draft.webhookSecret, draft.sheetTabName, form.name, columns]
  );

  const saveAndConnect = async (runPing: boolean) => {
    const next: FormSheetSyncConfig = {
      ...draft,
      enabled: Boolean(draft.webhookUrl.trim()),
      sheetTabName: draft.sheetTabName.trim() || form.name || "Form Responses",
    };
    setDraft(next);
    onUpdateSheetSync(next);

    if (runPing) setTesting(true);
    try {
      const res = await secureFetch("/api/registrations/sheets-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          upsertFormRoute: {
            formId: form.id,
            formName: form.name,
            enabled: next.enabled,
            sheetUrl: next.sheetUrl,
            webhookUrl: next.webhookUrl,
            sheetTabName: next.sheetTabName,
            webhookSecret: next.webhookSecret,
            autoCreateSummary: next.autoCreateSummary,
            syncStatusUpdates: true,
            columns,
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        notify(data?.error || "Could not save Google Sheet connection.");
        return;
      }

      await onFlushCms();

      if (runPing) {
        const pingRes = await secureFetch("/api/registrations/sheets-test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ formId: form.id }),
        });
        const pingData = await pingRes.json().catch(() => null);
        if (pingRes.ok && pingData?.success) {
          notify("Connected! Google Sheet table formatted and ready.");
        } else {
          notify(pingData?.error || "Saved, but could not reach the Apps Script Web App.");
        }
      } else {
        notify("Google Sheet settings saved.");
      }
    } finally {
      if (runPing) setTesting(false);
    }
  };

  const handleAutoCreateSheet = async () => {
    setAutoCreating(true);
    try {
      const res = await secureFetch("/api/registrations/sheets-auto-create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formId: form.id,
          formName: form.name,
          sheetTabName: draft.sheetTabName.trim() || form.name || "Form Responses",
          autoCreateSummary: draft.autoCreateSummary,
          columns,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        notify(data?.error || "Could not auto-create Google Sheet.");
        return;
      }
      const next: FormSheetSyncConfig = {
        ...draft,
        enabled: true,
        mode: "oauth",
        spreadsheetId: data.spreadsheetId,
        sheetUrl: data.sheetUrl,
        sheetTabName: data.sheetTabName || draft.sheetTabName,
      };
      setDraft(next);
      onUpdateSheetSync(next);
      await onFlushCms();
      notify("Google Sheet created, formatted, and connected!");
    } finally {
      setAutoCreating(false);
    }
  };

  const handleSyncAll = async () => {
    setSyncingAll(true);
    try {
      const res = await secureFetch("/api/registrations/sheets-sync-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formId: form.id }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        notify(`Synced ${data.syncedCount ?? 0} response(s) to Google Sheet.`);
      } else {
        notify(data?.error || "Could not sync responses.");
      }
    } finally {
      setSyncingAll(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="wp-box">
        <div className="wp-box-head flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Table className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.6} />
            <span>Google Sheet Sync</span>
          </div>
          {draft.enabled && (draft.spreadsheetId || draft.webhookUrl) && (
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              Connected
            </span>
          )}
        </div>

        <div className="wp-box-body space-y-4">
          {googleConnected && (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--wp-text)]">
                    Google Account Connected{googleEmail ? ` (${googleEmail})` : ""}
                  </div>
                  <p className="text-xs text-[var(--wp-muted)] m-0 mt-0.5">
                    {draft.spreadsheetId
                      ? "This form automatically creates and syncs rows to its Google Sheet."
                      : "Create a formatted Google Sheet in your Drive with one click."}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {draft.spreadsheetId && draft.sheetUrl && (
                    <>
                      <a
                        href={draft.sheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="wp-btn !min-h-[34px] !px-3 text-xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.6} />
                        <span>Open Sheet</span>
                      </a>
                      <button
                        type="button"
                        className="wp-btn !min-h-[34px] !px-3 text-xs"
                        disabled={syncingAll || autoCreating}
                        onClick={handleSyncAll}
                      >
                        <Send className="w-3.5 h-3.5" strokeWidth={1.6} />
                        <span>{syncingAll ? "Syncing…" : "Sync Existing"}</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="wp-btn wp-btn-primary !min-h-[34px] !px-3 text-xs"
                    disabled={autoCreating || syncingAll}
                    onClick={handleAutoCreateSheet}
                  >
                    <PlusCircle className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>
                      {autoCreating
                        ? "Creating…"
                        : draft.spreadsheetId
                        ? "Create Fresh Sheet"
                        : "Auto-Create Google Sheet"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <details open={!googleConnected || Boolean(draft.webhookUrl)}>
            <summary className="cursor-pointer text-xs font-semibold text-[var(--wp-muted)] hover:text-[var(--wp-text)] select-none">
              {googleConnected ? "Or connect manually with Apps Script" : "Connect manually with Apps Script"}
            </summary>
            <div className="mt-3 space-y-4">
              <div className="wp-grid">
            <label className="wp-field">
              <span className="wp-label">Google Sheet Link</span>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={draft.sheetUrl}
                  onChange={(e) => setDraft({ ...draft, sheetUrl: e.target.value })}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="flex-1"
                />
                {draft.sheetUrl.trim() && (
                  <a
                    href={draft.sheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="wp-btn !min-h-[38px] !px-3 shrink-0"
                    title="Open Google Sheet"
                  >
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </a>
                )}
              </div>
            </label>

            <label className="wp-field">
              <span className="wp-label">Sheet Tab Name</span>
              <input
                type="text"
                value={draft.sheetTabName}
                onChange={(e) => setDraft({ ...draft, sheetTabName: e.target.value })}
                placeholder={form.name || "Form Responses"}
              />
            </label>
          </div>

          <div className="rounded-xl border border-[var(--wp-line)] bg-[var(--wp-surface)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[var(--wp-text)]">
                1. Copy &amp; Deploy Apps Script in your Google Sheet
              </span>
              <button
                type="button"
                className="wp-btn !min-h-[30px] !px-3 text-xs"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(appsScript)
                    .then(() => {
                      setCopiedScript(true);
                      notify("Apps Script copied! Paste into Extensions → Apps Script.");
                      setTimeout(() => setCopiedScript(false), 2500);
                    })
                    .catch(() => {});
                }}
              >
                {copiedScript ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={1.6} />
                ) : (
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
                )}
                <span>{copiedScript ? "Copied" : "Copy Script"}</span>
              </button>
            </div>
            <p className="text-xs text-[var(--wp-muted)] leading-relaxed">
              Open your Google Sheet → <strong>Extensions → Apps Script</strong> → paste the script →{" "}
              <strong>Deploy → New deployment → Web app</strong> (Execute as: <strong>Me</strong>, Who has access:{" "}
              <strong>Anyone</strong>) → paste the Web App URL below.
            </p>
          </div>

          <label className="wp-field">
            <span className="wp-label">2. Apps Script Web App URL *</span>
            <input
              type="url"
              value={draft.webhookUrl}
              onChange={(e) => setDraft({ ...draft, webhookUrl: e.target.value })}
              placeholder="https://script.google.com/macros/s/.../exec"
            />
          </label>

          <label className="wp-check">
            <input
              type="checkbox"
              className="wpa-checkbox"
              checked={draft.autoCreateSummary}
              onChange={(e) => setDraft({ ...draft, autoCreateSummary: e.target.checked })}
            />
            <span>Create &amp; auto-update a Summary dashboard tab</span>
          </label>

          <div className="pt-2 border-t border-[var(--wp-line-soft)] flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs text-[var(--wp-muted)]">
              Auto-creates {columns.length + 3} table columns matching this form&apos;s questions.
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {draft.webhookUrl.trim() && (
                <button
                  type="button"
                  className="wp-btn"
                  disabled={syncingAll || testing}
                  onClick={handleSyncAll}
                >
                  <Send className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>{syncingAll ? "Syncing…" : "Sync Existing"}</span>
                </button>
              )}
              <button
                type="button"
                className="wp-btn wp-btn-primary"
                disabled={testing || !draft.webhookUrl.trim()}
                onClick={() => void saveAndConnect(true)}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testing ? "animate-spin" : ""}`} strokeWidth={1.6} />
                <span>{testing ? "Connecting…" : "Connect & Create Table"}</span>
              </button>
            </div>
          </div>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
