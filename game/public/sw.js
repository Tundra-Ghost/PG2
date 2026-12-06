// Pigeon Chess service worker: turn alerts only (game/src/online/turnAlerts.ts).
// It is registered only when the player turns Turn Alerts on. It caches nothing.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let alert = {};
  try {
    alert = event.data ? event.data.json() : {};
  } catch {
    alert = {};
  }
  const title = typeof alert.title === 'string' ? alert.title : 'Pigeon Chess';
  const body = typeof alert.body === 'string' ? alert.body : 'Your turn.';
  // Only a path inside the game's folder, never another site.
  const url = typeof alert.url === 'string' && /^[a-z0-9-]+(\?[A-Za-z0-9=&%_-]*)?$/.test(alert.url) ? alert.url : 'games';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: typeof alert.tag === 'string' ? alert.tag : 'turn',
      renotify: true,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data && event.notification.data.url ? event.notification.data.url : 'games';
  const target = new URL(url, self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find(client => client.url.startsWith(self.registration.scope));
      if (open) {
        // The game is open: it switches to the room itself, without a reload.
        open.postMessage({ type: 'turn-alert', url });
        return open.focus();
      }
      return self.clients.openWindow(target);
    })(),
  );
});
