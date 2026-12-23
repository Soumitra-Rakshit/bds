use std::collections::HashMap;
use std::net::{IpAddr, SocketAddr};
use std::sync::{Arc, OnceLock};
use std::time::Duration;

use axum::body::Bytes;
use axum::extract::{ConnectInfo, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::DateTime;
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};

type HmacSha256 = Hmac<Sha256>;
const AUTOFILL_TOKEN_TTL_MS: i64 = 2 * 60 * 60 * 1000;

pub fn sign_autofill_token(cache_key: &str, secret: &str) -> String {
    let expires_at = now_millis() + AUTOFILL_TOKEN_TTL_MS;
    let payload = format!("{cache_key}:{expires_at}");
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).expect("HMAC accepts any key size");
    mac.update(payload.as_bytes());
    let sig = hex::encode(mac.finalize().into_bytes());
    format!("{expires_at}.{sig}")
}

pub fn verify_autofill_token(raw_url: &str, token: &str, secret: &str) -> bool {
    let Ok((_url, cache_key)) = validate_fb_event_url(raw_url) else {
        return false;
    };
    let Some((exp_str, sig_hex)) = token.trim().split_once('.') else {
        return false;
    };
    let Ok(expires_at) = exp_str.parse::<i64>() else {
        return false;
    };
    if now_millis() > expires_at {
        return false;
    }
    let Ok(sig_bytes) = hex::decode(sig_hex) else {
        return false;
    };
    let payload = format!("{cache_key}:{expires_at}");
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).expect("HMAC accepts any key size");
    mac.update(payload.as_bytes());
    mac.verify_slice(&sig_bytes).is_ok()
}
use tokio::sync::RwLock;
use url::Url;

use crate::compression::{compress_lossless_sync, detect_verified_format};
use crate::security::{extract_verified_client_ip, is_dev_localhost_exempt};
use crate::state::{now_millis, AppState};

const MAX_CACHE_ENTRIES: usize = 500;
const IP_WINDOW_MS: i64 = 10 * 60 * 1000;
const IP_MAX_REQ: usize = 6;
const GLOBAL_WINDOW_MS: i64 = 60 * 1000;
const GLOBAL_MAX_OUTBOUND: usize = 15;
const MAX_HTML_BYTES: usize = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES: usize = 8 * 1024 * 1024;

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FbPreviewData {
    pub title: String,
    pub organizer: String,
    pub start_date: String,
    pub end_date: String,
    pub venue: String,
    pub city: String,
    pub location_type: String,
    pub format: String,
    pub categories: Vec<String>,
    pub description: String,
    pub image_url: String,
    pub facebook_event_url: String,
    pub fee_amount: String,
    pub fee_currency: String,
    pub total_slots: String,
    pub pre_reg_url: String,
}

#[derive(Clone, Debug)]
struct CachedFbPreview {
    data: FbPreviewData,
    filled_fields: Vec<String>,
}

pub struct FbPreviewState {
    cache: moka::future::Cache<String, CachedFbPreview>,
    ip_hits: RwLock<HashMap<String, Vec<i64>>>,
    global_outbound_hits: RwLock<Vec<i64>>,
    client: reqwest::Client,
}

impl FbPreviewState {
    pub fn new() -> Self {
        let redirect_policy = reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 3 {
                return attempt.stop();
            }
            let url = attempt.url();
            if url.scheme() != "https" {
                return attempt.stop();
            }
            let host = url.host_str().unwrap_or("").to_lowercase();
            let allowed = host == "facebook.com"
                || host.ends_with(".facebook.com")
                || host == "fb.me"
                || host == "fbsbx.com"
                || host.ends_with(".fbsbx.com")
                || host.ends_with(".fbcdn.net");
            if allowed {
                attempt.follow()
            } else {
                attempt.stop()
            }
        });

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .redirect(redirect_policy)
            .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
            .build()
            .expect("Failed to initialize FB preview HTTP client");

        let cache = moka::future::Cache::builder()
            .max_capacity(MAX_CACHE_ENTRIES as u64)
            .time_to_live(Duration::from_secs(6 * 3600))
            .build();

        Self {
            cache,
            ip_hits: RwLock::new(HashMap::new()),
            global_outbound_hits: RwLock::new(Vec::new()),
            client,
        }
    }
}

