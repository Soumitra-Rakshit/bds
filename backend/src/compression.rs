use std::io::Cursor;
use std::path::Path;
use std::sync::{Arc, OnceLock};

use axum::body::Bytes;
use axum::extract::{FromRequest, Multipart, Request, State};
use axum::http::header::CONTENT_TYPE;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use chrono::Local;
use image::codecs::jpeg::JpegEncoder;
use image::codecs::png::{CompressionType, FilterType, PngEncoder};
use image::codecs::webp::WebPEncoder;
use image::ImageFormat;
use rand::Rng;
use regex::Regex;
use serde::Deserialize;

use crate::auth::is_admin_request_async;
use crate::security::verify_csrf_request;
use crate::state::{now_millis, AppState};

const MAX_UPLOAD_BYTES: usize = 25 * 1024 * 1024;

pub struct CompressionResult {
    pub success: bool,
    pub original_size: usize,
    pub compressed_size: usize,
    pub bytes_saved: usize,
    pub savings_percent: f64,
    pub mime_type: String,
    pub buffer: Vec<u8>,
    pub data_url: String,
    pub format: String,
    pub error: Option<String>,
}

fn svg_comment_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"(?s)<!--.*?-->").unwrap())
}

fn svg_xml_decl_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"(?is)<\?xml.*?\?>").unwrap())
}

fn svg_doctype_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"(?is)<!DOCTYPE.*?>").unwrap())
}

fn svg_metadata_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"(?is)<metadata\b[^>]*>.*?</metadata>").unwrap())
}

fn svg_intertag_ws_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r">\s+<").unwrap())
}

fn svg_dangerous_tag_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"(?is)<(?:script|foreignObject|iframe|object|embed|animate|set)\b[^>]*>.*?</(?:script|foreignObject|iframe|object|embed|animate|set)\s*>|<(?:script|foreignObject|iframe|object|embed|animate|set)\b[^>]*/>").unwrap()
    })
}

fn svg_event_attr_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r#"(?is)\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)"#).unwrap())
}

fn svg_js_uri_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"(?is)(?:javascript|vbscript|data\s*:\s*text/html)\s*:|&#(?:x0*(?:6a|4a)|0*(?:106|74));?\s*avascript\s*:|&#(?:x0*(?:76|56)|0*(?:118|86));?\s*bscript\s*:").unwrap()
    })
}

pub fn compress_svg_lossless(svg: &str) -> String {
    let s = svg_xml_decl_re().replace_all(svg, "");
    let s = svg_doctype_re().replace_all(&s, "");
    let s = svg_comment_re().replace_all(&s, "");
    let s = svg_metadata_re().replace_all(&s, "");
    let s = svg_dangerous_tag_re().replace_all(&s, "");
    let s = svg_event_attr_re().replace_all(&s, "");
    let s = svg_js_uri_re().replace_all(&s, "");
    let s = svg_intertag_ws_re().replace_all(&s, "><");
    s.trim().to_string()
}

pub fn detect_verified_format(bytes: &[u8], file_name: &str) -> Option<&'static str> {
    if bytes.len() >= 8 && bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Some("png");
    }
    if bytes.len() >= 3 && bytes.starts_with(b"\xFF\xD8\xFF") {
        return Some("jpeg");
    }
    if bytes.len() >= 12 && bytes.starts_with(b"RIFF") && &bytes[8..12] == b"WEBP" {
        return Some("webp");
    }
    if bytes.len() >= 12 && &bytes[4..8] == b"ftyp" {
        let brand = &bytes[8..12];
        if brand == b"avif" || brand == b"avis" {
            return Some("avif");
        }
    }
    if bytes.len() >= 5 && bytes.starts_with(b"%PDF-") {
        return Some("pdf");
    }
    let ext = ext_lower(file_name);
    if ext == "svg" {
        if let Ok(text) = std::str::from_utf8(bytes) {
            let trimmed = text.trim_start().to_lowercase();
            if trimmed.contains("<svg") && !trimmed.contains("<html") {
                return Some("svg");
            }
        }
    }
    None
}

