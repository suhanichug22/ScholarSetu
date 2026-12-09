import { json, Router } from 'express'
import { createApplicationDraft, getApplication, getApplicationReadiness, listApplications, submitApplication } from '../controllers/applicationController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()

router.use(requireAuth, (req, res, next) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ message: 'Scholarship applications are available to student accounts only.' })
  }
  res.set('Cache-Control', 'no-store')
  next()
})

router.post('/', json(), createApplicationDraft)
router.post('/:id/submit', json(), submitApplication)
router.get('/', listApplications)
router.get('/:id/readiness', getApplicationReadiness)
router.get('/:id', getApplication)

router.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Send a valid JSON request body.' })
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ message: 'The request body is too large.' })
  }
  return next(error)
})

export default router
