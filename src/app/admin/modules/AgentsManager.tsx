"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Play, Layers, AlertCircle } from "lucide-react";
import { secureFetch } from "@/lib/securityClient";

type Notify = (msg: string) => void;

interface AgentsConfig {
  fbCalendarSyncEnabled: boolean;
  fbCalendarPostUrl: string;
  fbCalendarSyncIntervalHours: number;
  fbCalendarDedupOnStartup: boolean;
  fbPreviewEnabled: boolean;
  aiSubmissionVerifierEnabled: boolean;
  autoTrashPurgerEnabled: boolean;
  trafficTelemetryEnabled: boolean;
  updatedAt: number;
}

interface CalendarSyncStatus {
  sourceUrl: string;
  intervalHours: number;
  lastRunAt: number;
  nextRunAt: number;
  lastFoundLinks: number;
  lastImportedCount: number;
  lastSkippedDuplicates: number;
  lastFailedCount: number;
  totalImportedLifetime: number;
  isRunning: boolean;
  lastError: string | null;
}

const DEFAULT_CONFIG: AgentsConfig = {
  fbCalendarSyncEnabled: true,
  fbCalendarPostUrl: "https://www.facebook.com/share/p/192DGXpdVi/",
  fbCalendarSyncIntervalHours: 48,
  fbCalendarDedupOnStartup: true,
  fbPreviewEnabled: true,
  aiSubmissionVerifierEnabled: true,
  autoTrashPurgerEnabled: true,
  trafficTelemetryEnabled: true,
  updatedAt: 0,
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

function Toggle({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:opacity-50 ${
        checked
          ? "bg-[#15171A] border-[#15171A]"
          : "bg-[#E6E6EA] border-[#D4D4DC]"
      }`}
      style={{ minHeight: "20px", padding: "1px" }}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
          checked ? "translate-x-4" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

export function AgentsManager({ notify }: { notify: Notify }) {
  const [config, setConfig] = useState<AgentsConfig>(DEFAULT_CONFIG);
  const [syncStatus, setSyncStatus] = useState<CalendarSyncStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [deduping, setDeduping] = useState(false);
  const [error, setError] = useState("");

  const loadConfig = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await fetch("/api/agents/config", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(
          data?.error ||
            (res.status === 404
              ? "Rust backend returned 404 for /api/agents/config — rebuild & restart bds-backend."
              : `Failed to load backend agent configuration (HTTP ${res.status}).`)
        );
        return;
      }
      if (data.config) setConfig(data.config);
      if (data.calendarSyncStatus) setSyncStatus(data.calendarSyncStatus);
    } catch {
      setError("Could not reach the Rust backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const patchConfig = async (patch: Partial<AgentsConfig>, successMsg: string) => {
    try {
      setSaving(true);
      setError("");
      const res = await secureFetch("/api/agents/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to save configuration.");
        return false;
      }
      if (data.config) setConfig(data.config);
      if (data.calendarSyncStatus) setSyncStatus(data.calendarSyncStatus);
      notify(successMsg);
      return true;
    } catch {
      setError("Failed to communicate with the Rust backend.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveScanner = async (e: React.FormEvent) => {
    e.preventDefault();
    await patchConfig(
      {
        fbCalendarSyncEnabled: config.fbCalendarSyncEnabled,
        fbCalendarPostUrl: config.fbCalendarPostUrl,
        fbCalendarSyncIntervalHours: Number(config.fbCalendarSyncIntervalHours) || 48,
        fbCalendarDedupOnStartup: config.fbCalendarDedupOnStartup,
      },
      "Facebook scanner settings saved."
    );
  };

  const handleScanNow = async () => {
    try {
      setScanning(true);
      setError("");
      const res = await secureFetch("/api/cms/calendar-sync/run", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Could not start Facebook post scan.");
        return;
      }
      notify("Facebook post scan started in background.");
      setTimeout(() => {
        loadConfig();
      }, 2500);
    } catch {
      setError("Failed to trigger Facebook post scan.");
    } finally {
      setScanning(false);
    }
  };

  const handleDeduplicate = async () => {
    try {
      setDeduping(true);
      setError("");
      const res = await secureFetch("/api/cms/deduplicate", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Deduplication failed.");
        return;
      }
      notify(`Deduplication complete: ${data.removed ?? 0} duplicate(s) removed.`);
    } catch {
      setError("Failed to run deduplicator.");
    } finally {
      setDeduping(false);
    }
  };

  const otherAgents: {
    key: keyof Pick<
      AgentsConfig,
      | "fbPreviewEnabled"
      | "aiSubmissionVerifierEnabled"
      | "autoTrashPurgerEnabled"
      | "trafficTelemetryEnabled"
    >;
    name: string;
    description: string;
  }[] = [
    {
      key: "fbPreviewEnabled",
      name: "Facebook Event Auto-Fill",
      description: "Auto-fills tournament forms from Facebook Event URLs.",
    },
    {
      key: "aiSubmissionVerifierEnabled",
      name: "AI Submission Verifier",
      description: "Auto-verifies public tournament submissions (OFF = manual queue).",
    },
    {
      key: "autoTrashPurgerEnabled",
      name: "Automatic Trash Purger",
      description: "Purges expired Trash items on schedule.",
    },
    {
      key: "trafficTelemetryEnabled",
      name: "Traffic Telemetry",
      description: "Collects anonymous page views and active sessions.",
    },
  ];

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <h1 className="wp-h1">Agents &amp; AI</h1>
        <button
          type="button"
          className="wp-btn"
          onClick={loadConfig}
          disabled={loading}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} strokeWidth={1.75} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="wp-notice is-error" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{error}</span>
        </div>
      )}

      {/* Facebook External Tournament Scanner */}
      <form onSubmit={handleSaveScanner} className="wp-box">
        <div className="wp-box-head flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span>Facebook External Tournament Scanner</span>
            <span
              className={`wp-status ${
                !config.fbCalendarSyncEnabled
                  ? "is-pending"
                  : ""
              }`}
            >
              {syncStatus?.isRunning
                ? "Scanning…"
                : config.fbCalendarSyncEnabled
                ? "Active"
                : "Paused"}
            </span>
          </div>
          <Toggle
            checked={config.fbCalendarSyncEnabled}
            disabled={saving || loading}
            label="Toggle Facebook External Tournament Scanner"
            onChange={(next) => {
              setConfig((c) => ({ ...c, fbCalendarSyncEnabled: next }));
              patchConfig(
                { fbCalendarSyncEnabled: next },
                `Facebook scanner turned ${next ? "ON" : "OFF"}.`
              );
            }}
          />
        </div>

        <div className="wp-box-body space-y-3">
          <div className="wp-grid">
            <label className="wp-field">
              <span className="wp-label">Facebook Post URL</span>
              <input
                type="url"
                value={config.fbCalendarPostUrl}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, fbCalendarPostUrl: e.target.value }))
                }
                placeholder="https://www.facebook.com/share/p/..."
                disabled={loading}
              />
            </label>

            <label className="wp-field">
              <span className="wp-label">Scan Interval (hours)</span>
              <input
                type="number"
                min={1}
                max={168}
                value={config.fbCalendarSyncIntervalHours}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    fbCalendarSyncIntervalHours: Number(e.target.value) || 48,
                  }))
                }
                disabled={loading}
              />
            </label>
          </div>

          <label className="wp-check">
            <input
              type="checkbox"
              checked={config.fbCalendarDedupOnStartup}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  fbCalendarDedupOnStartup: e.target.checked,
                }))
              }
              disabled={loading}
            />
            <span>Automatically deduplicate external tournaments on backend startup</span>
          </label>

          {syncStatus && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-[#EFEFF3] text-[12px]">
              <div>
                <div className="text-[#6E717A]">Last Run</div>
                <div className="font-medium text-[#15171A] mt-0.5">
                  {formatTime(syncStatus.lastRunAt)}
                </div>
              </div>
              <div>
                <div className="text-[#6E717A]">Links Found</div>
                <div className="font-mono font-semibold text-[#15171A] mt-0.5">
                  {syncStatus.lastFoundLinks}
                </div>
              </div>
              <div>
                <div className="text-[#6E717A]">Imported</div>
                <div className="font-mono font-semibold text-[#15171A] mt-0.5">
                  {syncStatus.lastImportedCount}
                </div>
              </div>
              <div>
                <div className="text-[#6E717A]">Duplicates Skipped</div>
                <div className="font-mono font-semibold text-[#15171A] mt-0.5">
                  {syncStatus.lastSkippedDuplicates}
                </div>
              </div>
              <div>
                <div className="text-[#6E717A]">Lifetime Imported</div>
                <div className="font-mono font-semibold text-[#15171A] mt-0.5">
                  {syncStatus.totalImportedLifetime}
                </div>
              </div>
            </div>
          )}

          {syncStatus?.lastError && (
            <div className="wp-notice is-error">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Last scan error: {syncStatus.lastError}</span>
            </div>
          )}
        </div>

        <div className="wp-box-foot">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="wp-btn"
              onClick={handleScanNow}
              disabled={scanning || loading || !config.fbCalendarPostUrl.trim()}
            >
              <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{scanning ? "Starting…" : "Scan Now"}</span>
            </button>
            <button
              type="button"
              className="wp-btn"
              onClick={handleDeduplicate}
              disabled={deduping || loading}
            >
              <Layers className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{deduping ? "Deduplicating…" : "Run Deduplicator"}</span>
            </button>
          </div>
          <button
            type="submit"
            className="wp-btn wp-btn-primary"
            disabled={saving || loading}
          >
            {saving ? "Saving…" : "Save Settings"}
          </button>
        </div>
      </form>

      {/* Other Backend Agents & Search Engines */}
      <section className="wp-box">
        <h2 className="wp-box-head">Backend Agents &amp; AI Brains</h2>
        <div className="divide-y divide-[#EFEFF3]">
          {otherAgents.map((agent) => {
            const enabled = config[agent.key];
            return (
              <div
                key={agent.key}
                className="flex items-center justify-between gap-4 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-[#15171A]">
                      {agent.name}
                    </span>
                    <span
                      className={`wp-status ${!enabled ? "is-pending" : ""}`}
                    >
                      {enabled ? "ON" : "OFF"}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#6E717A] mt-0.5 m-0">
                    {agent.description}
                  </p>
                </div>
                <Toggle
                  checked={enabled}
                  disabled={saving || loading}
                  label={`Toggle ${agent.name}`}
                  onChange={(next) => {
                    setConfig((c) => ({ ...c, [agent.key]: next }));
                    patchConfig(
                      { [agent.key]: next },
                      `${agent.name} turned ${next ? "ON" : "OFF"}.`
                    );
                  }}
                />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
