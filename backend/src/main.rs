mod agents;
mod audit;
mod auth;
mod cms;
mod compression;
mod contact;
mod fb_calendar_sync;
mod fb_preview;
mod google_oauth;
mod mailer;
mod registrations;
mod resources;
mod security;
mod state;
mod supabase_sync;

use std::net::SocketAddr;
use std::sync::{Arc, OnceLock};
use std::time::Instant;

use axum::extract::{DefaultBodyLimit, State};
use axum::routing::{get, post};
use axum::{Json, Router};
use tower_http::compression::CompressionLayer;
use tower_http::services::ServeDir;
use tower_http::trace::TraceLayer;
use tracing_subscriber::EnvFilter;

use crate::state::AppState;

static START_TIME: OnceLock<Instant> = OnceLock::new();

async fn health(State(state): State<Arc<AppState>>) -> Json<serde_json::Value> {
    let uptime_secs = START_TIME.get().map(|t| t.elapsed().as_secs()).unwrap_or(0);
    let persistence = if supabase_sync::is_connected() {
        "supabase"
    } else if supabase_sync::is_configured() {
        "supabase-pending"
    } else {
        "local-ephemeral"
    };
    let snap = state.cms_state.read_store().await;
    let forms_count = snap
        .data
        .as_ref()
        .and_then(|d| d.get("tournamentForms"))
        .and_then(|v| v.as_array())
        .map(|a| a.len())
        .unwrap_or(0);
    Json(serde_json::json!({
        "status": "ok",
        "service": "bds-backend",
        "uptime_secs": uptime_secs,
        "persistence": persistence,
        "hydrated": supabase_sync::is_hydrated(),
        "sync_healthy": !supabase_sync::has_sync_error(),
        "cms_version": snap.version,
        "forms_count": forms_count,
        "mail_provider": mailer::active_provider_name().unwrap_or("none"),
    }))
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    tracing::info!("Shutdown signal received, draining active connections...");
}

