self.addEventListener('push', (event) => {
  let payload = {
    title: 'Consultation started',
    body: 'Your doctor is ready. Open the consultation to join.',
    url: '/consultations',
    tag: 'consultation-started'
  }

  try {
    if (event.data) {
      payload = { ...payload, ...event.data.json() }
    }
  } catch {
    // Keep the fallback copy when the payload is not JSON.
  }

  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.body,
    icon: '/pwa-192.png',
    badge: '/pwa-192.png',
    tag: payload.tag || 'consultation-started',
    renotify: true,
    data: { url: payload.url || '/consultations' }
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = event.notification.data && event.notification.data.url
    ? event.notification.data.url
    : '/consultations'
  const url = new URL(path, self.location.origin).href

  event.waitUntil((async () => {
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windowClients) {
      if (!('focus' in client)) continue
      await client.focus()
      client.postMessage({ type: 'consultation-started', url: path })
      if ('navigate' in client) {
        try {
          await client.navigate(url)
        } catch {
          // The page handles the message when navigate is unavailable.
        }
      }
      return
    }
    await self.clients.openWindow(url)
  })())
})
