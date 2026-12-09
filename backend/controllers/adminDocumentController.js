import mongoose from 'mongoose'
import Document from '../models/Document.js'
import { documentVersion } from '../services/documentStorage.js'
import { sendDocumentFile } from './documentController.js'

const manualReviewMethod = 'manual_demo_review'

function reviewDetails(document) {
  return {
    id: String(document._id),
    documentType: document.documentType,
    uploadedAt: document.uploadedAt ?? document.createdAt,
    verificationStatus: document.verificationStatus,
    verificationRemarks: document.verificationRemarks ?? null,
    verificationMethod: document.verificationMethod ?? null,
    verificationTimestamp: document.verificationTimestamp ?? null,
    reviewedBy: document.reviewedBy ?? null,
    documentVersion: documentVersion(document.storedFileName),
  }
}

export async function listReviewDocuments(req, res) {
  try {
    const documents = await Document.find({ verificationStatus: 'manual_review' })
      .sort({ createdAt: 1, _id: 1 })
      .populate('studentId', 'name email')
    return res.json({
      documents: documents.map((document) => ({
        ...reviewDetails(document),
        student: document.studentId && {
          id: String(document.studentId._id),
          name: document.studentId.name,
          email: document.studentId.email,
        },
      })),
    })
  } catch {
    console.error('Unable to load the manual document review queue.')
    return res.status(500).json({ message: 'Unable to load documents for review.' })
  }
}

export async function viewReviewDocument(req, res) {
  const { id } = req.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid document ID.' })
  }

  try {
    const document = await Document.findById(id)
    if (!document) return res.status(404).json({ message: 'Document not found.' })

    res.set('X-Document-Version', documentVersion(document.storedFileName))
    res.set('Access-Control-Expose-Headers', 'X-Document-Version')
    return sendDocumentFile(res, document, true)
  } catch {
    console.error('Unable to look up a document for administrator preview.')
    return res.status(500).json({ message: 'Unable to load the document.' })
  }
}

export async function reviewDocument(req, res) {
  const { id } = req.params
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid document ID.' })
  }

  const { decision, remarks, documentVersion: version } = req.body ?? {}
  if (decision !== 'approve' && decision !== 'reject') {
    return res.status(400).json({ message: 'Decision must be approve or reject.' })
  }
  if (typeof remarks !== 'string' || !remarks.trim() || remarks.trim().length > 1000) {
    return res.status(400).json({ message: 'Enter review remarks of 1 to 1000 characters.' })
  }
  if (typeof version !== 'string' || !/^[a-f0-9]{64}$/.test(version)) {
    return res.status(400).json({ message: 'Provide the document version from the review queue or preview.' })
  }

  const conflict = 'This upload changed or is no longer awaiting manual review. Refresh the review queue.'
  try {
    const current = await Document.findById(id)
    if (!current) return res.status(404).json({ message: 'Document not found.' })
    if (documentVersion(current.storedFileName) !== version) return res.status(409).json({ message: conflict })

    // Require the same file and queue status at the time MongoDB writes the decision.
    const document = await Document.findOneAndUpdate({
      _id: id,
      storedFileName: current.storedFileName,
      verificationStatus: 'manual_review',
    }, {
      $set: {
        verificationStatus: decision === 'approve' ? 'verified' : 'rejected',
        verificationRemarks: remarks.trim(),
        verificationMethod: manualReviewMethod,
        verificationTimestamp: new Date(),
        reviewedBy: req.user._id,
      },
    }, { returnDocument: 'after', runValidators: true })
    if (!document) return res.status(409).json({ message: conflict })

    return res.json({
      message: 'Manual demo review recorded. Government verification was not performed.',
      document: reviewDetails(document),
    })
  } catch {
    console.error('Unable to save a manual document review.')
    return res.status(500).json({ message: 'Unable to save the document review.' })
  }
}
