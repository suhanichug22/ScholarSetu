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
import adminRoutes from '../routes/adminRoutes.js'
import { detectSilentStudents } from '../services/silentStudentDetection.js'

test('silent student detection uses isolated MongoDB and live administrator authorization', {
  skip: process.env.SCHOLARSETU_TEST_LOCAL_MONGO !== '1',
}, async (t) => {
  const dbName = `scholarsetu_test_${randomUUID().replaceAll('-', '')}`
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 })
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })

  const secret = randomUUID()
  const savedSecret = process.env.JWT_SECRET
  const savedThreshold = process.env.JAGO_DRAFT_INACTIVITY_DAYS
  process.env.JWT_SECRET = secret
  process.env.JAGO_DRAFT_INACTIVITY_DAYS = '20'
  t.after(() => {
    if (savedSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = savedSecret
    if (savedThreshold === undefined) delete process.env.JAGO_DRAFT_INACTIVITY_DAYS
    else process.env.JAGO_DRAFT_INACTIVITY_DAYS = savedThreshold
  })

  const app = express()
  app.use('/api/admin', adminRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const url = `http://127.0.0.1:${server.address().port}/api/admin/jago/silent-students`

  const createUser = (name, role = 'student') => User.create({
    name, role, email: `${name}@example.test`, password: 'private-password',
  })
  const [admin, candidate, blank, mismatch, stale, recent, submitted, reviewing, approved, rejected, withdrawn, orphan] =
    await Promise.all([
      createUser('PrivateAdmin', 'admin'),
      ...['Candidate', 'Blank', 'Mismatch', 'Stale', 'Recent', 'Submitted', 'Reviewing', 'Approved', 'Rejected', 'Withdrawn', 'Orphan']
        .map((name) => createUser(name)),
    ])
  const sign = (user) => jwt.sign({ userId: user.id, role: 'admin' }, secret)
  const request = (query = '', bearer = sign(admin), method = 'GET') => fetch(url + query, {
    method, headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
  })
  async function report(query = '') {
    const response = await request(query)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    return response.json()
  }

  await StudentProfile.create([candidate, mismatch, stale, recent, submitted, reviewing, approved, rejected, withdrawn, orphan, admin]
    .map((user) => ({
      user: user._id, educationLevel: 'Undergraduate', socialCategory: user === mismatch ? 'Other' : 'ST',
      institution: 'Private Test College', familyIncome: 123456, dateOfBirth: '2004-03-02',
    })))
  await User.deleteOne({ _id: orphan._id })
  const ago = (days) => new Date(Date.now() - days * 86_400_000)
  const scholarshipId = 'post-matric'
  function application(user, status, age, cycleId = demoApplicationCycleId, scheme = scholarshipId) {
    return {
      studentId: user._id, status, scholarshipId: scheme, cycleId,
      createdAt: ago(60), updatedAt: ago(age),
    }
  }
  await Application.collection.insertMany([
    application(candidate, 'submitted', 50, 'previous-demo-cycle'),
    application(candidate, 'draft', 2, demoApplicationCycleId, 'top-class'),
    application(stale, 'draft', 25),
    application(recent, 'draft', 3),
    application(submitted, 'submitted', 50),
    application(reviewing, 'under_review', 50),
    application(approved, 'approved', 50),
    application(rejected, 'rejected', 50),
    application(withdrawn, 'withdrawn', 50),
  ].map((entry) => ({ ...entry, mode: 'demo' })))
  await Document.create([
    { studentId: stale._id, documentType: 'Identity Proof', verificationStatus: 'rejected' },
    { studentId: stale._id, documentType: 'ST Certificate', verificationStatus: 'pending' },
    { studentId: candidate._id, documentType: 'Income Certificate', verificationStatus: 'verified',
      verificationMethod: 'manual_demo_review' },
  ].map((entry) => ({
    ...entry, originalName: 'private-document.pdf', storedFileName: 'private-storage-path',
    mimeType: 'application/pdf', fileSize: 100, verificationRemarks: 'Private reviewer remarks',
  })))

  await t.test('enforces administrator role, rejects malformed filters and exposes no write endpoint', async () => {
    assert.equal((await request('', null)).status, 401)
    assert.equal((await request('', 'bad-token')).status, 401)
    assert.equal((await request('', sign(candidate))).status, 403)
    for (const query of [
      '?studentId=anyone', '?reason=other', '?scholarshipId=other', '?cycleId=previous-demo-cycle',
      '?limit=0', '?limit=101', '?offset=-1', '?offset=9007199254740992', '?limit=2&limit=3',
      '?inactivityDays=0', '?inactivityDays=366', '?inactivityDays=1.5', '?limit=1%0A',
    ]) assert.equal((await request(query)).status, 400, query)
    assert.equal((await request('', sign(admin), 'POST')).status, 404)
  })

  await t.test('signals reflect saved records and only expose evidence needed for the report', async () => {
    const snapshot = () => Promise.all([
      User.find().lean(), StudentProfile.find().lean(), Document.find().lean(), Application.find().lean(),
    ])
    const before = await snapshot()
    const data = await report('?scholarshipId=post-matric')
    const byStudent = new Map(data.results.map((row) => [row.studentId, row]))
    assert.equal(data.mode, 'demo')
    assert.equal(data.cycleId, demoApplicationCycleId)
    assert.equal(data.inactivityDays, 20)
    assert.equal(data.summary.matches, 4)
    assert.equal(data.summary.students, 4)
    assert.deepEqual(data.summary.byReason, {
      potentially_eligible_without_application: 1, incomplete_profile: 4, missing_documents: 3,
      rejected_documents: 1, inactive_draft: 1,
    })
    assert.deepEqual(byStudent.get(blank.id).reasons.map(({ code }) => code), ['incomplete_profile'])
    assert.ok(byStudent.get(blank.id).recommendedActions.every(({ studentLink }) => studentLink === '/profile'))
    const potential = byStudent.get(candidate.id)
    assert.equal(potential.applicationStatus, null)
    assert.equal(potential.reasons[0].eligibilityStatus, 'Needs Verification')
    assert.ok(potential.recommendedActions.some(({ code, studentLink }) =>
      code === 'start_draft' && studentLink === '/scholarships/post-matric'))
    assert.ok(!potential.reasons.find(({ code }) => code === 'missing_documents').documentTypes.includes('Income Certificate'))
    const draft = byStudent.get(stale.id)
    assert.deepEqual(draft.reasons.find(({ code }) => code === 'rejected_documents').documentTypes, ['Identity Proof'])
    assert.deepEqual(draft.reasons.find(({ code }) => code === 'missing_documents').documentTypes,
      ['Income Certificate', 'Admission or Bonafide Certificate'])
    assert.ok(draft.recommendedActions.some(({ code, studentLink }) => code === 'resume_draft' && studentLink.startsWith('/applications/')))
    assert.ok(draft.recommendedActions.some(({ code, studentLink }) => code === 'document_rejected' && studentLink === '/documents'))
    for (const user of [admin, mismatch, submitted, reviewing, approved, rejected, withdrawn, orphan]) {
      assert.ok(!byStudent.has(user.id))
    }
    assert.doesNotMatch(JSON.stringify(data),
      /@example\.test|private-password|Private Test College|123456|2004-03-02|private-document|private-storage|Private reviewer remarks/)
    assert.deepEqual(await snapshot(), before)
  })

  await t.test('filters, stable paging and configurable inclusive inactivity cutoff', async () => {
    const query = '?scholarshipId=post-matric'
    const full = await report(query)
    const first = await report(query + '&limit=2')
    const second = await report(query + '&limit=2&offset=2')
    assert.deepEqual([...first.results, ...second.results], full.results)
    assert.deepEqual(first.summary, second.summary)
    assert.equal(first.pagination.nextOffset, 2)
    assert.equal(second.pagination.nextOffset, null)
    const inactiveQuery = query + '&reason=inactive_draft'
    assert.deepEqual((await report(inactiveQuery)).results.map(({ studentId }) => studentId), [stale.id])
    assert.equal((await report(inactiveQuery + '&inactivityDays=30')).summary.matches, 0)
    assert.equal((await report(inactiveQuery + '&inactivityDays=1')).summary.matches, 2)
    const savedDraft = await Application.findOne({ studentId: stale._id, scholarshipId }).lean()
    const exact = await detectSilentStudents({
      scholarshipIds: [scholarshipId], reason: 'inactive_draft', inactivityDays: 25, limit: 10, offset: 0,
      now: new Date(savedDraft.updatedAt.getTime() + 25 * 86_400_000),
    })
    assert.deepEqual(exact.results.map(({ studentId }) => studentId), [stale.id])
    const allSchemes = await report('?reason=incomplete_profile')
    assert.ok(allSchemes.summary.matches > allSchemes.summary.students)
  })

  await t.test('database failures return a generic error and role revocation takes effect immediately', async (subtest) => {
    subtest.mock.method(StudentProfile, 'find', () => { throw new Error('private database details') })
    const failed = await request('?scholarshipId=post-matric')
    assert.equal(failed.status, 500)
    assert.deepEqual(await failed.json(), { message: 'Unable to load silent student detections.' })
    await User.updateOne({ _id: admin._id }, { role: 'student' })
    assert.equal((await request()).status, 403)
  })
})
