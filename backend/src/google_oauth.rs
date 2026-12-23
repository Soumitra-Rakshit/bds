use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use axum::extract::{Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Redirect, Response};
use axum::Json;
use rand::Rng;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tokio::sync::RwLock;

use crate::auth::require_any_admin_permission;
use crate::registrations::{FormSheetColumn, RegistrationRecord};
use crate::security::verify_csrf_request;
use crate::state::{atomic_write_json_synced, now_millis, AppState};

const OAUTH_STATE_TTL_MS: i64 = 10 * 60 * 1000;
const GOOGLE_SCOPES: &str = "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile";

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoogleOAuthTokens {
    #[serde(default)]
    pub connected: bool,
    #[serde(default)]
    pub email: Option<String>,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub refresh_token: String,
    #[serde(default)]
    pub access_token: String,
    #[serde(default)]
    pub expires_at_ms: i64,
    #[serde(default)]
    pub connected_at: i64,
}

#[derive(Clone, Debug)]
struct PendingOAuthState {
    redirect_uri: String,
    return_origin: String,
    expires_at_ms: i64,
}

pub struct GoogleOAuthState {
    tokens_path: PathBuf,
    tokens: RwLock<GoogleOAuthTokens>,
    pending_states: RwLock<HashMap<String, PendingOAuthState>>,
    http: reqwest::Client,
}

impl GoogleOAuthState {
    pub fn new(data_dir: &Path) -> Self {
        let tokens_path = data_dir.join("google-oauth.json");
        let initial = std::fs::read_to_string(&tokens_path)
            .ok()
            .and_then(|raw| serde_json::from_str::<GoogleOAuthTokens>(&raw).ok())
            .unwrap_or_default();

        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(25))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());

        Self {
            tokens_path,
            tokens: RwLock::new(initial),
            pending_states: RwLock::new(HashMap::new()),
            http,
        }
    }

    pub async fn reload_from_disk(&self) {
        if let Ok(raw) = std::fs::read_to_string(&self.tokens_path) {
            if let Ok(loaded) = serde_json::from_str::<GoogleOAuthTokens>(&raw) {
                let mut guard = self.tokens.write().await;
                *guard = loaded;
            }
        }
    }

    async fn persist(&self, tokens: &GoogleOAuthTokens) -> Result<(), String> {
        let bytes = serde_json::to_vec_pretty(tokens).map_err(|e| e.to_string())?;
        atomic_write_json_synced(&self.tokens_path, &bytes).await
    }

    pub async fn is_connected(&self) -> bool {
        let guard = self.tokens.read().await;
        guard.connected && !guard.refresh_token.trim().is_empty()
    }

    pub async fn get_valid_access_token(&self) -> Result<String, String> {
        let (connected, refresh_token, access_token, expires_at_ms) = {
            let guard = self.tokens.read().await;
            (
                guard.connected,
                guard.refresh_token.clone(),
                guard.access_token.clone(),
                guard.expires_at_ms,
            )
        };

        if !connected || refresh_token.trim().is_empty() {
            return Err("Google account is not connected. Sign in on the Automation page first.".to_string());
        }

        let now = now_millis();
        if !access_token.trim().is_empty() && expires_at_ms > now + 60_000 {
            return Ok(access_token);
        }

        let (client_id, client_secret) = oauth_client_credentials()
            .ok_or_else(|| "Google OAuth is not configured on the backend.".to_string())?;

        let params = [
            ("client_id", client_id.as_str()),
            ("client_secret", client_secret.as_str()),
            ("refresh_token", refresh_token.as_str()),
            ("grant_type", "refresh_token"),
        ];

        let resp = self
            .http
            .post("https://oauth2.googleapis.com/token")
            .form(&params)
            .send()
            .await
            .map_err(|e| format!("Failed to refresh Google access token: {e}"))?;

        let status = resp.status();
        let body: Value = resp
            .json()
            .await
            .map_err(|e| format!("Invalid token refresh response: {e}"))?;

        if !status.is_success() {
            let desc = body
                .get("error_description")
                .or_else(|| body.get("error"))
                .and_then(|v| v.as_str())
                .unwrap_or("Token refresh failed");
            return Err(format!("Google token refresh failed: {desc}"));
        }

        let new_access = body
            .get("access_token")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        if new_access.is_empty() {
            return Err("Google did not return an access token.".to_string());
        }
        let expires_in = body
            .get("expires_in")
            .and_then(|v| v.as_i64())
            .unwrap_or(3600);
        let new_refresh = body
            .get("refresh_token")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        let mut guard = self.tokens.write().await;
        guard.access_token = new_access.clone();
        guard.expires_at_ms = now + expires_in * 1000;
        if let Some(rt) = new_refresh {
            if !rt.trim().is_empty() {
                guard.refresh_token = rt;
            }
        }
        let snapshot = guard.clone();
        drop(guard);
        let _ = self.persist(&snapshot).await;

        Ok(new_access)
    }
}

