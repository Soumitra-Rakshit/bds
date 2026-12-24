use std::collections::HashMap;
use std::net::{IpAddr, SocketAddr};
use std::sync::Arc;

use axum::body::Body;
use axum::extract::{ConnectInfo, State};
use axum::http::header::{CACHE_CONTROL, CONTENT_TYPE, COOKIE, ORIGIN, REFERER, USER_AGENT};
use axum::http::{HeaderMap, HeaderName, HeaderValue, Method, Request, StatusCode};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use axum::Json;
use cookie::Cookie;
use hmac::{Hmac, Mac};
use rand::rngs::OsRng;
use rand::RngCore;
use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;
use tokio::sync::RwLock;
use tower_http::cors::{AllowOrigin, CorsLayer};

use crate::state::{now_millis, AppState};

type HmacSha256 = Hmac<Sha256>;

const POW_DIFFICULTY_BITS: u8 = 16;
const POW_MIN_ELAPSED_MS: i64 = 1_500;
const POW_TTL_MS: i64 = 20 * 60 * 1_000;
const CSRF_TTL_MS: i64 = 24 * 60 * 60 * 1_000;
const GLOBAL_RATE_WINDOW_MS: i64 = 60 * 1_000;
const GLOBAL_RATE_MAX_REQ: u32 = 150;
const GLOBAL_BAN_MS: i64 = 10 * 60 * 1_000;

const SCANNER_UA_FRAGMENTS: &[&str] = &[
    "sqlmap",
    "nikto",
    "nessus",
    "masscan",
    "zgrab",
    "acunetix",
    "nuclei",
    "dirbuster",
    "gobuster",
    "ffuf",
    "wpscan",
    "hydra",
    "nmap",
    "openvas",
];

const MALICIOUS_URI_PATTERNS: &[&str] = &[
    "%00",
    "../",
    "..\\",
    "%2e%2e",
    "union+select",
    "union%20select",
    "<script",
    "%3cscript",
    "javascript:",
    ";cat+",
    ";cat%20",
    "sleep(",
];

#[derive(Clone, Debug, Default)]
pub struct GlobalRateEntry {
    pub count: u32,
    pub window_start: i64,
    pub banned_until: i64,
}

pub struct SecurityState {
    pub is_production: bool,
    pub csrf_secret: String,
    pub internal_proxy_key: Option<String>,
    pub pow_secret: String,
    pub global_rate_limits: RwLock<HashMap<String, GlobalRateEntry>>,
    pub used_pow_nonces: RwLock<HashMap<String, i64>>,
}

impl SecurityState {
    pub fn new(data_dir: &std::path::Path) -> Self {
        let is_production = std::env::var("NODE_ENV").as_deref() == Ok("production");
        let csrf_secret = load_or_persist_secret(
            data_dir,
            "BDS_CSRF_SECRET",
            "bds_dev_csrf_secret_2026_local",
            is_production,
        );
        let pow_secret = load_or_persist_secret(
            data_dir,
            "BDS_POW_SECRET",
            "bds_dev_pow_secret_2026_local",
            is_production,
        );
        let internal_proxy_key = std::env::var("BDS_INTERNAL_PROXY_KEY")
            .ok()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        Self {
            is_production,
            csrf_secret,
            internal_proxy_key,
            pow_secret,
            global_rate_limits: RwLock::new(HashMap::new()),
            used_pow_nonces: RwLock::new(HashMap::new()),
        }
    }
}

