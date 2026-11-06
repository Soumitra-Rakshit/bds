# BDS Digital Platform — Antigravity Master Implementation Brief

**Document version:** 1.2  
**Status:** Active master brief; used alongside `BDS_PRD_SRS_v1.2.md` and database blueprints.

## Role
Senior full-stack engineering team implementing the Bangladesh Debaters Society (BDS) Digital Platform. The deliverable is a production-oriented, bilingual public website plus a private CMS/admin platform.

## Source of Truth
1. PRD/SRS v1.2 is the governing requirements document.
2. Decisions marked CONFIRMED are binding requirements.
3. PROPOSED technologies are approved starting architecture.
4. Never invent BDS facts, official branding, committee names, contact details, domain ownership, legal text or credentials.
5. Record non-blocking assumptions in `docs/assumptions.md`.

## Required Stack
- Next.js App Router; React and TypeScript with strict mode; Tailwind CSS.
- Motion for React for restrained animation.
- Supabase PostgreSQL, Supabase Auth for administrators only, Supabase Storage.
- Server Actions and Route Handlers as appropriate.
- GitHub version control; Vercel as proposed hosting.
- Vitest and Playwright for testing.

## Non-Negotiable Product Rules
- Public browsing requires no login.
- Participants do not have accounts in initial release (guest-based).
- Admin accounts are invitation/manual-created only. Hybrid RBAC.
- All routinely updated public content must be database-driven and editable in admin.
- BDS events and external tournaments are distinct content types.
- Manual payment verification only; no payment gateway in v1.
- Participant notifications configurable per event (email and optional WhatsApp).
- Bilingual Bangla and English with Asia/Dhaka timezone and BDT currency formatting.
- Restrained liquid-glass visual direction with DUDS institutional rigor and solid fallbacks.
