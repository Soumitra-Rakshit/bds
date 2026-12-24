use std::collections::HashMap;
use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use axum::extract::{ConnectInfo, State};
use axum::http::header::{CACHE_CONTROL, COOKIE, PRAGMA, RETRY_AFTER, SET_COOKIE, USER_AGENT, VARY};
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
    is_dev_localhost_exempt, issue_csrf_token, load_or_persist_secret, random_hex,
};
use crate::state::{now_millis, AppState};

type HmacSha256 = Hmac<Sha256>;

const PBKDF2_ITERATIONS: u32 = 210_000;
const SESSION_TTL_MS: i64 = 12 * 60 * 60 * 1000;
const SESSION_TTL_SECS: i64 = 12 * 60 * 60;
const REMEMBER_ME_TTL_SECS: i64 = 30 * 24 * 60 * 60;
const REMEMBER_ME_TTL_MS: i64 = REMEMBER_ME_TTL_SECS * 1000;
const ONLINE_PRESENCE_TTL_MS: i64 = 5 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS: u32 = 5;
const LOGIN_LOCKOUT_MS: i64 = 15 * 60 * 1000;
const RESET_TTL_MS: i64 = 10 * 60 * 1000;
const RESET_MAX_ATTEMPTS: u32 = 5;
const RESET_REQUEST_MAX_PER_WINDOW: u32 = 5;
const RESET_RESEND_COOLDOWN_MS: i64 = 45 * 1000;
const RESET_MIN_PASSWORD_LEN: usize = 8;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerAdminUser {
    pub id: String,
    pub name: String,
    pub username: String,
    pub email: String,
    #[serde(default)]
    pub recovery_email: String,
    pub role: String,
    pub designation: String,
    pub status: String,
    #[serde(default)]
    pub avatar_url: String,
    #[serde(default)]
    pub last_login: String,
    #[serde(default)]
    pub created_at: String,
    pub password_hash: String,
    pub salt: String,
    #[serde(default)]
    pub permissions: Option<Vec<String>>,
    #[serde(default)]
    pub trusted_ips: Vec<String>,
    #[serde(default)]
    pub token_version: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PasswordOverride {
    password_hash: String,
    salt: String,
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
    pub avatar_url: String,
    pub last_login: String,
    pub created_at: String,
    #[serde(default)]
    pub is_online: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub permissions: Option<Vec<String>>,
}

impl ServerAdminUser {
    pub fn to_sanitized(&self) -> SanitizedUser {
        self.to_sanitized_with_presence(false)
    }

    pub fn to_sanitized_with_presence(&self, is_online: bool) -> SanitizedUser {
        SanitizedUser {
            id: self.id.clone(),
            name: self.name.clone(),
            username: self.username.clone(),
            email: self.email.clone(),
            role: self.role.clone(),
            designation: self.designation.clone(),
            status: self.status.clone(),
            avatar_url: self.avatar_url.clone(),
            last_login: self.last_login.clone(),
            created_at: self.created_at.clone(),
            is_online,
            permissions: self.permissions.clone(),
        }
    }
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
    #[serde(default)]
    pub remember_me: bool,
    #[serde(default)]
    pub token_version: u64,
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
    sent_at: i64,
    attempts: u32,
}

#[derive(Clone, Debug)]
struct LoginOtpChallenge {
    user_id: String,
    ip: String,
    remember_me: bool,
    code_hash: String,
    expires_at: i64,
    sent_at: i64,
    attempts: u32,
}

pub struct AuthState {
    users: RwLock<Vec<ServerAdminUser>>,
    users_path: PathBuf,
    ip_rate_limits: RwLock<HashMap<String, RateLimitRecord>>,
    id_rate_limits: RwLock<HashMap<String, RateLimitRecord>>,
    reset_rate_limits: RwLock<HashMap<String, RateLimitRecord>>,
    reset_challenges: RwLock<HashMap<String, ResetChallenge>>,
    login_otp_challenges: RwLock<HashMap<String, LoginOtpChallenge>>,
    revoked_jtis: RwLock<HashMap<String, i64>>,
    active_presence: RwLock<HashMap<String, i64>>,
    auth_pepper: String,
    session_secret: String,
    cookie_secure: bool,
}

fn resolve_recovery_email(env_key: &str, default_email: &str) -> String {
    if let Ok(val) = std::env::var(env_key) {
        let trimmed = val.trim().to_string();
        if !trimmed.is_empty() {
            return trimmed;
        }
    }
    if default_email.ends_with("@bds.org.bd") {
        if let Ok(fallback) = std::env::var("BDS_OTP_FALLBACK_EMAIL") {
            let trimmed = fallback.trim().to_string();
            if !trimmed.is_empty() {
                return trimmed;
            }
        }
    }
    default_email.to_string()
}

fn load_password_overrides(path: &Path) -> HashMap<String, PasswordOverride> {
    let Ok(raw) = std::fs::read_to_string(path) else {
        return HashMap::new();
    };
    serde_json::from_str::<HashMap<String, PasswordOverride>>(&raw).unwrap_or_default()
}

fn load_persisted_users(path: &Path) -> Option<Vec<ServerAdminUser>> {
    let raw = std::fs::read_to_string(path).ok()?;
    let users = serde_json::from_str::<Vec<ServerAdminUser>>(&raw).ok()?;
    if users.is_empty() {
        None
    } else {
        Some(users)
    }
}

async fn save_users_synced(path: &Path, users: &[ServerAdminUser]) -> Result<(), String> {
    let bytes = serde_json::to_vec_pretty(users).map_err(|e| e.to_string())?;
    crate::state::atomic_write_json_synced(path, &bytes).await
}

pub fn find_user_index(users: &[ServerAdminUser], clean_id: &str) -> Option<usize> {
    users.iter().position(|u| {
        u.username.to_lowercase() == clean_id
            || u.email.to_lowercase() == clean_id
            || u.recovery_email.to_lowercase() == clean_id
            || ((clean_id == "chairman@bds.org.bd" || clean_id == "chairman@bddebaterssociety.org")
                && u.id == "usr-1")
            || ((clean_id == "deputy@bds.org.bd" || clean_id == "deputy@bddebaterssociety.org")
                && u.id == "usr-2")
            || ((clean_id == "admin@bds.org.bd"
                || clean_id == "admin@bddebaterssociety.org"
                || clean_id == "bddebaterssociety@gmail.com")
                && (u.id == "usr-3" || u.username == "admin"))
    })
}

impl AuthState {
    pub fn new(data_dir: &Path) -> Self {
        let is_production = std::env::var("NODE_ENV").as_deref() == Ok("production");
        let auth_pepper = load_or_persist_secret(
            data_dir,
            "BDS_AUTH_PEPPER",
            "bds_apex_forum_secret_salt_1991",
            is_production,
        );
        let session_secret = load_or_persist_secret(
            data_dir,
            "BDS_SESSION_SECRET",
            "bds_secure_session_token_key_2026_apex",
            is_production,
        );
        let cookie_secure =
            is_production || std::env::var("BDS_COOKIE_SECURE").as_deref() == Ok("true");

        let chairman_pass = std::env::var("BDS_CHAIRMAN_PASSWORD")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| {
                if is_production {
                    tracing::warn!("[SECURITY] BDS_CHAIRMAN_PASSWORD not set in production; generated random initial password.");
                    random_hex(24)
                } else {
                    "password123".to_string()
                }
            });
        let deputy_pass = std::env::var("BDS_DEPUTY_PASSWORD")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| {
                if is_production {
                    tracing::warn!("[SECURITY] BDS_DEPUTY_PASSWORD not set in production; generated random initial password.");
                    random_hex(24)
                } else {
                    "password123".to_string()
                }
            });
        let admin_pass = std::env::var("BDS_ADMIN_INITIAL_PASSWORD")
            .or_else(|_| std::env::var("BDS_ADMIN_PASSWORD"))
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| {
                if is_production {
                    tracing::warn!("[SECURITY] BDS_ADMIN_INITIAL_PASSWORD not set in production; generated random initial password.");
                    random_hex(24)
                } else {
                    "admin".to_string()
                }
            });

        let salt1 = generate_salt();
        let salt2 = generate_salt();
        let salt3 = generate_salt();

        let chairman_recovery = resolve_recovery_email("BDS_CHAIRMAN_EMAIL", "chairman@bds.org.bd");
        let deputy_recovery = resolve_recovery_email("BDS_DEPUTY_EMAIL", "deputy@bds.org.bd");
        let admin_recovery =
            resolve_recovery_email("BDS_ADMIN_EMAIL", "bddebaterssociety@gmail.com");

        let mut users = vec![
            ServerAdminUser {
                id: "usr-1".to_string(),
                name: "Zaman Apple".to_string(),
                username: "chairman".to_string(),
                email: chairman_recovery.clone(),
                recovery_email: chairman_recovery.clone(),
                role: "Super Admin".to_string(),
                designation: "Chairman, Bangladesh Debaters Society".to_string(),
                status: "Active".to_string(),
                avatar_url: String::new(),
                last_login: "Never".to_string(),
                created_at: "1991-10-15".to_string(),
                password_hash: hash_password(&chairman_pass, &salt1, &auth_pepper),
                salt: salt1,
                permissions: None,
                trusted_ips: Vec::new(),
                token_version: 0,
            },
            ServerAdminUser {
                id: "usr-2".to_string(),
                name: "Soumitra Rakshit".to_string(),
                username: "deputy".to_string(),
                email: deputy_recovery.clone(),
                recovery_email: deputy_recovery.clone(),
                role: "Super Admin".to_string(),
                designation: "Deputy Chairman, Bangladesh Debaters Society".to_string(),
                status: "Active".to_string(),
                avatar_url: String::new(),
                last_login: "Never".to_string(),
                created_at: "2024-01-10".to_string(),
                password_hash: hash_password(&deputy_pass, &salt2, &auth_pepper),
                salt: salt2,
                permissions: None,
                trusted_ips: Vec::new(),
                token_version: 0,
            },
            ServerAdminUser {
                id: "usr-3".to_string(),
                name: "Executive Administrator".to_string(),
                username: "admin".to_string(),
                email: admin_recovery.clone(),
                recovery_email: admin_recovery.clone(),
                role: "Super Admin".to_string(),
                designation: "Executive Operations Director".to_string(),
                status: "Active".to_string(),
                avatar_url: String::new(),
                last_login: "Never".to_string(),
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
                trusted_ips: Vec::new(),
                token_version: 0,
            },
        ];

        let users_path = data_dir.join("auth-users.json");
        let overrides_path = data_dir.join("auth-overrides.json");
        if let Some(mut persisted) = load_persisted_users(&users_path) {
            for u in &mut persisted {
                if u.recovery_email.is_empty() {
                    u.recovery_email = u.email.clone();
                }
                if u.id == "usr-1" && u.email.ends_with("@bds.org.bd") && !chairman_recovery.ends_with("@bds.org.bd") {
                    u.email = chairman_recovery.clone();
                    u.recovery_email = chairman_recovery.clone();
                } else if u.id == "usr-2" && u.email.ends_with("@bds.org.bd") && !deputy_recovery.ends_with("@bds.org.bd") {
                    u.email = deputy_recovery.clone();
                    u.recovery_email = deputy_recovery.clone();
                } else if u.id == "usr-3" && u.email.ends_with("@bds.org.bd") && !admin_recovery.ends_with("@bds.org.bd") {
                    u.email = admin_recovery.clone();
                    u.recovery_email = admin_recovery.clone();
                }
            }
            users = persisted;
        } else {
            let overrides = load_password_overrides(&overrides_path);
            for user in &mut users {
                if let Some(ov) = overrides.get(&user.id) {
                    if !ov.password_hash.is_empty() && !ov.salt.is_empty() {
                        user.password_hash = ov.password_hash.clone();
                        user.salt = ov.salt.clone();
                    }
                }
            }
        }

        Self {
            users: RwLock::new(users),
            users_path,
            ip_rate_limits: RwLock::new(HashMap::new()),
            id_rate_limits: RwLock::new(HashMap::new()),
            reset_rate_limits: RwLock::new(HashMap::new()),
            reset_challenges: RwLock::new(HashMap::new()),
            login_otp_challenges: RwLock::new(HashMap::new()),
            revoked_jtis: RwLock::new(HashMap::new()),
            active_presence: RwLock::new(HashMap::new()),
            auth_pepper,
            session_secret,
            cookie_secure,
        }
    }

    pub async fn reload_from_disk(&self) {
        if let Some(mut persisted) = load_persisted_users(&self.users_path) {
            let chairman_recovery = resolve_recovery_email("BDS_CHAIRMAN_EMAIL", "chairman@bds.org.bd");
            let deputy_recovery = resolve_recovery_email("BDS_DEPUTY_EMAIL", "deputy@bds.org.bd");
            let admin_recovery = resolve_recovery_email("BDS_ADMIN_EMAIL", "bddebaterssociety@gmail.com");
            for u in &mut persisted {
                if u.recovery_email.is_empty() {
                    u.recovery_email = u.email.clone();
                }
                if u.id == "usr-1" && u.email.ends_with("@bds.org.bd") && !chairman_recovery.ends_with("@bds.org.bd") {
                    u.email = chairman_recovery.clone();
                    u.recovery_email = chairman_recovery.clone();
                } else if u.id == "usr-2" && u.email.ends_with("@bds.org.bd") && !deputy_recovery.ends_with("@bds.org.bd") {
                    u.email = deputy_recovery.clone();
                    u.recovery_email = deputy_recovery.clone();
                } else if u.id == "usr-3" && u.email.ends_with("@bds.org.bd") && !admin_recovery.ends_with("@bds.org.bd") {
                    u.email = admin_recovery.clone();
                    u.recovery_email = admin_recovery.clone();
                }
            }
            let mut guard = self.users.write().await;
            *guard = persisted;
        }
    }

    #[cfg(test)]
    pub async fn users_snapshot(&self) -> Vec<ServerAdminUser> {
        self.users.read().await.clone()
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
    remember_me: bool,
) -> String {
    create_session_token_with_version(
        user,
        session_secret,
        client_ip,
        user_agent,
        ttl_ms,
        remember_me,
        0,
    )
}

