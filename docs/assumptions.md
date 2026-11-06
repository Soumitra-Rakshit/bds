# BDS Digital Platform — Assumptions and Open Items Log

**Version:** 1.0  
**Date:** 7 November 2026  
**Status:** Living document

---

## 1. Blocking vs Non-Blocking Decisions Summary

### 1.1 Blocking Decisions (Require BDS Stakeholder Resolution before Production Release)
1. **Official Brand Identity Assets & Palette**: Official vector logo (.svg), seal/emblem, and approved primary brand color codes (e.g., exact hex code for BDS institutional deep navy and secondary accents).  
   *Current state:* Using standard WCAG-compliant deep institutional navy (`#0B2545`, `#134074`) and neutral off-white surfaces (`#F8F9FA`) as safe placeholders.
2. **Designated Super Admin Accounts**: The identity and email addresses of the initial designated Super Admins who will receive the root credentials during deployment.
3. **Official Production Domain & DNS Ownership**: Target custom domain (e.g. `bds.org.bd` or designated subdomain) and DNS management access.
4. **Official Legal & Privacy Notice Text**: Approved text for participant privacy consent, data retention policy, and disclaimer for external tournament submissions.
5. **Notification Provider Credentials**: Selection and credentials for transactional email provider (e.g. Resend / SendGrid / Postmark) and WhatsApp Business API provider (e.g. Twilio / Meta Cloud API) before notifications can be activated in production.

### 1.2 Non-Blocking Architectural & Implementation Assumptions (Proceeding with Safe Defaults)
1. **Participant Registration Architecture**: Fully guest-based as confirmed. Applications generate cryptographic/alphanumeric reference codes (e.g., `BDS-2026-XXXX`).
2. **Manual Payment Verification**: Participants submit payment method (bKash/Nagad/Rocket/Bank Transfer), transaction ID / TrxID, sender number/account, and optional receipt screenshot. Status remains `PENDING_VERIFICATION` until an authorized Registration/Event Manager reviews it.
3. **Database Architecture & Multi-Tenancy**: Single PostgreSQL database with Supabase RLS. No public participant tables require user authentication; public forms write through validated Server Actions with cryptographic reference tokens.
4. **Bilingual Localization Architecture**: Next.js App Router subpath routing (`/bn/...` and `/en/...`) with cookie/header fallback. Database tables utilize JSONB or dedicated localization rows (`title_en`, `title_bn`, `description_en`, `description_bn`) for content.
5. **Liquid-Glass Visual System**: Built using Tailwind CSS with CSS backdrop-filter (`backdrop-blur-md`, `bg-white/70`, `border-white/20`). Solid fallback classes are systematically provided via modern `@supports not (backdrop-filter: blur(1px))` so clients with reduced transparency or legacy rendering receive clean, opaque off-white cards.
