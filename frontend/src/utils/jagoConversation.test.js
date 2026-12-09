import assert from 'node:assert/strict'
import test from 'node:test'
import { evaluateEligibility } from '../../../backend/eligibility/eligibilityEngine.js'
import { criterionText } from '../../../shared/jago/criteria.mjs'
import { formatResponse, localizeResponse } from '../../../shared/jago/responses.mjs'
import { sourceLabel } from '../../../shared/jago/labels.mjs'
import { displayJagoQuestion, jagoPreferenceKey, readJagoLanguage, storeJagoLanguage } from './jagoConversation.js'

test('supported questions switch languages while unrecognized questions remain verbatim', () => {
  const turn = { originalQuestion: 'What documents do I need for Post-Matric?' }
  assert.match(displayJagoQuestion(turn, 'hi').text, /दस्तावेज़/)
  assert.match(displayJagoQuestion(turn, 'hinglish').text, /documents chahiye/)
  assert.match(displayJagoQuestion(turn, 'en').text, /What documents/)
  assert.equal(turn.originalQuestion, 'What documents do I need for Post-Matric?')
  const arbitrary = { originalQuestion: '  Why does Form B list ₹18,750 for my cousin?  ' }
  for (const language of ['en', 'hi', 'hinglish']) {
    assert.deepEqual(displayJagoQuestion(arbitrary, language),
      { text: arbitrary.originalQuestion, original: true, language: undefined })
  }
})

test('only the language preference is persisted, with a safe fallback for invalid storage', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  assert.equal(readJagoLanguage(), 'en')
  storeJagoLanguage('hinglish')
  assert.deepEqual([...values], [[jagoPreferenceKey, 'hinglish']])
  assert.equal(readJagoLanguage(), 'hinglish')
  values.set(jagoPreferenceKey, 'unknown')
  assert.equal(readJagoLanguage(), 'en')
})

test('every evaluated criterion has a translation across normal and exceptional outcomes', () => {
  const profiles = [
    {},
    { course: 'Class 9', educationLevel: 'Secondary school', socialCategory: 'Scheduled Tribe (ST)', receivesScholarship: 'No',
      familyIncome: 200000, preMatricSchool: 'Yes', studyAbroad: 'Yes', postMatricConfirmed: true,
      region: 'Odisha', institution: 'Test', topClassCourse: 'Yes', fellowshipResearch: 'Yes', fellowshipQualifications: 'Yes',
      overseasQualifications: 'Yes' },
    { course: 'Class 9', educationLevel: 'Undergraduate', receivesScholarship: 'Yes', familyIncome: 900000 },
    { socialCategory: 'Not ST', course: 'Class 8', educationLevel: 'Primary school',
      receivesScholarship: 'No', familyIncome: -1, studyAbroad: 'No', fellowshipResearch: 'No' },
    { educationLevel: 'Postgraduate', course: 'MA' },
  ]
  for (const profile of profiles) {
    for (const { id, checks } of evaluateEligibility(profile)) {
      for (const [index, check] of checks.entries()) {
        const criterion = { ...check, index, scholarshipId: id }
        const hi = criterionText(criterion, 'hi')
        const hinglish = criterionText(criterion, 'hinglish')
        assert.match(hi, /\p{Script=Devanagari}/u)
        assert.notEqual(hinglish, check.message, `${id} rule ${index}: ${check.reason}`)
        for (const translation of [hi, hinglish]) {
          assert.deepEqual(translation.match(/\d+(?:,\d+)*/g), check.message.match(/\d+(?:,\d+)*/g))
        }
      }
    }
  }
})

test('structured responses round-trip across languages without changing eligibility facts, rules or URLs', () => {
  const source = {
    label: 'Post-Matric Scholarship', academicYear: '2026–27 selection notice',
    url: 'https://example.test/Official.pdf#page=3',
  }
  const data = { evaluations: [{ scholarshipId: 'post-matric', status: 'Needs Verification', missingAnswerCount: 2 }] }
  const original = formatResponse({ intent: 'eligibility', language: 'en' }, { key: 'eligibility', data, sources: [source] })
  const serialized = JSON.stringify(original)
  const hindi = localizeResponse(original, 'hi')
  const hinglish = localizeResponse(hindi, 'hinglish')
  assert.equal(JSON.stringify(original), serialized)
  assert.match(hindi.message, /पोस्ट-मैट्रिक छात्रवृत्ति.*जाँच आवश्यक/)
  assert.match(hinglish.message, /Post-Matric Chhatravritti.*Check karna baaki hai/)
  for (const response of [hindi, hinglish]) {
    assert.deepEqual(response.data, data)
    assert.equal(response.sources[0].url, source.url)
    assert.notEqual(sourceLabel(source, response.language), sourceLabel(source, 'en'))
  }
  assert.deepEqual(localizeResponse(hinglish, 'en'), original)
})
