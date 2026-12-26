// The game used to live at / and kept a copy of itself for playing without a connection. It has moved to /play/, which keeps its own copy; this one tidies up after the old one and leaves.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.delete('rivermere-gp-1').then(() => self.registration.unregister())));
