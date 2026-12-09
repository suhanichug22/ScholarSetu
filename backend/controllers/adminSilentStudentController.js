import { demoApplicationCycleId } from '../config/applicationCycles.js'
import { eligibilityRules } from '../eligibility/eligibilityRules.js'
import { detectionReasons, detectSilentStudents } from '../services/silentStudentDetection.js'
import { draftInactivityDays } from '../services/draftInactivity.js'

const scholarshipIds = Object.keys(eligibilityRules).sort()
const queryKeys = ['scholarshipId', 'cycleId', 'reason', 'inactivityDays', 'limit', 'offset']

function integerInRange(value, min, max) {
  const number = Number(value)
  return Number.isSafeInteger(number) && String(number) === value && number >= min && number <= max
}

export async function listSilentStudents(req, res) {
  const query = req.query
  if (Object.entries(query).some(([key, value]) => !queryKeys.includes(key) || typeof value !== 'string')) {
    return res.status(400).json({ message: 'Send each supported query parameter at most once.' })
  }
  const { scholarshipId, cycleId = demoApplicationCycleId, reason, limit = '25', offset = '0' } = query
  if (scholarshipId !== undefined && !scholarshipIds.includes(scholarshipId)) {
    return res.status(400).json({ message: 'Select a supported scholarship identifier.' })
  }
  if (cycleId !== demoApplicationCycleId) {
    return res.status(400).json({ message: `Use the supported demo cycle ${demoApplicationCycleId}.` })
  }
  if (reason !== undefined && !detectionReasons.includes(reason)) {
    return res.status(400).json({ message: 'Select a supported detection reason.' })
  }
  if (!integerInRange(limit, 1, 100) || !integerInRange(offset, 0, Number.MAX_SAFE_INTEGER)) {
    return res.status(400).json({ message: 'Limit must be an integer from 1 to 100 and offset must be a non-negative safe integer.' })
  }
  const inactivityDays = draftInactivityDays(query.inactivityDays)
  if (inactivityDays === null) {
    if (query.inactivityDays !== undefined) {
      return res.status(400).json({ message: 'Inactivity days must be an integer from 1 to 365.' })
    }
    console.error('JAGO_DRAFT_INACTIVITY_DAYS must be an integer from 1 to 365.')
    return res.status(500).json({ message: 'Unable to load silent student detections.' })
  }

  try {
    const report = await detectSilentStudents({
      scholarshipIds: scholarshipId ? [scholarshipId] : scholarshipIds,
      reason, inactivityDays, limit: Number(limit), offset: Number(offset),
    })
    return res.json(report)
  } catch {
    console.error('Unable to load silent student detections.')
    return res.status(500).json({ message: 'Unable to load silent student detections.' })
  }
}
