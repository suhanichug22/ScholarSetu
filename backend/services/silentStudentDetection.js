import { demoApplicationCycleId } from '../config/applicationCycles.js'
import { demoDocumentsByScheme, profileCompletionFields } from '../config/demoReadiness.js'
import { eligibilityStatuses } from '../eligibility/eligibilityEngine.js'
import { eligibilityRules } from '../eligibility/eligibilityRules.js'
import Application from '../models/Application.js'
import Document from '../models/Document.js'
import StudentProfile from '../models/StudentProfile.js'
import User from '../models/User.js'
import { assessPreparation, assessReadiness } from './applicationReadiness.js'
import { draftInactivityCutoff, inactiveDraftActivity } from './draftInactivity.js'
import { buildPreparationRecoveryPlan } from './jago/recoveryPlanner.js'
import { formatRecoveryPlans } from '../../shared/jago/recoveryResponses.mjs'

export const detectionReasons = [
  'potentially_eligible_without_application', 'incomplete_profile', 'missing_documents', 'rejected_documents', 'inactive_draft',
]
const recoveryActionsByReason = {
  potentially_eligible_without_application: ['start_draft'],
  incomplete_profile: ['complete_profile', 'eligibility_missing', 'missing_declaration'],
  missing_documents: ['document_missing'],
  rejected_documents: ['document_rejected'],
  inactive_draft: [],
}

const batchSize = 200
const profileFields = [...new Set([
  'user', ...profileCompletionFields, 'scholarshipName',
  ...Object.values(eligibilityRules).flat().flatMap(({ field, requiredFields = [] }) => [field, ...requiredFields]),
].filter((field) => field && field !== 'region'))].join(' ')

function groupByStudent(records) {
  const groups = new Map()
  for (const record of records) {
    const id = String(record.studentId)
    const group = groups.get(id) ?? []
    group.push(record)
    groups.set(id, group)
  }
  return groups
}

function hasPreliminaryScopeMatch(scholarshipId, eligibility) {
  if (eligibility.status === eligibilityStatuses.potential) return true
  if (eligibility.status !== eligibilityStatuses.verification) return false
  // Check the evaluator's outcomes on current rules that can explicitly rule a student out.
  // Missing answers and historical rules cannot establish a scope match.
  const scopeChecks = eligibility.checks.filter(({ source }, index) => {
    const rule = eligibilityRules[scholarshipId][index]
    return !source.historical && (rule.type === 'school-class' || rule.reject?.length)
  })
  return scopeChecks.length > 0 && scopeChecks.every(({ outcome }) => outcome === 'matched')
}

function detectBarriers(scholarshipId, application, evidence, cutoff) {
  if (application && application.status !== 'draft') return null
  const readiness = application ? assessReadiness(application, evidence) : assessPreparation(scholarshipId, evidence)
  const { eligibility, missingInformation, checks } = readiness
  if (!application && eligibility.status === eligibilityStatuses.ineligible) return null

  const reasons = []
  const potentialMatch = !application && hasPreliminaryScopeMatch(scholarshipId, eligibility)
  if (potentialMatch) {
    reasons.push({
      code: 'potentially_eligible_without_application',
      message: 'Recorded answers support a preliminary scheme match, and no application exists for this demo cycle.',
      eligibilityStatus: eligibility.status,
    })
  }
  const missingFields = [...new Set([...missingInformation.profileFields, ...missingInformation.eligibilityFields])]
  if (missingFields.length) reasons.push({
    code: 'incomplete_profile', message: 'Profile information needed for readiness or preliminary eligibility is missing.', fields: missingFields,
  })

  if (application || potentialMatch) {
    for (const [status, code, message] of [
      ['missing', 'missing_documents', 'Required demo documents are missing from the wallet.'],
      ['rejected', 'rejected_documents', 'Required documents were rejected during demo wallet verification.'],
    ]) {
      const documentTypes = checks.filter(({ verificationStatus }) => verificationStatus === status)
        .map(({ documentType }) => documentType)
      if (documentTypes.length) reasons.push({ code, message, documentTypes })
    }
  }

  const lastActivityAt = inactiveDraftActivity(application, cutoff)
  if (lastActivityAt) {
    reasons.push({
      code: 'inactive_draft',
      message: 'The draft has had no recorded application update within the configured inactivity period.',
      lastActivityAt,
    })
  }
  return reasons.length ? { readiness, reasons } : null
}

