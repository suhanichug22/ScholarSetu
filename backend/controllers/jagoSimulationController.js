import { simulateDecision } from '../services/jago/decisionSimulator.js'
import { languages } from '../services/jago/intents.js'
import { formatResponse } from '../../shared/jago/responses.mjs'
import { validateSimulationInput } from '../services/jago/simulationInput.js'
import { simulationCopy } from '../../shared/jago/simulationResponses.mjs'

export async function simulateJagoDecision(req, res) {
  const input = validateSimulationInput(req.body)
  if (input.error) {
    const language = languages.includes(req.body?.language) ? req.body.language : 'en'
    return res.status(400).json({
      message: simulationCopy[language][input.error],
      code: input.error,
      ...(input.field && { field: input.field }),
    })
  }

  const query = { intent: 'simulate_decision', language: input.language }
  try {
    const data = await simulateDecision(req.user._id, input)
    if (!data) {
      return res.status(409).json(formatResponse(query, {
        key: 'simulationMissingProfile', links: ['/profile'], sources: [],
      }))
    }
    return res.json(formatResponse(query, { key: 'simulationResult', data, sources: [] }))
  } catch {
    console.error('Unable to simulate a JAGO scholarship decision.')
    return res.status(500).json({ message: 'JAGO could not load the simulation. Please try again.' })
  }
}
