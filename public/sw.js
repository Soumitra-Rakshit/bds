// Bangladesh Debaters Society (BDS) — Layer 3 Service Worker Cache
const STATIC_CACHE = "bds-static-v3";
const MEDIA_CACHE = "bds-media-v1";
const API_CACHE = "bds-api-v1";
const ACTIVE_CACHES = new Set([STATIC_CACHE, MEDIA_CACHE, API_CACHE]);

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
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable().catch(() => {});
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
      (async () => {
        const cache = await caches.open(API_CACHE);
        await cache.delete("/api/cms");
      })()
    );
  } else if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isAdminHost(hostname) {
  const h = (hostname || "").toLowerCase();
  return h.startsWith("desk.") || h.startsWith("admin.") || h.startsWith("executive.");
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
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/bds-logo") ||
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
        if (cacheName === MEDIA_CACHE) trimCache(MEDIA_CACHE, 60);
        else if (cacheName === API_CACHE) trimCache(API_CACHE, 30);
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

  if (pathname.startsWith("/images/") || pathname.startsWith("/uploads/")) {
    event.respondWith(staleWhileRevalidate(request, MEDIA_CACHE, event));
    return;
  }

  // Only cache public GET /api/cms; bypass all other /api/* endpoints
  if (pathname === "/api/cms") {
    event.respondWith(staleWhileRevalidate(request, API_CACHE, event));
    return;
  }
});
