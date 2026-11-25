import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import ClientLayout from "@/components/ClientLayout";
import SecurityGuard from "@/components/SecurityGuard";
import { PortalProvider } from "@/context/PortalContext";
import { CMSProvider } from "@/context/CMSContext";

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
  preload: false,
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

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://bds.org.bd"),
  title: {
    default: "Bangladesh Debaters Society | বিতর্ক হোক সবার জন্য উন্মুক্ত",
    template: "%s | Bangladesh Debaters Society",
  },
  description:
    "Where ideas collide, understanding begins. Since 2026, the Bangladesh Debaters Society (BDS) has been building a nationwide culture of critical inquiry, articulate expression, and meaningful discourse.",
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
        url: "/favicon-light-32x32.png",
        sizes: "32x32",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/favicon-light.png",
        sizes: "192x192",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/favicon-dark-32x32.png",
        sizes: "32x32",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/favicon-dark.png",
        sizes: "192x192",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/favicon.ico",
        sizes: "any",
      },
    ],
    shortcut: "/favicon-light-32x32.png",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "Bangladesh Debaters Society",
    description: "বিতর্ক হোক সবার জন্য উন্মুক্ত • Debate Open For All",
    url: "https://bds.org.bd",
    siteName: "Bangladesh Debaters Society",
    locale: "en_BD",
    type: "website",
    images: [
      {
        url: "/bds-logo.png",
        width: 1024,
        height: 1024,
        alt: "Bangladesh Debaters Society (BDS)"
      }
    ]
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light bg-[#f6fafc] dark:bg-[#080E1E]" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head />
      <body className={`${inter.variable} ${lora.variable} ${kalpurush.variable} ${notoSerifBengali.variable} antialiased bg-slate-50 dark:bg-[#071324] text-slate-900 dark:text-slate-100 min-h-screen min-h-[100dvh] transition-colors duration-200`}>
        <SecurityGuard />
        <CMSProvider>
          <PortalProvider>
            <ClientLayout>{children}</ClientLayout>
          </PortalProvider>
        </CMSProvider>
        <script
          type="speculationrules"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              prefetch: [
                {
                  where: {
                    and: [
                      { href_matches: "/*" },
                      { not: { href_matches: "/admin*" } },
                      { not: { href_matches: "/desk*" } },
                      { not: { href_matches: "/api/*" } },
                      { not: { href_matches: "/uploads/*" } },
                    ],
                  },
                  eagerness: "moderate",
                },
              ],
            }),
          }}
        />
      </body>
    </html>
  );
}