pub fn create_session_token_with_version(
    user: &SanitizedUser,
    session_secret: &str,
    client_ip: &str,
    user_agent: &str,
    ttl_ms: i64,
    remember_me: bool,
    token_version: u64,
) -> String {
    let payload = SessionPayload {
        user_id: user.id.clone(),
        role: user.role.clone(),
        email: user.email.clone(),
        jti: random_hex(16),
        ip_hash: hash_binding(client_ip, session_secret),
        ua_hash: hash_binding(user_agent, session_secret),
        exp: now_millis() + ttl_ms,
        remember_me,
        token_version,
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
        if cookie.name() == target_name {
            return Some(cookie.value().to_string());
        }
    }
    None
}

fn resolve_request_ip_from_headers(headers: &HeaderMap) -> Option<String> {
    if let Some(val) = headers.get("x-bds-verified-ip").and_then(|v| v.to_str().ok()) {
        let trimmed = val.trim();
        if !trimmed.is_empty() {
            return Some(trimmed.to_string());
        }
    }
    crate::security::extract_client_ip_from_headers(headers)
}

fn ip_matches_trusted(known: &str, current: &str) -> bool {
    if known == current {
        return true;
    }
    if let (Ok(a), Ok(b)) = (known.parse::<std::net::IpAddr>(), current.parse::<std::net::IpAddr>()) {
        return match (a, b) {
            (std::net::IpAddr::V4(va), std::net::IpAddr::V4(vb)) => {
                va.octets()[0..3] == vb.octets()[0..3]
            }
            (std::net::IpAddr::V6(va), std::net::IpAddr::V6(vb)) => {
                va.segments()[0..3] == vb.segments()[0..3]
            }
            _ => false,
        };
    }
    false
}

