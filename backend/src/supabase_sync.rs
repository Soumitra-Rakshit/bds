use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use std::time::{Duration, Instant};

use chrono::Utc;
use serde::Deserialize;
use serde_json::{json, Value};
use tokio::sync::{mpsc, oneshot};

const SYNCED_FILES: &[&str] = &[
    "cms-content.json",
    "tournament-forms.json",
    "server-secrets.json",
    "auth-users.json",
    "registrations.json",
    "google-sheets-config.json",
    "google-oauth.json",
    "inquiries.json",
    "audit_history.json",
    "agents-config.json",
    "fb-calendar-sync.json",
    "resources.json",
];

const STORAGE_BUCKET: &str = "bds-uploads";

#[derive(Clone)]
struct SupabaseConfig {
    url: String,
    service_key: String,
}

enum SyncCmd {
    Upsert { key: String, bytes: Vec<u8> },
    Flush(oneshot::Sender<()>),
}

static CONNECTED: AtomicBool = AtomicBool::new(false);
static HYDRATED_OK: AtomicBool = AtomicBool::new(false);
static LAST_SYNC_ERROR: OnceLock<tokio::sync::RwLock<Option<String>>> = OnceLock::new();
static APP_STATE_WEAK: OnceLock<std::sync::Weak<crate::state::AppState>> = OnceLock::new();
static SYNC_TX: OnceLock<mpsc::UnboundedSender<SyncCmd>> = OnceLock::new();

pub fn register_app_state(state: &std::sync::Arc<crate::state::AppState>) {
    let _ = APP_STATE_WEAK.set(std::sync::Arc::downgrade(state));
}

fn sync_error_lock() -> &'static tokio::sync::RwLock<Option<String>> {
    LAST_SYNC_ERROR.get_or_init(|| tokio::sync::RwLock::new(None))
}

async fn set_sync_error(err: Option<String>) {
    let mut guard = sync_error_lock().write().await;
    *guard = err;
}

pub fn is_hydrated() -> bool {
    if !is_configured() {
        return true;
    }
    HYDRATED_OK.load(Ordering::Relaxed)
}

pub fn has_sync_error() -> bool {
    sync_error_lock()
        .try_read()
        .map(|g| g.is_some())
        .unwrap_or(false)
}

pub async fn get_sync_diagnostics() -> Value {
    let last_error = sync_error_lock().read().await.clone();
    json!({
        "configured": is_configured(),
        "connected": is_connected(),
        "hydrated": is_hydrated(),
        "syncHealthy": !has_sync_error(),
        "lastError": last_error,
    })
}

pub fn merge_audit_json_values(remote_val: &Value, local_val: &Value) -> (Value, bool) {
    let remote_arr = remote_val.as_array().cloned().unwrap_or_default();
    let local_arr = local_val.as_array().cloned().unwrap_or_default();
    let remote_len = remote_arr.len();

    let mut seen: HashSet<String> = HashSet::new();
    let mut merged: Vec<Value> = Vec::with_capacity(remote_arr.len() + local_arr.len());

    for item in remote_arr.into_iter().chain(local_arr.into_iter()) {
        if let Some(id) = item.get("id").and_then(|v| v.as_str()) {
            if !id.is_empty() && !seen.insert(id.to_string()) {
                continue;
            }
        }
        merged.push(item);
    }

    merged.sort_by(|a, b| {
        let ta = a.get("timestamp").and_then(|v| v.as_i64()).unwrap_or(0);
        let tb = b.get("timestamp").and_then(|v| v.as_i64()).unwrap_or(0);
        tb.cmp(&ta)
    });
    if merged.len() > 10_000 {
        merged.truncate(10_000);
    }

    let added_from_local = merged.len() > remote_len;
    (Value::Array(merged), added_from_local)
}

