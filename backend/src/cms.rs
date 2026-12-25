use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use std::net::SocketAddr;
use axum::body::Bytes;
use axum::extract::{ConnectInfo, State};
use axum::http::header::{CACHE_CONTROL, CONTENT_TYPE, ETAG, IF_NONE_MATCH, PRAGMA, VARY};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use moka::future::Cache;
use rand::Rng;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use tokio::sync::{Mutex, RwLock};

use crate::security::{extract_verified_client_ip, is_dev_localhost_exempt, verify_csrf_request};
use crate::state::{atomic_write_json, atomic_write_json_local, now_millis, AppState};

pub const PUBLIC_KEYS: &[&str] = &[
    "brand",
    "contact",
    "socials",
    "tournaments",
    "circuitTournaments",
    "notices",
    "leadership",
    "leadershipTenures",
    "leadershipTenurePanels",
    "resources",
    "heroMemories",
    "formFields",
    "tournamentForms",
];

const MAX_CMS_BODY_BYTES: usize = 6 * 1024 * 1024;
const SUBMIT_WINDOW_MS: i64 = 60 * 60 * 1000;
const SUBMIT_MAX_PER_WINDOW: usize = 5;
const MAX_SUBMIT_QUEUE: usize = 200;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrashEntry {
    pub id: String,
    pub entity_type: String,
    pub item: Value,
    pub deleted_at: i64,
    #[serde(default)]
    pub deleted_by: String,
}

fn default_trash_retention_days() -> u32 {
    30
}

pub fn clamp_retention_days(days: u32) -> u32 {
    days.clamp(1, 365)
}

