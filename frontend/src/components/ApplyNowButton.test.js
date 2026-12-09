import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { transformWithOxc } from 'vite'
import { demoApplicationCycleId } from '../../../backend/config/applicationCycles.js'
import { AuthContext } from '../context/useAuth.js'

const urls = ['./ApplyNowButton.jsx', './ApplicationStatusBadge.jsx'].map((file) => new URL(file, import.meta.url))
const modules = new Map(await Promise.all(urls.map(async (url) => {
  const { code } = await transformWithOxc(await readFile(url, 'utf8'), url.pathname, { jsx: { runtime: 'automatic' } })
  return [url.href, code]
})))
const hooks = registerHooks({
  load(url, context, next) {
    if (modules.has(url)) return { format: 'module', source: modules.get(url), shortCircuit: true }
    return next(url, context)
  },
})
const { default: ApplyNowButton } = await import('./ApplyNowButton.jsx')
hooks.deregister()

const scheme = { id: 'post-matric', name: 'Post-Matric Scholarship' }
const student = { id: 'student-id', role: 'student' }
const record = { id: 'existing', scholarshipId: scheme.id, cycleId: demoApplicationCycleId }

function renderAction(applicationRecords, { user = student, isCheckingSession = false, allowNewApplication = true } = {}) {
  return renderToStaticMarkup(h(MemoryRouter, null, h(AuthContext.Provider, {
    value: { user, isCheckingSession },
  }, h(ApplyNowButton, { scheme, applicationRecords, allowNewApplication }))))
}

test('current-cycle records link directly to the application with a separate status label', () => {
  for (const [status, label, statusLabel] of [
    ['draft', 'Continue Application', 'Draft'],
    ['submitted', 'Track Application', 'Submitted'],
    ['under_review', 'Track Application', 'Under Review'],
    ['approved', 'View Application', 'Demo Approved'],
    ['rejected', 'View Application', 'Demo Rejected'],
  ]) {
    const applications = [
      { ...record, id: 'previous', cycleId: 'previous-cycle', status: 'draft' },
      { ...record, id: 'other', scholarshipId: 'top-class', status: 'draft' },
      { ...record, status },
    ]
    // Existing applications remain accessible even when the recommendation disallows a new draft.
    const html = renderAction({ applications }, { allowNewApplication: false })
    assert.match(html, new RegExp(`<a[^>]+href="/applications/existing"[^>]*>${label}`))
    assert.match(html, new RegExp(`Application status</span><span[^>]*>${statusLabel}</span>`))
    assert.doesNotMatch(html, /<button|Apply Now/)
  }
})

test('Apply Now requires a successful lookup with no matching application', () => {
  const applications = [{ ...record, cycleId: 'previous-cycle', status: 'draft' }]
  assert.match(renderAction({ applications }), /<button[^>]*>Apply Now/)
  assert.equal(renderAction({ applications }, { allowNewApplication: false }), '')
  assert.match(renderAction({}), /role="status"[^>]*>Checking application status/)
  const failure = renderAction({ error: 'Unable to load your applications.', applications: [] })
  assert.match(failure, /role="alert"[^>]*>Unable to load your applications/)
  assert.match(failure, /Retry application lookup/)
  assert.doesNotMatch(failure, /Apply Now/)
})

test('public visitors still get the sign-in link and admins cannot apply', () => {
  assert.match(renderAction({}, { user: null }), /<a[^>]+href="\/login"[^>]*>Apply Now/)
  assert.doesNotMatch(renderAction({}, { user: null, isCheckingSession: true }), /Apply Now/)
  assert.doesNotMatch(renderAction({}, { user: { role: 'admin' } }), /Apply Now/)
})
