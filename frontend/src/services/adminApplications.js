import { api, authenticatedRequest, getApiErrorMessage } from './api.js'

const applicationsPath = '/admin/applications'

export async function listAdminApplications({ scholarshipId, status, cursor }, signal) {
  const { data } = await api.get(applicationsPath, {
    ...authenticatedRequest(signal),
    params: { scholarshipId: scholarshipId || undefined, status: status || undefined, cursor: cursor || undefined },
  })
  return data
}

export async function getAdminApplication(id, signal) {
  const { data } = await api.get(`${applicationsPath}/${encodeURIComponent(id)}`, authenticatedRequest(signal))
  return data.application
}

export async function updateAdminApplicationStatus(application, toStatus, remarks, signal) {
  const { data } = await api.patch(`${applicationsPath}/${encodeURIComponent(application.id)}/status`, {
    expectedStatus: application.status,
    toStatus,
    remarks: remarks.trim(),
  }, authenticatedRequest(signal))
  return data.application
}

export function adminApplicationError(error, fallback) {
  if (error.response?.status === 403) return 'Administrator access is required.'
  return getApiErrorMessage(error, fallback)
}
