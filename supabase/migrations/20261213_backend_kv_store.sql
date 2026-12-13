-- ====================================================================
-- BANGLADESH DEBATERS SOCIETY (BDS) - BACKEND PERSISTENT KV STORE
-- ====================================================================
-- Stores authoritative backend JSON state (CMS content, admin users,
-- registrations, inquiries, audit logs, agent config) so Render
-- container restarts/redeploys never lose live data.
-- Strictly inaccessible to anon/authenticated clients; only the Rust
-- backend accesses this table using SUPABASE_SERVICE_ROLE_KEY.

CREATE TABLE IF NOT EXISTS public.bds_backend_store (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.bds_backend_store ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.bds_backend_store FROM anon, authenticated;
