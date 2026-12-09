import assert from 'node:assert/strict'
import test from 'node:test'
import { recommendScholarships } from './scholarshipRecommendations.js'
import { summarizeRecommendations } from './studentDashboard.js'

const profile = {
  socialCategory: 'ST', state: 'Odisha', educationLevel: 'Undergraduate',
  course: 'B.Sc. Biology', institution: 'Example College', familyIncome: 250000,
  receivesScholarship: 'No', postMatricConfirmed: true,
}

test('empty answers do not advance the eligibility milestone', () => {
  assert.deepEqual(summarizeRecommendations(recommendScholarships()), {
    potentiallyEligible: 0, eligibilityChecked: false,
  })
})

test('a resolved student check advances the milestone and potential matches are counted', () => {
  assert.deepEqual(summarizeRecommendations(recommendScholarships(profile)), {
    potentiallyEligible: 1, eligibilityChecked: true,
  })
})

test('official verification can remain after the student checks are resolved', () => {
  const results = recommendScholarships({ ...profile, topClassCourse: 'Yes' })
  const topClass = results.find(({ id }) => id === 'top-class')

  assert.deepEqual(summarizeRecommendations([topClass]), {
    potentiallyEligible: 0, eligibilityChecked: true,
  })
})

test('unresolved student checks do not advance the eligibility milestone', () => {
  const results = recommendScholarships({ ...profile, receivesScholarship: 'Yes' })
  const postMatric = results.find(({ id }) => id === 'post-matric')

  assert.deepEqual(summarizeRecommendations([postMatric]), {
    potentiallyEligible: 0, eligibilityChecked: false,
  })
})
