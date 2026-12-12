use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;

use axum::extract::{ConnectInfo, State};
use axum::http::header::{COOKIE, RETRY_AFTER, SET_COOKIE, USER_AGENT};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use chrono::Local;
use cookie::Cookie;
use hmac::{Hmac, Mac};
use pbkdf2::pbkdf2_hmac;
use rand::rngs::OsRng;
use rand::{Rng, RngCore};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256, Sha512};
use subtle::ConstantTimeEq;
use tokio::sync::RwLock;

use crate::security::{
    build_csrf_cookie_header, constant_time_eq, extract_verified_client_ip,
    is_dev_localhost_exempt, issue_csrf_token, load_or_generate_secret, random_hex,
};
use crate::state::{now_millis, AppState};

type HmacSha256 = Hmac<Sha256>;

const PBKDF2_ITERATIONS: u32 = 210_000;
const SESSION_TTL_MS: i64 = 12 * 60 * 60 * 1000;
const SESSION_TTL_SECS: i64 = 12 * 60 * 60;
const REMEMBER_ME_TTL_SECS: i64 = 30 * 24 * 60 * 60;
const REMEMBER_ME_TTL_MS: i64 = REMEMBER_ME_TTL_SECS * 1000;
const LOGIN_MAX_ATTEMPTS: u32 = 5;
const LOGIN_LOCKOUT_MS: i64 = 15 * 60 * 1000;
const RESET_TTL_MS: i64 = 10 * 60 * 1000;
const RESET_MAX_ATTEMPTS: u32 = 3;

#[derive(Clone, Debug)]
pub struct ServerAdminUser {
    pub id: String,
    pub name: String,
    pub username: String,
    pub email: String,
    pub role: String,
    pub designation: String,
    pub status: String,
    #[allow(dead_code)]
    pub last_login: String,
    #[allow(dead_code)]
    pub created_at: String,
    pub password_hash: String,
    pub salt: String,
    pub permissions: Option<Vec<String>>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SanitizedUser {
    pub id: String,
    pub name: String,
    pub username: String,
    pub email: String,
    pub role: String,
    pub designation: String,
    pub status: String,
    pub last_login: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub permissions: Option<Vec<String>>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionPayload {
    pub user_id: String,
    pub role: String,
    pub email: String,
    pub jti: String,
    pub ip_hash: String,
    pub ua_hash: String,
    pub exp: i64,
}

#[derive(Clone, Debug, Default)]
struct RateLimitRecord {
    attempts: u32,
    blocked_until: i64,
}

#[derive(Clone, Debug)]
struct ResetChallenge {
    code_hash: String,
    expires_at: i64,
    attempts: u32,
}

pub struct AuthState {
    users: RwLock<Vec<ServerAdminUser>>,
    ip_rate_limits: RwLock<HashMap<String, RateLimitRecord>>,
    id_rate_limits: RwLock<HashMap<String, RateLimitRecord>>,
    reset_rate_limits: RwLock<HashMap<String, RateLimitRecord>>,
    reset_challenges: RwLock<HashMap<String, ResetChallenge>>,
    revoked_jtis: RwLock<HashMap<String, i64>>,
    auth_pepper: String,
    session_secret: String,
    cookie_secure: bool,
}

impl AuthState {
    pub fn new() -> Self {
        let is_production = std::env::var("NODE_ENV").as_deref() == Ok("production");
        let auth_pepper = load_or_generate_secret(
            "BDS_AUTH_PEPPER",
            "bds_apex_forum_secret_salt_1991",
            is_production,
        );
        let session_secret = load_or_generate_secret(
            "BDS_SESSION_SECRET",
            "bds_secure_session_token_key_2026_apex",
            is_production,
        );
        let cookie_secure =
            is_production || std::env::var("BDS_COOKIE_SECURE").as_deref() == Ok("true");

        let chairman_pass = std::env::var("BDS_CHAIRMAN_PASSWORD")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "password123".to_string());
        let deputy_pass = std::env::var("BDS_DEPUTY_PASSWORD")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "password123".to_string());
        let admin_pass = std::env::var("BDS_ADMIN_INITIAL_PASSWORD")
            .or_else(|_| std::env::var("BDS_ADMIN_PASSWORD"))
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "admin".to_string());

