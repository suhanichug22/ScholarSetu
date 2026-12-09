import { json, Router } from 'express'
import { queryJago } from '../controllers/jagoController.js'
import { simulateJagoDecision } from '../controllers/jagoSimulationController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()
const windowMs = 60_000
const maxRequests = 30
const maxTrackedStudents = 10_000
const counts = new Map()
let windowEnds = 0

function limitQueries(req, res, next) {
  const now = Date.now()
  if (now >= windowEnds) {
    counts.clear()
    windowEnds = now + windowMs
  }
  const studentId = String(req.user._id)
  const count = counts.get(studentId) ?? 0
  if (count >= maxRequests || (count === 0 && counts.size >= maxTrackedStudents)) {
    res.set('Retry-After', String(Math.ceil((windowEnds - now) / 1000)))
    return res.status(429).json({ message: 'Too many JAGO requests. Please try again shortly.' })
  }
  counts.set(studentId, count + 1)
  next()
}

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
}, requireAuth, (req, res, next) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ message: 'JAGO is available to student accounts only.' })
  }
  next()
})

router.post('/query', limitQueries, json({ limit: '4kb' }), queryJago)
router.post('/simulate', limitQueries, json({ limit: '4kb' }), simulateJagoDecision)

router.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Send valid JSON.' })
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'The request body is too large.' })
  return next(error)
})

export default router
