use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, OnceLock};

use std::net::SocketAddr;
use axum::body::Bytes;
use axum::extract::{ConnectInfo, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use chrono::Utc;
use hmac::{Hmac, Mac};
use lettre::message::{header::ContentType, Mailbox, MultiPart};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};
use rand::Rng;
use regex::Regex;
use serde::Deserialize;
use serde_json::Value;
use sha2::Sha256;
use tokio::sync::{Mutex, RwLock};

use crate::auth::require_admin_permission;
use crate::security::{
    extract_verified_client_ip, is_dev_localhost_exempt, issue_pow_challenge,
    verify_csrf_request, verify_pow_solution,
};
use crate::state::{atomic_write_json_synced, now_millis, AppState};

type HmacSha256 = Hmac<Sha256>;

const OFFICIAL_EMAIL: &str = "bddebaterssociety@gmail.com";
const RATE_LIMIT_WINDOW_MS: i64 = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW: usize = 5;

const VALID_INQUIRY_TYPES: &[&str] = &[
    "Executive Query",
    "Club Affiliation & Recognition",
    "Institutional Collaboration",
    "Tournament & Competition Inquiry",
    "Tournament Registration & Participation",
    "Adjudication & Judging",
    "Tabulation & Tournament Results",
    "Debate Training & Workshops",
    "Sponsorship & Partnership",
    "Media & Press Inquiry",
    "Membership & Volunteering",
    "Event Organization & Coordination",
    "Complaints & Dispute Resolution",
    "General Inquiry",
    "Other / Custom Query",
];

const SPAM_KEYWORDS: &[&str] = &[
    "crypto giveaway",
    "bitcoin bonus",
    "casino bonus",
    "viagra",
    "cialis",
    "seo ranking boost",
    "whatsapp marketing blast",
    "backlinks package",
    "earn $1000 daily",
    "free money transfer",
    "<script",
    "javascript:",
    "document.cookie",
];

fn disposable_domains() -> &'static HashSet<&'static str> {
    static SET: OnceLock<HashSet<&'static str>> = OnceLock::new();
    SET.get_or_init(|| {
        [
            "mailinator.com",
            "tempmail.com",
            "temp-mail.org",
            "10minutemail.com",
            "guerrillamail.com",
            "guerrillamailblock.com",
            "throwawaymail.com",
            "yopmail.com",
            "sharklasers.com",
            "fakeinbox.com",
            "getnada.com",
            "dispostable.com",
            "trashmail.com",
            "burnermail.io",
            "mytemp.email",
            "fakemailgenerator.com",
            "generator.email",
            "emailondeck.com",
            "crazymailing.com",
            "maildrop.cc",
            "inboxkitten.com",
            "nada.ltd",
            "mohmal.com",
            "tempail.com",
            "tmail.ws",
            "tmpmail.net",
            "tmpmail.org",
            "example.com",
            "test.com",
            "asdf.com",
            "fake.com",
            "mailcatch.com",
            "inboxalias.com",
            "trashmail.net",
            "trashmail.org",
            "mytempemail.com",
            "binkmail.com",
            "bobmail.info",
            "chogmail.com",
            "dayrep.com",
            "einrot.com",
            "fleckens.com",
            "gustr.com",
            "jourrapide.com",
            "rhyta.com",
            "superrito.com",
            "teleworm.us",
        ]
        .into_iter()
        .collect()
    })
}

fn email_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(
            r"^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$",
        )
        .unwrap()
    })
}

fn tld_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\.[a-z]{2,}$").unwrap())
}

fn phone_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"^\+?[0-9]{1,4}?[-.\s]?\(?[0-9]{1,4}?\)?[-.\s]?[0-9]{1,4}[-.\s]?[0-9]{1,9}$")
            .unwrap()
    })
}

fn url_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"(?i)https?://[^\s]+").unwrap())
}

#[derive(Clone, Debug)]
struct IpRecord {
    count: usize,
    first_timestamp: i64,
}

pub struct ContactState {
    inquiries_path: PathBuf,
    file_lock: Mutex<()>,
    ip_store: RwLock<HashMap<String, IpRecord>>,
    anti_spam_secret: String,
    used_silent_nonces: RwLock<HashMap<String, i64>>,
}

