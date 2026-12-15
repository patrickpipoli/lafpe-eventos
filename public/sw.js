const CACHE_NAME = 'lafpe-pwa-v11'
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/lafpe-logo.png',
  '/iguape-brasao.png',
  '/cajati-brasao.png',
  '/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Never intercept Firebase / Firestore / Auth / cross-origin API streams
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/__')) return

  // Network-first for HTML, JS, and CSS so installed iOS/Android PWAs always get
  // the newest deployment on the very first open, falling back to cache only offline.
  const isCodeOrDoc =
    request.mode === 'navigate' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.webmanifest')

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone()
            const cacheKey = request.mode === 'navigate' ? '/index.html' : request
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy))
          }
          return response
        })
        .catch(() =>
          caches.match(request).then((hit) => hit || caches.match('/index.html')),
        ),
    )
    return
  }

  // Stale-while-revalidate for static images/icons
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => cached)

      return cached || networkFetch
    }),
  )
})
