// Michigan Trout Report: Service Worker
// Strategy: cache shell (HTML/CSS/JS) for instant load + offline
// Network-first for API data (always try fresh, fall back to cached)

const CACHE_NAME = 'trout-v27';

// Shell files: cache on install for offline access
const SHELL = [
  '/',
  '/trout-ui.js',
  '/river-press.css?v=20261220-4',
  '/river-pages.css?v=20261220-3',
  '/river-pages.js?v=20261220-3',
  '/river-fly.svg',
  '/river-run.svg',
  '/river-press.js?v=20261220-1',
  '/brook-trout.svg',
  '/trout-observation-evidence.js?v=20261129-1',
  '/map.html',
  '/trout-flow.js?v=20261219-10',
  '/trout-temperature.js?v=20261220-1',
  '/trout-response.js?v=20261219-9',
  '/trout-weather.js?v=20261220-1',
  '/trout-monitors.js?v=20261219-11',
  '/trout-flow.css?v=20261219-10',
  '/trout-temperature.css?v=20261219-8',
  '/trout-weather.css?v=20261219-8',
  '/trout-field.css?v=20261219-11',
  '/trout-today.js?v=20261220-1',
  '/trout-field.js?v=20261220-1',
  '/trout-flies.css?v=20261219-13',
  '/trout-box.css?v=20261219-13',
  '/trout-box.js?v=20261220-3',
  '/trout-flies.js?v=20261220-3',
  '/trout-today-home.js?v=20261220-2',
  '/trout-drive.js?v=20261220-3',
  '/trout-drive.css?v=20261220-2',
  '/trout-year.js?v=20261220-2',
  '/river-bend.svg',
  '/trout-today.css?v=20261219-10',
  '/trout-map.js?v=20261219-4',
  '/trout-west-places.js?v=20261219-3',
  '/trout-west.js?v=20261219-3',
  '/trout-manistee.json?v=20261219-3',
  '/trout-little-manistee.json?v=20261219-3',
  '/trout-pere-marquette.json?v=20261219-3',
  '/trout-system-places.js?v=20261219-3',
  '/trout-systems.js?v=20261219-3',
  '/trout-rifle.json?v=20261219-3',
  '/trout-boardman.json?v=20261219-3',
  '/trout-sturgeon.json?v=20261219-3',
  '/trout-sturgeon-delta.json?v=20261219-3',
  '/trout-north.js?v=20261219-3',
  '/trout-black.json?v=20261219-3',
  '/trout-pigeon.json?v=20261219-3',
  '/trout-muskegon.json?v=20261219-3',
  '/trout-reaches.js?v=20261219-3',
  '/trout-river.css?v=20261219-8',
  '/trout-river-view.js?v=20261220-4',
  '/trout-river-chart.js?v=20261219-3',
  '/trout-south-branch.json?v=20261219-3',
  '/trout-main-stem.json?v=20261219-3',
  '/trout-corridors.json?v=20261219-3',
  '/trout-access-points.json?v=20261219-3',
  '/trout-stations.json?v=20261219-3',
  '/water-bodies.json?v=20261217-1',
  '/top-rivers.html',
  '/manifest.json',
];

// Install: cache shell files
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(SHELL.map(path => new Request(path,{cache:'reload'})));
    }).then(() => self.skipWaiting())
  );
});

// Activate: clean old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('trout-') && k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch strategy
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Never intercept non-GET requests
  if (event.request.method !== 'GET') return;

  // Never keep payment, opt-out, or alert management URLs in the app cache.
  if (url.pathname === '/alerts.html' || /^\/api\/(?:alerts-manage|create-checkout|webhook-stripe)(?:\/|$)/.test(url.pathname)
      || ['email','unsubscribe','session_id'].some(k=>url.searchParams.has(k))) return;

  // Let crawlers/bots always hit the network directly
  const ua = event.request.headers.get('User-Agent') || '';
  if (/Googlebot|bingbot|Baiduspider|Slurp|DuckDuckBot|crawl|spider|bot/i.test(ua)) return;


  // Cache versioned catalog and renderer assets together. Revalidate pages on each visit.
  // Query parameters choose places in the client. They do not change the HTML.
  if (url.origin !== self.location.origin) return;
  const shellPath = url.pathname === '/index.html' ? '/' : url.pathname;
  const localKey = SHELL.find(path => path === shellPath || path === url.pathname+url.search);
  if (localKey && !['/top-rivers.html','/trout-ui.js','/manifest.json'].includes(localKey)) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache => {
      if (localKey.includes('?v=')) return (await cache.match(localKey)) || fetch(event.request);
      try {
        const response = await fetch(event.request);
        if (response.ok) await cache.put(localKey, response.clone()).catch(() => {});
        if (response.status >= 500) return (await cache.match(localKey)) || response;
        return response;
      } catch {
        return (await cache.match(localKey)) || Response.error();
      }
    }));
    return;
  }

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

  // Never replay a trip recommendation from the offline cache.
  if (url.pathname === '/api/trout-today') return;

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
