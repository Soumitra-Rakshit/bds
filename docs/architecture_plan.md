# BDS Digital Platform — Architecture Plan & System Blueprint

**Document Version:** 1.0  
**Date:** 7 November 2026  
**Status:** Under Stakeholder Review  

---

## 1. System Architecture & Route Map

### 1.1 Technical Stack
- **Framework**: Next.js 15+ (App Router) with TypeScript (Strict Mode)
- **Styling & UI**: Tailwind CSS v3/v4, Lucide React, Motion (Framer Motion)
- **Database & Auth**: Supabase PostgreSQL with Row Level Security (RLS), Supabase Auth (Admin Only), Supabase Storage (Public assets bucket + Private payment proofs & internal documents bucket)
- **Testing**: Vitest for unit/integration logic; Playwright for E2E workflows

### 1.2 Route Map Architecture
```
src/app/
├── [locale]/                      # Bilingual root ('bn' | 'en')
│   ├── (public)/                  # Public editorial shell
│   │   ├── page.tsx               # Institutional Homepage (Hero, About, Stats, Events, Notices, Execs, Results)
│   │   ├── about/page.tsx         # Mission, Vision, History, Constitution
│   │   ├── events/
│   │   │   ├── page.tsx           # BDS Event Directory (Upcoming, Ongoing, Archived)
│   │   │   └── [slug]/
│   │   │       ├── page.tsx       # Event Detail (Format, Rules, Schedule, Eligibility)
│   │   │       ├── register/      # Guest Registration Form (Dynamic schema-driven)
│   │   │       └── participants/  # Configurable Public Participant/Team Directory
│   │   ├── tournaments/           # External Tournament Directory
│   │   │   ├── page.tsx           # External Directory with search/filters
│   │   │   └── submit/page.tsx    # Moderated Public Tournament Submission Form
│   │   ├── notices/
│   │   │   ├── page.tsx           # Official Announcements & Circulars
│   │   │   └── [slug]/page.tsx    # Notice Detail with downloadable attachments
│   │   ├── leadership/
│   │   │   ├── page.tsx           # Current Executive Committee
│   │   │   └── tenures/page.tsx   # Historical Tenure Archive (Tenures preserved across terms)
│   │   ├── alumni/page.tsx        # Former Executives & Notable Alumni Directory
│   │   ├── results/
│   │   │   ├── page.tsx           # Championship Results Hub (WUDC/DUDS style)
│   │   │   └── [id]/page.tsx      # Tournament Results Detail (Breaks, Speaker Awards, Motions)
│   │   ├── resources/page.tsx     # Public Guidelines, Debate Formats, Rulebooks
│   │   └── contact/page.tsx       # Official Contacts & Partnership Inquiries
│   └── (auth)/
│       └── admin-login/page.tsx   # Restricted Admin Authentication (MFA optional)
├── admin/                         # Private Admin Portal (Strictly RBAC Protected)
│   ├── layout.tsx                 # Solid high-contrast operational layout
│   ├── page.tsx                   # Overview Dashboard (Metrics, Pending Items, Action Items)
│   ├── events/                    # Event Management & Form Builder
│   │   ├── new/page.tsx           # Event Creator & Template Selector
│   │   └── [id]/
│   │       ├── edit/page.tsx      # Event Config (Capacity, Rules, Dates)
│   │       ├── forms/page.tsx     # Hybrid Form Builder (Versioned Questions)
│   │       ├── registrations/     # Submissions, Team Members, Status Allocations
│   │       └── payments/page.tsx  # Manual Payment Verification Desk (Proof viewer)
│   ├── tournaments/               # External Tournament Moderation Queue
│   ├── content/                   # CMS Modules (Notices, Homepage Sections, Resources)
│   ├── organization/              # Executive Tenures, Profiles, Alumni Roster
│   ├── results/                   # Result Publishing & External Tabulation Links
│   ├── media/                     # Media & Asset Library (Uploads, Alt text, Cropping)
│   ├── audit-logs/                # Immutable System & Security Action Logs
│   └── settings/                  # Global Settings, Roles & Granular Permission Matrix
└── api/                           # Public & Protected Webhooks / Route Handlers
    ├── public/submit-tournament/  # Rate-limited public tournament submission endpoint
    ├── public/register/           # Concurrency-safe slot reservation & guest submission
    └── admin/export/              # Secured CSV/PDF export endpoints
```

