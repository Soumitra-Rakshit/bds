use std::collections::HashMap;
use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use axum::body::Bytes;
use axum::extract::{ConnectInfo, State};
use axum::http::header::{CACHE_CONTROL, PRAGMA};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use rand::Rng;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::RwLock;
use url::Url;

use crate::auth::{require_admin_permission, require_any_admin_permission};
use crate::security::{extract_verified_client_ip, is_dev_localhost_exempt, verify_csrf_request};
use crate::state::{atomic_write_json_synced, now_millis, AppState};

const SUBMIT_WINDOW_MS: i64 = 60 * 60 * 1000;
const SUBMIT_MAX_PER_WINDOW: usize = 15;
const MAX_RECORDS: usize = 5000;

fn default_tab_name() -> String {
    "BDS Pre-Registrations".to_string()
}

fn default_true() -> bool {
    true
}

fn generate_hex_secret() -> String {
    let mut rng = rand::thread_rng();
    let bytes: [u8; 16] = rng.r#gen();
    hex::encode(bytes)
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct RegistrationRecord {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub reference_code: String,
    #[serde(default)]
    pub tournament_id: Option<String>,
    #[serde(default)]
    pub tournament_title: Option<String>,
    #[serde(default)]
    pub form_id: Option<String>,
    #[serde(default)]
    pub form_title: Option<String>,
    #[serde(default)]
    pub form_phase: Option<String>,
    #[serde(default)]
    pub team_name: String,
    #[serde(default)]
    pub institution: String,
    #[serde(default)]
    pub division: String,
    #[serde(default)]
    pub team_leader_name: String,
    #[serde(default)]
    pub leader_email: String,
    #[serde(default)]
    pub leader_phone: String,
    #[serde(default)]
    pub speaker_2_name: String,
    #[serde(default)]
    pub speaker_3_name: String,
    #[serde(default)]
    pub adjudicator_name: Option<String>,
    #[serde(default)]
    pub payment_slip_url: Option<String>,
    #[serde(default)]
    pub custom_answers: Option<Value>,
    #[serde(default = "default_status")]
    pub status: String,
    #[serde(default)]
    pub created_at: String,
}

fn default_status() -> String {
    "Pending Verification".to_string()
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TournamentSheetRoute {
    #[serde(default)]
    pub id: String,
    pub tournament_title: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default)]
    pub sheet_url: String,
    #[serde(default)]
    pub webhook_url: String,
    #[serde(default = "default_tab_name")]
    pub sheet_tab_name: String,
    #[serde(default = "generate_hex_secret")]
    pub webhook_secret: String,
    #[serde(default = "default_true")]
    pub auto_create_summary: bool,
    #[serde(default = "default_true")]
    pub sync_status_updates: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FormSheetColumn {
    pub key: String,
    pub label: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FormSheetRoute {
    pub form_id: String,
    #[serde(default)]
    pub form_name: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default)]
    pub spreadsheet_id: String,
    #[serde(default)]
    pub sheet_url: String,
    #[serde(default)]
    pub webhook_url: String,
    #[serde(default = "default_tab_name")]
    pub sheet_tab_name: String,
    #[serde(default = "generate_hex_secret")]
    pub webhook_secret: String,
    #[serde(default = "default_true")]
    pub auto_create_summary: bool,
    #[serde(default = "default_true")]
    pub sync_status_updates: bool,
    #[serde(default)]
    pub columns: Vec<FormSheetColumn>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoogleSheetsConfig {
    #[serde(default)]
    pub enabled: bool,
    #[serde(default)]
    pub sheet_url: String,
    #[serde(default)]
    pub webhook_url: String,
    #[serde(default = "default_tab_name")]
    pub sheet_tab_name: String,
    #[serde(default = "generate_hex_secret")]
    pub webhook_secret: String,
    #[serde(default = "default_true")]
    pub auto_create_summary: bool,
    #[serde(default = "default_true")]
    pub sync_status_updates: bool,
    #[serde(default)]
    pub tournament_routes: Vec<TournamentSheetRoute>,
    #[serde(default)]
    pub form_routes: Vec<FormSheetRoute>,
    #[serde(default)]
    pub last_sync_at: i64,
    #[serde(default)]
    pub last_sync_ok: Option<bool>,
    #[serde(default)]
    pub last_sync_error: Option<String>,
    #[serde(default)]
    pub total_synced: u64,
}

impl Default for GoogleSheetsConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            sheet_url: String::new(),
            webhook_url: String::new(),
            sheet_tab_name: default_tab_name(),
            webhook_secret: generate_hex_secret(),
            auto_create_summary: true,
            sync_status_updates: true,
            tournament_routes: Vec::new(),
            form_routes: Vec::new(),
            last_sync_at: 0,
            last_sync_ok: None,
            last_sync_error: None,
            total_synced: 0,
        }
    }
}

struct ResolvedSheetTarget {
    spreadsheet_id: String,
    webhook_url: String,
    webhook_secret: String,
    sheet_tab_name: String,
    auto_create_summary: bool,
    sync_status_updates: bool,
    columns: Vec<FormSheetColumn>,
}

