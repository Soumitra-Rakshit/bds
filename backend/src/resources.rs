use std::path::Path;
use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::State;
use axum::http::header::{CACHE_CONTROL, CONTENT_TYPE, ETAG, VARY};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::Local;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};

#[derive(Clone, Debug)]
pub struct CachedResourcesPayload {
    pub etag: String,
    pub body: Bytes,
}

use crate::auth::{require_admin_permission, require_any_admin_permission};
use crate::security::verify_csrf_request;
use crate::state::{atomic_write_json_synced, now_millis, AppState};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResourceItem {
    pub id: String,
    pub title: String,
    pub category: String,
    pub format: String,
    pub file_name: String,
    pub file_url: String,
    pub description: String,
    pub updated_at: String,
}

pub fn default_resources() -> Vec<ResourceItem> {
    vec![
        ResourceItem {
            id: "res-1".to_string(),
            title: "Organization Constitution & Institutional Bylaws of BDS".to_string(),
            category: "Constitution".to_string(),
            format: "PDF".to_string(),
            file_name: "BDS_Constitution_Charter_v2.pdf".to_string(),
            file_url: "https://bds.org.bd/docs/bds-constitution.pdf".to_string(),
            description: "The founding legal charter, governance structure, executive mandates, and member rights of the society.".to_string(),
            updated_at: "2026".to_string(),
        },
        ResourceItem {
            id: "res-2".to_string(),
            title: "Official Asian Parliamentary (AP) Debate Guidelines & Rulebook".to_string(),
            category: "Debate Guidelines".to_string(),
            format: "PDF".to_string(),
            file_name: "Asian_Parliamentary_Debate_Guidelines_2026.pdf".to_string(),
            file_url: "https://bds.org.bd/docs/ap-rulebook-2026.pdf".to_string(),
            description: "Official speaker roles, points of information (POI), reply speech rules, and national adjudicator guidelines.".to_string(),
            updated_at: "Jan 2026".to_string(),
        },
        ResourceItem {
            id: "res-3".to_string(),
            title: "National Debate Adjudication Directives & Scoring Rubric".to_string(),
            category: "Directives & Policies".to_string(),
            format: "PDF".to_string(),
            file_name: "National_Adjudication_Directives_2026.pdf".to_string(),
            file_url: "https://bds.org.bd/docs/adjudication-rubric.pdf".to_string(),
            description: "Standard speaker score scale (68–82), matter-manner-method weights, and constructive feedback protocols.".to_string(),
            updated_at: "Feb 2026".to_string(),
        },
        ResourceItem {
            id: "res-4".to_string(),
            title: "Educational Motion Archive & Preparation Handbook".to_string(),
            category: "Educational Resources".to_string(),
            format: "PDF".to_string(),
            file_name: "Educational_Motions_Bank_Archive.pdf".to_string(),
            file_url: "https://bds.org.bd/docs/motion-archive.pdf".to_string(),
            description: "Compendium of categorized motions spanning economics, geopolitics, law, technology, and philosophy.".to_string(),
            updated_at: "2026".to_string(),
        },
    ]
}

fn supabase_config() -> Option<(String, String)> {
    let url = std::env::var("SUPABASE_URL")
        .or_else(|_| std::env::var("NEXT_PUBLIC_SUPABASE_URL"))
        .ok()?;
    let key = std::env::var("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")
        .or_else(|_| std::env::var("NEXT_PUBLIC_SUPABASE_ANON_KEY"))
        .ok()?;
    let url_trim = crate::supabase_sync::sanitize_env_value(&url).trim_end_matches('/').to_string();
    let key_trim = crate::supabase_sync::sanitize_env_value(&key);

    if url_trim.is_empty()
        || !url_trim.starts_with("http")
        || url_trim.contains("your-project.supabase.co")
        || url_trim.ends_with("...")
    {
        return None;
    }

    if key_trim.is_empty() || key_trim.ends_with("...") {
        return None;
    }

    Some((url_trim, key_trim))
}

fn read_local_extra_resources(data_dir: &Path) -> Vec<ResourceItem> {
    let path = data_dir.join("resources.json");
    if !path.exists() {
        return Vec::new();
    }
    let Ok(raw) = std::fs::read_to_string(&path) else {
        return Vec::new();
    };
    serde_json::from_str::<Vec<ResourceItem>>(&raw).unwrap_or_default()
}