---

## 2. Data Flow & Security Boundary

```mermaid
flowchart TD
    subgraph Public_Zone ["Public Untrusted Zone"]
        User["Public Debater / Visitor"]
        User -->|"GET (Bilingual Pages)"| CDN["Vercel CDN / Next.js Edge"]
        User -->|"POST Guest Registration"| ActionReg["Server Action: submitRegistration()"]
        User -->|"POST Tournament Submission"| ActionTourn["Server Action: submitExternalTournament()"]
    end

    subgraph Security_Boundary ["Server Security & Validation Boundary"]
        ActionReg -->|"Zod Schema Validation & Rate Limit"| GuardReg["Slot Allocation Lock & Reference Generator"]
        ActionTourn -->|"Zod Schema Validation & Anti-Spam"| GuardTourn["Pending Moderation Queue"]
        
        Admin["Authorized BDS Administrator"] -->|"Supabase Auth Session"| AdminAction["Server Action / Route Handler"]
        AdminAction -->|"RBAC Permission Guard (requirePermission)"| AuditLogger["Audit Log Service"]
    end

    subgraph Database_Storage ["Supabase PostgreSQL & Storage (RLS Enforced)"]
        GuardReg -->|"Transactional Insert"| DB_Regs[("registrations & payments")]
        GuardTourn -->|"Insert Status=PENDING"| DB_Tourn[("external_tournaments")]
        AuditLogger -->|"Insert Event"| DB_Audit[("audit_logs")]
        AdminAction -->|"Authorized Mutation"| DB_Core[("events, notices, executives, results")]
        
        ProofUpload["Receipt Screenshot Upload"] -->|"Signed URL"| StoragePrivate["Supabase Private Bucket (payment_proofs)"]
        PublicUpload["Event Banners & Posters"] -->|"Public CDN"| StoragePublic["Supabase Public Bucket (media_assets)"]
    end
```

---

## 3. Normalized Database Schema Blueprint

### 3.1 Identity, Roles & Granular Permissions
- `admin_profiles`: `id (uuid, FK auth.users)`, `email`, `full_name`, `avatar_url`, `is_active`, `is_super_admin`, `created_at`, `updated_at`.
- `roles`: `id (uuid)`, `key (text, unique: e.g. 'event_manager', 'content_editor')`, `name_en`, `name_bn`, `description`.
- `permissions`: `id (uuid)`, `module (text: e.g. 'events', 'payments', 'cms')`, `action (text: e.g. 'publish', 'verify_payment', 'manage_roles')`.
- `role_permissions`: `role_id (uuid)`, `permission_id (uuid)`.
- `admin_role_assignments`: `admin_id (uuid)`, `role_id (uuid)`, `assigned_by (uuid)`.

### 3.2 Events, Form Templates & Versioning
- `events`: `id (uuid)`, `slug (text, unique)`, `title_en`, `title_bn`, `description_en`, `description_bn`, `format (enum: 'AP', 'BP', '3v3', '2v2', 'PUBLIC_SPEAKING', 'WORKSHOP', 'CUSTOM')`, `status (enum: 'DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED', 'ARCHIVED')`, `start_date`, `end_date`, `venue_en`, `venue_bn`, `fee_bdt (numeric)`, `capacity_slots (int)`, `waitlist_capacity (int)`, `selection_method (enum: 'MANUAL', 'FCFS', 'HYBRID', 'INVITATION', 'LOTTERY')`, `is_team_event (boolean)`, `team_size_min`, `team_size_max`, `participant_directory_visibility (enum: 'NONE', 'SELECTED_ONLY', 'ALL_CONFIRMED', 'TEAMS_ONLY')`, `public_directory_fields (jsonb)`, `notification_channels (jsonb)`, `poster_url`, `published_at`, `created_at`.
- `registration_templates`: `id (uuid)`, `name`, `type (enum: 'INDIVIDUAL', 'TEAM', 'WORKSHOP', 'INSTITUTIONAL', 'CUSTOM')`, `fields_schema (jsonb)`.
- `event_forms`: `id (uuid)`, `event_id (uuid, FK events)`, `current_version (int)`, `is_open (boolean)`, `created_at`.
- `form_versions`: `id (uuid)`, `event_form_id (uuid)`, `version (int)`, `schema_snapshot (jsonb)`, `published_at`.

