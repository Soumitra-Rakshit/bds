import type { Metadata } from "next";
import Link from "next/link";
import LiquidInkHeading from "@/components/LiquidInkHeading";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Bangladesh Debaters Society (BDS) collects, uses, and protects information submitted through bddebaterssociety.org.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-24 pb-20 sm:pt-28">
      <div className="mb-10 border-b border-slate-200 dark:border-white/10 pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-400 mb-3">
          Institutional Policy
        </p>
        <LiquidInkHeading
          as="h1"
          text="Privacy Policy"
          className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white"
        />
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Bangladesh Debaters Society (BDS) · Effective December 2026
        </p>
      </div>

      <article className="space-y-8 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            1. Overview
          </h2>
          <p>
            Bangladesh Debaters Society (BDS) respects your privacy. This policy explains what
            information we collect when you visit{" "}
            <strong className="text-slate-900 dark:text-white">bddebaterssociety.org</strong>,
            pre-register for BDS Tournaments, submit external circuit listings, or contact our
            executive desk.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            2. Information We Collect
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong className="text-slate-900 dark:text-white">Public Browsing:</strong> No user
              account is required to browse the website, notices, leadership records, or tournament
              directories.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">
                Forms &amp; Registrations:
              </strong>{" "}
              When you submit a contact inquiry, tournament listing, or team pre-registration, we
              collect only the details you voluntarily provide (such as name, institution, email
              address, phone number, and competition category).
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Security &amp; Abuse Data:</strong>{" "}
              Basic request metadata and anti-bot verification signals (such as Cloudflare
              Turnstile) may be processed to prevent spam and protect platform availability.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            3. How We Use Information
          </h2>
          <p>
            We use submitted information strictly to coordinate BDS Tournaments, review external
            tournament submissions, respond to inquiries, communicate official notices, and
            safeguard the platform. We do not sell or rent personal information to third parties.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            4. Google API &amp; Google Sheets Integration (Admin Desk Only)
          </h2>
          <p>
            Authorized BDS administrators may optionally connect a Google account via OAuth 2.0 on
            the private admin portal solely to export or synchronize tournament registration forms
            with Google Sheets owned by BDS. BDS does not access public visitors&apos; Google
            accounts, does not share Google user data with third parties, and restricts access to
            authorized executive administrators only. Our use of information received from Google APIs
            adheres to the{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-slate-400 underline-offset-2 hover:text-slate-900 dark:hover:text-white"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            5. Data Security &amp; Retention
          </h2>
          <p>
            Administrative access is protected by authenticated sessions and server-side access
            controls. We retain registration and inquiry records only as long as reasonably
            necessary for tournament operations, institutional recordkeeping, and dispute
            resolution.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            6. Your Requests &amp; Contact
          </h2>
          <p>
            To request correction or deletion of information you submitted through BDS forms, email
            us at{" "}
            <a
              href="mailto:bddebaterssociety@gmail.com"
              className="font-medium underline decoration-slate-400 underline-offset-2 hover:text-slate-900 dark:hover:text-white"
            >
              bddebaterssociety@gmail.com
            </a>{" "}
            or visit our{" "}
            <Link
              href="/contact"
              className="font-medium underline decoration-slate-400 underline-offset-2 hover:text-slate-900 dark:hover:text-white"
            >
              Contact page
            </Link>
            .
          </p>
        </section>

        <section className="pt-4 border-t border-slate-200 dark:border-white/10 text-sm text-slate-600 dark:text-slate-400">
          See also our{" "}
          <Link
            href="/terms"
            className="font-medium underline decoration-slate-400 underline-offset-2 hover:text-slate-900 dark:hover:text-white"
          >
            Terms of Service
          </Link>
          .
        </section>
      </article>
    </main>
  );
}