pub fn purge_expired_trash(trash: &mut Vec<TrashEntry>, retention_days: u32, now_ms: i64) -> usize {
    let days = clamp_retention_days(retention_days) as i64;
    let cutoff = now_ms.saturating_sub(days * 86_400_000);
    let before = trash.len();
    trash.retain(|entry| entry.deleted_at > cutoff);
    before.saturating_sub(trash.len())
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct CmsSnapshot {
    #[serde(default)]
    pub version: i64,
    #[serde(default)]
    pub data: Option<Map<String, Value>>,
    #[serde(default)]
    pub submissions: Vec<Value>,
    #[serde(default)]
    pub trash: Vec<TrashEntry>,
    #[serde(default = "default_trash_retention_days")]
    #[serde(rename = "trashRetentionDays")]
    pub trash_retention_days: u32,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct TournamentFormsSnapshot {
    #[serde(default)]
    pub version: i64,
    #[serde(default)]
    pub forms: Vec<Value>,
}

#[derive(Clone, Debug)]
pub struct CachedPublicCmsPayload {
    pub version: i64,
    pub etag: String,
    pub body: Bytes,
}

fn normalize_etag_token(raw: &str) -> &str {
    let trimmed = raw.trim();
    trimmed
        .strip_prefix("W/")
        .or_else(|| trimmed.strip_prefix("w/"))
        .unwrap_or(trimmed)
        .trim()
}

pub fn etag_matches(headers: &HeaderMap, current_etag: &str) -> bool {
    let Some(if_none_match) = headers.get(IF_NONE_MATCH).and_then(|v| v.to_str().ok()) else {
        return false;
    };
    let expected = normalize_etag_token(current_etag);
    if expected.is_empty() {
        return false;
    }
    if_none_match
        .split(',')
        .map(str::trim)
        .any(|candidate| candidate == "*" || normalize_etag_token(candidate) == expected)
}

pub struct CmsState {
    file_path: PathBuf,
    forms_file_path: PathBuf,
    pub write_lock: Mutex<()>,
    submit_hits: RwLock<HashMap<String, Vec<i64>>>,
    snapshot_cache: Cache<&'static str, CmsSnapshot>,
    public_response_cache: Cache<&'static str, CachedPublicCmsPayload>,
}

impl CmsState {
    pub fn new(data_dir: &Path) -> Self {
        Self {
            file_path: data_dir.join("cms-content.json"),
            forms_file_path: data_dir.join("tournament-forms.json"),
            write_lock: Mutex::new(()),
            submit_hits: RwLock::new(HashMap::new()),
            snapshot_cache: Cache::builder()
                .max_capacity(1)
                .time_to_live(Duration::from_secs(60))
                .build(),
            public_response_cache: Cache::builder()
                .max_capacity(1)
                .time_to_live(Duration::from_secs(60))
                .build(),
        }
    }

    pub async fn invalidate_cache(&self) {
        self.snapshot_cache.invalidate_all();
        self.public_response_cache.invalidate_all();
        self.snapshot_cache.run_pending_tasks().await;
        self.public_response_cache.run_pending_tasks().await;
    }

    pub fn read_forms(&self) -> Option<TournamentFormsSnapshot> {
        let raw = std::fs::read_to_string(&self.forms_file_path).ok()?;
        serde_json::from_str::<TournamentFormsSnapshot>(&raw).ok()
    }

    pub async fn write_forms_synced(&self, snap: TournamentFormsSnapshot) -> Result<(), String> {
        let bytes = serde_json::to_vec(&snap)
            .map_err(|e| format!("Failed to serialize tournament forms: {e}"))?;
        atomic_write_json_local(&self.forms_file_path, &bytes)
            .map_err(|e| format!("Failed to write tournament forms locally: {e}"))?;
        crate::supabase_sync::sync_key_now("tournament-forms.json", &bytes).await?;
        self.invalidate_cache().await;
        Ok(())
    }

    pub async fn migrate_forms_if_needed(&self) {
        if self.forms_file_path.exists() {
            return;
        }
        let Ok(raw) = std::fs::read_to_string(&self.file_path) else {
            return;
        };
        let Ok(parsed) = serde_json::from_str::<Value>(&raw) else {
            return;
        };
        let version = parsed
            .get("version")
            .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|f| f as i64)))
            .unwrap_or(0);
        let Some(forms) = parsed
            .get("data")
            .and_then(|d| d.get("tournamentForms"))
            .and_then(|f| f.as_array())
            .cloned()
        else {
            return;
        };
        if forms.is_empty() {
            return;
        }
        let snap = TournamentFormsSnapshot { version, forms };
        if let Ok(bytes) = serde_json::to_vec_pretty(&snap) {
            if atomic_write_json_local(&self.forms_file_path, &bytes).is_ok() {
                if crate::supabase_sync::is_hydrated() {
                    let _ = crate::supabase_sync::sync_key_now("tournament-forms.json", &bytes).await;
                }
                self.invalidate_cache().await;
            }
        }
    }

    fn read_store_from_disk(&self) -> CmsSnapshot {
        let Ok(raw) = std::fs::read_to_string(&self.file_path) else {
            return CmsSnapshot::default();
        };

        let Ok(parsed) = serde_json::from_str::<Value>(&raw) else {
            return CmsSnapshot::default();
        };

        let mut version = parsed
            .get("version")
            .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|f| f as i64)))
            .unwrap_or(0);

        let mut data = parsed
            .get("data")
            .and_then(|v| v.as_object())
            .cloned();

        if let Some(forms_snap) = self.read_forms() {
            let map = data.get_or_insert_with(Map::new);
            map.insert("tournamentForms".to_string(), Value::Array(forms_snap.forms));
            version = version.max(forms_snap.version);
        }

        let submissions = parsed
            .get("submissions")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();

        let trash: Vec<TrashEntry> = parsed
            .get("trash")
            .and_then(|v| serde_json::from_value(v.clone()).ok())
            .unwrap_or_default();

        let trash_retention_days = parsed
            .get("trashRetentionDays")
            .and_then(|v| v.as_u64())
            .map(|d| clamp_retention_days(d as u32))
            .unwrap_or_else(default_trash_retention_days);

        CmsSnapshot {
            version,
            data,
            submissions,
            trash,
            trash_retention_days,
        }
    }

    pub async fn read_store(&self) -> CmsSnapshot {
        if let Some(snap) = self.snapshot_cache.get(&"cms").await {
            return snap;
        }
        let snap = self.read_store_from_disk();
        self.snapshot_cache.insert("cms", snap.clone()).await;
        snap
    }

    pub async fn get_public_payload(&self) -> (CachedPublicCmsPayload, bool) {
        if let Some(cached) = self.public_response_cache.get(&"public").await {
            return (cached, true);
        }
        let snap = self.read_store().await;
        let json_val = serde_json::json!({
            "version": snap.version,
            "data": snap.data,
            "canEdit": false,
            "submissions": serde_json::Value::Array(Vec::new()),
            "trash": serde_json::Value::Array(Vec::new()),
            "trashRetentionDays": 30,
        });
        let raw_json = serde_json::to_string(&json_val).unwrap_or_else(|_| "{}".to_string());
        static SUPABASE_MEDIA_RE: std::sync::OnceLock<regex::Regex> = std::sync::OnceLock::new();
        let re = SUPABASE_MEDIA_RE.get_or_init(|| {
            regex::Regex::new(
                r"(?i)https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/bds-uploads/",
            )
            .expect("valid supabase media regex")
        });
        let rewritten = re.replace_all(&raw_json, "/media/").into_owned();
        let body = Bytes::from(rewritten.into_bytes());
        let payload = CachedPublicCmsPayload {
            version: snap.version,
            etag: format!("W/\"cms-v{}\"", snap.version),
            body,
        };
        self.public_response_cache
            .insert("public", payload.clone())
            .await;
        (payload, false)
    }

    pub async fn write_store(&self, snap: CmsSnapshot) -> std::io::Result<()> {
        let bytes = serde_json::to_vec(&snap).map_err(std::io::Error::other)?;
        atomic_write_json(&self.file_path, &bytes)?;
        self.invalidate_cache().await;
        Ok(())
    }

    pub fn start_trash_purger(state: Arc<AppState>) {
        tokio::spawn(async move {
            loop {
                if state.agents_state.get().await.auto_trash_purger_enabled {
                    let _guard = state.cms_state.write_lock.lock().await;
                    let mut snap = state.cms_state.read_store().await;
                    let removed = purge_expired_trash(
                        &mut snap.trash,
                        snap.trash_retention_days,
                        now_millis(),
                    );
                    if removed > 0 {
                        snap.version = now_millis().max(snap.version + 1);
                        if let Err(err) = state.cms_state.write_store(snap).await {
                            tracing::warn!("Failed to persist purged trash: {err}");
                        } else {
                            tracing::info!("Auto-purged {removed} expired trash item(s).");
                        }
                    }
                }
                tokio::time::sleep(std::time::Duration::from_secs(6 * 3600)).await;
            }
        });
    }
}

