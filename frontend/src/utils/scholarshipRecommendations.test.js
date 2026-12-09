import assert from 'node:assert/strict'
import test from 'node:test'
import { eligibilityStatuses as statuses } from './eligibilityEngine.js'
import { recommendScholarships } from './scholarshipRecommendations.js'

const undergraduate = {
  socialCategory: 'ST', state: 'Odisha', educationLevel: 'Undergraduate',
  course: 'B.Sc. Biology', institution: 'Example College', familyIncome: 250000,
  receivesScholarship: 'No', postMatricConfirmed: true, studyAbroad: 'No',
}

function schemes(profile) {
  return Object.fromEntries(recommendScholarships(profile).map((result) => [result.id, result]))
}

test('undergraduate profile identifies known scope mismatches and preserves outstanding confirmations', () => {
  const result = schemes(undergraduate)
  assert.equal(result['pre-matric'].status, statuses.ineligible)
  assert.equal(result['post-matric'].status, statuses.potential)
  assert.equal(result['top-class'].status, statuses.verification)
  assert.ok(result['top-class'].missingFields.includes('topClassCourse'))
  assert.equal(result.nfst.status, statuses.verification)
  assert.equal(result.nos.status, statuses.ineligible)
})

test('school profiles distinguish Classes 9 and 10, out-of-range classes, and conflicting entries', () => {
  const school = { ...undergraduate, educationLevel: 'Secondary school', course: '10th standard' }
  const result = schemes(school)
  assert.ok(result['pre-matric'].matched.some((reason) => reason.includes('reported class')))
  assert.equal(result['pre-matric'].status, statuses.verification)
  assert.equal(result['post-matric'].status, statuses.ineligible)
  assert.equal(result['top-class'].status, statuses.ineligible)
  assert.equal(schemes({ ...school, course: 'Class VIII' })['pre-matric'].status, statuses.ineligible)
  assert.equal(schemes({ ...school, course: 'Class IX' })['pre-matric'].unmet.length, 0)
  assert.equal(schemes({ ...undergraduate, course: 'Class X' })['pre-matric'].status, statuses.verification)
})

test('postgraduate answers resolve missing fields while official checks remain open', () => {
  const profile = {
    ...undergraduate, educationLevel: 'Postgraduate', course: 'M.Sc. Biology', studyAbroad: 'Yes',
    topClassCourse: 'Yes', fellowshipResearch: 'Yes', fellowshipQualifications: 'Yes', overseasQualifications: 'Yes',
  }
  const result = schemes(profile)
  for (const id of ['top-class', 'nfst', 'nos']) {
    assert.equal(result[id].status, statuses.verification)
    assert.deepEqual(result[id].missingFields, [])
    assert.ok(result[id].checks.some((check) => check.officialVerification && check.outcome === 'verification'))
  }
  assert.equal(schemes({ ...profile, fellowshipResearch: 'No' }).nfst.status, statuses.ineligible)
})

test('incomplete profiles need information and blank answers never cause rejection', () => {
  const results = recommendScholarships({ educationLevel: 'Secondary school' })
  assert.ok(results.find((result) => result.id === 'pre-matric').missingFields.includes('course'))
  const empty = recommendScholarships()
  assert.equal(empty.length, 5)
  assert.ok(empty.every(({ status, unmet, missingFields }) => status === statuses.verification && !unmet.length && missingFields.length))
  const missingOptional = schemes({ ...undergraduate, studyAbroad: '', postMatricConfirmed: false })
  assert.ok(missingOptional.nos.missingFields.includes('studyAbroad'))
  assert.ok(missingOptional['post-matric'].missingFields.includes('postMatricConfirmed'))
  assert.ok(recommendScholarships({ socialCategory: 'Other' }).every(({ status }) => status === statuses.ineligible))
})

test('an existing scholarship raises a possible conflict without independently rejecting a student', () => {
  const result = schemes({ ...undergraduate, receivesScholarship: 'Yes' })
  assert.equal(result['post-matric'].status, statuses.verification)
  assert.ok(result['post-matric'].conflicts.length > 0)
  assert.equal(result['post-matric'].unmet.length, 0)
  assert.equal(result.nos.status, statuses.ineligible)
  assert.ok(result.nos.conflicts.length > 0)
})