        let salt1 = generate_salt();
        let salt2 = generate_salt();
        let salt3 = generate_salt();

        let users = vec![
            ServerAdminUser {
                id: "usr-1".to_string(),
                name: "Zaman Apple".to_string(),
                username: "chairman".to_string(),
                email: "chairman@bds.org.bd".to_string(),
                role: "Super Admin".to_string(),
                designation: "Chairman, Bangladesh Debaters Society".to_string(),
                status: "Active".to_string(),
                last_login: "Active Now".to_string(),
                created_at: "1991-10-15".to_string(),
                password_hash: hash_password(&chairman_pass, &salt1, &auth_pepper),
                salt: salt1,
                permissions: None,
            },
            ServerAdminUser {
                id: "usr-2".to_string(),
                name: "Soumitra Rakshit".to_string(),
                username: "deputy".to_string(),
                email: "deputy@bds.org.bd".to_string(),
                role: "Super Admin".to_string(),
                designation: "Deputy Chairman, Bangladesh Debaters Society".to_string(),
                status: "Active".to_string(),
                last_login: "Active Now".to_string(),
                created_at: "2024-01-10".to_string(),
                password_hash: hash_password(&deputy_pass, &salt2, &auth_pepper),
                salt: salt2,
                permissions: None,
            },
            ServerAdminUser {
                id: "usr-3".to_string(),
                name: "Executive Administrator".to_string(),
                username: "admin".to_string(),
                email: "admin@bds.org.bd".to_string(),
                role: "Super Admin".to_string(),
                designation: "Executive Operations Director".to_string(),
                status: "Active".to_string(),
                last_login: "Active Now".to_string(),
                created_at: "2025-06-01".to_string(),
                password_hash: hash_password(&admin_pass, &salt3, &auth_pepper),
                salt: salt3,
                permissions: Some(vec![
                    "dashboard".to_string(),
                    "tournaments".to_string(),
                    "circuit".to_string(),
                    "registrations".to_string(),
                    "forms".to_string(),
                    "users".to_string(),
                    "settings".to_string(),
                    "notices".to_string(),
                    "resources".to_string(),
                ]),
            },
        ];

        Self {
            users: RwLock::new(users),
            ip_rate_limits: RwLock::new(HashMap::new()),
            id_rate_limits: RwLock::new(HashMap::new()),
            reset_rate_limits: RwLock::new(HashMap::new()),
            reset_challenges: RwLock::new(HashMap::new()),
            revoked_jtis: RwLock::new(HashMap::new()),
            auth_pepper,
            session_secret,
            cookie_secure,
        }
    }
}

pub fn hash_password(password: &str, salt: &str, pepper: &str) -> String {
    let input = format!("{password}{pepper}");
    let mut out = [0u8; 64];
    pbkdf2_hmac::<Sha512>(input.as_bytes(), salt.as_bytes(), PBKDF2_ITERATIONS, &mut out);
    hex::encode(out)
}

fn generate_salt() -> String {
    let mut bytes = [0u8; 16];
    OsRng.fill_bytes(&mut bytes);
    hex::encode(bytes)
}

fn hash_binding(value: &str, secret: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(secret.as_bytes());
    hasher.update(b":");
    hasher.update(value.as_bytes());
    let full = hex::encode(hasher.finalize());
    full.chars().take(16).collect()
}

fn extract_ua(headers: &HeaderMap) -> &str {
    headers
        .get(USER_AGENT)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
}

async fn check_bucket_limit(
    map: &RwLock<HashMap<String, RateLimitRecord>>,
    key: &str,
    max_attempts: u32,
) -> (bool, u32, Option<i64>) {
    let now = now_millis();
    let mut limits = map.write().await;
    if limits.len() > 10_000 {
        limits.retain(|_, r| r.blocked_until > now);
    }

    if let Some(record) = limits.get(key) {
        if record.blocked_until > now {
            let retry_after = ((record.blocked_until - now + 999) / 1000).max(1);
            return (false, 0, Some(retry_after));
        }
        if record.blocked_until > 0 && record.blocked_until <= now {
            limits.remove(key);
            return (true, max_attempts, None);
        }
        let remaining = max_attempts.saturating_sub(record.attempts);
        return (true, remaining, None);
    }

    (true, max_attempts, None)
}