### 3.3 Registrations, Teams & Concurrency-Safe Allocations
- `registrations`: `id (uuid)`, `event_id (uuid, FK events)`, `form_version_id (uuid)`, `reference_no (text, unique: e.g. 'BDS-2026-X89K')`, `applicant_name`, `applicant_email`, `applicant_phone`, `institution_name`, `status (enum: 'SUBMITTED', 'UNDER_REVIEW', 'SELECTED', 'WAITLISTED', 'REJECTED', 'WITHDRAWN')`, `answers (jsonb - private answers stored securely)`, `created_at`, `updated_at`.
- `registration_teams`: `id (uuid)`, `registration_id (uuid)`, `team_name`, `institutional_affiliation`.
- `team_members`: `id (uuid)`, `team_id (uuid)`, `member_name`, `member_email`, `member_phone`, `role (enum: 'SPEAKER', 'ADJUDICATOR', 'RESERVE', 'COACH')`, `dietary_or_custom (jsonb)`.
- `event_slot_ledger`: `id (uuid)`, `event_id (uuid)`, `allocated_count (int)`, `waitlist_count (int)`, `version (int for optimistic locking)`.

### 3.4 Manual Payments & Auditing
- `payments`: `id (uuid)`, `registration_id (uuid, FK registrations)`, `event_id (uuid)`, `method (enum: 'BKASH', 'NAGAD', 'ROCKET', 'BANK_TRANSFER')`, `amount_bdt (numeric)`, `transaction_reference (text)`, `sender_account (text)`, `receipt_storage_path (text in private bucket)`, `status (enum: 'PENDING_VERIFICATION', 'VERIFIED', 'REJECTED', 'REFUNDED')`, `verification_notes (text)`, `verified_by (uuid, FK admin_profiles)`, `verified_at (timestamptz)`, `created_at`.
- `payment_verification_logs`: `id (uuid)`, `payment_id (uuid)`, `actor_id (uuid)`, `previous_status`, `new_status`, `notes`, `created_at`.

### 3.5 External Tournaments & Results
- `external_tournaments`: `id (uuid)`, `name`, `organizer`, `contact_person`, `contact_info`, `format`, `language`, `start_date`, `end_date`, `registration_deadline`, `fee_info`, `poster_url`, `registration_link`, `announcement_link`, `is_bds_verified (boolean)`, `status (enum: 'PENDING_MODERATION', 'APPROVED', 'NEEDS_CORRECTION', 'REJECTED', 'COMPLETED', 'ARCHIVED')`, `moderated_by (uuid)`, `moderation_notes (text)`.
- `tournament_results`: `id (uuid)`, `is_bds_event (boolean)`, `event_id (uuid, nullable)`, `external_tournament_id (uuid, nullable)`, `title_en`, `title_bn`, `champions (jsonb)`, `runners_up (jsonb)`, `finalists (jsonb)`, `speaker_awards (jsonb)`, `adjudication_awards (jsonb)`, `tab_archive_url (text)`, `motions (jsonb)`, `is_published (boolean)`, `verified_by (uuid)`.

