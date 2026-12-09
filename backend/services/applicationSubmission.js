import mongoose from 'mongoose'
import { demoDocumentsByScheme, demoReadinessPolicyVersion, demoVerificationMethods } from '../config/demoReadiness.js'
import { eligibilityRulesVersion } from '../eligibility/eligibilityRules.js'
import Application from '../models/Application.js'
import Document from '../models/Document.js'
import StudentProfile from '../models/StudentProfile.js'
import { assessReadiness, loadReadinessEvidence } from './applicationReadiness.js'
import { documentVersion } from './documentStorage.js'

function submissionSnapshot(application, evidence, readiness, timestamp) {
  const { scholarshipId, cycleId } = application
  const { eligibility } = readiness
  return {
    capturedAt: timestamp,
    // The nested schema keeps only the allowlisted profile answers.
    profile: evidence.profile,
    eligibility: {
      ...eligibility,
      rulesVersion: eligibilityRulesVersion,
      advisoryChecks: eligibility.checks.filter(({ outcome, source, blocking }) =>
        !blocking && (outcome !== 'matched' || source.historical)),
    },
    documentEvidence: evidence.wallet.map((document) => ({
      documentId: document._id,
      documentType: document.documentType,
      documentVersion: documentVersion(document.storedFileName),
      verificationStatus: document.verificationStatus,
      verificationMethod: document.verificationMethod,
      verificationTimestamp: document.verificationTimestamp,
    })),
    demoPolicy: {
      version: demoReadinessPolicyVersion,
      cycleId,
      requiredDocumentTypes: demoDocumentsByScheme[scholarshipId],
      acceptedVerificationMethods: demoVerificationMethods,
      requiresNoDeclaredScholarship: true,
    },
  }
}

export async function submitApplicationDraft(id, studentId) {
  return mongoose.connection.transaction(async (session) => {
    const owner = { _id: id, studentId }
    const application = await Application.findOne(owner).session(session).lean()
    if (!application) return { outcome: 'missing' }
    if (application.status !== 'draft') return { outcome: 'conflict' }

    const evidence = await loadReadinessEvidence(application, session)
    const readiness = assessReadiness(application, evidence)
    if (!readiness.canSubmit) return { outcome: 'blocked', readiness }

    // Take write locks on the exact records read by readiness. A concurrent edit,
    // replacement, deletion, or review of one of these records triggers a write
    // conflict, so the transaction retries the readiness check on fresh data.
    const submissionGuard = new mongoose.Types.ObjectId()
    const options = { session, timestamps: false }
    const profile = await StudentProfile.updateOne({ _id: evidence.profile._id, user: studentId },
      { $set: { submissionGuard } }, options)
    const wallet = await Document.updateMany({
      studentId, _id: { $in: evidence.wallet.map(({ _id }) => _id) },
    }, { $set: { submissionGuard } }, options)
    if (profile.matchedCount !== 1 || wallet.matchedCount !== evidence.wallet.length) {
      // Abort rather than committing any guard writes without the application.
      const error = new Error('Submission evidence changed.')
      error.code = 'SUBMISSION_EVIDENCE_CHANGED'
      throw error
    }

    const timestamp = new Date()
    const submitted = await Application.findOneAndUpdate({ ...owner, status: 'draft' }, {
      $set: {
        status: 'submitted',
        submittedAt: timestamp,
        submissionSnapshot: submissionSnapshot(application, evidence, readiness, timestamp),
      },
      $push: {
        statusHistory: {
          fromStatus: 'draft', toStatus: 'submitted', actorId: studentId, timestamp,
          remarks: 'Submitted to the ScholarSetu demonstration.',
        },
      },
    }, { session, returnDocument: 'after', runValidators: true })
    if (!submitted) {
      const error = new Error('Draft status changed.')
      error.code = 'SUBMISSION_EVIDENCE_CHANGED'
      throw error
    }
    return { outcome: 'submitted', application: submitted }
  }, { readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } })
}