fn resolve_sheet_target(
    cfg: &GoogleSheetsConfig,
    form_id: Option<&str>,
    tournament_title: Option<&str>,
) -> Option<ResolvedSheetTarget> {
    let fid = form_id.unwrap_or("").trim();
    if !fid.is_empty() {
        if let Some(route) = cfg.form_routes.iter().find(|r| r.form_id.trim() == fid) {
            if !route.enabled || (route.spreadsheet_id.trim().is_empty() && route.webhook_url.trim().is_empty()) {
                return None;
            }
            return Some(ResolvedSheetTarget {
                spreadsheet_id: route.spreadsheet_id.trim().to_string(),
                webhook_url: route.webhook_url.trim().to_string(),
                webhook_secret: route.webhook_secret.clone(),
                sheet_tab_name: route.sheet_tab_name.clone(),
                auto_create_summary: route.auto_create_summary,
                sync_status_updates: route.sync_status_updates,
                columns: route.columns.clone(),
            });
        }
    }

    let title_norm = tournament_title.unwrap_or("").trim().to_lowercase();
    if !title_norm.is_empty() {
        if let Some(route) = cfg
            .tournament_routes
            .iter()
            .find(|r| r.tournament_title.trim().to_lowercase() == title_norm)
        {
            if !route.enabled || route.webhook_url.trim().is_empty() {
                return None;
            }
            return Some(ResolvedSheetTarget {
                spreadsheet_id: String::new(),
                webhook_url: route.webhook_url.trim().to_string(),
                webhook_secret: route.webhook_secret.clone(),
                sheet_tab_name: route.sheet_tab_name.clone(),
                auto_create_summary: route.auto_create_summary,
                sync_status_updates: route.sync_status_updates,
                columns: Vec::new(),
            });
        }
    }

    if !cfg.enabled || cfg.webhook_url.trim().is_empty() {
        return None;
    }
    Some(ResolvedSheetTarget {
        spreadsheet_id: String::new(),
        webhook_url: cfg.webhook_url.trim().to_string(),
        webhook_secret: cfg.webhook_secret.clone(),
        sheet_tab_name: cfg.sheet_tab_name.clone(),
        auto_create_summary: cfg.auto_create_summary,
        sync_status_updates: cfg.sync_status_updates,
        columns: Vec::new(),
    })
}

pub struct RegistrationsState {
    records_path: PathBuf,
    sheets_config_path: PathBuf,
    records: RwLock<Vec<RegistrationRecord>>,
    sheets_config: RwLock<GoogleSheetsConfig>,
    submit_hits: RwLock<HashMap<String, Vec<i64>>>,
    sheets_client: reqwest::Client,
}

impl RegistrationsState {
    pub fn new(data_dir: &Path) -> Self {
        let records_path = data_dir.join("registrations.json");
        let sheets_config_path = data_dir.join("google-sheets-config.json");

        let records = if let Ok(raw) = std::fs::read_to_string(&records_path) {
            serde_json::from_str::<Vec<RegistrationRecord>>(&raw).unwrap_or_default()
        } else {
            Vec::new()
        };

        let mut sheets_config = if let Ok(raw) = std::fs::read_to_string(&sheets_config_path) {
            serde_json::from_str::<GoogleSheetsConfig>(&raw).unwrap_or_default()
        } else {
            GoogleSheetsConfig::default()
        };

        if sheets_config.webhook_secret.trim().is_empty() {
            sheets_config.webhook_secret = generate_hex_secret();
        }
        if sheets_config.sheet_tab_name.trim().is_empty() {
            sheets_config.sheet_tab_name = default_tab_name();
        }

        let sheets_client = reqwest::Client::builder()
            .timeout(Duration::from_secs(20))
            .build()
            .expect("Failed to initialize Google Sheets HTTP client");

        Self {
            records_path,
            sheets_config_path,
            records: RwLock::new(records),
            sheets_config: RwLock::new(sheets_config),
            submit_hits: RwLock::new(HashMap::new()),
            sheets_client,
        }
    }

    pub async fn reload_from_disk(&self) {
        if let Ok(raw) = std::fs::read_to_string(&self.records_path) {
            if let Ok(loaded) = serde_json::from_str::<Vec<RegistrationRecord>>(&raw) {
                let mut guard = self.records.write().await;
                *guard = loaded;
            }
        }
        if let Ok(raw) = std::fs::read_to_string(&self.sheets_config_path) {
            if let Ok(mut loaded) = serde_json::from_str::<GoogleSheetsConfig>(&raw) {
                if loaded.webhook_secret.trim().is_empty() {
                    loaded.webhook_secret = generate_hex_secret();
                }
                if loaded.sheet_tab_name.trim().is_empty() {
                    loaded.sheet_tab_name = default_tab_name();
                }
                let mut guard = self.sheets_config.write().await;
                *guard = loaded;
            }
        }
    }

    async fn persist_records(&self, records: &[RegistrationRecord]) -> Result<(), String> {
        let bytes = serde_json::to_vec_pretty(records).map_err(|e| e.to_string())?;
        atomic_write_json_synced(&self.records_path, &bytes).await
    }

    async fn persist_sheets_config(&self, cfg: &GoogleSheetsConfig) -> Result<(), String> {
        let bytes = serde_json::to_vec_pretty(cfg).map_err(|e| e.to_string())?;
        atomic_write_json_synced(&self.sheets_config_path, &bytes).await
    }
}

fn validate_google_webhook_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }
    let parsed = Url::parse(trimmed)
        .map_err(|_| "Invalid Apps Script Web App URL.".to_string())?;
    if parsed.scheme() != "https" {
        return Err("Apps Script Web App URL must use https://.".to_string());
    }
    let host = parsed.host_str().unwrap_or("").to_lowercase();
    if host != "script.google.com" && host != "script.googleusercontent.com" {
        return Err("Webhook URL must point to script.google.com.".to_string());
    }
    Ok(parsed.to_string())
}

fn validate_google_sheet_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }
    let parsed = Url::parse(trimmed)
        .map_err(|_| "Invalid Google Sheet URL.".to_string())?;
    if parsed.scheme() != "https" {
        return Err("Google Sheet URL must use https://.".to_string());
    }
    let host = parsed.host_str().unwrap_or("").to_lowercase();
    if host != "docs.google.com" {
        return Err("Google Sheet URL must point to docs.google.com.".to_string());
    }
    Ok(parsed.to_string())
}