fn oauth_client_credentials() -> Option<(String, String)> {
    let cid = std::env::var("GOOGLE_CLIENT_ID").ok()?.trim().to_string();
    let csec = std::env::var("GOOGLE_CLIENT_SECRET").ok()?.trim().to_string();
    if cid.is_empty() || csec.is_empty() {
        None
    } else {
        Some((cid, csec))
    }
}

pub fn is_oauth_configured() -> bool {
    oauth_client_credentials().is_some()
}

fn resolve_public_origin(headers: &HeaderMap, is_production: bool) -> String {
    for hdr_name in ["x-bds-public-origin", "origin"] {
        if let Some(origin) = headers
            .get(hdr_name)
            .and_then(|v| v.to_str().ok())
            .map(str::trim)
            .filter(|s| s.starts_with("http://") || s.starts_with("https://"))
        {
            let trimmed = origin.trim_end_matches('/');
            if crate::security::is_allowed_origin(trimmed, is_production) {
                return trimmed.to_string();
            }
        }
    }
    if let Ok(site_url) = std::env::var("NEXT_PUBLIC_SITE_URL") {
        let trimmed = site_url.trim().trim_end_matches('/');
        if !trimmed.is_empty() && crate::security::is_allowed_origin(trimmed, is_production) {
            return trimmed.to_string();
        }
    }
    if is_production {
        "https://bddebaterssociety.org".to_string()
    } else {
        "http://localhost:3000".to_string()
    }
}

fn resolve_redirect_uri(headers: &HeaderMap, is_production: bool) -> String {
    if let Ok(explicit) = std::env::var("GOOGLE_REDIRECT_URI") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    format!(
        "{}/api/auth/google/callback",
        resolve_public_origin(headers, is_production)
    )
}

fn random_state_hex() -> String {
    let mut rng = rand::thread_rng();
    let bytes: [u8; 24] = rng.r#gen();
    hex::encode(bytes)
}

pub async fn get_google_auth_status(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    if let Err(resp) =
        require_any_admin_permission(&headers, &state, &["settings", "registrations"]).await
    {
        return resp;
    }

    let guard = state.google_oauth_state.tokens.read().await;
    let connected = guard.connected && !guard.refresh_token.trim().is_empty();
    Json(json!({
        "success": true,
        "configured": is_oauth_configured(),
        "connected": connected,
        "email": if connected { guard.email.clone() } else { None },
        "name": if connected { guard.name.clone() } else { None },
        "connectedAt": if connected { guard.connected_at } else { 0 },
        "redirectUriHint": resolve_redirect_uri(&headers, state.security_state.is_production),
    }))
    .into_response()
}