pub fn load_or_generate_secret(env_key: &str, dev_default: &str, is_production: bool) -> String {
    if let Ok(val) = std::env::var(env_key) {
        let trimmed = val.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    if is_production {
        let mut bytes = [0u8; 32];
        OsRng.fill_bytes(&mut bytes);
        tracing::warn!(
            "[SECURITY] {env_key} is not set in production; generated ephemeral CSPRNG secret."
        );
        hex::encode(bytes)
    } else {
        dev_default.to_string()
    }
}

pub fn load_or_persist_secret(
    data_dir: &std::path::Path,
    env_key: &str,
    dev_default: &str,
    is_production: bool,
) -> String {
    if let Ok(val) = std::env::var(env_key) {
        let trimmed = val.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    if !is_production {
        return dev_default.to_string();
    }

    let secrets_path = data_dir.join("server-secrets.json");
    let mut map: serde_json::Map<String, serde_json::Value> = std::fs::read_to_string(&secrets_path)
        .ok()
        .and_then(|raw| serde_json::from_str::<serde_json::Map<String, serde_json::Value>>(&raw).ok())
        .unwrap_or_default();

    if let Some(existing) = map.get(env_key).and_then(|v| v.as_str()) {
        let trimmed = existing.trim();
        if trimmed.len() >= 32 {
            return trimmed.to_string();
        }
    }

    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    let generated = hex::encode(bytes);
    map.insert(env_key.to_string(), serde_json::Value::String(generated.clone()));
    if let Ok(bytes_json) = serde_json::to_vec_pretty(&map) {
        if let Err(e) = crate::state::atomic_write_json_local(&secrets_path, &bytes_json) {
            tracing::warn!("[SECURITY] Failed to persist {env_key} to server-secrets.json: {e}");
        }
    }
    generated
}

pub fn random_hex(num_bytes: usize) -> String {
    let mut bytes = vec![0u8; num_bytes];
    OsRng.fill_bytes(&mut bytes);
    hex::encode(bytes)
}

pub fn constant_time_eq(a: &str, b: &str) -> bool {
    let ab = a.as_bytes();
    let bb = b.as_bytes();
    ab.len() == bb.len() && bool::from(ab.ct_eq(bb))
}

fn is_private_or_loopback_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => v4.is_loopback() || v4.is_private() || v4.is_link_local(),
        IpAddr::V6(v6) => v6.is_loopback() || v6.is_unique_local(),
    }
}

fn is_public_ip(ip: IpAddr) -> bool {
    !is_private_or_loopback_ip(ip) && !ip.is_unspecified()
}

pub fn normalize_ip_str(raw: &str) -> Option<String> {
    let mut s = raw.trim().trim_matches('"').to_string();
    if s.is_empty() {
        return None;
    }
    if s.starts_with('[') {
        if let Some(end) = s.find(']') {
            s = s[1..end].to_string();
        }
    } else if s.matches(':').count() == 1 {
        if let Some((host, port)) = s.rsplit_once(':') {
            if port.chars().all(|c| c.is_ascii_digit()) && host.parse::<std::net::Ipv4Addr>().is_ok() {
                s = host.to_string();
            }
        }
    }
    if let Some(v4) = s.strip_prefix("::ffff:").or_else(|| s.strip_prefix("::FFFF:")) {
        s = v4.to_string();
    }
    if s == "::1" {
        return Some("127.0.0.1".to_string());
    }
    s.parse::<IpAddr>().ok().map(|ip| ip.to_string())
}

fn extract_best_ip_from_list(raw: &str, right_to_left: bool) -> Option<String> {
    let mut parsed: Vec<(String, IpAddr)> = raw
        .split(',')
        .filter_map(normalize_ip_str)
        .filter_map(|s| s.parse::<IpAddr>().ok().map(|ip| (s, ip)))
        .collect();

    if right_to_left {
        parsed.reverse();
    }

    if let Some((s, _)) = parsed.iter().find(|(_, ip)| is_public_ip(*ip)) {
        return Some(s.clone());
    }
    parsed.first().map(|(s, _)| s.clone())
}

pub fn extract_client_ip_from_headers(headers: &HeaderMap) -> Option<String> {
    for (name, right_to_left) in [
        ("x-bds-client-ip", false),
        ("cf-connecting-ip", false),
        ("true-client-ip", false),
        ("x-vercel-forwarded-for", false),
        ("x-real-ip", false),
        ("x-forwarded-for", true),
    ] {
        if let Some(val) = headers.get(name).and_then(|v| v.to_str().ok()) {
            if let Some(ip) = extract_best_ip_from_list(val, right_to_left) {
                return Some(ip);
            }
        }
    }
    None
}

pub fn extract_verified_client_ip(
    peer: Option<SocketAddr>,
    headers: &HeaderMap,
    state: &AppState,
) -> String {
    let peer_ip = peer.map(|s| s.ip());
    let peer_is_trusted_proxy = peer_ip.map(is_private_or_loopback_ip).unwrap_or(false);

    let proxy_key_ok = match &state.security_state.internal_proxy_key {
        Some(expected) => headers
            .get("x-bds-internal-proxy")
            .and_then(|v| v.to_str().ok())
            .map(|provided| constant_time_eq(provided.trim(), expected))
            .unwrap_or(false),
        None => true,
    };

    if peer_is_trusted_proxy && proxy_key_ok {
        if let Some(ip) = extract_client_ip_from_headers(headers) {
            return ip;
        }
    }

    peer_ip
        .and_then(|ip| normalize_ip_str(&ip.to_string()))
        .unwrap_or_else(|| "0.0.0.0".to_string())
}