pub async fn push_to_sheets_url(
    state: &AppState,
    webhook_url: &str,
    payload: Value,
) -> Result<Value, String> {
    let trimmed = webhook_url.trim();
    if trimmed.is_empty() {
        return Err("No Apps Script Web App URL configured.".to_string());
    }
    validate_google_webhook_url(trimmed)?;

    let resp = state
        .registrations_state
        .sheets_client
        .post(trimmed)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Failed to reach Google Sheets Web App: {e}"));

    let result = match resp {
        Ok(r) => {
            let status = r.status();
            let text = r.text().await.unwrap_or_default();
            if !status.is_success() {
                Err(format!("Google Sheets Web App returned HTTP {status}."))
            } else if let Ok(json) = serde_json::from_str::<Value>(&text) {
                if json.get("success").and_then(|v| v.as_bool()) == Some(false) {
                    Err(json
                        .get("error")
                        .and_then(|v| v.as_str())
                        .unwrap_or("Google Sheets script returned an error.")
                        .to_string())
                } else {
                    Ok(json)
                }
            } else {
                Ok(serde_json::json!({ "success": true, "raw": text }))
            }
        }
        Err(e) => Err(e),
    };

    let now = now_millis();
    let mut cfg = state.registrations_state.sheets_config.write().await;
    cfg.last_sync_at = now;
    match &result {
        Ok(val) => {
            cfg.last_sync_ok = Some(true);
            cfg.last_sync_error = None;
            if let Some(added) = val.get("syncedCount").and_then(|v| v.as_u64()) {
                cfg.total_synced += added;
            } else if payload.get("action").and_then(|v| v.as_str()) == Some("append") {
                cfg.total_synced += 1;
            }
        }
        Err(err) => {
            cfg.last_sync_ok = Some(false);
            cfg.last_sync_error = Some(err.clone());
        }
    }
    let _ = state.registrations_state.persist_sheets_config(&cfg).await;

    result
}