pub async fn start_google_oauth(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    let return_origin = resolve_public_origin(&headers, state.security_state.is_production);
    if require_any_admin_permission(&headers, &state, &["settings", "registrations"])
        .await
        .is_err()
    {
        return Redirect::temporary(&format!("{return_origin}/admin?tab=agents&google=unauthorized"))
            .into_response();
    }

    let Some((client_id, _)) = oauth_client_credentials() else {
        return Redirect::temporary(&format!("{return_origin}/admin?tab=agents&google=not_configured"))
            .into_response();
    };

    let redirect_uri = resolve_redirect_uri(&headers, state.security_state.is_production);
    let state_nonce = random_state_hex();
    let now = now_millis();

    {
        let mut pending = state.google_oauth_state.pending_states.write().await;
        pending.retain(|_, v| v.expires_at_ms > now);
        pending.insert(
            state_nonce.clone(),
            PendingOAuthState {
                redirect_uri: redirect_uri.clone(),
                return_origin,
                expires_at_ms: now + OAUTH_STATE_TTL_MS,
            },
        );
    }

    let mut ser = url::form_urlencoded::Serializer::new(String::new());
    ser.append_pair("client_id", &client_id);
    ser.append_pair("redirect_uri", &redirect_uri);
    ser.append_pair("response_type", "code");
    ser.append_pair("scope", GOOGLE_SCOPES);
    ser.append_pair("access_type", "offline");
    ser.append_pair("prompt", "consent");
    ser.append_pair("include_granted_scopes", "true");
    ser.append_pair("state", &state_nonce);
    let auth_url = format!("https://accounts.google.com/o/oauth2/v2/auth?{}", ser.finish());

    Redirect::temporary(&auth_url).into_response()
}

pub async fn google_oauth_callback(
    State(state): State<Arc<AppState>>,
    Query(params): Query<HashMap<String, String>>,
) -> Response {
    let state_param = params.get("state").map(|s| s.as_str()).unwrap_or("");
    let now = now_millis();

    let pending = {
        let mut guard = state.google_oauth_state.pending_states.write().await;
        guard.remove(state_param)
    };

    let Some(pending) = pending else {
        return Redirect::temporary("/admin?tab=agents&google=invalid_state").into_response();
    };

    if pending.expires_at_ms <= now {
        return Redirect::temporary(&format!(
            "{}/admin?tab=agents&google=invalid_state",
            pending.return_origin
        ))
        .into_response();
    }

    if params.contains_key("error") {
        return Redirect::temporary(&format!(
            "{}/admin?tab=agents&google=denied",
            pending.return_origin
        ))
        .into_response();
    }

    let Some(code) = params.get("code").map(|s| s.trim()).filter(|s| !s.is_empty()) else {
        return Redirect::temporary(&format!(
            "{}/admin?tab=agents&google=denied",
            pending.return_origin
        ))
        .into_response();
    };

    let Some((client_id, client_secret)) = oauth_client_credentials() else {
        return Redirect::temporary(&format!(
            "{}/admin?tab=agents&google=not_configured",
            pending.return_origin
        ))
        .into_response();
    };

    let form_params = [
        ("client_id", client_id.as_str()),
        ("client_secret", client_secret.as_str()),
        ("code", code),
        ("redirect_uri", pending.redirect_uri.as_str()),
        ("grant_type", "authorization_code"),
    ];

    let token_resp = match state
        .google_oauth_state
        .http
        .post("https://oauth2.googleapis.com/token")
        .form(&form_params)
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            tracing::error!("[GoogleOAuth] Token exchange failed: {e}");
            return Redirect::temporary(&format!(
                "{}/admin?tab=agents&google=error",
                pending.return_origin
            ))
            .into_response();
        }
    };

    let status = token_resp.status();
    let token_json: Value = token_resp.json().await.unwrap_or(Value::Null);
    if !status.is_success() {
        tracing::error!("[GoogleOAuth] Token exchange HTTP {status}: {token_json}");
        return Redirect::temporary(&format!(
            "{}/admin?tab=agents&google=error",
            pending.return_origin
        ))
        .into_response();
    }

    let access_token = token_json
        .get("access_token")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let refresh_token = token_json
        .get("refresh_token")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let expires_in = token_json
        .get("expires_in")
        .and_then(|v| v.as_i64())
        .unwrap_or(3600);

    if access_token.is_empty() {
        return Redirect::temporary(&format!(
            "{}/admin?tab=agents&google=error",
            pending.return_origin
        ))
        .into_response();
    }

    let mut email: Option<String> = None;
    let mut name: Option<String> = None;
    if let Ok(ui_resp) = state
        .google_oauth_state
        .http
        .get("https://www.googleapis.com/oauth2/v2/userinfo")
        .bearer_auth(&access_token)
        .send()
        .await
    {
        if let Ok(ui) = ui_resp.json::<Value>().await {
            email = ui.get("email").and_then(|v| v.as_str()).map(|s| s.to_string());
            name = ui.get("name").and_then(|v| v.as_str()).map(|s| s.to_string());
        }
    }

    {
        let mut guard = state.google_oauth_state.tokens.write().await;
        guard.connected = true;
        guard.email = email;
        guard.name = name;
        guard.access_token = access_token;
        guard.expires_at_ms = now + expires_in * 1000;
        if !refresh_token.is_empty() {
            guard.refresh_token = refresh_token;
        }
        guard.connected_at = now;
        let snapshot = guard.clone();
        drop(guard);
        if let Err(e) = state.google_oauth_state.persist(&snapshot).await {
            tracing::error!("[GoogleOAuth] Failed to persist tokens: {e}");
        }
    }

    Redirect::temporary(&format!(
        "{}/admin?tab=agents&google=connected",
        pending.return_origin
    ))
    .into_response()
}