async fn append_local_resource(data_dir: &Path, item: &ResourceItem) {
    let path = data_dir.join("resources.json");
    let mut existing = read_local_extra_resources(data_dir);
    existing.push(item.clone());
    if let Ok(bytes) = serde_json::to_vec_pretty(&existing) {
        let _ = atomic_write_json_synced(&path, &bytes).await;
    }
}

fn combined_local_resources(data_dir: &Path) -> Vec<ResourceItem> {
    let mut list = default_resources();
    list.extend(read_local_extra_resources(data_dir));
    list
}

pub async fn get_resources(State(state): State<Arc<AppState>>, headers: HeaderMap) -> Response {
    let cms_snap = state.cms_state.read_store().await;
    let cache_key = format!("resources:v{}", cms_snap.version);

    let (payload, hit) = if let Some(cached) = state.resources_cache.get(&cache_key).await {
        (cached, true)
    } else {
        let mut resolved_json: Option<Value> = None;

        if let Some(cms_resources) = cms_snap
            .data
            .as_ref()
            .and_then(|d| d.get("resources"))
            .and_then(|v| v.as_array())
        {
            if !cms_resources.is_empty() {
                resolved_json = Some(serde_json::json!({
                    "success": true,
                    "resources": cms_resources,
                }));
            }
        }

        if resolved_json.is_none() {
            if let Some((sb_url, sb_key)) = supabase_config() {
                let endpoint = format!("{sb_url}/rest/v1/resources?select=*&order=created_at.asc");
                let mut req = state.http_client.get(&endpoint).header("apikey", &sb_key);
                if !sb_key.starts_with("sb_") {
                    req = req.header("Authorization", format!("Bearer {sb_key}"));
                }
                if let Ok(res) = req.send().await {
                    if res.status().is_success() {
                        if let Ok(Value::Array(rows)) = res.json::<Value>().await {
                            if !rows.is_empty() {
                                resolved_json = Some(serde_json::json!({
                                    "success": true,
                                    "resources": rows,
                                }));
                            }
                        }
                    }
                }
            }
        }

        let final_json = resolved_json.unwrap_or_else(|| {
            let resources = combined_local_resources(&state.data_dir);
            serde_json::json!({
                "success": true,
                "resources": resources,
            })
        });

        let body = Bytes::from(serde_json::to_vec(&final_json).unwrap_or_else(|_| b"{}".to_vec()));
        let hash = hex::encode(Sha256::digest(&body));
        let etag = format!("W/\"res-{}\"", &hash[..16]);
        let entry = CachedResourcesPayload { etag, body };
        state.resources_cache.insert(cache_key, entry.clone()).await;
        (entry, false)
    };

    let cache_status = if hit { "HIT" } else { "MISS" };
    if crate::cms::etag_matches(&headers, &payload.etag) {
        let mut resp = StatusCode::NOT_MODIFIED.into_response();
        let h = resp.headers_mut();
        if let Ok(hv) = HeaderValue::from_str(&payload.etag) {
            h.insert(ETAG, hv);
        }
        h.insert(
            CACHE_CONTROL,
            HeaderValue::from_static("public, max-age=60, s-maxage=300, stale-while-revalidate=600"),
        );
        h.insert(VARY, HeaderValue::from_static("Accept-Encoding"));
        h.insert("x-bds-cache", HeaderValue::from_static(cache_status));
        return resp;
    }

    let mut resp = (StatusCode::OK, payload.body).into_response();
    let h = resp.headers_mut();
    h.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
    if let Ok(hv) = HeaderValue::from_str(&payload.etag) {
        h.insert(ETAG, hv);
    }
    h.insert(
        CACHE_CONTROL,
        HeaderValue::from_static("public, max-age=60, s-maxage=300, stale-while-revalidate=600"),
    );
    h.insert(VARY, HeaderValue::from_static("Accept-Encoding"));
    h.insert("x-bds-cache", HeaderValue::from_static(cache_status));
    resp
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateResourceReq {
    title: Option<String>,
    category: Option<String>,
    format: Option<String>,
    file_url: Option<String>,
    file_name: Option<String>,
    description: Option<String>,
    updated_at: Option<String>,
}

pub async fn create_resource(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if let Err(resp) = require_admin_permission(&headers, &state, "resources").await {
        return resp;
    }

    if !verify_csrf_request(&headers, &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({
                "success": false,
                "error": "Invalid security token."
            })),
        )
            .into_response();
    }

    let req: CreateResourceReq = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Failed to create resource."
                })),
            )
                .into_response();
        }
    };

    let title = req.title.unwrap_or_default().trim().to_string();
    if title.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Resource title is required."
            })),
        )
            .into_response();
    }

    let category = req.category.unwrap_or_default().trim().to_string();
    if category.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Resource category is required."
            })),
        )
            .into_response();
    }

    let format = req
        .format
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "PDF".to_string());
    let updated_at = req
        .updated_at
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| Local::now().format("%b %Y").to_string());

    let file_url = req.file_url.unwrap_or_default().trim().chars().take(500).collect::<String>();
    if !file_url.is_empty() {
        let lower = file_url.to_lowercase();
        if !(lower.starts_with("https://") || lower.starts_with("http://") || file_url.starts_with("/uploads/")) {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Invalid resource URL scheme."
                })),
            )
                .into_response();
        }
    }

    let new_resource = ResourceItem {
        id: format!("res-{}", now_millis()),
        title: title.chars().take(200).collect(),
        category: category.chars().take(80).collect(),
        format: format.chars().take(20).collect(),
        file_url,
        file_name: req.file_name.unwrap_or_default().chars().take(160).collect(),
        description: req.description.unwrap_or_default().chars().take(2000).collect(),
        updated_at: updated_at.chars().take(40).collect(),
    };

    if let Some((sb_url, sb_key)) = supabase_config() {
        let endpoint = format!("{sb_url}/rest/v1/resources");
        let insert_body = serde_json::json!({
            "title": new_resource.title,
            "category": new_resource.category,
            "format": new_resource.format,
            "file_url": new_resource.file_url,
            "file_name": new_resource.file_name,
            "description": new_resource.description,
            "updated_at": new_resource.updated_at,
        });

        let mut req = state
            .http_client
            .post(&endpoint)
            .header("apikey", &sb_key);
        if !sb_key.starts_with("sb_") {
            req = req.header("Authorization", format!("Bearer {sb_key}"));
        }
        if let Ok(res) = req
            .header("Prefer", "return=representation")
            .json(&insert_body)
            .send()
            .await
        {
            if res.status().is_success() {
                if let Ok(Value::Array(mut rows)) = res.json::<Value>().await {
                    if let Some(created) = rows.pop() {
                        state.resources_cache.invalidate_all();
                        return (
                            StatusCode::CREATED,
                            Json(serde_json::json!({
                                "success": true,
                                "resource": created,
                            })),
                        )
                            .into_response();
                    }
                }
            }
        }
    }

    append_local_resource(&state.data_dir, &new_resource).await;
    state.resources_cache.invalidate_all();

    (
        StatusCode::CREATED,
        Json(serde_json::json!({
            "success": true,
            "resource": new_resource,
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExtractDocumentRequest {
    file_url: Option<String>,
    file_name: Option<String>,
    kind: Option<String>,
}

fn humanize_filename(raw_name: &str) -> String {
    let base = raw_name
        .split(['/', '\\'])
        .last()
        .unwrap_or(raw_name)
        .split('?')
        .next()
        .unwrap_or(raw_name);
    let stem = match base.rsplit_once('.') {
        Some((s, _)) if !s.is_empty() => s,
        _ => base,
    };
    // Strip leading numeric timestamp prefixes like "1734182930123-" or "1734182930123_"
    let re_prefix = regex::Regex::new(r"^\d{10,14}[-_]+").ok();
    let cleaned = match re_prefix {
        Some(re) => re.replace(stem, "").to_string(),
        None => stem.to_string(),
    };
    let spaced = cleaned.replace(['_', '-'], " ");
    spaced
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn decode_basic_html_entities(s: &str) -> String {
    s.replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'")
        .replace("&nbsp;", " ")
}

fn summarize_text(text: &str, max_chars: usize) -> String {
    let normalized = text
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    if normalized.len() <= max_chars {
        return normalized;
    }
    let mut end = max_chars;
    while !normalized.is_char_boundary(end) && end > 0 {
        end -= 1;
    }
    let slice = &normalized[..end];
    if let Some(dot) = slice.rfind(". ") {
        if dot > max_chars / 2 {
            return slice[..=dot].trim().to_string();
        }
    }
    if let Some(space) = slice.rfind(' ') {
        return format!("{}…", slice[..space].trim());
    }
    format!("{}…", slice.trim())
}

pub(crate) fn is_blocked_ssrf_host(host: &str) -> bool {
    let low = host.trim().to_lowercase();
    if low == "localhost" || low.ends_with(".local") || low.ends_with(".internal") {
        return true;
    }
    if let Ok(ip) = low.parse::<std::net::IpAddr>() {
        return match ip {
            std::net::IpAddr::V4(v4) => {
                v4.is_loopback() || v4.is_private() || v4.is_link_local() || v4.is_unspecified()
            }
            std::net::IpAddr::V6(v6) => {
                v6.is_loopback() || v6.is_unspecified() || v6.is_unique_local() || v6.is_unicast_link_local()
            }
        };
    }
    false
}

fn decode_pdf_text_bytes(bytes: &[u8]) -> String {
    if bytes.len() >= 2 && bytes[0] == 0xFE && bytes[1] == 0xFF {
        let u16s: Vec<u16> = bytes[2..]
            .chunks_exact(2)
            .map(|c| u16::from_be_bytes([c[0], c[1]]))
            .collect();
        return String::from_utf16_lossy(&u16s);
    }
    if let Ok(s) = std::str::from_utf8(bytes) {
        return s.to_string();
    }
    bytes
        .iter()
        .map(|&b| if (0x20..=0x7E).contains(&b) { b as char } else { ' ' })
        .collect()
}

fn extract_pdf_styled_lines(doc: &lopdf::Document, page_ids: &[lopdf::ObjectId]) -> Vec<(String, f32)> {
    let mut lines: Vec<(String, f32)> = Vec::new();

    for &page_id in page_ids {
        let Ok(raw) = doc.get_page_content(page_id) else { continue };
        let Ok(content) = lopdf::content::Content::decode(&raw) else { continue };

        let mut font_size: f32 = 11.0;
        let mut cur_line = String::new();
        let mut cur_max_font: f32 = 0.0;

        let flush = |line: &mut String, max_f: &mut f32, out: &mut Vec<(String, f32)>| {
            let cleaned = line.split_whitespace().collect::<Vec<_>>().join(" ");
            if cleaned.len() >= 3 && cleaned.chars().any(|c| c.is_alphanumeric()) {
                out.push((cleaned, if *max_f > 0.0 { *max_f } else { 11.0 }));
            }
            line.clear();
            *max_f = 0.0;
        };

        for op in &content.operations {
            match op.operator.as_str() {
                "Tf" => {
                    if let Some(sz) = op.operands.get(1) {
                        if let Ok(f) = sz.as_f32() {
                            if f > 0.0 {
                                font_size = f;
                            }
                        } else if let Ok(i) = sz.as_i64() {
                            if i > 0 {
                                font_size = i as f32;
                            }
                        }
                    }
                }
                "Tj" | "'" | "\"" => {
                    for operand in &op.operands {
                        if let Ok(b) = operand.as_str() {
                            cur_line.push_str(&decode_pdf_text_bytes(b));
                            if font_size > cur_max_font {
                                cur_max_font = font_size;
                            }
                        }
                    }
                    if op.operator == "'" || op.operator == "\"" {
                        flush(&mut cur_line, &mut cur_max_font, &mut lines);
                    }
                }
                "TJ" => {
                    if let Some(arr) = op.operands.first().and_then(|o| o.as_array().ok()) {
                        for item in arr {
                            if let Ok(b) = item.as_str() {
                                cur_line.push_str(&decode_pdf_text_bytes(b));
                                if font_size > cur_max_font {
                                    cur_max_font = font_size;
                                }
                            } else if let Ok(num) = item.as_f32() {
                                if num < -120.0 {
                                    cur_line.push(' ');
                                }
                            }
                        }
                    }
                }
                "Td" | "TD" | "T*" | "Tm" | "ET" => {
                    flush(&mut cur_line, &mut cur_max_font, &mut lines);
                }
                _ => {}
            }
        }
        flush(&mut cur_line, &mut cur_max_font, &mut lines);
    }

    lines
}

fn is_boilerplate_line(line: &str) -> bool {
    let low = line.trim().to_lowercase();
    if low.len() < 4 {
        return true;
    }
    if low.starts_with("page ") || low.starts_with("ref:") || low.starts_with("memo:") || low.starts_with("date:") {
        return true;
    }
    if low == "bangladesh debaters society" || low == "bangladesh debaters society (bds)" {
        return true;
    }
    if low.contains('@') && !low.contains(' ') {
        return true;
    }
    if (low.starts_with("http://") || low.starts_with("https://")) && !low.contains(' ') {
        return true;
    }
    let alpha_count = line.chars().filter(|c| c.is_alphabetic()).count();
    alpha_count < 3
}

fn is_generic_or_filename_title(t: &str, fallback_name: &str) -> bool {
    let low = t.trim().to_lowercase();
    if low.is_empty()
        || low == "untitled"
        || low == "document"
        || low.starts_with("microsoft word")
        || low.starts_with("canva")
        || low.ends_with(".pdf")
        || low.ends_with(".doc")
        || low.ends_with(".docx")
    {
        return true;
    }
    if low.chars().all(|c| c.is_ascii_digit() || c == '-' || c == '_') {
        return true;
    }
    let humanized = humanize_filename(fallback_name).to_lowercase();
    !humanized.is_empty() && low == humanized
}

fn generate_compact_heading(text: &str, max_chars: usize) -> String {
    let mut s = text.split_whitespace().collect::<Vec<_>>().join(" ");
    let lead_ins = [
        "this is to inform all that ",
        "this is to inform you that ",
        "it is hereby notified that ",
        "we are pleased to announce that ",
        "notice is hereby given that ",
    ];
    let low = s.to_lowercase();
    for lead in lead_ins {
        if low.starts_with(lead) && s.len() > lead.len() + 8 {
            s = s[lead.len()..].trim().to_string();
            if let Some(first) = s.chars().next() {
                s = format!("{}{}", first.to_uppercase(), &s[first.len_utf8()..]);
            }
            break;
        }
    }
    if let Some(idx) = s.find(['.', '!', '?', ';']) {
        if idx >= 10 && idx <= max_chars {
            return s[..idx].trim().to_string();
        }
    }
    if s.len() <= max_chars {
        return s.trim_end_matches(['.', ',', ':', ';']).to_string();
    }
    let mut end = max_chars;
    while !s.is_char_boundary(end) && end > 0 {
        end -= 1;
    }
    let slice = &s[..end];
    let cut = slice.rfind(' ').unwrap_or(end);
    slice[..cut].trim().trim_end_matches(['.', ',', ':', ';']).to_string()
}

async fn analyze_pdf_with_gemini(
    http_client: &reqwest::Client,
    bytes: &[u8],
) -> Option<(String, String)> {
    let api_key = match std::env::var("GEMINI_API_KEY") {
        Ok(k) => k.trim().to_string(),
        Err(_) => {
            tracing::warn!("[PDF-AI] GEMINI_API_KEY is not set; skipping Gemini PDF analysis.");
            return None;
        }
    };
    if api_key.is_empty() {
        tracing::warn!("[PDF-AI] GEMINI_API_KEY is empty; skipping Gemini PDF analysis.");
        return None;
    }
    if bytes.len() > 12 * 1024 * 1024 {
        tracing::warn!("[PDF-AI] PDF exceeds 12MB ({} bytes); skipping Gemini PDF analysis.", bytes.len());
        return None;
    }
    use base64::{engine::general_purpose::STANDARD, Engine as _};
    let b64 = STANDARD.encode(bytes);
    let url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
    let body = serde_json::json!({
        "contents": [{
            "parts": [
                { "inlineData": { "mimeType": "application/pdf", "data": b64 } },
                { "text": "Read this PDF document and return ONLY valid JSON with two keys: \"title\" (a compact heading under 65 characters summarizing the document, never the filename) and \"description\" (1-2 concise sentences summarizing the key details, under 240 characters)." }
            ]
        }],
        "generationConfig": { "responseMimeType": "application/json", "temperature": 0.2 }
    });
    let resp = match http_client
        .post(url)
        .header("x-goog-api-key", &api_key)
        .json(&body)
        .timeout(std::time::Duration::from_secs(25))
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            tracing::warn!("[PDF-AI] Gemini request failed: {e}");
            return None;
        }
    };
    let status = resp.status();
    if !status.is_success() {
        let err_body = resp.text().await.unwrap_or_default();
        let preview: String = err_body.chars().take(300).collect();
        tracing::warn!("[PDF-AI] Gemini returned HTTP {status}: {preview}");
        return None;
    }
    let json: Value = match resp.json().await {
        Ok(j) => j,
        Err(e) => {
            tracing::warn!("[PDF-AI] Failed to parse Gemini HTTP response as JSON: {e}");
            return None;
        }
    };
    let parts = json["candidates"][0]["content"]["parts"].as_array()?;
    let raw_text = parts
        .iter()
        .filter(|p| p.get("thought").and_then(|v| v.as_bool()) != Some(true))
        .find_map(|p| p.get("text").and_then(|v| v.as_str()))
        .or_else(|| parts.iter().rev().find_map(|p| p.get("text").and_then(|v| v.as_str())))?;
    let trimmed = raw_text
        .trim()
        .trim_start_matches("```json")
        .trim_start_matches("```")
        .trim_end_matches("```")
        .trim();
    let parsed: Value = match serde_json::from_str(trimmed) {
        Ok(p) => p,
        Err(e) => {
            tracing::warn!("[PDF-AI] Gemini output was not valid JSON ({e}): {}", trimmed.chars().take(200).collect::<String>());
            return None;
        }
    };
    let title = parsed["title"].as_str()?.trim().to_string();
    let desc = parsed["description"].as_str().unwrap_or("").trim().to_string();
    if title.is_empty() {
        return None;
    }
    Some((generate_compact_heading(&title, 68), summarize_text(&desc, 260)))
}

async fn analyze_pdf_bytes(
    http_client: &reqwest::Client,
    bytes: &[u8],
    fallback_name: &str,
) -> (String, String) {
    let Ok(doc) = lopdf::Document::load_mem(bytes) else {
        if let Some(res) = analyze_pdf_with_gemini(http_client, bytes).await {
            return res;
        }
        return (String::new(), String::new());
    };

    let mut info_title = String::new();
    let mut info_subject = String::new();

    if let Ok(info_id) = doc.trailer.get(b"Info").and_then(|o| o.as_reference()) {
        if let Ok(info_dict) = doc.get_dictionary(info_id) {
            if let Ok(t) = info_dict.get(b"Title").and_then(|o| o.as_string()) {
                let cleaned = t.trim().to_string();
                if !is_generic_or_filename_title(&cleaned, fallback_name) {
                    info_title = cleaned;
                }
            }
            if let Ok(s) = info_dict.get(b"Subject").and_then(|o| o.as_string()) {
                let cleaned = s.trim().to_string();
                if !cleaned.is_empty() {
                    info_subject = cleaned;
                }
            }
        }
    }

    let pages = doc.get_pages();
    let first_page_nums: Vec<u32> = pages.keys().copied().take(2).collect();
    let first_page_ids: Vec<lopdf::ObjectId> = pages.values().copied().take(2).collect();

    let styled_lines = extract_pdf_styled_lines(&doc, &first_page_ids);
    let raw_text = if !first_page_nums.is_empty() {
        doc.extract_text(&first_page_nums).unwrap_or_default()
    } else {
        String::new()
    };

    let cmap_lines: Vec<String> = raw_text
        .lines()
        .map(|l| l.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|l| !is_boilerplate_line(l))
        .collect();

    let styled_clean: Vec<(String, f32)> = styled_lines
        .into_iter()
        .filter(|(l, _)| !is_boilerplate_line(l))
        .collect();

    let cmap_chars: usize = cmap_lines.iter().map(|l| l.len()).sum();
    let lines: Vec<String> = if cmap_chars >= 20 {
        cmap_lines
    } else {
        styled_clean.iter().map(|(l, _)| l.clone()).collect()
    };

    let extracted_chars: usize = lines.iter().map(|l| l.len()).sum();
    if lines.is_empty() || extracted_chars < 40 {
        if let Some(res) = analyze_pdf_with_gemini(http_client, bytes).await {
            return res;
        }
        if lines.is_empty() {
            return (
                if !info_title.is_empty() {
                    generate_compact_heading(&info_title, 68)
                } else {
                    String::new()
                },
                summarize_text(&info_subject, 260),
            );
        }
    }

    // 1. Check for explicit labeled heading inside the PDF body
    let label_prefixes = ["subject:", "re:", "title:", "topic:", "notice:", "circular:", "বিষয়:"];
    let labeled_heading = lines.iter().find_map(|l| {
        let low = l.to_lowercase();
        for p in label_prefixes {
            if let Some(rest) = low.strip_prefix(p) {
                let actual = l[l.len() - rest.len()..].trim();
                if actual.len() >= 4 {
                    return Some(generate_compact_heading(actual, 68));
                }
            }
        }
        None
    });

    // 2. Check for largest-font heading on Page 1
    let mut font_sizes: Vec<f32> = styled_clean.iter().map(|(_, f)| *f).collect();
    font_sizes.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let median_font = font_sizes.get(font_sizes.len() / 2).copied().unwrap_or(11.0);
    let largest_font_heading = styled_clean
        .iter()
        .filter(|(l, f)| *f > median_font + 1.5 && l.len() >= 6 && l.len() <= 100)
        .max_by(|a, b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal))
        .map(|(l, _)| generate_compact_heading(l, 68));

    let body_all = lines.join(" ");
    let title = labeled_heading
        .or(largest_font_heading)
        .or_else(|| {
            if !info_title.is_empty() {
                Some(generate_compact_heading(&info_title, 68))
            } else {
                None
            }
        })
        .unwrap_or_else(|| generate_compact_heading(&body_all, 68));

    let body_lines: Vec<String> = lines
        .into_iter()
        .filter(|l| !l.eq_ignore_ascii_case(&title))
        .collect();
    let body_text = body_lines.join(" ");
    let description = if !body_text.is_empty() {
        summarize_text(&body_text, 260)
    } else if !info_subject.is_empty() {
        summarize_text(&info_subject, 260)
    } else {
        String::new()
    };

    (title, description)
}

fn extract_from_html_bytes(bytes: &[u8], fallback_name: &str) -> (String, String) {
    let html = String::from_utf8_lossy(bytes);
    let og_title_re = regex::Regex::new(r#"(?is)<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']"#).ok();
    let title_re = regex::Regex::new(r#"(?is)<title[^>]*>(.*?)</title>"#).ok();
    let og_desc_re = regex::Regex::new(r#"(?is)<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']"#).ok();
    let meta_desc_re = regex::Regex::new(r#"(?is)<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']"#).ok();
    let p_re = regex::Regex::new(r#"(?is)<p[^>]*>(.*?)</p>"#).ok();
    let tag_re = regex::Regex::new(r#"(?is)<[^>]+>"#).ok();

    let strip_tags = |s: &str| -> String {
        let no_tags = match &tag_re {
            Some(re) => re.replace_all(s, " ").to_string(),
            None => s.to_string(),
        };
        decode_basic_html_entities(&no_tags)
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
    };

    let title = og_title_re
        .as_ref()
        .and_then(|re| re.captures(&html))
        .and_then(|c| c.get(1))
        .map(|m| strip_tags(m.as_str()))
        .filter(|s| !s.is_empty())
        .or_else(|| {
            title_re
                .as_ref()
                .and_then(|re| re.captures(&html))
                .and_then(|c| c.get(1))
                .map(|m| strip_tags(m.as_str()))
                .filter(|s| !s.is_empty())
        })
        .unwrap_or_else(|| humanize_filename(fallback_name));

    let description = og_desc_re
        .as_ref()
        .and_then(|re| re.captures(&html))
        .and_then(|c| c.get(1))
        .map(|m| strip_tags(m.as_str()))
        .filter(|s| !s.is_empty())
        .or_else(|| {
            meta_desc_re
                .as_ref()
                .and_then(|re| re.captures(&html))
                .and_then(|c| c.get(1))
                .map(|m| strip_tags(m.as_str()))
                .filter(|s| !s.is_empty())
        })
        .or_else(|| {
            p_re.as_ref()
                .and_then(|re| re.captures(&html))
                .and_then(|c| c.get(1))
                .map(|m| summarize_text(&strip_tags(m.as_str()), 280))
                .filter(|s| s.len() >= 20)
        })
        .unwrap_or_default();

    (title, description)
}

pub async fn extract_document_metadata(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if let Err(resp) =
        require_any_admin_permission(&headers, &state, &["resources", "notices"]).await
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

    let req: ExtractDocumentRequest = match serde_json::from_slice(&body) {
        Ok(r) => r,
        Err(_) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid request payload." })),
            )
                .into_response();
        }
    };

    let file_url = req.file_url.unwrap_or_default().trim().to_string();
    let file_name = req.file_name.unwrap_or_default().trim().to_string();
    let _kind = req.kind.unwrap_or_else(|| "resource".to_string());

    if file_url.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "success": false, "error": "File URL or link is required." })),
        )
            .into_response();
    }

    let fallback_name = if !file_name.is_empty() {
        file_name.clone()
    } else {
        file_url.clone()
    };

    let mut content_type = String::new();
    let bytes: Vec<u8>;

    if file_url.starts_with("/uploads/") {
        let rel = file_url.trim_start_matches("/uploads/");
        if rel.contains("..") || rel.starts_with('/') || rel.starts_with('\\') {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid upload path." })),
            )
                .into_response();
        }
        let target_path = state.uploads_dir.join(rel);
        let canonical_base = std::fs::canonicalize(&state.uploads_dir);
        let canonical_target = std::fs::canonicalize(&target_path);
        match (canonical_base, canonical_target) {
            (Ok(base), Ok(target)) if target.starts_with(&base) => match tokio::fs::read(&target).await {
                Ok(b) => bytes = b,
                Err(_) => {
                    return Json(serde_json::json!({
                        "success": true,
                        "title": humanize_filename(&fallback_name),
                        "description": "",
                        "format": if fallback_name.to_lowercase().ends_with(".pdf") { "PDF" } else if fallback_name.to_lowercase().ends_with(".doc") || fallback_name.to_lowercase().ends_with(".docx") { "DOCX" } else { "Link" },
                        "source": "filename",
                    }))
                    .into_response();
                }
            },
            (Ok(_), Err(_)) => {
                return Json(serde_json::json!({
                    "success": true,
                    "title": humanize_filename(&fallback_name),
                    "description": "",
                    "format": if fallback_name.to_lowercase().ends_with(".pdf") { "PDF" } else if fallback_name.to_lowercase().ends_with(".doc") || fallback_name.to_lowercase().ends_with(".docx") { "DOCX" } else { "Link" },
                    "source": "filename",
                }))
                .into_response();
            }
            _ => {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(serde_json::json!({ "success": false, "error": "Invalid upload path." })),
                )
                    .into_response();
            }
        }
    } else if file_url.starts_with("http://") || file_url.starts_with("https://") {
        let Ok(parsed) = url::Url::parse(&file_url) else {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "Invalid URL." })),
            )
                .into_response();
        };
        let Some(host) = parsed.host_str() else {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "URL host is not allowed." })),
            )
                .into_response();
        };
        if is_blocked_ssrf_host(host) {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "URL host is not allowed." })),
            )
                .into_response();
        }
        if crate::fb_preview::verify_public_host(host).await.is_err() {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "success": false, "error": "URL resolves to a disallowed host." })),
            )
                .into_response();
        }
        let no_redirect_client = match reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(12))
            .redirect(reqwest::redirect::Policy::none())
            .build()
        {
            Ok(c) => c,
            Err(_) => {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(serde_json::json!({ "success": false, "error": "Failed to initialize document fetcher." })),
                )
                    .into_response();
            }
        };
        match no_redirect_client
            .get(parsed)
            .send()
            .await
        {
            Ok(resp) => {
                if let Some(ct) = resp.headers().get(axum::http::header::CONTENT_TYPE).and_then(|v| v.to_str().ok()) {
                    content_type = ct.to_lowercase();
                }
                match resp.bytes().await {
                    Ok(b) => {
                        if b.len() > 8 * 1024 * 1024 {
                            bytes = b[..8 * 1024 * 1024].to_vec();
                        } else {
                            bytes = b.to_vec();
                        }
                    }
                    Err(_) => bytes = Vec::new(),
                }
            }
            Err(_) => {
                return Json(serde_json::json!({
                    "success": true,
                    "title": humanize_filename(&fallback_name),
                    "description": "",
                    "format": "Link",
                    "source": "filename",
                }))
                .into_response();
            }
        }
    } else {
        return Json(serde_json::json!({
            "success": true,
            "title": humanize_filename(&fallback_name),
            "description": "",
            "format": "Link",
            "source": "filename",
        }))
        .into_response();
    }

    let lower_name = fallback_name.to_lowercase();
    let is_pdf = bytes.starts_with(b"%PDF-")
        || content_type.contains("application/pdf")
        || lower_name.ends_with(".pdf");
    let is_html = content_type.contains("text/html")
        || bytes.windows(5).any(|w| w.eq_ignore_ascii_case(b"<html"));
    let is_text = content_type.starts_with("text/plain") || lower_name.ends_with(".txt") || lower_name.ends_with(".md");

    let (title, description, source, format) = if is_pdf {
        let (t, d) = analyze_pdf_bytes(&state.http_client, &bytes, &fallback_name).await;
        (t, d, "pdf", "PDF")
    } else if is_html {
        let (t, d) = extract_from_html_bytes(&bytes, &fallback_name);
        (t, d, "html", "Link")
    } else if is_text {
        let txt = String::from_utf8_lossy(&bytes);
        let mut lines = txt.lines().map(str::trim).filter(|l| !l.is_empty());
        let t = lines
            .next()
            .map(|s| s.to_string())
            .unwrap_or_else(|| humanize_filename(&fallback_name));
        let rest = lines.collect::<Vec<_>>().join(" ");
        (t, summarize_text(&rest, 280), "text", "Link")
    } else {
        let fmt = if lower_name.ends_with(".doc") || lower_name.ends_with(".docx") {
            "DOCX"
        } else if file_url.starts_with("http") {
            "Link"
        } else {
            "PDF"
        };
        (humanize_filename(&fallback_name), String::new(), "filename", fmt)
    };

    Json(serde_json::json!({
        "success": true,
        "title": title,
        "description": description,
        "format": format,
        "source": source,
    }))
    .into_response()
}
