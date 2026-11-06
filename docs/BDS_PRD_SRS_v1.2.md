# BANGLADESH DEBATERS SOCIETY
## DIGITAL PLATFORM
### Product Requirements & Software Requirements Specification
**Version 1.2 | Prepared 7 November 2026 | Status: Draft for stakeholder review**  
*A database-driven public website, event-management platform, tournament directory and private administration system.*

---

## Document Control
| Field | Value |
|---|---|
| Product | BDS Digital Platform |
| Organization | Bangladesh Debaters Society (BDS) |
| Document set | PRD + SRS + initial technical requirements |
| Version | 1.2 |
| Status | Draft — decisions captured from discovery; final approval required from BDS |
| Primary implementation tool | Google Antigravity (AI-assisted development environment) |
| Proposed stack | Next.js, TypeScript, Tailwind CSS, Motion, Supabase, Vercel, GitHub |

---

## Decision Status Convention
| Label | Meaning |
|---|---|
| CONFIRMED | Explicitly selected by the BDS project owner during requirements discovery. |
| PROPOSED | Recommended technical or product approach; subject to review. |
| TBD | Information BDS must supply or approve before production. |

---

## 1. Product Vision and Objectives
Build a modern, bilingual, fast, secure and maintainable digital platform for Bangladesh Debaters Society. The platform will provide a public-facing organizational website and a private administration system. It will support BDS-organized events, external debate tournament listings, registrations, manual payment verification, organizational records, tournament results and historical archives.

- Provide one reliable public source for BDS information, events, notices, leadership, alumni and debate-community tournament listings.
- Allow authorized BDS personnel to manage routine content without editing source code or redeploying the application.
- Support different event formats and registration workflows through configurable forms and event-level settings.
- Preserve organizational history across executive tenures.
- Protect participant and administrative data through server-side authorization and database-level access controls.
- Deliver a polished bilingual institutional editorial interface, enhanced by a restrained liquid-glass visual language and strong mobile usability.

---

## 2. Product Scope

### 2.1 In Scope
- Public bilingual website: homepage, About, events, tournament directory, notices, executive panel, alumni, results/archive, resources/documents and contact.
- Private admin dashboard with hybrid role-based administration and configurable publishing permissions.
- CMS for homepage sections, events, notices, executives, alumni, media, documents and site settings.
- BDS event creation and management, configurable forms, guest registration, team/individual registration, selection, slots, waitlists and manual payments.
- External tournament directory with administrator-created listings and public submissions requiring moderation.
- BDS and verified external tournament results publication.
- Configurable public participant/team directory per event.
- Configurable email and WhatsApp participant notifications, subject to provider setup and consent.
- Audit logs, analytics, SEO, backups, monitoring and deployment documentation.

### 2.2 Out of Scope for Initial Release
- Participant accounts or participant login portal (explicitly excluded).
- Automated payment gateway processing (manual verification only).
- A full debate tabulation system, live tab, adjudicator allocation engine or tournament draw generator unless separately approved.
- Native Android/iOS applications.
- Automatic scraping of external tournament announcements or results.
- Unmoderated public publishing of external tournament submissions or external results.

### 2.3 Future-Compatible Extensions
- Payment gateway integration.
- Debate tabulation and live results integrations.
- Additional messaging channels.
- Public member accounts, if BDS later changes the no-participant-account policy.

---

## 3. Users, Roles and Access Model

| User Type / Role | Purpose and Access |
|---|---|
| Public visitor | Browse public pages, search, view events/results, submit contact inquiries and external tournament listings. |
| Participant / debater | Register as a guest; no account is required or provided in the initial release. |
| Super Admin | Full platform control, administrator onboarding, role/permission configuration, settings and all modules. |
| Admin | Access to explicitly assigned administrative modules and actions. |
| Event Manager | Create/manage assigned events, forms, registrations and event operations according to permissions. |
| Content Manager | Manage assigned public content such as notices, homepage sections and organizational pages. |
| Registration Manager | Review applications, allocate slots and manage participant records according to permissions. |

**CONFIRMED**: Hybrid administration. One or more designated Super Admins have full control; other administrators receive granular, assigned permissions. The exact number of Super Admins is TBD.

### 3.1 Permission Model
- Use role-based access control (RBAC) with granular permissions. Enforce permissions in server-side operations and database policies; hiding buttons in the UI is not sufficient.
- Separate permissions for create, read, update, delete, submit for approval, approve, publish, unpublish, archive, export and manage permissions.
- Permissions may be assigned by role and, where appropriate, constrained by module or assigned records.
- No public administrator self-registration.
- Administrator onboarding supports both email invitation and Super Admin-initiated manual account creation using secure password setup.
- Every administrator uses an individual account; shared credentials are prohibited.
- Deactivation must revoke access without deleting content created by that administrator.

---

## 4. Public Website Requirements
*(See full PRD text for Section 4.1 through 4.10, including Homepage, About, Events, Directory, Notices, Executives, Alumni, Results, Directory, Resources).*

---

## 5. Event Management & Registration
*(Configurable formats, hybrid form templates, guest registration, selection/slots, manual payment verification).*

---

## 6. Tournament Submission and Moderation
*(Admin entry and moderated public submissions).*

---

## 7. Notifications
*(Email and WhatsApp configurable per event; consent and provider dependency).*

---

## 8. CMS and Administration
*(Database-driven, audit logging, media management, approval workflow).*

---

## 9. Bilingual and Localization
*(Bangla & English, Asia/Dhaka timezone, BDT currency, Noto Sans Bengali & Inter).*

---

## 10. UI/UX and Visual Design Requirements
*(Light editorial + restrained liquid-glass aesthetic; DUDS institutional structure, ShuttleTV liquid glass, WUDC championship ecosystem).*

---

## 11. Proposed Technical Architecture
*(Next.js App Router, TypeScript strict mode, Tailwind CSS, Motion, Supabase PostgreSQL/Auth/Storage, Vercel).*

---

## 12. Logical Data Model & Rules
*(UUID primary keys, explicit FKs, transactional allocations, snapshot versioning, RLS everywhere).*

---

## 13. Security, Privacy & Compliance
*(Admin auth only, least privilege, RLS, no secrets in browser, private storage for receipts).*

---

## 14–20. Performance, SEO, Deployment, QA & Acceptance
*(90+ Lighthouse target, WCAG 2.2 AA, Vitest/Playwright, staged rollouts, backup restoration test).*
