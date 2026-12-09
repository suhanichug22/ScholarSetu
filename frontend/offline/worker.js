/* global offlineCatalog */
const cachePrefix = 'scholarsetu-public-scholarships-'
const cacheName = cachePrefix + offlineCatalog.version
const publicRoutes = new Map(Object.entries(offlineCatalog.routes))
const navigationTimeout = 4500

async function downloadCatalog() {
  const savedAt = new Date().toISOString()
  const entries = await Promise.all([...publicRoutes.values()].map(async path => {
    const url = new URL(path, self.location.origin)
    const response = await fetch(url, { credentials: 'omit', redirect: 'error', cache: 'no-store' })
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('text/html')) {
      throw new Error('Public catalog page unavailable')
    }
    const html = await response.text()
    if (!html.includes(offlineCatalog.catalogMarker) || !html.includes(offlineCatalog.timestampPlaceholder)) {
      throw new Error('Unexpected public catalog page')
    }
    const timestamp = savedAt.replace('T', ' ').replace(/\.\d+Z$/, ' UTC')
    return [url, new Response(html.replace(offlineCatalog.timestampPlaceholder,
      '<time datetime="' + savedAt + '">' + timestamp + '</time>'),
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } })]
  }))

  const cache = await caches.open(cacheName)
  try {
    for (const [url, response] of entries) await cache.put(url, response)
  } catch (error) {
    await caches.delete(cacheName)
    throw error
  }
}

self.addEventListener('install', event => {
  event.waitUntil(downloadCatalog())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

async function navigatePublicCatalog(request, path, savedCopyRequested) {
  const cacheKey = new URL(path, self.location.origin)
  if (savedCopyRequested) {
    const saved = await caches.match(cacheKey, { cacheName })
    if (saved) return saved
  }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), navigationTimeout)
  let networkResponse
  try {
    networkResponse = await fetch(request, { signal: controller.signal })
    if (![502, 503, 504].includes(networkResponse.status)) return networkResponse
  } catch {
    // The saved public copy is also available when the network times out.
  } finally {
    clearTimeout(timeout)
  }

  const cached = await caches.match(cacheKey, { cacheName })
  return cached ?? networkResponse ?? Response.error()
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || request.mode !== 'navigate' || request.headers.has('Authorization')) return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  const path = publicRoutes.get(url.pathname.replace(/\/$/, ''))
  if (path) event.respondWith(navigatePublicCatalog(request, path, url.searchParams.get('offline') === '1'))
})
