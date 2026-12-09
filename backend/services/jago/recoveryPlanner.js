import { eligibilityRules } from '../../eligibility/eligibilityRules.js'
import StudentProfile from '../../models/StudentProfile.js'
import {
  assessPreparation, assessReadiness, getMissingProfileFields, loadReadinessEvidence,
} from '../applicationReadiness.js'

function action(code, priority, link, evidence = {}) {
  return { code, priority, link, ...evidence }
}

function profileAction(fields) {
  return fields.length ? [action('complete_profile', 2, '/profile', { fields, blocksDemoSubmission: true })] : []
}

function conflictActions(declaration) {
  if (declaration === 'No') return []
  return [action(declaration === 'Yes' ? 'scholarship_conflict' : 'missing_declaration', 1, '/profile',
    { blocksDemoSubmission: true })]
}

function preparationActions(scholarshipId, { checks, eligibility, missingInformation }, profile) {
  const actions = profileAction(missingInformation.profileFields.filter((field) => field !== 'receivesScholarship'))
  if (checks.some(({ id, passed }) => id === 'scholarship_conflict' && !passed)) {
    actions.push(...conflictActions(profile.receivesScholarship))
  }
  for (const { documentType, verificationStatus, passed } of checks) {
    if (!documentType || passed) continue
    const priority = ['manual_review', 'verified'].includes(verificationStatus) ? 4 : 3
    actions.push(action('document_' + verificationStatus, priority, '/documents',
      { documentType, verificationStatus, blocksDemoSubmission: true }))
  }

  const officialChecks = []
  for (const [index, check] of eligibility.checks.entries()) {
    const rule = eligibilityRules[scholarshipId][index]
    if (rule.type === 'conflict' || (check.outcome === 'matched' && !check.source.historical)) continue
    const criterion = { scholarshipId, index, message: check.message, reason: check.reason,
      ...(rule.type === 'income' && { incomeLimit: check.incomeLimit, historicalLimit: check.historicalLimit }) }
    const field = rule.type === 'income' ? 'familyIncome' : rule.field
    if (check.outcome === 'matched' || check.officialVerification) {
      officialChecks.push(criterion)
      continue
    }
    const fields = [...new Set((check.missingFields.length ? check.missingFields : [field])
      .filter(Boolean).map((key) => key === 'region' ? 'state' : key))]
    const code = check.blocking ? 'eligibility_mismatch' : check.missingFields.length ? 'eligibility_missing' : 'eligibility_review'
    actions.push(action(code, check.blocking ? 1 : 3, code === 'eligibility_missing' ? '/profile' : '/eligibility',
      { fields, criteria: [criterion], blocksDemoSubmission: check.blocking }))
  }
  if (officialChecks.length) {
    actions.push(action('official_checks', 4, `/scholarships/${scholarshipId}`,
      { criteria: officialChecks, blocksDemoSubmission: false }))
  }
  return actions
}

async function planForScheme(studentId, scholarshipId, application) {
  const link = application ? `/applications/${application._id}` : `/scholarships/${scholarshipId}`
  const status = application?.status ?? null
  const plan = { scholarshipId, status, link }
  if (application && status !== 'draft') return buildProgressedRecoveryPlan(plan)

  const evidence = await loadReadinessEvidence({ studentId, scholarshipId })
  const readiness = application ? assessReadiness(application, evidence) : assessPreparation(scholarshipId, evidence)
  return buildPreparationRecoveryPlan(plan, readiness, evidence.profile)
}

export function buildProgressedRecoveryPlan(plan) {
  const { status, link } = plan
  const code = ['approved', 'rejected'].includes(status) ? 'demo_decision'
    : status === 'withdrawn' ? 'withdrawn' : 'track_submission'
  return { ...plan, actions: [action(code, 1, link, { status })] }
}

export function buildPreparationRecoveryPlan(plan, readiness, profile) {
  const actions = preparationActions(plan.scholarshipId, readiness, profile)
  if (!plan.status) actions.push(action('start_draft', 5, plan.link))
  if (readiness.canSubmit) actions.push(action('review_draft', 5, plan.link))
  return {
    ...plan,
    ...(plan.status === 'draft' && { canSubmit: readiness.canSubmit, readinessPercentage: readiness.readinessPercentage }),
    actions: actions.sort((first, second) => first.priority - second.priority),
  }
}

export async function buildRecoveryPlans(studentId, scholarshipId, applications) {
  if (applications.length) {
    return Promise.all(applications.map((application) => planForScheme(studentId, application.scholarshipId, application)))
  }
  if (scholarshipId) return [await planForScheme(studentId, scholarshipId)]

  const profile = await StudentProfile.findOne({ user: studentId }).lean() ?? {}
  return [{
    scholarshipId: null, status: null, link: '/scholarships',
    actions: [
      ...conflictActions(profile.receivesScholarship),
      ...profileAction(getMissingProfileFields(profile).filter((field) => field !== 'receivesScholarship')),
      action('browse_scholarships', 5, '/scholarships'),
    ],
  }]
}
