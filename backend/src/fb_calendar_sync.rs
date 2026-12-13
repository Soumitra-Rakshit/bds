use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::Duration;

use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::NaiveDate;
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use tokio::sync::RwLock;

use crate::auth::is_admin_request_async;
use crate::cms::CmsSnapshot;
use crate::fb_preview::{fb_http_client, fetch_fb_event_internal, verify_public_host};
use crate::security::verify_csrf_request;
use crate::state::{atomic_write_json, atomic_write_json_synced, now_millis, AppState};

const DEFAULT_CALENDAR_POST_URL: &str = "https://www.facebook.com/share/p/192DGXpdVi/";
const DEFAULT_SYNC_INTERVAL_HOURS: u64 = 48;
const MAX_POST_HTML_BYTES: usize = 3 * 1024 * 1024;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarSyncStatus {
    pub source_url: String,
    pub interval_hours: u64,
    pub last_run_at: i64,
    pub next_run_at: i64,
    pub last_found_links: usize,
    pub last_imported_count: usize,
    pub last_skipped_duplicates: usize,
    pub last_failed_count: usize,
    pub total_imported_lifetime: usize,
    pub is_running: bool,
    pub last_error: Option<String>,
}

pub struct FbCalendarSyncState {
    status_path: PathBuf,
    status: RwLock<CalendarSyncStatus>,
    running: AtomicBool,
}

impl FbCalendarSyncState {
    pub fn new(data_dir: &Path) -> Self {
        let source_url = std::env::var("BDS_FB_CALENDAR_POST_URL")
            .ok()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| DEFAULT_CALENDAR_POST_URL.to_string());

        let interval_hours: u64 = std::env::var("BDS_FB_CALENDAR_SYNC_HOURS")
            .ok()
            .and_then(|s| s.trim().parse::<u64>().ok())
            .unwrap_or(DEFAULT_SYNC_INTERVAL_HOURS)
            .clamp(6, 168);

        let status_path = data_dir.join("fb-calendar-sync.json");
        let mut status = if let Ok(raw) = std::fs::read_to_string(&status_path) {
            serde_json::from_str::<CalendarSyncStatus>(&raw).unwrap_or_default()
        } else {
            CalendarSyncStatus::default()
        };

        status.source_url = source_url;
        status.interval_hours = interval_hours;
        status.is_running = false;

        Self {
            status_path,
            status: RwLock::new(status),
            running: AtomicBool::new(false),
        }
    }

    pub async fn reload_from_disk(&self) {
        if let Ok(raw) = std::fs::read_to_string(&self.status_path) {
            if let Ok(mut disk_st) = serde_json::from_str::<CalendarSyncStatus>(&raw) {
                disk_st.is_running = false;
                let mut st = self.status.write().await;
                *st = disk_st;
            }
        }
    }

    pub async fn get_status(&self) -> CalendarSyncStatus {
        self.status.read().await.clone()
    }

    pub async fn update_settings(&self, source_url: String, interval_hours: u64) {
        let bytes_opt = {
            let mut st = self.status.write().await;
            st.source_url = source_url;
            st.interval_hours = interval_hours.clamp(1, 168);
            serde_json::to_vec_pretty(&*st).ok()
        };
        if let Some(bytes) = bytes_opt {
            let _ = atomic_write_json_synced(&self.status_path, &bytes).await;
        }
    }

    pub fn start_scheduler(state: Arc<AppState>) {
        tokio::spawn(async move {
            // Initial delay so server startup is instant
            tokio::time::sleep(Duration::from_secs(20)).await;
            loop {
                let cfg = state.agents_state.get().await;
                if !cfg.fb_calendar_sync_enabled || cfg.fb_calendar_post_url.trim().is_empty() {
                    tokio::time::sleep(Duration::from_secs(60)).await;
                    continue;
                }

                // Re-read status from disk to respect any external --sync-calendar-now run
                if let Ok(raw) = std::fs::read_to_string(&state.fb_calendar_sync.status_path) {
                    if let Ok(disk_st) = serde_json::from_str::<CalendarSyncStatus>(&raw) {
                        let mut st = state.fb_calendar_sync.status.write().await;
                        st.last_run_at = disk_st.last_run_at;
                        st.next_run_at = disk_st.next_run_at;
                        st.total_imported_lifetime = disk_st.total_imported_lifetime;
                    }
                }

                {
                    let mut st = state.fb_calendar_sync.status.write().await;
                    st.source_url = cfg.fb_calendar_post_url.clone();
                    st.interval_hours = cfg.fb_calendar_sync_interval_hours.clamp(1, 168);
                }

                let should_run = {
                    let st = state.fb_calendar_sync.status.read().await;
                    let interval_ms = (st.interval_hours as i64) * 3_600_000;
                    let now = now_millis();
                    st.last_run_at == 0 || now >= st.last_run_at + interval_ms
                };

                if should_run {
                    let _ = run_calendar_sync_once(state.clone()).await;
                }

                tokio::time::sleep(Duration::from_secs(3600)).await;
            }
        });
    }
}

