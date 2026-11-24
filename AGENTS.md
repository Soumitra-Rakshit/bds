# Bangladesh Debaters Society (BDS) Digital Platform — Agent Directives

## Project Overview
The BDS Digital Platform is a bilingual (Bangla & English) public-facing institutional website, event management engine, external tournament directory, and private administration system for the Bangladesh Debaters Society.

## Confirmed Organizational Facts & Identity (Source: Official Facebook & Media)
- **Official Facebook Page**: [facebook.com/BangladeshDebatersSociety](https://www.facebook.com/BangladeshDebatersSociety)
- **Official Slogan**: **বিতর্ক হোক সবার জন্য উন্মুক্ত** (*Debate Open For All*)
- **Executive Leadership**:
  - **Chairman**: Zaman Apple
  - **Deputy Chairman**: Soumitra Rakshit
- **Signature Tournament**: **BDS Invitationals** (Asian Parliamentary 3v3 with team builder pool drafting across schools, colleges, and open circuits).

## Core Directives & Standards
1. **Source of Truth**: Refer to `docs/BDS_PRD_SRS_v1.2.md` and `docs/BDS_Master_Implementation_Brief.md`. All confirmed requirements are strictly enforced.
2. **Never Fabricate Organizational Facts**: Do not invent committee members, achievements, statistics, official legal text, or mock records as if they were real BDS history. Use explicit `[DEMO / PLACEHOLDER]` indicators during development.
3. **Security & Boundary Enforcement**:
   - Authentication is strictly for administrators.
   - Public browsing and event registration are guest-based (no participant accounts in v1).
   - Zero tolerance for leaked service-role keys or direct exposure of sensitive participant data (phone, email, transaction IDs, payment receipts).
   - Implement Supabase Row Level Security (RLS) on all database tables and validate permissions on the server.
4. **Design Philosophy & DUDS Alignment**:
   - **Institutional Editorial (DUDS-Inspired)**: Homepage is curated, dignified, and editorial — never an endless data dump of every sub-table. Highlights only the current BDS Tournaments spotlight, a compact 2-notice ticker, key verified milestones, and clear gateway links to dedicated sub-pages.
   - **Tournament Terminology & Circuit Categories**:
     - Always use **"BDS Tournaments"** (never "Flagships" or "BDS Flagship Championships").
     - Debating competition divisions are strictly standardized to official circuit categories: **Open**, **IC** (Inter Club), **IS** (Inter School), **ISC** (Inter School & College), and **ISC Open**. Never use informal tiers like "Youth Tier".
     - Registration workflow is phased: always begin with **"Pre-Registration Open"** / **"Pre-Register Team"** (never immediate commercial "Buy/Register" ticket language).
   - **Dedicated Routed Views with Clean Pagination**: BDS Tournaments (`/events`), External Tournaments (`/tournaments`), Notices (`/notices`), Leadership & Tenures (`/leadership`), and Admin Desk (`/admin`).
   - **ShuttleTV Clear Water-Drop Liquid Glass**: True water-drop optical clarity with ultra-low base opacity (20–40%), high backdrop blur (24–28px) & saturation (220–240%), meniscus specular rim bevels, chromatic dispersion fringes along capsule borders, and floating convex water-drop active pills.
   - **Strict Device Separation for Mobile Navigation**: The floating mobile bottom dock island is strictly hidden (`display: none !important`) on PC and desktop viewports (`md:hidden`), rendering exclusively on mobile devices (<= 768px).
   - **ShuttleTV Clear Water-Drop Liquid Glass**: True water-drop optical clarity with low base opacity (20–40%), high backdrop blur (24–28px) & saturation (220–240%), meniscus specular rim bevels, chromatic dispersion fringes along capsule borders, and floating convex water-drop active pills.
   - **Mobile-First & Device Optimization**:
     - No redundant menu icons: since the bottom mobile dock features the 5th tab `Menu`, the top mobile header must NOT display a hamburger menu (clean brand on left, theme & language on right).
     - **Non-Redundant Mobile Menu Drawer**: When the 5th tab `Menu` is opened, the drawer acts as an institutional command hub and gateway for secondary destinations (`About BDS`, `Executive Tenures`, `Resources & Motions`, `Submit Tournament`, `Contact Us`, plus in-drawer Theme/Language toggles and the `Pre-Register Team` CTA). The drawer strictly avoids repeating links already present on the dock (`Home`, `Events`, `Circuit`, `Notices`).
     - Professional monochrome institutional SVG icons (stroke-width 1.8; zero playful multi-colored or cartoonish icons).
     - Touch-friendly tap targets (`min-h-[44px]`) and real pagination controls optimized for smartphones and tablets.
   - **Typography & Theme Ergonomics**:
     - **Bangla Typography**: Standardized on **Kalpurush** and **SutonnyMJ** (with Noto Serif Bengali linotype fallback) for authentic, dignified Bengali publishing.
     - **English Typography**: **Lora** (The Daily Star editorial headline serif) + **Inter** for UI clarity.
     - **Full White/Light Mode & Dark Mode Contrast Optimization**: Zero low-contrast or washed-out icons on light backgrounds. Strict contrast enforcement across all buttons, badges, theme toggles, and mobile docks in both light and dark modes.
   - **Fluid UI Dynamics & Micro-Interactions**:
     - Fluid physical sliding water-drop gliders across desktop navigation and mobile bottom dock with spring easing (cubic-bezier(0.16, 1, 0.3, 1)).
     - Reflow-synchronized smooth view transitions (@keyframes smoothPageFadeIn) for seamless routing.
     - Tactile card hover elevations (-translate-y-1 with balanced ambient shadows) and universal button active tap scales (scale(0.96)).

## Current Progress & Phase State
- **Pre-Implementation Stage**: Inspection complete, DUDS reference analyzed, homepage uncluttered, multi-page routing with real pagination implemented.
- **Design Review Prototype**: **APPROVED by User** (Liquid-glass architecture, non-redundant mobile drawer, desktop nav, and high contrast verified).
- **Content & Copy Architecture Rule**: All copy, organizational narratives, notices, rulebooks, and headlines must be cleanly decoupled into structured content configs and database tables so texts can be modified anytime without touching component designs.
- **Phase 1 (Foundation)**: Ready for Next.js 15+ App Router codebase setup, Supabase database configuration (RLS policies, schema migrations), and Tailwind design system integration.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
