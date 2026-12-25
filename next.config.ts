import type { NextConfig } from "next";
import crypto from "crypto";

const isProd = process.env.NODE_ENV === "production";

const securityHeaders = [
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
        {
          key: "Cross-Origin-Opener-Policy",
          value: "same-origin",
        },
      ]
    : []),
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(self), gyroscope=(self), interest-cohort=()",
  },
  {
    key: "Cross-Origin-Resource-Policy",
    value: "same-origin",
  },
  {
    key: "X-Permitted-Cross-Domain-Policies",
    value: "none",
  },
  {
    key: "Origin-Agent-Cluster",
    value: "?1",
  },
  {
    key: "X-Download-Options",
    value: "noopen",
  },
];

const RUST_BACKEND_URL = process.env.RUST_BACKEND_URL || "http://127.0.0.1:8080";

const SUPABASE_STORAGE_ORIGIN = (() => {
  try {
    const raw = process.env.SUPABASE_URL?.trim();
    if (raw) {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:") return parsed.origin;
    }
  } catch {
    // fall through
  }
  return "https://pkokdiecogabnrwjhjgk.supabase.co";
})();

const renderRemotePattern = (() => {
  try {
    const parsed = new URL(RUST_BACKEND_URL);
    if (parsed.protocol === "https:" && parsed.hostname) {
      return {
        protocol: "https" as const,
        hostname: parsed.hostname,
        pathname: "/uploads/**",
      };
    }
  } catch {
    // ignore invalid URL
  }
  return null;
})();

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.0.170", "192.168.*", "localhost", "127.0.0.1"],
  generateBuildId: async () => process.env.BUILD_ID || crypto.randomBytes(8).toString("hex"),
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  productionBrowserSourceMaps: false,
  httpAgentOptions: {
    keepAlive: true,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },
  experimental: {
    inlineCss: true,
    optimizePackageImports: ["lucide-react", "clsx", "tailwind-merge"],
    staleTimes: {
      dynamic: 600,
      static: 1800,
    },
  },
  turbopack: {
    resolveAlias: {
      "../build/polyfills/polyfill-module": "./src/lib/emptyPolyfill.ts",
      "next/dist/build/polyfills/polyfill-module": "./src/lib/emptyPolyfill.ts",
    },
  },
  images: {
    dangerouslyAllowSVG: false,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85, 90],
    minimumCacheTTL: 31536000,
    deviceSizes: [360, 414, 480, 640, 768, 1024, 1280, 1536],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "pkokdiecogabnrwjhjgk.supabase.co",
        pathname: "/storage/v1/object/public/bds-uploads/**",
      },
      { protocol: "https", hostname: "**.fbcdn.net" },
      { protocol: "https", hostname: "**.fbsbx.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      ...(renderRemotePattern ? [renderRemotePattern] : []),
      { protocol: "https", hostname: "bddebaterssociety.org" },
      { protocol: "https", hostname: "**.bddebaterssociety.org" },
      { protocol: "https", hostname: "bds.org.bd" },
      { protocol: "https", hostname: "**.bds.org.bd" },
    ],
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/media/:path*",
          destination: `${SUPABASE_STORAGE_ORIGIN}/storage/v1/object/public/bds-uploads/:path*`,
        },
        {
          source: "/api/:path((?!revalidate$|notices/download$).*)",
          destination: `${RUST_BACKEND_URL}/api/:path*`,
        },
      ],
      afterFiles: [
        {
          source: "/uploads/:path*",
          destination: `${RUST_BACKEND_URL}/uploads/:path*`,
        },
      ],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/fonts/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      ...(isProd
        ? [
            {
              source: "/_next/static/:path*",
              headers: [
                { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
              ],
            },
          ]
        : []),
      {
        source: "/og-image.jpg",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, stale-while-revalidate=86400" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/:file(bds-logo.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, stale-while-revalidate=86400" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/:file(favicon.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, stale-while-revalidate=86400" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/apple-touch-icon.png",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, stale-while-revalidate=86400" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, stale-while-revalidate=86400" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/data/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/.well-known/:path*",
        headers: [
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/uploads/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, stale-while-revalidate=86400" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Content-Security-Policy", value: "default-src 'none'; sandbox" },
        ],
      },
      {
        source: "/media/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, stale-while-revalidate=86400" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Content-Security-Policy", value: "default-src 'none'; sandbox" },
        ],
      },
      {
        source: "/manifest.json",
        headers: [
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600, must-revalidate" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/api/:path((?!cms$|resources$).*)",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
