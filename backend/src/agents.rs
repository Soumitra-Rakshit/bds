use std::path::{Path, PathBuf};
use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::{Deserialize, Serialize};
use tokio::sync::RwLock;
use url::Url;

use crate::auth::is_admin_request_async;
use crate::security::verify_csrf_request;
use crate::state::{atomic_write_json_synced, now_millis, AppState};

const DEFAULT_CALENDAR_POST_URL: &str = "https://www.facebook.com/share/p/192DGXpdVi/";
const DEFAULT_SYNC_INTERVAL_HOURS: u64 = 48;

fn default_true() -> bool {
    true
}

fn default_post_url() -> String {
    std::env::var("BDS_FB_CALENDAR_POST_URL")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| DEFAULT_CALENDAR_POST_URL.to_string())
}

fn default_interval_hours() -> u64 {
    std::env::var("BDS_FB_CALENDAR_SYNC_HOURS")
        .ok()
        .and_then(|s| s.trim().parse::<u64>().ok())
        .unwrap_or(DEFAULT_SYNC_INTERVAL_HOURS)
        .clamp(1, 168)
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentsConfig {
    #[serde(default = "default_true")]
    pub fb_calendar_sync_enabled: bool,
    #[serde(default = "default_post_url")]
    pub fb_calendar_post_url: String,
    #[serde(default = "default_interval_hours")]
    pub fb_calendar_sync_interval_hours: u64,
    #[serde(default = "default_true")]
    pub fb_calendar_dedup_on_startup: bool,
    #[serde(default = "default_true")]
    pub fb_preview_enabled: bool,
    #[serde(default = "default_true")]
    pub ai_submission_verifier_enabled: bool,
    #[serde(default = "default_true")]
    pub auto_trash_purger_enabled: bool,
    #[serde(default)]
    pub updated_at: i64,
}

impl Default for AgentsConfig {
    fn default() -> Self {
        Self {
            fb_calendar_sync_enabled: true,
            fb_calendar_post_url: default_post_url(),
            fb_calendar_sync_interval_hours: default_interval_hours(),
            fb_calendar_dedup_on_startup: true,
            fb_preview_enabled: true,
            ai_submission_verifier_enabled: true,
            auto_trash_purger_enabled: true,
            updated_at: 0,
        }
    }
}

pub struct AgentsState {
    file_path: PathBuf,
    config: RwLock<AgentsConfig>,
}

impl AgentsState {
    pub fn new(data_dir: &Path) -> Self {
        let file_path = data_dir.join("agents-config.json");
        let mut config = if let Ok(raw) = std::fs::read_to_string(&file_path) {
            serde_json::from_str::<AgentsConfig>(&raw).unwrap_or_default()
        } else {
            AgentsConfig::default()
        };
        config.fb_calendar_sync_interval_hours =
            config.fb_calendar_sync_interval_hours.clamp(1, 168);

        Self {
            file_path,
            config: RwLock::new(config),
        }
    }

    pub async fn reload_from_disk(&self) {
        if let Ok(raw) = std::fs::read_to_string(&self.file_path) {
            if let Ok(mut loaded) = serde_json::from_str::<AgentsConfig>(&raw) {
                loaded.fb_calendar_sync_interval_hours =
                    loaded.fb_calendar_sync_interval_hours.clamp(1, 168);
                let mut guard = self.config.write().await;
                *guard = loaded;
            }
        }
    }

    pub async fn get(&self) -> AgentsConfig {
        self.config.read().await.clone()
    }
}

pub fn validate_fb_post_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }
    if trimmed.len() > 500 {
        return Err("Facebook post URL is too long (max 500 characters).".to_string());
    }
    let normalized = if trimmed.starts_with("facebook.com/")
        || trimmed.starts_with("www.facebook.com/")
        || trimmed.starts_with("m.facebook.com/")
        || trimmed.starts_with("web.facebook.com/")
        || trimmed.starts_with("fb.me/")
    {
        format!("https://{trimmed}")
    } else {
        trimmed.to_string()
    };

    let parsed = Url::parse(&normalized)
        .map_err(|_| "Please enter a valid Facebook post URL (https://www.facebook.com/...).".to_string())?;
    if parsed.scheme() != "https" {
        return Err("Facebook post URL must use https://.".to_string());
    }
    let host = parsed.host_str().unwrap_or("").to_lowercase();
    let allowed = host == "facebook.com" || host.ends_with(".facebook.com") || host == "fb.me";
    if !allowed {
        return Err("URL must point to facebook.com or fb.me.".to_string());
    }
    Ok(parsed.to_string())
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAgentsConfigReq {
    pub fb_calendar_sync_enabled: Option<bool>,
    pub fb_calendar_post_url: Option<String>,
    pub fb_calendar_sync_interval_hours: Option<u64>,
    pub fb_calendar_dedup_on_startup: Option<bool>,
    pub fb_preview_enabled: Option<bool>,
    pub ai_submission_verifier_enabled: Option<bool>,
    pub auto_trash_purger_enabled: Option<bool>,
}

