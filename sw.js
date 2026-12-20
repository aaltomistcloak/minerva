/* MINERVA – Service Worker (Hauptversion; …/alt/ hat einen eigenen)
   Die Seite kommt zuerst aus dem Netz (damit Updates sofort da sind) und offline aus dem Speicher.
   Schriften werden zwischengespeichert. Daten laufen nie über diesen Speicher. */
const APP = 'minerva6-app-v2';
const EXTRA = 'minerva6-extra-v1';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(APP).then(function (c) { return c.addAll(['./', './manifest.webmanifest']); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return (k.indexOf('minerva6-') === 0 || k === 'minerva-app-v2' || k === 'minerva-extra-v1') && k !== APP && k !== EXTRA; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && /\/(alt|v6)\//.test(url.pathname)) return;
  if (url.origin === self.location.origin) {
    const key = req.mode === 'navigate' ? './' : req;
    e.respondWith(fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then(function (r) {
      if (r && r.ok) { const k = r.clone(); caches.open(APP).then(function (c) { c.put(key, k); }); }
      return r;
    }).catch(function () { return caches.open(APP).then(function (c) { return c.match(key, { ignoreSearch: true }); }); }));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(EXTRA).then(function (c) {
      return c.match(req).then(function (alt) { return alt || fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }); });
    }));
  }
});
