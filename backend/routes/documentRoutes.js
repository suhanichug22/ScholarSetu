import { Router } from 'express'
import {
  deleteDocument, downloadDocument, listDocuments, loadOwnedDocument, replaceDocument, uploadDocument, verifyDocument,
} from '../controllers/documentController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { documentReplacementMiddleware, documentUploadMiddleware } from '../middleware/documentUploadMiddleware.js'

const router = Router()

router.use(requireAuth, (req, res, next) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ message: 'The document wallet is available to student accounts only.' })
  }
  res.set('Cache-Control', 'no-store')
  next()
})

router.post('/upload', documentUploadMiddleware, uploadDocument)
router.get('/', listDocuments)
router.get('/:id/file', loadOwnedDocument, downloadDocument)
router.post('/:id/verify', loadOwnedDocument, verifyDocument)
router.put('/:id', loadOwnedDocument, documentReplacementMiddleware, replaceDocument)
router.delete('/:id', loadOwnedDocument, deleteDocument)

export default router