pub fn validate_fb_event_url(raw: &str) -> Result<(Url, String), String> {
    let trimmed_raw = raw.trim();
    if trimmed_raw.is_empty() || trimmed_raw.len() > 500 {
        return Err("Please provide a valid Facebook event URL.".to_string());
    }
    let normalized = if trimmed_raw.starts_with("facebook.com/")
        || trimmed_raw.starts_with("www.facebook.com/")
        || trimmed_raw.starts_with("m.facebook.com/")
        || trimmed_raw.starts_with("web.facebook.com/")
        || trimmed_raw.starts_with("fb.me/")
    {
        format!("https://{trimmed_raw}")
    } else {
        trimmed_raw.to_string()
    };

    let parsed = Url::parse(&normalized).map_err(|_| "Invalid URL format.".to_string())?;
    if parsed.scheme() != "https" {
        return Err("Only HTTPS Facebook event URLs are supported.".to_string());
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("Invalid URL credentials.".to_string());
    }
    if let Some(port) = parsed.port() {
        if port != 443 {
            return Err("Invalid URL port.".to_string());
        }
    }

    let host = parsed.host_str().unwrap_or("").to_lowercase();
    let is_fb_host = matches!(
        host.as_str(),
        "facebook.com" | "www.facebook.com" | "m.facebook.com" | "web.facebook.com"
    );
    let is_fb_short = host == "fb.me";
    if !is_fb_host && !is_fb_short {
        return Err("URL must be a public facebook.com or fb.me event link.".to_string());
    }

    let path = parsed.path();
    let cache_key: String;
    if is_fb_host {
        static EVENT_RE: OnceLock<Regex> = OnceLock::new();
        let event_re = EVENT_RE.get_or_init(|| Regex::new(r"^/events/(?:s/[^/]+/)?(\d{6,25})").unwrap());
        if let Some(caps) = event_re.captures(path) {
            cache_key = caps[1].to_string();
        } else if path.starts_with("/share/") {
            let mut hasher = Sha256::new();
            hasher.update(parsed.as_str().as_bytes());
            cache_key = hex::encode(hasher.finalize())[..16].to_string();
        } else {
            return Err("URL must point to a Facebook event (/events/<id> or /share/...).".to_string());
        }
    } else if path.starts_with("/e/") && path.len() > 4 {
        let mut hasher = Sha256::new();
        hasher.update(parsed.as_str().as_bytes());
        cache_key = hex::encode(hasher.finalize())[..16].to_string();
    } else {
        return Err("Short fb.me link must be an event link (/e/...).".to_string());
    }

    Ok((parsed, cache_key))
}

fn is_disallowed_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => {
            let oct = v4.octets();
            let is_cgnat = oct[0] == 100 && (oct[1] & 0b1100_0000) == 64;
            v4.is_loopback()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_multicast()
                || v4.is_unspecified()
                || v4.is_broadcast()
                || is_cgnat
        }
        IpAddr::V6(v6) => {
            v6.is_loopback() || v6.is_unspecified() || v6.is_multicast() || v6.is_unique_local()
        }
    }
}

async fn verify_public_host_dns(host: &str) -> Result<(), String> {
    let addrs = tokio::net::lookup_host((host, 443))
        .await
        .map_err(|_| "Could not resolve host.".to_string())?;
    let mut any = false;
    for addr in addrs {
        any = true;
        if is_disallowed_ip(addr.ip()) {
            return Err("Blocked non-public destination.".to_string());
        }
    }
    if !any {
        return Err("No DNS records found for host.".to_string());
    }
    Ok(())
}

async fn read_html_head_aware(mut res: reqwest::Response, max_bytes: usize) -> Result<Vec<u8>, String> {
    let mut buf = Vec::new();
    let mut has_desc = false;
    let mut has_ts = false;
    while let Some(chunk) = res
        .chunk()
        .await
        .map_err(|_| "Failed reading remote response.".to_string())?
    {
        if buf.len() + chunk.len() > max_bytes {
            break;
        }
        buf.extend_from_slice(&chunk);
        if !has_desc && buf.windows(19).any(|w| w == b"\"event_description\"") {
            has_desc = true;
        }
        if !has_ts && buf.windows(17).any(|w| w == b"\"start_timestamp\"") {
            has_ts = true;
        }
        if has_desc && has_ts {
            break;
        }
    }
    Ok(buf)
}

fn decode_html_entities(input: &str) -> String {
    let mut s = input
        .replace("&amp;", "&")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&#x27;", "'")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&nbsp;", " ");

    static DEC_RE: OnceLock<Regex> = OnceLock::new();
    let dec_re = DEC_RE.get_or_init(|| Regex::new(r"&#(\d{1,6});").unwrap());
    s = dec_re
        .replace_all(&s, |caps: &regex::Captures| {
            caps[1]
                .parse::<u32>()
                .ok()
                .and_then(char::from_u32)
                .map(|c| c.to_string())
                .unwrap_or_default()
        })
        .to_string();

    static HEX_RE: OnceLock<Regex> = OnceLock::new();
    let hex_re = HEX_RE.get_or_init(|| Regex::new(r"(?i)&#x([0-9a-f]{1,6});").unwrap());
    s = hex_re
        .replace_all(&s, |caps: &regex::Captures| {
            u32::from_str_radix(&caps[1], 16)
                .ok()
                .and_then(char::from_u32)
                .map(|c| c.to_string())
                .unwrap_or_default()
        })
        .to_string();

    s
}

