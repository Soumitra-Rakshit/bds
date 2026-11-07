-- ====================================================================
-- BANGLADESH DEBATERS SOCIETY (BDS) - DATABASE SCHEMA & RLS MIGRATION
-- ====================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TOURNAMENTS (BDS Flagships & Championships)
CREATE TABLE IF NOT EXISTS public.tournaments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Open', 'IC', 'IS', 'ISC', 'ISC Open')),
  format TEXT NOT NULL,
  dates TEXT NOT NULL,
  team_fee TEXT NOT NULL,
  slots_filled INT DEFAULT 0,
  total_slots INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pre-Registration Open',
  is_signature BOOLEAN DEFAULT FALSE,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. CIRCUIT TOURNAMENTS (External Club Tournaments)
CREATE TABLE IF NOT EXISTS public.circuit_tournaments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  organizer TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Open', 'IC', 'IS', 'ISC', 'ISC Open')),
  format TEXT NOT NULL,
  dates TEXT NOT NULL,
  city TEXT NOT NULL,
  contact_email TEXT,
  status TEXT NOT NULL DEFAULT 'Pending Review' CHECK (status IN ('Pending Review', 'Sanctioned', 'Archived')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. NOTICES & CIRCULARS
CREATE TABLE IF NOT EXISTS public.notices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Circular', 'Tournament', 'Adjudication', 'Election')),
  published_date DATE DEFAULT CURRENT_DATE,
  summary TEXT NOT NULL,
  body_text TEXT,
  file_url TEXT,
  is_pinned BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. LEADERSHIP & EXECUTIVE TENURES
CREATE TABLE IF NOT EXISTS public.leadership_tenures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenure_name TEXT NOT NULL, -- e.g., '2025-2026', '1991'
  chairman_name TEXT NOT NULL,
  chairman_institution TEXT,
  deputy_chairman_name TEXT NOT NULL,
  deputy_chairman_institution TEXT,
  adjudication_head TEXT,
  is_current BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. PRE-REGISTRATIONS (Guest-Based Team Registration)
CREATE TABLE IF NOT EXISTS public.pre_registrations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reference_code TEXT UNIQUE NOT NULL,
  tournament_id UUID REFERENCES public.tournaments(id) ON DELETE CASCADE,
  team_name TEXT NOT NULL,
  institution TEXT NOT NULL,
  division TEXT NOT NULL CHECK (division IN ('Open', 'IC', 'IS', 'ISC', 'ISC Open')),
  team_leader_name TEXT NOT NULL,
  leader_email TEXT NOT NULL,
  leader_phone TEXT NOT NULL,
  speaker_2_name TEXT NOT NULL,
  speaker_3_name TEXT NOT NULL,
  adjudicator_name TEXT,
  status TEXT NOT NULL DEFAULT 'Pending Verification' CHECK (status IN ('Pending Verification', 'Confirmed', 'Waitlisted', 'Rejected')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. DYNAMIC SITE CONTENT (Centralized text & copy overrides for Admin Portal)
CREATE TABLE IF NOT EXISTS public.site_content (
  key TEXT PRIMARY KEY,
  content_data JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. OFFICIAL & EDUCATIONAL RESOURCES (Constitution, Guidelines, Official Documents, Motions)
CREATE TABLE IF NOT EXISTS public.resources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'PDF',
  file_url TEXT,
  file_name TEXT,
  description TEXT,
  updated_at TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ====================================================================
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circuit_tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leadership_tenures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pre_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;

-- Public Read Policies
CREATE POLICY "Public can view tournaments" ON public.tournaments FOR SELECT USING (true);
CREATE POLICY "Public can view sanctioned circuit tournaments" ON public.circuit_tournaments FOR SELECT USING (status = 'Sanctioned');
CREATE POLICY "Public can view notices" ON public.notices FOR SELECT USING (true);
CREATE POLICY "Public can view leadership" ON public.leadership_tenures FOR SELECT USING (true);
CREATE POLICY "Public can view site content" ON public.site_content FOR SELECT USING (true);
CREATE POLICY "Public can view resources" ON public.resources FOR SELECT USING (true);

-- Public Guest Registration Submissions (INSERT only, cannot view other teams' sensitive PII)
CREATE POLICY "Guests can submit pre-registrations" ON public.pre_registrations FOR INSERT WITH CHECK (true);

-- Admin-Only Modification Policies (Checked via Supabase Authenticated Role)
CREATE POLICY "Admins have full access to tournaments" ON public.tournaments FOR ALL TO authenticated USING (true);
CREATE POLICY "Admins have full access to circuit tournaments" ON public.circuit_tournaments FOR ALL TO authenticated USING (true);
CREATE POLICY "Admins have full access to notices" ON public.notices FOR ALL TO authenticated USING (true);
CREATE POLICY "Admins have full access to leadership" ON public.leadership_tenures FOR ALL TO authenticated USING (true);
CREATE POLICY "Admins have full access to pre-registrations" ON public.pre_registrations FOR ALL TO authenticated USING (true);
CREATE POLICY "Admins have full access to site content" ON public.site_content FOR ALL TO authenticated USING (true);
CREATE POLICY "Admins have full access to resources" ON public.resources FOR ALL TO authenticated USING (true);
