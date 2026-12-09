import { Router } from 'express'
import { getMe, login, signup } from '../controllers/authController.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

router.post('/signup', signup)
router.post('/login', login)
router.get('/me', requireAuth, getMe)

export default router

