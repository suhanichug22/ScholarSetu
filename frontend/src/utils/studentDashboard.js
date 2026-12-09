import { eligibilityStatuses } from './eligibilityEngine.js'

export function summarizeRecommendations(recommendations) {
  const potentiallyEligible = recommendations.filter(({ status }) => status === eligibilityStatuses.potential).length
  const eligibilityChecked = recommendations.some(({ missingFields, checks }) =>
    missingFields.length === 0 && checks.every(({ outcome, officialVerification }) =>
      outcome !== 'verification' || officialVerification,
    ),
  )

  return { potentiallyEligible, eligibilityChecked }
}
