import { demoApplicationCycleId } from '../../../backend/config/applicationCycles.js'
import { api, authenticatedRequest, getApiErrorMessage, isUnconfirmedWrite } from './api.js'
import { notifyReminderEvidenceChange } from './reminders.js'

const applicationsPath = '/applications'

export async function listApplications(signal) {
  const { data } = await api.get(applicationsPath, authenticatedRequest(signal))
  return data.applications
}

export function findCurrentApplication(applications, scholarshipId) {
  return applications.find((application) =>
    application.scholarshipId === scholarshipId && application.cycleId === demoApplicationCycleId)
}

export async function openScholarshipApplication(scholarshipId, signal) {
  const findExisting = async () => findCurrentApplication(await listApplications(signal), scholarshipId)
  const existing = await findExisting()
  if (existing) return existing

  try {
    const { data } = await api.post(applicationsPath, {
      scholarshipId, cycleId: demoApplicationCycleId,
    }, authenticatedRequest(signal))
    notifyReminderEvidenceChange()
    return data.application
  } catch (error) {
    if (error.response?.status !== 409) throw error
    const duplicate = await findExisting()
    if (!duplicate) throw error
    return duplicate
  }
}

export async function getApplication(id, signal) {
  const { data } = await api.get(`${applicationsPath}/${encodeURIComponent(id)}`, authenticatedRequest(signal))
  return data.application
}

export async function getApplicationReadiness(id, signal) {
  const { data } = await api.get(`${applicationsPath}/${encodeURIComponent(id)}/readiness`, authenticatedRequest(signal))
  return data.readiness
}

export async function submitApplication(id, signal) {
  const { data } = await api.post(`${applicationsPath}/${encodeURIComponent(id)}/submit`, {}, authenticatedRequest(signal))
  notifyReminderEvidenceChange()
  return data
}

export function applicationError(error, fallback) {
  if (error.response?.status === 403) return 'A student account is required to access this application.'
  return getApiErrorMessage(error, fallback)
}

export function submissionError(error) {
  const status = error.response?.status
  const readiness = status === 422 ? error.response.data?.readiness : null
  return {
    message: isUnconfirmedWrite(error)
      ? 'We couldn’t confirm the submission. Check the application status before trying again.'
      : applicationError(error, 'Unable to submit your application.'),
    readiness,
    refresh: status === 409 || isUnconfirmedWrite(error),
  }
}
