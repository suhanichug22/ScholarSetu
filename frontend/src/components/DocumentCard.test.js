import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { transformWithOxc } from 'vite'

const cardUrl = new URL('./DocumentCard.jsx', import.meta.url)
const { code } = await transformWithOxc(await readFile(cardUrl, 'utf8'), 'DocumentCard.jsx', {
  jsx: { runtime: 'automatic' },
})
const hooks = registerHooks({
  load(url, context, next) {
    if (url === cardUrl.href) return { format: 'module', source: code, shortCircuit: true }
    return next(url, context)
  },
})
const { default: DocumentCard } = await import(cardUrl.href)
hooks.deregister()

function renderCard(type, verificationStatus, verificationMethod) {
  return renderToStaticMarkup(createElement(DocumentCard, {
    type,
    document: {
      originalName: 'sample.pdf',
      fileSize: 100,
      createdAt: '2026-01-01',
      verificationStatus,
      verificationMethod,
    },
  }))
}

test('approved and rejected admin reviews hide verification controls and keep file actions available', () => {
  for (const type of ['Identity Proof', 'ST Certificate']) {
    for (const status of ['verified', 'rejected']) {
      const html = renderCard(type, status, 'manual_demo_review')
      assert.match(html, /Manually reviewed by an administrator/)
      assert.doesNotMatch(html, /Request Verification|Certificate identifier|Request Manual Review/)
      assert.equal(html.includes('Choose a replacement file below'), status === 'rejected')
      for (const action of ['View', 'Download', 'Replace', 'Delete']) {
        assert.ok(html.includes(`aria-label="${action} ${type}"`))
      }
    }
  }
})

test('pending replacements and simulated outcomes still offer verification controls', () => {
  assert.match(renderCard('Identity Proof', 'pending'), /Request Manual Review/)
  const pending = renderCard('ST Certificate', 'pending')
  assert.match(pending, /Request Verification/)
  assert.match(pending, /Certificate identifier/)
  for (const status of ['verified', 'rejected', 'manual_review']) {
    const html = renderCard('ST Certificate', status, 'simulated_certificate_lookup')
    assert.match(html, /Request Verification/)
    assert.match(html, /Certificate identifier/)
    assert.doesNotMatch(html, /Manually reviewed by an administrator/)
  }
})