pub async fn get_registrations(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    if let Err(resp) = require_admin_permission(&headers, &state, "registrations").await {
        return resp;
    }

    let records = state.registrations_state.records.read().await.clone();
    let mut resp = Json(serde_json::json!({
        "success": true,
        "registrations": records,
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

fn is_valid_email(raw: &str) -> bool {
    let s = raw.trim();
    if s.is_empty() || s.contains(char::is_whitespace) {
        return false;
    }
    let Some((local, domain)) = s.split_once('@') else {
        return false;
    };
    !local.is_empty() && domain.contains('.') && !domain.starts_with('.') && !domain.ends_with('.') && domain.len() >= 3
}

fn is_valid_phone(raw: &str) -> bool {
    let cleaned: String = raw
        .trim()
        .chars()
        .filter(|c| !matches!(c, ' ' | '-' | '(' | ')'))
        .collect();
    if cleaned.is_empty() {
        return false;
    }
    let digits = cleaned.strip_prefix('+').unwrap_or(&cleaned);
    if !(7..=15).contains(&digits.len()) || !digits.chars().all(|c| c.is_ascii_digit()) {
        return false;
    }
    let bd_local = if let Some(rest) = cleaned.strip_prefix("+880") {
        rest
    } else if let Some(rest) = cleaned.strip_prefix("880") {
        rest
    } else {
        digits
    };
    if bd_local.starts_with("01") {
        return bd_local.len() == 11
            && matches!(bd_local.as_bytes().get(2), Some(b'3'..=b'9'));
    }
    true
}

fn is_valid_number(raw: &str) -> bool {
    raw.trim().parse::<f64>().is_ok_and(|n| n.is_finite())
}

fn is_valid_http_url(raw: &str) -> bool {
    Url::parse(raw.trim())
        .is_ok_and(|u| u.scheme() == "http" || u.scheme() == "https")
}

fn is_valid_date(raw: &str) -> bool {
    let s = raw.trim();
    let parts: Vec<&str> = s.split('-').collect();
    parts.len() == 3
        && parts[0].len() == 4
        && parts[1].len() == 2
        && parts[2].len() == 2
        && parts.iter().all(|p| p.chars().all(|c| c.is_ascii_digit()))
}

fn is_valid_time(raw: &str) -> bool {
    let s = raw.trim();
    let parts: Vec<&str> = s.split(':').collect();
    (parts.len() == 2 || parts.len() == 3)
        && parts.iter().all(|p| p.len() == 2 && p.chars().all(|c| c.is_ascii_digit()))
}

fn validate_field_value(field_type: &str, value: &str, label: &str) -> Result<(), String> {
    if value.trim().is_empty() {
        return Ok(());
    }
    let ok = match field_type {
        "email" => is_valid_email(value),
        "tel" => is_valid_phone(value),
        "number" => is_valid_number(value),
        "url" => is_valid_http_url(value),
        "date" => is_valid_date(value),
        "time" => is_valid_time(value),
        _ => true,
    };
    if ok {
        Ok(())
    } else {
        Err(format!("Invalid {field_type} format for \"{label}\"."))
    }
}

pub async fn post_registration(
    State(state): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if body.len() > 64 * 1024 {
        return (
            StatusCode::PAYLOAD_TOO_LARGE,
            Json(serde_json::json!({ "success": false, "error": "Request too large." })),
        )
            .into_response();
    }

    let ip = extract_verified_client_ip(Some(peer), &headers, &state);
    let now = now_millis();
    let mut recent = Vec::new();
    if !is_dev_localhost_exempt(&ip, &state) {
        let hits = state.registrations_state.submit_hits.read().await;
        recent = hits
            .get(&ip)
            .cloned()
            .unwrap_or_default()
            .into_iter()
            .filter(|t| now - *t < SUBMIT_WINDOW_MS)
            .collect();
        if recent.len() >= SUBMIT_MAX_PER_WINDOW {
            return (
                StatusCode::TOO_MANY_REQUESTS,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Too many registration attempts. Please try again later."
                })),
            )
                .into_response();
        }
    }

    let mut record: RegistrationRecord = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid registration payload." })),
            )
                .into_response();
        }
    };

    let has_identifying_field = !record.team_name.trim().is_empty()
        || !record.team_leader_name.trim().is_empty()
        || !record.leader_email.trim().is_empty()
        || !record.leader_phone.trim().is_empty()
        || !record.institution.trim().is_empty();
    let has_custom_answers = record
        .custom_answers
        .as_ref()
        .and_then(|v| v.as_object())
        .is_some_and(|obj| !obj.is_empty());

    if !has_identifying_field && !has_custom_answers {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Please fill in the required registration fields."
            })),
        )
            .into_response();
    }

    if !record.leader_email.trim().is_empty() && !is_valid_email(&record.leader_email) {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Please enter a valid email address."
            })),
        )
            .into_response();
    }
    if !record.leader_phone.trim().is_empty() && !is_valid_phone(&record.leader_phone) {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Please enter a valid phone number."
            })),
        )
            .into_response();
    }

    // Validate dynamic custom_answers against the event's form schema if available
    let cms_snap = state.cms_state.read_store().await;
    if let Some(tournaments) = cms_snap
        .data
        .as_ref()
        .and_then(|d| d.get("tournaments"))
        .and_then(|v| v.as_array())
    {
        let matched = tournaments.iter().find(|t| {
            let id_match = record
                .tournament_id
                .as_deref()
                .is_some_and(|tid| t.get("id").and_then(|v| v.as_str()) == Some(tid));
            let title_match = record.tournament_title.as_deref().is_some_and(|tt| {
                t.get("title")
                    .and_then(|v| v.as_str())
                    .is_some_and(|s| s.eq_ignore_ascii_case(tt.trim()))
            });
            id_match || title_match
        });

        if let Some(tournament) = matched {
            let phase = record
                .form_phase
                .as_deref()
                .or_else(|| tournament.get("activeFormType").and_then(|v| v.as_str()))
                .unwrap_or("pre_registration");
            let form_key = if phase == "slot_confirmation" {
                "slotConfirmationForm"
            } else {
                "preRegForm"
            };
            if let Some(fields) = tournament
                .get(form_key)
                .and_then(|f| f.get("fields"))
                .and_then(|v| v.as_array())
            {
                for f in fields {
                    if f.get("enabled").and_then(|v| v.as_bool()) == Some(false) {
                        continue;
                    }
                    let f_type = f.get("type").and_then(|v| v.as_str()).unwrap_or("text");
                    let f_label = f.get("label").and_then(|v| v.as_str()).unwrap_or("Field");
                    let f_key = f.get("key").and_then(|v| v.as_str()).unwrap_or("");
                    let val_opt = match f_key {
                        "leaderEmail" => Some(record.leader_email.as_str()),
                        "leaderPhone" => Some(record.leader_phone.as_str()),
                        _ => record
                            .custom_answers
                            .as_ref()
                            .and_then(|ca| ca.get(f_label))
                            .and_then(|v| v.as_str()),
                    };
                    if let Some(val) = val_opt {
                        if let Err(msg) = validate_field_value(f_type, val, f_label) {
                            return (
                                StatusCode::BAD_REQUEST,
                                Json(serde_json::json!({ "success": false, "error": msg })),
                            )
                                .into_response();
                        }
                    }
                }
            }
        }
    }

    if let Some(ref raw_slip) = record.payment_slip_url {
        let trimmed = raw_slip.trim();
        if !trimmed.is_empty() {
            let lower = trimmed.to_lowercase();
            let valid_scheme = lower.starts_with("https://")
                || lower.starts_with("http://")
                || trimmed.starts_with("/uploads/");
            if !valid_scheme {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(serde_json::json!({
                        "success": false,
                        "error": "Payment attachment URL must be an https://, http://, or uploaded file link."
                    })),
                )
                    .into_response();
            }
            record.payment_slip_url = Some(trimmed.to_string());
        } else {
            record.payment_slip_url = None;
        }
    }

    fn truncate_chars(s: &str, max: usize) -> String {
        s.trim().chars().take(max).collect()
    }

    record.team_name = truncate_chars(&record.team_name, 160);
    record.institution = truncate_chars(&record.institution, 160);
    record.team_leader_name = truncate_chars(&record.team_leader_name, 160);
    record.speaker_2_name = truncate_chars(&record.speaker_2_name, 160);
    record.speaker_3_name = truncate_chars(&record.speaker_3_name, 160);
    record.leader_email = truncate_chars(&record.leader_email, 160);
    record.leader_phone = truncate_chars(&record.leader_phone, 40);
    record.division = truncate_chars(&record.division, 60);
    record.reference_code = truncate_chars(&record.reference_code, 64);
    record.tournament_title = record.tournament_title.as_deref().map(|s| truncate_chars(s, 160));
    record.form_title = record.form_title.as_deref().map(|s| truncate_chars(s, 160));
    record.adjudicator_name = record.adjudicator_name.as_deref().map(|s| truncate_chars(s, 160));

    {
        let mut rng = rand::thread_rng();
        let suffix: u32 = rng.gen_range(1000..9999);
        record.id = format!("reg-{now}-{suffix}");
    }
    if record.reference_code.trim().is_empty() {
        let mut rng = rand::thread_rng();
        let suffix: u32 = rng.gen_range(1000..9999);
        record.reference_code = format!("BDS-INV26-{suffix}");
    }
    record.created_at = chrono::Utc::now().to_rfc3339();
    record.status = default_status();

    {
        let mut records = state.registrations_state.records.write().await;
        if records.len() >= MAX_RECORDS {
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Registration capacity reached. Please contact the organizers."
                })),
            )
                .into_response();
        }
        records.insert(0, record.clone());
        if let Err(err) = state.registrations_state.persist_records(&records).await {
            tracing::error!("[Registrations] Failed to persist: {err}");
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({ "success": false, "error": "Failed to save registration." })),
            )
                .into_response();
        }
    }

    {
        let mut hits = state.registrations_state.submit_hits.write().await;
        recent.push(now);
        hits.insert(ip, recent);
    }

    // Automatically push to Google Sheets if enabled (per-tournament route or default)
    let cfg = state.registrations_state.sheets_config.read().await.clone();
    if let Some(target) = resolve_sheet_target(
        &cfg,
        record.form_id.as_deref(),
        record.tournament_title.as_deref(),
    ) {
        let state_clone = state.clone();
        let rec_clone = record.clone();
        tokio::spawn(async move {
            if !target.spreadsheet_id.is_empty() {
                if let Err(e) = crate::google_oauth::append_record_via_api(
                    &state_clone,
                    &target.spreadsheet_id,
                    &target.sheet_tab_name,
                    &target.columns,
                    &rec_clone,
                )
                .await
                {
                    tracing::warn!("[GoogleSheetsAPI] Auto-append failed: {e}");
                }
            } else {
                let mut safe_rec = rec_clone.clone();
                let esc_cell = |s: &str| -> String {
                    let t = s.trim_start();
                    if t.starts_with('=')
                        || t.starts_with('+')
                        || t.starts_with('-')
                        || t.starts_with('@')
                        || s.starts_with('\t')
                        || s.starts_with('\r')
                    {
                        format!("'{s}")
                    } else {
                        s.to_string()
                    }
                };
                safe_rec.team_name = esc_cell(&safe_rec.team_name);
                safe_rec.institution = esc_cell(&safe_rec.institution);
                safe_rec.division = esc_cell(&safe_rec.division);
                safe_rec.team_leader_name = esc_cell(&safe_rec.team_leader_name);
                safe_rec.leader_email = esc_cell(&safe_rec.leader_email);
                safe_rec.leader_phone = esc_cell(&safe_rec.leader_phone);
                safe_rec.speaker_2_name = esc_cell(&safe_rec.speaker_2_name);
                safe_rec.speaker_3_name = esc_cell(&safe_rec.speaker_3_name);
                if let Some(ref adj) = safe_rec.adjudicator_name {
                    safe_rec.adjudicator_name = Some(esc_cell(adj));
                }
                if let Some(Value::Object(ref mut map)) = safe_rec.custom_answers {
                    for val in map.values_mut() {
                        if let Value::String(s) = val {
                            *s = esc_cell(s);
                        }
                    }
                }
                let payload = serde_json::json!({
                    "action": "append",
                    "secret": target.webhook_secret,
                    "sheetTabName": target.sheet_tab_name,
                    "autoCreateSummary": target.auto_create_summary,
                    "columns": target.columns,
                    "record": safe_rec,
                });
                if let Err(e) = push_to_sheets_url(&state_clone, &target.webhook_url, payload).await {
                    tracing::warn!("[GoogleSheets] Auto-append failed: {e}");
                }
            }
        });
    }

    Json(serde_json::json!({
        "success": true,
        "refCode": record.reference_code,
        "record": record,
    }))
    .into_response()
}

