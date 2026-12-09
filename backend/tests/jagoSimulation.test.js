import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { demoApplicationCycleId } from '../config/applicationCycles.js'
import { demoDocumentsByScheme } from '../config/demoReadiness.js'
import Application from '../models/Application.js'
import Document from '../models/Document.js'
import StudentProfile from '../models/StudentProfile.js'
import User from '../models/User.js'
import jagoRoutes from '../routes/jagoRoutes.js'
import { evaluateApplicationReadiness } from '../services/applicationReadiness.js'
import { detectIntent } from '../services/jago/intents.js'
import { validateSimulationInput } from '../services/jago/simulationInput.js'

test('recognizes what-if prompts and validates structured assumptions without coercion', () => {
  for (const [message, language] of [
    ['What if my income changes for Pre-Matric and Post-Matric?', 'en'],
    ['अगर मेरी आय बदल जाए तो क्या होगा?', 'hi'],
    ['Agar meri income kam ho jaye?', 'hinglish'],
  ]) assert.deepEqual(detectIntent(message), { intent: 'simulate_decision', language })
  assert.equal(detectIntent('What if I miss the scholarship deadline?').intent, 'unsupported')

  for (const invalid of [
    [], {}, { language: 'fr' }, { studentId: 'another-account' }, { profileChanges: null },
    { profileChanges: { user: 'another-account' } }, { profileChanges: { familyIncome: '1' } },
    { profileChanges: { familyIncome: -1 } }, { profileChanges: { familyIncome: Infinity } },
    { profileChanges: { familyIncome: Number.MAX_SAFE_INTEGER + 1 } },
    { profileChanges: { educationLevel: 'Made-up level' } }, { profileChanges: { receivesScholarship: true } },
    { profileChanges: { postMatricConfirmed: 'false' } }, { profileChanges: { course: 'x'.repeat(151) } },
    { assumeVerifiedDocuments: ['Bank Account Proof'] }, { assumeVerifiedDocuments: ['Identity Proof', 'Identity Proof'] },
    { assumeVerifiedDocuments: [{ documentType: 'Identity Proof', verificationStatus: 'verified' }] },
    JSON.parse('{"profileChanges":{"__proto__":{"familyIncome":1}}}'),
  ]) assert.ok(validateSimulationInput(invalid).error)
  assert.deepEqual(validateSimulationInput({ profileChanges: { familyIncome: 0, course: ' Class 10 ', postMatricConfirmed: false } }), {
    language: 'en', profileChanges: { familyIncome: 0, course: 'Class 10', postMatricConfirmed: false }, assumeVerifiedDocuments: [],
  })
})