async fn record_bucket_failure(
    map: &RwLock<HashMap<String, RateLimitRecord>>,
    key: &str,
    max_attempts: u32,
    lockout_ms: i64,
) -> (u32, bool) {
    let now = now_millis();
    let mut limits = map.write().await;
    let record = limits.entry(key.to_string()).or_default();
    record.attempts += 1;

    if record.attempts >= max_attempts {
        record.blocked_until = now + lockout_ms;
        (0, true)
    } else {
        (max_attempts - record.attempts, false)
    }
}

async fn clear_bucket(map: &RwLock<HashMap<String, RateLimitRecord>>, key: &str) {
    let mut limits = map.write().await;
    limits.remove(key);
}

pub fn create_session_token(
    user: &SanitizedUser,
    session_secret: &str,
    client_ip: &str,
    user_agent: &str,
    ttl_ms: i64,
) -> String {
    let payload = SessionPayload {
        user_id: user.id.clone(),
        role: user.role.clone(),
        email: user.email.clone(),
        jti: random_hex(16),
        ip_hash: hash_binding(client_ip, session_secret),
        ua_hash: hash_binding(user_agent, session_secret),
        exp: now_millis() + ttl_ms,
    };
    let json = serde_json::to_vec(&payload).unwrap_or_default();
    let data = URL_SAFE_NO_PAD.encode(json);

    let mut mac = HmacSha256::new_from_slice(session_secret.as_bytes())
        .expect("HMAC can take key of any size");
    mac.update(data.as_bytes());
    let sig = URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes());

    format!("{data}.{sig}")
}

pub fn verify_session_token(token: &str, session_secret: &str) -> Option<SessionPayload> {
    let (data, signature) = token.split_once('.')?;
    if data.is_empty() || signature.is_empty() {
        return None;
    }

    let mut mac = HmacSha256::new_from_slice(session_secret.as_bytes()).ok()?;
    mac.update(data.as_bytes());
    let expected_sig = URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes());

    let sig_bytes = signature.as_bytes();
    let exp_bytes = expected_sig.as_bytes();
    if sig_bytes.len() != exp_bytes.len() || !bool::from(sig_bytes.ct_eq(exp_bytes)) {
        return None;
    }

    let decoded = URL_SAFE_NO_PAD.decode(data).ok()?;
    let payload: SessionPayload = serde_json::from_slice(&decoded).ok()?;
    if now_millis() > payload.exp {
        return None;
    }

    Some(payload)
}

fn session_cookie_name(cookie_secure: bool) -> &'static str {
    if cookie_secure {
        "__Host-bds_session"
    } else {
        "bds_session"
    }
}

fn extract_session_cookie_value(headers: &HeaderMap, cookie_secure: bool) -> Option<String> {
    let cookie_hdr = headers.get(COOKIE)?.to_str().ok()?;
    let target_name = session_cookie_name(cookie_secure);
    for cookie in Cookie::split_parse(cookie_hdr).flatten() {
        if cookie.name() == target_name || cookie.name() == "bds_session" {
            return Some(cookie.value().to_string());
        }
    }
    None
}

pub async fn is_admin_request_async(headers: &HeaderMap, state: &AppState) -> bool {
    let Some(token) = extract_session_cookie_value(headers, state.auth_state.cookie_secure) else {
        return false;
    };
    let Some(payload) = verify_session_token(&token, &state.auth_state.session_secret) else {
        return false;
    };
    let revoked = state.auth_state.revoked_jtis.read().await;
    !revoked.contains_key(&payload.jti)
}

pub async fn resolve_session_actor(
    headers: &HeaderMap,
    state: &AppState,
) -> Option<(String, String, String, String)> {
    let token = extract_session_cookie_value(headers, state.auth_state.cookie_secure)?;
    let payload = verify_session_token(&token, &state.auth_state.session_secret)?;
    {
        let revoked = state.auth_state.revoked_jtis.read().await;
        if revoked.contains_key(&payload.jti) {
            return None;
        }
    }
    let users = state.auth_state.users.read().await;
    if let Some(u) = users.iter().find(|u| u.id == payload.user_id) {
        Some((u.id.clone(), u.name.clone(), u.email.clone(), u.role.clone()))
    } else {
        Some((
            payload.user_id,
            payload.email.clone(),
            payload.email,
            payload.role,
        ))
    }
}