#[derive(Debug, Deserialize)]
struct PatchRegistrationReq {
    #[serde(default)]
    id: Option<String>,
    #[serde(default)]
    status: Option<String>,
    #[serde(default)]
    action: Option<String>,
    #[serde(default)]
    record: Option<RegistrationRecord>,
}

pub async fn patch_registration(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if let Err(resp) = require_admin_permission(&headers, &state, "registrations").await {
        return resp;
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: PatchRegistrationReq = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid request." })),
            )
                .into_response();
        }
    };

    if req.action.as_deref() == Some("restore") {
        let Some(mut restored) = req.record else {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Restored registration payload is required." })),
            )
                .into_response();
        };
        if restored.id.trim().is_empty() {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Restored registration must include an id." })),
            )
                .into_response();
        }
        if restored.status.trim().is_empty() {
            restored.status = default_status();
        }
        let mut records = state.registrations_state.records.write().await;
        records.retain(|r| r.id != restored.id && (restored.reference_code.is_empty() || r.reference_code != restored.reference_code));
        records.insert(0, restored.clone());
        if let Err(err) = state.registrations_state.persist_records(&records).await {
            tracing::error!("[Registrations] Failed to persist restored record: {err}");
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({ "success": false, "error": "Failed to restore registration." })),
            )
                .into_response();
        }
        crate::audit::record_admin_action(
            &state,
            &headers,
            "RESTORE",
            "Pre-Registrations",
            format!("Restored delegation \"{}\" ({})", restored.team_name, restored.reference_code),
            Some(restored.id.clone()),
        )
        .await;
        return Json(serde_json::json!({
            "success": true,
            "record": restored,
        }))
        .into_response();
    }

    let (Some(req_id), Some(req_status)) = (
        req.id.filter(|s| !s.trim().is_empty()),
        req.status.filter(|s| !s.trim().is_empty()),
    ) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "Registration ID and status are required." })),
        )
            .into_response();
    };

    if !matches!(
        req_status.as_str(),
        "Pending Verification" | "Confirmed" | "Waitlisted" | "Rejected"
    ) {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "Invalid registration status." })),
        )
            .into_response();
    }

    let updated = {
        let mut records = state.registrations_state.records.write().await;
        let Some(rec) = records.iter_mut().find(|r| r.id == req_id) else {
            return (
                StatusCode::NOT_FOUND,
                Json(serde_json::json!({ "success": false, "error": "Registration not found." })),
            )
                .into_response();
        };
        rec.status = req_status.clone();
        let cloned = rec.clone();
        if let Err(err) = state.registrations_state.persist_records(&records).await {
            tracing::error!("[Registrations] Failed to persist status update: {err}");
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({ "success": false, "error": "Failed to update registration." })),
            )
                .into_response();
        }
        cloned
    };

    let cfg = state.registrations_state.sheets_config.read().await.clone();
    if let Some(target) = resolve_sheet_target(
        &cfg,
        updated.form_id.as_deref(),
        updated.tournament_title.as_deref(),
    ) {
        if target.sync_status_updates {
            let state_clone = state.clone();
            let ref_code = updated.reference_code.clone();
            let status = updated.status.clone();
            tokio::spawn(async move {
                if !target.spreadsheet_id.is_empty() {
                    if let Err(e) = crate::google_oauth::update_status_via_api(
                        &state_clone,
                        &target.spreadsheet_id,
                        &target.sheet_tab_name,
                        &target.columns,
                        &ref_code,
                        &status,
                    )
                    .await
                    {
                        tracing::warn!("[GoogleSheetsAPI] Status update failed: {e}");
                    }
                } else {
                    let payload = serde_json::json!({
                        "action": "updateStatus",
                        "secret": target.webhook_secret,
                        "sheetTabName": target.sheet_tab_name,
                        "columns": target.columns,
                        "referenceCode": ref_code,
                        "status": status,
                    });
                    if let Err(e) = push_to_sheets_url(&state_clone, &target.webhook_url, payload).await {
                        tracing::warn!("[GoogleSheets] Status update failed: {e}");
                    }
                }
            });
        }
    }

    crate::audit::record_admin_action(
        &state,
        &headers,
        "STATUS",
        "Pre-Registrations",
        format!(
            "Updated \"{}\" ({}) -> {}",
            updated.team_name, updated.reference_code, updated.status
        ),
        Some(updated.id.clone()),
    )
    .await;

    Json(serde_json::json!({
        "success": true,
        "record": updated,
    }))
    .into_response()
}

