const CACHE_NAME = 'mse24-routine-v11';
const STATIC_PRECACHE_URLS = [
  '/',
  '/manifest.json',
  '/icon.svg',
  '/favicon.ico',
  '/favicon-16x16.png',
  '/favicon-32x32.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  '/icon-monochrome-192.png',
  '/icon-monochrome-512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          STATIC_PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
          )
        )
      )
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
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
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Strict NetworkOnly for Google Sheets, remote CSV/data feeds, cache-busted requests, and /api/
  // App-level atomic localStorage snapshot provides instant offline fallback without SW cache races.
  const tqxParam = (url.searchParams.get('tqx') || '').toLowerCase();
  const isRemoteDataRequest =
    url.hostname.endsWith('docs.google.com') ||
    url.hostname.endsWith('sheets.googleapis.com') ||
    url.hostname.endsWith('googleusercontent.com') ||
    url.hostname.endsWith('script.google.com') ||
    url.searchParams.has('_cb') ||
    url.pathname.endsWith('.csv') ||
    url.searchParams.get('output') === 'csv' ||
    url.searchParams.get('format') === 'csv' ||
    tqxParam.includes('csv') ||
    url.pathname.startsWith('/api/');

  if (isRemoteDataRequest) {
    return;
  }

  // Cache Google Fonts stylesheets and font files so Inter & Newsreader persist offline
  const isGoogleFonts =
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (isGoogleFonts) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached || new Response('', { status: 504 }));

        return cached ? cached : networkFetch;
      })
    );
    return;
  }

  // Network-first for other cross-origin requests
  if (url.origin !== self.location.origin) {
    event.respondWith(
      fetch(request).catch(() => caches.match(request).then((cached) => cached || Response.error()))
    );
    return;
  }

  // Never intercept or cache Vite dev server internal/module requests
  if (
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/@fs/') ||
    url.pathname.startsWith('/@id/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Network-first for HTML navigations and manifest files so app updates deploy immediately
  const isNetworkFirst =
    request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.json');

  if (isNetworkFirst) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match('/'))
            .then((fallback) =>
              fallback ||
              new Response('Offline — please reconnect once to cache the routine.', {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
              })
            )
        )
    );
    return;
  }

  // Cache-first for static assets (hashed JS/CSS bundles, PNG/SVG icons, local fonts)
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request).then((fallback) => fallback || Response.error()));
    })
  );
});