pub fn merge_newer_local_circuit_tournaments(
    remote_val: &Value,
    local_val: &Value,
) -> (Value, bool) {
    let remote_ver = remote_val
        .get("version")
        .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|f| f as i64)))
        .unwrap_or(0);
    let local_ver = local_val
        .get("version")
        .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|f| f as i64)))
        .unwrap_or(0);
    if local_ver <= remote_ver {
        return (remote_val.clone(), false);
    }

    let Some(local_arr) = local_val
        .get("data")
        .and_then(|d| d.get("circuitTournaments"))
        .and_then(|a| a.as_array())
    else {
        return (remote_val.clone(), false);
    };

    let remote_arr = remote_val
        .get("data")
        .and_then(|d| d.get("circuitTournaments"))
        .and_then(|a| a.as_array())
        .cloned()
        .unwrap_or_default();

    let existing_ids: HashSet<String> = remote_arr
        .iter()
        .filter_map(|item| item.get("id").and_then(|v| v.as_str()))
        .filter(|s| !s.is_empty())
        .map(String::from)
        .collect();

    let mut to_prepend: Vec<Value> = Vec::new();
    let mut seen_new: HashSet<String> = HashSet::new();
    for item in local_arr {
        if let Some(id) = item.get("id").and_then(|v| v.as_str()) {
            if !id.is_empty() && !existing_ids.contains(id) && seen_new.insert(id.to_string()) {
                to_prepend.push(item.clone());
            }
        }
    }

    if to_prepend.is_empty() {
        return (remote_val.clone(), false);
    }

    let mut merged = remote_val.clone();
    if let Some(obj) = merged.as_object_mut() {
        let data_val = obj.entry("data").or_insert_with(|| json!({}));
        if let Some(data_obj) = data_val.as_object_mut() {
            to_prepend.extend(remote_arr);
            data_obj.insert("circuitTournaments".to_string(), Value::Array(to_prepend));
        }
        obj.insert("version".to_string(), json!(local_ver.max(remote_ver + 1)));
    }
    (merged, true)
}

pub async fn sync_server_secrets_if_needed(data_dir: &Path) {
    if !is_hydrated() {
        return;
    }
    let path = data_dir.join("server-secrets.json");
    if let Ok(bytes) = std::fs::read(&path) {
        if let Err(e) = sync_key_now("server-secrets.json", &bytes).await {
            tracing::warn!("[Supabase] Failed to sync server-secrets.json: {e}");
        }
    }
}

pub fn is_synced_file(name: &str) -> bool {
    SYNCED_FILES.contains(&name)
}

pub fn sanitize_env_value(raw: &str) -> String {
    let mut s = raw.replace(['\r', '\n'], "").trim().to_string();
    if (s.starts_with('"') && s.ends_with('"')) || (s.starts_with('\'') && s.ends_with('\'')) {
        if s.len() >= 2 {
            s = s[1..s.len() - 1].trim().to_string();
        }
    }
    s
}

pub fn should_send_bearer_header(key: &str) -> bool {
    !key.starts_with("sb_secret_")
}

fn non_empty_env(key: &str) -> Option<String> {
    std::env::var(key)
        .ok()
        .map(|s| sanitize_env_value(&s))
        .filter(|s| !s.is_empty())
}