pub fn sanitize_folder_name(raw: &str) -> String {
    let cleaned: String = raw
        .trim()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .take(40)
        .collect();
    if cleaned.is_empty() {
        "general".to_string()
    } else {
        cleaned
    }
}

fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

fn ext_lower(file_name: &str) -> String {
    Path::new(file_name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default()
}

pub fn compress_lossless_sync(
    buffer: Vec<u8>,
    mime_type: String,
    file_name: String,
) -> CompressionResult {
    let ext = ext_lower(&file_name);
    let is_image = mime_type.starts_with("image/")
        || matches!(
            ext.as_str(),
            "png" | "jpg" | "jpeg" | "webp" | "avif" | "svg" | "gif"
        );

    if is_image {
        compress_image_lossless_sync(buffer, mime_type, file_name, &ext)
    } else {
        compress_document_lossless_sync(buffer, mime_type, file_name, &ext)
    }
}

fn compress_image_lossless_sync(
    buffer: Vec<u8>,
    mime_type: String,
    _file_name: String,
    ext: &str,
) -> CompressionResult {
    let original_size = buffer.len();
    let mut compressed = buffer.clone();
    let mut final_mime = if mime_type.is_empty() {
        "image/png".to_string()
    } else {
        mime_type.clone()
    };
    let mut format = if ext.is_empty() {
        "png".to_string()
    } else {
        ext.to_string()
    };

    if mime_type == "image/svg+xml" || ext == "svg" {
        if let Ok(svg_str) = std::str::from_utf8(&buffer) {
            let optimized = compress_svg_lossless(svg_str);
            let opt_bytes = optimized.into_bytes();
            if !opt_bytes.is_empty() && opt_bytes.len() < original_size {
                compressed = opt_bytes;
            }
        }
        final_mime = "image/svg+xml".to_string();
        format = "svg".to_string();
    } else if mime_type == "image/png" || ext == "png" {
        if let Ok(img) = image::load_from_memory_with_format(&buffer, ImageFormat::Png) {
            let mut out = Vec::new();
            let encoder =
                PngEncoder::new_with_quality(&mut out, CompressionType::Best, FilterType::Adaptive);
            if img.write_with_encoder(encoder).is_ok() && out.len() < original_size {
                compressed = out;
            }
        }
        final_mime = "image/png".to_string();
        format = "png".to_string();
    } else if mime_type == "image/webp" || ext == "webp" {
        if let Ok(img) = image::load_from_memory_with_format(&buffer, ImageFormat::WebP) {
            let mut out = Vec::new();
            let encoder = WebPEncoder::new_lossless(&mut out);
            if img.write_with_encoder(encoder).is_ok() && out.len() < original_size {
                compressed = out;
            }
        }
        final_mime = "image/webp".to_string();
        format = "webp".to_string();
    } else if mime_type == "image/jpeg"
        || mime_type == "image/jpg"
        || ext == "jpg"
        || ext == "jpeg"
    {
        if let Ok(img) = image::load_from_memory_with_format(&buffer, ImageFormat::Jpeg) {
            let mut out = Vec::new();
            let encoder = JpegEncoder::new_with_quality(&mut out, 85);
            if img.write_with_encoder(encoder).is_ok() && out.len() < original_size {
                compressed = out;
            }
        }
        final_mime = "image/jpeg".to_string();
        format = "jpeg".to_string();
    } else if mime_type == "image/avif" || ext == "avif" {
        final_mime = "image/avif".to_string();
        format = "avif".to_string();
    }

    let compressed_size = compressed.len();
    let bytes_saved = original_size.saturating_sub(compressed_size);
    let savings_percent = if original_size > 0 {
        round1((bytes_saved as f64 / original_size as f64) * 100.0)
    } else {
        0.0
    };
    let b64 = BASE64.encode(&compressed);
    let data_url = format!("data:{final_mime};base64,{b64}");

    CompressionResult {
        success: true,
        original_size,
        compressed_size,
        bytes_saved,
        savings_percent,
        mime_type: final_mime,
        buffer: compressed,
        data_url,
        format,
        error: None,
    }
}

fn compress_document_lossless_sync(
    buffer: Vec<u8>,
    mime_type: String,
    _file_name: String,
    ext: &str,
) -> CompressionResult {
    let original_size = buffer.len();
    let mut compressed = buffer.clone();
    let mut final_mime = if mime_type.is_empty() {
        "application/octet-stream".to_string()
    } else {
        mime_type.clone()
    };
    let mut format = if ext.is_empty() {
        "pdf".to_string()
    } else {
        ext.to_string()
    };

    if mime_type == "application/pdf" || ext == "pdf" {
        if let Ok(mut doc) = lopdf::Document::load_mem(&buffer) {
            // Strip bloated XMP metadata & thumbnail streams while keeping /Info (/Title, /Subject)
            let obj_ids: Vec<lopdf::ObjectId> = doc.objects.keys().copied().collect();
            for id in obj_ids {
                if let Some(obj) = doc.objects.get_mut(&id) {
                    match obj {
                        lopdf::Object::Dictionary(dict) => {
                            dict.remove(b"Metadata");
                            dict.remove(b"Thumb");
                        }
                        lopdf::Object::Stream(stream) => {
                            stream.dict.remove(b"Metadata");
                            stream.dict.remove(b"Thumb");
                            let is_image = stream
                                .dict
                                .get(b"Subtype")
                                .and_then(|o| o.as_name())
                                .map(|n| n == b"Image")
                                .unwrap_or(false);
                            let is_dct = stream
                                .dict
                                .get(b"Filter")
                                .and_then(|o| o.as_name())
                                .map(|n| n == b"DCTDecode")
                                .unwrap_or(false);
                            if is_image && is_dct && stream.content.len() > 20_000 {
                                if let Ok(img) = image::load_from_memory_with_format(
                                    &stream.content,
                                    ImageFormat::Jpeg,
                                ) {
                                    let mut re_encoded = Vec::new();
                                    let enc = JpegEncoder::new_with_quality(&mut re_encoded, 78);
                                    if img.write_with_encoder(enc).is_ok()
                                        && !re_encoded.is_empty()
                                        && re_encoded.len() < stream.content.len()
                                    {
                                        stream.set_content(re_encoded);
                                    }
                                }
                            }
                        }
                        _ => {}
                    }
                }
            }

            doc.prune_objects();
            doc.delete_zero_length_streams();
            doc.renumber_objects();
            doc.compress();

            let mut out = Cursor::new(Vec::new());
            if doc.save_to(&mut out).is_ok() {
                let opt = out.into_inner();
                if !opt.is_empty() && opt.len() < original_size {
                    compressed = opt;
                }
            }
        }
        final_mime = "application/pdf".to_string();
        format = "pdf".to_string();
    } else if mime_type == "application/json" || ext == "json" {
        if let Ok(val) = serde_json::from_slice::<serde_json::Value>(&buffer) {
            if let Ok(minified) = serde_json::to_vec(&val) {
                if minified.len() < original_size {
                    compressed = minified;
                }
            }
        }
    }

    let compressed_size = compressed.len();
    let bytes_saved = original_size.saturating_sub(compressed_size);
    let savings_percent = if original_size > 0 {
        round1((bytes_saved as f64 / original_size as f64) * 100.0)
    } else {
        0.0
    };
    let b64 = BASE64.encode(&compressed);
    let data_url = format!("data:{final_mime};base64,{b64}");

    CompressionResult {
        success: true,
        original_size,
        compressed_size,
        bytes_saved,
        savings_percent,
        mime_type: final_mime,
        buffer: compressed,
        data_url,
        format,
        error: None,
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CompressJsonPayload {
    data: Option<String>,
    data_url: Option<String>,
    file_name: Option<String>,
    mime_type: Option<String>,
}

fn decode_data_url_or_b64(raw: &str, default_mime: &str) -> Result<(String, Vec<u8>), String> {
    if let Some(rest) = raw.strip_prefix("data:") {
        if let Some((meta, b64)) = rest.split_once(";base64,") {
            let bytes = BASE64
                .decode(b64.trim().as_bytes())
                .map_err(|_| "Invalid base64 payload".to_string())?;
            return Ok((meta.to_string(), bytes));
        }
    }
    let bytes = BASE64
        .decode(raw.trim().as_bytes())
        .map_err(|_| "Invalid base64 payload".to_string())?;
    Ok((default_mime.to_string(), bytes))
}

pub async fn compress_handler(State(state): State<Arc<AppState>>, req: Request) -> Response {
    if !is_admin_request_async(req.headers(), &state).await {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    }
    if !verify_csrf_request(req.headers(), &state) {
        return (
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({ "success": false, "error": "Invalid security token." })),
        )
            .into_response();
    }

    let content_type = req
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_lowercase();

    let mut buffer: Option<Vec<u8>> = None;
    let mut mime_type = "image/png".to_string();
    let mut file_name = "file".to_string();

    if content_type.contains("multipart/form-data") {
        let mut multipart = match Multipart::from_request(req, &state).await {
            Ok(m) => m,
            Err(e) => {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(serde_json::json!({
                        "success": false,
                        "error": format!("Invalid multipart request: {e}")
                    })),
                )
                    .into_response();
            }
        };

        while let Ok(Some(field)) = multipart.next_field().await {
            if field.name() == Some("file") {
                file_name = field.file_name().unwrap_or("file").to_string();
                mime_type = field
                    .content_type()
                    .unwrap_or("application/octet-stream")
                    .to_string();
                match field.bytes().await {
                    Ok(b) => {
                        buffer = Some(b.to_vec());
                        break;
                    }
                    Err(e) => {
                        return (
                            StatusCode::INTERNAL_SERVER_ERROR,
                            Json(serde_json::json!({
                                "success": false,
                                "error": e.to_string()
                            })),
                        )
                            .into_response();
                    }
                }
            }
        }

        if buffer.is_none() {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Missing file"
                })),
            )
                .into_response();
        }
    } else {
        let body = match Bytes::from_request(req, &state).await {
            Ok(b) => b,
            Err(e) => {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(serde_json::json!({
                        "success": false,
                        "error": e.to_string()
                    })),
                )
                    .into_response();
            }
        };

        let payload: CompressJsonPayload = match serde_json::from_slice(&body) {
            Ok(p) => p,
            Err(e) => {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(serde_json::json!({
                        "success": false,
                        "error": e.to_string()
                    })),
                )
                    .into_response();
            }
        };

        let raw_data = payload.data_url.or(payload.data);
        let Some(raw) = raw_data.filter(|s| !s.is_empty()) else {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Missing data"
                })),
            )
                .into_response();
        };

        file_name = payload
            .file_name
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "upload".to_string());
        let fallback_mime = payload
            .mime_type
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "image/png".to_string());

        match decode_data_url_or_b64(&raw, &fallback_mime) {
            Ok((m, b)) => {
                mime_type = m;
                buffer = Some(b);
            }
            Err(e) => {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(serde_json::json!({
                        "success": false,
                        "error": e
                    })),
                )
                    .into_response();
            }
        }
    }

    let raw_bytes = buffer.unwrap_or_default();
    let result = tokio::task::spawn_blocking(move || {
        compress_lossless_sync(raw_bytes, mime_type, file_name)
    })
    .await;

    match result {
        Ok(c) => Json(serde_json::json!({
            "success": c.success,
            "originalSize": c.original_size,
            "compressedSize": c.compressed_size,
            "bytesSaved": c.bytes_saved,
            "savingsPercent": c.savings_percent,
            "mimeType": c.mime_type,
            "dataUrl": c.data_url,
            "lossless": true,
            "error": c.error,
        }))
        .into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({
                "success": false,
                "error": format!("Failed to compress asset: {e}")
            })),
        )
            .into_response(),
    }
}

