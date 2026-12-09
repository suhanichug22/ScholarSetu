import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { scholarships } from '../../shared/scholarships.mjs'
import { createOfflineBuild } from './catalog.js'

const origin = 'https://scholarsetu.example'
const worker = await readFile(new URL('./worker.js', import.meta.url), 'utf8')
const [workerAsset, ...assets] = createOfflineBuild(worker)
const catalog = new Map(assets.map(asset => ['/' + asset.fileName, asset.source]))
const publicRoutes = ['/scholarships', ...scholarships.map(({ id }) => '/scholarships/' + id)]

function harness() {
  const handlers = new Map()
  const stores = new Map()
  let online = true
  let rejectInstallation = false
  let failCacheWrite = false

  const self = {
    location: { origin },
    addEventListener: (name, handler) => handlers.set(name, handler),
    clients: { claim: async () => {} },
  }
  const caches = {
    async open(key) {
      if (!stores.has(key)) stores.set(key, new Map())
      return {
        async put(url, response) {
          if (failCacheWrite && stores.get(key).size > 0) throw new Error('Cache quota exceeded')
          stores.get(key).set(String(url), response)
        },
      }
    },
    keys: async () => [...stores.keys()],
    delete: async key => stores.delete(key),
    match: async (url, { cacheName }) => stores.get(cacheName)?.get(String(url))?.clone(),
  }
  async function fetch(target, options) {
    if (target instanceof URL) {
      assert.equal(target.origin, origin)
      assert.equal(options.credentials, 'omit')
      assert.equal(options.redirect, 'error')
      assert.equal(options.cache, 'no-store')
      const html = rejectInstallation ? '<!doctype html><title>Wrong page</title>' : catalog.get(target.pathname)
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    }
    if (!online) throw new TypeError('Network unavailable')
    return new Response('Online response')
  }
  runInNewContext(workerAsset.source, { AbortController, URL, Response, self, caches, fetch, setTimeout, clearTimeout })

  return {
    stores,
    disconnect: () => { online = false },
    breakInstallation: () => { rejectInstallation = true },
    breakCacheWrites: () => { failCacheWrite = true },
    lifecycle(name) {
      let result
      handlers.get(name)({ waitUntil: promise => { result = promise } })
      return result
    },
    request(path, { method = 'GET', mode = 'navigate', headers } = {}) {
      let result
      handlers.get('fetch')({
        request: { url: new URL(path, origin).href, method, mode, headers: new Headers(headers) },
        respondWith: promise => { result = promise },
      })
      return result
    },
  }
}

test('only generated public catalog files are cached and all five schemes work offline', async () => {
  const browser = harness()
  await browser.lifecycle('install')
  const [saved] = browser.stores.values()
  assert.deepEqual([...saved.keys()].sort(), [...catalog.keys()].map(path => origin + path).sort())
  assert.equal(await (await browser.request('/scholarships')).text(), 'Online response')
  assert.match(await (await browser.request('/scholarships?offline=1')).text(), /Offline copy/)
  browser.disconnect()

  for (const [index, route] of publicRoutes.entries()) {
    const html = await (await browser.request(route + '?category=School')).text()
    assert.match(html, /Offline copy/)
    assert.match(html, /<time datetime="\d{4}-\d{2}-\d{2}T/)
    assert.match(html, /This information may be out of date/)
    assert.ok(html.includes(index === 0 ? 'Browse scholarships' : scholarships[index - 1].name))
  }

  for (const path of ['/api/profile', '/api/auth/me', '/api/documents/id/file', '/dashboard',
    '/applications/id', '/admin/dashboard', '/scholarships/unknown', 'https://other.example/scholarships']) {
    assert.equal(browser.request(path), undefined)
  }
  assert.equal(browser.request('/scholarships', { method: 'POST' }), undefined)
  assert.equal(browser.request('/scholarships', { mode: 'cors' }), undefined)
  assert.equal(browser.request('/scholarships', { headers: { Authorization: 'Bearer example' } }), undefined)
})

test('failed installs preserve the active cache and successful activation clears only older catalog versions', async () => {
  const browser = harness()
  const old = 'scholarsetu-public-scholarships-old'
  browser.stores.set(old, new Map())
  browser.stores.set('another-cache', new Map())
  browser.breakInstallation()
  await assert.rejects(browser.lifecycle('install'), /Unexpected public catalog page/)
  assert.deepEqual([...browser.stores.keys()], [old, 'another-cache'])

  const quota = harness()
  quota.stores.set(old, new Map())
  quota.breakCacheWrites()
  await assert.rejects(quota.lifecycle('install'), /Cache quota exceeded/)
  assert.deepEqual([...quota.stores.keys()], [old])

  const upgrade = harness()
  upgrade.stores.set(old, new Map())
  upgrade.stores.set('another-cache', new Map())
  await upgrade.lifecycle('install')
  assert.equal(upgrade.stores.has(old), true)
  await upgrade.lifecycle('activate')
  assert.equal(upgrade.stores.has(old), false)
  assert.equal(upgrade.stores.has('another-cache'), true)
})
