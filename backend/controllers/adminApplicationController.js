import mongoose from 'mongoose'
import Application from '../models/Application.js'

const scholarshipIds = Application.schema.path('scholarshipId').enumValues
const reviewStatuses = ['submitted', 'under_review', 'approved', 'rejected']
const reviewTransitions = {
  submitted: ['under_review'],
  under_review: ['approved', 'rejected'],
  approved: [],
  rejected: [],
}
const statusUpdateKeys = ['expectedStatus', 'toStatus', 'remarks']
const queryKeys = ['scholarshipId', 'status', 'limit', 'cursor']
const summaryFields = 'scholarshipId cycleId mode status submittedAt'
const detailFields = [
  summaryFields,
  'submissionSnapshot.capturedAt',
  'submissionSnapshot.profile.socialCategory submissionSnapshot.profile.state',
  'submissionSnapshot.profile.educationLevel submissionSnapshot.profile.course submissionSnapshot.profile.institution',
  'submissionSnapshot.profile.familyIncome submissionSnapshot.profile.receivesScholarship submissionSnapshot.profile.studyAbroad',
  'submissionSnapshot.profile.preMatricSchool submissionSnapshot.profile.topClassCourse submissionSnapshot.profile.fellowshipResearch',
  'submissionSnapshot.profile.fellowshipQualifications submissionSnapshot.profile.overseasQualifications submissionSnapshot.profile.postMatricConfirmed',
  'submissionSnapshot.eligibility.rulesVersion submissionSnapshot.eligibility.status submissionSnapshot.eligibility.matched',
  'submissionSnapshot.eligibility.unmet submissionSnapshot.eligibility.verification submissionSnapshot.eligibility.conflicts',
  'submissionSnapshot.eligibility.missingFields submissionSnapshot.eligibility.advisoryChecks.message',
  'submissionSnapshot.eligibility.advisoryChecks.officialVerification submissionSnapshot.eligibility.advisoryChecks.source.url',
  'submissionSnapshot.eligibility.advisoryChecks.source.academicYear submissionSnapshot.eligibility.advisoryChecks.source.historical',
  'submissionSnapshot.eligibility.advisoryChecks.source.verifiedOn',
  'submissionSnapshot.documentEvidence.documentId submissionSnapshot.documentEvidence.documentType submissionSnapshot.documentEvidence.documentVersion',
  'submissionSnapshot.documentEvidence.verificationStatus submissionSnapshot.documentEvidence.verificationMethod submissionSnapshot.documentEvidence.verificationTimestamp',
  'submissionSnapshot.demoPolicy.version submissionSnapshot.demoPolicy.cycleId submissionSnapshot.demoPolicy.requiredDocumentTypes',
  'submissionSnapshot.demoPolicy.acceptedVerificationMethods submissionSnapshot.demoPolicy.requiresNoDeclaredScholarship',
  'statusHistory.fromStatus statusHistory.toStatus statusHistory.actorId statusHistory.timestamp statusHistory.remarks',
].join(' ')

function summary(application) {
  const { _id, scholarshipId, cycleId, mode, status, submittedAt } = application
  return { id: String(_id), scholarshipId, cycleId, mode, status, submittedAt }
}

function details(application) {
  return {
    ...summary(application),
    submissionSnapshot: application.submissionSnapshot,
    statusHistory: application.statusHistory ?? [],
  }
}

function submittedApplications(status) {
  return {
    mode: 'demo',
    status: status ?? { $in: reviewStatuses },
    submittedAt: { $type: 'date' },
  }
}

function parseCursor(cursor) {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\|([0-9a-f]{24})$/.exec(cursor)
  if (!match) return null

  const submittedAt = new Date(match[1])
  if (!Number.isFinite(submittedAt.valueOf()) || submittedAt.toISOString() !== match[1]) return null
  return { submittedAt, id: match[2] }
}

