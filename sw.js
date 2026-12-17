// Service worker: zet de hele app in het geheugen van het apparaat zodat hij offline werkt.
const VERSION = 'haccp-v4';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'icons/favicon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'js/app.js', 'js/db.js', 'js/icons.js', 'js/util.js', 'js/model.js', 'js/ui.js', 'js/backup.js', 'js/seed.js',
  'js/views/today.js', 'js/views/jobs.js', 'js/views/equipment.js', 'js/views/cleaning.js', 'js/views/temps.js', 'js/views/deviations.js',
  'js/views/products.js', 'js/views/overview.js', 'js/views/settings.js', 'js/views/setup.js', 'js/views/sources.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok && new URL(e.request.url).origin === location.origin) caches.open(VERSION).then(c => c.put(e.request, r.clone())); return r; }).catch(() => hit);
    return hit || net;
  }));
});
