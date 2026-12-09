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

const runMongoTest = process.env.SCHOLARSETU_TEST_LOCAL_MONGO === '1'

test('student application draft APIs use isolated MongoDB', { skip: !runMongoTest }, async (t) => {
  const dbName = `scholarsetu_test_${randomUUID().replaceAll('-', '')}`
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 })
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })

  const [student, otherStudent, admin] = await User.create([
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
  const token = (user, role = user.role) => jwt.sign({ userId: String(user._id), role }, secret)
  const studentToken = token(student)
  const otherToken = token(otherStudent)

  const app = express()
  app.use('/api/applications', applicationRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/api/applications`
  const payload = { scholarshipId: 'post-matric', cycleId: demoApplicationCycleId }

  function request(path = '', { method = 'GET', auth = studentToken, body } = {}) {
    const headers = auth ? { Authorization: `Bearer ${auth}` } : {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    return fetch(base + path, { method, headers, body })
  }

  function create(data = payload, auth = studentToken) {
    return request('', { method: 'POST', auth, body: JSON.stringify(data) })
  }

  await t.test('all routes require authentication and the current student role', async () => {
    const paths = [['', 'POST'], ['', 'GET'], [`/${new mongoose.Types.ObjectId()}`, 'GET']]
    for (const [path, method] of paths) {
      for (const auth of [null, 'invalid-token']) {
        assert.equal((await request(path, { method, auth })).status, 401)
      }
      const adminClaimingToBeStudent = token(admin, 'student')
      assert.equal((await request(path, { method, auth: adminClaimingToBeStudent })).status, 403)
    }
  })

  let draftId
  await t.test('students can create a demo draft without a profile and read their own application', async () => {
    assert.equal(await StudentProfile.exists({ user: student._id }), null)
    const empty = await request()
    assert.equal(empty.status, 200)
    assert.deepEqual(await empty.json(), { applications: [] })

    const created = await create()
    assert.equal(created.status, 201)
    assert.equal(created.headers.get('cache-control'), 'no-store')
    const { application } = await created.json()
    draftId = application.id
    assert.deepEqual(Object.keys(application).sort(), [
      'createdAt', 'cycleId', 'id', 'mode', 'scholarshipId', 'status', 'statusHistory', 'updatedAt',
    ])
    assert.equal(application.status, 'draft')
    assert.equal(application.mode, 'demo')
    assert.equal(application.scholarshipId, payload.scholarshipId)
    assert.equal(application.cycleId, payload.cycleId)
    const [entry] = application.statusHistory
    assert.equal(application.statusHistory.length, 1)
    assert.ok(Date.parse(entry.timestamp))
    assert.equal(entry.fromStatus, null)
    assert.equal(entry.toStatus, 'draft')
    assert.equal(entry.remarks, 'Demo application draft created.')
    assert.equal(entry.actorId, undefined)

    const saved = await Application.findById(draftId)
    assert.equal(String(saved.studentId), String(student._id))
    assert.equal(String(saved.statusHistory[0].actorId), String(student._id))
    assert.equal(saved.submissionSnapshot, undefined)
    assert.equal(saved.submittedAt, undefined)

    const detail = await request(`/${draftId}`)
    assert.equal(detail.status, 200)
    assert.deepEqual(await detail.json(), { application })
    const list = await request()
    assert.equal(list.status, 200)
    const { statusHistory, ...summary } = application
    assert.deepEqual(await list.json(), { applications: [summary] })
  })

  await t.test('invalid bodies, unknown schemes or cycles, and server-managed fields return 400', async () => {
    for (const invalid of [
      {}, [], { ...payload, scholarshipId: 'unknown' }, { ...payload, scholarshipId: ['post-matric'] },
      { ...payload, cycleId: '2026-27' }, { ...payload, cycleId: 2026 },
      { ...payload, studentId: String(otherStudent._id) }, { ...payload, status: 'approved' },
      { ...payload, decision: 'approve' }, { ...payload, submissionSnapshot: {} },
      { ...payload, statusHistory: [] }, { ...payload, mode: 'official' },
    ]) {
      assert.equal((await create(invalid)).status, 400)
    }
    const malformed = await request('', { method: 'POST', body: '{invalid' })
    assert.equal(malformed.status, 400)
    assert.deepEqual(await malformed.json(), { message: 'Send a valid JSON request body.' })
    assert.equal(await Application.countDocuments(), 1)
  })

  await t.test('duplicate drafts return 409, including concurrent first requests', async () => {
    assert.equal((await create()).status, 409)
    const anotherScheme = { ...payload, scholarshipId: 'top-class' }
    const responses = await Promise.all([create(anotherScheme), create(anotherScheme)])
    assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409])
    assert.equal(await Application.countDocuments({ ...anotherScheme, studentId: student._id }), 1)
  })

  await t.test('other students cannot list or retrieve drafts they do not own', async () => {
    const empty = await request('', { auth: otherToken })
    assert.equal(empty.status, 200)
    assert.deepEqual(await empty.json(), { applications: [] })
    assert.equal((await request('/invalid-id')).status, 400)
    const missing = await request(`/${new mongoose.Types.ObjectId()}`)
    const forbidden = await request(`/${draftId}`, { auth: otherToken })
    assert.equal(missing.status, 404)
    assert.equal(forbidden.status, 404)
    assert.deepEqual(await forbidden.json(), await missing.json())

    const ownDraft = await create(payload, otherToken)
    assert.equal(ownDraft.status, 201)
    const { application } = await ownDraft.json()
    const list = await request('', { auth: otherToken })
    assert.equal(list.status, 200)
    const { applications } = await list.json()
    assert.deepEqual(applications.map(({ id }) => id), [application.id])
    assert.notEqual(application.id, draftId)
  })

  await t.test('readiness checks ownership, live evidence, demo gates, and historical advice', async () => {
    const { applications } = await (await request()).json()
    const draft = applications.find(({ scholarshipId }) => scholarshipId === 'top-class')
    const path = `/${draft.id}/readiness`
    assert.equal((await request(path, { auth: null })).status, 401)
    assert.equal((await request(path, { auth: token(admin) })).status, 403)
    assert.equal((await request(path, { auth: otherToken })).status, 404)
    assert.equal((await request('/invalid/readiness')).status, 400)
    const initial = await request(path)
    assert.equal(initial.status, 200)
    assert.equal(initial.headers.get('cache-control'), 'no-store')
    const { readiness: incomplete } = await initial.json()
    assert.equal(incomplete.canSubmit, false)
    assert.ok(incomplete.missingInformation.profileFields.includes('state'))

    await StudentProfile.create({
      user: student._id, dateOfBirth: '2005-01-15', state: 'Odisha', district: 'Test District',
      residence: 'Rural', socialCategory: 'ST', pvtgStatus: 'No', educationLevel: 'Undergraduate',
      course: 'Test Course', institution: 'Test College', institutionType: 'Government',
      familyIncome: 700000, percentage: 75, receivesScholarship: 'No', topClassCourse: 'Yes',
    })
    const fixture = {
      studentId: student._id, originalName: 'fixture.pdf', mimeType: 'application/pdf', fileSize: 100,
      storedFileName: 'fixture-only.pdf',
    }
    await Document.create([
      { ...fixture, documentType: 'Identity Proof', verificationStatus: 'verified', verificationMethod: 'manual_demo_review' },
      { ...fixture, documentType: 'ST Certificate', verificationStatus: 'rejected' },
      { ...fixture, documentType: 'Income Certificate', verificationStatus: 'pending' },
      { ...fixture, documentType: 'Academic Marksheet', verificationStatus: 'manual_review' },
      { ...fixture, studentId: otherStudent._id, documentType: 'Admission or Bonafide Certificate',
        verificationStatus: 'verified', verificationMethod: 'manual_demo_review' },
    ])
    const { readiness } = await (await request(path)).json()
    assert.equal(readiness.readinessPercentage, 56)
    assert.equal(readiness.canSubmit, false)
    assert.deepEqual(readiness.checks.filter(({ documentType }) => documentType).map(({ verificationStatus }) => verificationStatus),
      ['verified', 'rejected', 'pending', 'manual_review', 'missing'])
    assert.ok(readiness.eligibility.checks.some(({ source, outcome, blocking }) =>
      source.historical && outcome === 'verification' && !blocking))
    assert.doesNotMatch(JSON.stringify(readiness), /fixture-only|storedFileName/)

    await Document.updateMany({ studentId: student._id }, {
      verificationStatus: 'verified', verificationMethod: 'simulated_certificate_lookup',
    })
    await Document.create({
      ...fixture, documentType: 'Admission or Bonafide Certificate',
      verificationStatus: 'verified', verificationMethod: 'manual_demo_review',
    })
    const { readiness: ready } = await (await request(path)).json()
    assert.equal(ready.readinessPercentage, 100)
    assert.equal(ready.canSubmit, true)
    assert.equal(ready.eligibility.status, 'Needs Verification')

    await StudentProfile.updateOne({ user: student._id }, {
      receivesScholarship: 'Yes', scholarshipName: 'Test External Award', educationLevel: 'Primary school',
    })
    const { readiness: blocked } = await (await request(path)).json()
    assert.equal(blocked.canSubmit, false)
    assert.deepEqual(blocked.blockingIssues.map(({ id }) => id), ['preliminary_eligibility', 'scholarship_conflict'])
    assert.equal((await Application.findById(draft.id)).submissionSnapshot, undefined)
  })
})
