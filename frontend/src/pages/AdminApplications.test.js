import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import { beforeEach, test } from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { transformWithOxc } from 'vite'
import { AuthContext } from '../context/useAuth.js'
import { adminApplicationError, getAdminApplication, listAdminApplications } from '../services/adminApplications.js'
import { api, sessionTokenKey } from '../services/api.js'
import { remarksError, submitAdminReview } from '../utils/adminApplicationReview.js'

const jsxPaths = [
  './AdminApplications.jsx', './AdminApplicationDetails.jsx', '../components/AdminApplicationPanel.jsx',
  '../components/AdminApplicationSnapshot.jsx', '../components/ProtectedRoute.jsx',
]
const jsxModules = new Map(await Promise.all(jsxPaths.map(async (path) => {
  const url = new URL(path, import.meta.url)
  const { code } = await transformWithOxc(await readFile(url, 'utf8'), path, { jsx: { runtime: 'automatic' } })
  return [url.href, code]
})))
const hooks = registerHooks({
  load(url, context, next) {
    if (jsxModules.has(url)) return { format: 'module', source: jsxModules.get(url), shortCircuit: true }
    return next(url, context)
  },
})
const { default: AdminApplications, AdminApplicationList } = await import('./AdminApplications.jsx')
const { default: AdminApplicationDetails, ApplicationReviewActions } = await import('./AdminApplicationDetails.jsx')
const { default: AdminApplicationSnapshot } = await import('../components/AdminApplicationSnapshot.jsx')
const { default: ProtectedRoute } = await import('../components/ProtectedRoute.jsx')
hooks.deregister()

const submittedAt = '2026-12-01T12:00:00.000Z'
const fixture = {
  id: 'application-id', studentName: 'Example Student', scholarshipId: 'post-matric',
  cycleId: 'demo-cycle', submittedAt, status: 'submitted',
}

function render(element, user = { role: 'admin' }) {
  return renderToStaticMarkup(h(MemoryRouter, null,
    h(AuthContext.Provider, { value: { user, logout() {} } }, element)))
}