fn extract_meta_content(html: &str, property_or_name: &str) -> Option<String> {
    let pat = format!(
        r#"(?is)<meta[^>]+(?:property|name)\s*=\s*["']{}["'][^>]+content\s*=\s*["']([^"']*)["']"#,
        regex::escape(property_or_name)
    );
    if let Ok(re) = Regex::new(&pat) {
        if let Some(c) = re.captures(html) {
            let val = decode_html_entities(c[1].trim());
            if !val.is_empty() {
                return Some(val);
            }
        }
    }
    let pat_rev = format!(
        r#"(?is)<meta[^>]+content\s*=\s*["']([^"']*)["'][^>]+(?:property|name)\s*=\s*["']{}["']"#,
        regex::escape(property_or_name)
    );
    if let Ok(re) = Regex::new(&pat_rev) {
        if let Some(c) = re.captures(html) {
            let val = decode_html_entities(c[1].trim());
            if !val.is_empty() {
                return Some(val);
            }
        }
    }
    None
}

fn parse_iso_date_prefix(raw: &str) -> Option<String> {
    static ISO_RE: OnceLock<Regex> = OnceLock::new();
    let re = ISO_RE.get_or_init(|| Regex::new(r"(\d{4}-\d{2}-\d{2})").unwrap());
    re.captures(raw).map(|c| c[1].to_string())
}

fn detect_debate_fields(title: &str, desc: &str, is_online_hint: bool, data: &mut FbPreviewData) {
    let combined = format!("{title} {desc}").to_lowercase();

    if combined.contains("hybrid") {
        data.location_type = "Hybrid".to_string();
    } else if is_online_hint
        || combined.contains("online")
        || combined.contains("virtual")
        || combined.contains("zoom")
        || combined.contains("discord")
        || combined.contains("google meet")
    {
        data.location_type = "Online".to_string();
    } else {
        data.location_type = "Offline".to_string();
    }

    let cities = [
        ("dhaka", "Dhaka"),
        ("chattogram", "Chattogram"),
        ("chittagong", "Chattogram"),
        ("rajshahi", "Rajshahi"),
        ("sylhet", "Sylhet"),
        ("khulna", "Khulna"),
        ("barishal", "Barishal"),
        ("barisal", "Barishal"),
        ("rangpur", "Rangpur"),
        ("mymensingh", "Mymensingh"),
    ];
    for (needle, label) in cities {
        if combined.contains(needle) {
            data.city = label.to_string();
            break;
        }
    }

    static BP_RE: OnceLock<Regex> = OnceLock::new();
    let bp_re = BP_RE.get_or_init(|| Regex::new(r"\b(bp|british parliamentary)\b").unwrap());
    static AP_RE: OnceLock<Regex> = OnceLock::new();
    let ap_re = AP_RE.get_or_init(|| Regex::new(r"\b(ap|asian parliamentary)\b").unwrap());

    if bp_re.is_match(&combined) {
        data.format = "BP".to_string();
    } else if combined.contains("australs") {
        data.format = "Australs".to_string();
    } else if combined.contains("traditional") {
        data.format = "Traditionals".to_string();
    } else if ap_re.is_match(&combined) {
        data.format = "AP".to_string();
    }

    static ISC_RE: OnceLock<Regex> = OnceLock::new();
    let isc_re = ISC_RE.get_or_init(|| Regex::new(r"\bisc\b").unwrap());
    static IV_RE: OnceLock<Regex> = OnceLock::new();
    let iv_re = IV_RE.get_or_init(|| Regex::new(r"\biv\b").unwrap());

    let mut cats = Vec::new();
    if combined.contains("isc open") || combined.contains("isc (open)") {
        cats.push("ISC (Open)".to_string());
    } else if combined.contains("inter school")
        || combined.contains("inter-school")
        || combined.contains("school & college")
        || isc_re.is_match(&combined)
    {
        cats.push("ISC (Institutional)".to_string());
    }
    if combined.contains("inter university")
        || combined.contains("inter-university")
        || combined.contains("inter versity")
        || combined.contains("inter-versity")
        || iv_re.is_match(&combined)
    {
        cats.push("IV".to_string());
    }
    if combined.contains("inter club") || combined.contains("inter-club") {
        cats.push("IC".to_string());
    }
    if combined.contains("open") && !cats.contains(&"ISC (Open)".to_string()) {
        cats.push("Open".to_string());
    }
    if !cats.is_empty() {
        data.categories = cats;
    }
}

