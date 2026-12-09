import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import mongoose from 'mongoose'
import Application from '../models/Application.js'

const runMongoTest = process.env.SCHOLARSETU_TEST_LOCAL_MONGO === '1'

function applicationFields() {
  return {
    studentId: new mongoose.Types.ObjectId(),
    scholarshipId: 'post-matric',
    cycleId: 'demo-2026-27',
  }
}

test('applications default to draft and validate identifiers, decisions, and history actors', async () => {
  const fields = applicationFields()
  const draft = new Application(fields)
  await draft.validate()
  assert.equal(draft.status, 'draft')
  assert.equal(draft.mode, 'demo')
  assert.equal(draft.submissionSnapshot, undefined)
  assert.equal(draft.statusHistory.length, 0)

  for (const scholarshipId of ['pre-matric', 'post-matric', 'top-class', 'nfst', 'nos']) {
    await new Application({ ...fields, scholarshipId }).validate()
  }
  for (const status of ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'withdrawn']) {
    await new Application({ ...fields, status }).validate()
  }

  const invalid = new Application({
    studentId: 'invalid-id', scholarshipId: 'unknown', cycleId: ' ', mode: 'official',
    status: 'awarded', statusHistory: [{ toStatus: 'unknown' }],
  })
  await assert.rejects(invalid.validate(), (error) => {
    for (const path of ['studentId', 'scholarshipId', 'cycleId', 'mode', 'status',
      'statusHistory.0.toStatus', 'statusHistory.0.actorId']) {
      assert.ok(error.errors[path], `expected validation error for ${path}`)
    }
    return true
  })
})

test('application snapshots persist and the unique index prevents concurrent duplicates', { skip: !runMongoTest }, async (t) => {
  const dbName = `scholarsetu_test_${randomUUID().replaceAll('-', '')}`
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 })
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })
  await Application.init()

  const fields = applicationFields()
  const now = new Date()
  const submitted = {
    ...fields,
    status: 'submitted',
    submittedAt: now,
    submissionSnapshot: {
      capturedAt: now,
      profile: { state: 'Odisha', socialCategory: 'ST', familyIncome: 120000, postMatricConfirmed: true },
      eligibility: {
        rulesVersion: 'test-rules-v1',
        status: 'Needs Verification',
        verification: ['An official check is outstanding.'],
        missingFields: ['institution'],
      },
      documentEvidence: [{
        documentId: new mongoose.Types.ObjectId(),
        documentType: 'Identity Proof',
        documentVersion: 'a'.repeat(64),
        verificationStatus: 'verified',
        verificationMethod: 'manual_demo_review',
        verificationTimestamp: now,
      }],
    },
    statusHistory: [{
      fromStatus: 'draft', toStatus: 'submitted', actorId: fields.studentId, remarks: 'Demo application submitted.',
    }],
  }
  const outcome = await Promise.allSettled([Application.create(submitted), Application.create(submitted)])
  assert.equal(outcome.filter(({ status }) => status === 'fulfilled').length, 1)
  assert.equal(outcome.find(({ status }) => status === 'rejected').reason.code, 11000)
  assert.equal(await Application.countDocuments(fields), 1)

  const snapshot = await Application.findOne(fields).lean()
  assert.equal(snapshot.mode, 'demo')
  assert.ok(snapshot.createdAt instanceof Date)
  assert.ok(snapshot.updatedAt instanceof Date)
  assert.equal(snapshot.status, 'submitted')
  assert.deepEqual(snapshot.submittedAt, now)
  assert.deepEqual(snapshot.submissionSnapshot.capturedAt, now)
  assert.deepEqual(snapshot.submissionSnapshot.profile, submitted.submissionSnapshot.profile)
  const { eligibility, documentEvidence } = snapshot.submissionSnapshot
  assert.equal(eligibility.rulesVersion, 'test-rules-v1')
  assert.equal(eligibility.status, 'Needs Verification')
  assert.deepEqual(eligibility.verification, ['An official check is outstanding.'])
  assert.deepEqual(eligibility.missingFields, ['institution'])
  assert.deepEqual(documentEvidence, submitted.submissionSnapshot.documentEvidence)
  assert.equal(snapshot.statusHistory.length, 1)
  const [history] = snapshot.statusHistory
  assert.ok(history.timestamp instanceof Date)
  assert.equal(history.fromStatus, 'draft')
  assert.equal(history.toStatus, 'submitted')
  assert.equal(String(history.actorId), String(fields.studentId))
  assert.equal(history.remarks, 'Demo application submitted.')

  await Application.create({ ...fields, studentId: new mongoose.Types.ObjectId() })
  await Application.create({ ...fields, scholarshipId: 'top-class' })
  await Application.create({ ...fields, cycleId: 'demo-2027-28' })
  assert.equal(await Application.countDocuments(), 4)
})