impl ContactState {
    pub fn new(data_dir: &Path) -> Self {
        let is_production = std::env::var("NODE_ENV").as_deref() == Ok("production");
        let anti_spam_secret = crate::security::load_or_persist_secret(
            data_dir,
            "ANTI_SPAM_SECRET",
            "bds-anti-spam-secret-key-2026",
            is_production,
        );

        Self {
            inquiries_path: data_dir.join("inquiries.json"),
            file_lock: Mutex::new(()),
            ip_store: RwLock::new(HashMap::new()),
            anti_spam_secret,
            used_silent_nonces: RwLock::new(HashMap::new()),
        }
    }

    fn read_inquiries_sync(&self) -> Vec<Value> {
        if !self.inquiries_path.exists() {
            return Vec::new();
        }
        let Ok(content) = std::fs::read_to_string(&self.inquiries_path) else {
            return Vec::new();
        };
        match serde_json::from_str::<Value>(&content) {
            Ok(Value::Array(arr)) => arr,
            _ => Vec::new(),
        }
    }

    async fn write_inquiries_synced(&self, inquiries: &[Value]) -> Result<(), String> {
        let bytes = serde_json::to_vec_pretty(inquiries).map_err(|e| e.to_string())?;
        atomic_write_json_synced(&self.inquiries_path, &bytes).await
    }
}

pub fn generate_silent_token(secret: &str) -> String {
    let ts = now_millis();
    let mut nonce_bytes = [0u8; 8];
    rand::thread_rng().fill(&mut nonce_bytes);
    let nonce = hex::encode(nonce_bytes);
    let payload = format!("bds_silent:{ts}:{nonce}");

    let mut mac =
        HmacSha256::new_from_slice(secret.as_bytes()).expect("HMAC accepts any key length");
    mac.update(payload.as_bytes());
    let full_hex = hex::encode(mac.finalize().into_bytes());
    let sig: String = full_hex.chars().take(16).collect();

    BASE64.encode(format!("{payload}:{sig}").as_bytes())
}

pub fn verify_silent_token(token: &str, secret: &str) -> Result<(), String> {
    if token.is_empty() {
        return Err("Missing security verification token.".to_string());
    }
    let decoded = BASE64
        .decode(token.as_bytes())
        .map_err(|_| "Invalid security verification signature.".to_string())?;
    let raw = String::from_utf8(decoded)
        .map_err(|_| "Invalid security verification signature.".to_string())?;
    let parts: Vec<&str> = raw.split(':').collect();
    if parts.len() != 4 || parts[0] != "bds_silent" || parts[1].is_empty() || parts[2].is_empty() || parts[3].is_empty() {
        return Err("Invalid security verification token format.".to_string());
    }

    let payload = format!("{}:{}:{}", parts[0], parts[1], parts[2]);
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes())
        .map_err(|_| "Invalid security verification signature.".to_string())?;
    mac.update(payload.as_bytes());
    let expected_sig: String = hex::encode(mac.finalize().into_bytes())
        .chars()
        .take(16)
        .collect();

    if !crate::security::constant_time_eq(parts[3], &expected_sig) {
        return Err("Tampered security token signature.".to_string());
    }

    let ts = parts[1]
        .parse::<i64>()
        .map_err(|_| "Invalid security verification signature.".to_string())?;
    let elapsed = now_millis() - ts;

    if elapsed < 1500 {
        return Err(
            "Submission completed too rapidly for a human. Please try again.".to_string(),
        );
    }
    if elapsed > 30 * 60 * 1000 {
        return Err(
            "Security session expired. Please refresh the page and try again.".to_string(),
        );
    }

    Ok(())
}

async fn verify_silent_token_once(
    token: &str,
    secret: &str,
    used_nonces: &RwLock<HashMap<String, i64>>,
) -> Result<(), String> {
    verify_silent_token(token, secret)?;

    let decoded = BASE64
        .decode(token.as_bytes())
        .map_err(|_| "Invalid security verification signature.".to_string())?;
    let raw = String::from_utf8(decoded)
        .map_err(|_| "Invalid security verification signature.".to_string())?;
    let parts: Vec<&str> = raw.split(':').collect();
    let ts = parts[1]
        .parse::<i64>()
        .map_err(|_| "Invalid security verification signature.".to_string())?;
    let nonce = parts[2];

    let now = now_millis();
    let mut nonces = used_nonces.write().await;
    if nonces.len() > 10_000 {
        nonces.retain(|_, exp| *exp > now);
    }
    if nonces.contains_key(nonce) {
        return Err(
            "Security verification token already used. Please refresh and try again.".to_string(),
        );
    }
    nonces.insert(nonce.to_string(), ts + 30 * 60 * 1000);
    Ok(())
}

