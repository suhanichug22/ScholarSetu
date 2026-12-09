import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { transformWithOxc } from 'vite'

const url = new URL('./ApplicationTimeline.jsx', import.meta.url)
const { code } = await transformWithOxc(await readFile(url, 'utf8'), 'ApplicationTimeline.jsx', {
  jsx: { runtime: 'automatic' },
})
const hooks = registerHooks({
  load(moduleUrl, context, next) {
    if (moduleUrl === url.href) return { format: 'module', source: code, shortCircuit: true }
    return next(moduleUrl, context)
  },
})
const { default: ApplicationTimeline } = await import(url.href)
hooks.deregister()

const submittedAt = '2026-12-03T08:00:00.000Z'
const reviewedAt = '2026-12-04T08:00:00.000Z'
const decidedAt = '2026-12-05T08:00:00.000Z'

function renderTimeline(status, history) {
  return renderToStaticMarkup(createElement(ApplicationTimeline, { status, history }))
}

test('rejection uses the recorded decision and leaves approval inapplicable', () => {
  const html = renderTimeline('rejected', [
    { toStatus: 'submitted', timestamp: submittedAt },
    { toStatus: 'under_review', timestamp: reviewedAt, remarks: 'Evidence reviewed.' },
    { toStatus: 'rejected', timestamp: decidedAt, remarks: 'Review found missing evidence.' },
  ])
  assert.match(html, /Latest admin decision.*Demo Rejected.*Review found missing evidence/)
  assert.match(html, /Demo Approved<\/h3><p[^>]*>Not applicable/)
  assert.match(html, /Demo Rejected<\/h3><p[^>]*>Current/)
  assert.match(html, /Submitted<\/h3><p[^>]*>Completed/)
  assert.match(html, /Draft<\/h3><p[^>]*>No record/)
  assert.match(html, /Evidence reviewed/)
  assert.match(html, /does not represent an official government scholarship award/)
  assert.deepEqual([...new Set(Array.from(html.matchAll(/datetime="([^"]+)"/gi), ([, date]) => date))].sort(),
    [submittedAt, reviewedAt, decidedAt])
})

test('review shows both decisions as pending and handles empty history without fake events', () => {
  const html = renderTimeline('under_review', [])
  assert.match(html, /Under Review<\/h3><p[^>]*>Current/)
  assert.match(html, /Demo Approved<\/h3><p[^>]*>Pending/)
  assert.match(html, /Demo Rejected<\/h3><p[^>]*>Pending/)
  assert.match(html, /No status history is available/)
  assert.doesNotMatch(html, /<time|Latest admin decision/)
})

test('approval is the current decision and the rejection path remains inapplicable', () => {
  const html = renderTimeline('approved', [{ toStatus: 'approved', timestamp: decidedAt, remarks: 'Demo review complete.' }])
  assert.match(html, /Latest admin decision.*Demo Approved.*Demo review complete/)
  assert.match(html, /Demo Approved<\/h3><p[^>]*>Current/)
  assert.match(html, /Demo Rejected<\/h3><p[^>]*>Not applicable/)
})
