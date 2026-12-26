// Shows a notice on the phone. The text is asked from the school's own server, with the person's own sign in.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => event.waitUntil((async () => {
  let title = 'New notice from school', body = 'Open the software to read it.';
  try { const answer = await fetch('/api/workspace/activity', { credentials: 'same-origin' }); if (answer.ok) { const row = (await answer.json()).find(item => !item.read && ['Notice', 'Alert'].includes(item.kind)); if (row) { title = row.kind === 'Alert' ? 'School alert' : 'School notice'; body = row.title.slice(0, 240); } } } catch { /* offline */ }
  await self.registration.showNotification(title, { body, icon: '/favicon.svg', tag: body });
})()));
self.addEventListener('notificationclick', event => { event.notification.close(); event.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => list[0] ? list[0].focus().then(page => page.navigate('/#/activity')) : self.clients.openWindow('/#/activity'))); });