test('simulator compares saved and hypothetical evidence on isolated MongoDB', {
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
  const previousSecret = process.env.JWT_SECRET
  const secret = randomUUID()
  process.env.JWT_SECRET = secret
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const app = express()
  app.use('/api/jago', jagoRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/api/jago`
  const account = (name, role = 'student') => ({ name, email: `${name}@example.test`, password: 'unused', role })
  const [student, other, admin] = await User.create([account('Student'), account('Other'), account('Admin', 'admin')])
  const saved = {
    socialCategory: 'ST', dateOfBirth: '2005-01-15', familyIncome: 400000, educationLevel: 'Secondary school',
    state: 'Odisha', district: 'Example District', residence: 'Rural', pvtgStatus: 'No', course: 'Class 10',
    institution: 'Private Test School', institutionType: 'Government', percentage: 74, receivesScholarship: 'Yes',
    scholarshipName: 'Private Award Name', postMatricConfirmed: true,
  }
  await StudentProfile.create({ user: student._id, ...saved })
  const [draft, final, otherDraft] = await Application.create([
    { studentId: student._id, scholarshipId: 'post-matric', status: 'draft' },
    { studentId: student._id, scholarshipId: 'nfst', status: 'approved' },
    { studentId: other._id, scholarshipId: 'nos', status: 'draft' },
    { studentId: student._id, scholarshipId: 'nos', status: 'draft', cycleId: 'old-cycle' },
  ].map((entry) => ({ cycleId: demoApplicationCycleId, ...entry })))
  await Document.create([
    { studentId: student._id, documentType: 'Identity Proof', verificationStatus: 'rejected' },
    { studentId: other._id, documentType: 'Income Certificate', verificationStatus: 'verified', verificationMethod: 'manual_demo_review' },
  ].map((entry) => ({
    ...entry, originalName: 'private.pdf', storedFileName: 'private-path.pdf', mimeType: 'application/pdf', fileSize: 100,
  })))

  function request(path, body, user = student) {
    return fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json',
        ...(user ? { Authorization: `Bearer ${jwt.sign({ userId: user.id }, secret)}` } : {}) },
      body: JSON.stringify(body),
    })
  }
  async function run(input) {
    const response = await request('/simulate', input)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    return response.json()
  }
  const assumptions = { profileChanges: { familyIncome: 200000, educationLevel: 'Undergraduate', receivesScholarship: 'No' } }
  const postMatric = ({ data }) => data.comparisons.find(({ scholarshipId }) => scholarshipId === 'post-matric')

  await t.test('authenticates, scopes to the student, and guides free-text what-if requests', async () => {
    assert.equal((await request('/simulate', assumptions, null)).status, 401)
    assert.equal((await request('/simulate', assumptions, admin)).status, 403)
    assert.equal((await request('/simulate', { ...assumptions, studentId: student.id }, other)).status, 400)
    const missing = await request('/simulate', { ...assumptions, language: 'hi' }, other)
    assert.equal(missing.status, 409)
    assert.deepEqual((await missing.json()).links, ['/profile'])
    const guide = await request('/query', { message: 'What if my annual income falls to 200000?' })
    assert.equal(guide.status, 200)
    assert.deepEqual((await guide.json()).data, { endpoint: '/api/jago/simulate', method: 'POST' })
  })

  await t.test('document assumptions change readiness only and preserve actual wallet statuses', async () => {
    const result = await run({ assumeVerifiedDocuments: demoDocumentsByScheme['post-matric'], language: 'hi' })
    assert.match(result.notice, /पात्रता की जाँच प्रारंभिक/)
    for (const scheme of result.data.comparisons) {
      assert.deepEqual(scheme.eligibility.current, scheme.eligibility.simulated)
      assert.deepEqual(scheme.changedCriteria, [])
    }
    const comparison = postMatric(result)
    assert.ok(comparison.draftReadiness.simulated.readinessPercentage > comparison.draftReadiness.current.readinessPercentage)
    const identity = comparison.documents.find(({ documentType }) => documentType === 'Identity Proof')
    assert.deepEqual(identity.current, { status: 'rejected', passesDemoCheck: false })
    assert.deepEqual(identity.simulated, { status: 'assumed_verified', passesDemoCheck: true })
    assert.ok(comparison.recommendedActions.some(({ code, nextStep }) => code === 'document_rejected' && /वॉलेट/.test(nextStep)))
  })

  await t.test('compares all five schemes, explains criteria changes, and leaves records unchanged', async () => {
    const snapshot = () => Promise.all([StudentProfile.find().lean(), Document.find().lean(), Application.find().lean()])
    const before = await snapshot()
    const profileOnly = await run(assumptions)
    assert.equal(postMatric(profileOnly).draftReadiness.simulated.canSubmit, false)
    const result = await run({ ...assumptions, assumeVerifiedDocuments: demoDocumentsByScheme['post-matric'] })
    assert.deepEqual(result.data.comparisons.map(({ scholarshipId }) => scholarshipId), ['pre-matric', 'post-matric', 'top-class', 'nfst', 'nos'])
    assert.equal(result.data.hypothetical, true)
    assert.equal(result.data.assumptions.recheckPostMatric, true)
    const comparison = postMatric(result)
    assert.equal(comparison.eligibility.current.status, 'Not Eligible')
    assert.equal(comparison.eligibility.simulated.hasPossibleScholarshipConflict, false)
    assert.equal(comparison.eligibility.current.hasPossibleScholarshipConflict, true)
    assert.deepEqual(comparison.eligibility, postMatric(profileOnly).eligibility)
    assert.deepEqual(comparison.changedCriteria.map(({ simulated }) => simulated.field),
      ['educationLevel', 'familyIncome', 'postMatricConfirmed', 'receivesScholarship'])
    const readiness = await evaluateApplicationReadiness(draft)
    assert.equal(comparison.draftReadiness.current.readinessPercentage, readiness.readinessPercentage)
    assert.equal(comparison.draftReadiness.simulated.canSubmit, true)
    assert.deepEqual(comparison.remainingBarriers.demoPreparation, [])
    assert.ok(comparison.remainingBarriers.eligibilityCriteria.some(({ field }) => field === 'postMatricConfirmed'))
    assert.ok(!comparison.recommendedActions.some(({ code }) => code === 'review_draft'))
    const nfst = result.data.comparisons.find(({ scholarshipId }) => scholarshipId === 'nfst')
    assert.deepEqual(nfst.application, { status: 'approved', link: `/applications/${final.id}` })
    assert.equal(nfst.draftReadiness, null)
    assert.deepEqual(nfst.recommendedActions.map(({ code }) => code), ['demo_decision'])
    assert.equal(result.data.comparisons.find(({ scholarshipId }) => scholarshipId === 'nos').application.status, null)
    assert.doesNotMatch(JSON.stringify(result), new RegExp(`${otherDraft.id}|private-path|Private Test School|Private Award Name`))
    assert.deepEqual(await snapshot(), before)
  })
})