fn extract_fb_id_from_item(item: &Value) -> Option<String> {
    if let Some(id_str) = item.get("id").and_then(|v| v.as_str()) {
        if let Some(ev_id) = id_str.strip_prefix("fb-event-") {
            if !ev_id.is_empty() {
                return Some(ev_id.to_string());
            }
        }
    }
    static ID_RE: OnceLock<Regex> = OnceLock::new();
    let id_re = ID_RE.get_or_init(|| Regex::new(r"/events/(?:s/[^/]+/)?(\d{8,22})").unwrap());
    if let Some(fb_url) = item.get("facebookEventUrl").and_then(|v| v.as_str()) {
        if let Some(caps) = id_re.captures(fb_url) {
            return Some(caps[1].to_string());
        }
    }
    None
}

fn normalize_unicode_alnum(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}

fn title_tokens(title: &str) -> HashSet<String> {
    const STOP: &[&str] = &[
        "presents", "powered", "by", "the", "a", "an", "of", "in", "on", "at", "and", "&",
    ];
    title
        .to_lowercase()
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| w.len() >= 2 && !STOP.contains(w))
        .map(|w| w.to_string())
        .collect()
}

fn jaccard_similarity(a: &HashSet<String>, b: &HashSet<String>) -> f64 {
    if a.is_empty() || b.is_empty() {
        return 0.0;
    }
    let inter = a.intersection(b).count() as f64;
    let union = a.union(b).count() as f64;
    if union == 0.0 {
        0.0
    } else {
        inter / union
    }
}

fn are_duplicate_tournaments(a: &Value, b: &Value) -> bool {
    let id_a = a.get("id").and_then(|v| v.as_str()).unwrap_or("");
    let id_b = b.get("id").and_then(|v| v.as_str()).unwrap_or("");
    if !id_a.is_empty() && id_a == id_b {
        return true;
    }

    if let (Some(fa), Some(fb)) = (extract_fb_id_from_item(a), extract_fb_id_from_item(b)) {
        if fa == fb {
            return true;
        }
    }

    let title_a = a.get("title").and_then(|v| v.as_str()).unwrap_or("");
    let title_b = b.get("title").and_then(|v| v.as_str()).unwrap_or("");
    if title_a.is_empty() || title_b.is_empty() {
        return false;
    }

    let start_a = a.get("startDate").and_then(|v| v.as_str()).unwrap_or("").trim();
    let start_b = b.get("startDate").and_then(|v| v.as_str()).unwrap_or("").trim();
    let same_date = !start_a.is_empty() && start_a == start_b;
    let date_compatible = same_date || start_a.is_empty() || start_b.is_empty();

    if normalize_unicode_alnum(title_a) == normalize_unicode_alnum(title_b) && date_compatible {
        return true;
    }

    let org_a = normalize_unicode_alnum(a.get("organizer").and_then(|v| v.as_str()).unwrap_or(""));
    let org_b = normalize_unicode_alnum(b.get("organizer").and_then(|v| v.as_str()).unwrap_or(""));
    let same_org = !org_a.is_empty() && org_a == org_b;

    if same_date || same_org {
        let sim = jaccard_similarity(&title_tokens(title_a), &title_tokens(title_b));
        if sim >= 0.78 {
            return true;
        }
    }

    false
}

