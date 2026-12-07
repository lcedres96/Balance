const CACHE_PREFIX = 'balance-';
const CACHE = CACHE_PREFIX + 'v1-2';
const scope = new URL(self.registration.scope);
const shell = new URL('index.html', scope).href;
const assets = [shell, new URL('manifest.json', scope).href, new URL('icon.png', scope).href];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(assets.map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isShell = url.origin === scope.origin &&
    (url.pathname === scope.pathname || url.pathname === new URL(shell).pathname);
  if (request.mode === 'navigate' && isShell) {
    event.respondWith(caches.open(CACHE).then(async cache =>
      (await cache.match(shell)) || fetch(request)
    ));
  } else if (assets.includes(url.href)) {
    event.respondWith(caches.open(CACHE).then(async cache =>
      (await cache.match(request)) || fetch(request)
    ));
  }
});
