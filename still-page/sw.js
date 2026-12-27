// Network first, so updates show up right away; the cached copy when offline or on a slow line.
const PREFIX = 'still-page-';
const CACHE = PREFIX + 'v3';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...['app', 'session', 'views', 'ui', 'logic', 'store', 'audio', 'enso', 'practice', 'prompts', 'push', 'importer', 'zip'].map((f) => `js/${f}.js`),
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

// ---------- daily reminder ----------
// The push arrives empty. The words come from what is stored on this phone.
function glance() {
  return new Promise((ok) => {
    const req = indexedDB.open('still-page');
    req.onupgradeneeded = () => req.transaction.abort(); // never create an empty database here
    req.onerror = () => ok(null);
    req.onsuccess = () => {
      const db = req.result, get = db.transaction('kv').objectStore('kv').get('glance');
      get.onsuccess = () => { db.close(); ok(get.result || null); };
      get.onerror = () => { db.close(); ok(null); };
    };
  }).catch(() => null);
}
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function words(g) {
  const d = new Date();
  if (d.getHours() < 3) d.setDate(d.getDate() - 1); // same day boundary as logic.js
  const today = key(d);
  d.setDate(d.getDate() - 1);
  const now = g?.day === today, fresh = now || g?.day === key(d);
  if (now && g.journal && g.sit) return ["Today's circle is closed", 'You already wrote and sat. Nothing left to do.'];
  if (now && g.journal) return ['Your page is written', 'Sit for a while and close the circle.'];
  if (now && g.sit) return ['You have already sat', 'Write a page and close the circle.'];
  const cue = g?.cue ? `After you ${g.cue.replace(/\bmy\b/gi, 'your')}: ` : '';
  const body = fresh && g.streak ? `${g.streak} ${g.streak === 1 ? 'day' : 'days'} in a row. Today's circle is open.` : "Today's circle is open.";
  return ['Write a page, then sit', cue + body];
}
const remind = async () => {
  const [title, body] = words(await glance());
  await self.registration.showNotification(title, { body, tag: 'daily', icon: 'icons/icon-192.png' });
};
self.addEventListener('push', (e) => e.waitUntil(remind()));
self.addEventListener('message', (e) => e.data === 'preview' && e.waitUntil(remind()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => {
    const open = all.find((c) => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