fn load_config() -> Option<SupabaseConfig> {
    let raw_url = non_empty_env("SUPABASE_URL").or_else(|| non_empty_env("NEXT_PUBLIC_SUPABASE_URL"))?;
    if raw_url.contains("your-project.supabase.co") {
        return None;
    }
    let parsed = match url::Url::parse(&raw_url) {
        Ok(u) if u.scheme() == "http" || u.scheme() == "https" => u,
        Ok(_) => {
            tracing::warn!("[Supabase] SUPABASE_URL must start with https:// or http://");
            return None;
        }
        Err(e) => {
            tracing::warn!("[Supabase] Invalid SUPABASE_URL ({e})");
            return None;
        }
    };
    let Some(host) = parsed.host_str() else {
        tracing::warn!("[Supabase] SUPABASE_URL is missing a host");
        return None;
    };
    let normalized_url = match parsed.port() {
        Some(port) => format!("{}://{host}:{port}", parsed.scheme()),
        None => format!("{}://{host}", parsed.scheme()),
    };

    let service_key = non_empty_env("SUPABASE_SERVICE_ROLE_KEY")
        .or_else(|| non_empty_env("SUPABASE_SERVICE_KEY"))
        .or_else(|| non_empty_env("SUPABASE_SECRET_KEY"))?;
    if service_key.ends_with("...") {
        return None;
    }
    if !service_key.chars().all(|c| c.is_ascii_graphic()) {
        tracing::warn!(
            "[Supabase] SUPABASE_SERVICE_ROLE_KEY contains invalid characters — copy the revealed key, not masked bullets."
        );
        return None;
    }
    Some(SupabaseConfig {
        url: normalized_url,
        service_key,
    })
}

fn apply_auth(req: reqwest::RequestBuilder, cfg: &SupabaseConfig) -> reqwest::RequestBuilder {
    let req = req.header("apikey", &cfg.service_key);
    if should_send_bearer_header(&cfg.service_key) {
        req.header("Authorization", format!("Bearer {}", cfg.service_key))
    } else {
        req
    }
}

pub fn is_configured() -> bool {
    load_config().is_some()
}

pub fn is_connected() -> bool {
    CONNECTED.load(Ordering::Relaxed)
}

#[derive(Deserialize)]
struct KeyOnlyRow {
    key: String,
}

#[derive(Deserialize)]
struct StoreRow {
    key: String,
    value: Value,
}

fn should_write_hydrated_file(key: &str, local_path: &Path, remote_val: &Value, is_prod: bool) -> bool {
    if !local_path.exists() {
        return true;
    }
    if key == "cms-content.json" {
        let remote_ver = remote_val
            .get("version")
            .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|f| f as i64)))
            .unwrap_or(0);
        if is_prod {
            let has_data = remote_val
                .get("data")
                .and_then(|d| d.as_object())
                .map(|m| !m.is_empty())
                .unwrap_or(false);
            return has_data || remote_ver > 0;
        }
        if remote_ver <= 0 {
            return false;
        }
        let local_ver = std::fs::read_to_string(local_path)
            .ok()
            .and_then(|raw| serde_json::from_str::<Value>(&raw).ok())
            .and_then(|v| {
                v.get("version")
                    .and_then(|vv| vv.as_i64().or_else(|| vv.as_f64().map(|f| f as i64)))
            })
            .unwrap_or(0);
        return remote_ver >= local_ver;
    }
    if key == "tournament-forms.json" {
        let remote_ver = remote_val
            .get("version")
            .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|f| f as i64)))
            .unwrap_or(0);
        if is_prod {
            let has_forms = remote_val
                .get("forms")
                .and_then(|f| f.as_array())
                .is_some();
            return has_forms || remote_ver > 0;
        }
        if remote_ver <= 0 {
            return false;
        }
        let local_ver = std::fs::read_to_string(local_path)
            .ok()
            .and_then(|raw| serde_json::from_str::<Value>(&raw).ok())
            .and_then(|v| {
                v.get("version")
                    .and_then(|vv| vv.as_i64().or_else(|| vv.as_f64().map(|f| f as i64)))
            })
            .unwrap_or(0);
        return remote_ver >= local_ver;
    }
    true
}