beforeEach((t) => {
  const adapter = api.defaults.adapter
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Tests must use the mock API adapter') })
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

test('queue renders the requested columns and accessible filters, plus an empty state', () => {
  const list = render(h(AdminApplicationList, { applications: [fixture] }))
  for (const value of [fixture.studentName, 'Post-Matric Scholarship', fixture.cycleId, submittedAt, 'Submitted']) {
    assert.ok(list.includes(value), value)
  }
  assert.match(list, /href="\/admin\/applications\/application-id"/)
  assert.match(render(h(AdminApplicationList, { applications: [] })), /No applications match/)
  const page = render(h(AdminApplications))
  assert.match(page, /<label[^>]*>Scholarship<select/)
  assert.match(page, /<label[^>]*>Status<select/)
  assert.match(page, /value="under_review"/)
  assert.match(page, /role="status"[^>]*>Loading applications/)
})

test('authenticated queue requests carry the filters and the server pagination cursor', async () => {
  const cursor = `${submittedAt}|0123456789abcdef01234567`
  const requests = []
  const signal = new AbortController().signal
  api.defaults.adapter = async (config) => {
    assert.equal(config.method, 'get')
    assert.equal(config.url, '/admin/applications')
    assert.equal(config.headers.get('Authorization'), 'Bearer mock-session')
    assert.equal(config.signal, signal)
    requests.push(config.params)
    return { status: 200, data: { applications: [fixture], nextCursor: requests.length === 1 ? cursor : null } }
  }
  const filters = { scholarshipId: 'post-matric', status: 'submitted' }
  const first = await listAdminApplications(filters, signal)
  const second = await listAdminApplications({ ...filters, cursor: first.nextCursor }, signal)
  assert.equal(second.nextCursor, null)
  assert.deepEqual(requests, [{ ...filters, cursor: undefined }, { ...filters, cursor }])
})

test('details use the saved API snapshot and render captured evidence without file links', async () => {
  const snapshot = {
    capturedAt: submittedAt,
    profile: { state: 'Odisha', postMatricConfirmed: false, familyIncome: 0 },
    eligibility: { status: 'Needs Verification', rulesVersion: 'v1', verification: ['Confirm enrollment'] },
    documentEvidence: [{
      documentId: 'old-file', documentVersion: 'a'.repeat(64), documentType: 'ST Certificate',
      verificationStatus: 'verified', verificationMethod: 'simulated_certificate_lookup',
    }],
  }
  const detail = { ...fixture, submissionSnapshot: snapshot, statusHistory: [{ toStatus: 'submitted', timestamp: submittedAt }] }
  api.defaults.adapter = async (config) => {
    assert.equal(config.url, '/admin/applications/application-id')
    return { status: 200, data: { application: detail } }
  }
  assert.deepEqual(await getAdminApplication(fixture.id), detail)
  const html = render(h(AdminApplicationSnapshot, { snapshot }))
  for (const value of ['Odisha', '>No<', '>0<', 'Confirm enrollment', 'ST Certificate', 'Simulated certificate lookup']) {
    assert.ok(html.includes(value), value)
  }
  assert.doesNotMatch(html, /href=|\/documents\//)
})

test('actions match the current status and are disabled while saving', () => {
  const actions = (status, busy = false, validation = '') =>
    render(h(ApplicationReviewActions, { status, busy, remarks: '', validation }))
  assert.match(actions('submitted'), /Start Review/)
  assert.doesNotMatch(actions('submitted'), /Approve|Reject/)
  const underReview = actions('under_review', true)
  assert.match(underReview, /<button[^>]*disabled[^>]*>Approve \(demo\)/)
  assert.match(underReview, /<button[^>]*disabled[^>]*>Reject \(demo\)/)
  assert.doesNotMatch(actions('approved') + actions('rejected'), /<button/)
  for (const value of ['', '   ', '...', 'a'.repeat(1001)]) assert.ok(remarksError(value))
  assert.equal(remarksError(' पुष्टि की गई '), '')
  assert.match(actions('submitted', false, remarksError('')), /aria-invalid="true".*role="alert"/)
})

test('status requests use the loaded status, refresh conflicts and surface other failures', async () => {
  const requests = []
  const signal = new AbortController().signal
  const changed = { ...fixture, status: 'under_review' }
  const conflict = { response: { status: 409 } }
  const forbidden = { response: { status: 403 } }
  api.defaults.adapter = async (config) => {
    requests.push(config.method)
    assert.equal(config.signal, signal)
    if (config.method === 'get') return { status: 200, data: { application: changed } }
    assert.equal(config.url, '/admin/applications/application-id/status')
    assert.deepEqual(JSON.parse(config.data), { expectedStatus: 'submitted', toStatus: 'under_review', remarks: 'Ready for review.' })
    if (requests.length === 1) return { status: 200, data: { application: changed } }
    throw requests.length === 2 ? conflict : forbidden
  }
  const send = () => submitAdminReview(fixture, 'under_review', ' Ready for review. ', signal, async (refreshSignal) => {
    assert.deepEqual(await getAdminApplication(fixture.id, refreshSignal), changed)
  })
  assert.deepEqual(await send(), { application: changed })
  assert.deepEqual(await send(), { conflict: true })
  await assert.rejects(send, (error) => error === forbidden)
  assert.deepEqual(requests, ['patch', 'patch', 'get', 'patch'])
  assert.equal(adminApplicationError(forbidden, 'Fallback'), 'Administrator access is required.')
  assert.equal(adminApplicationError({ response: { status: 404, data: { message: 'Application not found.' } } }, 'Fallback'), 'Application not found.')
})

test('protected admin pages render only for the admin role', () => {
  for (const page of [AdminApplications, AdminApplicationDetails]) {
    const protectedPage = h(ProtectedRoute, { role: 'admin' }, h(page))
    assert.match(render(protectedPage), /Loading application/)
    assert.equal(render(protectedPage, null), '')
    assert.equal(render(protectedPage, { role: 'student' }), '')
  }
})
