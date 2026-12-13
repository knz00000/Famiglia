const CACHE = 'casa-v1';
const FILES = [
  './', './index.html', './manifest.json', './css/style.css',
  './js/app.js', './js/config.js', './js/store.js', './js/calendar.js',
  './js/settings.js', './js/ui.js',
  './js/modules/header.js', './js/modules/today.js', './js/modules/week.js',
  './js/modules/deadlines.js', './js/modules/board.js', './js/modules/routine.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Prima la rete (così gli aggiornamenti arrivano subito), se manca la rete usa la copia salvata
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