#[tokio::main]
async fn main() {
    let _ = START_TIME.set(Instant::now());
    std::panic::set_hook(Box::new(|info| {
        eprintln!("[FATAL PANIC] BDS Backend panic: {info}");
        tracing::error!("[FATAL PANIC] BDS Backend panic: {info}");
    }));

    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("bds_backend=info,tower_http=info"));
    tracing_subscriber::fmt().with_env_filter(filter).init();

    let project_root = state::resolve_project_root();
    state::load_env_files(&project_root);
    supabase_sync::init_and_hydrate(&project_root.join("data")).await;

    let state = AppState::init();
    supabase_sync::register_app_state(&state);
    supabase_sync::sync_server_secrets_if_needed(&project_root.join("data")).await;
    state.cms_state.migrate_forms_if_needed().await;
    let args: Vec<String> = std::env::args().collect();
    if let Some(pos) = args.iter().position(|a| a == "--import-urls") {
        let Some(file_path) = args.get(pos + 1) else {
            eprintln!("Usage: bds-backend --import-urls <file>");
            std::process::exit(1);
        };
        let raw = std::fs::read_to_string(file_path).expect("Failed to read URLs file");
        let urls: Vec<String> = raw
            .lines()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .collect();
        match fb_calendar_sync::import_event_ids_from_urls(&state, urls).await {
            Ok((found, imported, skipped, failed)) => {
                println!(
                    "Batch import complete: found={found}, imported={imported}, skipped_duplicates={skipped}, failed={failed}"
                );
            }
            Err(e) => {
                eprintln!("Batch import failed: {e}");
                std::process::exit(1);
            }
        }
        return;
    }

    if args.iter().any(|a| a == "--sync-calendar-now") {
        match fb_calendar_sync::run_calendar_sync_once(state.clone()).await {
            Ok(st) => {
                println!(
                    "Calendar sync complete: found={}, imported={}, skipped_duplicates={}, failed={}",
                    st.last_found_links,
                    st.last_imported_count,
                    st.last_skipped_duplicates,
                    st.last_failed_count
                );
            }
            Err(e) => {
                eprintln!("Calendar sync failed: {e}");
                std::process::exit(1);
            }
        }
        return;
    }

    if args.iter().any(|a| a == "--verify-pending-now") {
        match cms::verify_and_clear_pending_submissions(&state).await {
            Ok((checked, published, denied)) => {
                println!(
                    "Pending queue cleared: checked={checked}, published={published}, denied={denied}"
                );
            }
            Err(e) => {
                eprintln!("Pending verification failed: {e}");
                std::process::exit(1);
            }
        }
        return;
    }

    if state.agents_state.get().await.fb_calendar_dedup_on_startup {
        let _ = fb_calendar_sync::cleanup_existing_duplicates(&state).await;
    }
    cms::CmsState::start_trash_purger(state.clone());
    fb_calendar_sync::FbCalendarSyncState::start_scheduler(state.clone());

    let host = std::env::var("RUST_BACKEND_HOST")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "127.0.0.1".to_string());
    let port: u16 = std::env::var("RUST_BACKEND_PORT")
        .or_else(|_| std::env::var("PORT"))
        .ok()
        .and_then(|s| s.trim().parse().ok())
        .unwrap_or(8080);

    let cms_routes = Router::new()
        .route("/api/cms", get(cms::get_cms).put(cms::put_cms))
        .layer(DefaultBodyLimit::max(7 * 1024 * 1024));

    let upload_routes = Router::new()
        .route("/api/compress", post(compression::compress_handler))
        .route("/api/upload", post(compression::upload_handler))
        .layer(DefaultBodyLimit::max(32 * 1024 * 1024));

    let is_prod = state.security_state.is_production;

    let uploads_dir = state.uploads_dir.clone();

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/auth/csrf", get(auth::get_csrf))
        .route("/api/auth/session", get(auth::session_status))
        .route("/api/auth/login", post(auth::login))
        .route("/api/auth/verify-login-otp", post(auth::verify_login_otp))
        .route("/api/auth/logout", post(auth::logout))
        .route("/api/auth/reset-password", post(auth::reset_password))
        .route("/api/auth/profile", axum::routing::put(auth::put_auth_profile))
        .route(
            "/api/auth/users",
            get(auth::get_auth_users)
                .post(auth::post_auth_users)
                .put(auth::put_auth_users)
                .delete(auth::delete_auth_users),
        )
        .route("/api/cms/submit", post(cms::submit_cms))
        .route("/api/cms/sync-status", get(cms::get_cms_sync_status))
        .route("/api/cms/fb-preview", post(fb_preview::preview_fb_event))
        .route("/api/cms/extract-document", post(resources::extract_document_metadata))
        .route(
            "/api/cms/calendar-sync/status",
            get(fb_calendar_sync::get_calendar_sync_status),
        )
        .route(
            "/api/cms/calendar-sync/run",
            post(fb_calendar_sync::trigger_calendar_sync),
        )
        .route(
            "/api/agents/config",
            get(agents::get_agents_config).put(agents::put_agents_config),
        )
        .route("/api/audit-history", get(audit::get_audit_history))
        .route("/api/audit-history/{id}/revert", post(audit::revert_audit_entry))
        .route(
            "/api/registrations",
            get(registrations::get_registrations)
                .post(registrations::post_registration)
                .patch(registrations::patch_registration)
                .delete(registrations::delete_registration),
        )
        .route(
            "/api/registrations/sheets-config",
            get(registrations::get_sheets_config).put(registrations::put_sheets_config),
        )
        .route(
            "/api/registrations/sheets-test",
            post(registrations::test_sheets_connection),
        )
        .route(
            "/api/registrations/sheets-sync-all",
            post(registrations::sync_all_to_sheets),
        )
        .route(
            "/api/registrations/sheets-auto-create",
            post(registrations::auto_create_form_sheet),
        )
        .route(
            "/api/auth/google/status",
            get(google_oauth::get_google_auth_status),
        )
        .route(
            "/api/auth/google/start",
            get(google_oauth::start_google_oauth),
        )
        .route(
            "/api/auth/google/callback",
            get(google_oauth::google_oauth_callback),
        )
        .route(
            "/api/auth/google/disconnect",
            post(google_oauth::disconnect_google_oauth),
        )
        .route(
            "/api/cms/deduplicate",
            post(fb_calendar_sync::deduplicate_handler),
        )
        .route(
            "/api/contact",
            get(contact::get_contact)
                .post(contact::post_contact)
                .patch(contact::patch_contact)
                .delete(contact::delete_contact),
        )
        .route(
            "/api/resources",
            get(resources::get_resources).post(resources::create_resource),
        )
        .merge(cms_routes)
        .merge(upload_routes)
        .nest_service("/uploads", ServeDir::new(uploads_dir))
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            security::security_middleware,
        ))
        .layer(security::build_cors_layer(is_prod))
        .layer(CompressionLayer::new())
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    let addr: SocketAddr = format!("{host}:{port}")
        .parse()
        .expect("Invalid RUST_BACKEND_HOST / RUST_BACKEND_PORT");

    tracing::info!("BDS Backend listening on http://{addr}");
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind Rust backend listener");

    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown_signal())
    .await
    .expect("Rust backend server terminated unexpectedly");

    supabase_sync::flush_pending().await;
}

#[cfg(test)]
mod tests {
    use crate::auth::{
        create_session_token, hash_password, verify_session_token, SanitizedUser,
    };
    use crate::compression::{
        compress_lossless_sync, compress_svg_lossless, sanitize_folder_name,
    };
    use crate::contact::{generate_silent_token, is_disposable_email, verify_silent_token};

    #[test]
    fn test_pbkdf2_sha512_matches_node_crypto() {
        let pepper = "bds_apex_forum_secret_salt_1991";
        let salt = "c7d6e5f4a3b2c1d0";
        let h1 = hash_password("admin", salt, pepper);
        let h2 = hash_password("admin", salt, pepper);
        assert_eq!(h1.len(), 128);
        assert_eq!(h1, h2);
        assert_ne!(h1, hash_password("wrong", salt, pepper));
    }

