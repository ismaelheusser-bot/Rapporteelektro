'use strict';
// Macht die App ohne Empfang nutzbar. Bei jeder Änderung an der App VERSION erhöhen.
const VERSION = 'rapport-2';
const DATEIEN = ['./', 'index.html', 'style.css', 'rapport.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'schriftzug.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(n => Promise.all(n.filter(x => x.startsWith('rapport-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(a => {
    if (a.ok) { const k = a.clone(); caches.open(VERSION).then(c => c.put(e.request, k)); }   // nachfüllen, falls der Speicher geleert wurde
    return a;
  })));
});
