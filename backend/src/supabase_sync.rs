use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use std::time::Duration;

use chrono::Utc;
use serde::Deserialize;
use serde_json::{json, Value};
use tokio::sync::{mpsc, oneshot};

const SYNCED_FILES: &[&str] = &[
    "cms-content.json",
    "auth-users.json",
    "registrations.json",
    "google-sheets-config.json",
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
static SYNC_TX: OnceLock<mpsc::UnboundedSender<SyncCmd>> = OnceLock::new();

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

    let service_key =
        non_empty_env("SUPABASE_SERVICE_ROLE_KEY").or_else(|| non_empty_env("SUPABASE_SECRET_KEY"))?;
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
struct StoreRow {
    key: String,
    value: Value,
}

async fn upsert_key_value(
    client: &reqwest::Client,
    cfg: &SupabaseConfig,
    key: &str,
    bytes: &[u8],
) -> Result<(), String> {
    let value: Value =
        serde_json::from_slice(bytes).map_err(|e| format!("Invalid JSON for {key}: {e}"))?;
    let endpoint = format!("{}/rest/v1/bds_backend_store?on_conflict=key", cfg.url);
    let payload = json!({
        "key": key,
        "value": value,
        "updated_at": Utc::now().to_rfc3339(),
    });

    for attempt in 0..2 {
        let res = apply_auth(client.post(&endpoint), cfg)
            .header("Prefer", "resolution=merge-duplicates,return=minimal")
            .json(&payload)
            .send()
            .await;

        match res {
            Ok(r) if r.status().is_success() => {
                CONNECTED.store(true, Ordering::Relaxed);
                return Ok(());
            }
            Ok(r) => {
                let status = r.status().as_u16();
                let body = r.text().await.unwrap_or_default();
                if attempt == 1 {
                    return Err(format!("Supabase upsert {key} failed ({status}): {body}"));
                }
            }
            Err(e) => {
                if attempt == 1 {
                    return Err(format!("Supabase upsert {key} network error: {e}"));
                }
            }
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
    }

    Err("Supabase upsert failed".to_string())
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

pub async fn init_and_hydrate(data_dir: &Path) {
    let Some(cfg) = load_config() else {
        tracing::info!("[Persistence] Supabase service role not configured; using local JSON store.");
        return;
    };

    let Ok(client) = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
    else {
        return;
    };

    let endpoint = format!("{}/rest/v1/bds_backend_store?select=key,value", cfg.url);
    let mut remote_keys = HashSet::new();

    match apply_auth(client.get(&endpoint), &cfg).send().await {
        Ok(res) if res.status().is_success() => {
            CONNECTED.store(true, Ordering::Relaxed);
            if let Ok(rows) = res.json::<Vec<StoreRow>>().await {
                let mut hydrated = 0usize;
                for row in rows {
                    if !is_synced_file(&row.key) {
                        continue;
                    }
                    remote_keys.insert(row.key.clone());
                    if let Ok(bytes) = serde_json::to_vec_pretty(&row.value) {
                        let target = data_dir.join(&row.key);
                        if let Err(e) = crate::state::atomic_write_json_local(&target, &bytes) {
                            tracing::warn!("[Supabase] Failed to hydrate {}: {e}", row.key);
                        } else {
                            hydrated += 1;
                        }
                    }
                }
                tracing::info!("[Supabase] Hydrated {hydrated} backend store(s) from cloud.");
            }

            // Seed any local allowlisted files that are not yet in Supabase
            for &file_name in SYNCED_FILES {
                if remote_keys.contains(file_name) {
                    continue;
                }
                let local_path = data_dir.join(file_name);
                if let Ok(bytes) = std::fs::read(&local_path) {
                    if let Err(e) = upsert_key_value(&client, &cfg, file_name, &bytes).await {
                        tracing::warn!("[Supabase] Seed {file_name} skipped: {e}");
                    } else {
                        tracing::info!("[Supabase] Seeded {file_name} to cloud store.");
                    }
                }
            }
        }
        Ok(res) => {
            let status = res.status().as_u16();
            let body = res.text().await.unwrap_or_default();
            tracing::warn!(
                "[Supabase] bds_backend_store not ready (status {status}): {body}. Run migration 20261213_backend_kv_store.sql."
            );
        }
        Err(e) => {
            tracing::warn!("[Supabase] Could not reach Supabase on startup: {e}");
        }
    }

    ensure_storage_bucket(&client, &cfg).await;

    let (tx, mut rx) = mpsc::unbounded_channel::<SyncCmd>();
    let _ = SYNC_TX.set(tx);

    tokio::spawn(async move {
        let mut pending: HashMap<String, Vec<u8>> = HashMap::new();
        loop {
            let Some(cmd) = rx.recv().await else {
                break;
            };
            match cmd {
                SyncCmd::Upsert { key, bytes } => {
                    pending.insert(key, bytes);
                    // Drain any immediately queued updates to coalesce rapid writes
                    while let Ok(next_cmd) = rx.try_recv() {
                        match next_cmd {
                            SyncCmd::Upsert { key: k, bytes: b } => {
                                pending.insert(k, b);
                            }
                            SyncCmd::Flush(ack) => {
                                for (k, b) in pending.drain() {
                                    if let Err(e) = upsert_key_value(&client, &cfg, &k, &b).await {
                                        tracing::warn!("[Supabase] {e}");
                                    }
                                }
                                let _ = ack.send(());
                            }
                        }
                    }
                    for (k, b) in pending.drain() {
                        if let Err(e) = upsert_key_value(&client, &cfg, &k, &b).await {
                            tracing::warn!("[Supabase] {e}");
                        }
                    }
                }
                SyncCmd::Flush(ack) => {
                    for (k, b) in pending.drain() {
                        if let Err(e) = upsert_key_value(&client, &cfg, &k, &b).await {
                            tracing::warn!("[Supabase] {e}");
                        }
                    }
                    let _ = ack.send(());
                }
            }
        }
    });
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
    http_client: &reqwest::Client,
    folder: &str,
    file_name: &str,
    bytes: &[u8],
    mime_type: &str,
) -> Option<String> {
    let cfg = load_config()?;
    let object_path = format!("{folder}/{file_name}");
    let endpoint = format!(
        "{}/storage/v1/object/{}/{}",
        cfg.url, STORAGE_BUCKET, object_path
    );

    let res = apply_auth(http_client.post(&endpoint), &cfg)
        .header("x-upsert", "true")
        .header("Content-Type", mime_type)
        .body(bytes.to_vec())
        .send()
        .await;

    match res {
        Ok(r) if r.status().is_success() => Some(format!(
            "{}/storage/v1/object/public/{}/{}",
            cfg.url, STORAGE_BUCKET, object_path
        )),
        Ok(r) => {
            let status = r.status().as_u16();
            tracing::warn!("[Supabase] Storage upload failed ({status}) for {object_path}");
            None
        }
        Err(e) => {
            tracing::warn!("[Supabase] Storage upload network error for {object_path}: {e}");
            None
        }
    }
}
