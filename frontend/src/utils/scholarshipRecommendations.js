import { evaluateEligibility, eligibilityStatuses } from './eligibilityEngine.js'

import { profileAnswers } from '../../../backend/eligibility/profileAnswers.js'

export const recommendationLabels = {
  [eligibilityStatuses.potential]: 'Potentially Eligible',
  [eligibilityStatuses.ineligible]: 'Not Eligible',
  [eligibilityStatuses.verification]: 'More Information Required',
}

export const missingFieldLabels = {
  socialCategory: 'Category',
  region: 'State',
  educationLevel: 'Current education level',
  course: 'Class or course',
  institution: 'Institution name',
  familyIncome: 'Annual family income',
  receivesScholarship: 'Current scholarship status',
  studyAbroad: 'Overseas study plans',
  postMatricConfirmed: 'Post-Matric requirements self-check',
  preMatricSchool: 'Recognized school enrollment',
  topClassCourse: 'Listed institution, course and admission self-check',
  fellowshipResearch: 'Qualifying research programme plans',
  fellowshipQualifications: 'Fellowship marks and age self-check',
  overseasQualifications: 'Overseas admission and qualifications self-check',
}

export function recommendScholarships(profile = {}) {
  return evaluateEligibility(profileAnswers(profile))
}