pub fn is_dev_localhost_exempt(ip: &str, state: &AppState) -> bool {
    !state.security_state.is_production
        && std::env::var("BDS_DEV_EXEMPT_LOCALHOST").as_deref() == Ok("true")
        && (ip == "127.0.0.1" || ip == "::1")
}

// ---------------------------------------------------------------------------
// CSRF Protection (Double-Submit Signed Cookie + Origin/Sec-Fetch-Site)
// ---------------------------------------------------------------------------

pub fn issue_csrf_token(csrf_secret: &str) -> String {
    let nonce = random_hex(16);
    let ts = now_millis();
    let payload = format!("{nonce}.{ts}");
    let mut mac = HmacSha256::new_from_slice(csrf_secret.as_bytes())
        .expect("HMAC accepts any key length");
    mac.update(payload.as_bytes());
    let sig = hex::encode(mac.finalize().into_bytes());
    format!("{payload}.{sig}")
}

pub fn verify_csrf_token_value(token: &str, csrf_secret: &str) -> bool {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 || parts[0].is_empty() || parts[1].is_empty() || parts[2].is_empty() {
        return false;
    }
    let payload = format!("{}.{}", parts[0], parts[1]);
    let Ok(mut mac) = HmacSha256::new_from_slice(csrf_secret.as_bytes()) else {
        return false;
    };
    mac.update(payload.as_bytes());
    let expected_sig = hex::encode(mac.finalize().into_bytes());
    if !constant_time_eq(parts[2], &expected_sig) {
        return false;
    }
    let Ok(ts) = parts[1].parse::<i64>() else {
        return false;
    };
    let age = now_millis() - ts;
    (0..=CSRF_TTL_MS).contains(&age)
}

pub fn build_csrf_cookie_header(value: &str, max_age: i64, secure: bool) -> String {
    let secure_attr = if secure { "; Secure" } else { "" };
    format!("bds_csrf={value}; SameSite=Strict; Path=/; Max-Age={max_age}{secure_attr}")
}

pub fn is_allowed_origin(origin_or_referer: &str, is_production: bool) -> bool {
    let Ok(parsed) = url::Url::parse(origin_or_referer) else {
        return false;
    };
    let Some(host) = parsed.host_str() else {
        return false;
    };
    let host_lower = host.to_lowercase();
    if host_lower == "bddebaterssociety.org"
        || host_lower.ends_with(".bddebaterssociety.org")
        || host_lower == "bds.org.bd"
        || host_lower.ends_with(".bds.org.bd")
    {
        return parsed.scheme() == "https";
    }
    if parsed.scheme() == "https"
        && (host_lower == "bds-lime-ten.vercel.app"
            || host_lower.ends_with(".bds-lime-ten.vercel.app"))
    {
        return true;
    }
    for vercel_env in ["VERCEL_URL", "VERCEL_PROJECT_PRODUCTION_URL"] {
        if let Ok(vh) = std::env::var(vercel_env) {
            let trimmed = vh.trim().trim_start_matches("https://").trim_start_matches("http://").to_lowercase();
            if !trimmed.is_empty() && host_lower == trimmed && parsed.scheme() == "https" {
                return true;
            }
        }
    }
    if let Ok(extra) = std::env::var("BDS_ALLOWED_ORIGINS") {
        for item in extra.split(',').map(str::trim).filter(|s| !s.is_empty()) {
            if let Ok(eu) = url::Url::parse(item) {
                if eu.host_str().map(|h| h.to_lowercase()) == Some(host_lower.clone()) {
                    return true;
                }
            }
        }
    }
    if let Ok(admin_dom) = std::env::var("ADMIN_DOMAIN") {
        if !admin_dom.trim().is_empty() && host_lower == admin_dom.trim().to_lowercase() {
            return true;
        }
    }
    if let Ok(site_url) = std::env::var("NEXT_PUBLIC_SITE_URL") {
        if let Ok(su) = url::Url::parse(site_url.trim()) {
            if su.host_str().map(|h| h.to_lowercase()) == Some(host_lower.clone()) {
                return true;
            }
        }
    }
    if !is_production && (host_lower == "localhost" || host_lower == "127.0.0.1" || host_lower.ends_with(".localhost")) {
        return true;
    }
    false
}

