/* MINERVA 6 ist jetzt die Hauptversion unter …/ – dieser alte Service Worker räumt sich selbst weg. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function () { self.registration.unregister(); });
