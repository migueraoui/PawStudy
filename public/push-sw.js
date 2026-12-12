/* PawStudy: daily revision reminder (Web Push). Loaded by the Workbox service worker. */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const scope = self.registration.scope;
  const title = data.title || 'PawStudy 🐾';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Dr. Paw t’attend pour ta séance du jour.',
      icon: scope + 'icons/pwa-192.png',
      badge: scope + 'icons/badge-96.png',
      tag: data.tag || 'pawstudy-daily',
      renotify: true,
      lang: 'fr',
      data: { url: data.url || '#/study' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const scope = self.registration.scope;
  const hash = (event.notification.data && event.notification.data.url) || '#/study';
  const target = new URL(hash, scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if (client.url.startsWith(scope)) {
          await client.focus();
          if ('navigate' in client) await client.navigate(target).catch(() => undefined);
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