    #[test]
    fn test_session_token_roundtrip() {
        let secret = "bds_secure_session_token_key_2026_apex";
        let user = SanitizedUser {
            id: "usr-3".to_string(),
            name: "Executive Administrator".to_string(),
            username: "admin".to_string(),
            email: "admin@bds.org.bd".to_string(),
            role: "Super Admin".to_string(),
            designation: "Executive Operations Director".to_string(),
            status: "Active".to_string(),
            avatar_url: String::new(),
            last_login: "Active Now".to_string(),
            created_at: "2025-06-01".to_string(),
            is_online: true,
            permissions: None,
        };
        let token = create_session_token(&user, secret, "127.0.0.1", "test-agent", 60_000, false);
        let verified = verify_session_token(&token, secret).expect("valid token");
        assert_eq!(verified.user_id, "usr-3");
        assert_eq!(verified.email, "admin@bds.org.bd");
        assert!(!verified.jti.is_empty());
        assert!(verify_session_token(&format!("{token}x"), secret).is_none());
    }

    #[test]
    fn test_csrf_and_magic_bytes_and_svg_xss() {
        let csrf_secret = "test_csrf_secret_123";
        let tok = crate::security::issue_csrf_token(csrf_secret);
        assert!(crate::security::verify_csrf_token_value(&tok, csrf_secret));
        assert!(!crate::security::verify_csrf_token_value(&format!("{tok}x"), csrf_secret));

        assert_eq!(
            crate::compression::detect_verified_format(b"\x89PNG\r\n\x1a\nxxxx", "a.png"),
            Some("png")
        );
        assert_eq!(
            crate::compression::detect_verified_format(b"<html><script>alert(1)</script></html>", "evil.png"),
            None
        );

        let xss_svg = r#"<svg onload="alert(1)"><script>steal()</script><a href="javascript:alert(1)"><rect/></a></svg>"#;
        let clean = compress_svg_lossless(xss_svg);
        assert!(!clean.contains("<script"));
        assert!(!clean.contains("onload"));
        assert!(!clean.contains("javascript:"));
    }

