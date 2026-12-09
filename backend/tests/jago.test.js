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
import jagoRoutes from '../routes/jagoRoutes.js'
import { evaluateApplicationReadiness } from '../services/applicationReadiness.js'
import { detectIntent } from '../services/jago/intents.js'

test('JAGO recognizes multilingual variations and avoids guessing about official transactions', () => {
  for (const [message, intent, language, scheme] of [
    ['Tell me about the POST-MATRIC scholarship', 'scholarship_info', 'en', 'post-matric'],
    ['क्या मैं टॉप क्लास के लिए पात्र हूँ?', 'eligibility', 'hi', 'top-class'],
    ['Post Matric ke liye kaunse documents chahiye?', 'required_documents', 'hinglish', 'post-matric'],
    ['क्या मेरा पोस्ट मैट्रिक आवेदन तैयार है?', 'readiness', 'hi', 'post-matric'],
    ['Meri NFST application ka status batao', 'application_status', 'hinglish', 'nfst'],
    ['What are the next steps for my Post-Matric draft?', 'recovery_plan', 'en', 'post-matric'],
    ['मेरे पोस्ट मैट्रिक आवेदन की सुधार योजना बताइए', 'recovery_plan', 'hi', 'post-matric'],
    ['Meri NFST application kaise sudharu?', 'recovery_plan', 'hinglish', 'nfst'],
    ['What is the deadline for my recovery plan?', 'unsupported', 'en'],
    ['What is my payment status?', 'unsupported', 'en'],
    ['पोस्ट मैट्रिक और प्री मैट्रिक की पात्रता', 'clarify', 'hi'],
  ]) {
    const result = detectIntent(message)
    assert.equal(result.intent, intent, message)
    assert.equal(result.language, language, message)
    assert.equal(result.scholarshipId, scheme, message)
  }
  assert.equal(detectIntent('Track my application', 'hi').language, 'hi')
  for (const [message, language] of [
    ['Explain my Post-Matric eligibility', 'en'],
    ['पोस्ट मैट्रिक की पात्रता समझाइए', 'hi'],
    ['Post Matric eligibility samjhao', 'hinglish'],
  ]) assert.deepEqual(detectIntent(message), { intent: 'explain_decision', language, scholarshipId: 'post-matric' })
  assert.equal(detectIntent('What if I qualify for Post-Matric?').intent, 'simulate_decision')
})