fn ip_matches_trusted_list(trusted_ips: &[String], current: &str) -> bool {
    trusted_ips.iter().any(|known| ip_matches_trusted(known, current))
}

fn is_ip_trusted_for_user(user: &ServerAdminUser, headers: &HeaderMap) -> bool {
    let Some(ip) = resolve_request_ip_from_headers(headers) else {
        return false;
    };
    ip_matches_trusted_list(&user.trusted_ips, &ip)
}

const DEFAULT_ADMIN_PERMISSIONS: &[&str] = &[
    "dashboard",
    "notices",
    "tournaments",
    "registrations",
    "forms",
    "circuit",
    "leadership",
    "resources",
    "inquiries",
];

fn verify_ua_binding(payload: &SessionPayload, headers: &HeaderMap, session_secret: &str) -> bool {
    if payload.ua_hash.is_empty() {
        return true;
    }
    let expected = hash_binding(extract_ua(headers), session_secret);
    constant_time_eq(&payload.ua_hash, &expected)
}

pub fn user_has_any_permission(user: &SanitizedUser, required_perms: &[&str]) -> bool {
    if user.role == "Super Admin" {
        return true;
    }
    if let Some(perms) = &user.permissions {
        return required_perms
            .iter()
            .any(|req| perms.iter().any(|p| p == req));
    }
    if user.role == "Admin" {
        return required_perms
            .iter()
            .any(|req| DEFAULT_ADMIN_PERMISSIONS.contains(req));
    }
    false
}

pub async fn require_authenticated_user(
    headers: &HeaderMap,
    state: &AppState,
) -> Result<SanitizedUser, Response> {
    let unauthorized = || {
        (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response()
    };

    let Some(token) = extract_session_cookie_value(headers, state.auth_state.cookie_secure) else {
        return Err(unauthorized());
    };
    let Some(payload) = verify_session_token(&token, &state.auth_state.session_secret) else {
        return Err(unauthorized());
    };
    if !verify_ua_binding(&payload, headers, &state.auth_state.session_secret) {
        return Err(unauthorized());
    }
    {
        let revoked = state.auth_state.revoked_jtis.read().await;
        if revoked.contains_key(&payload.jti) {
            return Err(unauthorized());
        }
    }
    let users = state.auth_state.users.read().await;
    let Some(user) = users.iter().find(|u| u.id == payload.user_id) else {
        return Err(unauthorized());
    };
    if user.status.eq_ignore_ascii_case("inactive") || user.status.eq_ignore_ascii_case("suspended") {
        return Err(unauthorized());
    }
    if payload.token_version != user.token_version {
        return Err(unauthorized());
    }
    if !is_ip_trusted_for_user(user, headers) {
        return Err(unauthorized());
    }
    Ok(user.to_sanitized())
}

pub async fn require_admin_permission(
    headers: &HeaderMap,
    state: &AppState,
    required_perm: &str,
) -> Result<SanitizedUser, Response> {
    require_any_admin_permission(headers, state, &[required_perm]).await
}

pub async fn require_any_admin_permission(
    headers: &HeaderMap,
    state: &AppState,
    required_perms: &[&str],
) -> Result<SanitizedUser, Response> {
    let user = require_authenticated_user(headers, state).await?;
    if user_has_any_permission(&user, required_perms) {
        Ok(user)
    } else {
        Err((
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({
                "success": false,
                "error": "Access denied: insufficient permissions."
            })),
        )
            .into_response())
    }
}

pub async fn is_admin_request_async(headers: &HeaderMap, state: &AppState) -> bool {
    require_authenticated_user(headers, state).await.is_ok()
}

impl AuthState {
    pub async fn touch_presence(&self, user_id: &str) {
        let now = now_millis();
        let mut map = self.active_presence.write().await;
        if map.len() > 1000 {
            map.retain(|_, ts| now - *ts <= ONLINE_PRESENCE_TTL_MS);
        }
        map.insert(user_id.to_string(), now);
    }

    pub async fn clear_presence(&self, user_id: &str) {
        let mut map = self.active_presence.write().await;
        map.remove(user_id);
    }

    pub async fn snapshot_online_users(&self) -> std::collections::HashSet<String> {
        let now = now_millis();
        let map = self.active_presence.read().await;
        map.iter()
            .filter(|(_, ts)| now - **ts <= ONLINE_PRESENCE_TTL_MS)
            .map(|(id, _)| id.clone())
            .collect()
    }
}

