// Keeps the app itself available offline. Songs live in IndexedDB, not here.
// Bump the version whenever a file below changes.
const V = 'qurs-2';
const FILES = ['./', 'index.html', 'tags.js', 'app.js', 'manifest.webmanifest', 'fonts/arabic.woff2', 'fonts/latin.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('qurs-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
