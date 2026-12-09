import assert from 'node:assert/strict'
import test from 'node:test'
import { describeReminder, unreadReminderLabel } from '../data/reminders.js'
import { api, sessionTokenKey } from './api.js'
import { loadReminders, markReminderRead } from './reminders.js'

test('reminder requests use the authenticated inbox and the exact attention revision', async (t) => {
  const adapter = api.defaults.adapter
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem: key => key === sessionTokenKey ? 'student-token' : null },
  })
  t.after(() => {
    api.defaults.adapter = adapter
    if (originalStorage) Object.defineProperty(globalThis, 'sessionStorage', originalStorage)
    else delete globalThis.sessionStorage
  })

  const item = { key: 'document:Identity Proof', revision: 'first-revision', readAt: null }
  api.defaults.adapter = async config => {
    assert.equal(config.headers.Authorization, 'Bearer student-token')
    if (config.method === 'get') {
      assert.equal(config.url, '/reminders')
      return { data: { reminders: [item], unreadCount: 1 } }
    }
    assert.equal(config.method, 'patch')
    assert.equal(config.url, '/reminders/document%3AIdentity%20Proof')
    assert.deepEqual(JSON.parse(config.data), { read: true, revision: item.revision })
    return { data: { reminders: [{ ...item, readAt: '2026-12-08T00:00:00Z' }], unreadCount: 0 } }
  }

  const before = await loadReminders()
  assert.equal(before.unreadCount, 1)
  const after = await markReminderRead(before.reminders[0])
  assert.ok(after.reminders[0].readAt)
  assert.equal(after.unreadCount, 0)
})

test('reminder cards localize their content and accept supported internal destinations', () => {
  const reminder = { kind: 'replace_document', actionLink: '/documents',
    details: { documentType: 'Identity Proof', remarks: 'Use a legible copy.' } }
  const hindi = describeReminder(reminder, 'hi')
  assert.deepEqual(hindi.lines, ['पहचान पत्र'])
  assert.equal(hindi.remarks, reminder.details.remarks)
  assert.equal(hindi.actionLink, '/documents')
  assert.equal(unreadReminderLabel(1, 'en'), '1 unread reminder')
  for (const actionLink of ['//example.test', 'https://example.test', '/admin/dashboard', 'javascript:alert(1)']) {
    assert.equal(describeReminder({ ...reminder, actionLink }, 'en').actionLink, null)
  }
})
