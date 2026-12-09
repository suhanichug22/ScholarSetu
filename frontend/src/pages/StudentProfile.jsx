import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { useConnectionStatus } from '../context/useLowInternet.js'
import { useStudentProfile } from '../context/useStudentProfile.js'
import { educationLevels } from '../data/educationLevels.js'
import { postMatricGuidelinesUrl, scholarshipProfileQuestions } from '../data/eligibilityRules.js'
import { getApiErrorMessage, isUnconfirmedWrite } from '../services/api.js'
import { loadStudentProfile, saveStudentProfile } from '../services/studentProfile.js'

const sections = [
  {
    title: 'Personal Information',
    fields: [
      { name: 'name', label: 'Full name', readOnly: true },
      { name: 'email', label: 'Email', type: 'email', readOnly: true },
      { name: 'gender', label: 'Gender (optional)', maxLength: 60 },
      { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
      { name: 'socialCategory', label: 'Category', options: ['ST', 'Other'] },
      { name: 'pvtgStatus', label: 'PVTG status', options: ['Yes', 'No', 'Unknown'] },
    ],
  },
  {
    title: 'Location Details',
    fields: [
      { name: 'state', label: 'State', maxLength: 100 },
      { name: 'district', label: 'District', maxLength: 100 },
      { name: 'residence', label: 'Residence', options: ['Rural', 'Urban'] },
    ],
  },
  {
    title: 'Educational Information',
    fields: [
      { name: 'educationLevel', label: 'Current education level', options: educationLevels },
      { name: 'course', label: 'Class or course', maxLength: 150 },
      { name: 'institution', label: 'Institution name', maxLength: 200 },
      { name: 'institutionType', label: 'Institution type', options: ['Government', 'Government-aided', 'Private', 'Other'] },
      { name: 'studyAbroad', label: 'Are you studying abroad or planning to do so? (optional)', options: ['Yes', 'No'] },
      { name: 'percentage', label: 'Previous academic percentage', type: 'number', min: 0, max: 100, step: 'any' },
    ],
  },
  {
    title: 'Financial Information',
    fields: [
      { name: 'familyIncome', label: 'Annual family income (INR)', type: 'number', min: 0, max: Number.MAX_SAFE_INTEGER, step: 'any' },
    ],
  },
  {
    title: 'Scholarship Information',
    fields: [
      { name: 'receivesScholarship', label: 'Do you currently receive a scholarship?', options: ['Yes', 'No'] },
      { name: 'scholarshipName', label: 'Current scholarship name', maxLength: 200 },
    ],
  },
]

function ProfileField({ field, value, error, onChange }) {
  const { name, label, options, type = 'text', ...inputAttributes } = field
  const id = `profile-${name}`
  const attributes = {
    id, name, value: value ?? '', onChange,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
    className: 'min-h-12 w-full min-w-0 rounded-md border border-forest/25 bg-white px-3 py-2 text-base read-only:bg-cream',
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {options ? (
        <select {...attributes} className="min-h-12 w-full rounded-md border border-forest/25 bg-white px-3 py-2">
          <option value="">Select an option</option>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select>
      ) : (
        <input {...attributes} {...inputAttributes} type={type} />
      )}
      {error && <p id={`${id}-error`} className="text-sm text-red-700">{error}</p>}
    </div>
  )
}

const postMatricProfileFields = ['socialCategory', 'state', 'district', 'familyIncome', 'educationLevel', 'course', 'institution', 'institutionType', 'percentage']

function ProfileForm({ initialProfile }) {
  const { logout } = useAuth()
  const offline = useConnectionStatus() === 'offline'
  const [profile, setProfile] = useState(initialProfile)
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [unconfirmedProfile, setUnconfirmedProfile] = useState(null)
  const saveRequest = useRef(null)
  const scholarshipChecks = useRef(null)
  const { hash, key } = useLocation()

  useEffect(() => {
    if (hash !== '#scholarship-checks') return

    const section = scholarshipChecks.current
    section?.focus({ preventScroll: true })
    section?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [hash, key])

  useEffect(() => () => saveRequest.current?.abort(), [])

  function handleChange(event) {
    const { name, type, value, checked } = event.target
    setProfile((current) => ({
      ...current, [name]: type === 'checkbox' ? checked : value,
      ...(postMatricProfileFields.includes(name) ? { postMatricConfirmed: false } : {}),
      ...(name === 'receivesScholarship' && value !== 'Yes' ? { scholarshipName: '' } : {}),
    }))
    setFieldErrors((current) => ({ ...current, [name]: undefined }))
    setMessage('')
    if (!unconfirmedProfile) setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (saveRequest.current || offline || unconfirmedProfile) return

    const controller = new AbortController()
    saveRequest.current = controller
    setIsSaving(true)
    setMessage('')
    setError('')
    setFieldErrors({})

    const details = Object.fromEntries(sections.flatMap(({ fields }) => fields
      .filter((field) => !field.readOnly)
      .map(({ name, type }) => [
        name, type === 'number' ? (profile[name] === '' || profile[name] == null ? null : Number(profile[name])) : profile[name],
      ])))

    details.postMatricConfirmed = profile.postMatricConfirmed === true
    for (const field of Object.keys(scholarshipProfileQuestions)) {
      details[field] = profile[field] ?? ''
    }

    try {
      const data = await saveStudentProfile(details, controller.signal)
      if (controller.signal.aborted) return
      setProfile(data.profile)
      setMessage(data.message)
    } catch (error) {
      if (controller.signal.aborted) return
      if (error.response?.status === 401) {
        logout()
        return
      }
      setFieldErrors(error.response?.data?.fieldErrors ?? {})
      if (isUnconfirmedWrite(error)) {
        setUnconfirmedProfile(details)
        setError('We couldn’t confirm the save. Check your saved profile before trying again.')
      } else setError(getApiErrorMessage(error, 'Unable to save your profile. Please try again.'))
    } finally {
      saveRequest.current = null
      if (!controller.signal.aborted) setIsSaving(false)
    }
  }

  async function checkSavedProfile() {
    if (saveRequest.current || offline || !unconfirmedProfile) return
    const controller = new AbortController()
    saveRequest.current = controller
    setIsSaving(true)
    try {
      const { profile: saved, hasProfile } = await loadStudentProfile(controller.signal)
      if (controller.signal.aborted) return
      const matches = hasProfile && Object.entries(unconfirmedProfile).every(([field, value]) =>
        value === undefined || saved[field] === (typeof value === 'string' ? value.trim() : value))
      setUnconfirmedProfile(null)
      setError('')
      setMessage(matches
        ? 'Your saved profile matches the values you sent. Any further edits are still in this form.'
        : 'Your saved profile differs from the values you sent. Your edits are still here, and you can save them again.')
    } catch (error) {
      if (controller.signal.aborted) return
      if (error.response?.status === 401) logout()
      else setError(getApiErrorMessage(error, 'Unable to check your saved profile.'))
    } finally {
      saveRequest.current = null
      if (!controller.signal.aborted) setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={isSaving} className="mt-6 space-y-6">
      {sections.map(({ title, fields }) => (
        <fieldset key={title} disabled={isSaving} className="min-w-0 rounded-xl border border-forest/15 bg-white p-4 shadow-sm sm:p-6">
          <legend className="px-2 font-display text-xl font-semibold text-forest sm:text-2xl">{title}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.filter(({ name }) => name !== 'scholarshipName' || profile.receivesScholarship === 'Yes')
              .map((field) => (
                <ProfileField key={field.name} field={field} value={profile[field.name]} error={fieldErrors[field.name]} onChange={handleChange} />
              ))}
          </div>
          {title === 'Scholarship Information' && (
            <div id="scholarship-checks" ref={scholarshipChecks} tabIndex={-1} className="mt-5 scroll-mt-6 space-y-4 rounded-lg border border-forest/15 bg-cream p-4 text-sm">
              <h2 className="font-display text-xl font-semibold">Scholarship-specific checks</h2>
              <p>Answer for the schemes you are considering. The relevant provider still verifies eligibility.</p>
              <p>For National Overseas, you can update your study-abroad plans under Educational Information.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {Object.entries(scholarshipProfileQuestions).map(([name, { label, source }]) => (
                  <div key={name} className="space-y-1">
                    <ProfileField field={{ name, label, options: ['Yes', 'No'] }} value={profile[name]} error={fieldErrors[name]} onChange={handleChange} />
                    <a href={source.url} aria-label={"Ministry guidance for " + label} className="font-semibold text-forest underline underline-offset-4">Read the Ministry guidance</a>
                  </div>
                ))}
              </div>
              <p>For a Post-Matric recommendation, review sections 3.1 to 3.3 of the <a href={postMatricGuidelinesUrl} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">Ministry guidelines (opens in a new tab)</a>.</p>
              <label className="mt-2 flex min-h-11 items-start gap-3 py-2">
                <input type="checkbox" name="postMatricConfirmed" checked={profile.postMatricConfirmed}
                  onChange={handleChange}
                  className="mt-0.5 size-5 shrink-0 accent-forest" />
                I checked the applicable Post-Matric requirements and believe I meet them. (optional)
              </label>
            </div>
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={isSaving || offline || Boolean(unconfirmedProfile)} className="min-h-12 w-full rounded-md bg-forest px-6 py-3 font-semibold text-white hover:bg-forest/90 disabled:opacity-60 sm:w-auto">
          {isSaving && !unconfirmedProfile ? 'Saving profile...' : 'Save Profile'}
        </button>
        {unconfirmedProfile && (
          <button type="button" disabled={isSaving || offline} onClick={checkSavedProfile}
            className="min-h-11 rounded-md border border-forest/25 px-4 font-semibold disabled:opacity-60">
            {isSaving ? 'Checking…' : 'Check saved profile'}
          </button>
        )}
        {message && <p role="status" className="text-sm font-semibold text-forest">{message}</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </form>
  )
}

export default function StudentProfile() {
  const { data, error, retry } = useStudentProfile()
  const offline = useConnectionStatus() === 'offline'

  return (
    <section aria-labelledby="profile-title" className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8">
      <h1 id="profile-title" className="font-display text-3xl font-semibold sm:text-4xl">My Profile</h1>
      <p className="mt-2 border-l-4 border-gold pl-3 text-sm text-ink">Your profile details are self-reported and unverified. You can save your progress and finish later.</p>
      {error && (
        <div className="mt-6">
          <p role="alert" className="text-red-700">{error}</p>
          <button type="button" disabled={offline} onClick={retry} className="mt-2 min-h-11 rounded-md border border-forest/20 px-4 font-semibold disabled:opacity-60">Try again</button>
        </div>
      )}
      {data && <ProfileForm initialProfile={data.profile} />}
      {!data && !error && <p role="status" className="mt-6">Loading your profile...</p>}
    </section>
  )
}
