import { demoDocumentsByScheme, demoVerificationMethods, profileCompletionFields } from '../config/demoReadiness.js'
import { evaluateScheme } from '../eligibility/eligibilityEngine.js'
import { eligibilityRules } from '../eligibility/eligibilityRules.js'
import { profileAnswers } from '../eligibility/profileAnswers.js'
import Document from '../models/Document.js'
import StudentProfile from '../models/StudentProfile.js'

const documentActions = {
  missing: 'Upload the required document in your Document Wallet.',
  pending: 'Request verification or manual review in your Document Wallet.',
  rejected: 'Replace the rejected document and request verification again.',
  manual_review: 'Wait for manual demo review.',
  verified: 'The recorded verification method needs to be confirmed for this demo.',
}

function check(id, passed, message, nextAction) {
  return { id, passed, message, nextAction: passed ? null : nextAction }
}

export async function loadReadinessEvidence({ studentId, scholarshipId }, session = null) {
  const requiredTypes = demoDocumentsByScheme[scholarshipId]
  // MongoDB operations on a transaction session must run sequentially.
  const profile = await StudentProfile.findOne({ user: studentId }).session(session).lean()
  const wallet = await Document.find({ studentId, documentType: { $in: requiredTypes } })
    .select('documentType storedFileName verificationStatus verificationMethod verificationTimestamp')
    .session(session).lean()
  return { profile: profile ?? {}, wallet }
}

export async function evaluateApplicationReadiness(application) {
  return assessReadiness(application, await loadReadinessEvidence(application))
}

export function getMissingProfileFields(profile) {
  const profileFields = profile.receivesScholarship === 'Yes'
    ? [...profileCompletionFields, 'scholarshipName']
    : profileCompletionFields
  return profileFields.filter((field) => profile[field] == null || profile[field] === '')
}

export function assessPreparation(scholarshipId, { profile, wallet }) {
  const requiredTypes = demoDocumentsByScheme[scholarshipId]
  const missingProfileFields = getMissingProfileFields(profile)
  const eligibility = evaluateScheme(scholarshipId, profileAnswers(profile))
  const rules = eligibilityRules[scholarshipId]
  const eligibilityChecks = eligibility.checks.map((item, index) => {
    const rule = rules[index]
    // Only explicit scope mismatches from non-historical rules can block the demo.
    const blocking = item.outcome === 'unmet' && !item.source.historical
      && (rule.type === 'choice' || rule.type === 'school-class')
    return { ...item, blocking }
  })
  const documents = requiredTypes.map((documentType) => {
    const document = wallet.find((entry) => entry.documentType === documentType)
    const verificationStatus = document?.verificationStatus ?? 'missing'
    const verificationMethod = document?.verificationMethod ?? null
    const passed = verificationStatus === 'verified' && demoVerificationMethods.includes(verificationMethod)
    return {
      ...check(documentType, passed, `${documentType}: ${verificationStatus}.`, documentActions[verificationStatus]),
      documentType, verificationStatus, verificationMethod,
    }
  })

  const checks = [
    check('profile', missingProfileFields.length === 0, 'Required demo profile fields must be complete.', 'Update your student profile.'),
    check('preliminary_eligibility', !eligibilityChecks.some(({ blocking }) => blocking),
      'Preliminary scheme scope must have no explicit mismatch.', 'Review the eligibility checks and correct any inaccurate profile answers.'),
    check('scholarship_conflict', profile.receivesScholarship === 'No',
      'The demo requires a declaration of no current scholarship to proceed.',
      'Check that your scholarship declaration is accurate. Consult the scheme provider about any overlap.'),
    ...documents,
  ]
  const missingEligibilityFields = [...new Set(eligibility.missingFields.map((field) => field === 'region' ? 'state' : field))]
  return {
    checks,
    eligibility: { ...eligibility, checks: eligibilityChecks },
    missingInformation: { profileFields: missingProfileFields, eligibilityFields: missingEligibilityFields },
  }
}

export function assessReadiness(application, evidence) {
  const { _id, scholarshipId, status } = application
  const preparation = assessPreparation(scholarshipId, evidence)
  const checks = [
    check('draft', status === 'draft', 'The application must be a draft.', 'Check the current application status.'),
    ...preparation.checks,
  ]
  const blockingIssues = checks.filter(({ passed }) => !passed)
  const advisoryChecks = preparation.eligibility.checks.filter(({ outcome, source, blocking }) =>
    !blocking && (outcome !== 'matched' || source.historical))
  const nextActions = [...new Set(blockingIssues.map(({ nextAction }) => nextAction))]
  if (advisoryChecks.length) nextActions.push('Confirm unresolved or historical criteria with the scheme provider before any official application.')

  return {
    applicationId: String(_id),
    scholarshipId,
    mode: 'demo',
    readinessPercentage: Math.round(100 * (checks.length - blockingIssues.length) / checks.length),
    canSubmit: blockingIssues.length === 0,
    checks,
    eligibility: preparation.eligibility,
    blockingIssues,
    missingInformation: preparation.missingInformation,
    nextActions,
    notice: 'ScholarSetu demo readiness only. Wallet verification and preliminary eligibility do not establish document authenticity or official eligibility.',
  }
}