async fn hydrate_once(
    client: &reqwest::Client,
    cfg: &SupabaseConfig,
    data_dir: &Path,
) -> Result<HashSet<String>, String> {
    let keys_endpoint = format!("{}/rest/v1/bds_backend_store?select=key", cfg.url);
    let keys_res = apply_auth(client.get(&keys_endpoint), cfg)
        .send()
        .await
        .map_err(|e| format!("Could not reach Supabase on startup: {e}"))?;

    if !keys_res.status().is_success() {
        let status = keys_res.status().as_u16();
        let body = keys_res.text().await.unwrap_or_default();
        return Err(format!(
            "bds_backend_store not ready (status {status}): {body}. Run migration 20261213_backend_kv_store.sql."
        ));
    }

    let key_rows = keys_res
        .json::<Vec<KeyOnlyRow>>()
        .await
        .map_err(|e| format!("Invalid key listing from Supabase: {e}"))?;

    let is_prod = std::env::var("NODE_ENV").as_deref() == Ok("production")
        || std::env::var("RENDER").is_ok();
    let mut remote_keys = HashSet::new();
    let mut hydrated = 0usize;

    for row in key_rows {
        if !is_synced_file(&row.key) {
            continue;
        }
        let encoded_key: String = url::form_urlencoded::byte_serialize(row.key.as_bytes()).collect();
        let row_endpoint = format!(
            "{}/rest/v1/bds_backend_store?select=key,value&key=eq.{encoded_key}",
            cfg.url
        );
        let row_res = apply_auth(client.get(&row_endpoint), cfg)
            .send()
            .await
            .map_err(|e| format!("Failed to fetch {} from Supabase: {e}", row.key))?;

        if !row_res.status().is_success() {
            let status = row_res.status().as_u16();
            let body = row_res.text().await.unwrap_or_default();
            return Err(format!(
                "Failed to fetch {} from Supabase ({status}): {body}",
                row.key
            ));
        }

        let rows = row_res
            .json::<Vec<StoreRow>>()
            .await
            .map_err(|e| format!("Invalid JSON row for {}: {e}", row.key))?;

        if let Some(fetched) = rows.into_iter().next() {
            remote_keys.insert(fetched.key.clone());
            let target = data_dir.join(&fetched.key);
            if fetched.key == "audit_history.json" && target.exists() {
                let local_val = std::fs::read_to_string(&target)
                    .ok()
                    .and_then(|raw| serde_json::from_str::<Value>(&raw).ok())
                    .unwrap_or_else(|| Value::Array(Vec::new()));
                let (merged_val, added_from_local) =
                    merge_audit_json_values(&fetched.value, &local_val);
                if let Ok(bytes) = serde_json::to_vec_pretty(&merged_val) {
                    if crate::state::atomic_write_json_local(&target, &bytes).is_ok() {
                        hydrated += 1;
                    }
                    if added_from_local {
                        let _ = upsert_key_value(client, cfg, "audit_history.json", &bytes).await;
                    }
                }
            } else if fetched.key == "cms-content.json" && is_prod && target.exists() {
                let local_val = std::fs::read_to_string(&target)
                    .ok()
                    .and_then(|raw| serde_json::from_str::<Value>(&raw).ok())
                    .unwrap_or_else(|| json!({}));
                let (merged_val, added_from_local) =
                    merge_newer_local_circuit_tournaments(&fetched.value, &local_val);
                if should_write_hydrated_file(&fetched.key, &target, &merged_val, is_prod) {
                    if let Ok(bytes) = serde_json::to_vec_pretty(&merged_val) {
                        if let Err(e) = crate::state::atomic_write_json_local(&target, &bytes) {
                            tracing::warn!("[Supabase] Failed to hydrate {}: {e}", fetched.key);
                        } else {
                            hydrated += 1;
                        }
                        if added_from_local {
                            match upsert_key_value(client, cfg, "cms-content.json", &bytes).await {
                                Ok(()) => tracing::info!(
                                    "[Supabase] Merged newer local circuitTournaments into cloud store."
                                ),
                                Err(e) => tracing::warn!(
                                    "[Supabase] Failed to upsert merged cms-content.json: {e}"
                                ),
                            }
                        }
                    }
                }
            } else if should_write_hydrated_file(&fetched.key, &target, &fetched.value, is_prod) {
                if let Ok(bytes) = serde_json::to_vec_pretty(&fetched.value) {
                    if let Err(e) = crate::state::atomic_write_json_local(&target, &bytes) {
                        tracing::warn!("[Supabase] Failed to hydrate {}: {e}", fetched.key);
                    } else {
                        hydrated += 1;
                    }
                }
            }
        }
    }

    tracing::info!("[Supabase] Hydrated {hydrated} backend store(s) from cloud.");
    Ok(remote_keys)
}

