use std::path::Path;
use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::Local;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::auth::is_admin_request_async;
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

pub async fn get_resources(State(state): State<Arc<AppState>>) -> Response {
    let cms_snap = state.cms_state.read_store().await;
    if let Some(cms_resources) = cms_snap
        .data
        .as_ref()
        .and_then(|d| d.get("resources"))
        .and_then(|v| v.as_array())
    {
        if !cms_resources.is_empty() {
            return Json(serde_json::json!({
                "success": true,
                "resources": cms_resources,
            }))
            .into_response();
        }
    }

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
                        return Json(serde_json::json!({
                            "success": true,
                            "resources": rows,
                        }))
                        .into_response();
                    }
                }
            }
        }
    }

    let resources = combined_local_resources(&state.data_dir);
    Json(serde_json::json!({
        "success": true,
        "resources": resources,
    }))
    .into_response()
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
    if !is_admin_request_async(&headers, &state).await {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({
                "success": false,
                "error": "Unauthorized."
            })),
        )
            .into_response();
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

    (
        StatusCode::CREATED,
        Json(serde_json::json!({
            "success": true,
            "resource": new_resource,
        })),
    )
        .into_response()
}
