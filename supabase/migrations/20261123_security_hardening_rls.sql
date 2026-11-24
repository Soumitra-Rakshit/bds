-- ====================================================================
-- BANGLADESH DEBATERS SOCIETY (BDS) - SECURITY HARDENING RLS MIGRATION
-- ====================================================================

-- 1. Strict Admin Role Verification Function (checks JWT app_metadata.role)
CREATE OR REPLACE FUNCTION public.is_bds_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'role') IN ('super_admin', 'admin', 'editor'),
    FALSE
  );
$$;

-- 2. Replace overly broad authenticated policies with strict admin-only policies
DROP POLICY IF EXISTS "Admins have full access to tournaments" ON public.tournaments;
CREATE POLICY "Admins have full access to tournaments"
  ON public.tournaments FOR ALL TO authenticated
  USING (public.is_bds_admin())
  WITH CHECK (public.is_bds_admin());

DROP POLICY IF EXISTS "Admins have full access to circuit tournaments" ON public.circuit_tournaments;
CREATE POLICY "Admins have full access to circuit tournaments"
  ON public.circuit_tournaments FOR ALL TO authenticated
  USING (public.is_bds_admin())
  WITH CHECK (public.is_bds_admin());

DROP POLICY IF EXISTS "Admins have full access to notices" ON public.notices;
CREATE POLICY "Admins have full access to notices"
  ON public.notices FOR ALL TO authenticated
  USING (public.is_bds_admin())
  WITH CHECK (public.is_bds_admin());

DROP POLICY IF EXISTS "Admins have full access to leadership" ON public.leadership_tenures;
CREATE POLICY "Admins have full access to leadership"
  ON public.leadership_tenures FOR ALL TO authenticated
  USING (public.is_bds_admin())
  WITH CHECK (public.is_bds_admin());

DROP POLICY IF EXISTS "Admins have full access to pre-registrations" ON public.pre_registrations;
CREATE POLICY "Admins have full access to pre-registrations"
  ON public.pre_registrations FOR ALL TO authenticated
  USING (public.is_bds_admin())
  WITH CHECK (public.is_bds_admin());

DROP POLICY IF EXISTS "Admins have full access to site content" ON public.site_content;
CREATE POLICY "Admins have full access to site content"
  ON public.site_content FOR ALL TO authenticated
  USING (public.is_bds_admin())
  WITH CHECK (public.is_bds_admin());

DROP POLICY IF EXISTS "Admins have full access to resources" ON public.resources;
CREATE POLICY "Admins have full access to resources"
  ON public.resources FOR ALL TO authenticated
  USING (public.is_bds_admin())
  WITH CHECK (public.is_bds_admin());

-- 3. Tighten guest pre-registration INSERT policy
DROP POLICY IF EXISTS "Guests can submit pre-registrations" ON public.pre_registrations;
CREATE POLICY "Guests can submit pre-registrations"
  ON public.pre_registrations FOR INSERT
  WITH CHECK (
    status = 'Pending Verification'
    AND char_length(team_name) BETWEEN 2 AND 120
    AND char_length(leader_email) <= 160
  );

-- 4. Security Audit Logs Table (Admin read-only)
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_type TEXT NOT NULL,
  actor_ip TEXT,
  target_user TEXT,
  status TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view security audit logs" ON public.security_audit_logs;
CREATE POLICY "Admins can view security audit logs"
  ON public.security_audit_logs FOR SELECT TO authenticated
  USING (public.is_bds_admin());
