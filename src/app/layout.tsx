import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import ClientLayout from "@/components/ClientLayout";
import SecurityGuard from "@/components/SecurityGuard";
import { PortalProvider } from "@/context/PortalContext";
import { CMSProvider } from "@/context/CMSContext";
import { buildOrganizationJsonLd, getSiteUrl, serializeJsonLd } from "@/lib/seo";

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
  preload: true,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#080E1E" },
  ],
};

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Bangladesh Debaters Society | বিতর্ক হোক সবার জন্য উন্মুক্ত",
    template: "%s | Bangladesh Debaters Society",
  },
  description:
    "Official digital platform of the Bangladesh Debaters Society (BDS) — tournaments, national circuit calendar, official notices, and debate resources. Debate Open For All.",
  alternates: {
    canonical: "/",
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
    title: "Bangladesh Debaters Society | বিতর্ক হোক সবার জন্য উন্মুক্ত",
    description:
      "Official digital platform of the Bangladesh Debaters Society (BDS) — tournaments, national circuit calendar, official notices, and debate resources. Debate Open For All.",
    url: siteUrl,
    siteName: "Bangladesh Debaters Society",
    locale: "en_US",
    alternateLocale: ["bn_BD"],
    type: "website",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "Bangladesh Debaters Society — Debate Open For All",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bangladesh Debaters Society | বিতর্ক হোক সবার জন্য উন্মুক্ত",
    description:
      "Official digital platform of the Bangladesh Debaters Society (BDS) — tournaments, national circuit calendar, official notices, and debate resources.",
    images: ["/og-image.jpg"],
  },
};

export const revalidate = 3600;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="bg-[#f6fafc] dark:bg-[#080E1E]" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <style
          dangerouslySetInnerHTML={{
            __html: `html{background-color:#f6fafc;color-scheme:light;}@media(prefers-color-scheme:dark){html:not(.light){background-color:#080E1E;color-scheme:dark;}}html.dark{background-color:#080E1E;color-scheme:dark;}html.light{background-color:#f6fafc;color-scheme:light;}html.bds-boot-loading::before{content:"";position:fixed;inset:0;z-index:9999;background:#f6fafc;pointer-events:none;}html.dark.bds-boot-loading::before{background:#080E1E;}`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("bds-theme");var isDark=t==="dark"?true:t==="light"?false:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.remove(isDark?"light":"dark");document.documentElement.classList.add(isDark?"dark":"light");document.documentElement.style.colorScheme=isDark?"dark":"light";var p=location.pathname.replace(/\\/$/,"")||"/";if(!p.startsWith("/admin")){var needInit=sessionStorage.getItem("bds_initial_preloader_shown")!=="1"&&(window.innerWidth<1024||p==="/"||p==="/tournaments");var needCal=p==="/tournaments"&&sessionStorage.getItem("bds_calendar_preloader_shown")!=="1";if(needInit||needCal){document.documentElement.classList.add("bds-boot-loading");setTimeout(function(){document.documentElement.classList.remove("bds-boot-loading");},3800);}}}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${inter.variable} ${lora.variable} ${kalpurush.variable} ${notoSerifBengali.variable} antialiased bg-[#f6fafc] dark:bg-[#080E1E] text-slate-900 dark:text-slate-100 min-h-[100svh]`}>
        <SecurityGuard />
        <CMSProvider>
          <PortalProvider>
            <ClientLayout>{children}</ClientLayout>
          </PortalProvider>
        </CMSProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildOrganizationJsonLd()),
          }}
        />
      </body>
    </html>
  );
}