pub fn verify_csrf_request(headers: &HeaderMap, state: &AppState) -> bool {
    if let Some(sfs) = headers.get("sec-fetch-site").and_then(|v| v.to_str().ok()) {
        if sfs.eq_ignore_ascii_case("cross-site") {
            return false;
        }
    }

    let is_same_forwarded_host = |candidate: &str| -> bool {
        let Ok(parsed) = url::Url::parse(candidate) else {
            return false;
        };
        if state.security_state.is_production && parsed.scheme() != "https" {
            return false;
        }
        let Some(cand_host) = parsed.host_str().map(|h| h.to_lowercase()) else {
            return false;
        };
        let sfs_same = headers
            .get("sec-fetch-site")
            .and_then(|v| v.to_str().ok())
            .map(|v| v.eq_ignore_ascii_case("same-origin"))
            .unwrap_or(false);
        if !sfs_same {
            return false;
        }
        headers
            .get("x-forwarded-host")
            .and_then(|v| v.to_str().ok())
            .and_then(|raw| raw.split(',').next())
            .map(|h| h.trim().split(':').next().unwrap_or("").to_lowercase())
            .map(|fh| !fh.is_empty() && fh == cand_host)
            .unwrap_or(false)
    };

    if let Some(origin) = headers.get(ORIGIN).and_then(|v| v.to_str().ok()) {
        if !is_allowed_origin(origin, state.security_state.is_production)
            && !is_same_forwarded_host(origin)
        {
            return false;
        }
    } else if let Some(referer) = headers.get(REFERER).and_then(|v| v.to_str().ok()) {
        if !is_allowed_origin(referer, state.security_state.is_production)
            && !is_same_forwarded_host(referer)
        {
            return false;
        }
    } else if state.security_state.is_production {
        let sfs_same = headers
            .get("sec-fetch-site")
            .and_then(|v| v.to_str().ok())
            .map(|v| v.eq_ignore_ascii_case("same-origin"))
            .unwrap_or(false);
        if !sfs_same {
            return false;
        }
    }

    let Some(header_tok) = headers
        .get("x-csrf-token")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
    else {
        return false;
    };

    let Some(cookie_hdr) = headers.get(COOKIE).and_then(|v| v.to_str().ok()) else {
        return false;
    };

    let cookie_tok = Cookie::split_parse(cookie_hdr)
        .flatten()
        .find(|c| c.name() == "bds_csrf")
        .map(|c| c.value().to_string());

    let Some(cookie_tok) = cookie_tok else {
        return false;
    };

    constant_time_eq(header_tok, &cookie_tok)
        && verify_csrf_token_value(header_tok, &state.security_state.csrf_secret)
}

// ---------------------------------------------------------------------------
// Proof-of-Work Challenge Engine (Bot Barrier + Replay Protection)
// ---------------------------------------------------------------------------

pub fn issue_pow_challenge(secret: &str) -> (String, u8) {
    let nonce = random_hex(12);
    let ts = now_millis();
    let payload = format!("{nonce}.{ts}");
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes())
        .expect("HMAC accepts any key length");
    mac.update(payload.as_bytes());
    let sig = hex::encode(mac.finalize().into_bytes());
    (format!("{payload}.{sig}"), POW_DIFFICULTY_BITS)
}

fn has_leading_zero_bits(hash: &[u8], bits: u8) -> bool {
    let full_bytes = (bits / 8) as usize;
    let rem_bits = bits % 8;
    if hash.len() < full_bytes + usize::from(rem_bits > 0) {
        return false;
    }
    if hash[..full_bytes].iter().any(|&b| b != 0) {
        return false;
    }
    if rem_bits > 0 {
        let mask = 0xFFu8 << (8 - rem_bits);
        if (hash[full_bytes] & mask) != 0 {
            return false;
        }
    }
    true
}