pub async fn get_agents_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    if !is_admin_request_async(&headers, &state).await {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    }

    let cfg = state.agents_state.get().await;
    let sync_status = state.fb_calendar_sync.get_status().await;

    Json(serde_json::json!({
        "success": true,
        "config": cfg,
        "calendarSyncStatus": sync_status,
    }))
    .into_response()
}

pub async fn put_agents_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if !is_admin_request_async(&headers, &state).await {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }
    if body.len() > 8 * 1024 {
        return (
            StatusCode::PAYLOAD_TOO_LARGE,
            Json(serde_json::json!({ "success": false, "error": "Request too large." })),
        )
            .into_response();
    }

    let req: UpdateAgentsConfigReq = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid configuration payload." })),
            )
                .into_response();
        }
    };

    let validated_url = if let Some(ref raw_url) = req.fb_calendar_post_url {
        match validate_fb_post_url(raw_url) {
            Ok(u) => Some(u),
            Err(msg) => {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(serde_json::json!({ "success": false, "error": msg })),
                )
                    .into_response();
            }
        }
    } else {
        None
    };

    let (updated_cfg, cfg_bytes) = {
        let mut cfg = state.agents_state.config.write().await;
        if let Some(v) = req.fb_calendar_sync_enabled {
            cfg.fb_calendar_sync_enabled = v;
        }
        if let Some(u) = validated_url {
            cfg.fb_calendar_post_url = u;
        }
        if let Some(h) = req.fb_calendar_sync_interval_hours {
            cfg.fb_calendar_sync_interval_hours = h.clamp(1, 168);
        }
        if let Some(v) = req.fb_calendar_dedup_on_startup {
            cfg.fb_calendar_dedup_on_startup = v;
        }
        if let Some(v) = req.fb_preview_enabled {
            cfg.fb_preview_enabled = v;
        }
        if let Some(v) = req.ai_submission_verifier_enabled {
            cfg.ai_submission_verifier_enabled = v;
        }
        if let Some(v) = req.auto_trash_purger_enabled {
            cfg.auto_trash_purger_enabled = v;
        }
        cfg.updated_at = now_millis();

        let bytes = serde_json::to_vec_pretty(&*cfg).unwrap_or_default();
        (cfg.clone(), bytes)
    };

    if !cfg_bytes.is_empty() {
        if let Err(err) = atomic_write_json_synced(&state.agents_state.file_path, &cfg_bytes).await {
            tracing::error!("[AgentsConfig] Failed to persist config: {err}");
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(serde_json::json!({ "success": false, "error": "Cloud database sync failed. Please retry." })),
            )
                .into_response();
        }
    }

    state
        .fb_calendar_sync
        .update_settings(
            updated_cfg.fb_calendar_post_url.clone(),
            updated_cfg.fb_calendar_sync_interval_hours,
        )
        .await;

    crate::audit::record_admin_action(
        &state,
        &headers,
        "CONFIG",
        "Agents & AI",
        format!(
            "Updated automation settings (FB sync: {}, Verifier: {}, Auto-Purge: {})",
            updated_cfg.fb_calendar_sync_enabled,
            updated_cfg.ai_submission_verifier_enabled,
            updated_cfg.auto_trash_purger_enabled
        ),
        None,
    )
    .await;

    let sync_status = state.fb_calendar_sync.get_status().await;

    Json(serde_json::json!({
        "success": true,
        "config": updated_cfg,
        "calendarSyncStatus": sync_status,
    }))
    .into_response()
}
