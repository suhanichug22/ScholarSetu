import assert from 'node:assert/strict'
import test from 'node:test'
import { eligibilityRules } from '../data/eligibilityRules.js'
import { evaluateEligibility, evaluateScheme, eligibilityStatuses as statuses } from './eligibilityEngine.js'

const student = {
  socialCategory: 'Scheduled Tribe (ST)',
  region: 'Odisha',
  educationLevel: 'Undergraduate',
  course: 'B.Sc. Biology',
  institution: 'Example College',
  familyIncome: '250000',
  percentage: '87.5',
  studyAbroad: 'No',
  receivesScholarship: 'No',
  postMatricConfirmed: true,
}

test('evaluates all five schemes with traceable rule metadata', () => {
  const results = evaluateEligibility(student)
  assert.deepEqual(results.map(({ id }) => id), ['pre-matric', 'post-matric', 'top-class', 'nfst', 'nos'])
  for (const rules of Object.values(eligibilityRules)) {
    for (const { source } of rules) {
      assert.match(source.url, /^https:\/\//)
      assert.ok(source.academicYear)
      assert.match(source.verifiedOn, /^\d{4}-\d{2}-\d{2}$/)
    }
  }
  assert.equal(evaluateScheme('unknown', student), null)
})

test('identifies a potentially eligible Post-Matric student at the inclusive income boundary', () => {
  const result = evaluateScheme('post-matric', student)
  assert.equal(result.status, statuses.potential)
  assert.equal(result.matched.length, 5)
})

test('explains confirmed mismatches independently of missing evidence', () => {
  const result = evaluateScheme('post-matric', { socialCategory: 'Scheduled Caste (SC)' })
  assert.equal(result.status, statuses.ineligible)
  assert.match(result.unmet[0], /category/)
  assert.ok(result.verification.length > 0)
  assert.equal(evaluateScheme('nos', student).status, statuses.ineligible)
})

test('does not approve or reject on incomplete or declined answers alone', () => {
  assert.ok(evaluateEligibility({}).every(({ status, unmet }) => status === statuses.verification && !unmet.length))
  assert.equal(evaluateScheme('post-matric', { ...student, institution: '' }).status, statuses.verification)
  assert.equal(evaluateScheme('post-matric', { ...student, socialCategory: 'Prefer not to say' }).status, statuses.verification)
  assert.equal(evaluateScheme('post-matric', { ...student, postMatricConfirmed: false }).status, statuses.verification)
})

test('warns about active scholarships without assuming that switching or renewal is prohibited', () => {
  const result = evaluateScheme('post-matric', { ...student, receivesScholarship: 'Yes', scholarshipName: 'Example Scholarship' })
  assert.equal(result.status, statuses.verification)
  assert.match(result.conflicts[0], /one scholarship or stipend/)
  assert.equal(result.unmet.length, 0)
})

test('flags income over the limit for exemption checks and invalid income for verification', () => {
  for (const familyIncome of ['250000.01', '', '  ', '-1', Infinity, 'invalid']) {
    const result = evaluateScheme('post-matric', { ...student, familyIncome })
    assert.equal(result.status, statuses.verification)
    assert.equal(result.unmet.length, 0)
  }
  assert.equal(evaluateScheme('post-matric', { ...student, familyIncome: 0 }).status, statuses.potential)
  const priorYear = evaluateScheme('top-class', { ...student, familyIncome: '600000.01' })
  assert.equal(priorYear.status, statuses.verification)
  assert.ok(priorYear.verification.some((reason) => reason.includes('earlier guidelines')))
})