pub fn is_disposable_email(email: &str) -> bool {
    if email.is_empty() || !email.contains('@') {
        return false;
    }
    let parts: Vec<&str> = email.trim().split('@').collect();
    if parts.len() != 2 {
        return true;
    }
    let domain = parts[1].to_lowercase();
    let domains = disposable_domains();

    if domains.contains(domain.as_str()) {
        return true;
    }
    for blocked in domains.iter() {
        if domain.ends_with(&format!(".{blocked}")) {
            return true;
        }
    }
    if !tld_regex().is_match(&domain) {
        return true;
    }
    false
}

fn is_spam_content(message: &str, full_name: &str) -> Result<(), String> {
    let combined = format!("{full_name} {message}").to_lowercase();
    for &kw in SPAM_KEYWORDS {
        if combined.contains(kw) {
            return Err(format!("Suspicious spam pattern detected: '{kw}'."));
        }
    }
    if url_regex().find_iter(message).count() > 3 {
        return Err(
            "Excessive hyperlinks detected. Limit inquiries to 3 links or fewer.".to_string(),
        );
    }
    Ok(())
}

async fn check_contact_rate_limit(
    app_state: &AppState,
    ip: &str,
) -> (bool, Option<i64>) {
    if is_dev_localhost_exempt(ip, app_state) {
        return (true, None);
    }

    let now = now_millis();
    let mut store = app_state.contact_state.ip_store.write().await;

    // Periodic cleanup of expired entries
    store.retain(|_, rec| now - rec.first_timestamp <= RATE_LIMIT_WINDOW_MS);

    match store.get_mut(ip) {
        None => {
            store.insert(
                ip.to_string(),
                IpRecord {
                    count: 1,
                    first_timestamp: now,
                },
            );
            (true, None)
        }
        Some(rec) => {
            if rec.count >= MAX_REQUESTS_PER_WINDOW {
                let retry = ((RATE_LIMIT_WINDOW_MS - (now - rec.first_timestamp) + 999) / 1000)
                    .max(1);
                (false, Some(retry))
            } else {
                rec.count += 1;
                (true, None)
            }
        }
    }
}

pub(crate) async fn verify_turnstile(
    state: &AppState,
    token: Option<&str>,
    remote_ip: &str,
    allow_silent: bool,
) -> Result<(), String> {
    let Some(tok) = token.filter(|t| !t.is_empty()) else {
        return Err("Security check required. Please verify that you are human.".to_string());
    };

    if let Ok(decoded) = BASE64.decode(tok.as_bytes()) {
        if let Ok(s) = std::str::from_utf8(&decoded) {
            if s.starts_with("bds_silent:") {
                if !allow_silent {
                    return Err("Interactive security verification required.".to_string());
                }
                return verify_silent_token_once(
                    tok,
                    &state.contact_state.anti_spam_secret,
                    &state.contact_state.used_silent_nonces,
                )
                .await;
            }
        }
    }

    if let Some(rest) = tok.strip_prefix("pow:") {
        let Some((challenge, solution)) = rest.split_once(':') else {
            return Err("Invalid security challenge format.".to_string());
        };
        return verify_pow_solution(
            challenge,
            solution,
            &state.security_state.pow_secret,
            &state.security_state.used_pow_nonces,
        )
        .await;
    }

    let secret_key = match std::env::var("TURNSTILE_SECRET_KEY")
        .ok()
        .filter(|s| !s.trim().is_empty())
    {
        Some(k) => k,
        None if !state.security_state.is_production => {
            "1x0000000000000000000000000000000AA".to_string()
        }
        None => {
            tracing::warn!("[Security] TURNSTILE_SECRET_KEY is not configured in production.");
            return Err("Security verification is unavailable. Please try again later.".to_string());
        }
    };
    let has_real_turnstile = secret_key != "1x0000000000000000000000000000000AA";

    let mut form = HashMap::new();
    form.insert("secret", secret_key);
    form.insert("response", tok.to_string());
    if !remote_ip.is_empty() {
        form.insert("remoteip", remote_ip.to_string());
    }

    match state
        .http_client
        .post("https://challenges.cloudflare.com/turnstile/v0/siteverify")
        .form(&form)
        .send()
        .await
    {
        Ok(res) => match res.json::<Value>().await {
            Ok(data) if data.get("success").and_then(|v| v.as_bool()) == Some(true) => Ok(()),
            Ok(data) => {
                tracing::warn!(
                    "Turnstile siteverify response error: {:?}",
                    data.get("error-codes")
                );
                Err("Cloudflare security verification failed. Please try again.".to_string())
            }
            Err(e) => {
                tracing::warn!("Turnstile response parse error: {e}");
                if state.security_state.is_production && has_real_turnstile {
                    Err("Security verification service error. Please try again.".to_string())
                } else {
                    Ok(())
                }
            }
        },
        Err(e) => {
            tracing::warn!("Cloudflare verification network error: {e}");
            if state.security_state.is_production && has_real_turnstile {
                Err("Security verification service unreachable. Please try again.".to_string())
            } else {
                Ok(())
            }
        }
    }
}

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn random_base36(len: usize) -> String {
    const CHARS: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";
    let mut rng = rand::thread_rng();
    (0..len)
        .map(|_| CHARS[rng.gen_range(0..CHARS.len())] as char)
        .collect()
}