fn build_session_cookie_header(value: &str, max_age: i64, secure: bool) -> String {
    let name = session_cookie_name(secure);
    let secure_attr = if secure { "; Secure" } else { "" };
    format!("{name}={value}; HttpOnly; SameSite=Strict; Path=/; Max-Age={max_age}{secure_attr}")
}

pub async fn get_csrf(State(state): State<Arc<AppState>>) -> Response {
    let token = issue_csrf_token(&state.security_state.csrf_secret);
    let cookie_val = build_csrf_cookie_header(
        &token,
        SESSION_TTL_SECS,
        state.auth_state.cookie_secure,
    );
    let mut resp = Json(serde_json::json!({
        "success": true,
        "csrfToken": token,
    }))
    .into_response();

    if let Ok(hv) = HeaderValue::from_str(&cookie_val) {
        resp.headers_mut().insert(SET_COOKIE, hv);
    }
    resp
}

#[derive(Deserialize)]
struct LoginRequest {
    identifier: Option<String>,
    password: Option<String>,
    #[serde(default, alias = "rememberMe")]
    remember_me: bool,
}

pub async fn login(
    State(state): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let ip = extract_verified_client_ip(Some(peer), &headers, &state);

    if !is_dev_localhost_exempt(&ip, &state) {
        let (allowed, _remaining, retry_after) =
            check_bucket_limit(&state.auth_state.ip_rate_limits, &ip, LOGIN_MAX_ATTEMPTS).await;
        if !allowed {
            let retry_secs = retry_after.unwrap_or(900);
            let payload = serde_json::json!({
                "success": false,
                "error": format!("Too many consecutive failed attempts. Retry after {retry_secs}s."),
                "isLocked": true,
                "retryAfter": retry_secs,
            });
            let mut resp = (StatusCode::TOO_MANY_REQUESTS, Json(payload)).into_response();
            if let Ok(hv) = HeaderValue::from_str(&retry_secs.to_string()) {
                resp.headers_mut().insert(RETRY_AFTER, hv);
            }
            return resp;
        }
    }

    let req: LoginRequest = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Invalid authentication request."
                })),
            )
                .into_response();
        }
    };

    let clean_id = req.identifier.unwrap_or_default().trim().to_lowercase();
    let clean_pass = req.password.unwrap_or_default().trim().to_string();

    if clean_id.is_empty() || clean_pass.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Username/email and password are required."
            })),
        )
            .into_response();
    }

    if !is_dev_localhost_exempt(&ip, &state) {
        let (id_allowed, _, retry_after) =
            check_bucket_limit(&state.auth_state.id_rate_limits, &clean_id, LOGIN_MAX_ATTEMPTS)
                .await;
        if !id_allowed {
            let retry_secs = retry_after.unwrap_or(900);
            return (
                StatusCode::TOO_MANY_REQUESTS,
                Json(serde_json::json!({
                    "success": false,
                    "error": format!("Account temporarily locked. Retry after {retry_secs}s."),
                    "isLocked": true,
                    "retryAfter": retry_secs,
                })),
            )
                .into_response();
        }
    }

    let matched_user = {
        let users = state.auth_state.users.read().await;
        users
            .iter()
            .find(|u| {
                u.username.to_lowercase() == clean_id
                    || u.email.to_lowercase() == clean_id
                    || (clean_id == "bddebaterssociety@gmail.com" && u.username == "admin")
            })
            .cloned()
    };

    let authenticated_user = match matched_user {
        Some(matched) => {
            let computed =
                hash_password(&clean_pass, &matched.salt, &state.auth_state.auth_pepper);
            if constant_time_eq(&computed, &matched.password_hash) {
                Some(SanitizedUser {
                    id: matched.id,
                    name: matched.name,
                    username: matched.username,
                    email: matched.email,
                    role: matched.role,
                    designation: matched.designation,
                    status: matched.status,
                    last_login: Local::now().format("%I:%M %p").to_string(),
                    permissions: matched.permissions,
                })
            } else {
                None
            }
        }
        None => {
            // Constant-time dummy work to prevent username enumeration via timing
            let _ = hash_password(
                &clean_pass,
                "0123456789abcdef0123456789abcdef",
                &state.auth_state.auth_pepper,
            );
            None
        }
    };

    let Some(user) = authenticated_user else {
        let (rem_ip, blk_ip) = record_bucket_failure(
            &state.auth_state.ip_rate_limits,
            &ip,
            LOGIN_MAX_ATTEMPTS,
            LOGIN_LOCKOUT_MS,
        )
        .await;
        let (_, blk_id) = record_bucket_failure(
            &state.auth_state.id_rate_limits,
            &clean_id,
            LOGIN_MAX_ATTEMPTS,
            LOGIN_LOCKOUT_MS,
        )
        .await;
        let is_blocked = blk_ip || blk_id;
        let error_msg = if is_blocked {
            "Account locked due to 5 consecutive failed attempts. Please wait 15 minutes."
                .to_string()
        } else {
            let suffix = if rem_ip == 1 { "" } else { "s" };
            format!(
                "Invalid username, email, or password. ({rem_ip} attempt{suffix} remaining before lockout)"
            )
        };

        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({
                "success": false,
                "error": error_msg,
                "isLocked": is_blocked,
                "remainingAttempts": rem_ip,
            })),
        )
            .into_response();
    };

    clear_bucket(&state.auth_state.ip_rate_limits, &ip).await;
    clear_bucket(&state.auth_state.id_rate_limits, &clean_id).await;

    let ua = extract_ua(&headers);
    let ttl_secs = if req.remember_me { REMEMBER_ME_TTL_SECS } else { SESSION_TTL_SECS };
    let ttl_ms = if req.remember_me { REMEMBER_ME_TTL_MS } else { SESSION_TTL_MS };
    let token = create_session_token(&user, &state.auth_state.session_secret, &ip, ua, ttl_ms);
    let session_cookie = build_session_cookie_header(
        &token,
        ttl_secs,
        state.auth_state.cookie_secure,
    );
    let csrf_token = issue_csrf_token(&state.security_state.csrf_secret);
    let csrf_cookie = build_csrf_cookie_header(
        &csrf_token,
        ttl_secs,
        state.auth_state.cookie_secure,
    );

    let mut resp = Json(serde_json::json!({
        "success": true,
        "user": user,
        "csrfToken": csrf_token,
        "message": "Authentication successful."
    }))
    .into_response();

    if let Ok(hv) = HeaderValue::from_str(&session_cookie) {
        resp.headers_mut().append(SET_COOKIE, hv);
    }
    if let Ok(hv) = HeaderValue::from_str(&csrf_cookie) {
        resp.headers_mut().append(SET_COOKIE, hv);
    }

    crate::audit::record_system_action(
        &state,
        Some(peer),
        &headers,
        (&user.id, &user.name, &user.email, &user.role),
        "LOGIN",
        "Auth",
        format!("Signed in to executive desk ({})", user.role),
        Some(user.id.clone()),
    )
    .await;

    resp
}

