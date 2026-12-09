import { applicationStatus } from './applicationDisplay.js'
import { updateAdminApplicationStatus } from '../services/adminApplications.js'

export const reviewStatuses = ['submitted', 'under_review', 'approved', 'rejected']
export const reviewRemarksLimit = 1000

export function demoApplicationStatus(status) {
  if (status === 'approved') return 'Demo approved'
  if (status === 'rejected') return 'Demo rejected'
  return applicationStatus(status)
}

export function reviewActions(status) {
  if (status === 'submitted') return [{ toStatus: 'under_review', label: 'Start Review' }]
  if (status === 'under_review') return [
    { toStatus: 'approved', label: 'Approve (demo)' },
    { toStatus: 'rejected', label: 'Reject (demo)' },
  ]
  return []
}

export function remarksError(remarks) {
  const value = remarks.trim()
  if (value.length > reviewRemarksLimit || !/\p{L}/u.test(value)) {
    return 'Enter review remarks containing text, up to 1,000 characters.'
  }
  return ''
}

export async function submitAdminReview(application, toStatus, remarks, signal, refresh) {
  try {
    return { application: await updateAdminApplicationStatus(application, toStatus, remarks, signal) }
  } catch (error) {
    if (error.response?.status !== 409 || signal.aborted) throw error
    await refresh(signal)
    return { conflict: true }
  }
}