pub async fn verify_pow_solution(
    challenge: &str,
    solution: &str,
    secret: &str,
    used_nonces: &RwLock<HashMap<String, i64>>,
) -> Result<(), String> {
    if challenge.is_empty() || solution.is_empty() || solution.len() > 64 {
        return Err("Invalid security challenge.".to_string());
    }

    let parts: Vec<&str> = challenge.split('.').collect();
    if parts.len() != 3 || parts[0].is_empty() || parts[1].is_empty() || parts[2].is_empty() {
        return Err("Malformed security challenge.".to_string());
    }

    let payload = format!("{}.{}", parts[0], parts[1]);
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes())
        .map_err(|_| "Security verification error.".to_string())?;
    mac.update(payload.as_bytes());
    let expected_sig = hex::encode(mac.finalize().into_bytes());
    if !constant_time_eq(parts[2], &expected_sig) {
        return Err("Tampered security challenge.".to_string());
    }

    let ts = parts[1]
        .parse::<i64>()
        .map_err(|_| "Invalid security challenge timestamp.".to_string())?;
    let now = now_millis();
    let elapsed = now - ts;
    if elapsed < POW_MIN_ELAPSED_MS {
        return Err("Submission completed too rapidly for a human. Please try again.".to_string());
    }
    if elapsed > POW_TTL_MS {
        return Err("Security challenge expired. Please refresh and try again.".to_string());
    }

    let mut hasher = Sha256::new();
    hasher.update(format!("{challenge}:{solution}").as_bytes());
    let digest = hasher.finalize();
    if !has_leading_zero_bits(&digest, POW_DIFFICULTY_BITS) {
        return Err("Security challenge verification failed.".to_string());
    }

    let mut nonces = used_nonces.write().await;
    if nonces.len() > 10_000 {
        nonces.retain(|_, exp| *exp > now);
    }
    if nonces.contains_key(parts[0]) {
        return Err("Security challenge already used. Please refresh and try again.".to_string());
    }
    nonces.insert(parts[0].to_string(), ts + POW_TTL_MS);

    Ok(())
}

// ---------------------------------------------------------------------------
// Global In-Process WAF + Adaptive Rate Limiter + Response Scrubbing
// ---------------------------------------------------------------------------

pub async fn security_middleware(
    State(state): State<Arc<AppState>>,
    mut req: Request<Body>,
    next: Next,
) -> Response {
    req.headers_mut().remove("x-bds-verified-ip");
    let peer = req
        .extensions()
        .get::<ConnectInfo<SocketAddr>>()
        .map(|c| c.0);
    let ip = extract_verified_client_ip(peer, req.headers(), &state);
    if let Ok(hv) = HeaderValue::from_str(&ip) {
        req.headers_mut().insert("x-bds-verified-ip", hv);
    }

    // 0. Mandatory Internal Proxy Gate (cloaks backend from direct external/AI access)
    if let Some(expected_key) = &state.security_state.internal_proxy_key {
        let is_health = req.uri().path() == "/api/health";
        if !is_health {
            let provided_ok = req
                .headers()
                .get("x-bds-internal-proxy")
                .and_then(|v| v.to_str().ok())
                .map(|provided| constant_time_eq(provided.trim(), expected_key))
                .unwrap_or(false);
            if !provided_ok {
                return (StatusCode::NOT_FOUND, "Not Found").into_response();
            }
        }
    }

    // 1. Offensive Scanner User-Agent Blocker
    if let Some(ua) = req.headers().get(USER_AGENT).and_then(|v| v.to_str().ok()) {
        let ua_low = ua.to_lowercase();
        if SCANNER_UA_FRAGMENTS.iter().any(|frag| ua_low.contains(frag)) {
            tracing::warn!("[WAF] Blocked scanner UA from {ip}");
            return (
                StatusCode::FORBIDDEN,
                Json(serde_json::json!({ "success": false, "error": "Forbidden" })),
            )
                .into_response();
        }
    }

    // 2. URI / Query Probe Inspection
    let uri_low = req.uri().to_string().to_lowercase();
    if MALICIOUS_URI_PATTERNS.iter().any(|pat| uri_low.contains(pat)) {
        tracing::warn!("[WAF] Blocked malicious URI probe from {ip}");
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "Bad request" })),
        )
            .into_response();
    }

    // 3. Adaptive Global Rate Limiter
    if !is_dev_localhost_exempt(&ip, &state) {
        let is_admin = crate::auth::is_admin_request_async(req.headers(), &state).await;
        let max_req = if is_admin { 1200 } else { GLOBAL_RATE_MAX_REQ };
        let now = now_millis();
        let mut limits = state.security_state.global_rate_limits.write().await;
        if limits.len() > 10_000 {
            limits.retain(|_, rec| {
                rec.banned_until > now || now - rec.window_start <= GLOBAL_RATE_WINDOW_MS
            });
        }
        let rec = limits.entry(ip.clone()).or_insert(GlobalRateEntry {
            count: 0,
            window_start: now,
            banned_until: 0,
        });
        if rec.banned_until > now {
            return (
                StatusCode::TOO_MANY_REQUESTS,
                Json(serde_json::json!({ "success": false, "error": "Too many requests." })),
            )
                .into_response();
        }
        if now - rec.window_start > GLOBAL_RATE_WINDOW_MS {
            rec.count = 1;
            rec.window_start = now;
            rec.banned_until = 0;
        } else {
            rec.count += 1;
            if rec.count > max_req {
                rec.banned_until = now + GLOBAL_BAN_MS;
                tracing::warn!("[WAF] Global rate ban applied to {ip}");
                return (
                    StatusCode::TOO_MANY_REQUESTS,
                    Json(serde_json::json!({ "success": false, "error": "Too many requests." })),
                )
                    .into_response();
            }
        }
    }

    let is_uploads_get =
        matches!(*req.method(), Method::GET | Method::HEAD) && req.uri().path().starts_with("/uploads/");

    let mut resp = next.run(req).await;

    // 4. Response Header Scrubbing & Hardening
    let is_success = resp.status().is_success();
    let headers = resp.headers_mut();
    headers.remove("server");
    headers.remove("x-powered-by");
    headers.insert("x-content-type-options", HeaderValue::from_static("nosniff"));
    headers.insert("x-frame-options", HeaderValue::from_static("DENY"));
    headers.insert(
        "referrer-policy",
        HeaderValue::from_static("strict-origin-when-cross-origin"),
    );
    headers.insert(
        "cross-origin-resource-policy",
        HeaderValue::from_static("same-origin"),
    );
    headers.insert(
        "x-permitted-cross-domain-policies",
        HeaderValue::from_static("none"),
    );
    headers.insert(
        "x-download-options",
        HeaderValue::from_static("noopen"),
    );
    if !headers.contains_key(CACHE_CONTROL) {
        if is_uploads_get && is_success {
            headers.insert(
                CACHE_CONTROL,
                HeaderValue::from_static("public, max-age=31536000, stale-while-revalidate=86400"),
            );
        } else {
            headers.insert(
                CACHE_CONTROL,
                HeaderValue::from_static("no-store, no-cache, must-revalidate"),
            );
        }
    }

    resp
}

