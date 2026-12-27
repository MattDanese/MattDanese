// Network first, so updates show up right away; the cached copy when offline or on a slow line.
const PREFIX = 'still-page-';
const CACHE = PREFIX + 'v1';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...['app', 'session', 'views', 'ui', 'logic', 'store', 'audio', 'enso', 'practice', 'prompts'].map((f) => `js/${f}.js`),
  ...['shippori-mincho-latin-400', 'shippori-mincho-latin-600', 'zen-kaku-gothic-new-latin-400', 'zen-kaku-gothic-new-latin-500', 'zen-kaku-gothic-new-latin-700'].map((f) => `fonts/${f}-normal.woff2`)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => {
  // Other apps share this origin, so only clear this app's own old caches.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const cached = () => caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }));
  const network = fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
    }
    return res;
  });
  const slow = new Promise((ok) => setTimeout(ok, 3000)).then(cached);
  e.respondWith(
    Promise.race([network, slow.then((r) => r || network)]).catch(() =>
      cached().then((r) => r || (e.request.mode === 'navigate' ? caches.open(CACHE).then((c) => c.match('index.html')) : Response.error()))
    )
  );
});