pub async fn resolve_session_actor(
    headers: &HeaderMap,
    state: &AppState,
) -> Option<(String, String, String, String)> {
    let token = extract_session_cookie_value(headers, state.auth_state.cookie_secure)?;
    let payload = verify_session_token(&token, &state.auth_state.session_secret)?;
    if !verify_ua_binding(&payload, headers, &state.auth_state.session_secret) {
        return None;
    }
    {
        let revoked = state.auth_state.revoked_jtis.read().await;
        if revoked.contains_key(&payload.jti) {
            return None;
        }
    }
    let actor = {
        let users = state.auth_state.users.read().await;
        let u = users.iter().find(|u| u.id == payload.user_id)?;
        if u.status.eq_ignore_ascii_case("inactive") || u.status.eq_ignore_ascii_case("suspended") {
            return None;
        }
        if payload.token_version != u.token_version {
            return None;
        }
        if !is_ip_trusted_for_user(u, headers) {
            return None;
        }
        (u.id.clone(), u.name.clone(), u.email.clone(), u.role.clone())
    };
    state.auth_state.touch_presence(&actor.0).await;
    Some(actor)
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
    #[serde(default, alias = "turnstileToken")]
    turnstile_token: Option<String>,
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

    // Enforce Cloudflare Turnstile on production admin login when real secret is configured
    let has_real_turnstile = std::env::var("TURNSTILE_SECRET_KEY")
        .ok()
        .map(|s| s.trim().to_string())
        .is_some_and(|s| !s.is_empty() && s != "1x0000000000000000000000000000000AA");
    if state.security_state.is_production && has_real_turnstile {
        if let Err(err) =
            crate::contact::verify_turnstile(&state, req.turnstile_token.as_deref(), &ip, false).await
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
        find_user_index(&users, &clean_id).map(|idx| users[idx].clone())
    };

    let authenticated_user = match matched_user {
        Some(matched) => {
            let pw_clone = clean_pass.clone();
            let salt_clone = matched.salt.clone();
            let pepper_clone = state.auth_state.auth_pepper.clone();
            let computed = tokio::task::spawn_blocking(move || {
                hash_password(&pw_clone, &salt_clone, &pepper_clone)
            })
            .await
            .unwrap_or_default();
            if constant_time_eq(&computed, &matched.password_hash) {
                Some(matched)
            } else {
                None
            }
        }
        None => {
            // Constant-time dummy work to prevent username enumeration via timing
            let pw_clone = clean_pass.clone();
            let pepper_clone = state.auth_state.auth_pepper.clone();
            let _ = tokio::task::spawn_blocking(move || {
                hash_password(&pw_clone, "0123456789abcdef0123456789abcdef", &pepper_clone)
            })
            .await;
            None
        }
    };

    let Some(matched_raw) = authenticated_user else {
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

    if matched_raw.status.eq_ignore_ascii_case("inactive") {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({
                "success": false,
                "error": "This account has been suspended."
            })),
        )
            .into_response();
    }

    let is_trusted_ip = ip_matches_trusted_list(&matched_raw.trusted_ips, &ip);
    if !is_trusted_ip {
        let target_email = if !matched_raw.recovery_email.trim().is_empty() {
            matched_raw.recovery_email.trim()
        } else {
            matched_raw.email.trim()
        };
        let otp_code = format!("{:06}", OsRng.gen_range(100_000..=999_999));
        if let Err(err) = crate::mailer::send_login_otp_email(
            &state.http_client,
            target_email,
            &matched_raw.name,
            &otp_code,
            &ip,
            10,
        )
        .await
        {
            tracing::warn!("[Auth] Failed to dispatch new-IP OTP for {}: {err}", matched_raw.id);
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Could not send verification code to your email. Please try again."
                })),
            )
                .into_response();
        }

        let challenge_token = random_hex(32);
        let now = now_millis();
        let code_hash = hash_binding(&otp_code, &state.auth_state.session_secret);
        {
            let mut challenges = state.auth_state.login_otp_challenges.write().await;
            if challenges.len() > 1000 {
                challenges.retain(|_, ch| ch.expires_at >= now);
            }
            challenges.insert(
                challenge_token.clone(),
                LoginOtpChallenge {
                    user_id: matched_raw.id.clone(),
                    ip: ip.clone(),
                    remember_me: req.remember_me,
                    code_hash,
                    expires_at: now + RESET_TTL_MS,
                    sent_at: now,
                    attempts: 0,
                },
            );
        }

        crate::audit::record_system_action(
            &state,
            Some(peer),
            &headers,
            (&matched_raw.id, &matched_raw.name, &matched_raw.email, &matched_raw.role),
            "LOGIN_OTP_SENT",
            "Auth",
            format!("New IP ({ip}) detected; sent 6-digit email verification code"),
            Some(matched_raw.id.clone()),
        )
        .await;

        let masked = mask_email(target_email);
        return Json(serde_json::json!({
            "success": false,
            "requiresOtp": true,
            "challengeToken": challenge_token,
            "maskedEmail": masked,
            "cooldownSeconds": 45,
            "message": format!("Enter the 6-digit verification code sent to {masked}.")
        }))
        .into_response();
    }

    let user = matched_raw.to_sanitized_with_presence(true);
    state.auth_state.touch_presence(&user.id).await;
    clear_bucket(&state.auth_state.ip_rate_limits, &ip).await;
    clear_bucket(&state.auth_state.id_rate_limits, &clean_id).await;

    let resp = issue_login_session_response(
        &state,
        &headers,
        &user,
        &ip,
        req.remember_me,
        matched_raw.token_version,
        "Authentication successful.",
    );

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

fn mask_email(email: &str) -> String {
    let trimmed = email.trim();
    let Some((local, domain)) = trimmed.split_once('@') else {
        return "***".to_string();
    };
    let first = local.chars().next().unwrap_or('*');
    format!("{first}***@{domain}")
}

fn issue_login_session_response(
    state: &AppState,
    headers: &HeaderMap,
    user: &SanitizedUser,
    ip: &str,
    remember_me: bool,
    token_version: u64,
    message: &str,
) -> Response {
    let ua = extract_ua(headers);
    let ttl_secs = if remember_me { REMEMBER_ME_TTL_SECS } else { SESSION_TTL_SECS };
    let ttl_ms = if remember_me { REMEMBER_ME_TTL_MS } else { SESSION_TTL_MS };
    let token = create_session_token_with_version(
        user,
        &state.auth_state.session_secret,
        ip,
        ua,
        ttl_ms,
        remember_me,
        token_version,
    );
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
        "message": message
    }))
    .into_response();

    if let Ok(hv) = HeaderValue::from_str(&session_cookie) {
        resp.headers_mut().append(SET_COOKIE, hv);
    }
    if let Ok(hv) = HeaderValue::from_str(&csrf_cookie) {
        resp.headers_mut().append(SET_COOKIE, hv);
    }
    resp
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct VerifyLoginOtpRequest {
    challenge_token: Option<String>,
    code: Option<String>,
    action: Option<String>,
}