pub async fn disconnect_google_oauth(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    if let Err(resp) =
        require_any_admin_permission(&headers, &state, &["settings", "registrations"]).await
    {
        return resp;
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let refresh_token = {
        let guard = state.google_oauth_state.tokens.read().await;
        guard.refresh_token.clone()
    };

    if !refresh_token.trim().is_empty() {
        let _ = state
            .google_oauth_state
            .http
            .post("https://oauth2.googleapis.com/revoke")
            .form(&[("token", refresh_token.as_str())])
            .send()
            .await;
    }

    let cleared = GoogleOAuthTokens::default();
    {
        let mut guard = state.google_oauth_state.tokens.write().await;
        *guard = cleared.clone();
    }
    if let Err(e) = state.google_oauth_state.persist(&cleared).await {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "success": false, "error": format!("Failed to clear Google tokens: {e}") })),
        )
            .into_response();
    }

    Json(json!({ "success": true })).into_response()
}

pub fn col_index_to_letter(mut col_1based: usize) -> String {
    let mut out = String::new();
    while col_1based > 0 {
        let rem = (col_1based - 1) % 26;
        out.insert(0, (b'A' + rem as u8) as char);
        col_1based = (col_1based - 1) / 26;
    }
    out
}

fn resolve_field_value(rec: &RegistrationRecord, key: &str) -> String {
    if let Some(obj) = rec.custom_answers.as_ref().and_then(|v| v.as_object()) {
        if let Some(val) = obj.get(key) {
            if let Some(arr) = val.as_array() {
                return arr
                    .iter()
                    .filter_map(|x| x.as_str().map(str::to_string))
                    .collect::<Vec<_>>()
                    .join(", ");
            }
            if let Some(s) = val.as_str() {
                return s.to_string();
            }
            if !val.is_null() {
                return val.to_string();
            }
        }
    }

    match key {
        "teamName" | "team_name" => rec.team_name.clone(),
        "institution" => rec.institution.clone(),
        "division" => rec.division.clone(),
        "teamLeaderName" | "team_leader_name" => rec.team_leader_name.clone(),
        "leaderEmail" | "leader_email" => rec.leader_email.clone(),
        "leaderPhone" | "leader_phone" => rec.leader_phone.clone(),
        "speaker2Name" | "speaker_2_name" => rec.speaker_2_name.clone(),
        "speaker3Name" | "speaker_3_name" => rec.speaker_3_name.clone(),
        "adjudicatorName" | "adjudicator_name" => rec.adjudicator_name.clone().unwrap_or_default(),
        "paymentSlipUrl" | "payment_slip_url" => rec.payment_slip_url.clone().unwrap_or_default(),
        _ => String::new(),
    }
}

pub fn sanitize_sheet_cell(s: &str) -> String {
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
}

pub fn record_to_sheet_row(rec: &RegistrationRecord, columns: &[FormSheetColumn]) -> Vec<String> {
    let mut row = Vec::with_capacity(columns.len() + 3);
    row.push(sanitize_sheet_cell(&rec.created_at));
    row.push(sanitize_sheet_cell(&rec.reference_code));
    for col in columns {
        row.push(sanitize_sheet_cell(&resolve_field_value(rec, &col.key)));
    }
    let status = if rec.status.trim().is_empty() {
        "Pending Verification"
    } else {
        rec.status.as_str()
    };
    row.push(sanitize_sheet_cell(status));
    row
}