#[derive(Debug, Deserialize)]
struct DeleteRegistrationReq {
    id: String,
}

pub async fn delete_registration(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if let Err(resp) = require_admin_permission(&headers, &state, "registrations").await {
        return resp;
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: DeleteRegistrationReq = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid request." })),
            )
                .into_response();
        }
    };

    let mut records = state.registrations_state.records.write().await;
    let removed_info = records
        .iter()
        .find(|r| r.id == req.id)
        .map(|r| format!("{} ({})", r.team_name, r.reference_code));
    let before = records.len();
    records.retain(|r| r.id != req.id);
    if records.len() < before {
        let _ = state.registrations_state.persist_records(&records).await;
    }
    drop(records);

    if let Some(info) = removed_info {
        crate::audit::record_admin_action(
            &state,
            &headers,
            "TRASH",
            "Pre-Registrations",
            format!("Moved pre-registration {info} to Trash"),
            Some(req.id),
        )
        .await;
    }

    Json(serde_json::json!({ "success": true })).into_response()
}

pub async fn get_sheets_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    if let Err(resp) =
        require_any_admin_permission(&headers, &state, &["registrations", "forms", "settings"])
            .await
    {
        return resp;
    }

    let cfg = state.registrations_state.sheets_config.read().await.clone();
    Json(serde_json::json!({
        "success": true,
        "config": cfg,
    }))
    .into_response()
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateSheetsConfigReq {
    enabled: Option<bool>,
    sheet_url: Option<String>,
    webhook_url: Option<String>,
    sheet_tab_name: Option<String>,
    webhook_secret: Option<String>,
    auto_create_summary: Option<bool>,
    sync_status_updates: Option<bool>,
    tournament_routes: Option<Vec<TournamentSheetRoute>>,
    form_routes: Option<Vec<FormSheetRoute>>,
    upsert_form_route: Option<FormSheetRoute>,
    remove_form_route_id: Option<String>,
}