#[derive(Deserialize)]
pub struct ContactQuery {
    admin: Option<String>,
    action: Option<String>,
    id: Option<String>,
}

pub async fn get_contact(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<ContactQuery>,
) -> Response {
    let is_admin =
        query.admin.as_deref() == Some("true") || query.action.as_deref() == Some("list");

    if is_admin {
        if let Err(resp) = require_admin_permission(&headers, &state, "inquiries").await {
            return resp;
        }
        let _guard = state.contact_state.file_lock.lock().await;
        let inquiries = state.contact_state.read_inquiries_sync();
        return Json(serde_json::json!({
            "success": true,
            "inquiries": inquiries,
        }))
        .into_response();
    }

    let (pow_challenge, pow_difficulty) = issue_pow_challenge(&state.security_state.pow_secret);
    Json(serde_json::json!({
        "success": true,
        "powChallenge": pow_challenge,
        "powDifficulty": pow_difficulty,
    }))
    .into_response()
}

#[derive(Deserialize)]
struct PatchInquiryReq {
    id: Option<String>,
    status: Option<String>,
    action: Option<String>,
    inquiry: Option<Value>,
}

pub async fn patch_contact(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if let Err(resp) = require_admin_permission(&headers, &state, "inquiries").await {
        return resp;
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: PatchInquiryReq = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Invalid request payload."
                })),
            )
                .into_response();
        }
    };

    if req.action.as_deref() == Some("restore") {
        if let Some(mut inquiry) = req.inquiry.filter(|v| v.is_object()) {
            let restore_id = inquiry
                .get("id")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .unwrap_or("")
                .to_string();
            if restore_id.is_empty() {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(serde_json::json!({
                        "success": false,
                        "error": "Restored inquiry must include an id."
                    })),
                )
                    .into_response();
            }
            if let Some(obj) = inquiry.as_object_mut() {
                if !obj.contains_key("status") {
                    obj.insert("status".to_string(), Value::String("Unread".to_string()));
                }
            }
            let _guard = state.contact_state.file_lock.lock().await;
            let mut inquiries = state.contact_state.read_inquiries_sync();
            inquiries.retain(|item| item.get("id").and_then(|v| v.as_str()) != Some(&restore_id));
            inquiries.insert(0, inquiry);
            if let Err(e) = state.contact_state.write_inquiries_synced(&inquiries).await {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(serde_json::json!({
                        "success": false,
                        "error": e.to_string(),
                    })),
                )
                    .into_response();
            }
            crate::audit::record_admin_action(
                &state,
                &headers,
                "RESTORE",
                "Inquiries",
                format!("Restored public inquiry {}", restore_id),
                Some(restore_id),
            )
            .await;

            return Json(serde_json::json!({
                "success": true,
                "message": "Inquiry restored from trash",
                "inquiries": inquiries,
            }))
            .into_response();
        }
    }

    let (Some(id), Some(status)) = (
        req.id.filter(|s| !s.is_empty()),
        req.status.filter(|s| !s.is_empty()),
    ) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Inquiry ID and new status are required"
            })),
        )
            .into_response();
    };

    if !matches!(
        status.as_str(),
        "Unread" | "In Review" | "Read" | "Replied" | "Archived" | "Resolved"
    ) {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Invalid inquiry status."
            })),
        )
            .into_response();
    }

    let _guard = state.contact_state.file_lock.lock().await;
    if !state.contact_state.inquiries_path.exists() {
        return (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({
                "success": false,
                "error": "No inquiries file found"
            })),
        )
            .into_response();
    }

    let mut inquiries = state.contact_state.read_inquiries_sync();
    let mut updated = false;
    for item in &mut inquiries {
        if item.get("id").and_then(|v| v.as_str()) == Some(&id) {
            if let Some(obj) = item.as_object_mut() {
                obj.insert("status".to_string(), Value::String(status.clone()));
                updated = true;
            }
        }
    }

    if !updated {
        return (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({
                "success": false,
                "error": "Inquiry not found"
            })),
        )
            .into_response();
    }

    if let Err(e) = state.contact_state.write_inquiries_synced(&inquiries).await {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({
                "success": false,
                "error": e.to_string(),
            })),
        )
            .into_response();
    }

    crate::audit::record_admin_action(
        &state,
        &headers,
        "STATUS",
        "Inquiries",
        format!("Marked inquiry {} -> {}", id, status),
        Some(id),
    )
    .await;

    Json(serde_json::json!({
        "success": true,
        "message": "Inquiry status updated successfully",
        "inquiries": inquiries,
    }))
    .into_response()
}

