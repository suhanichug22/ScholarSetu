import { Router } from 'express'
import { getStudentProfile, putStudentProfile } from '../controllers/studentProfileController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()

router.use(requireAuth, (req, res, next) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ message: 'Student profiles are available to student accounts only.' })
  }
  res.set('Cache-Control', 'no-store')
  next()
})

router.get('/', getStudentProfile)
router.put('/', putStudentProfile)

export default router
