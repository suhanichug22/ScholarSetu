import { json, Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import { refreshReminderInbox } from '../services/reminderInbox.js'

const router = Router()

router.use(requireAuth, (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.user.role !== 'student') {
    return res.status(403).json({ message: 'Reminders are available to student accounts only.' })
  }
  next()
})

async function sendInbox(req, res, readChange) {
  try {
    const { outcome, ...inbox } = await refreshReminderInbox(req.user._id, readChange)
    if (outcome === 'missing') return res.status(404).json({ message: 'Reminder not found.' })
    if (outcome === 'stale') {
      return res.status(409).json({ message: 'This reminder changed. Refresh your inbox and try again.' })
    }
    if (outcome === 'busy') {
      return res.status(503).json({ message: 'The reminder inbox is busy. Try again.' })
    }
    return res.json(inbox)
  } catch {
    console.error('Unable to refresh the student reminder inbox.')
    return res.status(503).json({ message: 'Unable to load reminders. Try again.' })
  }
}

router.get('/', (req, res) => sendInbox(req, res))

router.patch('/:key', json({ limit: '2kb' }), (req, res) => {
  const { key } = req.params
  const body = req.body
  if (!key || key.length > 120 || !body || Object.keys(body).length !== 2 ||
    typeof body.read !== 'boolean' || typeof body.revision !== 'string' ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(body.revision)) {
    return res.status(400).json({ message: 'Send a reminder revision and a boolean read state.' })
  }
  return sendInbox(req, res, { key, revision: body.revision, read: body.read })
})

router.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Send valid JSON.' })
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request body is too large.' })
  return next(error)
})

export default router
