import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { demoApplicationCycleId } from '../config/applicationCycles.js'
import Application from '../models/Application.js'
import Document from '../models/Document.js'
import StudentProfile from '../models/StudentProfile.js'
import User from '../models/User.js'
import applicationRoutes from '../routes/applicationRoutes.js'
import { documentVersion } from '../services/documentStorage.js'

const replicaPort = process.env.SCHOLARSETU_TEST_REPLICA_PORT

test('student submission on an isolated MongoDB replica set', { skip: !replicaPort }, async (t) => {
  assert.match(replicaPort, /^\d{1,5}$/)
  const dbName = `scholarsetu_test_${randomUUID().replaceAll('-', '')}`
  await mongoose.connect(`mongodb://127.0.0.1:${replicaPort}`, { dbName, serverSelectionTimeoutMS: 5000 })
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })

  const [student, other, admin] = await User.create([
    { name: 'Test Student', email: 'student@example.test', password: 'unused' },
    { name: 'Other Student', email: 'other@example.test', password: 'unused' },
    { name: 'Test Admin', email: 'admin@example.test', password: 'unused', role: 'admin' },
  ])
  const previousSecret = process.env.JWT_SECRET
  const secret = randomUUID()
  process.env.JWT_SECRET = secret
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const authFor = (user) => jwt.sign({ userId: String(user._id) }, secret)
  const token = authFor(student)
  const app = express()
  app.use('/api/applications', applicationRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/api/applications`

  function request(path, { method = 'GET', auth = token, body } = {}) {
    const headers = auth ? { Authorization: `Bearer ${auth}` } : {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    return fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  }

  async function draft(scholarshipId) {
    const response = await request('', { method: 'POST', body: { scholarshipId, cycleId: demoApplicationCycleId } })
    assert.equal(response.status, 201)
    return (await response.json()).application.id
  }

  function submit(id, options = {}) {
    return request(`/${id}/submit`, { method: 'POST', ...options })
  }

  const id = await draft('top-class')
  await t.test('enforces ownership, role, ID validation, and an empty body', async () => {
    assert.equal((await submit(id, { auth: null })).status, 401)
    assert.equal((await submit(id, { auth: 'invalid-token' })).status, 401)
    assert.equal((await submit(id, { auth: authFor(admin) })).status, 403)
    assert.equal((await submit(id, { auth: authFor(other) })).status, 404)
    assert.equal((await submit('invalid')).status, 400)
    assert.equal((await submit(String(new mongoose.Types.ObjectId()))).status, 404)
    assert.equal((await submit(id, { body: { canSubmit: true, submissionSnapshot: {} } })).status, 400)
  })

  await t.test('returns blocking reasons without changing the draft', async () => {
    const response = await submit(id, { body: {} })
    assert.equal(response.status, 422)
    const { readiness } = await response.json()
    assert.equal(readiness.canSubmit, false)
    assert.ok(readiness.blockingIssues.some(({ id }) => id === 'profile'))
    assert.ok(readiness.blockingIssues.some(({ verificationStatus }) => verificationStatus === 'missing'))
    const saved = await Application.findById(id)
    assert.equal(saved.status, 'draft')
    assert.equal(saved.statusHistory.length, 1)
    assert.equal(saved.submissionSnapshot, undefined)
  })

  const profile = await StudentProfile.create({
    user: student._id, dateOfBirth: '2005-01-15', state: 'Odisha', district: 'Test District',
    residence: 'Rural', socialCategory: 'ST', pvtgStatus: 'No', educationLevel: 'Undergraduate',
    course: 'Test Course', institution: 'Test College', institutionType: 'Government',
    familyIncome: 700000, percentage: 75, receivesScholarship: 'No', topClassCourse: 'Yes',
  })
  const identityKey = `${randomUUID()}.pdf`
  const documents = await Document.create([
    'Identity Proof', 'ST Certificate', 'Income Certificate', 'Academic Marksheet', 'Admission or Bonafide Certificate',
  ].map((documentType) => ({
    studentId: student._id, documentType, originalName: 'fixture.pdf', mimeType: 'application/pdf', fileSize: 100,
    storedFileName: documentType === 'Identity Proof' ? identityKey : `${randomUUID()}.pdf`,
    verificationStatus: 'verified', verificationMethod: 'manual_demo_review', verificationTimestamp: new Date(),
  })))
  const identity = documents[0]

  await t.test('concurrent submissions commit once and persist immutable demo evidence and history', async () => {
    const responses = await Promise.all([submit(id), submit(id)])
    assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409])
    assert.equal((await submit(id)).status, 409)
    const { application, message } = await responses.find(({ ok }) => ok).json()
    assert.match(message, /demonstration only/)
    assert.equal(application.status, 'submitted')
    assert.equal(application.submissionSnapshot.profile.familyIncome, 700000)
    assert.equal(application.submissionSnapshot.eligibility.status, 'Needs Verification')
    assert.ok(application.submissionSnapshot.eligibility.advisoryChecks.some(({ source }) => source.historical))
    assert.equal(application.submissionSnapshot.demoPolicy.cycleId, demoApplicationCycleId)
    assert.equal(application.submissionSnapshot.documentEvidence.length, 5)
    const submittedIdentity = application.submissionSnapshot.documentEvidence.find(({ documentType }) => documentType === 'Identity Proof')
    assert.equal(submittedIdentity.documentVersion, documentVersion(identityKey))
    assert.doesNotMatch(JSON.stringify(application), /storedFileName|submissionGuard|dateOfBirth/)

    const persisted = await Application.findById(id).lean()
    assert.equal(persisted.statusHistory.length, 2)
    assert.equal(String(persisted.statusHistory[1].actorId), String(student._id))
    assert.equal(persisted.statusHistory[1].fromStatus, 'draft')
    assert.equal(persisted.statusHistory[1].toStatus, 'submitted')
    assert.deepEqual(persisted.statusHistory[1].timestamp, persisted.submittedAt)
    assert.deepEqual(persisted.submissionSnapshot.capturedAt, persisted.submittedAt)
    assert.deepEqual((await StudentProfile.findById(profile._id)).updatedAt, profile.updatedAt)
    assert.deepEqual((await Document.findById(identity._id)).updatedAt, identity.updatedAt)

    await StudentProfile.updateOne({ _id: profile._id }, { familyIncome: 250000 })
    await Document.updateOne({ _id: identity._id }, {
      $set: { storedFileName: `${randomUUID()}.pdf`, verificationStatus: 'pending' },
      $unset: { verificationMethod: 1, verificationTimestamp: 1 },
    })
    const detail = await request(`/${id}`)
    assert.equal(detail.status, 200)
    assert.deepEqual((await detail.json()).application.submissionSnapshot, application.submissionSnapshot)
  })

  await t.test('a document replacement during submission invalidates the earlier readiness result', async (race) => {
    const another = await draft('pre-matric')
    await StudentProfile.updateOne({ _id: profile._id }, { course: 'Class 9', educationLevel: 'Secondary school' })
    await Document.updateOne({ _id: identity._id }, { verificationStatus: 'verified', verificationMethod: 'manual_demo_review' })
    const originalUpdate = Document.updateMany
    let changed = false
    race.mock.method(Document, 'updateMany', async function (filter, update, options) {
      if (options?.session && !changed) {
        changed = true
        await Document.updateOne({ _id: identity._id }, {
          $set: { storedFileName: `${randomUUID()}.pdf`, verificationStatus: 'pending' },
          $unset: { verificationMethod: 1, verificationTimestamp: 1 },
        })
      }
      return originalUpdate.call(this, filter, update, options)
    })
    const response = await submit(another)
    assert.equal(response.status, 422)
    assert.equal(changed, true)
    assert.ok((await response.json()).readiness.blockingIssues.some(({ verificationStatus }) => verificationStatus === 'pending'))
    assert.equal((await Application.findById(another)).status, 'draft')
  })

  await t.test('a profile edit during submission is re-evaluated before any application write', async (race) => {
    const another = await draft('post-matric')
    await StudentProfile.updateOne({ _id: profile._id }, { course: 'Test Course', educationLevel: 'Undergraduate' })
    await Document.updateOne({ _id: identity._id }, { verificationStatus: 'verified', verificationMethod: 'manual_demo_review' })
    const originalUpdate = StudentProfile.updateOne
    let changed = false
    race.mock.method(StudentProfile, 'updateOne', async function (filter, update, options) {
      if (options?.session && !changed) {
        changed = true
        await originalUpdate.call(this, { _id: profile._id }, { receivesScholarship: 'Yes', scholarshipName: 'Test award' })
      }
      return originalUpdate.call(this, filter, update, options)
    })
    const response = await submit(another)
    assert.equal(response.status, 422)
    assert.equal(changed, true)
    assert.ok((await response.json()).readiness.blockingIssues.some(({ id }) => id === 'scholarship_conflict'))
    assert.equal((await Application.findById(another)).status, 'draft')
  })
})