fn tournament_quality_score(item: &Value) -> i32 {
    let mut score = 0;
    let img = item.get("imageUrl").and_then(|v| v.as_str()).unwrap_or("");
    if !img.is_empty() && img != "/images/bds-default-cover.jpg" {
        score += 30;
    }
    if !item.get("description").and_then(|v| v.as_str()).unwrap_or("").trim().is_empty() {
        score += 25;
    }
    if !item.get("preRegUrl").and_then(|v| v.as_str()).unwrap_or("").trim().is_empty() {
        score += 15;
    }
    if !item.get("startDate").and_then(|v| v.as_str()).unwrap_or("").trim().is_empty() {
        score += 10;
    }
    let org = item.get("organizer").and_then(|v| v.as_str()).unwrap_or("").trim();
    if !org.is_empty() && org != "Bangladesh Debaters Circuit" {
        score += 10;
    }
    let fee = item.get("teamFee").and_then(|v| v.as_str()).unwrap_or("").trim();
    if !fee.is_empty() && fee != "TBA" {
        score += 10;
    }
    if item.get("status").and_then(|v| v.as_str()) == Some("Verified") {
        score += 5;
    }
    score
}

fn merge_tournament_fields(winner: &mut Value, loser: &Value) {
    let Some(w_obj) = winner.as_object_mut() else {
        return;
    };
    let Some(l_obj) = loser.as_object() else {
        return;
    };
    for key in ["description", "preRegUrl", "imageUrl", "venue", "startDate", "endDate", "organizer"] {
        let w_empty = w_obj
            .get(key)
            .and_then(|v| v.as_str())
            .map(|s| s.trim().is_empty() || s == "TBA" || s == "/images/bds-default-cover.jpg")
            .unwrap_or(true);
        if w_empty {
            if let Some(l_val) = l_obj.get(key) {
                if let Some(ls) = l_val.as_str() {
                    if !ls.trim().is_empty() && ls != "TBA" && ls != "/images/bds-default-cover.jpg" {
                        w_obj.insert(key.to_string(), l_val.clone());
                    }
                }
            }
        }
    }
}

pub fn deduplicate_tournaments(items: Vec<Value>) -> (Vec<Value>, usize) {
    let mut unique: Vec<Value> = Vec::with_capacity(items.len());
    let mut removed = 0usize;

    for item in items {
        if let Some(pos) = unique.iter().position(|u| are_duplicate_tournaments(u, &item)) {
            removed += 1;
            let score_existing = tournament_quality_score(&unique[pos]);
            let score_new = tournament_quality_score(&item);
            if score_new > score_existing {
                let mut winner = item;
                merge_tournament_fields(&mut winner, &unique[pos]);
                unique[pos] = winner;
            } else {
                merge_tournament_fields(&mut unique[pos], &item);
            }
        } else {
            unique.push(item);
        }
    }

    (unique, removed)
}

pub async fn cleanup_existing_duplicates(state: &AppState) -> usize {
    let _guard = state.cms_state.write_lock.lock().await;
    let prev = state.cms_state.read_store().await;
    let Some(mut data) = prev.data.clone() else {
        return 0;
    };
    let Some(circuit) = data.get("circuitTournaments").and_then(|v| v.as_array()).cloned() else {
        return 0;
    };

    let (deduped, removed) = deduplicate_tournaments(circuit);
    if removed > 0 {
        data.insert("circuitTournaments".to_string(), Value::Array(deduped));
        let version = now_millis().max(prev.version + 1);
        if state
            .cms_state
            .write_store(CmsSnapshot {
                version,
                data: Some(data),
                submissions: prev.submissions,
                trash: prev.trash,
                trash_retention_days: prev.trash_retention_days,
            })
            .await
            .is_ok()
        {
            tracing::info!("[FB Calendar Sync] Startup deduplication removed {removed} duplicate tournaments.");
        }
    }
    removed
}