function detectionRow(studentId, scholarshipId, application, profile, { readiness, reasons }) {
  const status = application?.status ?? null
  const link = application ? `/applications/${application._id}` : `/scholarships/${scholarshipId}`
  const plan = buildPreparationRecoveryPlan({ scholarshipId, status, link }, readiness, profile)
  const actionCodes = new Set(reasons.flatMap(({ code }) => recoveryActionsByReason[code]))
  const permittedActions = plan.actions.filter(({ code }) => actionCodes.has(code))
  const [localized] = formatRecoveryPlans([{ ...plan, actions: permittedActions }], 'en')
  const recommendedActions = localized.actions.map(({ code, priority, link: studentLink, nextStep, fields, documentType }) =>
    ({ code, priority, studentLink, nextStep, fields, documentType }))
  if (reasons.some(({ code }) => code === 'inactive_draft')) {
    recommendedActions.push({
      code: 'resume_draft', priority: 5, studentLink: link,
      nextStep: 'Open the existing demo draft and review the current readiness checklist before continuing.',
    })
  }
  return { studentId, scholarshipId, applicationStatus: status, reasons, recommendedActions }
}

export async function detectSilentStudents({ scholarshipIds, reason, inactivityDays, offset, limit, now = new Date() }) {
  const cutoff = draftInactivityCutoff(now, inactivityDays)
  const documentTypes = [...new Set(scholarshipIds.flatMap((id) => demoDocumentsByScheme[id]))]
  const counts = Object.fromEntries(detectionReasons.map((code) => [code, 0]))
  const results = []
  let total = 0
  let studentCount = 0
  let after

  // Summary counts cover the entire filtered result. Read bounded batches and retain only the requested page.
  while (true) {
    const users = await User.find({ role: 'student', ...(after && { _id: { $gt: after } }) })
      .select('_id').sort({ _id: 1 }).limit(batchSize).lean()
    if (!users.length) break
    const ids = users.map(({ _id }) => _id)
    const [profiles, applications, documents] = await Promise.all([
      StudentProfile.find({ user: { $in: ids } }).select(profileFields).lean(),
      Application.find({ studentId: { $in: ids }, scholarshipId: { $in: scholarshipIds }, mode: 'demo', cycleId: demoApplicationCycleId })
        .select('studentId scholarshipId status createdAt updatedAt').lean(),
      Document.find({ studentId: { $in: ids }, documentType: { $in: documentTypes } })
        .select('studentId documentType verificationStatus verificationMethod -_id').lean(),
    ])
    const profilesByStudent = new Map(profiles.map((profile) => [String(profile.user), profile]))
    const applicationsByStudent = groupByStudent(applications)
    const walletsByStudent = groupByStudent(documents)

    for (const { _id } of users) {
      const studentId = String(_id)
      const profile = profilesByStudent.get(studentId) ?? {}
      const wallet = walletsByStudent.get(studentId) ?? []
      const studentApplications = applicationsByStudent.get(studentId) ?? []
      const previousTotal = total
      for (const scholarshipId of scholarshipIds) {
        const application = studentApplications.find((entry) => entry.scholarshipId === scholarshipId)
        const detection = detectBarriers(scholarshipId, application, { profile, wallet }, cutoff)
        if (!detection || (reason && !detection.reasons.some(({ code }) => code === reason))) continue

        for (const { code } of detection.reasons) counts[code] += 1
        if (total >= offset && results.length < limit) {
          results.push(detectionRow(studentId, scholarshipId, application, profile, detection))
        }
        total += 1
      }
      if (total > previousTotal) studentCount += 1
    }
    if (users.length < batchSize) break
    after = ids.at(-1)
  }

  return {
    mode: 'demo', cycleId: demoApplicationCycleId, evaluatedAt: now, inactivityDays, inactivityCutoff: cutoff,
    summary: { matches: total, students: studentCount, byReason: counts },
    pagination: { offset, limit, nextOffset: offset + results.length < total ? offset + results.length : null },
    results,
    notice: 'Preliminary demo signals only. The inactivity cutoff is an internal ScholarSetu threshold. Confirm official deadlines with the scheme provider.',
  }
}
