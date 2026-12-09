import { demoApplicationCycleId } from '../../config/applicationCycles.js'
import { demoVerificationMethods } from '../../config/demoReadiness.js'
import { eligibilityRules } from '../../eligibility/eligibilityRules.js'
import Application from '../../models/Application.js'
import Document from '../../models/Document.js'
import StudentProfile from '../../models/StudentProfile.js'
import { assessPreparation, assessReadiness } from '../applicationReadiness.js'
import { buildPreparationRecoveryPlan, buildProgressedRecoveryPlan } from './recoveryPlanner.js'
import { simulatedDocumentTypes } from './simulationInput.js'

function summarizeEligibility({ status, conflicts, missingFields }) {
  return { status, hasPossibleScholarshipConflict: conflicts.length > 0, missingFields }
}

function describeCriterion(scholarshipId, rule, check, index) {
  const field = rule.type === 'income' ? 'familyIncome' : rule.type === 'conflict' ? 'receivesScholarship' : rule.field
  return { scholarshipId, index, type: rule.type, ...(field && { field }), ...check }
}

function summarizeReadiness({ canSubmit, readinessPercentage }) {
  return { canSubmit, readinessPercentage }
}

function compareScheme(scholarshipId, application, currentEvidence, simulatedEvidence, assumedTypes) {
  const status = application?.status ?? null
  const link = application ? `/applications/${application._id}` : `/scholarships/${scholarshipId}`
  const evaluate = (evidence) => status === 'draft'
    ? assessReadiness(application, evidence)
    : assessPreparation(scholarshipId, evidence)
  const current = evaluate(currentEvidence)
  const simulated = evaluate(simulatedEvidence)
  const rules = eligibilityRules[scholarshipId]
  const changedCriteria = []
  const remainingEligibilityCriteria = []
  for (const [index, after] of simulated.eligibility.checks.entries()) {
    const before = current.eligibility.checks[index]
    if (before.outcome !== after.outcome || before.message !== after.message
      || before.missingFields.join(',') !== after.missingFields.join(',')) {
      changedCriteria.push({
        current: describeCriterion(scholarshipId, rules[index], before, index),
        simulated: describeCriterion(scholarshipId, rules[index], after, index),
      })
    }
    if (after.outcome !== 'matched' || after.source.historical) {
      remainingEligibilityCriteria.push(describeCriterion(scholarshipId, rules[index], after, index))
    }
  }

  const documents = current.checks.filter(({ documentType }) => documentType).map((check) => {
    const { documentType, verificationStatus } = check
    const after = simulated.checks.find((entry) => entry.documentType === documentType)
    const assumedVerified = assumedTypes.has(documentType)
    return {
      documentType, current: { status: verificationStatus, passesDemoCheck: check.passed },
      simulated: { status: assumedVerified ? 'assumed_verified' : after.verificationStatus, passesDemoCheck: after.passed },
    }
  })

  const plan = { scholarshipId, status, link }
  // Real next steps always use saved evidence, including any barrier the scenario assumes away.
  const recovery = application && status !== 'draft' ? buildProgressedRecoveryPlan(plan)
    : buildPreparationRecoveryPlan(plan, current, currentEvidence.profile)
  return {
    scholarshipId,
    application: { status, link },
    eligibility: { current: summarizeEligibility(current.eligibility), simulated: summarizeEligibility(simulated.eligibility) },
    changedCriteria,
    documents,
    draftReadiness: status === 'draft'
      ? { current: summarizeReadiness(current), simulated: summarizeReadiness(simulated) } : null,
    remainingBarriers: {
      demoPreparation: simulated.checks.filter(({ passed }) => !passed).map(({ id }) => id),
      missingInformation: simulated.missingInformation,
      eligibilityCriteria: remainingEligibilityCriteria,
    },
    recommendedActions: recovery.actions,
  }
}

export async function simulateDecision(studentId, { profileChanges, assumeVerifiedDocuments }) {
  const profile = await StudentProfile.findOne({ user: studentId }).lean()
  if (!profile) return null
  const [wallet, applications] = await Promise.all([
    Document.find({ studentId, documentType: { $in: simulatedDocumentTypes } })
      .select('documentType verificationStatus verificationMethod -_id').lean(),
    Application.find({ studentId, cycleId: demoApplicationCycleId, mode: 'demo' })
      .select('scholarshipId status').lean(),
  ])
  const simulatedProfile = { ...profile, ...profileChanges }
  const recheckPostMatric = profile.postMatricConfirmed === true
    && !Object.hasOwn(profileChanges, 'postMatricConfirmed')
    && ['familyIncome', 'educationLevel', 'course'].some((field) => simulatedProfile[field] !== profile[field])
  if (recheckPostMatric) simulatedProfile.postMatricConfirmed = false

  const assumedTypes = new Set(assumeVerifiedDocuments)
  // Only the in-memory scenario uses accepted demo evidence for assumed documents.
  // The response labels those entries as assumptions and omits any verification method.
  const simulatedWallet = [
    ...wallet.filter(({ documentType }) => !assumedTypes.has(documentType)),
    ...assumeVerifiedDocuments.map((documentType) => ({
      documentType, verificationStatus: 'verified', verificationMethod: demoVerificationMethods[0],
    })),
  ]
  return {
    cycleId: demoApplicationCycleId,
    hypothetical: true,
    assumptions: { profileChanges, assumeVerifiedDocuments, recheckPostMatric },
    recommendationBasis: 'saved_records',
    comparisons: Object.keys(eligibilityRules).map((scholarshipId) => compareScheme(
      scholarshipId, applications.find((entry) => entry.scholarshipId === scholarshipId),
      { profile, wallet }, { profile: simulatedProfile, wallet: simulatedWallet }, assumedTypes,
    )),
  }
}