test('JAGO authenticates students and reads only their own demo data', {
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

  const [student, other, admin] = await User.create([
    { name: 'First Student', email: 'first@example.test', password: 'private-password' },
    { name: 'Other Student', email: 'other@example.test', password: 'private-password' },
    { name: 'Test Admin', email: 'admin@example.test', password: 'private-password', role: 'admin' },
  ])
  const profile = await StudentProfile.create({
    user: student._id, socialCategory: 'ST', dateOfBirth: '2005-01-15',
    familyIncome: 120000, institution: 'Private Institution Name', receivesScholarship: 'No',
  })
  await StudentProfile.create({ user: other._id, socialCategory: 'Other' })
  const certificate = await Document.create({
    studentId: other._id, documentType: 'Income Certificate', originalName: 'secret.pdf',
    storedFileName: 'private/secret.pdf', mimeType: 'application/pdf', fileSize: 100,
    verificationStatus: 'verified', verificationMethod: 'simulated_certificate_lookup',
  })
  const [ownApp, otherApp, ownDraft] = await Application.create([
    { studentId: student._id, scholarshipId: 'nfst', cycleId: demoApplicationCycleId,
      status: 'approved', submittedAt: new Date('2026-12-01T12:00:00Z'),
      statusHistory: [{ toStatus: 'approved', actorId: admin._id, remarks: 'Private review remark' }] },
    { studentId: other._id, scholarshipId: 'post-matric', cycleId: demoApplicationCycleId,
      status: 'rejected', submittedAt: new Date('2026-12-02T12:00:00Z') },
    { studentId: student._id, scholarshipId: 'pre-matric', cycleId: demoApplicationCycleId },
    { studentId: student._id, scholarshipId: 'post-matric', cycleId: 'previous-cycle', status: 'submitted' },
  ])

  const secret = randomUUID()
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = secret
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const token = (user) => jwt.sign({ userId: String(user._id) }, secret)
  const studentToken = token(student)
  const otherToken = token(other)
  const app = express()
  app.use('/api/jago', jagoRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const url = `http://127.0.0.1:${server.address().port}/api/jago/query`
  function query(body, bearer = studentToken, raw = false) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      body: raw ? body : JSON.stringify(body),
    })
  }
  async function answer(message, bearer, language) {
    const response = await query({ message, language }, bearer)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return response.json()
  }

  await t.test('authentication, role and request validation', async () => {
    assert.equal((await query({ message: 'hello' }, null)).status, 401)
    assert.equal((await query({ message: 'hello' }, 'invalid-token')).status, 401)
    assert.equal((await query({ message: 'hello' }, token(admin))).status, 403)
    for (const body of [
      [], {}, { message: '   ' }, { message: 2 }, { message: 'a'.repeat(501) },
      { message: 'Track application', studentId: other.id },
      { message: 'Track application', applicationId: otherApp.id },
      { message: 'hello', language: 'unsupported' },
    ]) assert.equal((await query(body)).status, 400)
    assert.equal((await query('{', studentToken, true)).status, 400)
    assert.equal((await query({ message: 'x'.repeat(5000) })).status, 413)
  })

  await t.test('grounded multilingual answers and graceful fallback', async () => {
    const info = await answer('पोस्ट मैट्रिक छात्रवृत्ति क्या है?')
    assert.equal(info.language, 'hi')
    assert.match(info.message, /अनुसूचित जनजाति/)
    assert.ok(info.sources.some(({ url: reference, academicYear }) => reference.includes('Post-matric-guidelines') && academicYear))
    const unsupported = await answer('Meri scholarship payment kab aayegi?')
    assert.equal(unsupported.intent, 'unsupported')
    assert.equal(unsupported.language, 'hinglish')
    assert.deepEqual(unsupported.data, {})
    assert.ok(unsupported.suggestions.length > 0)
    assert.equal((await answer('Tell me a joke')).intent, 'unsupported')
    const clarify = await answer('Pre-Matric and Post-Matric documents')
    assert.deepEqual(clarify.data.scholarships.map(({ id }) => id), ['pre-matric', 'post-matric'])
  })

  await t.test('decision explanations use owned evidence and separate preliminary, demo and hypothetical outcomes', async () => {
    assert.equal((await query({ message: 'Explain my NFST decision' }, null)).status, 401)
    assert.equal((await query({ message: 'Explain my NFST decision' }, token(admin))).status, 403)
    assert.equal((await answer('Explain my eligibility')).data.scholarships.length, 5)

    const snapshot = () => Promise.all([StudentProfile, Document, Application].map((model) =>
      model.find().sort({ _id: 1 }).lean()))
    const before = await snapshot()
    const { data, sources, message } = await answer('Explain my NFST decision', studentToken, 'hi')
    assert.match(message, /प्रारंभिक पात्रता/)
    assert.equal(data.preliminaryEligibility.status, 'Needs Verification')
    assert.equal(data.preliminaryEligibility.basis, 'saved_profile')
    assert.ok(data.preliminaryEligibility.rulesVersion)
    assert.equal(data.preliminaryEligibility.matchedCriteria[0].field, 'socialCategory')
    assert.ok(data.preliminaryEligibility.missingInformation.fields.includes('fellowshipResearch'))
    assert.ok(data.preliminaryEligibility.unresolvedOfficialRequirements.some(({ barrier, whyItMatters, source }) =>
      barrier === 'requires_official_confirmation' && whyItMatters && source.url))
    assert.ok(sources.some(({ academicYear }) => academicYear))
    assert.equal(data.demoReadiness.canSubmit, null)
    assert.deepEqual(data.hypotheticalSimulation, { endpoint: '/api/jago/simulate', method: 'POST', evaluated: false })
    assert.equal(data.administrativeDecision.recordedDecision.remarks, 'Private review remark')
    assert.equal(data.administrativeDecision.mode, 'demo')
    assert.ok(data.alternatives.length)
    assert.ok(data.alternatives.every(({ scholarshipId, status }) => scholarshipId !== 'nfst' && status !== 'Not Eligible'))
    assert.doesNotMatch(JSON.stringify(data), /Private Institution Name|secret\.pdf|actorId/)

    const draft = (await answer('Explain my Pre-Matric eligibility')).data
    assert.equal(draft.demoReadiness.canSubmit, false)
    assert.equal(typeof draft.demoReadiness.readinessPercentage, 'number')
    assert.equal(draft.administrativeDecision.recordedDecision, null)
    const otherResult = (await answer('Explain my NFST decision', otherToken)).data
    assert.equal(otherResult.administrativeDecision, null)
    assert.equal(otherResult.preliminaryEligibility.status, 'Not Eligible')
    assert.ok(otherResult.preliminaryEligibility.failedCriteria.some(({ field, barrier }) =>
      field === 'socialCategory' && barrier === 'non_actionable_current_circumstances'))
    assert.ok(!otherResult.recommendedActions.some(({ code }) => code === 'start_draft'))
    assert.deepEqual(await snapshot(), before)
  })

  await t.test('application, profile and wallet results are distinct for each student', async () => {
    const status = await answer('Mera application status batao')
    assert.match(status.message, /Demo mein approved/)
    assert.deepEqual(status.data.applications.map(({ link }) => link).sort(),
      [`/applications/${ownApp.id}`, `/applications/${ownDraft.id}`].sort())
    assert.doesNotMatch(JSON.stringify(status), new RegExp(`${otherApp.id}|${admin.id}|Private review remark`))
    const otherStatus = await answer('Track my application', otherToken)
    assert.deepEqual(otherStatus.data.applications.map(({ link }) => link), [`/applications/${otherApp.id}`])
    assert.match(otherStatus.message, /Demo Rejected/)

    const eligibility = await answer('क्या मैं पोस्ट मैट्रिक के लिए पात्र हूँ?')
    const otherEligibility = await answer('Am I eligible for Post-Matric?', otherToken)
    assert.equal(eligibility.data.evaluations[0].status, 'Needs Verification')
    assert.equal(otherEligibility.data.evaluations[0].status, 'Not Eligible')
    assert.doesNotMatch(JSON.stringify(eligibility), /120000|2005-01-15|Private Institution Name|first@example/)

    const documents = await answer('Post-Matric documents chahiye')
    const otherDocuments = await answer('Post-Matric documents chahiye', otherToken)
    const income = ({ data }) => data.documents.find(({ documentType }) => documentType === 'Income Certificate')
    assert.equal(income(documents).status, 'missing')
    assert.deepEqual(income(otherDocuments), { documentType: 'Income Certificate', status: 'verified', acceptedForDemo: true })
    assert.doesNotMatch(JSON.stringify(otherDocuments), /secret\.pdf|simulated_certificate_lookup/)
  })

  await t.test('readiness delegates to demo checks and does not create or change a record', async () => {
    const readiness = await answer('Is my Pre-Matric application ready?')
    assert.equal(readiness.data.canSubmit, false)
    assert.ok(readiness.data.blockers.some(({ code }) => code === 'profile'))
    assert.ok(readiness.data.blockers.some(({ documentType, status }) => documentType === 'ST Certificate' && status === 'missing'))
    const missing = await answer('Is my Post-Matric application ready?')
    assert.match(missing.message, /no matching application/)
    const submitted = await answer('Is my NFST application ready?')
    assert.equal(submitted.data.applications[0].status, 'approved')
    assert.equal(await Application.countDocuments(), 4)
    assert.deepEqual((await Application.findById(ownApp.id)).updatedAt, ownApp.updatedAt)
    assert.deepEqual((await Document.findById(certificate.id)).updatedAt, certificate.updatedAt)
    assert.deepEqual((await StudentProfile.findById(profile.id)).updatedAt, profile.updatedAt)
  })

  await t.test('recovery prioritizes actual barriers and respects lifecycle, ownership and language', async () => {
    const empty = await User.create({ name: 'No Applications', email: 'empty@example.test', password: 'unused' })
    const general = (await answer('Give me a recovery plan', token(empty))).data.plans[0]
    assert.equal(general.scholarshipId, null)
    assert.equal(general.status, null)
    assert.deepEqual(general.actions.map(({ code }) => code), ['missing_declaration', 'complete_profile', 'browse_scholarships'])
    const preparation = (await answer('Give me a Post-Matric recovery plan')).data.plans[0]
    assert.equal(preparation.status, null)
    assert.equal(preparation.link, '/scholarships/post-matric')
    assert.ok(!Object.hasOwn(preparation, 'readinessPercentage'))
    assert.ok(preparation.actions.some(({ documentType, verificationStatus }) =>
      documentType === 'Income Certificate' && verificationStatus === 'missing'))
    assert.ok(preparation.actions.some(({ code, fields, blocksDemoSubmission }) =>
      code === 'eligibility_missing' && fields.includes('postMatricConfirmed') && !blocksDemoSubmission))

    await StudentProfile.updateOne({ _id: profile._id }, { $set: { receivesScholarship: 'Yes', socialCategory: 'Other' } })
    await Document.create(['Identity Proof', 'ST Certificate'].map((documentType, index) => ({
      studentId: student._id, documentType, verificationStatus: index ? 'rejected' : 'pending',
      originalName: 'private.pdf', storedFileName: `private-${index}.pdf`, mimeType: 'application/pdf', fileSize: 100,
    })))
    await Document.create({
      studentId: student._id, documentType: 'Academic Marksheet', verificationStatus: 'manual_review',
      originalName: 'marks.pdf', storedFileName: 'marks.pdf', mimeType: 'application/pdf', fileSize: 100,
    })
    const submitted = await Application.create({ studentId: student._id, scholarshipId: 'nos',
      cycleId: demoApplicationCycleId, status: 'submitted' })
    const evidenceBefore = await Promise.all([
      StudentProfile.find().lean(), Document.find().lean(), Application.find().lean(),
    ])
    const reply = await answer('Give me a recovery plan')
    const draft = reply.data.plans.find(({ status }) => status === 'draft')
    assert.equal(draft.link, `/applications/${ownDraft.id}`)
    const readiness = await evaluateApplicationReadiness(ownDraft)
    assert.equal(draft.readinessPercentage, readiness.readinessPercentage)
    assert.equal(draft.canSubmit, readiness.canSubmit)
    const actions = draft.actions.map(({ code }) => code)
    for (const code of ['scholarship_conflict', 'complete_profile', 'eligibility_mismatch', 'official_checks',
      'document_missing', 'document_pending', 'document_rejected']) assert.ok(actions.includes(code), code)
    const priorities = draft.actions.map(({ priority }) => priority)
    assert.deepEqual(priorities, priorities.toSorted((a, b) => a - b))
    for (const { reason, nextStep, link } of draft.actions) {
      assert.ok(reason && nextStep)
      assert.match(link, /^\/(profile|documents|eligibility|scholarships\/pre-matric)$/)
    }
    for (const [status, code, link] of [
      ['submitted', 'track_submission', `/applications/${submitted.id}`],
      ['approved', 'demo_decision', `/applications/${ownApp.id}`],
    ]) {
      const plan = reply.data.plans.find((entry) => entry.status === status)
      assert.deepEqual(plan.actions.map((entry) => entry.code), [code])
      assert.equal(plan.actions[0].link, link)
      assert.ok(!Object.hasOwn(plan, 'readinessPercentage'))
    }
    assert.match(reply.message, /demonstration only/)
    assert.doesNotMatch(JSON.stringify(reply), new RegExp(`${otherApp.id}|private\\.pdf|120000|Private Institution Name`))
    const otherPlan = (await answer('Give me a recovery plan', otherToken)).data.plans[0]
    assert.equal(otherPlan.status, 'rejected')
    assert.equal(otherPlan.link, `/applications/${otherApp.id}`)
    assert.equal(otherPlan.actions[0].code, 'demo_decision')
    const topClass = (await answer('Give me a Top Class recovery plan')).data.plans[0]
    assert.ok(topClass.actions.some(({ code, verificationStatus }) =>
      code === 'document_manual_review' && verificationStatus === 'manual_review'))
    assert.match((await answer('प्री मैट्रिक आवेदन की सुधार योजना')).message, /दस्तावेज़ डेमो सत्यापन में अस्वीकृत/)
    assert.match((await answer('Meri application ka recovery plan batao')).message, /sirf demonstration/)
    assert.deepEqual(await Promise.all([
      StudentProfile.find().lean(), Document.find().lean(), Application.find().lean(),
    ]), evidenceBefore)
  })

  await t.test('database failures are generic and distinct from empty results', async (subtest) => {
    subtest.mock.method(Application, 'find', () => { throw new Error('private database details') })
    const response = await query({ message: 'Track my application' })
    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { message: 'JAGO could not load the answer. Please try again.' })
  })

  await t.test('rate limit is account-scoped and returns retry guidance', async () => {
    const limited = await User.create({ name: 'Rate Test', email: 'rate@example.test', password: 'unused' })
    for (let count = 0; count < 30; count++) {
      assert.equal((await query({ message: 'Tell me about NFST' }, token(limited))).status, 200)
    }
    const response = await query({ message: 'Tell me about NFST' }, token(limited))
    assert.equal(response.status, 429)
    assert.ok(Number(response.headers.get('retry-after')) >= 1)
    assert.equal((await query({ message: 'Tell me about NFST' }, otherToken)).status, 200)
  })
})