pub async fn delete_contact(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<ContactQuery>,
    body: Bytes,
) -> Response {
    if let Err(resp) = require_admin_permission(&headers, &state, "inquiries").await {
        return resp;
    }
    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }
    let mut id = query.id.filter(|s| !s.is_empty());
    if id.is_none() && !body.is_empty() {
        if let Ok(v) = serde_json::from_slice::<Value>(&body) {
            id = v.get("id").and_then(|s| s.as_str()).map(String::from);
        }
    }

    let Some(target_id) = id.filter(|s| !s.is_empty()) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Inquiry ID is required"
            })),
        )
            .into_response();
    };

    let _guard = state.contact_state.file_lock.lock().await;
    if !state.contact_state.inquiries_path.exists() {
        return Json(serde_json::json!({
            "success": true,
            "inquiries": [],
        }))
        .into_response();
    }

    let mut inquiries = state.contact_state.read_inquiries_sync();
    inquiries.retain(|item| item.get("id").and_then(|v| v.as_str()) != Some(&target_id));

    if let Err(e) = state.contact_state.write_inquiries_synced(&inquiries).await {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({
                "success": false,
                "error": e.to_string(),
            })),
        )
            .into_response();
    }

    crate::audit::record_admin_action(
        &state,
        &headers,
        "TRASH",
        "Inquiries",
        format!("Moved inquiry {} to Trash", target_id),
        Some(target_id),
    )
    .await;

    Json(serde_json::json!({
        "success": true,
        "message": "Inquiry deleted successfully",
        "inquiries": inquiries,
    }))
    .into_response()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ContactSubmitRequest {
    full_name: Option<String>,
    email: Option<String>,
    phone: Option<String>,
    country_code: Option<String>,
    inquiry_type: Option<String>,
    specify_your_query: Option<String>,
    subject: Option<String>,
    message: Option<String>,
    #[serde(rename = "bds_hp_address")]
    bds_hp_address: Option<String>,
    #[serde(rename = "hp_website")]
    hp_website: Option<String>,
    turnstile_token: Option<String>,
}

