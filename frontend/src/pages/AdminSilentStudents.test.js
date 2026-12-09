import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { transformWithOxc } from 'vite'
import { AuthContext } from '../context/useAuth.js'
import { listSilentStudents, silentStudentsError } from '../services/adminSilentStudents.js'
import { api, sessionTokenKey } from '../services/api.js'
import { inactivityDuration, searchDetectionPage } from '../utils/silentStudents.js'

const paths = ['./AdminSilentStudents.jsx', '../components/AdminApplicationPanel.jsx',
  '../components/ProtectedRoute.jsx', '../components/SilentStudentReport.jsx']
const modules = new Map(await Promise.all(paths.map(async (path) => {
  const url = new URL(path, import.meta.url)
  const { code } = await transformWithOxc(await readFile(url, 'utf8'), path, { jsx: { runtime: 'automatic' } })
  return [url.href, code]
})))
const hooks = registerHooks({
  load(url, context, next) {
    if (modules.has(url)) return { format: 'module', source: modules.get(url), shortCircuit: true }
    return next(url, context)
  },
})
const { default: AdminSilentStudents } = await import('./AdminSilentStudents.jsx')
const { default: ProtectedRoute } = await import('../components/ProtectedRoute.jsx')
const { SilentStudentList, SilentStudentSummary } = await import('../components/SilentStudentReport.jsx')
hooks.deregister()

const studentId = '123456789abc000000000001'
const evaluatedAt = '2026-12-07T13:00:00.000Z'
const lastActivityAt = '2026-11-07T12:00:00.000Z'
const draft = {
  studentId, scholarshipId: 'post-matric', applicationStatus: 'draft',
  reasons: [
    { code: 'inactive_draft', lastActivityAt, message: 'No recorded draft update during the threshold.' },
    { code: 'missing_documents', message: 'Required demo documents are missing.', documentTypes: ['Income Certificate'] },
  ],
  recommendedActions: [{
    code: 'document_missing', studentLink: '/documents', documentType: 'Income Certificate', nextStep: 'Upload this document.',
  }],
  email: 'private@example.test', studentName: 'Private Name', profile: { familyIncome: 180123 },
}
const preliminary = {
  studentId, scholarshipId: 'top-class', applicationStatus: null, recommendedActions: [],
  reasons: [
    { code: 'potentially_eligible_without_application', eligibilityStatus: 'Needs Verification', message: 'Recorded answers support a preliminary scheme match.' },
    { code: 'incomplete_profile', message: 'Profile information is missing.', fields: ['educationLevel'] },
  ],
}

function render(element, user = { role: 'admin' }) {
  return renderToStaticMarkup(h(MemoryRouter, null,
    h(AuthContext.Provider, { value: { user, logout() {} } }, element)))
}

test('the admin page exposes server filters and a loading state only to administrators', () => {
  const page = h(ProtectedRoute, { role: 'admin' }, h(AdminSilentStudents))
  const html = render(page)
  for (const text of ['Silent Students', 'Apply filters', 'Reset filters', 'Draft inactivity threshold', 'Rows per page',
    'Loading silent student detections', 'Official eligibility and awards are determined by the scholarship provider']) {
    assert.ok(html.includes(text), text)
  }
  assert.match(html, /<option value="inactive_draft">Inactive draft<\/option>/)
  assert.doesNotMatch(render(page, { role: 'student' }), /Filter detections/)
  assert.doesNotMatch(render(page, null), /Filter detections/)
})

test('results show backend reasons, elapsed days, and student actions without exposing private fields or action links', () => {
  const html = render(h(SilentStudentList, { results: [draft, preliminary], evaluatedAt }))
  for (const text of ['Post-Matric Scholarship', 'Top Class Scholarship', '30 days since the last recorded draft update',
    lastActivityAt, 'Income Certificate', 'Upload this document.', 'Needs Verification', 'Education level',
    'No demo application', 'Student ···00000001', 'Show student ID']) {
    assert.ok(html.includes(text), text)
  }
  assert.doesNotMatch(html, /private@example|Private Name|180123|href=|officially eligible/)
})

test('summary preserves server counts and page search and inactivity are computed only from supplied evidence', () => {
  const html = render(h(SilentStudentSummary, { summary: { students: 2, matches: 5,
    byReason: { potentially_eligible_without_application: 3, inactive_draft: 1 } } }))
  assert.match(html, /Unique students<\/dt><dd[^>]*>2/)
  assert.match(html, /Student–scholarship matches<\/dt><dd[^>]*>5/)
  const results = [draft, preliminary]
  assert.deepEqual(searchDetectionPage(results, ' TOP CLASS '), [preliminary])
  assert.deepEqual(searchDetectionPage(results, '00000001'), results)
  assert.deepEqual(searchDetectionPage(results, 'private@example.test'), [])
  assert.equal(inactivityDuration(lastActivityAt, evaluatedAt), 30)
  assert.equal(inactivityDuration('2026-12-06T14:00:00Z', evaluatedAt), 0)
  assert.equal(inactivityDuration(null, evaluatedAt), null)
  assert.equal(inactivityDuration('2026-12-08T14:00:00Z', evaluatedAt), null)
})

test('the adapter forwards only supported filters, authorized GET, abort signal and server offsets', async (t) => {
  const savedAdapter = api.defaults.adapter
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: (key) => key === sessionTokenKey ? 'test-token' : null,
  } })
  t.after(() => {
    api.defaults.adapter = savedAdapter
    if (storage) Object.defineProperty(globalThis, 'sessionStorage', storage)
    else delete globalThis.sessionStorage
  })
  const filters = { scholarshipId: 'post-matric', reason: 'inactive_draft', inactivityDays: 20, limit: 10 }
  const { signal } = new AbortController()
  const requests = []
  api.defaults.adapter = async (config) => {
    assert.equal(config.url, '/admin/jago/silent-students')
    assert.equal(config.method, 'get')
    assert.equal(config.headers.get('Authorization'), 'Bearer test-token')
    assert.equal(config.signal, signal)
    requests.push(config.params)
    return { status: 200, data: { pagination: { nextOffset: requests.length === 1 ? 8 : null }, results: [] } }
  }
  const first = await listSilentStudents({ ...filters, offset: 0, search: 'private@example.test' }, signal)
  const second = await listSilentStudents({ ...filters, offset: first.pagination.nextOffset }, signal)
  await listSilentStudents({ scholarshipId: '', reason: '', inactivityDays: '', limit: 25, offset: 0 }, signal)
  assert.equal(second.pagination.nextOffset, null)
  assert.deepEqual(requests, [
    { ...filters, offset: 0 }, { ...filters, offset: 8 },
    { scholarshipId: undefined, reason: undefined, inactivityDays: undefined, limit: 25, offset: 0 },
  ])
  assert.match(silentStudentsError({ response: { status: 403 } }), /Administrator access/)
  assert.match(silentStudentsError({}), /Unable to load/)
})