async fn seed_missing_remote_keys(
    client: &reqwest::Client,
    cfg: &SupabaseConfig,
    data_dir: &Path,
    remote_keys: &HashSet<String>,
) {
    // If tournament-forms.json is not yet in Supabase or on disk, extract from cms-content.json first
    let forms_path = data_dir.join("tournament-forms.json");
    if !remote_keys.contains("tournament-forms.json") && !forms_path.exists() {
        let cms_path = data_dir.join("cms-content.json");
        if let Ok(raw) = std::fs::read_to_string(&cms_path) {
            if let Ok(parsed) = serde_json::from_str::<Value>(&raw) {
                let ver = parsed
                    .get("version")
                    .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|f| f as i64)))
                    .unwrap_or(0);
                if let Some(forms_arr) = parsed
                    .get("data")
                    .and_then(|d| d.get("tournamentForms"))
                    .and_then(|f| f.as_array())
                {
                    if !forms_arr.is_empty() {
                        let snap = json!({
                            "version": ver,
                            "forms": forms_arr,
                        });
                        if let Ok(bytes) = serde_json::to_vec_pretty(&snap) {
                            let _ = crate::state::atomic_write_json_local(&forms_path, &bytes);
                        }
                    }
                }
            }
        }
    }

    for &file_name in SYNCED_FILES {
        if remote_keys.contains(file_name) {
            continue;
        }
        let local_path = data_dir.join(file_name);
        if let Ok(bytes) = std::fs::read(&local_path) {
            if let Err(e) = upsert_key_value(client, cfg, file_name, &bytes).await {
                tracing::warn!("[Supabase] Seed {file_name} skipped: {e}");
            } else {
                tracing::info!("[Supabase] Seeded {file_name} to cloud store.");
            }
        }
    }
}

struct UpsertError {
    message: String,
    retryable: bool,
}

struct PendingEntry {
    bytes: Vec<u8>,
    attempts: u32,
    next_retry_at: Instant,
}

fn is_retryable_status(status: u16) -> bool {
    status == 408 || status == 429 || status >= 500
}

fn retry_backoff_delay(attempt: u32) -> Duration {
    match attempt {
        0 => Duration::from_secs(10),
        1 => Duration::from_secs(30),
        2 => Duration::from_secs(120),
        3 => Duration::from_secs(300),
        4 => Duration::from_secs(900),
        _ => Duration::from_secs(1800),
    }
}

const MAX_SYNC_RETRIES: u32 = 6;

async fn upsert_key_value_detailed(
    client: &reqwest::Client,
    cfg: &SupabaseConfig,
    key: &str,
    bytes: &[u8],
) -> Result<(), UpsertError> {
    let value: Value = serde_json::from_slice(bytes).map_err(|e| UpsertError {
        message: format!("Invalid JSON for {key}: {e}"),
        retryable: false,
    })?;
    let endpoint = format!("{}/rest/v1/bds_backend_store?on_conflict=key", cfg.url);
    let payload = json!({
        "key": key,
        "value": value,
        "updated_at": Utc::now().to_rfc3339(),
    });

    let res = apply_auth(client.post(&endpoint), cfg)
        .header("Prefer", "resolution=merge-duplicates,return=minimal")
        .json(&payload)
        .send()
        .await;

    match res {
        Ok(r) if r.status().is_success() => {
            CONNECTED.store(true, Ordering::Relaxed);
            Ok(())
        }
        Ok(r) => {
            let status = r.status().as_u16();
            let body = r.text().await.unwrap_or_default();
            Err(UpsertError {
                message: format!("Supabase upsert {key} failed ({status}): {body}"),
                retryable: is_retryable_status(status),
            })
        }
        Err(e) => Err(UpsertError {
            message: format!("Supabase upsert {key} network error: {e}"),
            retryable: true,
        }),
    }
}