pub async fn verify_login_otp(
    State(state): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let ip = extract_verified_client_ip(Some(peer), &headers, &state);
    let req: VerifyLoginOtpRequest = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid verification request." })),
            )
                .into_response();
        }
    };

    let token = req.challenge_token.unwrap_or_default().trim().to_string();
    if token.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "Missing verification session." })),
        )
            .into_response();
    }

    let action = req.action.unwrap_or_else(|| "VERIFY".to_string());
    let now = now_millis();

    if action == "RESEND" {
        let challenge_opt = {
            let challenges = state.auth_state.login_otp_challenges.read().await;
            challenges.get(&token).cloned()
        };
        let Some(ch) = challenge_opt else {
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({ "success": false, "error": "Verification session expired. Please log in again." })),
            )
                .into_response();
        };
        if ch.expires_at < now {
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({ "success": false, "error": "Verification session expired. Please log in again." })),
            )
                .into_response();
        }
        let elapsed = now - ch.sent_at;
        if elapsed < RESET_RESEND_COOLDOWN_MS {
            let wait_secs = ((RESET_RESEND_COOLDOWN_MS - elapsed + 999) / 1000).max(1);
            return (
                StatusCode::TOO_MANY_REQUESTS,
                Json(serde_json::json!({
                    "success": false,
                    "error": format!("Please wait {wait_secs}s before requesting another code."),
                    "retryAfter": wait_secs
                })),
            )
                .into_response();
        }

        let user_opt = {
            let users = state.auth_state.users.read().await;
            users.iter().find(|u| u.id == ch.user_id).cloned()
        };
        let Some(user) = user_opt else {
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({ "success": false, "error": "Account not found." })),
            )
                .into_response();
        };
        let target_email = if !user.recovery_email.trim().is_empty() {
            user.recovery_email.trim()
        } else {
            user.email.trim()
        };
        let otp_code = format!("{:06}", OsRng.gen_range(100_000..=999_999));
        if let Err(_) = crate::mailer::send_login_otp_email(
            &state.http_client,
            target_email,
            &user.name,
            &otp_code,
            &ip,
            10,
        )
        .await
        {
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(serde_json::json!({ "success": false, "error": "Could not resend verification code." })),
            )
                .into_response();
        }
        let new_hash = hash_binding(&otp_code, &state.auth_state.session_secret);
        {
            let mut challenges = state.auth_state.login_otp_challenges.write().await;
            if let Some(entry) = challenges.get_mut(&token) {
                entry.code_hash = new_hash;
                entry.expires_at = now + RESET_TTL_MS;
                entry.sent_at = now;
                entry.attempts = 0;
            }
        }
        let masked = mask_email(target_email);
        return Json(serde_json::json!({
            "success": true,
            "cooldownSeconds": 45,
            "message": format!("A fresh 6-digit code was sent to {masked}.")
        }))
        .into_response();
    }

    let code = req.code.unwrap_or_default().trim().to_string();
    if code.len() != 6 || !code.chars().all(|c| c.is_ascii_digit()) {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "A valid 6-digit verification code is required." })),
        )
            .into_response();
    }

    let provided_hash = hash_binding(&code, &state.auth_state.session_secret);
    let verified_challenge = {
        let mut challenges = state.auth_state.login_otp_challenges.write().await;
        let Some(ch) = challenges.get_mut(&token) else {
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({ "success": false, "error": "Verification session expired. Please log in again." })),
            )
                .into_response();
        };
        if ch.expires_at < now || ch.attempts >= RESET_MAX_ATTEMPTS {
            challenges.remove(&token);
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({ "success": false, "error": "Verification session expired. Please log in again." })),
            )
                .into_response();
        }
        if ch.ip != ip {
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({ "success": false, "error": "Verification session IP mismatch. Please log in again." })),
            )
                .into_response();
        }
        if !constant_time_eq(&provided_hash, &ch.code_hash) {
            ch.attempts += 1;
            if ch.attempts >= RESET_MAX_ATTEMPTS {
                challenges.remove(&token);
            }
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({ "success": false, "error": "Invalid verification code." })),
            )
                .into_response();
        }
        challenges.remove(&token)
    };

    let Some(ch) = verified_challenge else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Verification session expired." })),
        )
            .into_response();
    };

    let (sanitized_user, token_version) = {
        let mut users = state.auth_state.users.write().await;
        let Some(u) = users.iter_mut().find(|u| u.id == ch.user_id) else {
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({ "success": false, "error": "Account not found." })),
            )
                .into_response();
        };
        if u.status.eq_ignore_ascii_case("inactive") || u.status.eq_ignore_ascii_case("suspended") {
            return (
                StatusCode::FORBIDDEN,
                Json(serde_json::json!({ "success": false, "error": "This account has been suspended." })),
            )
                .into_response();
        }
        if !u.trusted_ips.iter().any(|known| known == &ip) {
            u.trusted_ips.push(ip.clone());
            if u.trusted_ips.len() > 50 {
                let drain_len = u.trusted_ips.len() - 50;
                u.trusted_ips.drain(0..drain_len);
            }
        }
        let sanitized = u.to_sanitized_with_presence(true);
        let tv = u.token_version;
        if let Ok(bytes) = serde_json::to_vec_pretty(&*users) {
            if let Err(e) = crate::state::atomic_write_json(&state.auth_state.users_path, &bytes) {
                tracing::warn!("[Auth] Failed to persist trusted_ips for {}: {e}", sanitized.id);
            }
        }
        (sanitized, tv)
    };

    clear_bucket(&state.auth_state.ip_rate_limits, &ip).await;
    clear_bucket(&state.auth_state.id_rate_limits, &sanitized_user.username.to_lowercase()).await;
    clear_bucket(&state.auth_state.id_rate_limits, &sanitized_user.email.to_lowercase()).await;

    let resp = issue_login_session_response(
        &state,
        &headers,
        &sanitized_user,
        &ip,
        ch.remember_me,
        token_version,
        "Verification complete. Authentication successful.",
    );

    crate::audit::record_system_action(
        &state,
        Some(peer),
        &headers,
        (&sanitized_user.id, &sanitized_user.name, &sanitized_user.email, &sanitized_user.role),
        "LOGIN",
        "Auth",
        format!("Signed in from verified new IP ({ip})"),
        Some(sanitized_user.id.clone()),
    )
    .await;

    resp
}

pub async fn logout(State(state): State<Arc<AppState>>, headers: HeaderMap) -> Response {
    if !crate::security::verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }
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
        state.auth_state.clear_presence(&uid).await;
        let snapshot = {
            let mut users = state.auth_state.users.write().await;
            if let Some(u) = users.iter_mut().find(|u| u.id == uid) {
                u.token_version = u.token_version.saturating_add(1);
                Some(users.clone())
            } else {
                None
            }
        };
        if let Some(snap) = snapshot {
            let _ = save_users_synced(&state.auth_state.users_path, &snap).await;
        }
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