### 3.6 CMS, Executives, Notices & Documents
- `notices`: `id (uuid)`, `slug`, `title_en`, `title_bn`, `content_en`, `content_bn`, `category (enum: 'GENERAL', 'CIRCULAR', 'TOURNAMENT', 'ACADEMIC', 'PRESS')`, `is_pinned (boolean)`, `status (enum: 'DRAFT', 'PUBLISHED', 'ARCHIVED')`, `attachments (jsonb)`, `published_at`.
- `executive_tenures`: `id (uuid)`, `title_en (e.g. '2025–2026 Executive Committee')`, `title_bn`, `start_year (int)`, `end_year (int)`, `is_current (boolean)`.
- `executive_profiles`: `id (uuid)`, `tenure_id (uuid, FK executive_tenures)`, `full_name_en`, `full_name_bn`, `designation_en`, `designation_bn`, `order_index (int)`, `institution_en`, `bio_en`, `bio_bn`, `avatar_url`, `social_links (jsonb)`.
- `alumni_profiles`: `id (uuid)`, `full_name_en`, `full_name_bn`, `past_designation`, `past_tenure`, `current_affiliation`, `bio_en`, `avatar_url`, `is_featured (boolean)`.
- `documents`: `id (uuid)`, `title_en`, `title_bn`, `category`, `is_public (boolean)`, `file_storage_path (text)`, `download_count (int)`.
- `audit_logs`: `id (uuid)`, `actor_id (uuid)`, `module (text)`, `action (text)`, `entity_id (uuid)`, `entity_type (text)`, `changes (jsonb)`, `ip_address (text)`, `created_at`.

---

## 4. Row Level Security (RLS) Policy Blueprint

| Table | Public Read | Public Insert | Admin Read | Admin Write |
|---|---|---|---|---|
| `events` | Status='PUBLISHED' only | None | All records | Requires `events:write` permission |
| `registrations` | Denied | Allowed via validated action | Authorized managers only | Requires `registrations:manage` |
| `registration_answers` | Denied | Allowed via validated action | Authorized managers only | Requires `registrations:manage` |
| `payments` | Denied (never public) | Allowed (with pending status) | Authorized verifiers only | Requires `payments:verify` |
| `external_tournaments` | Status='APPROVED' only | Allowed (creates PENDING) | All records | Requires `tournaments:moderate` |
| `tournament_results` | Status='PUBLISHED' only | Denied | All records | Requires `results:publish` |
| `notices` | Status='PUBLISHED' only | Denied | All records | Requires `content:publish` |
| `executive_profiles` | All active tenures | Denied | All records | Requires `organization:manage` |
| `audit_logs` | Denied | Denied (server log only) | Super Admins only | Immutable / Read-only |
| `storage.objects` (private) | Denied (Signed URL only) | Allowed for proofs | Authorized admins | Admin only |

---

## 5. Architectural Decision Records (ADRs)

- **ADR-001: Next.js App Router with Server Actions for Mutation Validation**  
  *Context:* Participant registration, payment submission, and tournament listings require server-side rate-limiting and validation before hitting the database.  
  *Decision:* Use typed Server Actions with Zod schemas for all public mutations. Never call Supabase directly from browser client code for mutations.  
  *Status:* Approved.

- **ADR-002: Guest-Only Participant Model with Cryptographic Reference Identifiers**  
  *Context:* Requirement explicitly excludes participant accounts for initial release.  
  *Decision:* Generate high-entropy alphanumeric references (`BDS-YYYY-XXXX`) for each submission. Applicants retrieve status or submit payment references using their reference code and matching email/phone verification.  
  *Status:* Approved.

- **ADR-003: Dual-Mode Liquid-Glass Aesthetic with Guaranteed Solid Fallback**  
  *Context:* Institutional credibility must not be compromised by inaccessible blur or low-contrast surfaces.  
  *Decision:* Implement CSS `@supports not (backdrop-filter: blur(1px))` and `@media (prefers-reduced-transparency: reduce)` fallbacks. Admin dashboards and critical forms use solid 100% opaque surfaces by default.  
  *Status:* Approved.

- **ADR-004: Concurrency-Safe Slot Allocation via PostgreSQL Transactions**  
  *Context:* Popular debate tournaments experience registration surges that could exceed capped slots.  
  *Decision:* Manage slot counts with atomic row locks (`SELECT FOR UPDATE` on `event_slot_ledger`) inside database transactions. Over-capacity submissions are safely diverted to the waitlist queue without race conditions.  
  *Status:* Approved.