async fn upsert_key_value(
    client: &reqwest::Client,
    cfg: &SupabaseConfig,
    key: &str,
    bytes: &[u8],
) -> Result<(), String> {
    upsert_key_value_detailed(client, cfg, key, bytes)
        .await
        .map_err(|e| e.message)
}

async fn ensure_storage_bucket(client: &reqwest::Client, cfg: &SupabaseConfig) {
    let endpoint = format!("{}/storage/v1/bucket", cfg.url);
    let res = apply_auth(client.post(&endpoint), cfg)
        .json(&json!({
            "id": STORAGE_BUCKET,
            "name": STORAGE_BUCKET,
            "public": true,
        }))
        .send()
        .await;

    match res {
        Ok(r) if r.status().is_success() || r.status().as_u16() == 409 => {
            tracing::info!("[Supabase] Storage bucket '{STORAGE_BUCKET}' ready.");
        }
        Ok(r) => {
            let status = r.status().as_u16();
            tracing::warn!("[Supabase] Storage bucket check returned {status}");
        }
        Err(e) => {
            tracing::warn!("[Supabase] Storage bucket check failed: {e}");
        }
    }
}

async fn flush_pending_map(
    client: &reqwest::Client,
    cfg: &SupabaseConfig,
    pending: &mut HashMap<String, PendingEntry>,
    force: bool,
) {
    if !HYDRATED_OK.load(Ordering::Relaxed) || pending.is_empty() {
        return;
    }
    let now = Instant::now();
    let due_keys: Vec<String> = pending
        .iter()
        .filter(|(_, entry)| force || entry.next_retry_at <= now)
        .map(|(k, _)| k.clone())
        .collect();
    if due_keys.is_empty() {
        return;
    }

    for k in due_keys {
        let Some(entry) = pending.remove(&k) else {
            continue;
        };
        match upsert_key_value_detailed(client, cfg, &k, &entry.bytes).await {
            Ok(()) => {
                set_sync_error(None).await;
            }
            Err(e) => {
                if !e.retryable {
                    tracing::error!(
                        "[Supabase] Dropping non-retryable sync for {k}: {}",
                        e.message
                    );
                    set_sync_error(Some(e.message)).await;
                    continue;
                }
                let next_attempt = entry.attempts.saturating_add(1);
                if next_attempt >= MAX_SYNC_RETRIES {
                    tracing::error!(
                        "[Supabase] Giving up on {k} after {next_attempt} attempts to prevent bandwidth storm: {}",
                        e.message
                    );
                    set_sync_error(Some(e.message)).await;
                    continue;
                }
                let delay = retry_backoff_delay(entry.attempts);
                tracing::warn!(
                    "[Supabase] {} (retry {next_attempt}/{MAX_SYNC_RETRIES} in {}s)",
                    e.message,
                    delay.as_secs()
                );
                set_sync_error(Some(e.message)).await;
                // Re-insert only if a newer write for `k` didn't arrive while we were awaiting
                pending.entry(k).or_insert(PendingEntry {
                    bytes: entry.bytes,
                    attempts: next_attempt,
                    next_retry_at: Instant::now() + delay,
                });
            }
        }
    }
}