pub async fn session_status(
    State(state): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
) -> Response {
    let ip = extract_verified_client_ip(Some(peer), &headers, &state);
    let Some(token) = extract_session_cookie_value(&headers, state.auth_state.cookie_secure) else {
        return Json(serde_json::json!({ "authenticated": false })).into_response();
    };
    let Some(payload) = verify_session_token(&token, &state.auth_state.session_secret) else {
        return Json(serde_json::json!({ "authenticated": false })).into_response();
    };
    if !verify_ua_binding(&payload, &headers, &state.auth_state.session_secret) {
        return Json(serde_json::json!({ "authenticated": false })).into_response();
    }
    {
        let revoked = state.auth_state.revoked_jtis.read().await;
        if revoked.contains_key(&payload.jti) {
            return Json(serde_json::json!({ "authenticated": false })).into_response();
        }
    }

    let users = state.auth_state.users.read().await;
    let Some(user) = users.iter().find(|u| u.id == payload.user_id) else {
        return Json(serde_json::json!({ "authenticated": false })).into_response();
    };
    if user.status.eq_ignore_ascii_case("inactive")
        || user.status.eq_ignore_ascii_case("suspended")
        || payload.token_version != user.token_version
    {
        let cookie_val = build_session_cookie_header("", 0, state.auth_state.cookie_secure);
        let mut resp = Json(serde_json::json!({ "authenticated": false })).into_response();
        if let Ok(hv) = HeaderValue::from_str(&cookie_val) {
            resp.headers_mut().insert(SET_COOKIE, hv);
        }
        return resp;
    }

    if !ip_matches_trusted_list(&user.trusted_ips, &ip) {
        let cookie_val = build_session_cookie_header("", 0, state.auth_state.cookie_secure);
        let mut resp = Json(serde_json::json!({
            "authenticated": false,
            "reason": "new_ip",
            "message": "Please sign in again to continue.",
        }))
        .into_response();
        if let Ok(hv) = HeaderValue::from_str(&cookie_val) {
            resp.headers_mut().insert(SET_COOKIE, hv);
        }
        return resp;
    }

    let user_id = user.id.clone();
    let user_json = serde_json::to_value(user.to_sanitized_with_presence(true)).unwrap_or(serde_json::Value::Null);
    drop(users);
    state.auth_state.touch_presence(&user_id).await;

    let resp = Json(serde_json::json!({
        "authenticated": true,
        "rememberMe": payload.remember_me,
        "expiresAt": payload.exp,
        "user": user_json,
    }))
    .into_response();
    with_private_no_store(resp)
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
        let (allowed, _, retry_after) = check_bucket_limit(
            &state.auth_state.reset_rate_limits,
            &ip,
            RESET_REQUEST_MAX_PER_WINDOW,
        )
        .await;
        if !allowed {
            let secs = retry_after.unwrap_or(900);
            return (
                StatusCode::TOO_MANY_REQUESTS,
                Json(serde_json::json!({
                    "success": false,
                    "error": format!("Too many password reset requests. Retry after {secs}s."),
                    "retryAfter": secs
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

    let matched_user = {
        let users = state.auth_state.users.read().await;
        find_user_index(&users, &clean_id).map(|idx| users[idx].clone())
    };

    if req.action.as_deref() == Some("VERIFY_OTP") {
        let code = req.code.unwrap_or_default().trim().to_string();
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

        let Some(user) = matched_user else {
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Invalid or expired verification code."
                })),
            )
                .into_response();
        };

        let now = now_millis();
        let provided_hash = hash_binding(&code, &state.auth_state.session_secret);
        let mut challenges = state.auth_state.reset_challenges.write().await;

        let valid = match challenges.get_mut(&user.id) {
            Some(ch) if ch.expires_at >= now && ch.attempts < RESET_MAX_ATTEMPTS => {
                if constant_time_eq(&provided_hash, &ch.code_hash) {
                    true
                } else {
                    ch.attempts += 1;
                    if ch.attempts >= RESET_MAX_ATTEMPTS {
                        challenges.remove(&user.id);
                    }
                    false
                }
            }
            _ => false,
        };

        if !valid {
            drop(challenges);
            let _ = record_bucket_failure(
                &state.auth_state.reset_rate_limits,
                &ip,
                RESET_REQUEST_MAX_PER_WINDOW,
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

        return Json(serde_json::json!({
            "success": true,
            "verified": true
        }))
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

        if new_pass.len() < RESET_MIN_PASSWORD_LEN {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": format!("New password must be at least {RESET_MIN_PASSWORD_LEN} characters long.")
                })),
            )
                .into_response();
        }

        let Some(target_user) = matched_user else {
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Invalid or expired verification code."
                })),
            )
                .into_response();
        };

        let now = now_millis();
        let provided_hash = hash_binding(&code, &state.auth_state.session_secret);
        let mut challenges = state.auth_state.reset_challenges.write().await;

        let valid = match challenges.get_mut(&target_user.id) {
            Some(ch) if ch.expires_at >= now && ch.attempts < RESET_MAX_ATTEMPTS => {
                if constant_time_eq(&provided_hash, &ch.code_hash) {
                    true
                } else {
                    ch.attempts += 1;
                    if ch.attempts >= RESET_MAX_ATTEMPTS {
                        challenges.remove(&target_user.id);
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
                RESET_REQUEST_MAX_PER_WINDOW,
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
        challenges.remove(&target_user.id);
        drop(challenges);

        let mut updated_actor: Option<(String, String, String, String)> = None;
        let snapshot = {
            let mut users = state.auth_state.users.write().await;
            if let Some(user) = users.iter_mut().find(|u| u.id == target_user.id) {
                let new_salt = generate_salt();
                let new_hash = hash_password(&new_pass, &new_salt, &state.auth_state.auth_pepper);
                user.salt = new_salt;
                user.password_hash = new_hash;
                user.token_version = user.token_version.saturating_add(1);
                user.trusted_ips.clear();
                updated_actor = Some((
                    user.id.clone(),
                    user.name.clone(),
                    user.email.clone(),
                    user.role.clone(),
                ));
            }
            users.clone()
        };
        if let Err(e) = save_users_synced(&state.auth_state.users_path, &snapshot).await {
            tracing::error!("[Auth] Failed to sync password reset to cloud: {e}");
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(serde_json::json!({ "success": false, "error": "Cloud database sync failed. Please retry." })),
            )
                .into_response();
        }

        clear_bucket(&state.auth_state.ip_rate_limits, &ip).await;
        clear_bucket(&state.auth_state.id_rate_limits, &clean_id).await;

        if let Some((uid, uname, uemail, urole)) = updated_actor {
            crate::audit::record_system_action(
                &state,
                Some(peer),
                &headers,
                (&uid, &uname, &uemail, &urole),
                "PASSWORD_RESET",
                "Auth",
                format!("Password reset via email OTP for {}", uname),
                Some(uid.clone()),
            )
            .await;
        }

        return Json(serde_json::json!({
            "success": true,
            "message": "Password updated."
        }))
        .into_response();
    }

    // Action: request OTP
    if state.security_state.is_production && !crate::mailer::is_mail_configured() {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({
                "success": false,
                "code": "EMAIL_NOT_CONFIGURED",
                "error": "Password reset email is not configured on the server yet."
            })),
        )
            .into_response();
    }

    if !is_dev_localhost_exempt(&ip, &state) {
        let _ = record_bucket_failure(
            &state.auth_state.reset_rate_limits,
            &ip,
            RESET_REQUEST_MAX_PER_WINDOW,
            LOGIN_LOCKOUT_MS,
        )
        .await;
    }

    if let Some(user) = matched_user {
        let now = now_millis();
        let in_cooldown = {
            let challenges = state.auth_state.reset_challenges.read().await;
            challenges
                .get(&user.id)
                .is_some_and(|existing| (now - existing.sent_at) < RESET_RESEND_COOLDOWN_MS && existing.expires_at > now)
        };

        if !in_cooldown {
            let verification_code = OsRng.gen_range(100_000..=999_999).to_string();
            let code_hash = hash_binding(&verification_code, &state.auth_state.session_secret);
            let expires_at = now + RESET_TTL_MS;

            {
                let mut challenges = state.auth_state.reset_challenges.write().await;
                challenges.retain(|_, ch| ch.expires_at > now);
                challenges.insert(
                    user.id.clone(),
                    ResetChallenge {
                        code_hash,
                        expires_at,
                        sent_at: now,
                        attempts: 0,
                    },
                );
            }

            if crate::mailer::is_mail_configured() {
                match crate::mailer::send_otp_email(
                    &state.http_client,
                    &user.recovery_email,
                    &user.name,
                    &verification_code,
                    10,
                )
                .await
                {
                    Ok(provider) => {
                        tracing::info!("Password reset OTP dispatched via {provider} for user {}", user.id);
                    }
                    Err(err_msg) => {
                        tracing::warn!("Password reset OTP dispatch failed for user {}: {err_msg}", user.id);
                        let mut challenges = state.auth_state.reset_challenges.write().await;
                        challenges.remove(&user.id);
                    }
                }
            } else if !state.security_state.is_production {
                tracing::info!(
                    "[DEV ONLY] Password reset OTP for '{}' ({}): {verification_code}",
                    user.username,
                    user.recovery_email
                );
            }
        } else {
            tracing::debug!("Password reset request ignored due to cooldown for user {}", user.id);
        }
    } else {
        tracing::warn!("Password reset requested for unrecognized identifier");
    }

    // Never return the OTP code or delivery payload in the HTTP response.
    Json(serde_json::json!({
        "success": true,
        "cooldownSeconds": 45,
        "message": "If an account matches, a 6-digit code has been sent to its registered email."
    }))
    .into_response()
}

fn with_private_no_store(mut resp: Response) -> Response {
    resp.headers_mut().insert(
        CACHE_CONTROL,
        HeaderValue::from_static("private, no-store, no-cache, must-revalidate, max-age=0"),
    );
    resp.headers_mut()
        .insert(PRAGMA, HeaderValue::from_static("no-cache"));
    resp.headers_mut()
        .insert(VARY, HeaderValue::from_static("Cookie"));
    resp
}

pub async fn get_auth_users(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    let Some((uid, _, _, actor_role)) = resolve_session_actor(&headers, &state).await else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    };

    let online_ids = state.auth_state.snapshot_online_users().await;
    let users = state.auth_state.users.read().await;
    let is_super = actor_role == "Super Admin";
    let sanitized: Vec<SanitizedUser> = users
        .iter()
        .filter(|u| is_super || u.id == uid)
        .map(|u| u.to_sanitized_with_presence(online_ids.contains(&u.id)))
        .collect();
    let current_user = users
        .iter()
        .find(|u| u.id == uid)
        .map(|u| u.to_sanitized_with_presence(online_ids.contains(&u.id)));

    let resp = Json(serde_json::json!({
        "success": true,
        "users": sanitized,
        "currentUser": current_user,
    }))
    .into_response();
    with_private_no_store(resp)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProfileUpdateRequest {
    name: Option<String>,
    email: Option<String>,
    designation: Option<String>,
    avatar_url: Option<String>,
    password: Option<String>,
}