fn score_institutional_host(name: &str) -> i32 {
    let low = name.to_lowercase();
    let keywords = [
        "debating",
        "debate",
        "society",
        "club",
        "forum",
        "university",
        "college",
        "school",
        "union",
        "association",
        "council",
        "academy",
        "institute",
        "federation",
        "organization",
        "organisation",
        "parliament",
        "committee",
    ];
    let mut score = 0;
    for kw in keywords {
        if low.contains(kw) {
            score += 10;
        }
    }
    static ABBR_RE: OnceLock<Regex> = OnceLock::new();
    let abbr_re = ABBR_RE.get_or_init(|| Regex::new(r"\b(?:dc|ds|df|suds|duds|nddc)\b").unwrap());
    if abbr_re.is_match(&low) {
        score += 5;
    }
    score
}

pub fn select_best_institutional_host(candidates: &[String]) -> String {
    static OTHERS_RE: OnceLock<Regex> = OnceLock::new();
    let others_re = OTHERS_RE.get_or_init(|| Regex::new(r"(?i)\s+and\s+\d+\s+others?$").unwrap());

    let mut expanded: Vec<String> = Vec::new();
    for raw in candidates {
        let stripped = others_re.replace(raw.trim(), "").trim().to_string();
        if stripped.is_empty() {
            continue;
        }
        for part in stripped.split(", ") {
            let p = part.trim().trim_matches(|c| c == ',' || c == '·').trim();
            if !p.is_empty() {
                expanded.push(p.chars().take(120).collect());
            }
        }
    }

    let mut best = String::new();
    let mut best_score = -1;
    for cand in expanded {
        let sc = score_institutional_host(&cand);
        if sc > best_score {
            best_score = sc;
            best = cand;
        }
    }
    best
}

