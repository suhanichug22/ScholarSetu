import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Application from '../models/Application.js'
import Document from '../models/Document.js'
import ReminderInbox from '../models/ReminderInbox.js'
import User from '../models/User.js'
import reminderRoutes from '../routes/reminderRoutes.js'
import { deriveReminders } from '../services/reminderCandidates.js'
import { reconcileReminders } from '../services/reminderInbox.js'
import { demoApplicationCycleId } from '../config/applicationCycles.js'

const scholarshipId = 'post-matric'
const dayMs = 86_400_000

test('partial profile completion preserves read state and a reopened action is unread', () => {
  const now = new Date()
  const profileReminder = fields => ({
    key: 'profile', kind: 'complete_profile', priority: 'low', actionLink: '/profile',
    details: { fields }, attention: fields,
  })
  const initial = reconcileReminders([], [profileReminder(['state', 'district'])], now)
  initial[0].readAt = now
  const partial = reconcileReminders(initial, [profileReminder(['state'])], now)
  assert.equal(partial[0].readAt, now)
  assert.equal(partial[0].revision, initial[0].revision)
  const resolved = reconcileReminders(partial, [], now)
  assert.deepEqual(resolved, [])
  const reopened = reconcileReminders(resolved, [profileReminder(['state'])], now)
  assert.equal(reopened[0].readAt, null)
  assert.notEqual(reopened[0].revision, initial[0].revision)
})

test('deadline reminders require a current verified notice for the draft cycle', () => {
  const now = new Date('2026-12-08T00:00:00Z')
  const application = { _id: new mongoose.Types.ObjectId(), scholarshipId, cycleId: demoApplicationCycleId, status: 'draft' }
  const notice = { scholarshipId, cycleId: application.cycleId, verified: true,
    sourceUrl: 'https://example.test/notice', verifiedAt: '2026-12-07T00:00:00Z', closesAt: '2026-12-09T00:00:00Z' }
  const deadline = deadlines => deriveReminders({ profile: {}, wallet: [], applications: [application] },
    { now, inactivityDays: 30, deadlines }).find(item => item.kind === 'deadline')
  assert.equal(deadline([notice])?.priority, 'high')
  for (const invalid of [
    { verified: false }, { verifiedAt: '2026-11-25T00:00:00Z' }, { cycleId: 'other' },
    { closesAt: '2026-12-07T00:00:00Z' }, { closesAt: '2026-12-09T00:00:00' },
    { sourceUrl: 'http://example.test/notice' },
  ]) assert.equal(deadline([{ ...notice, ...invalid }]), undefined)
  assert.equal(deadline([]), undefined)
})

test('student reminder API reconciles concurrent requests and protects read state', {
  skip: process.env.SCHOLARSETU_TEST_LOCAL_MONGO !== '1',
}, async t => {
  const dbName = 'scholarsetu_test_' + randomUUID().replaceAll('-', '')
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 })
  t.after(async () => {
    try { await mongoose.connection.dropDatabase() } finally { await mongoose.disconnect() }
  })
  const secret = randomUUID()
  const savedSecret = process.env.JWT_SECRET
  const savedThreshold = process.env.JAGO_DRAFT_INACTIVITY_DAYS
  process.env.JWT_SECRET = secret
  process.env.JAGO_DRAFT_INACTIVITY_DAYS = '30'
  t.after(() => {
    if (savedSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = savedSecret
    if (savedThreshold === undefined) delete process.env.JAGO_DRAFT_INACTIVITY_DAYS
    else process.env.JAGO_DRAFT_INACTIVITY_DAYS = savedThreshold
  })

  const app = express()
  app.use('/api/reminders', reminderRoutes)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))

  const [student, other, admin] = await User.create(['student', 'other', 'admin'].map(name => ({
    name, email: name + '@example.test', password: randomUUID(), role: name === 'admin' ? 'admin' : 'student',
  })))
  const updatedAt = new Date(Date.now() - 35 * dayMs)
  const application = await Application.create({
    studentId: student._id, scholarshipId, cycleId: demoApplicationCycleId, status: 'draft',
  })
  await Application.collection.updateOne({ _id: application._id }, { $set: { createdAt: updatedAt, updatedAt } })
  const request = (user, path = '', body) => fetch('http://127.0.0.1:' + server.address().port + '/api/reminders' + path, {
    method: body === undefined ? 'GET' : 'PATCH',
    headers: { 'Content-Type': 'application/json',
      ...(user && { Authorization: 'Bearer ' + jwt.sign({ userId: user.id }, secret) }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  async function inbox(path = '', body) {
    const response = await request(student, path, body)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return response.json()
  }

  assert.equal((await request(null)).status, 401)
  assert.equal((await request(admin)).status, 403)
  const reports = await Promise.all(Array.from({ length: 8 }, () => inbox()))
  assert.equal(await ReminderInbox.countDocuments({ _id: student._id }), 1)
  const find = (report, key) => report.reminders.find(item => item.key === key)
  const draftKey = 'draft:' + application.id
  const missingKey = 'document:Identity Proof'
  const initial = find(reports[0], missingKey)
  assert.ok(initial)
  assert.ok(reports.every(report => find(report, missingKey).revision === initial.revision))
  assert.equal(find(reports[0], draftKey).details.inactive, true)
  assert.ok(find(reports[0], 'profile'))
  const patchPath = '/' + encodeURIComponent(missingKey)
  const mark = { revision: initial.revision, read: true }
  assert.equal((await request(other, patchPath, mark)).status, 404)
  assert.ok(find(await inbox(patchPath, mark), missingKey).readAt)
  assert.ok(find(await inbox(), missingKey).readAt)
  assert.equal(find(await inbox(patchPath, { ...mark, read: false }), missingKey).readAt, null)

  const document = await Document.create({ studentId: student._id, documentType: 'Identity Proof',
    originalName: 'test.pdf', storedFileName: 'test.pdf', mimeType: 'application/pdf', fileSize: 10,
    verificationStatus: 'rejected', verificationRemarks: 'Upload a legible copy.' })
  const replacement = find(await inbox(), missingKey)
  assert.equal(replacement.kind, 'replace_document')
  assert.equal(replacement.readAt, null)
  assert.equal((await request(student, patchPath, mark)).status, 409)
  await Document.updateOne({ _id: document._id }, { verificationStatus: 'pending' })
  assert.equal(find(await inbox(), missingKey), undefined)

  await Application.updateOne({ _id: application._id }, {
    $set: { status: 'under_review' },
    $push: { statusHistory: { fromStatus: 'submitted', toStatus: 'under_review', actorId: admin._id, remarks: 'Review started.' } },
  })
  const updated = await inbox()
  assert.equal(find(updated, draftKey), undefined)
  assert.equal(find(updated, 'status:' + application.id).details.remarks, 'Review started.')
  assert.equal(updated.reminders.some(item => item.kind === 'upload_document'), false)
})
