// Michigan Trout Report: Service Worker
// Strategy: cache shell (HTML/CSS/JS) for instant load + offline
// Network-first for API data (always try fresh, fall back to cached)

const CACHE_NAME = 'trout-v7';

// Shell files: cache on install for offline access
const SHELL = [
  '/',
  '/trout-ui.js',
  '/trout-observation-evidence.js?v=20261129-1',
  '/map.html',
  '/top-rivers.html',
  '/manifest.json',
];

// Install: cache shell files
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(SHELL);
    }).then(() => self.skipWaiting())
  );
});

// Activate: clean old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch strategy
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Never intercept non-GET requests
  if (event.request.method !== 'GET') return;

  // Let crawlers/bots always hit the network directly
  const ua = event.request.headers.get('User-Agent') || '';
  if (/Googlebot|bingbot|Baiduspider|Slurp|DuckDuckBot|crawl|spider|bot/i.test(ua)) return;


  // Salmon/steelhead HTML and its JavaScript must use a matching release.
  // Cache-first previously paired new spring HTML with an older salmon-run.js,
  // leaving the page stuck at "Checking season" (renderSpringBoard undefined).
  if (url.origin === self.location.origin && url.pathname.startsWith('/salmon-run/')) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match(event.request)) || Response.error())
    );
    return;
  }

  // API calls: network-first, cache fallback (so last conditions show offline)
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          // Clone and cache successful API responses
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Stream pages: network-first, cache fallback
  if (url.pathname.startsWith('/stream/')) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Shell / static: cache-first (instant load), update in background
  event.respondWith(
    caches.match(event.request).then(cached => {
      const fetched = fetch(event.request).then(response => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => cached);

      return cached || fetched;
    })
  );
});
