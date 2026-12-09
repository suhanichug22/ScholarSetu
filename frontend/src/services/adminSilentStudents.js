import { api, authenticatedRequest, getApiErrorMessage } from './api.js'

export async function listSilentStudents({ scholarshipId, reason, inactivityDays, limit, offset }, signal) {
  const { data } = await api.get('/admin/jago/silent-students', {
    ...authenticatedRequest(signal),
    params: {
      scholarshipId: scholarshipId || undefined,
      reason: reason || undefined,
      inactivityDays: inactivityDays || undefined,
      limit,
      offset,
    },
  })
  return data
}

export function silentStudentsError(error) {
  if (error.response?.status === 403) return 'Administrator access is required to view silent student detections.'
  return getApiErrorMessage(error, 'Unable to load silent student detections. Please try again.')
}