pub async fn put_auth_profile(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let Some((uid, _, _, _)) = resolve_session_actor(&headers, &state).await else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    };
    if !crate::security::verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: ProfileUpdateRequest = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid profile payload." })),
            )
                .into_response();
        }
    };

    if let Some(ref pw) = req.password {
        let trimmed = pw.trim();
        if !trimmed.is_empty() && trimmed.len() < RESET_MIN_PASSWORD_LEN {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": format!("Password must be at least {RESET_MIN_PASSWORD_LEN} characters long.")
                })),
            )
                .into_response();
        }
    }

    let mut updated_user: Option<SanitizedUser> = None;
    let mut rotated_version: Option<u64> = None;
    let mut actor_is_super = false;
    let sanitized_list: Vec<SanitizedUser>;
    let snapshot = {
        let mut users = state.auth_state.users.write().await;
        if let Some(email_val) = req.email.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
            let email_low = email_val.to_lowercase();
            if users.iter().any(|u| u.id != uid && u.email.to_lowercase() == email_low) {
                return (
                    StatusCode::CONFLICT,
                    Json(serde_json::json!({ "success": false, "error": "That email is already assigned to another account." })),
                )
                    .into_response();
            }
        }

        if let Some(user) = users.iter_mut().find(|u| u.id == uid) {
            actor_is_super = user.role == "Super Admin";
            let prev_version = user.token_version;
            if let Some(name) = req.name.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                user.name = name.to_string();
            }
            if let Some(email) = req.email.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                if email.len() > 160 || !email.contains('@') || email.chars().any(char::is_whitespace) {
                    return (
                        StatusCode::BAD_REQUEST,
                        Json(serde_json::json!({ "success": false, "error": "Please enter a valid email address." })),
                    )
                        .into_response();
                }
                user.email = email.to_string();
                user.recovery_email = email.to_string();
                user.token_version = user.token_version.saturating_add(1);
            }
            if let Some(designation) = req.designation.as_ref().map(|s| s.trim()) {
                user.designation = designation.to_string();
            }
            if let Some(avatar_url) = req.avatar_url.as_ref() {
                let clean = avatar_url.trim();
                let ok_scheme = clean.is_empty()
                    || clean.starts_with("https://")
                    || clean.starts_with("http://")
                    || clean.starts_with('/');
                if ok_scheme {
                    user.avatar_url = clean.to_string();
                }
            }
            if let Some(pw) = req.password.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                let new_salt = generate_salt();
                let new_hash = hash_password(pw, &new_salt, &state.auth_state.auth_pepper);
                user.salt = new_salt;
                user.password_hash = new_hash;
                user.token_version = user.token_version.saturating_add(1);
            }
            if user.token_version != prev_version {
                rotated_version = Some(user.token_version);
            }
            updated_user = Some(user.to_sanitized());
        }
        sanitized_list = if actor_is_super {
            users.iter().map(|u| u.to_sanitized()).collect()
        } else {
            updated_user.clone().into_iter().collect()
        };
        users.clone()
    };
    if let Err(e) = save_users_synced(&state.auth_state.users_path, &snapshot).await {
        tracing::error!("[Auth] Failed to sync profile update to cloud: {e}");
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({ "success": false, "error": "Cloud database sync failed. Please retry." })),
        )
            .into_response();
    }

    let Some(user) = updated_user else {
        return (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({ "success": false, "error": "User not found." })),
        )
            .into_response();
    };

    crate::audit::record_system_action(
        &state,
        None,
        &headers,
        (&user.id, &user.name, &user.email, &user.role),
        "UPDATE",
        "Profile",
        format!("Updated profile & recovery email ({})", user.email),
        Some(user.id.clone()),
    )
    .await;

    let mut resp = Json(serde_json::json!({
        "success": true,
        "user": user,
        "users": sanitized_list,
    }))
    .into_response();

    if let Some(new_version) = rotated_version {
        let ip = resolve_request_ip_from_headers(&headers).unwrap_or_default();
        let ua = extract_ua(&headers);
        let fresh_tok = create_session_token_with_version(
            &user,
            &state.auth_state.session_secret,
            &ip,
            ua,
            SESSION_TTL_MS,
            false,
            new_version,
        );
        let cookie_val = build_session_cookie_header(
            &fresh_tok,
            SESSION_TTL_SECS,
            state.auth_state.cookie_secure,
        );
        if let Ok(hv) = HeaderValue::from_str(&cookie_val) {
            resp.headers_mut().append(SET_COOKIE, hv);
        }
    }

    resp
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminUserMutateRequest {
    id: Option<String>,
    name: Option<String>,
    username: Option<String>,
    email: Option<String>,
    role: Option<String>,
    designation: Option<String>,
    status: Option<String>,
    avatar_url: Option<String>,
    password: Option<String>,
    permissions: Option<Vec<String>>,
}

pub async fn post_auth_users(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let Some((actor_id, actor_name, actor_email, actor_role)) =
        resolve_session_actor(&headers, &state).await
    else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    };
    if actor_role != "Super Admin" {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Only Super Admins can create users." })),
        )
            .into_response();
    }
    if !crate::security::verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: AdminUserMutateRequest = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid user payload." })),
            )
                .into_response();
        }
    };

    let name = req.name.unwrap_or_default().trim().to_string();
    let email = req.email.unwrap_or_default().trim().to_string();
    if name.is_empty() || email.is_empty() || !email.contains('@') {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "Valid name and email are required." })),
        )
            .into_response();
    }

    let password = req.password.unwrap_or_default().trim().to_string();
    if password.len() < RESET_MIN_PASSWORD_LEN {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": format!("Password must be at least {RESET_MIN_PASSWORD_LEN} characters long.")
            })),
        )
            .into_response();
    }

    let username = req
        .username
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| {
            email
                .split('@')
                .next()
                .unwrap_or("user")
                .to_lowercase()
                .chars()
                .filter(|c| c.is_ascii_alphanumeric() || *c == '_')
                .collect()
        });

    let new_salt = generate_salt();
    let new_hash = hash_password(&password, &new_salt, &state.auth_state.auth_pepper);
    let new_id = format!("usr-{}", now_millis());
    let new_user = ServerAdminUser {
        id: new_id.clone(),
        name: name.clone(),
        username: username.clone(),
        email: email.clone(),
        recovery_email: email.clone(),
        role: req.role.unwrap_or_else(|| "Admin".to_string()),
        designation: req.designation.unwrap_or_else(|| "Executive Officer".to_string()),
        status: req.status.unwrap_or_else(|| "Active".to_string()),
        avatar_url: req.avatar_url.unwrap_or_default(),
        last_login: "Never".to_string(),
        created_at: Local::now().format("%Y-%m-%d").to_string(),
        password_hash: new_hash,
        salt: new_salt,
        permissions: req.permissions,
        trusted_ips: Vec::new(),
        token_version: 0,
    };

    let sanitized_created = new_user.to_sanitized();
    let sanitized_list: Vec<SanitizedUser>;
    let snapshot = {
        let mut users = state.auth_state.users.write().await;
        let email_low = email.to_lowercase();
        if users.iter().any(|u| u.email.to_lowercase() == email_low || u.username.to_lowercase() == username) {
            return (
                StatusCode::CONFLICT,
                Json(serde_json::json!({ "success": false, "error": "A user with that email or username already exists." })),
            )
                .into_response();
        }
        users.push(new_user);
        sanitized_list = users.iter().map(|u| u.to_sanitized()).collect();
        users.clone()
    };
    if let Err(e) = save_users_synced(&state.auth_state.users_path, &snapshot).await {
        tracing::error!("[Auth] Failed to sync new user to cloud: {e}");
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({ "success": false, "error": "Cloud database sync failed. Please retry." })),
        )
            .into_response();
    }

    crate::audit::record_system_action(
        &state,
        None,
        &headers,
        (&actor_id, &actor_name, &actor_email, &actor_role),
        "CREATE",
        "Users",
        format!("Created admin user {} ({})", name, email),
        Some(new_id),
    )
    .await;

    Json(serde_json::json!({
        "success": true,
        "user": sanitized_created,
        "users": sanitized_list,
    }))
    .into_response()
}