fn with_no_store(mut resp: Response) -> Response {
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

pub async fn get_cms(State(state): State<Arc<AppState>>, headers: HeaderMap) -> Response {
    let can_edit = crate::auth::is_admin_request_async(&headers, &state).await;
    if !can_edit {
        let (payload, hit) = state.cms_state.get_public_payload().await;
        let cache_status = if hit { "HIT" } else { "MISS" };
        if etag_matches(&headers, &payload.etag) {
            let mut resp = StatusCode::NOT_MODIFIED.into_response();
            let h = resp.headers_mut();
            if let Ok(hv) = HeaderValue::from_str(&payload.etag) {
                h.insert(ETAG, hv);
            }
            h.insert(
                CACHE_CONTROL,
                HeaderValue::from_static("public, max-age=60, s-maxage=300, stale-while-revalidate=600"),
            );
            h.insert(VARY, HeaderValue::from_static("Accept-Encoding"));
            h.insert("x-bds-cache", HeaderValue::from_static(cache_status));
            return resp;
        }
        let mut resp = (StatusCode::OK, payload.body).into_response();
        let h = resp.headers_mut();
        h.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
        if let Ok(hv) = HeaderValue::from_str(&payload.etag) {
            h.insert(ETAG, hv);
        }
        h.insert(
            CACHE_CONTROL,
            HeaderValue::from_static("public, max-age=60, s-maxage=300, stale-while-revalidate=600"),
        );
        h.insert(VARY, HeaderValue::from_static("Accept-Encoding"));
        h.insert("x-bds-cache", HeaderValue::from_static(cache_status));
        return resp;
    }

    let mut snap = state.cms_state.read_store().await;
    if !snap.trash.is_empty() {
        let now = now_millis();
        let mut probe = snap.trash.clone();
        if purge_expired_trash(&mut probe, snap.trash_retention_days, now) > 0 {
            let _guard = state.cms_state.write_lock.lock().await;
            let mut latest = state.cms_state.read_store().await;
            if purge_expired_trash(&mut latest.trash, latest.trash_retention_days, now) > 0 {
                latest.version = now.max(latest.version + 1);
                if state.cms_state.write_store(latest.clone()).await.is_ok() {
                    snap = latest;
                }
            }
        }
    }

    let mut resp = Json(serde_json::json!({
        "version": snap.version,
        "data": snap.data,
        "canEdit": true,
        "submissions": snap.submissions,
        "trash": snap.trash,
        "trashRetentionDays": snap.trash_retention_days,
    }))
    .into_response();

    resp.headers_mut().insert(
        CACHE_CONTROL,
        HeaderValue::from_static("private, no-store, no-cache, must-revalidate, max-age=0"),
    );
    resp.headers_mut().insert(PRAGMA, HeaderValue::from_static("no-cache"));
    resp.headers_mut().insert(VARY, HeaderValue::from_static("Cookie, Accept-Encoding"));
    resp
}

pub async fn put_cms(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let actor = match crate::auth::require_authenticated_user(&headers, &state).await {
        Ok(u) => u,
        Err(resp) => return resp,
    };

    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({
                "success": false,
                "error": "Invalid security token."
            })),
        )
            .into_response();
    }

    if body.len() > MAX_CMS_BODY_BYTES {
        return (
            StatusCode::PAYLOAD_TOO_LARGE,
            Json(serde_json::json!({
                "success": false,
                "error": "Content is too large."
            })),
        )
            .into_response();
    }

    let parsed: Value = match serde_json::from_slice(&body) {
        Ok(v) => v,
        Err(_) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Could not save content."
                })),
            )
                .into_response();
        }
    };

    let Some(incoming) = parsed.get("data").and_then(|v| v.as_object()) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Invalid payload."
            })),
        )
            .into_response();
    };

    let _guard = state.cms_state.write_lock.lock().await;
    let prev = state.cms_state.read_store().await;
    let prev_data_snapshot = prev.data.clone().unwrap_or_default();
    let prev_trash_snapshot = prev.trash.clone();
    let mut data = prev.data.unwrap_or_default();

    for &key in PUBLIC_KEYS {
        if let Some(val) = incoming.get(key) {
            if !val.is_null() {
                let prev_val = prev_data_snapshot.get(key);
                let is_changed = match prev_val {
                    Some(pv) => pv != val,
                    None => true,
                };
                if is_changed {
                    let allowed_perms: &[&str] = match key {
                        "brand" => &["brand"],
                        "contact" | "socials" => &["settings"],
                        "tournaments" => &["tournaments"],
                        "circuitTournaments" => &["circuit"],
                        "notices" => &["notices"],
                        "leadership" | "leadershipTenures" | "leadershipTenurePanels" => {
                            &["leadership"]
                        }
                        "resources" => &["resources"],
                        "heroMemories" => &["brand", "settings", "dashboard"],
                        "formFields" | "tournamentForms" => &["forms", "tournaments"],
                        _ => &[],
                    };
                    if !allowed_perms.is_empty()
                        && !crate::auth::user_has_any_permission(&actor, allowed_perms)
                    {
                        return (
                            StatusCode::FORBIDDEN,
                            Json(serde_json::json!({
                                "success": false,
                                "error": format!("Access denied: missing permission to modify '{key}'.")
                            })),
                        )
                            .into_response();
                    }
                }
                if key == "circuitTournaments" {
                    if let Some(arr) = val.as_array() {
                        let (deduped, _) =
                            crate::fb_calendar_sync::deduplicate_tournaments(arr.clone());
                        data.insert(key.to_string(), Value::Array(deduped));
                        continue;
                    }
                }
                data.insert(key.to_string(), val.clone());
            }
        }
    }

    let circuit_ids: HashSet<String> = data
        .get("circuitTournaments")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| item.get("id").and_then(|id| id.as_str()).map(String::from))
                .collect()
        })
        .unwrap_or_default();

    let submissions: Vec<Value> = prev
        .submissions
        .into_iter()
        .filter(|s| {
            s.get("id")
                .and_then(|id| id.as_str())
                .map(|id| !circuit_ids.contains(id))
                .unwrap_or(true)
        })
        .collect();

    let mut trash = parsed
        .get("trash")
        .and_then(|v| serde_json::from_value::<Vec<TrashEntry>>(v.clone()).ok())
        .unwrap_or(prev.trash);
    let trash_retention_days = parsed
        .get("trashRetentionDays")
        .and_then(|v| v.as_u64())
        .map(|d| clamp_retention_days(d as u32))
        .unwrap_or(prev.trash_retention_days);
    purge_expired_trash(&mut trash, trash_retention_days, now_millis());

    let incoming_forms: Option<Vec<Value>> = incoming
        .get("tournamentForms")
        .and_then(|v| v.as_array())
        .cloned();

    let version = now_millis().max(prev.version + 1);
    let diff_summary = summarize_cms_changes(&prev_data_snapshot, &data, &prev_trash_snapshot, &trash);
    let field_diffs = if diff_summary.is_some() {
        compute_cms_field_diffs(&prev_data_snapshot, &data)
    } else {
        Vec::new()
    };

    if diff_summary.is_none() && prev.version > 0 {
        let resp = Json(serde_json::json!({
            "success": true,
            "version": prev.version,
            "cloudSynced": true,
        }))
        .into_response();
        return with_no_store(resp);
    }

    let snap = CmsSnapshot {
        version,
        data: Some(data),
        submissions,
        trash,
        trash_retention_days,
    };

    let cms_bytes = match serde_json::to_vec(&snap) {
        Ok(b) => b,
        Err(err) => {
            tracing::error!("Failed to serialize CMS store: {err}");
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Could not save content."
                })),
            )
                .into_response();
        }
    };

    if let Err(err) = atomic_write_json_local(&state.cms_state.file_path, &cms_bytes) {
        tracing::error!("Failed to persist local CMS store: {err}");
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({
                "success": false,
                "error": "Could not save content."
            })),
        )
            .into_response();
    }

    // Queue cloud sync asynchronously so admin saves/deletes return immediately after atomic local write
    crate::supabase_sync::enqueue_sync(&state.cms_state.file_path, &cms_bytes);

    state.cms_state.invalidate_cache().await;
    state.resources_cache.invalidate_all();

    if let Some(forms_arr) = incoming_forms {
        let forms_snap = TournamentFormsSnapshot {
            version,
            forms: forms_arr,
        };
        if let Ok(forms_bytes) = serde_json::to_vec(&forms_snap) {
            if let Err(err) = atomic_write_json_local(&state.cms_state.forms_file_path, &forms_bytes) {
                tracing::error!("Failed to persist tournament forms locally: {err}");
            } else {
                crate::supabase_sync::enqueue_sync(&state.cms_state.forms_file_path, &forms_bytes);
                state.cms_state.invalidate_cache().await;
            }
        }
    }

    if let Some((module, summary)) = diff_summary {
        let audit_state = Arc::clone(&state);
        let audit_headers = headers.clone();
        tokio::spawn(async move {
            crate::audit::record_admin_action_with_snapshot(
                &audit_state,
                &audit_headers,
                "UPDATE",
                &module,
                summary,
                None,
                Some(serde_json::Value::Object(prev_data_snapshot)),
                field_diffs,
            )
            .await;
        });
    }

    let resp = Json(serde_json::json!({
        "success": true,
        "version": version,
        "cloudSynced": true,
    }))
    .into_response();

    with_no_store(resp)
}