pub async fn post_contact(
    State(state): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let client_ip = extract_verified_client_ip(Some(peer), &headers, &state);

    // 0. Rate limiting
    let (allowed, retry_after) = check_contact_rate_limit(&state, &client_ip).await;
    if !allowed {
        let secs = retry_after.unwrap_or(60);
        return (
            StatusCode::TOO_MANY_REQUESTS,
            Json(serde_json::json!({
                "success": false,
                "error": format!("Too many inquiries received from your connection. Please wait {secs} seconds before trying again.")
            })),
        )
            .into_response();
    }

    let req: ContactSubmitRequest = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Invalid inquiry payload.",
                })),
            )
                .into_response();
        }
    };

    // 1. Honeypot trap
    if req
        .bds_hp_address
        .as_deref()
        .is_some_and(|s| !s.is_empty())
        || req.hp_website.as_deref().is_some_and(|s| !s.is_empty())
    {
        tracing::warn!("Honeypot triggered from IP: {client_ip}");
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Automated submission rejected."
            })),
        )
            .into_response();
    }

    // 2. Turnstile / Silent verification
    if let Err(err) =
        verify_turnstile(&state, req.turnstile_token.as_deref(), &client_ip, true).await
    {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": err,
            })),
        )
            .into_response();
    }

    // 3. Full Name
    let full_name = req.full_name.unwrap_or_default().trim().to_string();
    if full_name.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Full Name is required. Please provide your name."
            })),
        )
            .into_response();
    }
    if full_name.chars().count() > 100 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Name must be under 100 characters."
            })),
        )
            .into_response();
    }

    // 4. Inquiry Type
    let inquiry_type = req.inquiry_type.unwrap_or_default();
    if !VALID_INQUIRY_TYPES.contains(&inquiry_type.as_str()) {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Please select a valid Inquiry Type from the provided list."
            })),
        )
            .into_response();
    }

    // 5. Conditional Specify Your Query
    let specify_query = req.specify_your_query.unwrap_or_default().trim().to_string();
    if inquiry_type == "Other / Custom Query" && specify_query.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Please specify your custom query topic."
            })),
        )
            .into_response();
    }

    // 6. Message
    let message = req.message.unwrap_or_default().trim().to_string();
    if message.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Your Message is required. Please describe your inquiry."
            })),
        )
            .into_response();
    }
    let msg_len = message.chars().count();
    if msg_len < 10 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Message must be at least 10 characters long."
            })),
        )
            .into_response();
    }
    if msg_len > 5000 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Message exceeds maximum allowed length of 5000 characters."
            })),
        )
            .into_response();
    }

    // 7. Spam heuristics
    if let Err(reason) = is_spam_content(&message, &full_name) {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": reason,
            })),
        )
            .into_response();
    }

    // 8. Email validation (optional)
    let trimmed_email = req.email.unwrap_or_default().trim().to_string();
    if !trimmed_email.is_empty() {
        if !email_regex().is_match(&trimmed_email) {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Invalid email format. Please enter a valid email address (e.g., yourname@domain.com) or leave it blank."
                })),
            )
                .into_response();
        }
        if is_disposable_email(&trimmed_email) {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Disposable, temporary, or fake email addresses are not accepted for official BDS inquiries. Please provide a legitimate email or leave it blank."
                })),
            )
                .into_response();
        }
    }

    // 9. Phone validation (optional)
    let country_code = req
        .country_code
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "+880".to_string());
    let trimmed_phone = req.phone.unwrap_or_default().trim().to_string();
    let full_phone = if !trimmed_phone.is_empty() {
        let candidate = if trimmed_phone.starts_with('+') {
            trimmed_phone.clone()
        } else {
            format!("{country_code} {trimmed_phone}")
        };
        let digits: usize = candidate.chars().filter(|c| c.is_ascii_digit()).count();
        if !(8..=15).contains(&digits) || !phone_regex().is_match(&candidate) {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": format!("Invalid phone number format for {country_code}. Please enter a valid number (e.g. 01407402144) or leave it blank.")
                })),
            )
                .into_response();
        }
        candidate
    } else {
        String::new()
    };

    let subject_trim = req.subject.unwrap_or_default().trim().to_string();
    let resolved_subject = if !subject_trim.is_empty() {
        format!("[BDS Executive Panel] {inquiry_type}: {subject_trim}")
    } else if inquiry_type == "Other / Custom Query" && !specify_query.is_empty() {
        format!("[BDS Query] {specify_query} — {full_name}")
    } else {
        format!("[BDS Query] {inquiry_type} — {full_name}")
    };

    let timestamp_iso = Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
    let custom_line = if inquiry_type == "Other / Custom Query" {
        format!("Custom Query Topic:  {specify_query}\n")
    } else {
        String::new()
    };
    let display_email = if trimmed_email.is_empty() {
        "Not provided (Contact via phone/digital)"
    } else {
        &trimmed_email
    };
    let display_phone = if full_phone.is_empty() {
        "Not provided"
    } else {
        &full_phone
    };

    let text_content = format!(
        "\n======================================================\nBANGLADESH DEBATERS SOCIETY (BDS)\nOFFICIAL EXECUTIVE PANEL INQUIRY\n======================================================\nSender Name:        {full_name}\nEmail Address:      {display_email}\nPhone Number:       {display_phone}\nInquiry Type:       {inquiry_type}\n{custom_line}Subject:            {resolved_subject}\nTimestamp:          {timestamp_iso}\nClient IP:          {client_ip}\n------------------------------------------------------\nMESSAGE:\n{message}\n======================================================\nOfficial Recipient: {OFFICIAL_EMAIL}\nNotice: BDS operates nationwide through an Executive Panel via digital channels and maintains no physical office.\n"
    );

    let custom_row_html = if inquiry_type == "Other / Custom Query" && !specify_query.is_empty() {
        format!(
            "<tr><td style=\"padding: 7px 0; color: #94a3b8;\">Custom Specification:</td><td style=\"padding: 7px 0; color: #ffffff; font-weight: 600;\">{}</td></tr>",
            escape_html(&specify_query)
        )
    } else {
        String::new()
    };

    let email_html = if trimmed_email.is_empty() {
        "<span style='color: #64748b; font-style: italic;'>Not provided</span>".to_string()
    } else {
        let esc = escape_html(&trimmed_email);
        format!("<a href=\"mailto:{esc}\" style=\"color: #38bdf8; text-decoration: underline;\">{esc}</a>")
    };

    let phone_html = if full_phone.is_empty() {
        "<span style='color: #64748b; font-style: italic;'>Not provided</span>".to_string()
    } else {
        let compact: String = full_phone.chars().filter(|c| !c.is_whitespace()).collect();
        format!(
            "<a href=\"tel:{}\" style=\"color: #34d399;\">{}</a>",
            escape_html(&compact),
            escape_html(&full_phone)
        )
    };

    let html_content = format!(
        r#"<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background-color: #071324; color: #f8fafc; border-radius: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,0.12);">
  <div style="background: linear-gradient(135deg, #0B2545 0%, #134074 100%); padding: 24px; border-bottom: 2px solid #E8B84B;">
    <h2 style="margin: 0; color: #ffffff; font-size: 19px; font-weight: 800; letter-spacing: 0.5px;">BANGLADESH DEBATERS SOCIETY</h2>
    <p style="margin: 4px 0 0 0; color: #E8B84B; font-size: 12.5px; font-weight: 700; text-transform: uppercase;">Executive Panel Inbound Communication</p>
  </div>
  <div style="padding: 24px; line-height: 1.6;">
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
      <tr><td style="padding: 7px 0; color: #94a3b8; width: 35%;">Sender Name:</td><td style="padding: 7px 0; color: #ffffff; font-weight: 700;">{}</td></tr>
      <tr><td style="padding: 7px 0; color: #94a3b8;">Inquiry Type:</td><td style="padding: 7px 0; color: #fbbf24; font-weight: 700;">{}</td></tr>
      {}
      <tr><td style="padding: 7px 0; color: #94a3b8;">Subject:</td><td style="padding: 7px 0; color: #ffffff; font-weight: 700;">{}</td></tr>
      <tr><td style="padding: 7px 0; color: #94a3b8;">Email Address:</td><td style="padding: 7px 0; color: #38bdf8;">{}</td></tr>
      <tr><td style="padding: 7px 0; color: #94a3b8;">Phone Number:</td><td style="padding: 7px 0; color: #34d399; font-weight: 600;">{}</td></tr>
    </table>
    <div style="background-color: #0B172A; border-radius: 12px; padding: 18px; border: 1px solid rgba(255,255,255,0.08); margin-top: 8px;">
      <div style="font-size: 11px; font-weight: 800; color: #E8B84B; text-transform: uppercase; margin-bottom: 8px; letter-spacing: 0.5px;">Message Content:</div>
      <div style="font-size: 13.5px; color: #e2e8f0; white-space: pre-wrap; line-height: 1.65;">{}</div>
    </div>
  </div>
  <div style="background-color: #050E1B; padding: 14px 24px; font-size: 11px; color: #64748b; border-top: 1px solid rgba(255,255,255,0.05); text-align: center;">
    Transmitted directly to the official inbox: <strong style="color: #cbd5e1;">{}</strong>.<br/>
    BDS is a decentralized nationwide forum operating via digital channels and the Executive Panel.
  </div>
</div>"#,
        escape_html(&full_name),
        escape_html(&inquiry_type),
        custom_row_html,
        escape_html(&resolved_subject),
        email_html,
        phone_html,
        escape_html(&message),
        OFFICIAL_EMAIL
    );

    // 10. Persistent Local Storage
    let inquiry_record = serde_json::json!({
        "id": format!("inq_{}_{}", now_millis(), random_base36(5)),
        "fullName": full_name,
        "email": trimmed_email,
        "phone": full_phone,
        "inquiryType": inquiry_type,
        "specifyYourQuery": specify_query,
        "subject": resolved_subject,
        "message": message,
        "clientIp": client_ip,
        "timestamp": timestamp_iso,
    });

    {
        let _guard = state.contact_state.file_lock.lock().await;
        let mut existing = state.contact_state.read_inquiries_sync();
        existing.insert(0, inquiry_record.clone());
        if existing.len() > 500 {
            existing.truncate(500);
        }
        if let Err(e) = state.contact_state.write_inquiries_synced(&existing).await {
            tracing::warn!("Could not save inquiry locally: {e}");
        }
    }

    // 11. Attempt SMTP dispatch if configured
    let smtp_sent = try_send_smtp(
        &resolved_subject,
        &text_content,
        &html_content,
        &trimmed_email,
    )
    .await;

    let mailto_url = format!(
        "mailto:{OFFICIAL_EMAIL}?subject={}&body={}",
        urlencoding::encode(&resolved_subject),
        urlencoding::encode(&text_content)
    );

    Json(serde_json::json!({
        "success": true,
        "message": "Your inquiry has been successfully received.",
        "smtpSent": smtp_sent,
        "targetEmail": OFFICIAL_EMAIL,
        "mailtoUrl": mailto_url,
        "inquiry": inquiry_record,
    }))
    .into_response()
}

