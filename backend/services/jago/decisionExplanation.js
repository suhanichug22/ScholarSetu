import { scholarships } from '../../../shared/scholarships.mjs'
import { demoApplicationCycleId } from '../../config/applicationCycles.js'
import { demoReadinessPolicyVersion } from '../../config/demoReadiness.js'
import { eligibilityStatuses, evaluateEligibility } from '../../eligibility/eligibilityEngine.js'
import { eligibilityRules, eligibilityRulesVersion, scholarshipProfileQuestions } from '../../eligibility/eligibilityRules.js'
import { profileAnswers } from '../../eligibility/profileAnswers.js'
import Application from '../../models/Application.js'
import { assessPreparation, assessReadiness, loadReadinessEvidence } from '../applicationReadiness.js'
import { buildPreparationRecoveryPlan, buildProgressedRecoveryPlan } from './recoveryPlanner.js'

const criterionPurpose = {
  socialCategory: 'The scheme serves students in the published social category.',
  educationLevel: 'The scheme covers specific levels of study.',
  course: 'Pre-Matric covers specific school classes.',
  familyIncome: 'The published income rule defines the financial scope and may have exceptions.',
  receivesScholarship: 'Overlap rules govern whether this award can be held alongside another award.',
  postMatricConfirmed: 'Qualifying exams, course recognition, domicile and overlap rules affect whether the study is covered.',
  preMatricSchool: 'Recognition of the school is a condition in the cited guidance.',
  topClassCourse: 'The Ministry limits awards to listed institutions, courses and qualifying admissions.',
  fellowshipResearch: 'The fellowship supports qualifying research programmes.',
  fellowshipQualifications: 'The qualifying degree marks and age affect fellowship eligibility.',
  studyAbroad: 'This scheme supports study abroad.',
  overseasQualifications: 'Selection depends on the programme, admission and qualifying credentials for the relevant year.',
}

function profileField(field) {
  return field === 'region' ? 'state' : field
}

function explainCriterion(scholarshipId, rule, check, index) {
  const field = rule.field ?? (rule.type === 'income' ? 'familyIncome'
    : rule.type === 'conflict' ? 'receivesScholarship' : null)
  const missingFields = [...new Set(check.missingFields.map(profileField))]
  const actionable = missingFields.length > 0
  const needsOfficialConfirmation = check.source.historical || check.officialVerification
    || (check.outcome === 'verification' && !actionable)
  let barrier = null
  if (actionable) barrier = 'actionable'
  else if (needsOfficialConfirmation) barrier = 'requires_official_confirmation'
  else if (check.outcome === 'unmet') barrier = 'non_actionable_current_circumstances'
  return {
    ruleIndex: index,
    scholarshipId,
    reason: check.reason,
    ...(rule.type === 'income' && { incomeLimit: check.incomeLimit, historicalLimit: check.historicalLimit }),
    type: rule.type,
    field,
    outcome: check.outcome,
    explanation: check.message,
    requirement: scholarshipProfileQuestions[field]?.label ?? rule.pending,
    whyItMatters: criterionPurpose[field] ?? 'The provider must resolve this scheme condition before making an official decision.',
    missingFields,
    barrier,
    needsOfficialConfirmation,
    blocksDemoReadiness: check.blocking,
    source: check.source,
  }
}

function explainDemoCheck({ id, passed, message, nextAction, documentType, verificationStatus }, profile) {
  let barrier = null
  if (!passed) {
    if (id === 'preliminary_eligibility' || verificationStatus === 'manual_review') {
      barrier = 'non_actionable_current_circumstances'
    } else if (id === 'scholarship_conflict' && profile.receivesScholarship === 'Yes') {
      barrier = 'requires_official_confirmation'
    } else {
      barrier = 'actionable'
    }
  }
  return { id, passed, message, nextAction, barrier, ...(documentType && { documentType, verificationStatus }) }
}

