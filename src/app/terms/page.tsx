import type { Metadata } from "next";
import Link from "next/link";
import LiquidInkHeading from "@/components/LiquidInkHeading";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing public access, tournament pre-registrations, and submissions on the Bangladesh Debaters Society (BDS) platform.",
  alternates: { canonical: "/terms" },
};

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-24 pb-20 sm:pt-28">
      <div className="mb-10 border-b border-slate-200 dark:border-white/10 pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-400 mb-3">
          Institutional Policy
        </p>
        <LiquidInkHeading
          as="h1"
          text="Terms of Service"
          className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white"
        />
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Bangladesh Debaters Society (BDS) · Effective December 2026
        </p>
      </div>

      <article className="space-y-8 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            1. Acceptance of Terms
          </h2>
          <p>
            By accessing or using{" "}
            <strong className="text-slate-900 dark:text-white">bddebaterssociety.org</strong>, you
            agree to comply with these Terms of Service and all applicable tournament rules and
            notices published by Bangladesh Debaters Society (BDS).
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            2. Platform Use &amp; Conduct
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Provide accurate and honest information when pre-registering teams, submitting
              external tournaments, or contacting BDS.
            </li>
            <li>
              Do not attempt to disrupt, scrape, exploit, bypass security controls, or gain
              unauthorized access to administrative systems or other participants&apos; submissions.
            </li>
            <li>
              Abusive, defamatory, misleading, or spam submissions may be rejected or removed
              without prior notice.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            3. Tournaments &amp; External Circuit Listings
          </h2>
          <p>
            BDS Tournaments follow their published eligibility, category (Open, IC, IS, ISC, ISC
            Open), and registration procedures. Pre-registration indicates interest and does not
            guarantee a confirmed slot until approved by the organizing committee. External
            tournaments listed in the circuit directory are organized by their respective hosts;
            BDS is not responsible for third-party event logistics or policies.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            4. Institutional Content
          </h2>
          <p>
            Official BDS notices, rulebooks, motion archives, and branding published on this site
            are provided for educational and debate-community reference. Please credit Bangladesh
            Debaters Society when sharing or citing published resources.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white mb-2">
            5. Updates &amp; Contact
          </h2>
          <p>
            BDS may update these terms as the platform evolves. For questions regarding these terms
            or our privacy practices, contact{" "}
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
            href="/privacy"
            className="font-medium underline decoration-slate-400 underline-offset-2 hover:text-slate-900 dark:hover:text-white"
          >
            Privacy Policy
          </Link>
          .
        </section>
      </article>
    </main>
  );
}
