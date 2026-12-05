/* Offline cache for the app shell. Bump VERSION when files change. */
const VERSION = '20261205d';
const CACHE = 'pharm-' + VERSION;
const FILES = ['./', 'index.html', 'styles.css', 'data.js', 'quiz.js', 'app.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'img/hero-wide.jpg', 'img/hero-tall.jpg', 'img/card-back.jpg',
  'img/house-sedatives.webp', 'img/house-pressors.webp', 'img/house-analgesia.webp',
  'img/house-nmb.webp', 'img/house-antimicro.webp', 'img/house-cardiac.webp',
  'fonts/cinzel.woff2', 'fonts/cinzel-decorative-700.woff2', 'fonts/im-fell-english-italic.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network-first so new content shows when online; cache fallback offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || caches.match('index.html')))
  );
});
