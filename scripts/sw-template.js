const CACHE = __CACHE_NAME__;
const PRECACHE = __PRECACHE_URLS__;
const PRECACHE_PATHS = new Set(PRECACHE);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(PRECACHE.map(path => new Request(path, { cache: 'reload' })))
  ));
  // Do not force activation: old tabs can keep playing their loaded version.
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('pancerny-patrol-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    // Always try the server first so a new deployment is visible on the next launch.
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok || response.status < 500) return response;
        return (await caches.match('/index.html', { cacheName: CACHE })) ?? response;
      } catch {
        return (await caches.match('/index.html', { cacheName: CACHE })) ?? Response.error();
      }
    })());
    return;
  }

  // Only serve the exact assets from this build; never intercept other paths.
  if (!PRECACHE_PATHS.has(url.pathname) || url.pathname === '/index.html') return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(request)) ?? fetch(request);
  })());
});
