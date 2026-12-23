// Notificaciones IA-YuriFA

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', event => {

  let id = '';

  try {
    id = event.data?.json()?.id || '';
  } catch {}

  event.waitUntil(
    self.registration.showNotification(
      'IA-YuriFA 🩵',
      {
        body: 'Tienes un recordatorio pendiente. Abre IA-YuriFA para verlo.',

        tag: id ? 'yurifa-' + id : 'yurifa-reminder',

        renotify: true,

        data: {
          url: new URL(
            './?reminders=1',
            self.registration.scope
          ).href
        }
      }
    )
  );

});

self.addEventListener('notificationclick', event => {

  event.notification.close();

  const url = new URL(
    './?reminders=1',
    self.registration.scope
  ).href;

  event.waitUntil((async () => {

    const list = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    });

    const client = list.find(
      c => c.url.startsWith(self.registration.scope)
    );

    if (client) {

      await client.focus();

      client.postMessage({
        type: 'YFA_OPEN_REMINDERS'
      });

      return;

    }

    await self.clients.openWindow(url);

  })());

});