export async function listAdminApplications(req, res) {
  const query = req.query
  if (Object.entries(query).some(([key, value]) => !queryKeys.includes(key) || typeof value !== 'string')) {
    return res.status(400).json({ message: 'Send each supported query parameter at most once.' })
  }

  const { scholarshipId, status, limit = '25', cursor } = query
  if (scholarshipId !== undefined && !scholarshipIds.includes(scholarshipId)) {
    return res.status(400).json({ message: 'Select a supported scholarship identifier.' })
  }
  if (status !== undefined && !reviewStatuses.includes(status)) {
    return res.status(400).json({ message: 'Select a supported application review status.' })
  }
  if (!/^(?:[1-9]\d?|100)$/.test(limit)) {
    return res.status(400).json({ message: 'Limit must be an integer from 1 to 100.' })
  }
  const after = cursor === undefined ? null : parseCursor(cursor)
  if (cursor !== undefined && !after) {
    return res.status(400).json({ message: 'Invalid application cursor.' })
  }

  const filter = submittedApplications(status)
  if (scholarshipId !== undefined) filter.scholarshipId = scholarshipId
  if (after) {
    filter.$or = [
      { submittedAt: { $lt: after.submittedAt } },
      { submittedAt: after.submittedAt, _id: { $lt: after.id } },
    ]
  }

  try {
    const pageSize = Number(limit)
    const rows = await Application.find(filter).select(`${summaryFields} studentId`)
      .sort({ submittedAt: -1, _id: -1 }).limit(pageSize + 1)
      .populate({ path: 'studentId', select: 'name -_id' }).lean()
    const page = rows.slice(0, pageSize)
    const last = page.at(-1)
    const nextCursor = rows.length > pageSize ? `${last.submittedAt.toISOString()}|${last._id}` : null
    const applications = page.map((row) => ({ ...summary(row), studentName: row.studentId?.name ?? null }))
    return res.json({ applications, nextCursor })
  } catch {
    console.error('Unable to list applications for admin review.')
    return res.status(500).json({ message: 'Unable to load applications.' })
  }
}

export async function getAdminApplication(req, res) {
  const { id } = req.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid application ID.' })
  }

  try {
    const application = await Application.findOne({ ...submittedApplications(), _id: id })
      .select(detailFields).lean()
    if (!application) return res.status(404).json({ message: 'Application not found.' })

    return res.json({ application: details(application) })
  } catch {
    console.error('Unable to load an application for admin review.')
    return res.status(500).json({ message: 'Unable to load the application.' })
  }
}

export async function updateAdminApplicationStatus(req, res) {
  const { id } = req.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid application ID.' })
  }

  const body = req.body
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).some((key) => !statusUpdateKeys.includes(key))) {
    return res.status(400).json({ message: 'Send a JSON object with expectedStatus, toStatus and remarks.' })
  }
  const { expectedStatus, toStatus } = body
  if (!reviewStatuses.includes(expectedStatus) || !reviewStatuses.includes(toStatus)) {
    return res.status(400).json({ message: 'Select valid application review statuses.' })
  }
  const remarks = typeof body.remarks === 'string' ? body.remarks.trim() : ''
  if (remarks.length > 1000 || !/\p{L}/u.test(remarks)) {
    return res.status(400).json({ message: 'Enter review remarks containing text, up to 1000 characters.' })
  }
  if (!reviewTransitions[expectedStatus].includes(toStatus)) {
    return res.status(409).json({ message: 'This demo application status transition is not allowed.' })
  }

  try {
    const application = await Application.findOneAndUpdate(
      { ...submittedApplications(expectedStatus), _id: id },
      {
        $set: { status: toStatus },
        $push: {
          statusHistory: {
            fromStatus: expectedStatus,
            toStatus,
            actorId: req.user._id,
            timestamp: new Date(),
            remarks,
          },
        },
      },
      { returnDocument: 'after', runValidators: true },
    ).select(detailFields).lean()
    if (application) {
      return res.json({ message: 'Demo application status updated.', application: details(application) })
    }

    if (!await Application.exists({ ...submittedApplications(), _id: id })) {
      return res.status(404).json({ message: 'Application not found.' })
    }
    return res.status(409).json({ message: 'Application status changed. Refresh and try again.' })
  } catch {
    console.error('Unable to update the demo application status.')
    return res.status(500).json({ message: 'Unable to update the demo application status.' })
  }
}