pub async fn get_cms_sync_status(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    let Some((_, _, _, role)) = crate::auth::resolve_session_actor(&headers, &state).await else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    };
    if role != "Super Admin" {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Forbidden." })),
        )
            .into_response();
    }

    let snap = state.cms_state.read_store().await;
    let forms_count = snap
        .data
        .as_ref()
        .and_then(|d| d.get("tournamentForms"))
        .and_then(|v| v.as_array())
        .map(|a| a.len())
        .unwrap_or(0);
    let leadership_count = snap
        .data
        .as_ref()
        .and_then(|d| d.get("leadership"))
        .and_then(|v| v.as_array())
        .map(|a| a.len())
        .unwrap_or(0);
    let audit_count = state.audit_state.list().await.len();
    let sync = crate::supabase_sync::get_sync_diagnostics().await;

    let resp = Json(serde_json::json!({
        "success": true,
        "sync": sync,
        "cmsVersion": snap.version,
        "formsCount": forms_count,
        "leadershipCount": leadership_count,
        "auditEntriesCount": audit_count,
    }))
    .into_response();
    with_no_store(resp)
}

fn summarize_cms_changes(
    prev_data: &Map<String, Value>,
    next_data: &Map<String, Value>,
    prev_trash: &[TrashEntry],
    next_trash: &[TrashEntry],
) -> Option<(String, String)> {
    let key_labels = [
        ("tournaments", "BDS Tournaments"),
        ("circuitTournaments", "External Tournaments"),
        ("notices", "Notices"),
        ("leadership", "Leadership"),
        ("leadershipTenures", "Leadership"),
        ("leadershipTenurePanels", "Leadership"),
        ("resources", "Resources"),
        ("heroMemories", "Hero Photos"),
        ("users", "Users"),
        ("formFields", "Form Builder"),
        ("tournamentForms", "Form Builder"),
        ("brand", "Brand Identity"),
        ("contact", "Settings"),
        ("socials", "Settings"),
        ("integrations", "Settings"),
    ];
    let mut changed_modules: Vec<&str> = Vec::new();
    let mut details: Vec<String> = Vec::new();

    for (key, label) in key_labels {
        let p = prev_data.get(key);
        let n = next_data.get(key);
        if p != n {
            if !changed_modules.contains(&label) {
                changed_modules.push(label);
            }
            if let (Some(Value::Array(pa)), Some(Value::Array(na))) = (p, n) {
                if na.len() > pa.len() {
                    details.push(format!("{label}: +{} added ({} total)", na.len() - pa.len(), na.len()));
                } else if na.len() < pa.len() {
                    details.push(format!("{label}: -{} removed ({} remaining)", pa.len() - na.len(), na.len()));
                } else {
                    details.push(format!("{label}: updated ({} items)", na.len()));
                }
            } else {
                details.push(format!("{label}: updated configuration"));
            }
        }
    }

    if next_trash.len() != prev_trash.len() {
        if next_trash.len() > prev_trash.len() {
            details.push(format!("Trash: +{} item(s) moved to trash", next_trash.len() - prev_trash.len()));
        } else {
            details.push(format!("Trash: {} item(s) restored or purged", prev_trash.len() - next_trash.len()));
        }
        if changed_modules.is_empty() {
            changed_modules.push("Trash");
        }
    }

    if details.is_empty() {
        return None;
    }
    let primary = changed_modules.first().copied().unwrap_or("CMS").to_string();
    Some((primary, details.join(" · ")))
}

