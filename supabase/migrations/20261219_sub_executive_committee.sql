-- ====================================================================
-- SUB-EXECUTIVE COMMITTEE SCHEMA & RANGPUR REGIONAL COMMITTEE SEED
-- ====================================================================

-- Extend legacy leadership_tenures with optional committee_type & region
ALTER TABLE IF EXISTS public.leadership_tenures
  ADD COLUMN IF NOT EXISTS committee_type TEXT NOT NULL DEFAULT 'executive'
    CHECK (committee_type IN ('executive', 'sub-executive')),
  ADD COLUMN IF NOT EXISTS region TEXT;

-- Normalized committee members registry supporting Executive & Sub-Executive Committees
CREATE TABLE IF NOT EXISTS public.committee_members (
  id TEXT PRIMARY KEY,
  committee_type TEXT NOT NULL DEFAULT 'executive'
    CHECK (committee_type IN ('executive', 'sub-executive')),
  region TEXT,
  term TEXT NOT NULL,
  role TEXT NOT NULL,
  member_name TEXT NOT NULL,
  photo_url TEXT,
  initials TEXT,
  institution TEXT,
  bio TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_committee_members_type_region_term
  ON public.committee_members (committee_type, region, term, sort_order);

ALTER TABLE public.committee_members ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'committee_members' AND policyname = 'Public can view committee members'
  ) THEN
    CREATE POLICY "Public can view committee members"
      ON public.committee_members FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'committee_members' AND policyname = 'Admins have full access to committee members'
  ) THEN
    CREATE POLICY "Admins have full access to committee members"
      ON public.committee_members FOR ALL TO authenticated USING (true);
  END IF;
END $$;

-- Seed Rangpur Regional Committee (Sub-Executive Committee, Term 2026–27)
INSERT INTO public.committee_members (
  id, committee_type, region, term, role, member_name, photo_url, initials, institution, sort_order
) VALUES
  ('rangpur-2026-27-1-munaim-mushfirat', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Strategic Advisor', 'Munaim Mushfirat', '/uploads/munaim-mushfirat.png', 'MM', 'Rangpur Regional Committee, Bangladesh Debaters Society', 1),
  ('rangpur-2026-27-2-faiyaz-ahnaf', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Director, Rangpur Region', 'Faiyaz Ahnaf', '/uploads/faiyaz-ahnaf.png', 'FA', 'Rangpur Regional Committee, Bangladesh Debaters Society', 2),
  ('rangpur-2026-27-3-redowan-hossain-rishad', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Deputy Director', 'Redowan Hossain Rishad', '/uploads/redowan-hossain-rishad.png', 'RR', 'Rangpur Regional Committee, Bangladesh Debaters Society', 3),
  ('rangpur-2026-27-4-anas-mahmud', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Treasurer', 'Anas Mahmud', '/uploads/anas-mahmud.png', 'AM', 'Rangpur Regional Committee, Bangladesh Debaters Society', 4),
  ('rangpur-2026-27-5-pk-progga-roy', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Head of Debate Development', 'P. K. Progga Roy', '/uploads/pk-progga-roy.png', 'PR', 'Rangpur Regional Committee, Bangladesh Debaters Society', 5),
  ('rangpur-2026-27-6-samiul-islam', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Head of Outreach & Partnership', 'Samiul Islam', '/uploads/samiul-islam.png', 'SI', 'Rangpur Regional Committee, Bangladesh Debaters Society', 6),
  ('rangpur-2026-27-7-sadman-saifi', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Head of Training & Capacity Building', 'Sadman Saifi', '/uploads/sadman-saifi.png', 'SS', 'Rangpur Regional Committee, Bangladesh Debaters Society', 7),
  ('rangpur-2026-27-8-mahir-abrar-rahman', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Head of Media & Communications', 'Mahir Abrar Rahman', '/uploads/mahir-abrar-rahman.png', 'MR', 'Rangpur Regional Committee, Bangladesh Debaters Society', 8),
  ('rangpur-2026-27-9-mahfuz-ahmed', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Office Secretary', 'Mahfuz Ahmed', '/uploads/mahfuz-ahmed.png', 'MA', 'Rangpur Regional Committee, Bangladesh Debaters Society', 9),
  ('rangpur-2026-27-10-syeda-mahia-jannat', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Head of Adjudication & Tabulation', 'Syeda Mahia Jannat', '/uploads/syeda-mahia-jannat.png', 'MJ', 'Rangpur Regional Committee, Bangladesh Debaters Society', 10),
  ('rangpur-2026-27-11-faiza-afrin', 'sub-executive', 'Rangpur Regional Committee', '2026–27', 'Head of Membership Affairs', 'Faiza Afrin', '/uploads/faiza-afrin.png', 'FA', 'Rangpur Regional Committee, Bangladesh Debaters Society', 11)
ON CONFLICT (id) DO NOTHING;
