import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { transformWithOxc } from 'vite'

const url = new URL('./ApplicationReadiness.jsx', import.meta.url)
const { code } = await transformWithOxc(await readFile(url, 'utf8'), 'ApplicationReadiness.jsx', {
  jsx: { runtime: 'automatic' },
})
const hooks = registerHooks({
  load(path, context, next) {
    if (path === url.href) return { format: 'module', source: code, shortCircuit: true }
    return next(path, context)
  },
})
const { default: ApplicationReadiness } = await import(url.href)
hooks.deregister()

test('readiness uses the returned score and shows demo blockers and advisory guidance', () => {
  const conflict = { id: 'scholarship_conflict', passed: false, message: 'Scholarship declaration required.' }
  const documents = ['missing', 'pending', 'rejected', 'manual_review', 'verified'].map((verificationStatus) => ({
    documentType: `Test document ${verificationStatus}`, verificationStatus, passed: verificationStatus === 'verified',
  }))
  const readiness = {
    readinessPercentage: 100,
    canSubmit: false,
    checks: [conflict, ...documents],
    blockingIssues: [conflict],
    missingInformation: { profileFields: ['dateOfBirth'], eligibilityFields: ['studyAbroad'] },
    eligibility: {
      status: 'Needs Verification',
      checks: [{
        message: 'Check income under current guidance.', outcome: 'verification', blocking: false,
        source: { historical: true, url: 'https://example.test/guidance' },
      }],
    },
    nextActions: ['Update the declaration.'],
    notice: 'Demo only.',
  }
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ApplicationReadiness, { readiness })))
  for (const expected of [
    'Readiness score 100%', 'Resolve the blocking requirements', 'Date of birth', 'Overseas study plans',
    'Scholarship declaration required', 'Missing', 'Pending verification', 'Rejected', 'Awaiting manual review',
    'Verified for demo', 'Earlier guidance', 'Advisory', 'Update the declaration', 'Demo only.',
  ]) assert.ok(html.includes(expected), expected)
  assert.match(html, /<progress[^>]*value="100"/)
  assert.match(html, /href="\/profile"/)
  assert.match(html, /href="\/documents"/)
})
