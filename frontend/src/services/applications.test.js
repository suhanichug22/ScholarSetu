import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { demoApplicationCycleId } from '../../../backend/config/applicationCycles.js'
import { api, sessionTokenKey } from './api.js'
import { getApplication, getApplicationReadiness, listApplications, openScholarshipApplication,
  submissionError, submitApplication } from './applications.js'

const draft = { id: 'fixture/id', scholarshipId: 'post-matric', cycleId: demoApplicationCycleId, status: 'draft' }

beforeEach((t) => {
  const adapter = api.defaults.adapter
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem: (key) => key === sessionTokenKey ? 'mock-session' : null },
  })
  t.after(() => {
    api.defaults.adapter = adapter
    if (storage) Object.defineProperty(globalThis, 'sessionStorage', storage)
    else delete globalThis.sessionStorage
  })
})

test('Apply Now reuses the current-cycle application without creating a duplicate', async () => {
  api.defaults.adapter = async ({ method, url, headers }) => {
    assert.equal(method, 'get')
    assert.equal(url, '/applications')
    assert.equal(headers.get('Authorization'), 'Bearer mock-session')
    return { status: 200, data: { applications: [{ ...draft, cycleId: 'past-demo' }, draft] } }
  }
  assert.deepEqual(await openScholarshipApplication(draft.scholarshipId), draft)
})

test('Apply Now creates a draft with the demo cycle and recovers a concurrent duplicate', async () => {
  const { signal } = new AbortController()
  for (const duplicate of [false, true]) {
    const requests = []
    const currentApplication = { ...draft, status: duplicate ? 'submitted' : 'draft' }
    api.defaults.adapter = async ({ method, url, headers, data, signal: requestSignal }) => {
      assert.equal(url, '/applications')
      assert.equal(headers.get('Authorization'), 'Bearer mock-session')
      assert.equal(requestSignal, signal)
      requests.push(method)
      if (method === 'get') {
        return { status: 200, data: { applications: requests.length === 1 ? [] : [currentApplication] } }
      }
      assert.deepEqual(JSON.parse(data), { scholarshipId: draft.scholarshipId, cycleId: demoApplicationCycleId })
      if (duplicate) throw { response: { status: 409 } }
      return { status: 201, data: { application: currentApplication } }
    }
    assert.deepEqual(await openScholarshipApplication(draft.scholarshipId, signal), currentApplication)
    assert.deepEqual(requests, duplicate ? ['get', 'post', 'get'] : ['get', 'post'])
  }
})

test('list, details, and readiness use server data, and submission sends no client evidence', async () => {
  const readiness = { readinessPercentage: 100, canSubmit: false, blockingIssues: [{ id: 'profile' }] }
  const submitted = { application: { ...draft, status: 'submitted' }, message: 'Demo submitted.' }
  const responses = [
    ['get', '/applications', { applications: [draft] }],
    ['get', '/applications/fixture%2Fid', { application: draft }],
    ['get', '/applications/fixture%2Fid/readiness', { readiness }],
    ['post', '/applications/fixture%2Fid/submit', submitted],
  ]
  api.defaults.adapter = async (config) => {
    const [method, url, data] = responses.shift()
    assert.equal(config.method, method)
    assert.equal(config.url, url)
    assert.equal(config.headers.get('Authorization'), 'Bearer mock-session')
    if (method === 'post') assert.deepEqual(JSON.parse(config.data), {})
    return { status: 200, data }
  }
  assert.deepEqual(await listApplications(), [draft])
  assert.deepEqual(await getApplication(draft.id), draft)
  assert.deepEqual(await getApplicationReadiness(draft.id), readiness)
  assert.deepEqual(await submitApplication(draft.id), submitted)
  assert.equal(responses.length, 0)
})

test('blocked submission uses new readiness and stale or uncertain outcomes request a reload', () => {
  const readiness = { canSubmit: false, blockingIssues: [{ id: 'profile' }] }
  assert.deepEqual(submissionError({ response: { status: 422, data: { readiness, message: 'Blocked.' } } }),
    { message: 'Blocked.', readiness, refresh: false })
  assert.match(submissionError({ response: { status: 403 } }).message, /student account/)
  assert.equal(submissionError({ response: { status: 409 } }).refresh, true)
  assert.equal(submissionError({ response: { status: 503 } }).refresh, true)
  assert.equal(submissionError({ code: 'ECONNABORTED' }).refresh, true)
})
