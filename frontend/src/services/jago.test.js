import assert from 'node:assert/strict'
import test from 'node:test'
import { api, sessionTokenKey } from './api.js'
import { askJago, simulateJago } from './jago.js'

test('JAGO sends authenticated multilingual queries and structured read-only scenarios', async (t) => {
  const adapter = api.defaults.adapter
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem: (key) => key === sessionTokenKey ? 'test-token' : null },
  })
  t.after(() => {
    api.defaults.adapter = adapter
    if (storage) Object.defineProperty(globalThis, 'sessionStorage', storage)
    else delete globalThis.sessionStorage
  })

  const requests = []
  const reply = { intent: 'explain_decision', language: 'hi' }
  const missingProfile = { intent: 'simulate_decision', language: 'hinglish', links: ['/profile'] }
  api.defaults.adapter = async (config) => {
    requests.push(config)
    const simulation = config.url === '/jago/simulate'
    return { data: simulation ? missingProfile : reply, status: simulation ? 409 : 200, config }
  }

  const { signal } = new AbortController()
  const question = 'पोस्ट मैट्रिक की पात्रता समझाइए'
  const assumptions = { profileChanges: { familyIncome: 0 }, assumeVerifiedDocuments: ['Income Certificate'] }
  assert.equal(await askJago(question, 'hi', signal), reply)
  assert.equal(await simulateJago(assumptions, 'hinglish', signal), missingProfile)
  assert.deepEqual(requests.map(({ method, url, data }) => [method, url, JSON.parse(data)]), [
    ['post', '/jago/query', { message: question, language: 'hi' }],
    ['post', '/jago/simulate', { ...assumptions, language: 'hinglish' }],
  ])
  for (const request of requests) {
    assert.equal(request.headers.get('Authorization'), 'Bearer test-token')
    assert.equal(request.signal, signal)
  }
  assert.equal(requests[1].validateStatus(409), true)
  assert.equal(requests[1].validateStatus(401), false)
})
