import StudentProfile from '../models/StudentProfile.js'
import { profileCompletionFields as completionFields } from '../config/demoReadiness.js'
const profileFields = [...completionFields, 'gender', 'scholarshipName', 'studyAbroad', 'postMatricConfirmed',
  'preMatricSchool', 'topClassCourse', 'fellowshipResearch', 'fellowshipQualifications', 'overseasQualifications',
]
const numericFields = ['familyIncome', 'percentage']

function profileResponse(user, profile) {
  const details = Object.fromEntries(profileFields.map((field) => [
    field, profile?.[field] ?? (field === 'postMatricConfirmed' ? false : numericFields.includes(field) ? null : ''),
  ]))
  const applicableFields = details.receivesScholarship === 'Yes'
    ? [...completionFields, 'scholarshipName']
    : completionFields
  const completed = applicableFields.filter((field) => details[field] !== '' && details[field] !== null)

  return {
    profile: {
      name: user.name,
      email: user.email,
      ...details,
      verificationStatus: 'unverified',
    },
    completionPercentage: Math.round((completed.length / applicableFields.length) * 100),
    hasProfile: Boolean(profile),
  }
}

export async function getStudentProfile(req, res) {
  try {
    const profile = await StudentProfile.findOne({ user: req.user.id })
    return res.json(profileResponse(req.user, profile))
  } catch {
    console.error('Unable to retrieve student profile due to a database error.')
    return res.status(500).json({ message: 'Unable to load your profile. Please try again.' })
  }
}

export async function putStudentProfile(req, res) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ message: 'Send profile details as a JSON object.' })
  }

  const details = {}
  for (const field of profileFields) {
    const value = req.body[field]
    if (value === undefined) continue

    const validType = field === 'postMatricConfirmed'
      ? typeof value === 'boolean'
      : numericFields.includes(field) ? value === null || Number.isFinite(value) : typeof value === 'string'
    if (!validType) {
      return res.status(400).json({ message: 'Check the highlighted profile field.', fieldErrors: {
        [field]: field === 'postMatricConfirmed' ? 'Use the confirmation checkbox.'
          : numericFields.includes(field) ? 'Enter a valid number.' : 'Enter a text value.',
      } })
    }

    details[field] = value
  }

  if (details.receivesScholarship !== 'Yes') details.scholarshipName = ''

  const filter = { user: req.user.id }
  const draft = new StudentProfile({ ...details, ...filter })
  try {
    await draft.validate()
  } catch (validationError) {
    const fieldErrors = Object.fromEntries(Object.keys(validationError.errors)
      .filter((field) => profileFields.includes(field))
      .map((field) => {
        const error = validationError.errors[field]
        return [field, field === 'dateOfBirth' ? error.message : 'Enter a value within the allowed range or choices.']
      }))
    return res.status(400).json({ message: 'Check the highlighted profile fields.', fieldErrors })
  }

  const values = Object.fromEntries(profileFields.map((field) => [field, draft[field]]))
  const update = { $set: values }
  try {
    await StudentProfile.init()
    let profile
    try {
      profile = await StudentProfile.findOneAndUpdate(filter, update, { upsert: true, new: true, runValidators: true })
    } catch (error) {
      if (error.code !== 11000) throw error
      profile = await StudentProfile.findOneAndUpdate(filter, update, { new: true, runValidators: true })
      if (!profile) throw error
    }

    return res.json({ message: 'Profile saved successfully.', ...profileResponse(req.user, profile) })
  } catch {
    console.error('Unable to save student profile due to a database error.')
    return res.status(500).json({ message: 'Unable to save your profile. Please try again.' })
  }
}
