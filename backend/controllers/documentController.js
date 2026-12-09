import mongoose from 'mongoose'
import Document from '../models/Document.js'
import { cleanUpDocumentFile, readDocumentFile, removeDocumentFile, storeDocumentFile } from '../services/documentStorage.js'
import { verifyStudentDocument } from '../services/documentVerificationService.js'

const documentTypes = Document.schema.path('documentType').enumValues
const duplicateMessage = 'You already have a document of this type.'
const notFoundMessage = 'Document not found.'

function documentDetails(document) {
  return {
    id: document.id,
    documentType: document.documentType,
    originalName: document.originalName,
    mimeType: document.mimeType,
    fileSize: document.fileSize,
    verificationStatus: document.verificationStatus,
    verificationRemarks: document.verificationRemarks,
    verificationMethod: document.verificationMethod,
    verificationTimestamp: document.verificationTimestamp,
    uploadedAt: document.uploadedAt ?? document.createdAt,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  }
}

function fileDetails(req, storedFileName) {
  const { mimeType } = req.documentFormat
  return {
    originalName: req.file.originalname,
    storedFileName,
    mimeType,
    fileSize: req.file.size,
    verificationStatus: 'pending',
    uploadedAt: new Date(),
  }
}

export async function uploadDocument(req, res) {
  const value = req.body.documentType
  const documentType = typeof value === 'string' ? value.trim() : ''
  if (!documentTypes.includes(documentType)) {
    return res.status(400).json({ message: 'Select a valid document type.' })
  }

  const studentId = req.user._id
  let storedFileName
  let document

  try {
    // Wait for the unique index before accepting concurrent uploads.
    await Document.init()
    if (await Document.exists({ studentId, documentType })) {
      return res.status(409).json({ message: duplicateMessage })
    }

    storedFileName = await storeDocumentFile(req.file.buffer, req.documentFormat.extension)
    document = await Document.create({
      studentId,
      documentType,
      ...fileDetails(req, storedFileName),
    })
  } catch (error) {
    if (storedFileName) await cleanUpDocumentFile(storedFileName)
    if (error.code === 11000) {
      return res.status(409).json({ message: duplicateMessage })
    }
    console.error('Unable to save a document upload.')
    return res.status(500).json({ message: 'Unable to save your document. Please try again later.' })
  }

  return res.status(201).json({
    message: 'Document uploaded successfully.',
    document: documentDetails(document),
  })
}

export async function listDocuments(req, res) {
  try {
    const documents = await Document.find({ studentId: req.user._id }).sort({ createdAt: -1 })
    return res.json({ documents: documents.map(documentDetails) })
  } catch {
    console.error('Unable to list student documents.')
    return res.status(500).json({ message: 'Unable to load your documents.' })
  }
}

export async function loadOwnedDocument(req, res, next) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Invalid document ID.' })
  }
  try {
    const document = await Document.findOne({ _id: req.params.id, studentId: req.user._id })
    if (!document) return res.status(404).json({ message: notFoundMessage })
    req.ownedDocument = document
    next()
  } catch {
    console.error('Unable to look up a student document.')
    return res.status(500).json({ message: 'Unable to load your document.' })
  }
}

export async function downloadDocument(req, res) {
  return sendDocumentFile(res, req.ownedDocument, req.query.view === 'inline')
}

export async function sendDocumentFile(res, document, inline) {
  try {
    const bytes = await readDocumentFile(document.storedFileName)
    res.attachment(document.originalName)
    if (inline) {
      res.set('Content-Disposition', res.get('Content-Disposition').replace(/^attachment/, 'inline'))
    }
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Content-Security-Policy', "sandbox; default-src 'none'")
    return res.type(document.mimeType).send(bytes)
  } catch (error) {
    if (error.code === 'ENOENT') return res.status(404).json({ message: 'Document file not found.' })
    console.error('Unable to read a private document file.')
    return res.status(500).json({ message: 'Unable to read the document file.' })
  }
}

function currentDocumentFilter(req) {
  return {
    _id: req.ownedDocument._id,
    studentId: req.user._id,
    storedFileName: req.ownedDocument.storedFileName,
  }
}

async function cleanUpFailedReplacement(req, storedFileName) {
  const { _id, studentId } = currentDocumentFilter(req)
  try {
    // A connection error can arrive after MongoDB applies the update.
    const current = await Document.findOne({ _id, studentId })
    if (current?.storedFileName !== storedFileName) await cleanUpDocumentFile(storedFileName)
  } catch {
    console.error('Unable to confirm the outcome of a private file replacement.')
  }
}

export async function verifyDocument(req, res) {
  const body = req.body ?? {}
  const { certificateId } = body
  if (Array.isArray(body) || typeof body !== 'object'
    || Object.keys(body).some((key) => key !== 'certificateId')
    || (certificateId !== undefined && (typeof certificateId !== 'string' || certificateId.length > 100))) {
    return res.status(400).json({ message: 'Send only a certificateId string of up to 100 characters.' })
  }

  try {
    if (req.ownedDocument.reviewedBy) {
      return res.status(409).json({ message: 'An administrator has already reviewed this upload.' })
    }
    const verification = await verifyStudentDocument(
      req.ownedDocument.documentType, certificateId?.trim(), req.user,
    )
    // A replacement or admin decision can land while the lookup is running.
    const document = await Document.findOneAndUpdate({
      ...currentDocumentFilter(req),
      reviewedBy: { $exists: false },
    }, {
      $set: verification,
    }, { returnDocument: 'after', runValidators: true })
    if (!document) {
      return res.status(409).json({ message: 'The document changed. Refresh and try again.' })
    }
    return res.json({ message: 'Simulated certificate verification completed.', document: documentDetails(document) })
  } catch {
    console.error('Unable to complete simulated certificate verification.')
    return res.status(500).json({ message: 'Unable to complete simulated certificate verification.' })
  }
}

export async function replaceDocument(req, res) {
  let storedFileName
  let document
  try {
    storedFileName = await storeDocumentFile(req.file.buffer, req.documentFormat.extension)
    document = await Document.findOneAndUpdate(currentDocumentFilter(req), {
      $set: fileDetails(req, storedFileName),
      $unset: { verificationRemarks: 1, verificationMethod: 1, verificationTimestamp: 1, reviewedBy: 1 },
    }, { returnDocument: 'after', runValidators: true })
  } catch {
    if (storedFileName) await cleanUpFailedReplacement(req, storedFileName)
    console.error('Unable to replace a student document.')
    return res.status(500).json({ message: 'Unable to replace your document.' })
  }

  if (!document) {
    await cleanUpDocumentFile(storedFileName)
    return res.status(409).json({ message: 'The document changed. Refresh and try again.' })
  }

  await cleanUpDocumentFile(req.ownedDocument.storedFileName)
  return res.json({ message: 'Document replaced successfully.', document: documentDetails(document) })
}

export async function deleteDocument(req, res) {
  let document
  try {
    document = await Document.findOneAndDelete(currentDocumentFilter(req))
    if (!document) return res.status(409).json({ message: 'The document changed. Refresh and try again.' })
  } catch {
    console.error('Unable to delete document metadata.')
    return res.status(500).json({ message: 'Unable to delete your document.' })
  }

  try {
    await removeDocumentFile(document.storedFileName)
  } catch {
    console.error('Document metadata was deleted but private file cleanup failed.')
    return res.status(500).json({ message: 'The document was removed from your wallet, but its stored file could not be removed.' })
  }
  return res.status(204).end()
}