pub fn build_cors_layer(is_production: bool) -> CorsLayer {
    let mut allowed: Vec<HeaderValue> = vec![
        HeaderValue::from_static("https://bddebaterssociety.org"),
        HeaderValue::from_static("https://www.bddebaterssociety.org"),
        HeaderValue::from_static("https://desk.bddebaterssociety.org"),
        HeaderValue::from_static("https://admin.bddebaterssociety.org"),
        HeaderValue::from_static("https://bds.org.bd"),
        HeaderValue::from_static("https://www.bds.org.bd"),
        HeaderValue::from_static("https://desk.bds.org.bd"),
        HeaderValue::from_static("https://admin.bds.org.bd"),
    ];

    if !is_production {
        allowed.push(HeaderValue::from_static("http://localhost:3000"));
        allowed.push(HeaderValue::from_static("http://127.0.0.1:3000"));
        allowed.push(HeaderValue::from_static("http://desk.localhost:3000"));
        allowed.push(HeaderValue::from_static("http://admin.localhost:3000"));
    }

    if let Ok(extra) = std::env::var("BDS_ALLOWED_ORIGINS") {
        for item in extra.split(',').map(str::trim).filter(|s| !s.is_empty()) {
            if let Ok(hv) = HeaderValue::from_str(item) {
                allowed.push(hv);
            }
        }
    }

    for env_key in ["NEXT_PUBLIC_SITE_URL", "ADMIN_DOMAIN"] {
        if let Ok(val) = std::env::var(env_key) {
            let trimmed = val.trim();
            if !trimmed.is_empty() {
                let formatted = if trimmed.starts_with("http") {
                    trimmed.to_string()
                } else {
                    format!("https://{trimmed}")
                };
                if let Ok(hv) = HeaderValue::from_str(&formatted) {
                    allowed.push(hv);
                }
            }
        }
    }

    CorsLayer::new()
        .allow_origin(AllowOrigin::list(allowed))
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([
            CONTENT_TYPE,
            HeaderName::from_static("x-csrf-token"),
            HeaderName::from_static("x-requested-with"),
        ])
        .allow_credentials(true)
}
