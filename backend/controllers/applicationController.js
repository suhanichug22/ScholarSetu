import mongoose from 'mongoose'
import { demoApplicationCycleId } from '../config/applicationCycles.js'
import Application from '../models/Application.js'
import { evaluateApplicationReadiness } from '../services/applicationReadiness.js'
import { submitApplicationDraft } from '../services/applicationSubmission.js'

const scholarshipIds = Application.schema.path('scholarshipId').enumValues
const summaryFields = 'scholarshipId cycleId mode status submittedAt createdAt updatedAt'
const notFoundMessage = 'Application not found.'

function summary(application) {
  return {
    id: String(application._id),
    scholarshipId: application.scholarshipId,
    cycleId: application.cycleId,
    mode: application.mode,
    status: application.status,
    submittedAt: application.submittedAt,
    createdAt: application.createdAt,
    updatedAt: application.updatedAt,
  }
}

function details(application) {
  return {
    ...summary(application),
    submissionSnapshot: application.submissionSnapshot,
    statusHistory: application.statusHistory.map(({ fromStatus, toStatus, timestamp, remarks }) => ({
      fromStatus: fromStatus ?? null,
      toStatus,
      timestamp,
      remarks,
    })),
  }
}

export async function createApplicationDraft(req, res) {
  const body = req.body
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).some((key) => key !== 'scholarshipId' && key !== 'cycleId')) {
    return res.status(400).json({ message: 'Send a JSON object with only scholarshipId and cycleId.' })
  }

  const { scholarshipId, cycleId } = body
  if (!scholarshipIds.includes(scholarshipId)) {
    return res.status(400).json({ message: 'Select a supported scholarship identifier.' })
  }
  if (cycleId !== demoApplicationCycleId) {
    return res.status(400).json({ message: `Use the supported demo cycle ${demoApplicationCycleId}.` })
  }

  const studentId = req.user._id
  try {
    // Wait for the unique index before accepting writes, including concurrent requests.
    await Application.init()
    const application = await Application.create({
      studentId,
      scholarshipId,
      cycleId,
      status: 'draft',
      statusHistory: [{ toStatus: 'draft', actorId: studentId, remarks: 'Demo application draft created.' }],
    })
    return res.status(201).json({ application: details(application) })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'You already have an application for this scholarship and cycle.' })
    }
    console.error('Unable to create a scholarship application draft.')
    return res.status(500).json({ message: 'Unable to create your application draft.' })
  }
}

export async function listApplications(req, res) {
  try {
    const applications = await Application.find({ studentId: req.user._id })
      .select(summaryFields)
      .sort({ createdAt: -1, _id: -1 })
    return res.json({ applications: applications.map(summary) })
  } catch {
    console.error('Unable to list student scholarship applications.')
    return res.status(500).json({ message: 'Unable to load your applications.' })
  }
}

export async function getApplication(req, res) {
  const { id } = req.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid application ID.' })
  }

  try {
    const application = await Application.findOne({ _id: id, studentId: req.user._id })
      .select(`${summaryFields} statusHistory submissionSnapshot`)
    if (!application) return res.status(404).json({ message: notFoundMessage })
    return res.json({ application: details(application) })
  } catch {
    console.error('Unable to load a student scholarship application.')
    return res.status(500).json({ message: 'Unable to load your application.' })
  }
}

export async function submitApplication(req, res) {
  const { id } = req.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid application ID.' })
  }
  if (req.body !== undefined && (!req.body || Array.isArray(req.body)
    || typeof req.body !== 'object' || Object.keys(req.body).length)) {
    return res.status(400).json({ message: 'Submit without a body or send an empty JSON object.' })
  }

  try {
    const result = await submitApplicationDraft(id, req.user._id)
    if (result.outcome === 'missing') return res.status(404).json({ message: notFoundMessage })
    if (result.outcome === 'conflict') {
      return res.status(409).json({ message: 'Only a draft application can be submitted.' })
    }
    if (result.outcome === 'blocked') {
      return res.status(422).json({ message: 'This demo application is not ready to submit.', readiness: result.readiness })
    }
    return res.json({
      message: 'Application submitted to the ScholarSetu demonstration only.',
      application: details(result.application),
    })
  } catch (error) {
    if (error.code === 'SUBMISSION_EVIDENCE_CHANGED' || error.hasErrorLabel?.('TransientTransactionError')) {
      return res.status(409).json({ message: 'The application or its evidence changed. Refresh and try again.' })
    }
    if (error.code === 20 || error.hasErrorLabel?.('UnknownTransactionCommitResult')) {
      return res.status(503).json({ message: 'Submission is temporarily unavailable. Check your application status before retrying.' })
    }
    console.error('Unable to submit a demo scholarship application.')
    return res.status(500).json({ message: 'Unable to submit your application.' })
  }
}

export async function getApplicationReadiness(req, res) {
  const { id } = req.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid application ID.' })
  }

  try {
    const application = await Application.findOne({ _id: id, studentId: req.user._id })
      .select('studentId scholarshipId status').lean()
    if (!application) return res.status(404).json({ message: notFoundMessage })
    return res.json({ readiness: await evaluateApplicationReadiness(application) })
  } catch {
    console.error('Unable to evaluate scholarship application readiness.')
    return res.status(500).json({ message: 'Unable to evaluate application readiness.' })
  }
}