fn compact_val(v: &Value) -> String {
    match v {
        Value::Null => "empty".to_string(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => n.to_string(),
        Value::String(s) => {
            let t = s.trim();
            if t.is_empty() {
                "empty".to_string()
            } else if t.starts_with("data:image/") {
                "[Image]".to_string()
            } else if t.chars().count() > 90 {
                let truncated: String = t.chars().take(87).collect();
                format!("{truncated}...")
            } else {
                t.to_string()
            }
        }
        Value::Array(arr) => format!("[{} items]", arr.len()),
        Value::Object(obj) => format!("{{{} fields}}", obj.len()),
    }
}

fn item_display_name(obj: &Map<String, Value>, fallback: &str) -> String {
    for k in ["title", "name", "label", "id"] {
        if let Some(s) = obj.get(k).and_then(|v| v.as_str()).map(str::trim) {
            if !s.is_empty() {
                return if s.chars().count() > 48 {
                    let t: String = s.chars().take(45).collect();
                    format!("{t}...")
                } else {
                    s.to_string()
                };
            }
        }
    }
    fallback.to_string()
}

fn compute_cms_field_diffs(
    prev_data: &Map<String, Value>,
    next_data: &Map<String, Value>,
) -> Vec<crate::audit::AuditFieldDiff> {
    let mut diffs = Vec::new();
    let collections = [
        ("tournaments", "BDS Tournaments"),
        ("circuitTournaments", "External Tournaments"),
        ("notices", "Notices"),
        ("leadership", "Leadership"),
        ("leadershipTenures", "Leadership Tenure"),
        ("leadershipTenurePanels", "Leadership Panel"),
        ("resources", "Resources"),
        ("heroMemories", "Hero Photos"),
        ("users", "Users"),
        ("formFields", "Form Fields"),
        ("tournamentForms", "Form Builder"),
    ];

    for (key, label) in collections {
        let Some(Value::Array(pa)) = prev_data.get(key) else { continue };
        let Some(Value::Array(na)) = next_data.get(key) else { continue };
        if pa == na {
            continue;
        }
        for (idx, n_item) in na.iter().enumerate() {
            if diffs.len() >= 25 {
                return diffs;
            }
            let Some(n_obj) = n_item.as_object() else { continue };
            let n_id = n_obj.get("id").and_then(|v| v.as_str());
            let p_match = n_id
                .and_then(|id| pa.iter().find(|p| p.get("id").and_then(|v| v.as_str()) == Some(id)))
                .or_else(|| pa.get(idx));
            let name = item_display_name(n_obj, label);

            match p_match.and_then(|v| v.as_object()) {
                None => {
                    diffs.push(crate::audit::AuditFieldDiff {
                        item: name,
                        field: label.to_string(),
                        kind: "added".to_string(),
                        before: None,
                        after: Some("Created".to_string()),
                    });
                }
                Some(p_obj) if p_obj != n_obj => {
                    for (fk, nv) in n_obj {
                        if diffs.len() >= 25 {
                            return diffs;
                        }
                        if fk == "updatedAt" {
                            continue;
                        }
                        let pv = p_obj.get(fk).unwrap_or(&Value::Null);
                        if pv != nv {
                            diffs.push(crate::audit::AuditFieldDiff {
                                item: name.clone(),
                                field: fk.clone(),
                                kind: "updated".to_string(),
                                before: Some(compact_val(pv)),
                                after: Some(compact_val(nv)),
                            });
                        }
                    }
                }
                _ => {}
            }
        }
        for p_item in pa {
            if diffs.len() >= 25 {
                return diffs;
            }
            let Some(p_obj) = p_item.as_object() else { continue };
            let Some(p_id) = p_obj.get("id").and_then(|v| v.as_str()) else { continue };
            if !na.iter().any(|n| n.get("id").and_then(|v| v.as_str()) == Some(p_id)) {
                diffs.push(crate::audit::AuditFieldDiff {
                    item: item_display_name(p_obj, label),
                    field: label.to_string(),
                    kind: "removed".to_string(),
                    before: Some("Present".to_string()),
                    after: None,
                });
            }
        }
    }

    for (key, label) in [
        ("brand", "Brand Identity"),
        ("contact", "Contact"),
        ("socials", "Socials"),
        ("integrations", "Integrations"),
    ] {
        if let (Some(Value::Object(po)), Some(Value::Object(no))) = (prev_data.get(key), next_data.get(key)) {
            if po != no {
                for (fk, nv) in no {
                    if diffs.len() >= 25 {
                        return diffs;
                    }
                    let pv = po.get(fk).unwrap_or(&Value::Null);
                    if pv != nv {
                        diffs.push(crate::audit::AuditFieldDiff {
                            item: label.to_string(),
                            field: fk.clone(),
                            kind: "updated".to_string(),
                            before: Some(compact_val(pv)),
                            after: Some(compact_val(nv)),
                        });
                    }
                }
            }
        }
    }

    diffs
}

fn clean_str(val: Option<&Value>, max_chars: usize) -> String {
    let Some(s) = val.and_then(|v| v.as_str()) else {
        return String::new();
    };
    let replaced: String = s
        .chars()
        .map(|c| if (c as u32) <= 0x1f { ' ' } else { c })
        .collect();
    replaced.trim().chars().take(max_chars).collect()
}

fn clean_url(val: Option<&Value>) -> String {
    let s = clean_str(val, 500);
    if s.is_empty() || s.to_uppercase() == "TBA" {
        return s;
    }
    let lower = s.to_lowercase();
    if lower.starts_with("http://") || lower.starts_with("https://") || s.starts_with("/uploads/") {
        s
    } else {
        String::new()
    }
}

fn parse_total_slots(val: Option<&Value>) -> Value {
    match val {
        Some(Value::String(s)) if s == "TBA" => Value::String("TBA".to_string()),
        Some(Value::Number(n)) => {
            let num = n.as_f64().unwrap_or(0.0).clamp(0.0, 1000.0) as i64;
            Value::Number(num.into())
        }
        Some(Value::String(s)) => {
            let num = s.trim().parse::<f64>().unwrap_or(0.0);
            let clamped = if num.is_nan() {
                0
            } else {
                num.clamp(0.0, 1000.0) as i64
            };
            Value::Number(clamped.into())
        }
        _ => Value::Number(0.into()),
    }
}

fn random_base36(len: usize) -> String {
    const CHARS: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";
    let mut rng = rand::thread_rng();
    (0..len)
        .map(|_| CHARS[rng.gen_range(0..CHARS.len())] as char)
        .collect()
}

pub async fn submit_cms(
    State(state): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if body.len() > 64 * 1024 {
        return (
            StatusCode::PAYLOAD_TOO_LARGE,
            Json(serde_json::json!({
                "success": false,
                "error": "Submission payload too large."
            })),
        )
            .into_response();
    }

    let ip = extract_verified_client_ip(Some(peer), &headers, &state);
    let now = now_millis();

    let recent: Vec<i64> = if is_dev_localhost_exempt(&ip, &state) {
        Vec::new()
    } else {
        let hits = state.cms_state.submit_hits.read().await;
        hits.get(&ip)
            .map(|list| {
                list.iter()
                    .copied()
                    .filter(|t| now - *t < SUBMIT_WINDOW_MS)
                    .collect()
            })
            .unwrap_or_default()
    };

    if recent.len() >= SUBMIT_MAX_PER_WINDOW {
        return (
            StatusCode::TOO_MANY_REQUESTS,
            Json(serde_json::json!({
                "success": false,
                "error": "Too many submissions. Please try again later."
            })),
        )
            .into_response();
    }

    let parsed: Value = match serde_json::from_slice(&body) {
        Ok(v) => v,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Could not submit."
                })),
            )
                .into_response();
        }
    };

    if parsed.get("hp_website").and_then(|v| v.as_str()).is_some_and(|s| !s.is_empty())
        || parsed.get("bds_hp_address").and_then(|v| v.as_str()).is_some_and(|s| !s.is_empty())
    {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Automated submission rejected."
            })),
        )
            .into_response();
    }

    let it = parsed.get("item");
    let title = clean_str(it.and_then(|o| o.get("title")), 160);
    let organizer = clean_str(it.and_then(|o| o.get("organizer")), 160);

    if title.is_empty() || organizer.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Title and organizer are required."
            })),
        )
            .into_response();
    }

    let categories: Vec<String> = it
        .and_then(|o| o.get("categories"))
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .map(|c| clean_str(Some(c), 40))
                .filter(|s| !s.is_empty())
                .take(6)
                .collect()
        })
        .unwrap_or_default();

    let loc_raw = it
        .and_then(|o| o.get("locationType"))
        .and_then(|v| v.as_str())
        .unwrap_or("Offline");
    let location_type = match loc_raw {
        "Offline" | "Online" | "Hybrid" | "TBA" => loc_raw,
        _ => "Offline",
    };

    let total_slots = parse_total_slots(it.and_then(|o| o.get("totalSlots")));
    let city = {
        let c = clean_str(it.and_then(|o| o.get("city")), 80);
        if c.is_empty() {
            "TBA".to_string()
        } else {
            c
        }
    };
    let format = {
        let f = clean_str(it.and_then(|o| o.get("format")), 60);
        if f.is_empty() {
            "AP".to_string()
        } else {
            f
        }
    };
    let team_fee = {
        let tf = clean_str(it.and_then(|o| o.get("teamFee")), 60);
        if tf.is_empty() {
            "TBA".to_string()
        } else {
            tf
        }
    };

    let item_id = format!("circuit-sub-{now}-{}", random_base36(5));
    let mut item = serde_json::json!({
        "id": item_id,
        "title": title,
        "organizer": organizer,
        "locationType": location_type,
        "city": city,
        "venue": clean_str(it.and_then(|o| o.get("venue")), 200),
        "venueMapUrl": clean_url(it.and_then(|o| o.get("venueMapUrl"))),
        "isLocationTba": it.and_then(|o| o.get("isLocationTba")).and_then(|v| v.as_bool()).unwrap_or(false),
        "category": categories.join(", "),
        "categories": categories,
        "format": format,
        "startDate": clean_str(it.and_then(|o| o.get("startDate")), 20),
        "endDate": clean_str(it.and_then(|o| o.get("endDate")), 20),
        "dates": clean_str(it.and_then(|o| o.get("dates")), 80),
        "teamFee": team_fee,
        "isFeeTba": it.and_then(|o| o.get("isFeeTba")).and_then(|v| v.as_bool()).unwrap_or(false),
        "totalSlots": total_slots,
        "isSlotsTba": it.and_then(|o| o.get("isSlotsTba")).and_then(|v| v.as_bool()).unwrap_or(false),
        "facebookEventUrl": clean_url(it.and_then(|o| o.get("facebookEventUrl"))),
        "isFacebookUrlTba": it.and_then(|o| o.get("isFacebookUrlTba")).and_then(|v| v.as_bool()).unwrap_or(false),
        "preRegUrl": clean_url(it.and_then(|o| o.get("preRegUrl"))),
        "isPreRegTba": it.and_then(|o| o.get("isPreRegTba")).and_then(|v| v.as_bool()).unwrap_or(false),
        "imageUrl": clean_url(it.and_then(|o| o.get("imageUrl"))),
        "description": clean_str(it.and_then(|o| o.get("description")), 2000),
        "status": "Pending Review",
    });

    if !state.agents_state.get().await.ai_submission_verifier_enabled {
        let _guard = state.cms_state.write_lock.lock().await;
        let mut snap = state.cms_state.read_store().await;
        if snap.submissions.len() >= MAX_SUBMIT_QUEUE {
            return (
                StatusCode::TOO_MANY_REQUESTS,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Pending review queue is full. Please try again later."
                })),
            )
                .into_response();
        }
        snap.submissions.insert(0, item);
        let version = now_millis().max(snap.version + 1);
        if let Err(err) = state
            .cms_state
            .write_store(CmsSnapshot {
                version,
                data: snap.data,
                submissions: snap.submissions,
                trash: snap.trash,
                trash_retention_days: snap.trash_retention_days,
            })
            .await
        {
            tracing::error!("Failed to queue submission: {err}");
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({ "success": false, "error": "Could not queue submission." })),
            )
                .into_response();
        }

        {
            let mut hits = state.cms_state.submit_hits.write().await;
            let mut updated = recent;
            updated.push(now);
            hits.insert(ip, updated);
        }

        return Json(serde_json::json!({
            "success": true,
            "id": item_id,
            "autoPublished": false,
            "denied": false,
            "status": "Pending Review",
            "verificationReason": "Queued for manual executive review.",
        }))
        .into_response();
    }

    let autofill_token = parsed
        .get("autofillToken")
        .and_then(|v| v.as_str())
        .or_else(|| it.and_then(|o| o.get("autofillToken")).and_then(|v| v.as_str()))
        .unwrap_or("")
        .trim()
        .to_string();

    // AI Verification Brain: instant Verify-or-Deny (no pending queue).
    let fb_url = item
        .get("facebookEventUrl")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let fb_tba = item
        .get("isFacebookUrlTba")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    if fb_tba
        || fb_url.is_empty()
        || fb_url.to_uppercase() == "TBA"
        || crate::fb_preview::validate_fb_event_url(&fb_url).is_err()
    {
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(serde_json::json!({
                "success": false,
                "autoPublished": false,
                "denied": true,
                "error": "A valid public Facebook Event link is required for instant AI verification."
            })),
        )
            .into_response();
    }

    let autofill_verified = !autofill_token.is_empty()
        && crate::fb_preview::verify_autofill_token(
            &fb_url,
            &autofill_token,
            &state.security_state.csrf_secret,
        );

    let mut verification_reason = "Verified against official Facebook event and published live.";

    let fb_data = if autofill_verified {
        verification_reason = "Verified via Facebook Event Auto-Fill and published live.";
        match crate::fb_preview::get_cached_fb_event(&state, &fb_url).await {
            Some(cached) => cached,
            None => match crate::fb_preview::fetch_fb_event_internal(&state, &fb_url).await {
                Ok(d) => d,
                Err(err) => {
                    return (
                        StatusCode::UNPROCESSABLE_ENTITY,
                        Json(serde_json::json!({
                            "success": false,
                            "autoPublished": false,
                            "denied": true,
                            "error": format!("Submission denied: could not fetch Facebook event ({err}).")
                        })),
                    )
                        .into_response();
                }
            },
        }
    } else {
        match crate::fb_preview::fetch_fb_event_internal(&state, &fb_url).await {
            Ok(d) => d,
            Err(err) => {
                return (
                    StatusCode::UNPROCESSABLE_ENTITY,
                    Json(serde_json::json!({
                        "success": false,
                        "autoPublished": false,
                        "denied": true,
                        "error": format!("Submission denied: could not fetch Facebook event ({err}).")
                    })),
                )
                    .into_response();
            }
        }
    };

    if let Err(reason) = verify_submission_against_fb(&item, &fb_data) {
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(serde_json::json!({
                "success": false,
                "autoPublished": false,
                "denied": true,
                "error": format!("Submission denied: {reason}")
            })),
        )
            .into_response();
    }

    if let Some(obj) = item.as_object_mut() {
        let cur_img = obj
            .get("imageUrl")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        if (cur_img.is_empty() || cur_img == "/images/bds-default-cover.jpg")
            && !fb_data.image_url.is_empty()
        {
            obj.insert("imageUrl".to_string(), Value::String(fb_data.image_url));
        }
        obj.insert("status".to_string(), Value::String("Verified".to_string()));
        obj.insert("autoVerified".to_string(), Value::Bool(true));
        obj.insert("verifiedAt".to_string(), serde_json::json!(now));
    }

    let _guard = state.cms_state.write_lock.lock().await;
    let snap = state.cms_state.read_store().await;

    let mut data = snap.data.unwrap_or_default();
    let mut list = data
        .get("circuitTournaments")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();
    list.insert(0, item);
    let (deduped, _) = crate::fb_calendar_sync::deduplicate_tournaments(list);
    data.insert("circuitTournaments".to_string(), Value::Array(deduped));

    let version = now_millis().max(snap.version + 1);
    if let Err(err) = state
        .cms_state
        .write_store(CmsSnapshot {
            version,
            data: Some(data),
            submissions: snap.submissions,
            trash: snap.trash,
            trash_retention_days: snap.trash_retention_days,
        })
        .await
    {
        tracing::error!("Failed to auto-publish verified tournament: {err}");
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({
                "success": false,
                "error": "Could not publish tournament."
            })),
        )
            .into_response();
    }

    {
        let mut hits = state.cms_state.submit_hits.write().await;
        let mut updated = recent;
        updated.push(now);
        hits.insert(ip, updated);
    }

    Json(serde_json::json!({
        "success": true,
        "id": item_id,
        "autoPublished": true,
        "denied": false,
        "status": "Verified",
        "verificationReason": verification_reason,
    }))
    .into_response()
}