pub async fn init_and_hydrate(data_dir: &Path) {
    let Some(cfg) = load_config() else {
        HYDRATED_OK.store(true, Ordering::Relaxed);
        tracing::info!("[Persistence] Supabase service role not configured; using local JSON store.");
        return;
    };

    let Ok(client) = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
    else {
        return;
    };

    let retry_delays_ms = [500u64, 1500, 3000];
    let mut hydrated_keys: Option<HashSet<String>> = None;
    let mut last_err = String::new();

    for attempt in 0..=retry_delays_ms.len() {
        match hydrate_once(&client, &cfg, data_dir).await {
            Ok(keys) => {
                hydrated_keys = Some(keys);
                break;
            }
            Err(e) => {
                last_err = e;
                tracing::warn!("[Supabase] Hydration attempt {} failed: {last_err}", attempt + 1);
                if attempt < retry_delays_ms.len() {
                    tokio::time::sleep(Duration::from_millis(retry_delays_ms[attempt])).await;
                }
            }
        }
    }

    if let Some(remote_keys) = hydrated_keys {
        CONNECTED.store(true, Ordering::Relaxed);
        HYDRATED_OK.store(true, Ordering::Relaxed);
        set_sync_error(None).await;
        seed_missing_remote_keys(&client, &cfg, data_dir, &remote_keys).await;
    } else {
        HYDRATED_OK.store(false, Ordering::Relaxed);
        set_sync_error(Some(last_err)).await;
        let bg_client = client.clone();
        let bg_cfg = cfg.clone();
        let bg_dir = data_dir.to_path_buf();
        tokio::spawn(async move {
            loop {
                tokio::time::sleep(Duration::from_secs(15)).await;
                if HYDRATED_OK.load(Ordering::Relaxed) {
                    break;
                }
                match hydrate_once(&bg_client, &bg_cfg, &bg_dir).await {
                    Ok(remote_keys) => {
                        if let Some(w) = APP_STATE_WEAK.get() {
                            if let Some(st) = w.upgrade() {
                                st.reload_all_from_disk().await;
                            }
                        }
                        CONNECTED.store(true, Ordering::Relaxed);
                        HYDRATED_OK.store(true, Ordering::Relaxed);
                        set_sync_error(None).await;
                        seed_missing_remote_keys(&bg_client, &bg_cfg, &bg_dir, &remote_keys).await;
                        tracing::info!("[Supabase] Background re-hydration succeeded.");
                        break;
                    }
                    Err(e) => {
                        tracing::warn!("[Supabase] Background re-hydration failed: {e}");
                        set_sync_error(Some(e)).await;
                    }
                }
            }
        });
    }

    ensure_storage_bucket(&client, &cfg).await;

    let (tx, mut rx) = mpsc::unbounded_channel::<SyncCmd>();
    let _ = SYNC_TX.set(tx);

    tokio::spawn(async move {
        let mut pending: HashMap<String, PendingEntry> = HashMap::new();
        let mut retry_tick = tokio::time::interval(Duration::from_secs(15));
        retry_tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);

        loop {
            tokio::select! {
                maybe_cmd = rx.recv() => {
                    let Some(cmd) = maybe_cmd else {
                        break;
                    };
                    match cmd {
                        SyncCmd::Upsert { key, bytes } => {
                            pending.insert(
                                key,
                                PendingEntry {
                                    bytes,
                                    attempts: 0,
                                    next_retry_at: Instant::now(),
                                },
                            );
                            while let Ok(next_cmd) = rx.try_recv() {
                                match next_cmd {
                                    SyncCmd::Upsert { key: k, bytes: b } => {
                                        pending.insert(
                                            k,
                                            PendingEntry {
                                                bytes: b,
                                                attempts: 0,
                                                next_retry_at: Instant::now(),
                                            },
                                        );
                                    }
                                    SyncCmd::Flush(ack) => {
                                        flush_pending_map(&client, &cfg, &mut pending, true).await;
                                        let _ = ack.send(());
                                    }
                                }
                            }
                            flush_pending_map(&client, &cfg, &mut pending, false).await;
                        }
                        SyncCmd::Flush(ack) => {
                            flush_pending_map(&client, &cfg, &mut pending, true).await;
                            let _ = ack.send(());
                        }
                    }
                }
                _ = retry_tick.tick() => {
                    if !pending.is_empty() && HYDRATED_OK.load(Ordering::Relaxed) {
                        flush_pending_map(&client, &cfg, &mut pending, false).await;
                    }
                }
            }
        }
    });
}

