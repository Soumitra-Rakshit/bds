-- ====================================================================
-- BANGLADESH DEBATERS SOCIETY (BDS) - PERFORMANCE INDEXES
-- ====================================================================
-- Idempotent indexes for faster public reads and admin queries.

CREATE INDEX IF NOT EXISTS idx_pre_registrations_tournament_id
  ON public.pre_registrations (tournament_id);

CREATE INDEX IF NOT EXISTS idx_pre_registrations_status_created_at
  ON public.pre_registrations (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_circuit_tournaments_status
  ON public.circuit_tournaments (status);

CREATE INDEX IF NOT EXISTS idx_notices_pinned_published_date
  ON public.notices (is_pinned DESC, published_date DESC);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_created_at
  ON public.security_audit_logs (created_at DESC);
