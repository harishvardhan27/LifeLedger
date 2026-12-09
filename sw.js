// Offline service worker. The app shell is precached; nothing is ever fetched from other sites.
// Bump VERSION (and js/version.js) on every release so phones pick up the new files.
const VERSION = 'll-v1.3.0';
const SHELL = [
  './', './index.html', './manifest.json', './css/styles.css',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
  './js/app.js', './js/db.js', './js/state.js', './js/router.js', './js/actions.js', './js/sample.js', './js/sampleLocales.js', './js/pwa.js', './js/theme.js', './js/version.js',
  './js/ui/icons.js', './js/ui/core.js', './js/ui/components.js',
  './js/utils/dates.js', './js/utils/format.js', './js/utils/media.js', './js/utils/region.js',
  './js/screens/home.js', './js/screens/items.js', './js/screens/itemDetail.js', './js/screens/itemForm.js',
  './js/screens/lending.js', './js/screens/services.js', './js/screens/broke.js', './js/screens/search.js',
  './js/screens/settings.js', './js/screens/insights.js', './js/screens/onboarding.js',
];

self.addEventListener('install', (e) => {
  // Don't activate automatically: the page shows "Update ready" and the user chooses when.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)));
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch other sites
  if (req.mode === 'navigate') {
    // Serve the cached shell first so the app opens instantly and offline.
    e.respondWith(caches.match('./index.html').then((hit) => hit || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