pub async fn verify_and_clear_pending_submissions(
    state: &AppState,
) -> Result<(usize, usize, usize), String> {
    let snap = state.cms_state.read_store().await;
    let pending_subs = snap.submissions.clone();
    let checked = pending_subs.len();

    let mut verified_items: Vec<Value> = Vec::new();
    let mut denied: usize = 0;

    for mut item in pending_subs {
        let fb_url = item
            .get("facebookEventUrl")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        if fb_url.is_empty() || crate::fb_preview::validate_fb_event_url(&fb_url).is_err() {
            denied += 1;
            continue;
        }
        match crate::fb_preview::fetch_fb_event_internal(state, &fb_url).await {
            Ok(fb_data) if verify_submission_against_fb(&item, &fb_data).is_ok() => {
                if let Some(obj) = item.as_object_mut() {
                    let cur_img = obj
                        .get("imageUrl")
                        .and_then(|v| v.as_str())
                        .unwrap_or("");
                    if (cur_img.is_empty() || cur_img == "/images/bds-default-cover.jpg")
                        && !fb_data.image_url.is_empty()
                    {
                        obj.insert("imageUrl".to_string(), Value::String(fb_data.image_url));
                    }
                    obj.insert("status".to_string(), Value::String("Verified".to_string()));
                    obj.insert("autoVerified".to_string(), Value::Bool(true));
                    obj.insert("verifiedAt".to_string(), serde_json::json!(now_millis()));
                }
                verified_items.push(item);
            }
            _ => {
                denied += 1;
            }
        }
    }

    let published = verified_items.len();
    let _guard = state.cms_state.write_lock.lock().await;
    let latest = state.cms_state.read_store().await;
    let mut data = latest.data.unwrap_or_default();
    let mut list = data
        .get("circuitTournaments")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    for v in verified_items {
        list.insert(0, v);
    }
    let (deduped, _) = crate::fb_calendar_sync::deduplicate_tournaments(list);
    data.insert("circuitTournaments".to_string(), Value::Array(deduped));

    let version = now_millis().max(latest.version + 1);
    state
        .cms_state
        .write_store(CmsSnapshot {
            version,
            data: Some(data),
            submissions: Vec::new(),
            trash: latest.trash,
            trash_retention_days: latest.trash_retention_days,
        })
        .await
        .map_err(|e| format!("Failed to persist cleared queue: {e}"))?;

    Ok((checked, published, denied))
}

