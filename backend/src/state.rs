use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use axum::http::HeaderMap;

use crate::agents::AgentsState;
use crate::audit::AuditState;
use crate::auth::AuthState;
use crate::cms::CmsState;
use crate::contact::ContactState;
use crate::fb_calendar_sync::FbCalendarSyncState;
use crate::fb_preview::FbPreviewState;
use crate::google_oauth::GoogleOAuthState;
use crate::registrations::RegistrationsState;
use crate::security::SecurityState;

pub struct AppState {
    #[allow(dead_code)]
    pub project_root: PathBuf,
    pub data_dir: PathBuf,
    pub uploads_dir: PathBuf,
    pub started_at: Instant,
    pub http_client: reqwest::Client,
    pub security_state: SecurityState,
    pub auth_state: AuthState,
    pub cms_state: CmsState,
    pub contact_state: ContactState,
    pub fb_preview_state: FbPreviewState,
    pub fb_calendar_sync: FbCalendarSyncState,
    pub google_oauth_state: GoogleOAuthState,
    pub agents_state: AgentsState,
    pub registrations_state: RegistrationsState,
    pub audit_state: AuditState,
    pub resources_cache: moka::future::Cache<String, crate::resources::CachedResourcesPayload>,
}

pub fn load_env_files(project_root: &Path) {
    let env_local = project_root.join(".env.local");
    if env_local.exists() {
        let _ = dotenvy::from_path(&env_local);
    }
    let env_file = project_root.join(".env");
    if env_file.exists() {
        let _ = dotenvy::from_path(&env_file);
    }
}

impl AppState {
    pub fn init() -> Arc<Self> {
        let project_root = resolve_project_root();
        load_env_files(&project_root);

        let data_dir = project_root.join("data");
        let uploads_dir = project_root.join("public").join("uploads");

        let http_client = reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
            .expect("Failed to initialize reqwest HTTP client");

        let security_state = SecurityState::new(&data_dir);
        let auth_state = AuthState::new(&data_dir);
        let cms_state = CmsState::new(&data_dir);
        let contact_state = ContactState::new(&data_dir);
        let fb_preview_state = FbPreviewState::new();
        let agents_state = AgentsState::new(&data_dir);
        let fb_calendar_sync = FbCalendarSyncState::new(&data_dir);
        let google_oauth_state = GoogleOAuthState::new(&data_dir);
        let registrations_state = RegistrationsState::new(&data_dir);
        let audit_state = AuditState::new(&data_dir);
        let resources_cache = moka::future::Cache::builder()
            .max_capacity(16)
            .time_to_live(Duration::from_secs(300))
            .build();

        Arc::new(Self {
            project_root,
            data_dir,
            uploads_dir,
            started_at: Instant::now(),
            http_client,
            security_state,
            auth_state,
            cms_state,
            contact_state,
            fb_preview_state,
            fb_calendar_sync,
            google_oauth_state,
            agents_state,
            registrations_state,
            audit_state,
            resources_cache,
        })
    }

    pub async fn reload_all_from_disk(&self) {
        self.cms_state.invalidate_cache().await;
        self.resources_cache.invalidate_all();
        self.auth_state.reload_from_disk().await;
        self.agents_state.reload_from_disk().await;
        self.fb_calendar_sync.reload_from_disk().await;
        self.google_oauth_state.reload_from_disk().await;
        self.registrations_state.reload_from_disk().await;
        self.audit_state.reload_from_disk().await;
        self.cms_state.migrate_forms_if_needed().await;
    }
}

pub fn resolve_project_root() -> PathBuf {
    if let Ok(env_root) = std::env::var("BDS_PROJECT_ROOT") {
        let trimmed = env_root.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        if cwd.join("package.json").exists() {
            return cwd;
        }
        if let Some(parent) = cwd.parent() {
            if parent.join("package.json").exists() {
                return parent.to_path_buf();
            }
        }
        return cwd;
    }

    PathBuf::from(".")
}

pub fn extract_client_ip(headers: &HeaderMap) -> String {
    if let Some(xff) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
        if let Some(first) = xff.split(',').next() {
            let trimmed = first.trim();
            if !trimmed.is_empty() {
                return trimmed.to_string();
            }
        }
    }
    if let Some(xri) = headers.get("x-real-ip").and_then(|v| v.to_str().ok()) {
        let trimmed = xri.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    "127.0.0.1".to_string()
}

pub fn now_millis() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub fn atomic_write_json_local(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }

    let pid = std::process::id();
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);

    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("data.json");
    let tmp_path = path.with_file_name(format!("{file_name}.{pid}.{nanos}.tmp"));

    std::fs::write(&tmp_path, bytes)?;

    // Retry briefly on Windows if AV/indexer momentarily locks destination
    let mut last_err = None;
    for attempt in 0..5 {
        match std::fs::rename(&tmp_path, path) {
            Ok(()) => return Ok(()),
            Err(e) => {
                last_err = Some(e);
                if attempt < 4 {
                    std::thread::sleep(Duration::from_millis(15));
                }
            }
        }
    }

    let _ = std::fs::remove_file(&tmp_path);
    Err(last_err.unwrap_or_else(|| std::io::Error::other("Atomic rename failed")))
}

pub fn atomic_write_json(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    atomic_write_json_local(path, bytes)?;
    crate::supabase_sync::enqueue_sync(path, bytes);
    Ok(())
}

pub async fn atomic_write_json_synced(path: &Path, bytes: &[u8]) -> Result<(), String> {
    atomic_write_json_local(path, bytes).map_err(|e| e.to_string())?;
    let Some(file_name) = path.file_name().and_then(|n| n.to_str()) else {
        return Ok(());
    };
    crate::supabase_sync::sync_key_now(file_name, bytes).await
}
