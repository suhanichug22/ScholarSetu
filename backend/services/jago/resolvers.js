import { ministryScholarships, scholarships } from '../../../shared/scholarships.mjs'
import { demoApplicationCycleId } from '../../config/applicationCycles.js'
import { demoDocumentsByScheme, demoVerificationMethods } from '../../config/demoReadiness.js'
import { evaluateEligibility, evaluateScheme } from '../../eligibility/eligibilityEngine.js'
import { eligibilityRules } from '../../eligibility/eligibilityRules.js'
import { profileAnswers } from '../../eligibility/profileAnswers.js'
import Application from '../../models/Application.js'
import Document from '../../models/Document.js'
import StudentProfile from '../../models/StudentProfile.js'
import { evaluateApplicationReadiness } from '../applicationReadiness.js'
import { buildRecoveryPlans } from './recoveryPlanner.js'
import { explainScholarshipDecision } from './decisionExplanation.js'

function references(scheme) {
  if (!scheme) return [ministryScholarships]
  const cited = new Map(eligibilityRules[scheme.id].map(({ source }) => [
    source.url, { label: scheme.name, ...source },
  ]))
  cited.set(scheme.source.url, { ...cited.get(scheme.source.url), ...scheme.source })
  return [...cited.values()]
}

function ownedApplications(studentId, scholarshipId) {
  const filter = { studentId, mode: 'demo', cycleId: demoApplicationCycleId }
  if (scholarshipId) filter.scholarshipId = scholarshipId
  return Application.find(filter).select('scholarshipId cycleId status submittedAt').sort({ updatedAt: -1, _id: -1 }).lean()
}

function applicationSummary(application) {
  return {
    scholarshipId: application.scholarshipId,
    cycleId: application.cycleId,
    status: application.status,
    submittedAt: application.submittedAt ?? null,
    link: `/applications/${application._id}`,
  }
}

const resolvers = {
  scholarship_info: ({ scheme }) => ({
    key: scheme ? 'schemeInfo' : 'catalog',
    data: { scholarships: (scheme ? [scheme] : scholarships).map(({ id, name }) => ({ id, name })) },
  }),
  async eligibility({ studentId, scheme }) {
    const profile = await StudentProfile.findOne({ user: studentId }).lean()
    if (!profile) return { key: 'missingProfile', links: ['/profile'] }
    const answers = profileAnswers(profile)
    const evaluations = scheme ? [evaluateScheme(scheme.id, answers)] : evaluateEligibility(answers)
    return {
      key: 'eligibility',
      data: { evaluations: evaluations.map(({ id, status, missingFields }) => ({
        scholarshipId: id, status, missingAnswerCount: missingFields.length,
      })) },
      links: ['/profile', '/eligibility'],
    }
  },
  async required_documents({ studentId, scheme }) {
    if (!scheme) return { key: 'chooseScheme' }
    const required = demoDocumentsByScheme[scheme.id]
    const wallet = await Document.find({ studentId, documentType: { $in: required } })
      .select('documentType verificationStatus verificationMethod -_id').lean()
    const documents = required.map((documentType) => {
      const entry = wallet.find((document) => document.documentType === documentType)
      return {
        documentType,
        status: entry?.verificationStatus ?? 'missing',
        acceptedForDemo: entry?.verificationStatus === 'verified' && demoVerificationMethods.includes(entry.verificationMethod),
      }
    })
    return { key: 'documents', data: { documents }, links: ['/documents'] }
  },
  async readiness({ studentId, scheme }) {
    if (!scheme) return { key: 'chooseScheme' }
    const [application] = await ownedApplications(studentId, scheme.id)
    if (!application) return { key: 'noApplication', links: [`/scholarships/${scheme.id}`] }
    const summary = applicationSummary(application)
    if (application.status !== 'draft') {
      return { key: 'alreadyProgressed', data: { applications: [summary] }, links: [summary.link] }
    }
    const readiness = await evaluateApplicationReadiness({ ...application, studentId })
    return {
      key: readiness.canSubmit ? 'ready' : 'blocked',
      data: {
        canSubmit: readiness.canSubmit,
        blockers: readiness.blockingIssues.map(({ id, documentType, verificationStatus }) => (
          documentType ? { documentType, status: verificationStatus } : { code: id }
        )),
      },
      links: [summary.link, '/profile', '/documents'],
    }
  },
  async application_status({ studentId, scheme }) {
    const applications = (await ownedApplications(studentId, scheme?.id)).map(applicationSummary)
    return applications.length
      ? { key: 'statuses', data: { applications }, links: ['/applications'] }
      : { key: 'noApplication', links: ['/applications'] }
  },
  async recovery_plan({ studentId, scheme }) {
    const applications = await ownedApplications(studentId, scheme?.id)
    return { key: 'recoveryPlan', data: { plans: await buildRecoveryPlans(studentId, scheme?.id, applications) } }
  },
  async explain_decision({ studentId, scheme }) {
    if (!scheme) return { key: 'chooseScheme' }
    const explanation = await explainScholarshipDecision(studentId, scheme.id)
    if (!explanation) return { key: 'missingProfile', links: ['/profile'] }
    return {
      key: 'decisionExplanation', data: explanation,
      links: [`/scholarships/${scheme.id}`, '/profile', '/eligibility'],
    }
  },
  simulate_decision: () => ({ key: 'simulationGuide', data: { endpoint: '/api/jago/simulate', method: 'POST' } }),
  clarify: () => ({ key: 'chooseScheme' }),
  unsupported: () => ({ key: 'unsupported' }),
}

export async function resolveIntent({ intent, scholarshipId, schemes, studentId }) {
  const scheme = scholarships.find(({ id }) => id === scholarshipId)
  const result = await resolvers[intent]({ scheme, studentId })
  if (result.key === 'chooseScheme') {
    result.data = { scholarships: scholarships.filter(({ id }) => !schemes || schemes.includes(id)).map(({ id, name }) => ({ id, name })) }
  }
  const sources = intent === 'eligibility' && !scheme && result.data?.evaluations
    ? [...new Map(scholarships.flatMap(references).map((source) => [source.url, source])).values()]
    : references(scheme)
  return { ...result, scheme, sources }
}