fn build_headers(columns: &[FormSheetColumn]) -> Vec<String> {
    let mut headers = Vec::with_capacity(columns.len() + 3);
    headers.push("Timestamp".to_string());
    headers.push("Reference Code".to_string());
    for col in columns {
        headers.push(if col.label.trim().is_empty() {
            col.key.clone()
        } else {
            col.label.clone()
        });
    }
    headers.push("Status".to_string());
    headers
}

fn encode_range_segment(range: &str) -> String {
    url::form_urlencoded::byte_serialize(range.as_bytes()).collect()
}

pub async fn create_and_format_form_sheet(
    state: &AppState,
    form_name: &str,
    tab_name: &str,
    auto_create_summary: bool,
    columns: &[FormSheetColumn],
) -> Result<(String, String), String> {
    let token = state.google_oauth_state.get_valid_access_token().await?;
    let clean_form = if form_name.trim().is_empty() {
        "BDS Form"
    } else {
        form_name.trim()
    };
    let clean_tab = if tab_name.trim().is_empty() {
        clean_form
    } else {
        tab_name.trim()
    };

    let mut sheets_spec = vec![json!({
        "properties": {
            "sheetId": 0,
            "title": clean_tab,
            "gridProperties": { "frozenRowCount": 1 }
        }
    })];
    if auto_create_summary {
        sheets_spec.push(json!({
            "properties": {
                "sheetId": 1,
                "title": "Summary"
            }
        }));
    }

    let create_body = json!({
        "properties": {
            "title": format!("{clean_form} — Responses")
        },
        "sheets": sheets_spec
    });

    let create_resp = state
        .google_oauth_state
        .http
        .post("https://sheets.googleapis.com/v4/spreadsheets")
        .bearer_auth(&token)
        .json(&create_body)
        .send()
        .await
        .map_err(|e| format!("Failed to reach Google Sheets API: {e}"))?;

    let status = create_resp.status();
    let created: Value = create_resp.json().await.unwrap_or(Value::Null);
    if !status.is_success() {
        let msg = created
            .get("error")
            .and_then(|e| e.get("message"))
            .and_then(|m| m.as_str())
            .unwrap_or("Failed to create Google Sheet");
        return Err(format!("Google Sheets API error ({status}): {msg}"));
    }

    let spreadsheet_id = created
        .get("spreadsheetId")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let spreadsheet_url = created
        .get("spreadsheetUrl")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    if spreadsheet_id.is_empty() {
        return Err("Google Sheets API did not return a spreadsheetId.".to_string());
    }

    let headers = build_headers(columns);
    let total_cols = headers.len();
    let escaped_tab = clean_tab.replace('\'', "''");
    let header_range = format!("'{escaped_tab}'!A1");

    let put_headers_url = format!(
        "https://sheets.googleapis.com/v4/spreadsheets/{spreadsheet_id}/values/{}?valueInputOption=USER_ENTERED",
        encode_range_segment(&header_range)
    );
    let _ = state
        .google_oauth_state
        .http
        .put(&put_headers_url)
        .bearer_auth(&token)
        .json(&json!({ "values": [headers] }))
        .send()
        .await;

    if auto_create_summary {
        let status_col_letter = col_index_to_letter(total_cols);
        let summary_rows = vec![
            vec![format!("{clean_form} — Summary"), String::new()],
            vec![
                "Total Responses".to_string(),
                format!("=COUNTA('{escaped_tab}'!B2:B)"),
            ],
            vec![String::new(), String::new()],
            vec!["Status".to_string(), "Count".to_string()],
            vec![
                "Confirmed".to_string(),
                format!("=COUNTIF('{escaped_tab}'!{status_col_letter}2:{status_col_letter}, \"Confirmed\")"),
            ],
            vec![
                "Pending Verification".to_string(),
                format!("=COUNTIF('{escaped_tab}'!{status_col_letter}2:{status_col_letter}, \"Pending Verification\")"),
            ],
            vec![
                "Waitlisted".to_string(),
                format!("=COUNTIF('{escaped_tab}'!{status_col_letter}2:{status_col_letter}, \"Waitlisted\")"),
            ],
            vec![
                "Rejected".to_string(),
                format!("=COUNTIF('{escaped_tab}'!{status_col_letter}2:{status_col_letter}, \"Rejected\")"),
            ],
        ];
        let summary_url = format!(
            "https://sheets.googleapis.com/v4/spreadsheets/{spreadsheet_id}/values/{}?valueInputOption=USER_ENTERED",
            encode_range_segment("'Summary'!A1:B8")
        );
        let _ = state
            .google_oauth_state
            .http
            .put(&summary_url)
            .bearer_auth(&token)
            .json(&json!({ "values": summary_rows }))
            .send()
            .await;
    }

    let status_col_idx = total_cols - 1;
    let mut requests = vec![
        json!({
            "repeatCell": {
                "range": { "sheetId": 0, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": total_cols },
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColor": { "red": 0.082, "green": 0.090, "blue": 0.102 },
                        "textFormat": { "foregroundColor": { "red": 1.0, "green": 1.0, "blue": 1.0 }, "bold": true, "fontSize": 10 },
                        "verticalAlignment": "MIDDLE",
                        "wrapStrategy": "WRAP"
                    }
                },
                "fields": "userEnteredFormat(backgroundColor,textFormat,verticalAlignment,wrapStrategy)"
            }
        }),
        json!({
            "updateDimensionProperties": {
                "range": { "sheetId": 0, "dimension": "ROWS", "startIndex": 0, "endIndex": 1 },
                "properties": { "pixelSize": 34 },
                "fields": "pixelSize"
            }
        }),
        json!({
            "updateDimensionProperties": {
                "range": { "sheetId": 0, "dimension": "COLUMNS", "startIndex": 0, "endIndex": 2.min(total_cols) },
                "properties": { "pixelSize": 155 },
                "fields": "pixelSize"
            }
        }),
        json!({
            "updateDimensionProperties": {
                "range": { "sheetId": 0, "dimension": "COLUMNS", "startIndex": status_col_idx, "endIndex": total_cols },
                "properties": { "pixelSize": 160 },
                "fields": "pixelSize"
            }
        }),
        json!({
            "addBanding": {
                "bandedRange": {
                    "range": { "sheetId": 0, "startRowIndex": 0, "endRowIndex": 1000, "startColumnIndex": 0, "endColumnIndex": total_cols },
                    "rowProperties": {
                        "headerColor": { "red": 0.082, "green": 0.090, "blue": 0.102 },
                        "firstBandColor": { "red": 1.0, "green": 1.0, "blue": 1.0 },
                        "secondBandColor": { "red": 0.973, "green": 0.976, "blue": 0.980 }
                    }
                }
            }
        }),
        json!({
            "setBasicFilter": {
                "filter": {
                    "range": { "sheetId": 0, "startRowIndex": 0, "endRowIndex": 1000, "startColumnIndex": 0, "endColumnIndex": total_cols }
                }
            }
        }),
        json!({
            "setDataValidation": {
                "range": { "sheetId": 0, "startRowIndex": 1, "endRowIndex": 1000, "startColumnIndex": status_col_idx, "endColumnIndex": total_cols },
                "rule": {
                    "condition": {
                        "type": "ONE_OF_LIST",
                        "values": [
                            { "userEnteredValue": "Pending Verification" },
                            { "userEnteredValue": "Confirmed" },
                            { "userEnteredValue": "Waitlisted" },
                            { "userEnteredValue": "Rejected" }
                        ]
                    },
                    "showCustomUi": true,
                    "strict": true
                }
            }
        }),
    ];

    if total_cols > 3 {
        requests.push(json!({
            "updateDimensionProperties": {
                "range": { "sheetId": 0, "dimension": "COLUMNS", "startIndex": 2, "endIndex": status_col_idx },
                "properties": { "pixelSize": 195 },
                "fields": "pixelSize"
            }
        }));
    }

    let status_styles = [
        ("Confirmed", (0.925, 0.992, 0.953), (0.024, 0.463, 0.278)),
        ("Pending Verification", (1.0, 0.980, 0.922), (0.710, 0.278, 0.031)),
        ("Waitlisted", (0.937, 0.965, 1.0), (0.114, 0.306, 0.847)),
        ("Rejected", (0.996, 0.953, 0.949), (0.706, 0.137, 0.094)),
    ];
    for (idx, (label, (bg_r, bg_g, bg_b), (fg_r, fg_g, fg_b))) in status_styles.iter().enumerate() {
        requests.push(json!({
            "addConditionalFormatRule": {
                "index": idx,
                "rule": {
                    "ranges": [{ "sheetId": 0, "startRowIndex": 1, "endRowIndex": 1000, "startColumnIndex": status_col_idx, "endColumnIndex": total_cols }],
                    "booleanRule": {
                        "condition": {
                            "type": "TEXT_EQ",
                            "values": [{ "userEnteredValue": label }]
                        },
                        "format": {
                            "backgroundColor": { "red": bg_r, "green": bg_g, "blue": bg_b },
                            "textFormat": { "foregroundColor": { "red": fg_r, "green": fg_g, "blue": fg_b }, "bold": true }
                        }
                    }
                }
            }
        }));
    }

    if auto_create_summary {
        requests.push(json!({
            "repeatCell": {
                "range": { "sheetId": 1, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": 2 },
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColor": { "red": 0.082, "green": 0.090, "blue": 0.102 },
                        "textFormat": { "foregroundColor": { "red": 1.0, "green": 1.0, "blue": 1.0 }, "bold": true }
                    }
                },
                "fields": "userEnteredFormat(backgroundColor,textFormat)"
            }
        }));
        requests.push(json!({
            "repeatCell": {
                "range": { "sheetId": 1, "startRowIndex": 3, "endRowIndex": 4, "startColumnIndex": 0, "endColumnIndex": 2 },
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColor": { "red": 0.973, "green": 0.973, "blue": 0.976 },
                        "textFormat": { "bold": true }
                    }
                },
                "fields": "userEnteredFormat(backgroundColor,textFormat)"
            }
        }));
        requests.push(json!({
            "updateDimensionProperties": {
                "range": { "sheetId": 1, "dimension": "COLUMNS", "startIndex": 0, "endIndex": 1 },
                "properties": { "pixelSize": 220 },
                "fields": "pixelSize"
            }
        }));
        requests.push(json!({
            "updateDimensionProperties": {
                "range": { "sheetId": 1, "dimension": "COLUMNS", "startIndex": 1, "endIndex": 2 },
                "properties": { "pixelSize": 120 },
                "fields": "pixelSize"
            }
        }));
    }

    let batch_url = format!("https://sheets.googleapis.com/v4/spreadsheets/{spreadsheet_id}:batchUpdate");
    let _ = state
        .google_oauth_state
        .http
        .post(&batch_url)
        .bearer_auth(&token)
        .json(&json!({ "requests": requests }))
        .send()
        .await;

    Ok((spreadsheet_id, spreadsheet_url))
}