pub fn extract_event_ids_from_post_html(html: &str) -> Vec<String> {
    static EVENT_ID_RE: OnceLock<Regex> = OnceLock::new();
    let re = EVENT_ID_RE.get_or_init(|| {
        Regex::new(r#"facebook\.com(?:\\/|/)events(?:\\/|/)(?:s(?:\\/|/)[^/"\\]+(?:\\/|/))?(\d{8,22})"#).unwrap()
    });

    let mut seen = HashSet::new();
    let mut ordered = Vec::new();
    for caps in re.captures_iter(html) {
        let id = caps[1].to_string();
        if seen.insert(id.clone()) {
            ordered.push(id);
        }
    }
    ordered
}

fn normalize_title_date_key(title: &str, start_date: &str) -> String {
    let norm_title: String = title
        .to_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect();
    format!("{norm_title}|{}", start_date.trim())
}

pub fn format_date_range_display(start_date: &str, end_date: &str) -> String {
    let s_opt = NaiveDate::parse_from_str(start_date.trim(), "%Y-%m-%d").ok();
    let e_opt = NaiveDate::parse_from_str(end_date.trim(), "%Y-%m-%d").ok();

    match (s_opt, e_opt) {
        (Some(s), Some(e)) if s == e => s.format("%d %b %Y").to_string(),
        (Some(s), Some(e)) if s.format("%Y-%m").to_string() == e.format("%Y-%m").to_string() => {
            format!("{}–{} {}", s.format("%d"), e.format("%d"), e.format("%b %Y"))
        }
        (Some(s), Some(e)) => format!("{} – {}", s.format("%d %b %Y"), e.format("%d %b %Y")),
        (Some(s), None) => s.format("%d %b %Y").to_string(),
        _ => "TBA".to_string(),
    }
}

fn collect_existing_dedup_sets(snap: &CmsSnapshot) -> (HashSet<String>, HashSet<String>) {
    let mut existing_ids = HashSet::new();
    let mut existing_title_dates = HashSet::new();

    static ID_RE: OnceLock<Regex> = OnceLock::new();
    let id_re = ID_RE.get_or_init(|| Regex::new(r"/events/(?:s/[^/]+/)?(\d{8,22})").unwrap());

    let mut scan_item = |item: &Value| {
        if let Some(id_str) = item.get("id").and_then(|v| v.as_str()) {
            if let Some(ev_id) = id_str.strip_prefix("fb-event-") {
                existing_ids.insert(ev_id.to_string());
            }
        }
        if let Some(fb_url) = item.get("facebookEventUrl").and_then(|v| v.as_str()) {
            if let Some(caps) = id_re.captures(fb_url) {
                existing_ids.insert(caps[1].to_string());
            }
        }
        let title = item.get("title").and_then(|v| v.as_str()).unwrap_or("");
        let start = item.get("startDate").and_then(|v| v.as_str()).unwrap_or("");
        if !title.is_empty() {
            existing_title_dates.insert(normalize_title_date_key(title, start));
        }
    };

    if let Some(data) = &snap.data {
        for key in ["circuitTournaments", "tournaments"] {
            if let Some(arr) = data.get(key).and_then(|v| v.as_array()) {
                for item in arr {
                    scan_item(item);
                }
            }
        }
    }
    for item in &snap.submissions {
        scan_item(item);
    }

    (existing_ids, existing_title_dates)
}

async fn save_sync_status(state: &AppState) {
    let st = state.fb_calendar_sync.status.read().await.clone();
    if let Ok(bytes) = serde_json::to_vec_pretty(&st) {
        let _ = atomic_write_json(&state.fb_calendar_sync.status_path, &bytes);
    }
}

pub async fn run_calendar_sync_once(state: Arc<AppState>) -> Result<CalendarSyncStatus, String> {
    if state
        .fb_calendar_sync
        .running
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("Calendar sync is already running.".to_string());
    }

    let cfg = state.agents_state.get().await;
    let source_url = {
        let mut st = state.fb_calendar_sync.status.write().await;
        st.source_url = cfg.fb_calendar_post_url.clone();
        st.interval_hours = cfg.fb_calendar_sync_interval_hours.clamp(1, 168);
        st.is_running = true;
        st.last_error = None;
        st.source_url.clone()
    };

    let res = if source_url.trim().is_empty() {
        Err("No Facebook post URL configured.".to_string())
    } else {
        run_calendar_sync_inner(&state, &source_url).await
    };

    let now = now_millis();
    {
        let mut st = state.fb_calendar_sync.status.write().await;
        st.is_running = false;
        st.last_run_at = now;
        st.next_run_at = now + (st.interval_hours as i64) * 3_600_000;
        if let Err(ref e) = res {
            st.last_error = Some(e.clone());
        }
    }
    state.fb_calendar_sync.running.store(false, Ordering::SeqCst);
    save_sync_status(&state).await;

    let st = state.fb_calendar_sync.status.read().await.clone();
    res.map(|_| st)
}

