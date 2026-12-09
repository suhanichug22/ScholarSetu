import { demoApplicationCycleId } from '../config/applicationCycles.js'
import { demoDocumentsByScheme } from '../config/demoReadiness.js'
import { verifiedScholarshipDeadlines } from '../config/verifiedScholarshipDeadlines.js'
import Application from '../models/Application.js'
import Document from '../models/Document.js'
import StudentProfile from '../models/StudentProfile.js'
import { assessReadiness, getMissingProfileFields } from './applicationReadiness.js'
import { draftInactivityCutoff, inactiveDraftActivity } from './draftInactivity.js'

const dayMs = 86_400_000

export async function loadReminderEvidence(studentId) {
  const [profile, wallet, applications] = await Promise.all([
    StudentProfile.findOne({ user: studentId }).lean(),
    Document.find({ studentId }).select('documentType verificationStatus verificationMethod verificationRemarks verificationTimestamp uploadedAt').lean(),
    Application.find({ studentId, mode: 'demo', cycleId: demoApplicationCycleId, scholarshipId: { $in: Object.keys(demoDocumentsByScheme) } })
      .select('scholarshipId cycleId status statusHistory createdAt updatedAt').lean(),
  ])
  return { profile: profile ?? {}, wallet, applications }
}

function reminder(key, kind, priority, actionLink, details, attention) {
  return { key, kind, priority, actionLink, details, attention }
}

function deadlineReminder(application, deadlines, now, actionLink) {
  const notice = deadlines.find(entry => entry.scholarshipId === application.scholarshipId &&
    entry.cycleId === application.cycleId)
  if (!notice || notice.verified !== true || typeof notice.sourceUrl !== 'string' ||
    !URL.canParse(notice.sourceUrl) || new URL(notice.sourceUrl).protocol !== 'https:') return null
  const closesAt = new Date(notice.closesAt)
  const verifiedAt = new Date(notice.verifiedAt)
  const remaining = closesAt - now
  // Require an explicit timezone and a verification within the last seven days.
  if (![notice.closesAt, notice.verifiedAt].every(value =>
    typeof value === 'string' && /T.+(?:Z|[+-]\d{2}:\d{2})$/.test(value)) ||
    !Number.isFinite(verifiedAt.getTime()) || verifiedAt > now || now - verifiedAt > 7 * dayMs ||
    !(remaining > 0 && remaining <= 7 * dayMs)) return null
  return reminder('deadline:' + application._id, 'deadline', remaining <= 2 * dayMs ? 'high' : 'medium',
    actionLink, { scholarshipId: application.scholarshipId, closesAt, sourceUrl: notice.sourceUrl },
    [closesAt.toISOString()])
}

export function deriveReminders({ profile, wallet, applications }, { now, inactivityDays, deadlines = verifiedScholarshipDeadlines }) {
  const reminders = []
  const profileFields = new Set(getMissingProfileFields(profile))
  const profileScholarships = new Set()
  const documents = new Map()
  const cutoff = draftInactivityCutoff(now, inactivityDays)

  for (const application of applications) {
    const { scholarshipId, status } = application
    const applicationId = String(application._id)
    const link = '/applications/' + applicationId
    if (status !== 'draft') {
      const history = application.statusHistory ?? []
      const latest = history.at(-1)
      if (latest?.toStatus === status) {
        reminders.push(reminder('status:' + applicationId, 'application_status',
          ['approved', 'rejected'].includes(status) ? 'high' : 'low', link,
          { applicationId, scholarshipId, status, timestamp: latest.timestamp, remarks: latest.remarks },
          [String(history.length), status]))
      }
      continue
    }

    const readiness = assessReadiness(application, { profile, wallet })
    const fields = [...readiness.missingInformation.profileFields, ...readiness.missingInformation.eligibilityFields]
    if (fields.length) profileScholarships.add(scholarshipId)
    for (const field of fields) profileFields.add(field)
    for (const { documentType, verificationStatus } of readiness.checks) {
      if (verificationStatus !== 'missing' && verificationStatus !== 'rejected') continue
      const schemes = documents.get(documentType) ?? new Set()
      schemes.add(scholarshipId)
      documents.set(documentType, schemes)
    }

    const lastActivityAt = inactiveDraftActivity(application, cutoff)
    const attention = []
    if (!readiness.canSubmit) attention.push('incomplete')
    if (lastActivityAt) attention.push('inactive:' + lastActivityAt.toISOString())
    if (attention.length) {
      reminders.push(reminder('draft:' + applicationId, 'continue_draft', lastActivityAt ? 'medium' : 'low', link,
        { applicationId, scholarshipId, incomplete: !readiness.canSubmit, inactive: Boolean(lastActivityAt), lastActivityAt },
        attention))
    }
    const deadline = deadlineReminder(application, deadlines, now, link)
    if (deadline) reminders.push(deadline)
  }

  if (profileFields.size) {
    const fields = [...profileFields].sort()
    reminders.push(reminder('profile', 'complete_profile', profileScholarships.size ? 'medium' : 'low', '/profile',
      { fields, scholarshipIds: [...profileScholarships].sort() }, fields))
  }
  for (const [documentType, schemes] of documents) {
    const document = wallet.find(entry => entry.documentType === documentType)
    const rejected = document?.verificationStatus === 'rejected'
    const attention = rejected ? ['rejected:' + [document._id, document.uploadedAt, document.verificationTimestamp].join(':')] : ['missing']
    reminders.push(reminder('document:' + documentType, rejected ? 'replace_document' : 'upload_document',
      rejected ? 'high' : 'medium', '/documents',
      { documentType, scholarshipIds: [...schemes].sort(), ...(rejected && { remarks: document.verificationRemarks }) },
      attention))
  }

  return reminders.sort((first, second) => first.key.localeCompare(second.key))
}