pub async fn sync_key_now(key: &str, bytes: &[u8]) -> Result<(), String> {
    if !is_synced_file(key) {
        return Ok(());
    }
    let Some(cfg) = load_config() else {
        return Ok(());
    };
    if !is_hydrated() {
        return Err("Backend is still syncing with cloud database. Please retry in a few seconds.".to_string());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;

    let mut last_err = String::new();
    for attempt in 0..2 {
        match upsert_key_value(&client, &cfg, key, bytes).await {
            Ok(()) => {
                CONNECTED.store(true, Ordering::Relaxed);
                set_sync_error(None).await;
                return Ok(());
            }
            Err(e) => {
                last_err = e;
                if attempt < 1 {
                    tokio::time::sleep(Duration::from_millis(300)).await;
                }
            }
        }
    }

    set_sync_error(Some(last_err.clone())).await;
    if let Some(tx) = SYNC_TX.get() {
        let _ = tx.send(SyncCmd::Upsert {
            key: key.to_string(),
            bytes: bytes.to_vec(),
        });
    }
    Err(last_err)
}

pub fn enqueue_sync(path: &Path, bytes: &[u8]) {
    let Some(tx) = SYNC_TX.get() else {
        return;
    };
    let Some(file_name) = path.file_name().and_then(|n| n.to_str()) else {
        return;
    };
    if !is_synced_file(file_name) {
        return;
    }
    let _ = tx.send(SyncCmd::Upsert {
        key: file_name.to_string(),
        bytes: bytes.to_vec(),
    });
}

pub async fn flush_pending() {
    let Some(tx) = SYNC_TX.get() else {
        return;
    };
    let (ack_tx, ack_rx) = oneshot::channel();
    if tx.send(SyncCmd::Flush(ack_tx)).is_ok() {
        let _ = tokio::time::timeout(Duration::from_secs(5), ack_rx).await;
    }
}

pub async fn upload_asset_to_storage(
    _http_client: &reqwest::Client,
    folder: &str,
    file_name: &str,
    bytes: &[u8],
    mime_type: &str,
) -> Result<String, String> {
    let cfg = load_config().ok_or_else(|| "Supabase not configured".to_string())?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;
    let object_path = format!("{folder}/{file_name}");
    let endpoint = format!(
        "{}/storage/v1/object/{}/{}",
        cfg.url, STORAGE_BUCKET, object_path
    );

    let mut last_err = String::from("Storage upload failed");
    for attempt in 0..3 {
        let res = apply_auth(client.post(&endpoint), &cfg)
            .header("x-upsert", "true")
            .header("Content-Type", mime_type)
            .body(bytes.to_vec())
            .send()
            .await;

        match res {
            Ok(r) if r.status().is_success() => {
                return Ok(format!(
                    "{}/storage/v1/object/public/{}/{}",
                    cfg.url, STORAGE_BUCKET, object_path
                ));
            }
            Ok(r) => {
                let status = r.status().as_u16();
                let body = r.text().await.unwrap_or_default();
                last_err = format!("HTTP {status}: {body}");
                tracing::warn!(
                    "[Supabase] Storage upload failed ({status}) for {object_path} (attempt {}): {body}",
                    attempt + 1
                );
                if attempt == 0 && (status == 400 || status == 404) {
                    ensure_storage_bucket(&client, &cfg).await;
                }
                if attempt < 2 {
                    tokio::time::sleep(Duration::from_millis(300 * (attempt + 1) as u64)).await;
                    continue;
                }
                return Err(last_err);
            }
            Err(e) => {
                last_err = format!("Network error: {e}");
                tracing::warn!(
                    "[Supabase] Storage upload network error for {object_path} (attempt {}): {e}",
                    attempt + 1
                );
                if attempt < 2 {
                    tokio::time::sleep(Duration::from_millis(300 * (attempt + 1) as u64)).await;
                    continue;
                }
                return Err(last_err);
            }
        }
    }
    Err(last_err)
}