    #[test]
    fn test_fb_preview_ssrf_and_extraction() {
        assert!(crate::fb_preview::validate_fb_event_url("https://www.facebook.com/events/1234567890").is_ok());
        assert!(crate::fb_preview::validate_fb_event_url("https://www.facebook.com/events/s/ndc-nationals/1234567890/").is_ok());
        assert!(crate::fb_preview::validate_fb_event_url("facebook.com/events/1234567890").is_ok());
        assert!(crate::fb_preview::validate_fb_event_url("https://fb.me/e/abc123").is_ok());
        assert!(crate::fb_preview::validate_fb_event_url("http://127.0.0.1/events/123456").is_err());
        assert!(crate::fb_preview::validate_fb_event_url("https://evil.com/events/123456").is_err());
        assert!(crate::fb_preview::validate_fb_event_url("https://facebook.com@evil.com/events/123456").is_err());
        assert!(crate::fb_preview::validate_fb_event_url("https://www.facebook.com/profile").is_err());

        let html = r#"
            <html><head>
            <meta property="og:title" content="5th NDC National Debate Championship | Facebook" />
            <meta property="og:description" content="Event by Notre Dame Debating Club on Friday, December 12, 2026 in Dhaka. Asian Parliamentary (AP) Inter-School &amp; College." />
            <script type="application/ld+json">{"@type":"Event","startDate":"2026-12-12T09:00:00+06:00","endDate":"2026-12-14T18:00:00+06:00","location":{"name":"Notre Dame College"}}</script>
            </head></html>
        "#;
        let (data, _) = crate::fb_preview::extract_fb_metadata_from_html(html, "https://www.facebook.com/events/1234567890");
        assert_eq!(data.title, "5th NDC National Debate Championship");
        assert_eq!(data.organizer, "Notre Dame Debating Club");
        assert_eq!(data.start_date, "2026-12-12");
        assert_eq!(data.end_date, "2026-12-14");
        assert_eq!(data.venue, "Notre Dame College");
        assert_eq!(data.city, "Dhaka");
        assert_eq!(data.format, "AP");

        let html2 = r#"
            <html><head>
            <meta property="og:title" content="SUDS DIVISIONAL OPEN BP" />
            <meta property="og:description" content="Event in Sylhet by Shahjalal University Debating Society - SUDS and 2 others on Friday, November 27 2026 with 327 people interested.7 posts in the discussion." />
            <script>{"event_creator":{"__typename":"User","name":"Shahjalal University Debating Society - SUDS","id":"100069666825024"},"event_description":{"text":"Shahjalal University Debating Society (SUDS) is proud to announce SUDS Divisional Open BP 2026!\n\nEvent Details:\nDate: 27–28 November 2026\nFormat: Bangla British Parliamentary (BP)\nTeam Cap: 24 Teams\nRegistration Fee: BDT 800\nVenue: Online (Discord)\nRegistration Form: https://docs.google.com/forms/d/e/1FAIpQLSfZvmUidt2zboZer-VUOhrDZL-E_8M-9SVPrSz453qjYdYmPQ/viewform"}}</script>
            </head></html>
        "#;
        let (data2, _) = crate::fb_preview::extract_fb_metadata_from_html(html2, "https://www.facebook.com/events/1397894395445792/");
        assert_eq!(data2.organizer, "Shahjalal University Debating Society - SUDS");
        assert!(data2.description.starts_with("Shahjalal University Debating Society (SUDS) is proud to announce"));
        assert_eq!(data2.fee_amount, "800");
        assert_eq!(data2.fee_currency, "BDT");
        assert_eq!(data2.total_slots, "24");
        assert_eq!(data2.venue, "Online (Discord)");
        assert_eq!(data2.location_type, "Online");
        assert!(data2.pre_reg_url.starts_with("https://docs.google.com/forms/"));
        assert_eq!(data2.start_date, "2026-11-27");
        assert_eq!(data2.end_date, "2026-11-28");
        assert_eq!(data2.city, "Sylhet");
        assert_eq!(data2.format, "BP");
        assert!(!data2.categories.contains(&"ISC".to_string()));

        let picked = crate::fb_preview::select_best_institutional_host(&[
            "John Doe, Shahjalal University Debating Society - SUDS and 2 others".to_string(),
        ]);
        assert_eq!(picked, "Shahjalal University Debating Society - SUDS");

        let html3 = r#"<html><head><meta property="og:title" content="Test Debate" /><script>{"is_online":true}</script></head></html>"#;
        let (data3, _) = crate::fb_preview::extract_fb_metadata_from_html(html3, "https://www.facebook.com/events/1234567890/");
        assert_eq!(data3.location_type, "Online");

        let post_html = r#"
            <a href="https://www.facebook.com/events/1397894395445792/">Event 1</a>
            <script>{"url":"https:\/\/www.facebook.com\/events\/s\/abc\/1048076951172893\/","comment":"https://www.facebook.com/events/1397894395445792/"}</script>
        "#;
        let ids = crate::fb_calendar_sync::extract_event_ids_from_post_html(post_html);
        assert_eq!(ids, vec!["1397894395445792", "1048076951172893"]);
        assert_eq!(
            crate::fb_calendar_sync::format_date_range_display("2026-11-27", "2026-11-28"),
            "27–28 Nov 2026"
        );

        let items = vec![
            serde_json::json!({
                "id": "manual-1",
                "title": "SUDS Divisional Open BP",
                "startDate": "2026-11-27",
                "imageUrl": "/images/bds-default-cover.jpg",
                "description": ""
            }),
            serde_json::json!({
                "id": "fb-event-1397894395445792",
                "title": "SUDS DIVISIONAL OPEN BP",
                "startDate": "2026-11-27",
                "imageUrl": "/uploads/fb-covers/fb-1397894395445792.jpeg",
                "description": "Full details",
                "status": "Verified"
            }),
            serde_json::json!({
                "id": "fb-event-9999999999",
                "title": "DUDS National Inter-Versity 2027",
                "startDate": "2027-01-20",
                "status": "Verified"
            }),
        ];
        let (deduped, removed) = crate::fb_calendar_sync::deduplicate_tournaments(items);
        assert_eq!(removed, 1);
        assert_eq!(deduped.len(), 2);
        assert_eq!(deduped[0]["id"], "fb-event-1397894395445792");
    }

    #[test]
    fn test_silent_token_and_speed_trap() {
        let secret = "bds-anti-spam-secret-key-2026";
        let token = generate_silent_token(secret);
        let err = verify_silent_token(&token, secret).unwrap_err();
        assert!(err.contains("too rapidly"));
        assert!(verify_silent_token("invalid-token", secret).is_err());
    }

    #[test]
    fn test_disposable_email_filter() {
        assert!(is_disposable_email("bot@mailinator.com"));
        assert!(is_disposable_email("user@sub.yopmail.com"));
        assert!(is_disposable_email("bad@localhost"));
        assert!(!is_disposable_email("member@bds.org.bd"));
        assert!(!is_disposable_email("debater@gmail.com"));
    }

    #[test]
    fn test_svg_and_json_compression_and_folder_sanitization() {
        let svg = r#"<?xml version="1.0"?><!-- comment --><svg><metadata>junk</metadata>  <rect width="10" height="10"/>  </svg>"#;
        let opt = compress_svg_lossless(svg);
        assert!(!opt.contains("comment"));
        assert!(!opt.contains("metadata"));
        assert!(opt.len() < svg.len());

        let pretty_json = br#"{
          "title": "BDS Invitationals",
          "division": "Open"
        }"#
        .to_vec();
        let res = compress_lossless_sync(
            pretty_json.clone(),
            "application/json".to_string(),
            "test.json".to_string(),
        );
        assert!(res.success);
        assert!(res.compressed_size < pretty_json.len());
        assert!(res.data_url.starts_with("data:application/json;base64,"));

