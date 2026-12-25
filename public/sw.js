// Bangladesh Debaters Society (BDS) — Layer 3 Service Worker Cache
const STATIC_CACHE = "bds-static-v12";
const MEDIA_CACHE = "bds-media-v2";
const ACTIVE_CACHES = new Set([STATIC_CACHE, MEDIA_CACHE]);

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      await Promise.all(keys.slice(0, keys.length - maxEntries).map((k) => cache.delete(k)));
    }
  } catch {}
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Navigations are never intercepted, so navigation preload must stay OFF
      // (an unconsumed preload response can stall mobile Chrome navigations).
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.disable().catch(() => {});
      }
      const keys = await caches.keys();
      await Promise.all(
        keys.map((k) => {
          if (k.startsWith("bds-") && !ACTIVE_CACHES.has(k)) {
            return caches.delete(k);
          }
          return Promise.resolve(false);
        })
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "INVALIDATE_CMS") {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys.filter((k) => k.startsWith("bds-rsc-")).map((k) => caches.delete(k))
          )
        )
        .catch(() => {})
    );
    return;
  } else if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isAdminHost(hostname) {
  const h = (hostname || "").toLowerCase();
  return (
    h.startsWith("desk.") ||
    h.startsWith("admin.") ||
    h.startsWith("executive.") ||
    h.includes("-desk.") ||
    h.includes("-admin.")
  );
}

function isLocalDevHost(hostname) {
  const h = (hostname || "").toLowerCase();
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "::1" ||
    h.startsWith("192.168.") ||
    h.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    h.endsWith(".local")
  );
}

function isImmutableBrandAsset(pathname) {
  return (
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/data/") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/bds-logo") ||
    pathname.startsWith("/images/bds-logo") ||
    pathname === "/images/grain-tile.png" ||
    pathname.startsWith("/apple-touch-icon") ||
    pathname === "/icon.png"
  );
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok && response.type === "basic") {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function staleWhileRevalidate(request, cacheName, event) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok && response.type === "basic") {
        cache.put(request, response.clone()).catch(() => {});
        if (cacheName === MEDIA_CACHE) trimCache(MEDIA_CACHE, 140);
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const fresh = await networkPromise;
  return fresh || fetch(request);
}

function offlineFallbackResponse() {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Offline — BDS</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;background:#080E1E;color:#f6fafc;text-align:center;padding:24px}button{margin-top:16px;padding:10px 20px;border-radius:999px;border:0;background:#4374DA;color:#fff;font-weight:600;cursor:pointer}</style></head><body><div><h2>You are offline</h2><p>Please check your internet connection and try again.</p><button onclick="location.reload()">Reload</button></div></body></html>`;
  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (!request || request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (url.origin !== self.location.origin) return;

  const { pathname, hostname } = url;

  // Network-first navigation handler with offline fallback (required by Chromium/Brave for standalone WebAPK)
  if (!isLocalDevHost(hostname) && request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => offlineFallbackResponse()));
    return;
  }

  // Strict security & dev HMR bypasses
  if (isAdminHost(hostname)) return;
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/desk") ||
    pathname.startsWith("/admin-cloaked") ||
    pathname === "/sw.js"
  ) {
    return;
  }

  // Never intercept Next.js dev HMR or local _next chunks during localhost development
  if (
    pathname.startsWith("/_next/webpack-hmr") ||
    pathname.startsWith("/__nextjs") ||
    pathname.startsWith("/_next/static/development") ||
    pathname.startsWith("/_next/static/chunks/webpack")
  ) {
    return;
  }

  if (pathname.startsWith("/_next/static/")) {
    if (isLocalDevHost(hostname)) return;
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  if (isImmutableBrandAsset(pathname)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  if (
    pathname.startsWith("/images/") ||
    pathname.startsWith("/uploads/") ||
    pathname.startsWith("/media/") ||
    pathname.startsWith("/_next/image")
  ) {
    event.respondWith(staleWhileRevalidate(request, MEDIA_CACHE, event));
    return;
  }

  // Never intercept or cache /api/* requests
  if (pathname.startsWith("/api/")) {
    return;
  }

  // Never cache Next.js App Router RSC payloads in the Service Worker:
  // stale cross-deploy RSC payloads contain old chunk hashes and stall client-side
  // route transitions (address bar updates while the old page stays on screen).
  // Next.js's in-memory Router Cache handles build-scoped RSC caching safely.
  if (request.headers.get("RSC") === "1") {
    return;
  }
});
