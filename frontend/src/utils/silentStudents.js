import { scholarships } from '../../../shared/scholarships.mjs'

export const detectionReasonLabels = {
  potentially_eligible_without_application: 'Preliminary match without an application',
  incomplete_profile: 'Incomplete profile',
  missing_documents: 'Missing demo documents',
  rejected_documents: 'Rejected demo documents',
  inactive_draft: 'Inactive draft',
}

export function scholarshipName(scholarshipId) {
  return scholarships.find(({ id }) => id === scholarshipId)?.name ?? scholarshipId
}

export function searchDetectionPage(results, query) {
  const value = query.trim().toLowerCase()
  if (!value) return results
  return results.filter(({ studentId, scholarshipId }) =>
    [studentId, scholarshipId, scholarshipName(scholarshipId)].some((entry) => entry.toLowerCase().includes(value)))
}

export function inactivityDuration(lastActivityAt, evaluatedAt) {
  if (!lastActivityAt || !evaluatedAt) return null
  const elapsed = Date.parse(evaluatedAt) - Date.parse(lastActivityAt)
  return Number.isFinite(elapsed) && elapsed >= 0 ? Math.floor(elapsed / 86_400_000) : null
}