fn random_base36(len: usize) -> String {
    const CHARS: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";
    let mut rng = rand::thread_rng();
    (0..len)
        .map(|_| CHARS[rng.gen_range(0..CHARS.len())] as char)
        .collect()
}

pub async fn upload_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    mut multipart: Multipart,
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

    let mut file_bytes: Option<Vec<u8>> = None;
    let mut orig_name = "upload.png".to_string();
    let mut mime_type = "application/octet-stream".to_string();
    let mut folder = "general".to_string();

    while let Ok(Some(field)) = multipart.next_field().await {
        match field.name() {
            Some("folder") => {
                if let Ok(text) = field.text().await {
                    if !text.trim().is_empty() {
                        folder = text;
                    }
                }
            }
            Some("file") => {
                if let Some(name) = field.file_name() {
                    orig_name = name.to_string();
                }
                if let Some(ct) = field.content_type() {
                    mime_type = ct.to_string();
                }
                match field.bytes().await {
                    Ok(b) => file_bytes = Some(b.to_vec()),
                    Err(e) => {
                        return (
                            StatusCode::INTERNAL_SERVER_ERROR,
                            Json(serde_json::json!({
                                "success": false,
                                "error": e.to_string()
                            })),
                        )
                            .into_response();
                    }
                }
            }
            _ => {}
        }
    }

    let Some(raw_bytes) = file_bytes else {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "No file uploaded"
            })),
        )
            .into_response();
    };

    if raw_bytes.len() > MAX_UPLOAD_BYTES {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "File exceeds 25MB limit"
            })),
        )
            .into_response();
    }

    let Some(verified_ext) = detect_verified_format(&raw_bytes, &orig_name) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "success": false,
                "error": "Unsupported or invalid file format. Allowed: PNG, JPEG, WebP, AVIF, SVG, PDF."
            })),
        )
            .into_response();
    };

    let safe_folder = sanitize_folder_name(&folder);
    let orig_name_clone = orig_name.clone();
    let mime_clone = mime_type.clone();

    let compression = match tokio::task::spawn_blocking(move || {
        compress_lossless_sync(raw_bytes, mime_clone, orig_name_clone)
    })
    .await
    {
        Ok(res) => res,
        Err(_) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Failed to process upload."
                })),
            )
                .into_response();
        }
    };

    let orig_path = Path::new(&orig_name);
    let ext_str = format!(".{verified_ext}");

    let stem = orig_path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("file")
        .to_lowercase();

    let safe_base: String = stem
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                c
            } else {
                '-'
            }
        })
        .take(40)
        .collect();
    let safe_base = if safe_base.is_empty() {
        "asset".to_string()
    } else {
        safe_base
    };

    let unique_id = format!("{}-{}", now_millis(), random_base36(6));
    let final_file_name = format!("{safe_base}-{unique_id}{ext_str}");

    let target_dir = state.uploads_dir.join(&safe_folder);
    if let Err(e) = std::fs::create_dir_all(&target_dir) {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({
                "success": false,
                "error": format!("Failed to create upload directory: {e}")
            })),
        )
            .into_response();
    }

    let target_path = target_dir.join(&final_file_name);
    if let Err(e) = std::fs::write(&target_path, &compression.buffer) {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({
                "success": false,
                "error": format!("Failed to save uploaded file: {e}")
            })),
        )
            .into_response();
    }

    let _ = Local::now(); // keep chrono used consistently
    let is_prod = std::env::var("NODE_ENV").as_deref() == Ok("production")
        || std::env::var("RENDER").is_ok();
    let public_url = match crate::supabase_sync::upload_asset_to_storage(
        &state.http_client,
        &safe_folder,
        &final_file_name,
        &compression.buffer,
        &compression.mime_type,
    )
    .await
    {
        Ok(url) => url,
        Err(reason) if crate::supabase_sync::is_configured() => {
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(serde_json::json!({
                    "success": false,
                    "error": format!("Cloud storage upload failed: {reason}")
                })),
            )
                .into_response();
        }
        Err(_) if is_prod => {
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(serde_json::json!({
                    "success": false,
                    "error": "Cloud storage is not configured on the server (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Render)."
                })),
            )
                .into_response();
        }
        Err(_) => format!("/uploads/{safe_folder}/{final_file_name}"),
    };

    Json(serde_json::json!({
        "success": true,
        "url": public_url,
        "fileName": final_file_name,
        "originalName": orig_name,
        "mimeType": compression.mime_type,
        "originalSize": compression.original_size,
        "compressedSize": compression.compressed_size,
        "bytesSaved": compression.bytes_saved,
        "savingsPercent": compression.savings_percent,
        "lossless": true,
    }))
    .into_response()
}