pub async fn logout(State(state): State<Arc<AppState>>, headers: HeaderMap) -> Response {
    let actor = resolve_session_actor(&headers, &state).await;
    if let Some(token) = extract_session_cookie_value(&headers, state.auth_state.cookie_secure) {
        if let Some(payload) = verify_session_token(&token, &state.auth_state.session_secret) {
            let mut revoked = state.auth_state.revoked_jtis.write().await;
            let now = now_millis();
            if revoked.len() > 10_000 {
                revoked.retain(|_, exp| *exp > now);
            }
            revoked.insert(payload.jti, payload.exp);
        }
    }

    if let Some((uid, uname, uemail, urole)) = actor {
        crate::audit::record_system_action(
            &state,
            None,
            &headers,
            (&uid, &uname, &uemail, &urole),
            "LOGOUT",
            "Auth",
            "Signed out from executive desk",
            Some(uid.clone()),
        )
        .await;
    }

    let cookie_val = build_session_cookie_header("", 0, state.auth_state.cookie_secure);
    let mut resp = Json(serde_json::json!({
        "success": true,
        "message": "Logged out."
    }))
    .into_response();

    if let Ok(hv) = HeaderValue::from_str(&cookie_val) {
        resp.headers_mut().insert(SET_COOKIE, hv);
    }

    resp
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ResetPasswordRequest {
    identifier: Option<String>,
    action: Option<String>,
    code: Option<String>,
    new_password: Option<String>,
}

pub async fn reset_password(
    State(state): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let ip = extract_verified_client_ip(Some(peer), &headers, &state);

    if !is_dev_localhost_exempt(&ip, &state) {
        let (allowed, _, retry_after) =
            check_bucket_limit(&state.auth_state.reset_rate_limits, &ip, 3).await;
        if !allowed {
            let secs = retry_after.unwrap_or(900);
            return (
                StatusCode::TOO_MANY_REQUESTS,
                Json(serde_json::json!({
                    "success": false,
                    "error": format!("Too many password reset requests. Retry after {secs}s.")
                })),
            )
                .into_response();
        }
    }

    let req: ResetPasswordRequest = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Invalid password reset request."
                })),
            )
                .into_response();
        }
    };

    let clean_id = req.identifier.unwrap_or_default().trim().to_lowercase();
    if clean_id.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Please enter your username or registered email address."
            })),
        )
            .into_response();
    }

    if req.action.as_deref() == Some("RESET_PASSWORD") {
        let code = req.code.unwrap_or_default().trim().to_string();
        let new_pass = req.new_password.unwrap_or_default().trim().to_string();

        if code.len() != 6 || !code.chars().all(|c| c.is_ascii_digit()) {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "A valid 6-digit verification code is required."
                })),
            )
                .into_response();
        }

        if new_pass.len() < 10 {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "New password must be at least 10 characters long."
                })),
            )
                .into_response();
        }

        let now = now_millis();
        let provided_hash = hash_binding(&code, &state.auth_state.session_secret);
        let mut challenges = state.auth_state.reset_challenges.write().await;

        let valid = match challenges.get_mut(&clean_id) {
            Some(ch) if ch.expires_at >= now && ch.attempts < RESET_MAX_ATTEMPTS => {
                if constant_time_eq(&provided_hash, &ch.code_hash) {
                    true
                } else {
                    ch.attempts += 1;
                    if ch.attempts >= RESET_MAX_ATTEMPTS {
                        challenges.remove(&clean_id);
                    }
                    false
                }
            }
            _ => false,
        };

        if !valid {
            let _ = record_bucket_failure(
                &state.auth_state.reset_rate_limits,
                &ip,
                3,
                LOGIN_LOCKOUT_MS,
            )
            .await;
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Invalid or expired verification code."
                })),
            )
                .into_response();
        }
        challenges.remove(&clean_id);
        drop(challenges);

        let mut users = state.auth_state.users.write().await;
        if let Some(user) = users.iter_mut().find(|u| {
            u.username.to_lowercase() == clean_id || u.email.to_lowercase() == clean_id
        }) {
            let new_salt = generate_salt();
            let new_hash = hash_password(&new_pass, &new_salt, &state.auth_state.auth_pepper);
            user.salt = new_salt;
            user.password_hash = new_hash;
        }

        return Json(serde_json::json!({
            "success": true,
            "message": "Password updated successfully."
        }))
        .into_response();
    }

    // Action: request OTP
    let _ = record_bucket_failure(
        &state.auth_state.reset_rate_limits,
        &ip,
        3,
        LOGIN_LOCKOUT_MS,
    )
    .await;

    let verification_code = OsRng.gen_range(100_000..=999_999).to_string();
    let code_hash = hash_binding(&verification_code, &state.auth_state.session_secret);
    let expires_at = now_millis() + RESET_TTL_MS;

    {
        let mut challenges = state.auth_state.reset_challenges.write().await;
        challenges.retain(|_, ch| ch.expires_at > now_millis());
        challenges.insert(
            clean_id.clone(),
            ResetChallenge {
                code_hash,
                expires_at,
                attempts: 0,
            },
        );
    }

    if !state.security_state.is_production {
        tracing::info!(
            "[DEV ONLY] Password reset OTP generated for '{clean_id}': {verification_code}"
        );
    }

    // Never return the OTP code or delivery payload in the HTTP response.
    Json(serde_json::json!({
        "success": true,
        "message": "If an executive account matches that identifier, a 6-digit verification code has been dispatched."
    }))
    .into_response()
}
