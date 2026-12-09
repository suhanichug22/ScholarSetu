import { eligibilityRules } from './eligibilityRules.js'

export const eligibilityStatuses = {
  potential: 'Potentially Eligible',
  ineligible: 'Not Eligible',
  verification: 'Needs Verification',
}

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function normalize(value) {
  return typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, ' ') : value
}

function evaluateIncome(rule, answer) {
  if ((typeof answer !== 'number' && typeof answer !== 'string') || String(answer).trim() === '') {
    return ['verification', 'Enter annual family income to compare it with the published limit.', false, 'incomeMissing']
  }

  const amount = Number(answer)
  if (!Number.isFinite(amount) || amount < 0) {
    return ['verification', 'Confirm the annual family income as a valid, non-negative amount.', false, 'incomeInvalid']
  }

  const limit = currency.format(rule.limit)
  const period = rule.historical ? ' in the earlier guidelines' : ''
  if (amount <= rule.limit) {
    return ['matched', `Reported income is within the published ${limit} annual limit${period}.`, false, 'incomeWithin']
  }
  return ['verification', `Reported income exceeds the published ${limit} annual limit${period}. ${rule.pending}`, false, 'incomeAbove']
}

function getSchoolClass(answer) {
  const label = normalize(answer)
  if (typeof label !== 'string') return null
  const number = /^(?:class|grade|standard|std\.?)\s*(1[0-2]|[1-9])$/.exec(label)
    ?? /^(1[0-2]|[1-9])(?:st|nd|rd|th)\s*(?:class|grade|standard|std\.?)?$/.exec(label)
  if (number) return Number(number[1])

  const roman = /^(?:class|grade|standard|std\.?)\s*(i{1,3}|iv|vi{0,3}|ix|xi{0,2})$/.exec(label)
  return roman ? ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'].indexOf(roman[1]) + 1 : null
}

function evaluateCondition(rule, answers) {
  if (rule.type === 'school-class') {
    const schoolClass = getSchoolClass(answers[rule.field])
    const outside = rule.outsideSchool.some((level) => normalize(level) === normalize(answers.educationLevel))
    if (rule.accept.includes(schoolClass)) return outside
      ? ['verification', 'Your reported class and education level disagree. Check both profile fields.', false, 'schoolMismatch']
      : ['matched', rule.matched]
    if (schoolClass !== null || outside) return ['unmet', rule.unmet]
    return ['verification', rule.pending]
  }

  if (rule.type === 'income') return evaluateIncome(rule, answers.familyIncome)

  if (rule.type === 'conflict') {
    const answer = normalize(answers.receivesScholarship)
    if (answer === 'no') return ['matched', 'You reported no active scholarship.', false, 'noConflict']
    if (answer === 'yes') return ['verification', rule.pending, true]
    return ['verification', 'Confirm whether you currently receive a scholarship or stipend.', false, 'conflictMissing']
  }

  if (rule.type === 'choice') {
    if (rule.requiredFields?.some((field) => !normalize(answers[field]))) {
      return ['verification', rule.pending]
    }
    const answer = normalize(answers[rule.field])
    if (rule.accept.some((value) => normalize(value) === answer)) return ['matched', rule.matched]
    if (rule.reject?.some((value) => normalize(value) === answer)) return ['unmet', rule.unmet]
  }

  return ['verification', rule.pending]
}

function getMissingFields(rule, answers) {
  const fields = [...(rule.requiredFields ?? [])]
  if (rule.type === 'choice' || rule.type === 'school-class') fields.push(rule.field)
  if (rule.type === 'income') fields.push('familyIncome')
  if (rule.type === 'conflict') fields.push('receivesScholarship')

  return fields.filter((field) => answers[field] == null || normalize(answers[field]) === '')
}

export function evaluateScheme(id, answers = {}) {
  const rules = eligibilityRules[id]
  if (!Array.isArray(rules)) return null

  const result = { id, matched: [], unmet: [], verification: [], conflicts: [], sources: [], checks: [], missingFields: [] }
  for (const rule of rules) {
    const [outcome, message, conflict, reason = outcome === 'verification' ? 'pending' : outcome] = evaluateCondition(rule, answers)
    result[outcome].push(message)
    const missingFields = outcome === 'verification' ? getMissingFields(rule, answers) : []
    result.checks.push({ outcome, message, source: rule.source, missingFields, officialVerification: rule.type === 'verify',
      reason, ...(rule.type === 'income' && { incomeLimit: rule.limit, historicalLimit: rule.historical }) })
    for (const field of missingFields) {
      if (!result.missingFields.includes(field)) result.missingFields.push(field)
    }
    if (conflict) result.conflicts.push(message)
    if (!result.sources.some((source) => source.url === rule.source.url)) {
      result.sources.push(rule.source)
    }
  }

  if (result.unmet.length) result.status = eligibilityStatuses.ineligible
  else if (result.verification.length) result.status = eligibilityStatuses.verification
  else result.status = eligibilityStatuses.potential

  return result
}

export function evaluateEligibility(answers) {
  return Object.keys(eligibilityRules).map((id) => evaluateScheme(id, answers))
}
