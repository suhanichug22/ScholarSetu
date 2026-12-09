import { demoDocumentsByScheme } from '../../config/demoReadiness.js'
import StudentProfile from '../../models/StudentProfile.js'
import { languages } from './intents.js'

export const simulatedDocumentTypes = [...new Set(Object.values(demoDocumentsByScheme).flat())]
const supportedFields = [
  'familyIncome', 'educationLevel', 'receivesScholarship', 'course', 'studyAbroad', 'preMatricSchool',
  'topClassCourse', 'fellowshipResearch', 'fellowshipQualifications', 'overseasQualifications', 'postMatricConfirmed',
]

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function validateSimulationInput(body) {
  if (!isObject(body) || Object.keys(body).some((key) =>
    !['profileChanges', 'assumeVerifiedDocuments', 'language'].includes(key))) return { error: 'invalidBody' }

  const { profileChanges = {}, assumeVerifiedDocuments = [], language = 'en' } = body
  if (!languages.includes(language)) return { error: 'invalidLanguage' }
  if (!isObject(profileChanges) || Object.keys(profileChanges).some((field) => !supportedFields.includes(field))) {
    return { error: 'invalidProfileChanges' }
  }
  if (!Array.isArray(assumeVerifiedDocuments) || assumeVerifiedDocuments.length > simulatedDocumentTypes.length
    || assumeVerifiedDocuments.some((type) => !simulatedDocumentTypes.includes(type))
    || new Set(assumeVerifiedDocuments).size !== assumeVerifiedDocuments.length) {
    return { error: 'invalidDocuments' }
  }

  const overrides = {}
  for (const [field, value] of Object.entries(profileChanges)) {
    const path = StudentProfile.schema.path(field)
    if (path.instance === 'Number') {
      if (!Number.isFinite(value) || value < path.options.min || value > path.options.max) return { error: 'invalidValue', field }
    } else if (path.instance === 'Boolean') {
      if (typeof value !== 'boolean') return { error: 'invalidValue', field }
    } else if (typeof value !== 'string' || !value.trim()
      || (path.enumValues.length && !path.enumValues.includes(value))
      || value.trim().length > (path.options.maxlength ?? Infinity)
      || /[\p{Cc}]/u.test(value)) {
      return { error: 'invalidValue', field }
    }
    overrides[field] = typeof value === 'string' ? value.trim() : value
  }
  if (!Object.keys(overrides).length && !assumeVerifiedDocuments.length) return { error: 'missingAssumptions' }
  return { language, profileChanges: overrides, assumeVerifiedDocuments }
}
