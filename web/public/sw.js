/*
 * Minimal service worker.
 *
 * It deliberately caches nothing: this app is authenticated and mostly
 * server-rendered, so a stale cache would show yesterday's prices. Its job is to
 * make the app installable, and to hand every request straight to the network.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // No respondWith: the network handles it. Keeping the listener satisfies
  // installability without ever serving stale data.
});