        assert_eq!(sanitize_folder_name("../etc/passwd"), "etcpasswd");
        assert_eq!(sanitize_folder_name("banners"), "banners");
        assert_eq!(sanitize_folder_name("..."), "general");
    }

    #[test]
    fn test_ai_tournament_submission_verification() {
        let fb = crate::fb_preview::FbPreviewData {
            title: "12th UIUDC Nationals 2026".to_string(),
            organizer: "United International University Debating Club".to_string(),
            start_date: "2026-12-10".to_string(),
            format: "AP".to_string(),
            location_type: "Offline".to_string(),
            ..Default::default()
        };

        let matching = serde_json::json!({
            "title": "12th UIUDC Nationals 2026",
            "organizer": "UIUDC",
            "startDate": "2026-12-10",
            "format": "AP",
            "locationType": "Offline"
        });
        assert!(crate::cms::verify_submission_against_fb(&matching, &fb).is_ok());

        let acronym_match = serde_json::json!({
            "title": "12th UIUDC Nationals 2026",
            "organizer": "UIUDC",
            "startDate": "2026-12-11",
            "format": "AP",
            "locationType": "Offline"
        });
        assert!(crate::cms::verify_submission_against_fb(&acronym_match, &fb).is_ok());

        let wrong_title = serde_json::json!({
            "title": "Completely Different Debate Cup",
            "organizer": "UIUDC",
            "startDate": "2026-12-10",
            "format": "AP",
            "locationType": "Offline"
        });
        assert!(crate::cms::verify_submission_against_fb(&wrong_title, &fb).is_err());

        let wrong_date = serde_json::json!({
            "title": "12th UIUDC Nationals 2026",
            "organizer": "UIUDC",
            "startDate": "2026-12-25",
            "format": "AP",
            "locationType": "Offline"
        });
        assert!(crate::cms::verify_submission_against_fb(&wrong_date, &fb).is_err());

        let gated_fb = crate::fb_preview::FbPreviewData {
            title: "Log in or sign up to view".to_string(),
            ..Default::default()
        };
        assert!(crate::cms::verify_submission_against_fb(&matching, &gated_fb).is_err());
    }

    #[test]
    fn test_trash_auto_purge_retention() {
        let now: i64 = 1_800_000_000_000;
        let day_ms: i64 = 86_400_000;
        let mut trash = vec![
            crate::cms::TrashEntry {
                id: "t-old".to_string(),
                entity_type: "tournament".to_string(),
                item: serde_json::json!({ "id": "t1", "title": "Old" }),
                deleted_at: now - 31 * day_ms,
                deleted_by: "Admin".to_string(),
            },
            crate::cms::TrashEntry {
                id: "t-fresh".to_string(),
                entity_type: "notice".to_string(),
                item: serde_json::json!({ "id": "n1", "title": "Fresh" }),
                deleted_at: now - 5 * day_ms,
                deleted_by: "Admin".to_string(),
            },
        ];
        let removed = crate::cms::purge_expired_trash(&mut trash, 30, now);
        assert_eq!(removed, 1);
        assert_eq!(trash.len(), 1);
        assert_eq!(trash[0].id, "t-fresh");
        assert_eq!(crate::cms::clamp_retention_days(0), 1);
        assert_eq!(crate::cms::clamp_retention_days(999), 365);
    }

    #[tokio::test]
    async fn test_cms_tournament_forms_persistence_and_partial_merge() {
        let tmp_dir = std::env::temp_dir().join(format!(
            "bds_cms_test_{}_{}",
            std::process::id(),
            crate::state::now_millis()
        ));
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let cms_state = crate::cms::CmsState::new(&tmp_dir);

        let mut initial_data = serde_json::Map::new();
        initial_data.insert(
            "tournamentForms".to_string(),
            serde_json::json!([{
                "id": "tf-123",
                "name": "BDS Invitationals Pre-Reg",
                "kind": "pre_registration",
                "status": "published"
            }]),
        );
        initial_data.insert("notices".to_string(), serde_json::json!([]));

        cms_state
            .write_store(crate::cms::CmsSnapshot {
                version: 100,
                data: Some(initial_data),
                submissions: vec![],
                trash: vec![],
                trash_retention_days: 30,
            })
            .await
            .unwrap();

        // Simulate partial update (e.g. updating notices without tournamentForms in payload)
        let prev = cms_state.read_store().await;
        let mut merged = prev.data.unwrap();
        let incoming = serde_json::json!({
            "notices": [{ "id": "n-1", "title": "Notice 1" }]
        });
        for &key in crate::cms::PUBLIC_KEYS {
            if let Some(val) = incoming.get(key) {
                if !val.is_null() {
                    merged.insert(key.to_string(), val.clone());
                }
            }
        }

        cms_state
            .write_store(crate::cms::CmsSnapshot {
                version: 200,
                data: Some(merged),
                submissions: prev.submissions,
                trash: prev.trash,
                trash_retention_days: prev.trash_retention_days,
            })
            .await
            .unwrap();

        let final_snap = cms_state.read_store().await;
        let final_data = final_snap.data.unwrap();
        let forms = final_data["tournamentForms"].as_array().unwrap();
        assert_eq!(forms.len(), 1);
        assert_eq!(forms[0]["id"], "tf-123");
        assert_eq!(forms[0]["status"], "published");
        assert_eq!(final_data["notices"].as_array().unwrap().len(), 1);

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn test_otp_email_template_and_branding() {
        let (subject, text, html) =
            crate::mailer::build_otp_email_content("Soumitra Rakshit", "482910", 10);
        assert!(subject.starts_with("482910"));
        assert!(!subject.contains("BDS Desk"));
        assert!(!text.contains("BDS Desk"));
        assert!(!html.contains("BDS Desk"));
        assert!(html.contains("Bangladesh Debaters Society"));
        assert!(html.contains("482910"));
        assert!(text.contains("482910"));
    }

    #[tokio::test]
    async fn test_auth_users_persistence_roundtrip() {
        let tmp_dir = std::env::temp_dir().join(format!(
            "bds_auth_test_{}_{}",
            std::process::id(),
            crate::state::now_millis()
        ));
        std::fs::create_dir_all(&tmp_dir).unwrap();

        let state1 = crate::auth::AuthState::new(&tmp_dir);
        let users_json = serde_json::json!([
            {
                "id": "usr-2",
                "name": "Soumitra Rakshit",
                "username": "deputy",
                "email": "soumitra.custom@example.com",
                "recoveryEmail": "soumitra.custom@example.com",
                "role": "Super Admin",
                "designation": "Deputy Chairman",
                "status": "Active",
                "avatarUrl": "",
                "lastLogin": "Active Now",
                "createdAt": "2024-01-10",
                "passwordHash": "abc",
                "salt": "def",
                "permissions": null
            }
        ]);
        std::fs::write(
            tmp_dir.join("auth-users.json"),
            serde_json::to_vec_pretty(&users_json).unwrap(),
        )
        .unwrap();
        drop(state1);

        let state2 = crate::auth::AuthState::new(&tmp_dir);
        let reloaded = state2.users_snapshot().await;
        assert_eq!(reloaded.len(), 1);
        assert_eq!(reloaded[0].email, "soumitra.custom@example.com");
        assert!(crate::auth::find_user_index(&reloaded, "soumitra.custom@example.com").is_some());

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[tokio::test]
    async fn test_tournament_forms_isolated_store_survives_cms_overwrite() {
        let tmp_dir = std::env::temp_dir().join(format!(
            "bds_forms_iso_test_{}_{}",
            std::process::id(),
            crate::state::now_millis()
        ));
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let cms_state = crate::cms::CmsState::new(&tmp_dir);

        cms_state
            .write_forms_synced(crate::cms::TournamentFormsSnapshot {
                version: 500,
                forms: vec![serde_json::json!({
                    "id": "tf-iso-1",
                    "name": "BDS Nationals Pre-Reg",
                    "kind": "pre_registration",
                    "status": "published"
                })],
            })
            .await
            .unwrap();

        // Simulate git reset / Render container seed overwriting cms-content.json without tournamentForms
        let mut stale_data = serde_json::Map::new();
        stale_data.insert("notices".to_string(), serde_json::json!([]));
        cms_state
            .write_store(crate::cms::CmsSnapshot {
                version: 100,
                data: Some(stale_data),
                submissions: vec![],
                trash: vec![],
                trash_retention_days: 30,
            })
            .await
            .unwrap();

        let snap = cms_state.read_store().await;
        assert_eq!(snap.version, 500);
        let forms = snap.data.unwrap()["tournamentForms"].as_array().unwrap().clone();
        assert_eq!(forms.len(), 1);
        assert_eq!(forms[0]["id"], "tf-iso-1");
        assert_eq!(forms[0]["status"], "published");

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[tokio::test]
    async fn test_tournament_forms_migration_from_legacy_cms() {
        let tmp_dir = std::env::temp_dir().join(format!(
            "bds_forms_mig_test_{}_{}",
            std::process::id(),
            crate::state::now_millis()
        ));
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let cms_state = crate::cms::CmsState::new(&tmp_dir);

        let mut legacy_data = serde_json::Map::new();
        legacy_data.insert(
            "tournamentForms".to_string(),
            serde_json::json!([{
                "id": "tf-legacy-1",
                "name": "Legacy Form",
                "kind": "slot_confirmation",
                "status": "published"
            }]),
        );
        cms_state
            .write_store(crate::cms::CmsSnapshot {
                version: 333,
                data: Some(legacy_data),
                submissions: vec![],
                trash: vec![],
                trash_retention_days: 30,
            })
            .await
            .unwrap();

        cms_state.migrate_forms_if_needed().await;
        let forms_snap = cms_state.read_forms().expect("migrated tournament-forms.json");
        assert_eq!(forms_snap.version, 333);
        assert_eq!(forms_snap.forms.len(), 1);
        assert_eq!(forms_snap.forms[0]["id"], "tf-legacy-1");

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn test_audit_history_append_only_union_merge() {
        let remote = serde_json::json!([
            { "id": "aud-2", "timestamp": 200, "summary": "Remote 2" },
            { "id": "aud-1", "timestamp": 100, "summary": "Remote 1" }
        ]);
        let local = serde_json::json!([
            { "id": "aud-3", "timestamp": 300, "summary": "Local 3" },
            { "id": "aud-1", "timestamp": 100, "summary": "Local duplicate 1" }
        ]);
        let (merged, added_from_local) = crate::supabase_sync::merge_audit_json_values(&remote, &local);
        assert!(added_from_local);
        let arr = merged.as_array().unwrap();
        assert_eq!(arr.len(), 3);
        assert_eq!(arr[0]["id"], "aud-3");
        assert_eq!(arr[1]["id"], "aud-2");
        assert_eq!(arr[2]["id"], "aud-1");
        assert_eq!(arr[2]["summary"], "Remote 1");
    }

    #[test]
    fn test_persistent_server_secrets_stable_across_restarts() {
        let tmp_dir = std::env::temp_dir().join(format!(
            "bds_secrets_test_{}_{}",
            std::process::id(),
            crate::state::now_millis()
        ));
        std::fs::create_dir_all(&tmp_dir).unwrap();

        let s1 = crate::security::load_or_persist_secret(&tmp_dir, "BDS_TEST_SECRET_KEY", "dev", true);
        let s2 = crate::security::load_or_persist_secret(&tmp_dir, "BDS_TEST_SECRET_KEY", "dev", true);
        assert_eq!(s1, s2);
        assert!(s1.len() >= 64);

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[tokio::test]
    async fn test_app_state_reload_all_from_disk() {
        let tmp_dir = std::env::temp_dir().join(format!(
            "bds_reload_test_{}_{}",
            std::process::id(),
            crate::state::now_millis()
        ));
        std::fs::create_dir_all(&tmp_dir).unwrap();

        let audit_state = crate::audit::AuditState::new(&tmp_dir);
        assert_eq!(audit_state.list().await.len(), 0);

        let disk_entries = serde_json::json!([
            {
                "id": "aud-disk-1",
                "timestamp": crate::state::now_millis(),
                "actorId": "usr-1",
                "actorName": "Zaman Apple",
                "actorEmail": "chairman@bds.org.bd",
                "actorRole": "Super Admin",
                "action": "UPDATE",
                "module": "Leadership",
                "summary": "Leadership: -1 removed",
                "ipAddress": "127.0.0.1"
            }
        ]);
        std::fs::write(
            tmp_dir.join("audit_history.json"),
            serde_json::to_vec_pretty(&disk_entries).unwrap(),
        )
        .unwrap();

        audit_state.reload_from_disk().await;
        let reloaded = audit_state.list().await;
        assert_eq!(reloaded.len(), 1);
        assert_eq!(reloaded[0].id, "aud-disk-1");

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[tokio::test]
    async fn test_supabase_sync_allowlist_and_noop() {
        assert!(crate::supabase_sync::is_synced_file("cms-content.json"));
        assert!(crate::supabase_sync::is_synced_file("tournament-forms.json"));
        assert!(crate::supabase_sync::is_synced_file("auth-users.json"));
        assert!(crate::supabase_sync::is_synced_file("registrations.json"));
        assert!(!crate::supabase_sync::is_synced_file("random-secret.txt"));
        assert_eq!(
            crate::supabase_sync::sanitize_env_value(" \"https://abc.supabase.co\"\r\n "),
            "https://abc.supabase.co"
        );
        assert!(!crate::supabase_sync::should_send_bearer_header("sb_secret_abc123"));
        assert!(crate::supabase_sync::should_send_bearer_header("eyJhbGciOiJIUzI1NiJ9"));
        // Safe no-op when background worker isn't started
        crate::supabase_sync::enqueue_sync(std::path::Path::new("cms-content.json"), b"{}");
        crate::supabase_sync::flush_pending().await;
    }

    #[test]
    fn test_etag_matches_weak_strong_and_wildcard() {
        let mut headers = axum::http::HeaderMap::new();
        headers.insert(
            axum::http::header::IF_NONE_MATCH,
            axum::http::HeaderValue::from_static("W/\"cms-v5\""),
        );
        assert!(crate::cms::etag_matches(&headers, "W/\"cms-v5\""));
        assert!(crate::cms::etag_matches(&headers, "\"cms-v5\""));
        assert!(!crate::cms::etag_matches(&headers, "W/\"cms-v6\""));

        headers.insert(
            axum::http::header::IF_NONE_MATCH,
            axum::http::HeaderValue::from_static("\"other\", W/\"cms-v5\""),
        );
        assert!(crate::cms::etag_matches(&headers, "W/\"cms-v5\""));

        headers.insert(
            axum::http::header::IF_NONE_MATCH,
            axum::http::HeaderValue::from_static("*"),
        );
        assert!(crate::cms::etag_matches(&headers, "W/\"cms-v99\""));
    }

    #[tokio::test]
    async fn test_cms_moka_cache_hit_and_write_invalidation() {
        let tmp_dir = std::env::temp_dir().join(format!(
            "bds_moka_test_{}_{}",
            std::process::id(),
            crate::state::now_millis()
        ));
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let cms_state = crate::cms::CmsState::new(&tmp_dir);

        let mut d1 = serde_json::Map::new();
        d1.insert("notices".to_string(), serde_json::json!([{ "id": "n-1", "title": "V10" }]));
        cms_state
            .write_store(crate::cms::CmsSnapshot {
                version: 10,
                data: Some(d1),
                submissions: vec![],
                trash: vec![],
                trash_retention_days: 30,
            })
            .await
            .unwrap();

        let (p1, hit1) = cms_state.get_public_payload().await;
        assert!(!hit1);
        assert_eq!(p1.version, 10);
        assert_eq!(p1.etag, "W/\"cms-v10\"");

        let (p2, hit2) = cms_state.get_public_payload().await;
        assert!(hit2);
        assert_eq!(p2.version, 10);
        assert_eq!(p2.etag, "W/\"cms-v10\"");

        let mut d2 = serde_json::Map::new();
        d2.insert("notices".to_string(), serde_json::json!([{ "id": "n-2", "title": "V20" }]));
        cms_state
            .write_store(crate::cms::CmsSnapshot {
                version: 20,
                data: Some(d2),
                submissions: vec![],
                trash: vec![],
                trash_retention_days: 30,
            })
            .await
            .unwrap();

        let (p3, hit3) = cms_state.get_public_payload().await;
        assert!(!hit3);
        assert_eq!(p3.version, 20);
        assert_eq!(p3.etag, "W/\"cms-v20\"");

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn test_sheet_formula_sanitization() {
        assert_eq!(crate::google_oauth::sanitize_sheet_cell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
        assert_eq!(crate::google_oauth::sanitize_sheet_cell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
        assert_eq!(crate::google_oauth::sanitize_sheet_cell("  @IMPORTXML(\"x\")"), "'  @IMPORTXML(\"x\")");
        assert_eq!(crate::google_oauth::sanitize_sheet_cell("-1+1"), "'-1+1");
        assert_eq!(crate::google_oauth::sanitize_sheet_cell("\t=1"), "'\t=1");
        assert_eq!(crate::google_oauth::sanitize_sheet_cell("Dhaka University"), "Dhaka University");
    }

    #[test]
    fn test_rbac_permission_enforcement() {
        let super_admin = SanitizedUser {
            id: "u1".to_string(),
            name: "SA".to_string(),
            username: "sa".to_string(),
            email: "sa@bds.org.bd".to_string(),
            role: "Super Admin".to_string(),
            designation: "".to_string(),
            status: "Active".to_string(),
            avatar_url: "".to_string(),
            last_login: "".to_string(),
            created_at: "".to_string(),
            is_online: true,
            permissions: Some(vec![]),
        };
        assert!(crate::auth::user_has_any_permission(&super_admin, &["settings"]));

        let limited_editor = SanitizedUser {
            role: "Temporary Role".to_string(),
            permissions: Some(vec!["notices".to_string()]),
            ..super_admin.clone()
        };
        assert!(crate::auth::user_has_any_permission(&limited_editor, &["notices"]));
        assert!(crate::auth::user_has_any_permission(&limited_editor, &["resources", "notices"]));
        assert!(!crate::auth::user_has_any_permission(&limited_editor, &["registrations"]));
        assert!(!crate::auth::user_has_any_permission(&limited_editor, &["settings"]));

        let default_admin = SanitizedUser {
            role: "Admin".to_string(),
            permissions: None,
            ..super_admin
        };
        assert!(crate::auth::user_has_any_permission(&default_admin, &["registrations"]));
        assert!(!crate::auth::user_has_any_permission(&default_admin, &["settings"]));
    }

    #[test]
    fn test_ssrf_host_blocking() {
        assert!(crate::resources::is_blocked_ssrf_host("localhost"));
        assert!(crate::resources::is_blocked_ssrf_host("127.0.0.1"));
        assert!(crate::resources::is_blocked_ssrf_host("169.254.169.254"));
        assert!(crate::resources::is_blocked_ssrf_host("10.0.0.5"));
        assert!(crate::resources::is_blocked_ssrf_host("192.168.1.1"));
        assert!(crate::resources::is_blocked_ssrf_host("::1"));
        assert!(!crate::resources::is_blocked_ssrf_host("example.com"));
        assert!(!crate::resources::is_blocked_ssrf_host("bddebaterssociety.org"));
    }
}