export function buildDecisionExplanation(scholarshipId, evidence, application) {
  const readiness = application?.status === 'draft'
    ? assessReadiness(application, evidence) : assessPreparation(scholarshipId, evidence)
  const { eligibility, missingInformation } = readiness
  const criteria = eligibility.checks.map((check, index) => explainCriterion(scholarshipId, eligibilityRules[scholarshipId][index], check, index))
  const failedCriteria = criteria.filter(({ outcome }) => outcome === 'unmet')
  const unresolvedOfficialRequirements = criteria.filter(({ needsOfficialConfirmation }) => needsOfficialConfirmation)
  const status = application?.status ?? null
  const link = application ? `/applications/${application._id}` : `/scholarships/${scholarshipId}`
  const plan = { scholarshipId, status, link }
  const actions = status && status !== 'draft'
    ? buildProgressedRecoveryPlan(plan).actions
    : buildPreparationRecoveryPlan(plan, readiness, evidence.profile).actions.filter(({ code }) =>
      !['eligibility_mismatch', 'eligibility_review', 'official_checks'].includes(code)
      && (code !== 'start_draft' || failedCriteria.length === 0))
  if (unresolvedOfficialRequirements.length) {
    actions.push({ code: 'official_checks', priority: 4, link: `/scholarships/${scholarshipId}`,
      ruleIndexes: unresolvedOfficialRequirements.map(({ ruleIndex }) => ruleIndex),
      criteria: unresolvedOfficialRequirements })
    actions.sort((first, second) => first.priority - second.priority)
  }

  const alternatives = evaluateEligibility(profileAnswers(evidence.profile))
    .filter(({ id, status: result }) => id !== scholarshipId && result !== eligibilityStatuses.ineligible)
    .sort((first, second) => Number(second.status === eligibilityStatuses.potential) - Number(first.status === eligibilityStatuses.potential))
    .map(({ id, status: result, missingFields, checks, sources }) => {
      const { name, source } = scholarships.find((scheme) => scheme.id === id)
      return {
        scholarshipId: id, name, status: result,
        matchedCriterionCount: checks.filter(({ outcome }) => outcome === 'matched').length,
        missingFields: [...new Set(missingFields.map(profileField))],
        rulesVersion: eligibilityRulesVersion, sources, schemePortal: source, link: `/scholarships/${id}`,
      }
    })
  const decision = ['approved', 'rejected'].includes(status)
    ? application.statusHistory?.findLast(({ toStatus }) => toStatus === status) : null

  return {
    scholarshipId,
    preliminaryEligibility: {
      basis: 'saved_profile', status: eligibility.status, rulesVersion: eligibilityRulesVersion,
      matchedCriteria: criteria.filter(({ outcome }) => outcome === 'matched'),
      failedCriteria,
      missingInformation: { fields: missingInformation.eligibilityFields,
        criteria: criteria.filter(({ missingFields }) => missingFields.length) },
      unresolvedOfficialRequirements,
    },
    demoReadiness: {
      mode: 'demo',
      policyVersion: demoReadinessPolicyVersion,
      readinessPercentage: readiness.readinessPercentage ?? null,
      canSubmit: readiness.canSubmit ?? null,
      preparationChecks: readiness.checks.map((check) => explainDemoCheck(check, evidence.profile)),
      missingProfileFields: missingInformation.profileFields,
    },
    hypotheticalSimulation: { endpoint: '/api/jago/simulate', method: 'POST', evaluated: false },
    administrativeDecision: application ? {
      mode: 'demo', status, cycleId: application.cycleId, link,
      recordedDecision: ['approved', 'rejected'].includes(status)
        ? { status, remarks: decision?.remarks ?? null, timestamp: decision?.timestamp ?? null } : null,
      submissionRulesVersion: application.submissionSnapshot?.eligibility?.rulesVersion ?? null,
    } : null,
    recommendedActions: actions,
    alternatives,
  }
}

export async function explainScholarshipDecision(studentId, scholarshipId) {
  const [evidence, application] = await Promise.all([
    loadReadinessEvidence({ studentId, scholarshipId }),
    Application.findOne({ studentId, scholarshipId, cycleId: demoApplicationCycleId, mode: 'demo' })
      .select('scholarshipId cycleId status statusHistory.toStatus statusHistory.remarks statusHistory.timestamp submissionSnapshot.eligibility.rulesVersion')
      .lean(),
  ])
  if (!evidence.profile._id) return null
  return buildDecisionExplanation(scholarshipId, evidence, application)
}
