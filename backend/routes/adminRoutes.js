import { json, Router } from 'express'
import { getAdminApplication, listAdminApplications, updateAdminApplicationStatus } from '../controllers/adminApplicationController.js'
import { listReviewDocuments, reviewDocument, viewReviewDocument } from '../controllers/adminDocumentController.js'
import { listSilentStudents } from '../controllers/adminSilentStudentController.js'
import { getMe } from '../controllers/authController.js'
import { requireAdmin, requireAuth } from '../middleware/authMiddleware.js'

const router = Router()

router.use(requireAuth, requireAdmin, (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

router.get('/me', getMe)
router.get('/jago/silent-students', listSilentStudents)
router.get('/applications', listAdminApplications)
router.get('/applications/:id', getAdminApplication)
router.patch('/applications/:id/status', json(), updateAdminApplicationStatus)
router.get('/documents', listReviewDocuments)
router.get('/documents/:id/view', viewReviewDocument)
router.patch('/documents/:id/review', reviewDocument)

export default router