pub async fn put_sheets_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if let Err(resp) =
        require_any_admin_permission(&headers, &state, &["registrations", "forms", "settings"])
            .await
    {
        return resp;
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: UpdateSheetsConfigReq = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid configuration payload." })),
            )
                .into_response();
        }
    };

    let validated_sheet_url = if let Some(ref u) = req.sheet_url {
        match validate_google_sheet_url(u) {
            Ok(v) => Some(v),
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

    let validated_webhook_url = if let Some(ref u) = req.webhook_url {
        match validate_google_webhook_url(u) {
            Ok(v) => Some(v),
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

    let updated = {
        let mut cfg = state.registrations_state.sheets_config.write().await;
        if let Some(v) = req.enabled {
            cfg.enabled = v;
        }
        if let Some(u) = validated_sheet_url {
            cfg.sheet_url = u;
        }
        if let Some(u) = validated_webhook_url {
            cfg.webhook_url = u;
        }
        if let Some(t) = req.sheet_tab_name {
            let trimmed = t.trim().to_string();
            if !trimmed.is_empty() {
                cfg.sheet_tab_name = trimmed;
            }
        }
        if let Some(s) = req.webhook_secret {
            let trimmed = s.trim().to_string();
            if !trimmed.is_empty() {
                cfg.webhook_secret = trimmed;
            }
        }
        if let Some(v) = req.auto_create_summary {
            cfg.auto_create_summary = v;
        }
        if let Some(v) = req.sync_status_updates {
            cfg.sync_status_updates = v;
        }
        if let Some(mut routes) = req.tournament_routes {
            for r in &mut routes {
                r.tournament_title = r.tournament_title.trim().to_string();
                if r.id.trim().is_empty() {
                    r.id = format!("route-{}", generate_hex_secret());
                }
                if r.sheet_tab_name.trim().is_empty() {
                    r.sheet_tab_name = default_tab_name();
                }
                if r.webhook_secret.trim().is_empty() {
                    r.webhook_secret = generate_hex_secret();
                }
                r.sheet_url = match validate_google_sheet_url(&r.sheet_url) {
                    Ok(u) => u,
                    Err(msg) => {
                        return (
                            StatusCode::BAD_REQUEST,
                            Json(serde_json::json!({ "success": false, "error": msg })),
                        )
                            .into_response();
                    }
                };
                r.webhook_url = match validate_google_webhook_url(&r.webhook_url) {
                    Ok(u) => u,
                    Err(msg) => {
                        return (
                            StatusCode::BAD_REQUEST,
                            Json(serde_json::json!({ "success": false, "error": msg })),
                        )
                            .into_response();
                    }
                };
            }
            cfg.tournament_routes = routes;
        }

        if let Some(routes) = req.form_routes {
            cfg.form_routes = routes;
        }
        if let Some(mut fr) = req.upsert_form_route {
            fr.form_id = fr.form_id.trim().to_string();
            fr.form_name = fr.form_name.trim().to_string();
            if fr.sheet_tab_name.trim().is_empty() {
                fr.sheet_tab_name = if fr.form_name.is_empty() {
                    default_tab_name()
                } else {
                    fr.form_name.chars().take(60).collect()
                };
            }
            if fr.webhook_secret.trim().is_empty() {
                fr.webhook_secret = generate_hex_secret();
            }
            fr.sheet_url = match validate_google_sheet_url(&fr.sheet_url) {
                Ok(u) => u,
                Err(msg) => {
                    return (
                        StatusCode::BAD_REQUEST,
                        Json(serde_json::json!({ "success": false, "error": msg })),
                    )
                        .into_response();
                }
            };
            fr.webhook_url = match validate_google_webhook_url(&fr.webhook_url) {
                Ok(u) => u,
                Err(msg) => {
                    return (
                        StatusCode::BAD_REQUEST,
                        Json(serde_json::json!({ "success": false, "error": msg })),
                    )
                        .into_response();
                }
            };
            if let Some(existing) = cfg.form_routes.iter_mut().find(|r| r.form_id == fr.form_id) {
                *existing = fr;
            } else {
                cfg.form_routes.push(fr);
            }
        }
        if let Some(rem_id) = req.remove_form_route_id {
            let trimmed = rem_id.trim();
            cfg.form_routes.retain(|r| r.form_id != trimmed);
        }

        if let Err(err) = state.registrations_state.persist_sheets_config(&cfg).await {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({ "success": false, "error": err })),
            )
                .into_response();
        }
        cfg.clone()
    };

    Json(serde_json::json!({
        "success": true,
        "config": updated,
    }))
    .into_response()
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RouteActionReq {
    route_id: Option<String>,
    form_id: Option<String>,
}

pub async fn test_sheets_connection(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if let Err(resp) =
        require_any_admin_permission(&headers, &state, &["registrations", "forms", "settings"])
            .await
    {
        return resp;
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: RouteActionReq = serde_json::from_slice(&body).unwrap_or_default();
    let cfg = state.registrations_state.sheets_config.read().await.clone();

    let (webhook_url, secret, tab_name, auto_summary, columns) = if let Some(ref fid) = req.form_id {
        if let Some(route) = cfg.form_routes.iter().find(|r| &r.form_id == fid) {
            (
                route.webhook_url.clone(),
                route.webhook_secret.clone(),
                route.sheet_tab_name.clone(),
                route.auto_create_summary,
                route.columns.clone(),
            )
        } else {
            return (
                StatusCode::NOT_FOUND,
                Json(serde_json::json!({ "success": false, "error": "Form sheet route not found." })),
            )
                .into_response();
        }
    } else if let Some(ref rid) = req.route_id {
        if let Some(route) = cfg.tournament_routes.iter().find(|r| &r.id == rid) {
            (
                route.webhook_url.clone(),
                route.webhook_secret.clone(),
                route.sheet_tab_name.clone(),
                route.auto_create_summary,
                Vec::new(),
            )
        } else {
            return (
                StatusCode::NOT_FOUND,
                Json(serde_json::json!({ "success": false, "error": "Tournament route not found." })),
            )
                .into_response();
        }
    } else {
        (
            cfg.webhook_url.clone(),
            cfg.webhook_secret.clone(),
            cfg.sheet_tab_name.clone(),
            cfg.auto_create_summary,
            Vec::new(),
        )
    };

    let payload = serde_json::json!({
        "action": "ping",
        "secret": secret,
        "sheetTabName": tab_name,
        "autoCreateSummary": auto_summary,
        "columns": columns,
    });

    match push_to_sheets_url(&state, &webhook_url, payload).await {
        Ok(res) => {
            let updated_cfg = state.registrations_state.sheets_config.read().await.clone();
            Json(serde_json::json!({
                "success": true,
                "message": "Connected to Google Sheets and formatted response tab.",
                "result": res,
                "config": updated_cfg,
            }))
            .into_response()
        }
        Err(err) => {
            let updated_cfg = state.registrations_state.sheets_config.read().await.clone();
            (
                StatusCode::BAD_GATEWAY,
                Json(serde_json::json!({
                    "success": false,
                    "error": err,
                    "config": updated_cfg,
                })),
            )
                .into_response()
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AutoCreateSheetReq {
    form_id: String,
    #[serde(default)]
    form_name: String,
    #[serde(default)]
    sheet_tab_name: String,
    #[serde(default = "default_true")]
    auto_create_summary: bool,
    #[serde(default)]
    columns: Vec<FormSheetColumn>,
}

pub async fn auto_create_form_sheet(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if let Err(resp) =
        require_any_admin_permission(&headers, &state, &["registrations", "forms", "settings"])
            .await
    {
        return resp;
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: AutoCreateSheetReq = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid request payload." })),
            )
                .into_response();
        }
    };

    let fid = req.form_id.trim().to_string();
    if fid.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "formId is required." })),
        )
            .into_response();
    }

    let tab_name = if req.sheet_tab_name.trim().is_empty() {
        if req.form_name.trim().is_empty() {
            "Form Responses".to_string()
        } else {
            req.form_name.trim().to_string()
        }
    } else {
        req.sheet_tab_name.trim().to_string()
    };

    let (spreadsheet_id, sheet_url) = match crate::google_oauth::create_and_format_form_sheet(
        &state,
        &req.form_name,
        &tab_name,
        req.auto_create_summary,
        &req.columns,
    )
    .await
    {
        Ok(res) => res,
        Err(err) => {
            return (
                StatusCode::BAD_GATEWAY,
                Json(serde_json::json!({ "success": false, "error": err })),
            )
                .into_response();
        }
    };

    let mut cfg = state.registrations_state.sheets_config.write().await;
    cfg.form_routes.retain(|r| r.form_id.trim() != fid);
    cfg.form_routes.push(FormSheetRoute {
        form_id: fid,
        form_name: req.form_name.clone(),
        enabled: true,
        spreadsheet_id: spreadsheet_id.clone(),
        sheet_url: sheet_url.clone(),
        webhook_url: String::new(),
        sheet_tab_name: tab_name.clone(),
        webhook_secret: generate_hex_secret(),
        auto_create_summary: req.auto_create_summary,
        sync_status_updates: true,
        columns: req.columns,
    });
    if let Err(err) = state.registrations_state.persist_sheets_config(&cfg).await {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "success": false, "error": format!("Sheet created, but failed to save route: {err}") })),
        )
            .into_response();
    }

    Json(serde_json::json!({
        "success": true,
        "spreadsheetId": spreadsheet_id,
        "sheetUrl": sheet_url,
        "sheetTabName": tab_name,
        "config": cfg.clone(),
    }))
    .into_response()
}

