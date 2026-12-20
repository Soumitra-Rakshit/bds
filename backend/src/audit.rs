use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use axum::extract::{ConnectInfo, Path as AxumPath, Query, State};
use axum::http::header::{CACHE_CONTROL, PRAGMA};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::{Deserialize, Serialize};
use tokio::sync::{Mutex, RwLock};

use crate::auth::resolve_session_actor;
use crate::security::{extract_client_ip_from_headers, extract_verified_client_ip};
use crate::state::{atomic_write_json, atomic_write_json_synced, now_millis, AppState};

const MAX_AUDIT_ENTRIES: usize = 2_000;
const MAX_REVERT_SNAPSHOTS: usize = 5;
const AUDIT_RETENTION_MS: i64 = 30 * 24 * 60 * 60 * 1000;

/// Retain full CMS revert snapshots only on the newest `MAX_REVERT_SNAPSHOTS`
/// entries so `audit_history.json` never balloons into tens of megabytes and
/// triggers Supabase statement timeouts (`57014`) or egress spikes.
fn prune_old_snapshots(entries: &mut [AuditEntry]) {
    let mut kept = 0usize;
    for entry in entries.iter_mut() {
        if entry.revert_snapshot.is_some() {
            if entry.reverted || kept >= MAX_REVERT_SNAPSHOTS {
                entry.revert_snapshot = None;
            } else {
                kept += 1;
            }
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditFieldDiff {
    pub item: String,
    pub field: String,
    pub kind: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub before: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub after: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditEntry {
    pub id: String,
    pub timestamp: i64,
    pub actor_id: String,
    pub actor_name: String,
    pub actor_email: String,
    pub actor_role: String,
    pub action: String,
    pub module: String,
    pub summary: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub target_id: Option<String>,
    pub ip_address: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub changes: Vec<AuditFieldDiff>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub revert_snapshot: Option<serde_json::Value>,
    #[serde(default)]
    pub reverted: bool,
}

pub struct AuditState {
    entries: RwLock<Vec<AuditEntry>>,
    file_path: PathBuf,
    write_lock: Mutex<()>,
}

impl AuditState {
    pub fn new(data_dir: &Path) -> Self {
        let file_path = data_dir.join("audit_history.json");
        let cutoff = now_millis() - AUDIT_RETENTION_MS;
        let mut loaded: Vec<AuditEntry> = if file_path.exists() {
            std::fs::read_to_string(&file_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<AuditEntry>>(&raw).ok())
                .unwrap_or_default()
                .into_iter()
                .filter(|e| e.timestamp >= cutoff)
                .collect()
        } else {
            Vec::new()
        };
        loaded.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));
        if loaded.len() > MAX_AUDIT_ENTRIES {
            loaded.truncate(MAX_AUDIT_ENTRIES);
        }
        prune_old_snapshots(&mut loaded);

        Self {
            entries: RwLock::new(loaded),
            file_path,
            write_lock: Mutex::new(()),
        }
    }

    pub async fn reload_from_disk(&self) {
        let _guard = self.write_lock.lock().await;
        let disk_entries = if self.file_path.exists() {
            std::fs::read_to_string(&self.file_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<AuditEntry>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };
        let mut entries = self.entries.write().await;
        let cutoff = now_millis() - AUDIT_RETENTION_MS;
        let mut seen = std::collections::HashSet::new();
        let mut merged = Vec::with_capacity(disk_entries.len() + entries.len());
        for e in disk_entries.into_iter().chain(entries.drain(..)) {
            if e.timestamp >= cutoff && seen.insert(e.id.clone()) {
                merged.push(e);
            }
        }
        merged.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));
        if merged.len() > MAX_AUDIT_ENTRIES {
            merged.truncate(MAX_AUDIT_ENTRIES);
        }
        prune_old_snapshots(&mut merged);
        *entries = merged;
    }

    pub async fn append(&self, entry: AuditEntry) {
        let _guard = self.write_lock.lock().await;
        let cutoff = now_millis() - AUDIT_RETENTION_MS;
        let bytes_opt = {
            let mut entries = self.entries.write().await;
            entries.insert(0, entry);
            entries.retain(|e| e.timestamp >= cutoff);
            if entries.len() > MAX_AUDIT_ENTRIES {
                entries.truncate(MAX_AUDIT_ENTRIES);
            }
            prune_old_snapshots(&mut entries);
            serde_json::to_vec(&*entries).ok()
        };
        if let Some(bytes) = bytes_opt {
            if let Err(err) = atomic_write_json(&self.file_path, &bytes) {
                tracing::error!("[Audit] Failed to persist immutable audit history: {err}");
            }
        }
    }

    pub async fn list(&self) -> Vec<AuditEntry> {
        let cutoff = now_millis() - AUDIT_RETENTION_MS;
        self.entries
            .read()
            .await
            .iter()
            .filter(|e| e.timestamp >= cutoff)
            .cloned()
            .collect()
    }

    pub async fn take_revert_snapshot(&self, id: &str) -> Option<(AuditEntry, serde_json::Value)> {
        let _guard = self.write_lock.lock().await;
        let mut entries = self.entries.write().await;
        let pos = entries.iter().position(|e| e.id == id)?;
        if entries[pos].reverted {
            return None;
        }
        let snap = entries[pos].revert_snapshot.clone()?;
        entries[pos].reverted = true;
        entries[pos].revert_snapshot = None;
        let entry_clone = entries[pos].clone();
        prune_old_snapshots(&mut entries);
        if let Ok(bytes) = serde_json::to_vec(&*entries) {
            let _ = atomic_write_json_synced(&self.file_path, &bytes).await;
        }
        Some((entry_clone, snap))
    }
}

pub async fn record_admin_action(
    state: &AppState,
    headers: &HeaderMap,
    action: &str,
    module: &str,
    summary: impl Into<String>,
    target_id: Option<String>,
) {
    record_admin_action_with_snapshot(state, headers, action, module, summary, target_id, None, Vec::new()).await;
}

pub async fn record_admin_action_with_snapshot(
    state: &AppState,
    headers: &HeaderMap,
    action: &str,
    module: &str,
    summary: impl Into<String>,
    target_id: Option<String>,
    revert_snapshot: Option<serde_json::Value>,
    changes: Vec<AuditFieldDiff>,
) {
    let actor = resolve_session_actor(headers, state)
        .await
        .unwrap_or_else(|| {
            (
                "system".to_string(),
                "Executive Desk".to_string(),
                "admin@bds.org.bd".to_string(),
                "Admin".to_string(),
            )
        });
    let ip_address = extract_client_ip_from_headers(headers).unwrap_or_else(|| "127.0.0.1".to_string());

    let now = now_millis();
    let entry = AuditEntry {
        id: format!("aud-{now}-{:04x}", rand::random::<u16>()),
        timestamp: now,
        actor_id: actor.0,
        actor_name: actor.1,
        actor_email: actor.2,
        actor_role: actor.3,
        action: action.to_string(),
        module: module.to_string(),
        summary: summary.into(),
        target_id,
        ip_address,
        changes,
        revert_snapshot,
        reverted: false,
    };

    state.audit_state.append(entry).await;
}

pub async fn record_system_action(
    state: &AppState,
    addr: Option<SocketAddr>,
    headers: &HeaderMap,
    actor: (&str, &str, &str, &str),
    action: &str,
    module: &str,
    summary: impl Into<String>,
    target_id: Option<String>,
) {
    let ip_address = extract_client_ip_from_headers(headers)
        .unwrap_or_else(|| extract_verified_client_ip(addr, headers, state));
    let now = now_millis();
    let entry = AuditEntry {
        id: format!("aud-{now}-{:04x}", rand::random::<u16>()),
        timestamp: now,
        actor_id: actor.0.to_string(),
        actor_name: actor.1.to_string(),
        actor_email: actor.2.to_string(),
        actor_role: actor.3.to_string(),
        action: action.to_string(),
        module: module.to_string(),
        summary: summary.into(),
        target_id,
        ip_address,
        changes: Vec::new(),
        revert_snapshot: None,
        reverted: false,
    };

    state.audit_state.append(entry).await;
}

#[derive(Deserialize)]
pub struct AuditQuery {
    pub actor: Option<String>,
    pub module: Option<String>,
    pub q: Option<String>,
    pub limit: Option<usize>,
}

/// Strictly Super Admin read-only access to the immutable change history ledger.
/// Notice there are intentionally NO DELETE, PUT, or TRUNCATE handlers for audit logs.
pub async fn get_audit_history(
    State(state): State<Arc<AppState>>,
    ConnectInfo(_addr): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    Query(query): Query<AuditQuery>,
) -> Response {
    let Some((_, _, _, role)) = resolve_session_actor(&headers, &state).await else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    };

    if role != "Super Admin" {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({
                "success": false,
                "error": "Access denied: Only Super Administrators can inspect change history."
            })),
        )
            .into_response();
    }

    let actor_filter = query.actor.unwrap_or_default().trim().to_lowercase();
    let module_filter = query.module.unwrap_or_default().trim().to_lowercase();
    let search_q = query.q.unwrap_or_default().trim().to_lowercase();
    let limit = query.limit.unwrap_or(500).clamp(1, 2000);

    let all = state.audit_state.list().await;
    let total = all.len();
    let filtered: Vec<AuditEntry> = all
        .into_iter()
        .filter(|e| {
            if !actor_filter.is_empty()
                && actor_filter != "all"
                && !e.actor_email.to_lowercase().contains(&actor_filter)
                && !e.actor_name.to_lowercase().contains(&actor_filter)
            {
                return false;
            }
            if !module_filter.is_empty()
                && module_filter != "all"
                && e.module.to_lowercase() != module_filter
            {
                return false;
            }
            if !search_q.is_empty() {
                let hay = format!(
                    "{} {} {} {} {} {}",
                    e.actor_name,
                    e.actor_email,
                    e.action,
                    e.module,
                    e.summary,
                    e.target_id.as_deref().unwrap_or("")
                )
                .to_lowercase();
                if !hay.contains(&search_q) {
                    return false;
                }
            }
            true
        })
        .take(limit)
        .collect();

    let entries_json: Vec<serde_json::Value> = filtered
        .into_iter()
        .map(|e| {
            let can_revert = e.revert_snapshot.is_some() && !e.reverted;
            serde_json::json!({
                "id": e.id,
                "timestamp": e.timestamp,
                "actorId": e.actor_id,
                "actorName": e.actor_name,
                "actorEmail": e.actor_email,
                "actorRole": e.actor_role,
                "action": e.action,
                "module": e.module,
                "summary": e.summary,
                "targetId": e.target_id,
                "ipAddress": e.ip_address,
                "changes": e.changes,
                "canRevert": can_revert,
                "reverted": e.reverted,
            })
        })
        .collect();

    let mut resp = Json(serde_json::json!({
        "success": true,
        "immutable": true,
        "retentionDays": 30,
        "totalEntries": total,
        "entries": entries_json,
    }))
    .into_response();
    resp.headers_mut().insert(
        CACHE_CONTROL,
        HeaderValue::from_static("no-store, no-cache, must-revalidate, max-age=0"),
    );
    resp.headers_mut().insert(
        PRAGMA,
        HeaderValue::from_static("no-cache"),
    );
    resp
}

