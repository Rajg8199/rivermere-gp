// Keeps the last version of the game on the device, so that it also starts without a connection. With one, the newest version always comes first.
const BOX = 'rivermere-gp-1', OWN = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'], PATIENCE = 6000;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(BOX).then(c => c.addAll(OWN))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('rivermere-gp-') && k !== BOX).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  const page = e.request.mode === 'navigate', key = page ? './' : e.request; // the game is one page, whatever follows the question mark
  e.respondWith((async () => {
    const box = await caches.open(BOX), kept = await box.match(key), fresh = fetch(e.request).then(r => { if (r.ok && r.type === 'basic') e.waitUntil(box.put(key, r.clone())); return r; });
    if (!kept) return fresh; fresh.catch(() => { /* no connection: the kept one is used */ });
    return Promise.race([fresh.catch(() => kept), new Promise(done => setTimeout(() => done(kept), PATIENCE))]).then(r => r.ok ? r : kept);
  })());
});