async fn run_calendar_sync_inner(state: &AppState, source_url: &str) -> Result<(), String> {
    let parsed = url::Url::parse(source_url).map_err(|_| "Invalid calendar post URL.".to_string())?;
    let host = parsed.host_str().unwrap_or("");
    verify_public_host(host).await?;

    let resp = fb_http_client(state)
        .get(parsed)
        .header("Accept", "text/html,application/xhtml+xml")
        .header("Accept-Language", "en-US,en;q=0.9")
        .header("Sec-Fetch-Mode", "navigate")
        .send()
        .await
        .map_err(|e| format!("Failed to fetch calendar post: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Calendar post returned HTTP {}", resp.status()));
    }

    let mut html_bytes = Vec::new();
    let mut resp = resp;
    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|_| "Failed reading calendar post body.".to_string())?
    {
        if html_bytes.len() + chunk.len() > MAX_POST_HTML_BYTES {
            break;
        }
        html_bytes.extend_from_slice(&chunk);
    }

    let html = String::from_utf8_lossy(&html_bytes);
    let event_ids = extract_event_ids_from_post_html(&html);
    import_event_ids_batch(state, event_ids).await
}

pub async fn import_event_ids_from_urls(state: &AppState, urls: Vec<String>) -> Result<(usize, usize, usize, usize), String> {
    let joined = urls.join("\n");
    let event_ids = extract_event_ids_from_post_html(&joined);
    let found_count = event_ids.len();
    import_event_ids_batch(state, event_ids).await?;
    let st = state.fb_calendar_sync.status.read().await;
    Ok((
        found_count,
        st.last_imported_count,
        st.last_skipped_duplicates,
        st.last_failed_count,
    ))
}

