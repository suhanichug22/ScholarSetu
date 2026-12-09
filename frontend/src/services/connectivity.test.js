import assert from 'node:assert/strict'
import test from 'node:test'
import { api, getApiErrorMessage, isUnconfirmedWrite } from './api.js'
import { connectionStatus, reportApiAvailability, subscribeToConnection } from './connectivity.js'
import { submissionError } from './applications.js'

test('offline actions never reach the adapter and loss of a response never replays a write', async t => {
  const properties = Object.fromEntries(['navigator', 'window'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  const navigator = { onLine: true }
  const window = new EventTarget()
  Object.defineProperties(globalThis, {
    navigator: { configurable: true, value: navigator },
    window: { configurable: true, value: window },
  })
  const adapter = api.defaults.adapter
  const changes = []
  const unsubscribe = subscribeToConnection(() => changes.push(connectionStatus()))
  t.after(() => {
    unsubscribe()
    api.defaults.adapter = adapter
    reportApiAvailability(true)
    for (const [key, descriptor] of Object.entries(properties)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  })

  let requests = 0
  api.defaults.adapter = async config => {
    requests++
    if (config.method === 'post') throw Object.assign(new Error('Connection dropped'), { code: 'ERR_NETWORK' })
    return { status: 200, data: { status: 'ok' }, config }
  }

  navigator.onLine = false
  window.dispatchEvent(new Event('offline'))
  await assert.rejects(api.post('/applications/id/submit'), error => {
    assert.equal(error.code, 'SCHOLARSETU_OFFLINE')
    assert.match(getApiErrorMessage(error), /offline/)
    assert.equal(isUnconfirmedWrite(error), false)
    assert.equal(submissionError(error).refresh, false)
    return true
  })
  assert.equal(requests, 0)

  navigator.onLine = true
  window.dispatchEvent(new Event('online'))
  await assert.rejects(api.post('/applications/id/submit'), error => {
    assert.equal(isUnconfirmedWrite(error), true)
    assert.equal(submissionError(error).refresh, true)
    assert.match(submissionError(error).message, /couldn’t confirm/)
    return true
  })
  assert.equal(connectionStatus(), 'unreachable')
  assert.equal(requests, 1)
  await api.get('/health')
  assert.equal(requests, 2)
  assert.equal(connectionStatus(), 'online')
  assert.deepEqual(changes, ['offline', 'online', 'unreachable', 'online'])
})