async fn try_send_smtp(
    subject: &str,
    text_body: &str,
    html_body: &str,
    reply_to: &str,
) -> bool {
    let Ok(host) = std::env::var("SMTP_HOST").map(|s| s.trim().to_string()) else {
        return false;
    };
    let Ok(user) = std::env::var("SMTP_USER").map(|s| s.trim().to_string()) else {
        return false;
    };
    let Ok(pass) = std::env::var("SMTP_PASS").map(|s| s.trim().to_string()) else {
        return false;
    };
    if host.is_empty() || user.is_empty() || pass.is_empty() {
        return false;
    }

    let port: u16 = std::env::var("SMTP_PORT")
        .ok()
        .and_then(|s| s.trim().parse().ok())
        .unwrap_or(587);
    let secure = std::env::var("SMTP_SECURE").as_deref() == Ok("true");

    let Ok(from_mbox) = format!("BDS Executive Panel Portal <{user}>").parse::<Mailbox>() else {
        return false;
    };
    let Ok(to_mbox) = OFFICIAL_EMAIL.parse::<Mailbox>() else {
        return false;
    };

    let mut builder = Message::builder()
        .from(from_mbox)
        .to(to_mbox)
        .subject(subject);

    if !reply_to.is_empty() {
        if let Ok(reply_mbox) = reply_to.parse::<Mailbox>() {
            builder = builder.reply_to(reply_mbox);
        }
    }

    let Ok(email) = builder.multipart(MultiPart::alternative_plain_html(
        text_body.to_string(),
        html_body.to_string(),
    )) else {
        return false;
    };

    // Keep ContentType import used if needed
    let _ = ContentType::TEXT_PLAIN;

    let creds = Credentials::new(user, pass);
    let transport_res = if secure {
        AsyncSmtpTransport::<Tokio1Executor>::relay(&host)
            .map(|b| b.port(port).credentials(creds).build())
    } else {
        AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&host)
            .map(|b| b.port(port).credentials(creds).build())
    };

    match transport_res {
        Ok(mailer) => match mailer.send(email).await {
            Ok(_) => true,
            Err(e) => {
                tracing::warn!("SMTP transmission fallback to direct routing: {e}");
                false
            }
        },
        Err(e) => {
            tracing::warn!("SMTP transport builder error: {e}");
            false
        }
    }
}