pub async fn append_record_via_api(
    state: &AppState,
    spreadsheet_id: &str,
    tab_name: &str,
    columns: &[FormSheetColumn],
    rec: &RegistrationRecord,
) -> Result<(), String> {
    let token = state.google_oauth_state.get_valid_access_token().await?;
    let escaped_tab = tab_name.trim().replace('\'', "''");
    let range = format!("'{escaped_tab}'!A1");
    let url = format!(
        "https://sheets.googleapis.com/v4/spreadsheets/{}/values/{}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
        spreadsheet_id.trim(),
        encode_range_segment(&range)
    );
    let row = record_to_sheet_row(rec, columns);
    let resp = state
        .google_oauth_state
        .http
        .post(&url)
        .bearer_auth(&token)
        .json(&json!({ "values": [row] }))
        .send()
        .await
        .map_err(|e| format!("Failed to append row to Google Sheet: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("Google Sheets append error ({status}): {text}"));
    }
    Ok(())
}

pub async fn update_status_via_api(
    state: &AppState,
    spreadsheet_id: &str,
    tab_name: &str,
    columns: &[FormSheetColumn],
    reference_code: &str,
    new_status: &str,
) -> Result<(), String> {
    let token = state.google_oauth_state.get_valid_access_token().await?;
    let escaped_tab = tab_name.trim().replace('\'', "''");
    let read_range = format!("'{escaped_tab}'!B2:B");
    let read_url = format!(
        "https://sheets.googleapis.com/v4/spreadsheets/{}/values/{}",
        spreadsheet_id.trim(),
        encode_range_segment(&read_range)
    );

    let resp = state
        .google_oauth_state
        .http
        .get(&read_url)
        .bearer_auth(&token)
        .send()
        .await
        .map_err(|e| format!("Failed to read Google Sheet rows: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Google Sheets read error ({})", resp.status()));
    }

    let body: Value = resp.json().await.unwrap_or(Value::Null);
    let target_ref = reference_code.trim();
    let mut matched_row_1based: Option<usize> = None;
    if let Some(rows) = body.get("values").and_then(|v| v.as_array()) {
        for (idx, r) in rows.iter().enumerate() {
            let cell = r
                .as_array()
                .and_then(|a| a.first())
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            if cell == target_ref {
                matched_row_1based = Some(idx + 2);
                break;
            }
        }
    }

    let Some(row_num) = matched_row_1based else {
        return Ok(());
    };

    let status_col_letter = col_index_to_letter(columns.len() + 3);
    let write_range = format!("'{escaped_tab}'!{status_col_letter}{row_num}");
    let write_url = format!(
        "https://sheets.googleapis.com/v4/spreadsheets/{}/values/{}?valueInputOption=USER_ENTERED",
        spreadsheet_id.trim(),
        encode_range_segment(&write_range)
    );
    let put_resp = state
        .google_oauth_state
        .http
        .put(&write_url)
        .bearer_auth(&token)
        .json(&json!({ "values": [[new_status]] }))
        .send()
        .await
        .map_err(|e| format!("Failed to update status in Google Sheet: {e}"))?;

    if !put_resp.status().is_success() {
        return Err(format!("Google Sheets status update error ({})", put_resp.status()));
    }
    Ok(())
}

