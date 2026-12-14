/* eslint-disable no-restricted-globals */
/**
 * FoodOps Admin PWA Service Worker
 *
 * STRICT OFFLINE SECURITY POLICY:
 * - Caches ONLY explicitly safe static shell resources (HTML fallback, manifest, icons, hashed JS/CSS).
 * - NEVER caches auth tokens, /auth/v1/*, /rest/v1/*, /functions/v1/*, or any third-party API/payment URL.
 * - NEVER caches or queues non-GET requests (order mutations, payments, offers writes are blocked offline).
 */

const CACHE_VERSION = '__PWA_CACHE_VERSION__';
const STATIC_CACHE_NAME = `foodops-admin-static-${CACHE_VERSION}`;

const SAFE_PRECACHE_URLS = [
  '/offline.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

const SENSITIVE_PATH_PATTERNS = [
  '/auth/',
  '/rest/v1/',
  '/functions/v1/',
  '/storage/',
  'supabase',
  'razorpay',
  'cashfree',
  'payu',
  'stripe',
  'token',
  'payment',
  'orders',
];

function isSensitiveRequest(request) {
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return true;
  }
  if (request.headers.has('Authorization') || request.headers.has('apikey')) {
    return true;
  }
  const lower = `${url.pathname}${url.search}`.toLowerCase();
  return SENSITIVE_PATH_PATTERNS.some((pattern) => lower.includes(pattern));
}

function isSafeStaticAsset(request) {
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  if (isSensitiveRequest(request)) return false;

  return (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    SAFE_PRECACHE_URLS.includes(url.pathname)
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE_NAME)
      .then((cache) => cache.addAll(SAFE_PRECACHE_URLS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('foodops-admin-static-') && key !== STATIC_CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept, cache, or queue mutations (order transitions, payments, auth)
  if (request.method !== 'GET') {
    if (!self.navigator.onLine) {
      event.respondWith(
        new Response(
          JSON.stringify({
            error: 'Offline: order, payment, and admin mutations are disabled while offline.',
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      );
    }
    return;
  }

  // Never cache sensitive endpoints or cross-origin APIs
  if (isSensitiveRequest(request)) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // Navigation requests: network-first with safe offline fallback page (never stale private data)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(STATIC_CACHE_NAME);
        const offlinePage = await cache.match('/offline.html');
        return (
          offlinePage ||
          new Response('Offline — reconnect to access FoodOps Admin.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain' },
          })
        );
      })
    );
    return;
  }

  // Safe versioned static assets (JS/CSS bundles, manifest, icons): cache-first
  if (isSafeStaticAsset(request)) {
    event.respondWith(
      caches.open(STATIC_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;

        const networkRes = await fetch(request);
        if (networkRes && networkRes.ok && networkRes.type === 'basic') {
          await cache.put(request, networkRes.clone());
        }
        return networkRes;
      })
    );
  }
});
