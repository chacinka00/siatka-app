const CACHE_NAME = 'siatka-piatek-shell-v3';
const APP_SHELL_FILES = [
  './',
  './index.html',
  './mvp.html',
  './manifest.json',
  './css/styles.css?v=3',
  './assets/logo.jpg?v=3',
  './js/theme-init.js?v=3',
  './js/config.js?v=3',
  './js/initial-state.js?v=3',
  './js/state.js?v=3',
  './js/utils.js?v=3',
  './js/store/firebase.js?v=3',
  './js/navigation.js?v=3',
  './js/matches.js?v=3',
  './js/teams.js?v=3',
  './js/typer-engine.js?v=3',
  './js/typer-ui.js?v=3',
  './js/mvp.js?v=3',
  './js/archive.js?v=3',
  './js/billing.js?v=3',
  './js/stats.js?v=3',
  './js/badges-ranking.js?v=3',
  './js/profile-admin.js?v=3',
  './js/app.js?v=3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_FILES))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Strategia Network-First wyłącznie dla lokalnych plików aplikacji (omija Firebase i zewnętrzne API)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((networkRes) => {
        if (networkRes && networkRes.ok) {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return networkRes;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});