fn norm_tokens(s: &str) -> Vec<String> {
    s.split(|c: char| !c.is_alphanumeric())
        .map(|w| w.trim().to_lowercase())
        .filter(|w| w.len() >= 2)
        .collect()
}

fn norm_compact(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(|c| c.to_lowercase())
        .collect()
}

fn acronym_of(s: &str) -> String {
    s.split(|c: char| !c.is_alphanumeric())
        .filter(|w| !w.is_empty())
        .filter_map(|w| w.chars().next())
        .flat_map(|c| c.to_lowercase())
        .collect()
}

fn token_overlap_ratio(a: &[String], b: &[String]) -> f64 {
    if a.is_empty() || b.is_empty() {
        return 0.0;
    }
    let set_a: HashSet<&str> = a.iter().map(String::as_str).collect();
    let set_b: HashSet<&str> = b.iter().map(String::as_str).collect();
    let inter = set_a.intersection(&set_b).count();
    let min_len = set_a.len().min(set_b.len()).max(1);
    (inter as f64) / (min_len as f64)
}

pub fn verify_submission_against_fb(
    submitted: &Value,
    fb: &crate::fb_preview::FbPreviewData,
) -> Result<(), String> {
    let fb_title = fb.title.trim();
    let fb_title_lower = fb_title.to_ascii_lowercase();
    if fb_title.is_empty()
        || fb_title_lower.contains("log in or sign up")
        || fb_title_lower == "facebook"
    {
        return Err("Facebook event is login-gated or unavailable for verification.".to_string());
    }

    // 1. Title check
    let sub_title = submitted.get("title").and_then(|v| v.as_str()).unwrap_or("").trim();
    let c_sub_title = norm_compact(sub_title);
    let c_fb_title = norm_compact(fb_title);
    let title_ok = !c_sub_title.is_empty()
        && (c_sub_title == c_fb_title
            || (c_sub_title.len() >= 6 && c_fb_title.contains(&c_sub_title))
            || (c_fb_title.len() >= 6 && c_sub_title.contains(&c_fb_title))
            || token_overlap_ratio(&norm_tokens(sub_title), &norm_tokens(fb_title)) >= 0.60);
    if !title_ok {
        return Err("Submitted title does not match the Facebook event title.".to_string());
    }

    // 2. Organizer check
    let fb_org = fb.organizer.trim();
    if !fb_org.is_empty() {
        let sub_org = submitted.get("organizer").and_then(|v| v.as_str()).unwrap_or("").trim();
        let c_sub_org = norm_compact(sub_org);
        let c_fb_org = norm_compact(fb_org);
        let acr_sub = acronym_of(sub_org);
        let acr_fb = acronym_of(fb_org);
        let org_ok = !c_sub_org.is_empty()
            && (c_sub_org == c_fb_org
                || (c_sub_org.len() >= 4 && c_fb_org.contains(&c_sub_org))
                || (c_fb_org.len() >= 4 && c_sub_org.contains(&c_fb_org))
                || (!acr_fb.is_empty() && acr_fb.len() >= 3 && c_sub_org == acr_fb)
                || (!acr_sub.is_empty() && acr_sub.len() >= 3 && c_fb_org == acr_sub)
                || token_overlap_ratio(&norm_tokens(sub_org), &norm_tokens(fb_org)) >= 0.50);
        if !org_ok {
            return Err("Submitted organizer does not match the Facebook event host.".to_string());
        }
    }

    // 3. Start Date check (+/- 1 day tolerance for timezone)
    let sub_date = submitted.get("startDate").and_then(|v| v.as_str()).unwrap_or("").trim();
    let fb_date = fb.start_date.trim();
    if !sub_date.is_empty() && !fb_date.is_empty() {
        if let (Ok(d1), Ok(d2)) = (
            chrono::NaiveDate::parse_from_str(sub_date, "%Y-%m-%d"),
            chrono::NaiveDate::parse_from_str(fb_date, "%Y-%m-%d"),
        ) {
            if (d1 - d2).num_days().abs() > 1 {
                return Err("Submitted start date does not match the Facebook event date.".to_string());
            }
        }
    }

    // 4. Format check (AP vs BP)
    let sub_fmt = submitted.get("format").and_then(|v| v.as_str()).unwrap_or("").trim().to_ascii_uppercase();
    let fb_fmt = fb.format.trim().to_ascii_uppercase();
    if (sub_fmt == "AP" || sub_fmt == "BP") && (fb_fmt == "AP" || fb_fmt == "BP") && sub_fmt != fb_fmt {
        return Err("Submitted debate format does not match the Facebook event.".to_string());
    }

    // 5. Location Type check (Online vs Offline)
    let sub_loc = submitted.get("locationType").and_then(|v| v.as_str()).unwrap_or("").trim();
    let fb_loc = fb.location_type.trim();
    if (sub_loc == "Online" && fb_loc == "Offline") || (sub_loc == "Offline" && fb_loc == "Online") {
        return Err("Submitted location type does not match the Facebook event.".to_string());
    }

    Ok(())
}
