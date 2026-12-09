import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Application from '../models/Application.js'
import User from '../models/User.js'
import adminRoutes from '../routes/adminRoutes.js'
import applicationRoutes from '../routes/applicationRoutes.js'

const runMongoTest = process.env.SCHOLARSETU_TEST_LOCAL_MONGO === '1'

test('admin application APIs use isolated MongoDB', { skip: !runMongoTest }, async (t) => {
  const dbName = `scholarsetu_test_${randomUUID().replaceAll('-', '')}`
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 })
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })

  const [admin, student] = await User.create([
    { name: 'Test Admin', email: 'admin@example.test', password: 'private-password', role: 'admin' },
    { name: 'Test Student', email: 'student@example.test', password: 'private-password' },
  ])
  const secret = randomUUID()
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = secret
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const sign = (user) => jwt.sign({ userId: String(user._id) }, secret)
  const adminToken = sign(admin)

  const app = express()
  app.use('/api/admin', adminRoutes)
  app.use('/api/applications', applicationRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const api = `http://127.0.0.1:${server.address().port}/api`
  const base = `${api}/admin/applications`
  const request = (path = '', token = adminToken) => fetch(base + path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  const update = (id, body, token = adminToken) => fetch(`${base}/${id}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })

  const submittedAt = new Date('2026-12-01T12:00:00.000Z')
  const documentId = new mongoose.Types.ObjectId()
  const snapshot = {
    capturedAt: submittedAt,
    profile: { state: 'Odisha', socialCategory: 'ST', familyIncome: 120000 },
    eligibility: {
      rulesVersion: 'test-rules', status: 'Needs Verification',
      matched: ['Category matched'],
      advisoryChecks: [{ message: 'Confirm with scheme authority', officialVerification: true }],
    },
    documentEvidence: [{
      documentId, documentType: 'ST Certificate', documentVersion: 'a'.repeat(64),
      verificationStatus: 'verified', verificationMethod: 'simulated_certificate_lookup',
      verificationTimestamp: submittedAt,
    }],
    demoPolicy: { version: 'test-policy', cycleId: 'demo-test', requiredDocumentTypes: ['ST Certificate'] },
  }
  const history = [
    { fromStatus: 'draft', toStatus: 'submitted', actorId: student._id, timestamp: submittedAt },
    { fromStatus: 'submitted', toStatus: 'under_review', actorId: admin._id, timestamp: submittedAt, remarks: 'Demo review.' },
  ]
  const application = { studentId: student._id, cycleId: 'demo-test' }
  const older = await Application.create({
    ...application, scholarshipId: 'post-matric', status: 'submitted',
    submittedAt: new Date('2026-11-30T12:00:00.000Z'), submissionSnapshot: snapshot,
  })
  const tie = await Application.create({
    ...application, scholarshipId: 'top-class', status: 'submitted', submittedAt, submissionSnapshot: snapshot,
  })
  const reviewed = await Application.create({
    ...application, cycleId: 'demo-other', scholarshipId: 'post-matric', status: 'under_review',
    submittedAt, submissionSnapshot: snapshot, statusHistory: history,
  })
  const draft = await Application.create({ ...application, scholarshipId: 'pre-matric' })
  const withdrawn = await Application.create({
    ...application, scholarshipId: 'nos', status: 'withdrawn', submittedAt, submissionSnapshot: snapshot,
  })
  // Values outside the API projection must stay private even if present in storage.
  await Application.collection.updateOne({ _id: reviewed._id }, {
    $set: {
      'submissionSnapshot.profile.email': 'private@example.test',
      'submissionSnapshot.documentEvidence.0.storedFileName': 'private/path.pdf',
    },
  })

  await t.test('both endpoints require authentication and the current admin role', async () => {
    for (const path of ['', `/${reviewed.id}`]) {
      assert.equal((await request(path, null)).status, 401)
      assert.equal((await request(path, 'invalid-token')).status, 401)
      assert.equal((await request(path, sign(student))).status, 403)
    }
    await User.updateOne({ _id: admin._id }, { role: 'student' })
    try {
      assert.equal((await request()).status, 403)
    } finally {
      await User.updateOne({ _id: admin._id }, { role: 'admin' })
    }
  })

  await t.test('queue filters submitted records and paginates across tied timestamps', async () => {
    const response = await request('?limit=1')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const first = await response.json()
    assert.deepEqual(first.applications, [{
      id: reviewed.id, status: 'under_review', scholarshipId: 'post-matric',
      mode: 'demo', cycleId: 'demo-other', submittedAt: submittedAt.toISOString(), studentName: student.name,
    }])
    const next = await (await request(`?limit=1&cursor=${encodeURIComponent(first.nextCursor)}`)).json()
    assert.deepEqual(next.applications.map(({ id }) => id), [tie.id])
    const last = await (await request(`?limit=1&cursor=${encodeURIComponent(next.nextCursor)}`)).json()
    assert.deepEqual(last.applications.map(({ id }) => id), [older.id])
    assert.equal(last.nextCursor, null)

    for (const [query, ids] of [
      ['?scholarshipId=post-matric', [reviewed.id, older.id]],
      ['?status=submitted', [tie.id, older.id]],
      ['?scholarshipId=post-matric&status=submitted', [older.id]],
      ['?scholarshipId=post-matric&status=rejected', []],
    ]) {
      const filtered = await request(query)
      assert.equal(filtered.status, 200)
      assert.deepEqual((await filtered.json()).applications.map(({ id }) => id), ids)
    }
  })

  await t.test('invalid filters, pagination and IDs are rejected', async () => {
    for (const query of [
      'scholarshipId=unknown', 'status=draft', 'status=withdrawn', 'limit=0', 'limit=101',
      'limit=1.5', 'cursor=invalid', 'cursor=', 'status=submitted&status=approved',
      'status[$ne]=draft', 'unexpected=true',
    ]) {
      assert.equal((await request(`?${query}`)).status, 400, query)
    }
    assert.equal((await request('/invalid')).status, 400)
    for (const id of [draft.id, withdrawn.id, new mongoose.Types.ObjectId()]) {
      assert.equal((await request(`/${id}`)).status, 404)
    }
  })

  await t.test('detail returns the original snapshot and audit history with private fields omitted', async () => {
    const response = await request(`/${reviewed.id}`)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const { application: detail } = await response.json()
    assert.equal(detail.id, reviewed.id)
    assert.equal(detail.submittedAt, submittedAt.toISOString())
    assert.deepEqual(detail.submissionSnapshot, JSON.parse(JSON.stringify(reviewed.submissionSnapshot)))
    assert.deepEqual(detail.statusHistory, JSON.parse(JSON.stringify(history)))
    assert.equal(detail.studentId, undefined)
    assert.doesNotMatch(JSON.stringify(detail), /private-password|private@example\.test|private\/path\.pdf/)
  })

  await t.test('database errors return generic responses', async (subtest) => {
    for (const method of ['find', 'findOne']) {
      subtest.mock.method(Application, method, () => { throw new Error('private database error') })
    }
    for (const [path, message] of [
      ['', 'Unable to load applications.'],
      [`/${reviewed.id}`, 'Unable to load the application.'],
    ]) {
      const response = await request(path)
      assert.equal(response.status, 500)
      assert.deepEqual(await response.json(), { message })
    }
  })

  const startReview = { expectedStatus: 'submitted', toStatus: 'under_review', remarks: '  Review started.  ' }

  await t.test('status changes require an admin, valid remarks and an allowed transition', async () => {
    assert.equal((await update(older.id, startReview, null)).status, 401)
    assert.equal((await update(older.id, startReview, 'invalid-token')).status, 401)
    assert.equal((await update(older.id, startReview, sign(student))).status, 403)
    assert.equal((await update('invalid', startReview)).status, 400)
    for (const id of [draft.id, withdrawn.id, new mongoose.Types.ObjectId()]) {
      assert.equal((await update(id, startReview)).status, 404)
    }
    for (const remarks of [undefined, '   ', '...', 123, 'a'.repeat(1001)]) {
      assert.equal((await update(older.id, { ...startReview, remarks })).status, 400)
    }
    assert.equal((await update(older.id, { ...startReview, actorId: String(student._id) })).status, 400)
    assert.equal((await update(older.id, { ...startReview, toStatus: 'draft' })).status, 400)
    assert.equal((await update(older.id, { ...startReview, toStatus: 'approved' })).status, 409)
    assert.equal((await update(reviewed.id, startReview)).status, 409)
    assert.equal((await Application.findById(older.id)).status, 'submitted')
  })

  await t.test('review and rejection preserve submission data and are visible to the student', async () => {
    const before = await Application.findById(older.id).lean()
    const started = await update(older.id, startReview)
    assert.equal(started.status, 200)
    const startedBody = await started.json()
    assert.match(startedBody.message, /Demo/)
    assert.equal(startedBody.application.mode, 'demo')
    assert.equal(startedBody.application.status, 'under_review')
    assert.equal(startedBody.application.statusHistory.at(-1).remarks, 'Review started.')

    const reject = { expectedStatus: 'under_review', toStatus: 'rejected', remarks: 'Evidence needs clarification.' }
    const response = await update(older.id, reject)
    assert.equal(response.status, 200)
    const { application: rejected } = await response.json()
    assert.equal(rejected.status, 'rejected')
    assert.equal((await update(older.id, reject)).status, 409)
    assert.equal((await update(older.id, { ...reject, expectedStatus: 'rejected', toStatus: 'approved' })).status, 409)

    const after = await Application.findById(older.id).lean()
    for (const field of ['submissionSnapshot', 'submittedAt', 'studentId', 'scholarshipId', 'cycleId', 'mode']) {
      assert.deepEqual(after[field], before[field], field)
    }
    assert.equal(after.statusHistory.length, before.statusHistory.length + 2)
    for (const [entry, change] of after.statusHistory.slice(-2).map((entry, index) => [entry, [startReview, reject][index]])) {
      assert.deepEqual(entry, {
        fromStatus: change.expectedStatus, toStatus: change.toStatus, actorId: admin._id,
        remarks: change.remarks.trim(), timestamp: entry.timestamp,
      })
      assert.ok(entry.timestamp instanceof Date && entry.timestamp >= before.submittedAt)
    }

    const studentHeaders = { Authorization: `Bearer ${sign(student)}` }
    const studentDetail = await fetch(`${api}/applications/${older.id}`, { headers: studentHeaders })
    assert.equal(studentDetail.status, 200)
    const { application: visible } = await studentDetail.json()
    assert.equal(visible.status, 'rejected')
    assert.equal(visible.mode, 'demo')
    assert.deepEqual(visible.statusHistory.slice(-2).map(({ remarks }) => remarks),
      ['Review started.', reject.remarks])
    assert.doesNotMatch(JSON.stringify(visible), new RegExp(String(admin._id)))
    assert.ok(visible.statusHistory.every((entry) => !Object.hasOwn(entry, 'actorId')))
    const studentList = await fetch(`${api}/applications`, { headers: studentHeaders })
    assert.equal(studentList.status, 200)
    assert.equal((await studentList.json()).applications.find(({ id }) => id === older.id).status, 'rejected')
  })

  await t.test('competing decisions commit one event and approval is supported', async () => {
    const secondAdmin = await User.create({
      name: 'Second Admin', email: 'second@example.test', password: 'unused', role: 'admin',
    })
    const decision = { expectedStatus: 'under_review', toStatus: 'approved', remarks: 'Demo evidence reviewed.' }
    const competing = { ...decision, toStatus: 'rejected', remarks: 'Demo evidence insufficient.' }
    const results = await Promise.all([
      update(reviewed.id, decision),
      update(reviewed.id, competing, sign(secondAdmin)),
    ])
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409])
    const approvedWon = results[0].status === 200
    const saved = await Application.findById(reviewed.id).lean()
    assert.equal(saved.statusHistory.length, history.length + 1)
    const event = saved.statusHistory.at(-1)
    assert.equal(saved.status, approvedWon ? 'approved' : 'rejected')
    assert.equal(event.toStatus, saved.status)
    assert.equal(event.fromStatus, 'under_review')
    assert.deepEqual(event.actorId, approvedWon ? admin._id : secondAdmin._id)
    assert.equal(event.remarks, approvedWon ? decision.remarks : competing.remarks)

    assert.equal((await update(tie.id, startReview)).status, 200)
    assert.equal((await update(tie.id, decision)).status, 200)
    assert.equal((await Application.findById(tie.id)).status, 'approved')
  })
})