async fn import_event_ids_batch(state: &AppState, event_ids: Vec<String>) -> Result<(), String> {
    let found_count = event_ids.len();

    let snap = state.cms_state.read_store().await;
    let (mut existing_ids, mut existing_title_dates) = collect_existing_dedup_sets(&snap);

    let mut new_items: Vec<Value> = Vec::new();
    let mut skipped_duplicates = 0usize;
    let mut failed_count = 0usize;

    for ev_id in event_ids {
        if existing_ids.contains(&ev_id) {
            skipped_duplicates += 1;
            continue;
        }

        // Polite 1200ms pacing between outbound Facebook requests
        tokio::time::sleep(Duration::from_millis(1200)).await;

        let ev_url = format!("https://www.facebook.com/events/{ev_id}/");
        match fetch_fb_event_internal(state, &ev_url).await {
            Ok(d) => {
                if d.title.trim().is_empty() {
                    failed_count += 1;
                    continue;
                }
                let td_key = normalize_title_date_key(&d.title, &d.start_date);
                if existing_title_dates.contains(&td_key) {
                    skipped_duplicates += 1;
                    existing_ids.insert(ev_id);
                    continue;
                }

                existing_ids.insert(ev_id.clone());
                existing_title_dates.insert(td_key);

                let categories = if d.categories.is_empty() {
                    vec!["Open".to_string()]
                } else {
                    d.categories.clone()
                };
                let primary_cat = categories[0].clone();
                let format = if d.format.is_empty() {
                    "AP".to_string()
                } else {
                    d.format.clone()
                };
                let location_type = if d.location_type.is_empty() {
                    "Offline".to_string()
                } else {
                    d.location_type.clone()
                };
                let city = if location_type == "Online" {
                    "Online Virtual".to_string()
                } else if d.city.is_empty() {
                    "Dhaka".to_string()
                } else {
                    d.city.clone()
                };
                let venue = if d.venue.is_empty() {
                    if location_type == "Online" {
                        "Virtual Online Circuit".to_string()
                    } else {
                        "TBA".to_string()
                    }
                } else {
                    d.venue.clone()
                };
                let is_location_tba = venue == "TBA";
                let dates = format_date_range_display(&d.start_date, &d.end_date);
                let is_fee_tba = d.fee_amount.is_empty();
                let team_fee = if is_fee_tba {
                    "TBA".to_string()
                } else {
                    let cur = if d.fee_currency.is_empty() {
                        "BDT"
                    } else {
                        d.fee_currency.as_str()
                    };
                    format!("{cur} {} / Team", d.fee_amount)
                };
                let is_slots_tba = d.total_slots.is_empty();
                let total_slots: Value = if is_slots_tba {
                    Value::String("TBA".to_string())
                } else {
                    Value::Number(d.total_slots.parse::<i64>().unwrap_or(32).into())
                };
                let is_pre_reg_tba = d.pre_reg_url.is_empty();
                let image_url = if d.image_url.is_empty() {
                    "/images/bds-default-cover.jpg".to_string()
                } else {
                    d.image_url.clone()
                };

                new_items.push(serde_json::json!({
                    "id": format!("fb-event-{ev_id}"),
                    "title": d.title,
                    "organizer": if d.organizer.is_empty() { "Bangladesh Debaters Circuit".to_string() } else { d.organizer },
                    "locationType": location_type,
                    "city": city,
                    "venue": venue,
                    "venueMapUrl": "",
                    "isLocationTba": is_location_tba,
                    "category": primary_cat,
                    "categories": categories,
                    "format": format,
                    "startDate": d.start_date,
                    "endDate": d.end_date,
                    "dates": dates,
                    "teamFee": team_fee,
                    "isFeeTba": is_fee_tba,
                    "totalSlots": total_slots,
                    "isSlotsTba": is_slots_tba,
                    "facebookEventUrl": d.facebook_event_url,
                    "isFacebookUrlTba": false,
                    "preRegUrl": d.pre_reg_url,
                    "isPreRegTba": is_pre_reg_tba,
                    "imageUrl": image_url,
                    "description": d.description,
                    "status": "Verified",
                }));
            }
            Err(_) => {
                failed_count += 1;
            }
        }
    }

    let imported_count = new_items.len();
    if imported_count > 0 {
        let _guard = state.cms_state.write_lock.lock().await;
        let prev = state.cms_state.read_store().await;
        let mut data = prev.data.unwrap_or_else(Map::new);
        let mut circuit = data
            .get("circuitTournaments")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();

        // Prepend newly discovered tournaments so they appear at the top of the calendar
        let mut merged = new_items;
        merged.extend(circuit.drain(..));
        let (deduped, _) = deduplicate_tournaments(merged);
        data.insert("circuitTournaments".to_string(), Value::Array(deduped));

        let version = now_millis().max(prev.version + 1);
        state
            .cms_state
            .write_store(CmsSnapshot {
                version,
                data: Some(data),
                submissions: prev.submissions,
                trash: prev.trash,
                trash_retention_days: prev.trash_retention_days,
            })
            .await
            .map_err(|e| format!("Failed to persist imported tournaments: {e}"))?;
    }

    {
        let mut st = state.fb_calendar_sync.status.write().await;
        st.last_found_links = found_count;
        st.last_imported_count = imported_count;
        st.last_skipped_duplicates = skipped_duplicates;
        st.last_failed_count = failed_count;
        st.total_imported_lifetime += imported_count;
    }

    tracing::info!(
        "[FB Calendar Sync] found={found_count}, imported={imported_count}, skipped_duplicates={skipped_duplicates}, failed={failed_count}"
    );
    Ok(())
}

pub async fn get_calendar_sync_status(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Response {
    if !is_admin_request_async(&headers, &state).await {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "success": false, "error": "Unauthorized." })),
        )
            .into_response();
    }

    let st = state.fb_calendar_sync.status.read().await.clone();
    Json(serde_json::json!({
        "success": true,
        "status": st,
    }))
    .into_response()
}

pub async fn trigger_calendar_sync(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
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

    let state_clone = state.clone();
    tokio::spawn(async move {
        let _ = run_calendar_sync_once(state_clone).await;
    });

    Json(serde_json::json!({
        "success": true,
        "message": "Facebook debate calendar sync started in background."
    }))
    .into_response()
}

pub async fn deduplicate_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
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

    let removed = cleanup_existing_duplicates(&state).await;
    let remaining = state
        .cms_state
        .read_store()
        .await
        .data
        .and_then(|d| d.get("circuitTournaments").and_then(|v| v.as_array()).map(|a| a.len()))
        .unwrap_or(0);

    Json(serde_json::json!({
        "success": true,
        "removed": removed,
        "remaining": remaining,
    }))
    .into_response()
}
