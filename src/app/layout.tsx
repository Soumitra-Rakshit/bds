import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";
import ClientLayout from "@/components/ClientLayout";
import SecurityGuard from "@/components/SecurityGuard";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bangladesh Debaters Society | বিতর্ক হোক সবার জন্য উন্মুক্ত",
  description:
    "The constitutional apex debating forum of Bangladesh since 1991 — uniting over 15,000 debaters across 120+ affiliated institutional clubs and 64 districts nationwide.",
  openGraph: {
    title: "Bangladesh Debaters Society",
    description: "বিতর্ক হোক সবার জন্য উন্মুক্ত • Debate Open For All",
    url: "https://bds.org.bd",
    siteName: "Bangladesh Debaters Society",
    locale: "en_BD",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body className={`${inter.variable} ${lora.variable} antialiased bg-slate-50 dark:bg-[#071324] text-slate-900 dark:text-slate-100 min-h-screen transition-colors duration-200`}>
        <SecurityGuard />
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