pub async fn sync_all_records_via_api(
    state: &AppState,
    spreadsheet_id: &str,
    tab_name: &str,
    columns: &[FormSheetColumn],
    records: &[RegistrationRecord],
) -> Result<usize, String> {
    let token = state.google_oauth_state.get_valid_access_token().await?;
    let escaped_tab = tab_name.trim().replace('\'', "''");
    let read_range = format!("'{escaped_tab}'!B2:B");
    let read_url = format!(
        "https://sheets.googleapis.com/v4/spreadsheets/{}/values/{}",
        spreadsheet_id.trim(),
        encode_range_segment(&read_range)
    );

    let mut existing_refs = HashSet::new();
    if let Ok(resp) = state
        .google_oauth_state
        .http
        .get(&read_url)
        .bearer_auth(&token)
        .send()
        .await
    {
        if let Ok(body) = resp.json::<Value>().await {
            if let Some(rows) = body.get("values").and_then(|v| v.as_array()) {
                for r in rows {
                    if let Some(cell) = r.as_array().and_then(|a| a.first()).and_then(|v| v.as_str()) {
                        let trimmed = cell.trim();
                        if !trimmed.is_empty() {
                            existing_refs.insert(trimmed.to_string());
                        }
                    }
                }
            }
        }
    }

    let mut new_rows = Vec::new();
    for rec in records {
        let r_code = rec.reference_code.trim();
        if !r_code.is_empty() && !existing_refs.contains(r_code) {
            new_rows.push(record_to_sheet_row(rec, columns));
            existing_refs.insert(r_code.to_string());
        }
    }

    let added = new_rows.len();
    if added == 0 {
        return Ok(0);
    }

    let append_range = format!("'{escaped_tab}'!A1");
    let append_url = format!(
        "https://sheets.googleapis.com/v4/spreadsheets/{}/values/{}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
        spreadsheet_id.trim(),
        encode_range_segment(&append_range)
    );
    let resp = state
        .google_oauth_state
        .http
        .post(&append_url)
        .bearer_auth(&token)
        .json(&json!({ "values": new_rows }))
        .send()
        .await
        .map_err(|e| format!("Failed to sync rows to Google Sheet: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Google Sheets sync error ({})", resp.status()));
    }
    Ok(added)
}