pub async fn put_auth_users(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let Some((actor_id, actor_name, actor_email, actor_role)) =
        resolve_session_actor(&headers, &state).await
    else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    };
    if actor_role != "Super Admin" {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Only Super Admins can update users." })),
        )
            .into_response();
    }
    if !crate::security::verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: AdminUserMutateRequest = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid user payload." })),
            )
                .into_response();
        }
    };

    let target_id = req.id.unwrap_or_default().trim().to_string();
    if target_id.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "User id is required." })),
        )
            .into_response();
    }

    if let Some(ref pw) = req.password {
        let trimmed = pw.trim();
        if !trimmed.is_empty() && trimmed.len() < RESET_MIN_PASSWORD_LEN {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": format!("Password must be at least {RESET_MIN_PASSWORD_LEN} characters long.")
                })),
            )
                .into_response();
        }
    }

    let mut updated_user: Option<SanitizedUser> = None;
    let mut rotated_version: Option<u64> = None;
    let sanitized_list: Vec<SanitizedUser>;
    let snapshot = {
        let mut users = state.auth_state.users.write().await;
        if let Some(email_val) = req.email.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
            let email_low = email_val.to_lowercase();
            if users.iter().any(|u| u.id != target_id && u.email.to_lowercase() == email_low) {
                return (
                    StatusCode::CONFLICT,
                    Json(serde_json::json!({ "success": false, "error": "That email is already assigned to another account." })),
                )
                    .into_response();
            }
        }

        if let Some(user) = users.iter_mut().find(|u| u.id == target_id) {
            let prev_version = user.token_version;
            if let Some(name) = req.name.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                user.name = name.to_string();
            }
            if let Some(username) = req.username.as_ref().map(|s| s.trim().to_lowercase()).filter(|s| !s.is_empty()) {
                user.username = username;
            }
            if let Some(email) = req.email.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                user.email = email.to_string();
                user.recovery_email = email.to_string();
            }
            if let Some(role) = req.role.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                if user.role != role {
                    user.token_version = user.token_version.saturating_add(1);
                }
                user.role = role.to_string();
            }
            if let Some(designation) = req.designation.as_ref().map(|s| s.trim()) {
                user.designation = designation.to_string();
            }
            if let Some(status) = req.status.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                if user.status != status {
                    user.token_version = user.token_version.saturating_add(1);
                }
                user.status = status.to_string();
            }
            if let Some(avatar_url) = req.avatar_url.as_ref() {
                let clean = avatar_url.trim();
                let ok_scheme = clean.is_empty()
                    || clean.starts_with("https://")
                    || clean.starts_with("http://")
                    || clean.starts_with('/');
                if ok_scheme {
                    user.avatar_url = clean.to_string();
                }
            }
            if let Some(perms) = req.permissions {
                user.permissions = Some(perms);
            }
            if let Some(pw) = req.password.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                let new_salt = generate_salt();
                let new_hash = hash_password(pw, &new_salt, &state.auth_state.auth_pepper);
                user.salt = new_salt;
                user.password_hash = new_hash;
                user.token_version = user.token_version.saturating_add(1);
            }
            if target_id == actor_id && user.token_version != prev_version {
                rotated_version = Some(user.token_version);
            }
            updated_user = Some(user.to_sanitized());
        }
        sanitized_list = users.iter().map(|u| u.to_sanitized()).collect();
        users.clone()
    };
    if let Err(e) = save_users_synced(&state.auth_state.users_path, &snapshot).await {
        tracing::error!("[Auth] Failed to sync user update to cloud: {e}");
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({ "success": false, "error": "Cloud database sync failed. Please retry." })),
        )
            .into_response();
    }

    let Some(user) = updated_user else {
        return (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({ "success": false, "error": "User not found." })),
        )
            .into_response();
    };

    crate::audit::record_system_action(
        &state,
        None,
        &headers,
        (&actor_id, &actor_name, &actor_email, &actor_role),
        "UPDATE",
        "Users",
        format!("Updated admin user {} ({})", user.name, user.email),
        Some(user.id.clone()),
    )
    .await;

    let mut resp = Json(serde_json::json!({
        "success": true,
        "user": user,
        "users": sanitized_list,
    }))
    .into_response();

    if let Some(new_version) = rotated_version {
        let remember_me = extract_session_cookie_value(&headers, state.auth_state.cookie_secure)
            .and_then(|tok| verify_session_token(&tok, &state.auth_state.session_secret))
            .map(|p| p.remember_me)
            .unwrap_or(false);
        let ttl_ms = if remember_me {
            REMEMBER_ME_TTL_MS
        } else {
            SESSION_TTL_MS
        };
        let ttl_secs = if remember_me {
            REMEMBER_ME_TTL_SECS
        } else {
            SESSION_TTL_SECS
        };
        let ip = resolve_request_ip_from_headers(&headers).unwrap_or_default();
        let ua = extract_ua(&headers);
        let fresh_tok = create_session_token_with_version(
            &user,
            &state.auth_state.session_secret,
            &ip,
            ua,
            ttl_ms,
            remember_me,
            new_version,
        );
        let cookie_val = build_session_cookie_header(
            &fresh_tok,
            ttl_secs,
            state.auth_state.cookie_secure,
        );
        if let Ok(hv) = HeaderValue::from_str(&cookie_val) {
            resp.headers_mut().append(SET_COOKIE, hv);
        }
    }

    with_private_no_store(resp)
}

pub async fn delete_auth_users(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let Some((actor_id, actor_name, actor_email, actor_role)) =
        resolve_session_actor(&headers, &state).await
    else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    };
    if actor_role != "Super Admin" {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Only Super Admins can delete users." })),
        )
            .into_response();
    }
    if !crate::security::verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let req: AdminUserMutateRequest = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid request payload." })),
            )
                .into_response();
        }
    };

    let target_id = req.id.unwrap_or_default().trim().to_string();
    if target_id.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "User id is required." })),
        )
            .into_response();
    }
    if target_id == actor_id {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "You cannot delete your own active account." })),
        )
            .into_response();
    }

    let sanitized_list: Vec<SanitizedUser>;
    let snapshot = {
        let mut users = state.auth_state.users.write().await;
        let super_count = users.iter().filter(|u| u.role == "Super Admin").count();
        if let Some(target) = users.iter().find(|u| u.id == target_id) {
            if target.role == "Super Admin" && super_count <= 1 {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(serde_json::json!({ "success": false, "error": "Cannot delete the last remaining Super Admin." })),
                )
                    .into_response();
            }
        }
        users.retain(|u| u.id != target_id);
        sanitized_list = users.iter().map(|u| u.to_sanitized()).collect();
        users.clone()
    };
    if let Err(e) = save_users_synced(&state.auth_state.users_path, &snapshot).await {
        tracing::error!("[Auth] Failed to sync user deletion to cloud: {e}");
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({ "success": false, "error": "Cloud database sync failed. Please retry." })),
        )
            .into_response();
    }

    crate::audit::record_system_action(
        &state,
        None,
        &headers,
        (&actor_id, &actor_name, &actor_email, &actor_role),
        "DELETE",
        "Users",
        format!("Removed admin user {}", target_id),
        Some(target_id),
    )
    .await;

    Json(serde_json::json!({
        "success": true,
        "users": sanitized_list,
    }))
    .into_response()
}
