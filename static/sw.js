// Saathi service worker: shows notifications sent by the server, even when the app is closed.
// Served at /sw.js so it covers the whole app. No offline caching: Saathi needs the server anyway.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Saathi', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Saathi', {
    body: d.body || '',
    tag: d.tag,                 // a newer one with the same tag replaces the older
    renotify: !!d.tag,
    requireInteraction: !!d.urgent,
    icon: '/static/icons/icon-192.png',
    badge: '/static/icons/icon-192.png',
    data: { url: d.url || '/' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || '/';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all.find(c => new URL(c.url).origin === self.location.origin);
    if (open) { await open.focus(); open.postMessage({ type: 'refresh' }); return; }
    await self.clients.openWindow(url);
  })());
});