pub async fn sync_all_to_sheets(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if let Err(resp) =
        require_any_admin_permission(&headers, &state, &["registrations", "forms", "settings"])
            .await
    {
        return resp;
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: RouteActionReq = serde_json::from_slice(&body).unwrap_or_default();
    let cfg = state.registrations_state.sheets_config.read().await.clone();
    let all_records = state.registrations_state.records.read().await.clone();

    if let Some(ref fid) = req.form_id {
        if let Some(route) = cfg.form_routes.iter().find(|r| &r.form_id == fid) {
            if !route.spreadsheet_id.trim().is_empty() {
                let filtered: Vec<RegistrationRecord> = all_records
                    .into_iter()
                    .filter(|r| r.form_id.as_deref().unwrap_or("").trim() == fid.trim())
                    .collect();
                match crate::google_oauth::sync_all_records_via_api(
                    &state,
                    &route.spreadsheet_id,
                    &route.sheet_tab_name,
                    &route.columns,
                    &filtered,
                )
                .await
                {
                    Ok(added) => {
                        let updated_cfg = state.registrations_state.sheets_config.read().await.clone();
                        return Json(serde_json::json!({
                            "success": true,
                            "syncedCount": added,
                            "config": updated_cfg,
                        }))
                        .into_response();
                    }
                    Err(err) => {
                        return (
                            StatusCode::BAD_GATEWAY,
                            Json(serde_json::json!({ "success": false, "error": err })),
                        )
                            .into_response();
                    }
                }
            }
        }
    }

    let (webhook_url, secret, tab_name, auto_summary, columns, records) = if let Some(ref fid) = req.form_id {
        if let Some(route) = cfg.form_routes.iter().find(|r| &r.form_id == fid) {
            let filtered: Vec<RegistrationRecord> = all_records
                .into_iter()
                .filter(|r| r.form_id.as_deref().unwrap_or("").trim() == fid.trim())
                .collect();
            (
                route.webhook_url.clone(),
                route.webhook_secret.clone(),
                route.sheet_tab_name.clone(),
                route.auto_create_summary,
                route.columns.clone(),
                filtered,
            )
        } else {
            return (
                StatusCode::NOT_FOUND,
                Json(serde_json::json!({ "success": false, "error": "Form sheet route not found." })),
            )
                .into_response();
        }
    } else if let Some(ref rid) = req.route_id {
        if let Some(route) = cfg.tournament_routes.iter().find(|r| &r.id == rid) {
            let target_title = route.tournament_title.trim().to_lowercase();
            let filtered: Vec<RegistrationRecord> = all_records
                .into_iter()
                .filter(|r| {
                    r.tournament_title
                        .as_deref()
                        .unwrap_or("")
                        .trim()
                        .to_lowercase()
                        == target_title
                })
                .collect();
            (
                route.webhook_url.clone(),
                route.webhook_secret.clone(),
                route.sheet_tab_name.clone(),
                route.auto_create_summary,
                Vec::new(),
                filtered,
            )
        } else {
            return (
                StatusCode::NOT_FOUND,
                Json(serde_json::json!({ "success": false, "error": "Tournament route not found." })),
            )
                .into_response();
        }
    } else {
        (
            cfg.webhook_url.clone(),
            cfg.webhook_secret.clone(),
            cfg.sheet_tab_name.clone(),
            cfg.auto_create_summary,
            Vec::new(),
            all_records,
        )
    };

    let count = records.len();
    let payload = serde_json::json!({
        "action": "syncAll",
        "secret": secret,
        "sheetTabName": tab_name,
        "autoCreateSummary": auto_summary,
        "columns": columns,
        "records": records,
    });

    match push_to_sheets_url(&state, &webhook_url, payload).await {
        Ok(res) => {
            let updated_cfg = state.registrations_state.sheets_config.read().await.clone();
            Json(serde_json::json!({
                "success": true,
                "syncedCount": count,
                "result": res,
                "config": updated_cfg,
            }))
            .into_response()
        }
        Err(err) => {
            let updated_cfg = state.registrations_state.sheets_config.read().await.clone();
            (
                StatusCode::BAD_GATEWAY,
                Json(serde_json::json!({
                    "success": false,
                    "error": err,
                    "config": updated_cfg,
                })),
            )
                .into_response()
        }
    }
}
