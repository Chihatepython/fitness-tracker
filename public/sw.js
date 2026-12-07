const CACHE_NAME = 'fitness-tracker-app-shell-v2'
const BASE_URL = new URL('./', self.location.href).pathname
const PRECACHE_URLS = [
  BASE_URL,
  `${BASE_URL}manifest.webmanifest`,
  `${BASE_URL}icons/icon-192.png`,
  `${BASE_URL}icons/icon-512.png`,
]
const OAUTH_PARAMS = ['code', 'error', 'error_code', 'error_description']

function isCacheable(response) {
  return response.ok &&
    response.type === 'basic' &&
    !/\b(?:no-store|private)\b/i.test(response.headers.get('cache-control') ?? '')
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((cacheName) => cacheName.startsWith('fitness-tracker-'))
            .filter((cacheName) => cacheName !== CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const requestUrl = new URL(request.url)

  if (request.method !== 'GET' || requestUrl.origin !== self.location.origin ||
      request.headers.has('authorization') || request.headers.has('range')) return

  // Version checks must see the server's current HTML, not the offline cache.
  if (requestUrl.pathname === BASE_URL && requestUrl.searchParams.has('update-check')) return

  if (request.mode === 'navigate') {
    // OAuth callbacks are online-only and must never overwrite the cached app shell.
    if (OAUTH_PARAMS.some((parameter) => requestUrl.searchParams.has(parameter))) return

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheable(response) && response.headers.get('content-type')?.includes('text/html')) {
            const responseCopy = response.clone()
            void caches.open(CACHE_NAME).then((cache) => cache.put(BASE_URL, responseCopy))
          }
          return response
        })
        .catch(() => caches.match(BASE_URL)),
    )
    return
  }

  if (!PRECACHE_URLS.includes(requestUrl.pathname) &&
      !requestUrl.pathname.startsWith(`${BASE_URL}assets/`) &&
      !requestUrl.pathname.startsWith(`${BASE_URL}icons/`)) return

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse

      return fetch(request).then((response) => {
        if (!isCacheable(response) || response.headers.get('content-type')?.includes('text/html')) return response

        const responseCopy = response.clone()
        void caches.open(CACHE_NAME).then((cache) => cache.put(request, responseCopy))
        return response
      })
    }),
  )
})
