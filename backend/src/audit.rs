use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use axum::extract::{ConnectInfo, Query, State};
use axum::http::header::{CACHE_CONTROL, PRAGMA};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::{Deserialize, Serialize};
use tokio::sync::{Mutex, RwLock};

use crate::auth::resolve_session_actor;
use crate::security::extract_verified_client_ip;
use crate::state::{atomic_write_json_synced, now_millis, AppState};

const MAX_AUDIT_ENTRIES: usize = 10_000;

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
}

pub struct AuditState {
    entries: RwLock<Vec<AuditEntry>>,
    file_path: PathBuf,
    write_lock: Mutex<()>,
}

impl AuditState {
    pub fn new(data_dir: &Path) -> Self {
        let file_path = data_dir.join("audit_history.json");
        let loaded = if file_path.exists() {
            std::fs::read_to_string(&file_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<AuditEntry>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };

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
        let mut seen = std::collections::HashSet::new();
        let mut merged = Vec::with_capacity(disk_entries.len() + entries.len());
        for e in disk_entries.into_iter().chain(entries.drain(..)) {
            if seen.insert(e.id.clone()) {
                merged.push(e);
            }
        }
        merged.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));
        if merged.len() > MAX_AUDIT_ENTRIES {
            merged.truncate(MAX_AUDIT_ENTRIES);
        }
        *entries = merged;
    }

    pub async fn append(&self, entry: AuditEntry) {
        let _guard = self.write_lock.lock().await;
        let bytes_opt = {
            let mut entries = self.entries.write().await;
            entries.insert(0, entry);
            if entries.len() > MAX_AUDIT_ENTRIES {
                entries.truncate(MAX_AUDIT_ENTRIES);
            }
            serde_json::to_vec_pretty(&*entries).ok()
        };
        if let Some(bytes) = bytes_opt {
            if let Err(err) = atomic_write_json_synced(&self.file_path, &bytes).await {
                tracing::error!("[Audit] Failed to persist immutable audit history: {err}");
            }
        }
    }

    pub async fn list(&self) -> Vec<AuditEntry> {
        self.entries.read().await.clone()
    }
}

fn normalize_ip(raw: &str) -> String {
    let trimmed = raw.trim().trim_matches('"');
    if let Some(v4) = trimmed.strip_prefix("::ffff:") {
        return v4.to_string();
    }
    if trimmed == "::1" {
        return "127.0.0.1".to_string();
    }
    trimmed.to_string()
}

fn extract_header_ip(headers: &HeaderMap) -> Option<String> {
    for name in [
        "cf-connecting-ip",
        "true-client-ip",
        "x-client-ip",
        "x-real-ip",
    ] {
        if let Some(val) = headers.get(name).and_then(|v| v.to_str().ok()) {
            let ip = normalize_ip(val);
            if !ip.is_empty() && ip.parse::<std::net::IpAddr>().is_ok() {
                return Some(ip);
            }
        }
    }
    if let Some(xff) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
        for part in xff.split(',') {
            let ip = normalize_ip(part);
            if !ip.is_empty() && ip.parse::<std::net::IpAddr>().is_ok() {
                return Some(ip);
            }
        }
    }
    None
}

pub async fn record_admin_action(
    state: &AppState,
    headers: &HeaderMap,
    action: &str,
    module: &str,
    summary: impl Into<String>,
    target_id: Option<String>,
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
    let ip_address = extract_header_ip(headers).unwrap_or_else(|| "127.0.0.1".to_string());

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
    let ip_address = extract_header_ip(headers)
        .unwrap_or_else(|| normalize_ip(&extract_verified_client_ip(addr, headers, state)));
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

    let mut resp = Json(serde_json::json!({
        "success": true,
        "immutable": true,
        "totalEntries": total,
        "entries": filtered,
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