pub async fn revert_audit_entry(
    State(state): State<Arc<AppState>>,
    ConnectInfo(_addr): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    AxumPath(id): AxumPath<String>,
) -> Response {
    let Some((_, _, _, role)) = resolve_session_actor(&headers, &state).await else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    };

    if role != "Super Admin" {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({
                "success": false,
                "error": "Access denied: Only Super Administrators can revert changes."
            })),
        )
            .into_response();
    }
    if !crate::security::verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({
                "success": false,
                "error": "Invalid security token."
            })),
        )
            .into_response();
    }

    let Some((reverted_entry, snapshot_val)) = state.audit_state.take_revert_snapshot(&id).await else {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "This change cannot be reverted (already reverted or no snapshot available)."
            })),
        )
            .into_response();
    };

    let mut store = state.cms_state.read_store().await;
    store.version += 1;
    store.data = snapshot_val.as_object().cloned();

    let Ok(cms_bytes) = serde_json::to_vec_pretty(&store) else {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "success": false, "error": "Failed to serialize reverted state." })),
        )
            .into_response();
    };

    if let Err(err) = state.cms_state.write_store(store.clone()).await {
        tracing::error!("Failed to write reverted CMS store: {err}");
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "success": false, "error": "Failed to persist reverted state." })),
        )
            .into_response();
    }

    if let Err(err) = crate::supabase_sync::sync_key_now("cms-content.json", &cms_bytes).await {
        tracing::error!("Failed to sync reverted CMS store to Supabase: {err}");
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({ "success": false, "error": "Cloud database sync failed during revert." })),
        )
            .into_response();
    }

    if let Some(forms) = store
        .data
        .as_ref()
        .and_then(|d| d.get("tournamentForms"))
        .and_then(|v| v.as_array())
        .cloned()
    {
        let _ = state
            .cms_state
            .write_forms_synced(crate::cms::TournamentFormsSnapshot {
                version: store.version,
                forms,
            })
            .await;
    }

    record_admin_action(
        &state,
        &headers,
        "REVERT",
        &reverted_entry.module,
        format!("Reverted: {}", reverted_entry.summary),
        Some(reverted_entry.id),
    )
    .await;

    Json(serde_json::json!({
        "success": true,
        "version": store.version,
        "message": "Change reverted and synced to cloud."
    }))
    .into_response()
}
