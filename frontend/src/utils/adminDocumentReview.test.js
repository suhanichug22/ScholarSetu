import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { api, sessionTokenKey } from '../services/api.js'
import { getDocumentError } from '../services/documents.js'
import { getReviewPreview, loadReviewQueue, reviewRemarksError, staleDocumentMessage, submitReview } from './adminDocumentReview.js'

const document = {
  id: 'test/document',
  documentType: 'Income Certificate',
  documentVersion: 'a'.repeat(64),
  verificationStatus: 'manual_review',
}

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

test('queue starts loading, then returns an empty or populated result from the authenticated API', async () => {
  const { signal } = new AbortController()
  const pending = Promise.withResolvers()
  const states = []
  const publish = (state) => states.push(state)
  api.defaults.adapter = (config) => {
    assert.equal(config.method, 'get')
    assert.equal(config.url, '/admin/documents')
    assert.equal(config.headers.get('Authorization'), 'Bearer mock-session')
    assert.equal(config.signal, signal)
    return pending.promise
  }
  const loading = loadReviewQueue(signal, publish)
  assert.deepEqual(states, [{ status: 'loading' }])
  pending.resolve({ data: { documents: [] }, status: 200 })
  await loading
  assert.deepEqual(states.at(-1), { status: 'ready', documents: [] })

  api.defaults.adapter = async () => ({ data: { documents: [document] }, status: 200 })
  await loadReviewQueue(signal, publish)
  assert.deepEqual(states.at(-1), { status: 'ready', documents: [document] })
})

for (const [decision, status, message] of [
  ['approve', 'verified', 'Document approved.'],
  ['reject', 'rejected', 'Document rejected.'],
]) {
  test(`${decision} submits trimmed remarks and the queue version, then the queue can fetch the updated count`, async () => {
    const { signal } = new AbortController()
    const requests = []
    api.defaults.adapter = async (config) => {
      requests.push(config)
      const data = config.method === 'patch'
        ? { document: { ...document, verificationStatus: status }, message: 'Manual demo review recorded.' }
        : { documents: [] }
      return { data, status: 200 }
    }
    const result = await submitReview(document, decision, '  Example remarks.  ', signal)
    assert.deepEqual(result, { type: 'success', message })
    const states = []
    await loadReviewQueue(signal, (state) => states.push(state))
    assert.equal(states.at(-1).documents.length, 0)
    assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
      ['patch', '/admin/documents/test%2Fdocument/review'],
      ['get', '/admin/documents'],
    ])
    assert.equal(requests[0].headers.get('Authorization'), 'Bearer mock-session')
    assert.equal(requests[0].signal, signal)
    assert.deepEqual(JSON.parse(requests[0].data), {
      decision, remarks: 'Example remarks.', documentVersion: document.documentVersion,
    })
  })
}

test('remarks validation rejects empty, whitespace-only, and oversized input before sending a decision', async () => {
  assert.match(reviewRemarksError(''), /Enter review remarks/)
  assert.match(reviewRemarksError(' \n\t '), /Enter review remarks/)
  assert.match(reviewRemarksError('a'.repeat(1001)), /1,000/)
  assert.equal(reviewRemarksError('a'.repeat(1000)), '')
  api.defaults.adapter = () => assert.fail('Invalid remarks must not reach the API.')
  const result = await submitReview(document, 'approve', '  ', new AbortController().signal)
  assert.equal(result.type, 'error')
  assert.match(result.message, /Enter review remarks/)
})

test('stale decisions produce conflict feedback and a fresh queue can return a replacement', async () => {
  const { signal } = new AbortController()
  const replacement = { ...document, documentVersion: 'b'.repeat(64) }
  api.defaults.adapter = async ({ method }) => {
    if (method === 'patch') throw { response: { status: 409 } }
    return { status: 200, data: { documents: [replacement] } }
  }
  assert.deepEqual(await submitReview(document, 'approve', 'Example remarks.', signal), {
    type: 'conflict', message: staleDocumentMessage,
  })
  const states = []
  await loadReviewQueue(signal, (state) => states.push(state))
  assert.deepEqual(states.at(-1), { status: 'ready', documents: [replacement] })
})

test('preview uses authenticated blob retrieval and declines a different upload version', async () => {
  const { signal } = new AbortController()
  const blob = new Blob(['mock PDF'], { type: 'application/pdf' })
  let version = document.documentVersion
  api.defaults.adapter = async (config) => {
    assert.equal(config.method, 'get')
    assert.equal(config.url, '/admin/documents/test%2Fdocument/view')
    assert.equal(config.responseType, 'blob')
    assert.equal(config.headers.get('Authorization'), 'Bearer mock-session')
    return { data: blob, headers: { 'X-Document-Version': version }, status: 200 }
  }
  assert.deepEqual(await getReviewPreview(document, signal), {
    blob, name: 'Income Certificate.pdf', mimeType: 'application/pdf',
  })
  version = 'b'.repeat(64)
  assert.equal(await getReviewPreview(document, signal), null)
})

test('queue failures, expired sessions, review errors, and blob errors are handled', async () => {
  const { signal } = new AbortController()
  const states = []
  const failure = { response: { status: 500, data: { message: 'Test API unavailable.' } } }
  api.defaults.adapter = async () => { throw failure }
  await loadReviewQueue(signal, (state) => states.push(state))
  assert.deepEqual(states.at(-1), { status: 'error', message: 'Test API unavailable.' })
  await assert.rejects(submitReview(document, 'reject', 'Example remarks.', signal), (error) => error === failure)

  api.defaults.adapter = async () => { throw { response: { status: 401 } } }
  assert.equal(await loadReviewQueue(signal, () => {}), 'expired')
  const previewFailure = { response: {
    status: 404, data: new Blob(['{"message":"Document file not found."}'], { type: 'application/json' }),
  } }
  api.defaults.adapter = async () => { throw previewFailure }
  await assert.rejects(getReviewPreview(document, signal), (error) => error === previewFailure)
  assert.equal(await getDocumentError(previewFailure, 'Fallback'), 'Document file not found.')
})
