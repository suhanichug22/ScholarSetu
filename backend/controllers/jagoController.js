import { detectIntent, languages } from '../services/jago/intents.js'
import { resolveIntent } from '../services/jago/resolvers.js'
import { formatResponse } from '../../shared/jago/responses.mjs'

const messageLimit = 500

export async function queryJago(req, res) {
  const body = req.body
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).some((key) => key !== 'message' && key !== 'language')) {
    return res.status(400).json({ message: 'Send a JSON object with message and optional language.' })
  }
  const { message, language } = body
  if (typeof message !== 'string' || !message.trim() || message.length > messageLimit
    || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message)) {
    return res.status(400).json({ message: 'Enter a message of 1 to 500 characters.' })
  }
  if (language !== undefined && !languages.includes(language)) {
    return res.status(400).json({ message: 'Language must be en, hi, or hinglish.' })
  }

  try {
    const query = detectIntent(message, language)
    const result = await resolveIntent({ ...query, studentId: req.user._id })
    return res.json(formatResponse(query, result))
  } catch {
    console.error('Unable to answer a JAGO query.')
    return res.status(500).json({ message: 'JAGO could not load the answer. Please try again.' })
  }
}