pub fn extract_fb_metadata_from_html(html: &str, canonical_url: &str) -> (FbPreviewData, String) {
    let mut data = FbPreviewData {
        facebook_event_url: canonical_url.to_string(),
        ..Default::default()
    };
    let mut raw_image = String::new();
    let mut host_candidates: Vec<String> = Vec::new();

    if let Some(og_title) = extract_meta_content(html, "og:title") {
        let cleaned = og_title
            .trim_end_matches(" | Facebook")
            .trim_end_matches(" - Facebook")
            .trim()
            .to_string();
        data.title = cleaned;
    }

    if let Some(og_img) = extract_meta_content(html, "og:image") {
        raw_image = og_img;
    }

    let mut og_desc_text = String::new();
    if let Some(og_desc) = extract_meta_content(html, "og:description") {
        static BY_RE: OnceLock<Regex> = OnceLock::new();
        let by_re = BY_RE.get_or_init(|| {
            Regex::new(r"(?i)^Event(?:\s+in\s+[^·\n]+?)?\s+by\s+(.+?)(?:\s+and\s+\d+\s+others?)?(?:\s+on\s+|\s*·|$)").unwrap()
        });
        if let Some(caps) = by_re.captures(&og_desc) {
            host_candidates.push(caps[1].trim().to_string());
        }
        if data.start_date.is_empty() {
            static NAT_DATE_RE: OnceLock<Regex> = OnceLock::new();
            let nat_re = NAT_DATE_RE.get_or_init(|| {
                Regex::new(r"(?i)\bon\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})").unwrap()
            });
            if let Some(caps) = nat_re.captures(&og_desc) {
                let month = match caps[1].to_lowercase().as_str() {
                    "january" => "01",
                    "february" => "02",
                    "march" => "03",
                    "april" => "04",
                    "may" => "05",
                    "june" => "06",
                    "july" => "07",
                    "august" => "08",
                    "september" => "09",
                    "october" => "10",
                    "november" => "11",
                    "december" => "12",
                    _ => "01",
                };
                if let Ok(day) = caps[2].parse::<u32>() {
                    data.start_date = format!("{}-{month}-{day:02}", &caps[3]);
                }
            }
        }
        og_desc_text = og_desc;
    }

    // Real Event Description from embedded Facebook JSON ("event_description":{"text":"..."})
    static DESC_RE: OnceLock<Regex> = OnceLock::new();
    let desc_re = DESC_RE.get_or_init(|| {
        Regex::new(r#""event_description":\{"text":("(?:[^"\\]|\\.)*")"#).unwrap()
    });
    if let Some(caps) = desc_re.captures(html) {
        if let Ok(decoded) = serde_json::from_str::<String>(&caps[1]) {
            let trimmed = decoded.trim();
            if !trimmed.is_empty() {
                data.description = trimmed.chars().take(2500).collect();
            }
        }
    }

    // JSON-LD Event extraction
    static LD_RE: OnceLock<Regex> = OnceLock::new();
    let ld_re = LD_RE.get_or_init(|| {
        Regex::new(r#"(?is)<script[^>]+type\s*=\s*["']application/ld\+json["'][^>]*>(.*?)</script>"#)
            .unwrap()
    });
    for caps in ld_re.captures_iter(html) {
        if let Ok(val) = serde_json::from_str::<Value>(caps[1].trim()) {
            let is_event = val
                .get("@type")
                .and_then(|t| t.as_str())
                .map(|t| t.eq_ignore_ascii_case("Event"))
                .unwrap_or(false);
            if is_event {
                if data.title.is_empty() {
                    if let Some(n) = val.get("name").and_then(|v| v.as_str()) {
                        data.title = n.trim().to_string();
                    }
                }
                if let Some(sd) = val.get("startDate").and_then(|v| v.as_str()) {
                    if let Some(d) = parse_iso_date_prefix(sd) {
                        data.start_date = d;
                    }
                }
                if let Some(ed) = val.get("endDate").and_then(|v| v.as_str()) {
                    if let Some(d) = parse_iso_date_prefix(ed) {
                        data.end_date = d;
                    }
                }
                if let Some(loc) = val.get("location").and_then(|l| l.get("name")).and_then(|v| v.as_str()) {
                    data.venue = loc.trim().chars().take(180).collect();
                }
                if let Some(org_val) = val.get("organizer") {
                    if let Some(name) = org_val.get("name").and_then(|v| v.as_str()) {
                        host_candidates.push(name.trim().to_string());
                    } else if let Some(arr) = org_val.as_array() {
                        for item in arr {
                            if let Some(name) = item.get("name").and_then(|v| v.as_str()) {
                                host_candidates.push(name.trim().to_string());
                            }
                        }
                    }
                }
                if raw_image.is_empty() {
                    if let Some(img) = val.get("image").and_then(|v| v.as_str()) {
                        raw_image = img.trim().to_string();
                    }
                }
                break;
            }
        }
    }

    // Embedded Facebook timestamp fallback
    if data.start_date.is_empty() {
        static TS_START_RE: OnceLock<Regex> = OnceLock::new();
        let re = TS_START_RE.get_or_init(|| Regex::new(r#""start_timestamp":(\d{10})"#).unwrap());
        if let Some(caps) = re.captures(html) {
            if let Ok(ts) = caps[1].parse::<i64>() {
                if let Some(dt) = DateTime::from_timestamp(ts, 0) {
                    data.start_date = dt.format("%Y-%m-%d").to_string();
                }
            }
        }
    }
    if data.end_date.is_empty() {
        static TS_END_RE: OnceLock<Regex> = OnceLock::new();
        let re = TS_END_RE.get_or_init(|| Regex::new(r#""end_timestamp":(\d{10})"#).unwrap());
        if let Some(caps) = re.captures(html) {
            if let Ok(ts) = caps[1].parse::<i64>() {
                if let Some(dt) = DateTime::from_timestamp(ts, 0) {
                    data.end_date = dt.format("%Y-%m-%d").to_string();
                }
            }
        }
    }

    // Embedded Facebook event_creator fallback (handles __typename before name)
    static CREATOR_RE: OnceLock<Regex> = OnceLock::new();
    let creator_re = CREATOR_RE.get_or_init(|| {
        Regex::new(r#""event_creator":\{[^\}]{0,250}"name":("(?:[^"\\]|\\.)+")"#).unwrap()
    });
    if let Some(caps) = creator_re.captures(html) {
        if let Ok(decoded) = serde_json::from_str::<String>(&caps[1]) {
            let trimmed = decoded.trim();
            if !trimmed.is_empty() {
                host_candidates.push(trimmed.to_string());
            }
        }
    }

fn month_num(name: &str) -> Option<&'static str> {
    match name.to_lowercase().as_str() {
        "january" | "jan" => Some("01"),
        "february" | "feb" => Some("02"),
        "march" | "mar" => Some("03"),
        "april" | "apr" => Some("04"),
        "may" => Some("05"),
        "june" | "jun" => Some("06"),
        "july" | "jul" => Some("07"),
        "august" | "aug" => Some("08"),
        "september" | "sep" | "sept" => Some("09"),
        "october" | "oct" => Some("10"),
        "november" | "nov" => Some("11"),
        "december" | "dec" => Some("12"),
        _ => None,
    }
}

fn extract_tournament_intelligence(desc: &str, data: &mut FbPreviewData) {
    if desc.is_empty() {
        return;
    }

    // 1. Team Cap / Total Slots
    static SLOTS_RE: OnceLock<Regex> = OnceLock::new();
    let slots_re = SLOTS_RE.get_or_init(|| {
        Regex::new(r"(?i)(?:team\s*cap|slot\s*cap|total\s*slots?|team\s*slots?|slots?)\s*[:\-–—]?\s*(\d{1,4})").unwrap()
    });
    if let Some(caps) = slots_re.captures(desc) {
        data.total_slots = caps[1].to_string();
    }

    // 2. Registration Fee (only if explicitly present)
    static FEE_RE: OnceLock<Regex> = OnceLock::new();
    let fee_re = FEE_RE.get_or_init(|| {
        Regex::new(r"(?i)(?:registration\s*fee|team\s*fee|reg\s*fee|fee)\s*[:\-–—]?\s*(BDT|TK|৳|USD|\$|INR|EUR|GBP)?\s*([0-9][0-9,]{1,6})\s*(BDT|TK|TAKA|৳|USD|\$)?").unwrap()
    });
    if let Some(caps) = fee_re.captures(desc) {
        let amt: String = caps[2].chars().filter(|c| c.is_ascii_digit()).collect();
        if !amt.is_empty() {
            data.fee_amount = amt;
            let raw_cur = caps
                .get(1)
                .or_else(|| caps.get(3))
                .map(|m| m.as_str().to_uppercase())
                .unwrap_or_else(|| "BDT".to_string());
            data.fee_currency = match raw_cur.as_str() {
                "TK" | "TAKA" | "৳" | "BDT" => "BDT".to_string(),
                "$" | "USD" => "USD".to_string(),
                other => other.to_string(),
            };
        }
    }

    // 3. Pre-Registration Form URL
    static FORM_URL_RE: OnceLock<Regex> = OnceLock::new();
    let form_url_re = FORM_URL_RE.get_or_init(|| {
        Regex::new(r#"https?://(?:docs\.google\.com/forms/[^\s<>"']+|forms\.gle/[^\s<>"']+|[^\s<>"']*typeform\.com/[^\s<>"']+|[^\s<>"']*jotform\.com/[^\s<>"']+)"#).unwrap()
    });
    if let Some(m) = form_url_re.find(desc) {
        data.pre_reg_url = m.as_str().trim_end_matches(&['.', ',', ')', ']'][..]).to_string();
    } else {
        static REG_LINE_RE: OnceLock<Regex> = OnceLock::new();
        let reg_line_re = REG_LINE_RE.get_or_init(|| {
            Regex::new(r#"(?i)(?:registration\s*form|pre-?registration|register\s*here)\s*[:\-–—]?\s*(https://[^\s<>"']+)"#).unwrap()
        });
        if let Some(caps) = reg_line_re.captures(desc) {
            data.pre_reg_url = caps[1].trim_end_matches(&['.', ',', ')', ']'][..]).to_string();
        }
    }

    // 4. Venue
    if data.venue.is_empty() {
        static VENUE_RE: OnceLock<Regex> = OnceLock::new();
        let venue_re = VENUE_RE.get_or_init(|| {
            Regex::new(r"(?im)^\s*(?:venue|location|platform)\s*[:\-–—]\s*([^\n]{2,140})").unwrap()
        });
        if let Some(caps) = venue_re.captures(desc) {
            data.venue = caps[1].trim().chars().take(140).collect();
        }
    }

    // 5. Date Range (e.g. "Date: 27–28 November 2026")
    if data.start_date.is_empty() || data.end_date.is_empty() {
        static RANGE_RE: OnceLock<Regex> = OnceLock::new();
        let range_re = RANGE_RE.get_or_init(|| {
            Regex::new(r"(?i)(?:date|dates|schedule)\s*[:\-–—]\s*(\d{1,2})\s*[-–—]\s*(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})").unwrap()
        });
        if let Some(caps) = range_re.captures(desc) {
            if let Some(m) = month_num(&caps[3]) {
                if let (Ok(d1), Ok(d2)) = (caps[1].parse::<u32>(), caps[2].parse::<u32>()) {
                    if data.start_date.is_empty() {
                        data.start_date = format!("{}-{m}-{d1:02}", &caps[4]);
                    }
                    if data.end_date.is_empty() {
                        data.end_date = format!("{}-{m}-{d2:02}", &caps[4]);
                    }
                }
            }
        }
    }
}

    data.organizer = select_best_institutional_host(&host_candidates);
    extract_tournament_intelligence(&data.description.clone(), &mut data);
    let is_online_hint =
        html.contains("\"is_online\":true") || html.contains("\"is_online\": true");
    let heuristic_text = format!("{} {} {}", data.venue, data.description, og_desc_text);
    detect_debate_fields(&data.title.clone(), &heuristic_text, is_online_hint, &mut data);
    (data, raw_image)
}

async fn rehost_fb_cover(
    state: &AppState,
    raw_image_url: &str,
    cache_key: &str,
) -> Option<String> {
    let parsed = Url::parse(raw_image_url).ok()?;
    if parsed.scheme() != "https" {
        return None;
    }
    let host = parsed.host_str()?.to_lowercase();
    if !(host.ends_with(".fbcdn.net")
        || host.ends_with(".facebook.com")
        || host == "facebook.com"
        || host == "fbsbx.com"
        || host.ends_with(".fbsbx.com"))
    {
        return None;
    }
    verify_public_host_dns(&host).await.ok()?;

    let mut req_builder = state
        .fb_preview_state
        .client
        .get(parsed)
        .header("Accept", "image/avif,image/webp,image/apng,image/*,*/*;q=0.8");
    if host == "fbsbx.com" || host.ends_with(".fbsbx.com") {
        req_builder = req_builder.header(
            "User-Agent",
            "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        );
    }
    let res = req_builder.send().await.ok()?;
    if !res.status().is_success() {
        return None;
    }
    let mut bytes = Vec::new();
    let mut res = res;
    while let Some(chunk) = res.chunk().await.ok()? {
        if bytes.len() + chunk.len() > MAX_IMAGE_BYTES {
            break;
        }
        bytes.extend_from_slice(&chunk);
    }
    let ext = detect_verified_format(&bytes, "cover.jpg")?;
    if !matches!(ext, "png" | "jpeg" | "webp") {
        return None;
    }

    let compressed = tokio::task::spawn_blocking(move || {
        compress_lossless_sync(bytes, format!("image/{ext}"), format!("cover.{ext}"))
    })
    .await
    .ok()?;

    let dir = state.uploads_dir.join("fb-covers");
    std::fs::create_dir_all(&dir).ok()?;
    let file_name = format!("fb-{cache_key}.{ext}");
    let target = dir.join(&file_name);
    std::fs::write(&target, &compressed.buffer).ok()?;

    Some(format!("/uploads/fb-covers/{file_name}"))
}

fn collect_filled_fields(d: &FbPreviewData) -> Vec<String> {
    let mut fields = Vec::new();
    if !d.title.is_empty() {
        fields.push("title".to_string());
    }
    if !d.organizer.is_empty() {
        fields.push("organizer".to_string());
    }
    if !d.start_date.is_empty() {
        fields.push("startDate".to_string());
    }
    if !d.end_date.is_empty() {
        fields.push("endDate".to_string());
    }
    if !d.venue.is_empty() {
        fields.push("venue".to_string());
    }
    if !d.city.is_empty() {
        fields.push("city".to_string());
    }
    if !d.format.is_empty() {
        fields.push("format".to_string());
    }
    if !d.categories.is_empty() {
        fields.push("categories".to_string());
    }
    if !d.image_url.is_empty() {
        fields.push("imageUrl".to_string());
    }
    if !d.description.is_empty() {
        fields.push("description".to_string());
    }
    if !d.fee_amount.is_empty() {
        fields.push("feeAmount".to_string());
    }
    if !d.total_slots.is_empty() {
        fields.push("totalSlots".to_string());
    }
    if !d.pre_reg_url.is_empty() {
        fields.push("preRegUrl".to_string());
    }
    fields
}

#[derive(Deserialize)]
struct FbPreviewReq {
    url: Option<String>,
}

pub async fn fetch_fb_event_internal(state: &AppState, raw_url: &str) -> Result<FbPreviewData, String> {
    let (parsed_url, cache_key) = validate_fb_event_url(raw_url)?;
    let host = parsed_url.host_str().unwrap_or("");
    verify_public_host_dns(host).await?;

    let res = state
        .fb_preview_state
        .client
        .get(parsed_url.clone())
        .header("Accept", "text/html,application/xhtml+xml")
        .header("Accept-Language", "en-US,en;q=0.9")
        .header("Sec-Fetch-Mode", "navigate")
        .send()
        .await
        .map_err(|_| "Could not reach Facebook event page. Please fill in details manually.".to_string())?;

    if !res.status().is_success() {
        return Err("Facebook event is private or unavailable. Please fill in details manually.".to_string());
    }

    let html_bytes = read_html_head_aware(res, MAX_HTML_BYTES)
        .await
        .map_err(|_| "Could not read Facebook event page.".to_string())?;

    let html = String::from_utf8_lossy(&html_bytes);
    let (mut data, raw_image) = extract_fb_metadata_from_html(&html, parsed_url.as_str());

    if !raw_image.is_empty() {
        if let Some(local_url) = rehost_fb_cover(state, &raw_image, &cache_key).await {
            data.image_url = local_url;
        }
    }

    if collect_filled_fields(&data).is_empty() {
        return Err("This event appears private or login-gated. Please fill in details manually.".to_string());
    }

    Ok(data)
}

pub async fn get_cached_fb_event(state: &AppState, raw_url: &str) -> Option<FbPreviewData> {
    let (_parsed_url, cache_key) = validate_fb_event_url(raw_url).ok()?;
    state
        .fb_preview_state
        .cache
        .get(&cache_key)
        .await
        .map(|entry| entry.data)
}

pub fn fb_http_client(state: &AppState) -> &reqwest::Client {
    &state.fb_preview_state.client
}

pub async fn verify_public_host(host: &str) -> Result<(), String> {
    verify_public_host_dns(host).await
}

pub async fn preview_fb_event(
    State(state): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if !state.agents_state.get().await.fb_preview_enabled {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({
                "success": false,
                "error": "Facebook Event Auto-Fill agent is currently disabled."
            })),
        )
            .into_response();
    }
    if body.len() > 4 * 1024 {
        return (
            StatusCode::PAYLOAD_TOO_LARGE,
            Json(serde_json::json!({ "success": false, "error": "Request too large." })),
        )
            .into_response();
    }

    let req: FbPreviewReq = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid request." })),
            )
                .into_response();
        }
    };

    let raw_url = req.url.unwrap_or_default();
    let (_parsed_url, cache_key) = match validate_fb_event_url(&raw_url) {
        Ok(v) => v,
        Err(msg) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": msg })),
            )
                .into_response();
        }
    };

    let now = now_millis();

    // 1. Per-IP rate limit
    let ip = extract_verified_client_ip(Some(peer), &headers, &state);
    if !is_dev_localhost_exempt(&ip, &state) {
        let mut ip_hits = state.fb_preview_state.ip_hits.write().await;
        let list = ip_hits.entry(ip.clone()).or_default();
        list.retain(|t| now - *t < IP_WINDOW_MS);
        if list.len() >= IP_MAX_REQ {
            return (
                StatusCode::TOO_MANY_REQUESTS,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Too many auto-fill requests. Please wait a few minutes or fill in manually."
                })),
            )
                .into_response();
        }
        list.push(now);
    }

    // 2. Moka in-memory cache lookup before hitting global outbound budget
    if let Some(hit) = state.fb_preview_state.cache.get(&cache_key).await {
        let autofill_token = sign_autofill_token(&cache_key, &state.security_state.csrf_secret);
        return Json(serde_json::json!({
            "success": true,
            "cached": true,
            "data": hit.data,
            "filledFields": hit.filled_fields,
            "autofillToken": autofill_token,
        }))
        .into_response();
    }

    // 3. Global outbound cap to protect server IP from Facebook rate-bans
    {
        let mut global = state.fb_preview_state.global_outbound_hits.write().await;
        global.retain(|t| now - *t < GLOBAL_WINDOW_MS);
        if global.len() >= GLOBAL_MAX_OUTBOUND {
            return (
                StatusCode::TOO_MANY_REQUESTS,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Auto-fill service is busy. Please enter event details manually."
                })),
            )
                .into_response();
        }
        global.push(now);
    }

    // 3. Fetch & extract via shared helper
    match fetch_fb_event_internal(&state, &raw_url).await {
        Ok(data) => {
            let filled_fields = collect_filled_fields(&data);
            state
                .fb_preview_state
                .cache
                .insert(
                    cache_key.clone(),
                    CachedFbPreview {
                        data: data.clone(),
                        filled_fields: filled_fields.clone(),
                    },
                )
                .await;
            let autofill_token = sign_autofill_token(&cache_key, &state.security_state.csrf_secret);
            Json(serde_json::json!({
                "success": true,
                "cached": false,
                "data": data,
                "filledFields": filled_fields,
                "autofillToken": autofill_token,
            }))
            .into_response()
        }
        Err(msg) => (
            StatusCode::BAD_GATEWAY,
            Json(serde_json::json!({
                "success": false,
                "error": msg,
            })),
        )
            .into_response(),
    }
}
