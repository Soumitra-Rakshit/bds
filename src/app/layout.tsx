import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import ClientLayout from "@/components/ClientLayout";
import SecurityGuard from "@/components/SecurityGuard";
import { PortalProvider } from "@/context/PortalContext";
import { CMSProvider } from "@/context/CMSContext";
import {
  VERIFIED_ORG,
  absoluteUrl,
  buildOrganizationJsonLd,
  getPublishedCmsSnapshot,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";

// Self-hosted offline-first fonts (Zero external Google Fonts requests)
const inter = localFont({
  src: [
    {
      path: "../fonts/Inter-Variable.woff2",
      weight: "100 900",
      style: "normal",
    },
  ],
  variable: "--font-inter",
  display: "swap",
  preload: true,
  adjustFontFallback: "Arial",
});

const lora = localFont({
  src: [
    {
      path: "../fonts/Lora-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/Lora-600.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../fonts/Lora-700.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../fonts/Lora-400-Italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-lora",
  display: "swap",
  preload: true,
  adjustFontFallback: "Times New Roman",
});

const kalpurush = localFont({
  src: [
    {
      path: "../fonts/kalpurush.ttf",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-kalpurush",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

const notoSerifBengali = localFont({
  src: [
    {
      path: "../fonts/NotoSerifBengali-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/NotoSerifBengali-600.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../fonts/NotoSerifBengali-700.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-noto-bengali",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#080E1E" },
  ],
};

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl("/");
  const cms = await getPublishedCmsSnapshot();
  const sloganBn = cms.brand?.sloganBn || VERIFIED_ORG.sloganBn;
  const titleDefault = `${VERIFIED_ORG.name} | ${sloganBn}`;
  const description =
    "Official digital platform of the Bangladesh Debaters Society (BDS) — tournaments, national circuit calendar, official notices, and debate resources. Debate Open For All.";

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: titleDefault,
      template: `%s | ${VERIFIED_ORG.name}`,
    },
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    manifest: "/manifest.json",
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: "BDS",
    },
    formatDetection: {
      telephone: false,
    },
    icons: {
      icon: [
        {
          url: "/favicon-light-32x32.png?v=4",
          sizes: "32x32",
          type: "image/png",
          media: "(prefers-color-scheme: light)",
        },
        {
          url: "/favicon-light.png?v=4",
          sizes: "192x192",
          type: "image/png",
          media: "(prefers-color-scheme: light)",
        },
        {
          url: "/favicon-dark-32x32.png?v=4",
          sizes: "32x32",
          type: "image/png",
          media: "(prefers-color-scheme: dark)",
        },
        {
          url: "/favicon-dark.png?v=4",
          sizes: "192x192",
          type: "image/png",
          media: "(prefers-color-scheme: dark)",
        },
        {
          url: "/favicon.ico?v=4",
          sizes: "any",
        },
      ],
      shortcut: "/favicon-light-32x32.png?v=4",
      apple: [
        { url: "/apple-touch-icon.png?v=4", sizes: "180x180", type: "image/png" },
      ],
    },
    openGraph: {
      title: titleDefault,
      description,
      url: canonicalUrl,
      siteName: VERIFIED_ORG.name,
      locale: "en_US",
      alternateLocale: ["bn_BD"],
      type: "website",
      images: [
        {
          url: "/og-image.jpg",
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: `${VERIFIED_ORG.name} — ${VERIFIED_ORG.sloganEn}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: titleDefault,
      description:
        "Official digital platform of the Bangladesh Debaters Society (BDS) — tournaments, national circuit calendar, official notices, and debate resources.",
      images: ["/og-image.jpg"],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cms = await getPublishedCmsSnapshot();
  const firstDesktopHeroSrc =
    cms.heroMemories?.[0]?.src || "/images/memories/memory-01-swadhin-bangla-champion.webp";
  const cutoffDate = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  const initialCircuitTournaments = (cms.circuitTournaments || [])
    .filter((c) => {
      const key = (c.endDate || c.startDate || "").slice(0, 10);
      return !key || key >= cutoffDate;
    })
    .slice(0, 12)
    .map((c) => ({
      ...c,
      description:
        c.description && c.description.length > 240 ? c.description.slice(0, 240) : c.description,
    }));
  return (
    <html lang="en" className="bg-[#f6fafc] dark:bg-[#080E1E]" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          as="image"
          href={firstDesktopHeroSrc}
          media="(min-width: 1024px)"
          fetchPriority="high"
        />
        <style
          dangerouslySetInnerHTML={{
            __html: `html{background-color:#f6fafc;color-scheme:light;}@media(prefers-color-scheme:dark){html:not(.light){background-color:#080E1E;color-scheme:dark;}}html.dark{background-color:#080E1E;color-scheme:dark;}html.light{background-color:#f6fafc;color-scheme:light;}`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("bds-theme");var isDark=t==="dark"?true:t==="light"?false:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.remove(isDark?"light":"dark");document.documentElement.classList.add(isDark?"dark":"light");document.documentElement.style.colorScheme=isDark?"dark":"light";}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${inter.variable} ${lora.variable} ${kalpurush.variable} ${notoSerifBengali.variable} antialiased bg-[#f6fafc] dark:bg-[#080E1E] text-slate-900 dark:text-slate-100 min-h-[100svh]`}>
        <SecurityGuard />
        <CMSProvider
          initialData={{
            brand: cms.brand,
            contact: cms.contact,
            tournaments: cms.tournaments,
            circuitTournaments: initialCircuitTournaments,
            notices: cms.notices,
            resources: cms.resources,
            leadership: cms.leadership,
            leadershipTenures: cms.leadershipTenures,
            leadershipTenurePanels: cms.leadershipTenurePanels,
            heroMemories: cms.heroMemories,
          }}
        >
          <PortalProvider>
            <ClientLayout>{children}</ClientLayout>
          </PortalProvider>
        </CMSProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildOrganizationJsonLd(cms)),
          }}
        />
      </body>
    </html>
  );
}
