import { fetchAdminDocument, listAdminDocuments, reviewAdminDocument } from '../services/adminDocuments.js'
import { getDocumentError } from '../services/documents.js'

export const reviewRemarksLimit = 1000
export const staleDocumentMessage = 'This document has changed or has already been reviewed. Check the queue before trying again.'

export async function loadReviewQueue(signal, setQueue) {
  setQueue({ status: 'loading' })
  try {
    const documents = await listAdminDocuments(signal)
    if (!signal.aborted) setQueue({ status: 'ready', documents })
  } catch (error) {
    if (signal.aborted) return
    if (error.response?.status === 401) return 'expired'
    const message = await getDocumentError(error, 'Unable to load the review queue. Please try again.')
    if (!signal.aborted) setQueue({ status: 'error', message })
  }
}

export async function getReviewPreview(document, signal) {
  const { blob, documentVersion } = await fetchAdminDocument(document.id, signal)
  if (documentVersion !== document.documentVersion) return null
  if (!['application/pdf', 'image/jpeg', 'image/png'].includes(blob.type)) {
    throw new Error('Unsupported preview format')
  }
  const extension = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }[blob.type]
  return { blob, name: `${document.documentType}.${extension}`, mimeType: blob.type }
}

export function reviewRemarksError(remarks) {
  if (!remarks.trim()) return 'Enter review remarks before submitting a decision.'
  if (remarks.trim().length > reviewRemarksLimit) return 'Review remarks must be 1,000 characters or fewer.'
  return ''
}

export async function submitReview(document, decision, remarks, signal) {
  const validationError = reviewRemarksError(remarks)
  if (validationError) return { type: 'error', message: validationError }

  try {
    await reviewAdminDocument(document, decision, remarks.trim(), signal)
    return { type: 'success', message: decision === 'approve' ? 'Document approved.' : 'Document rejected.' }
  } catch (error) {
    if (error.response?.status === 409) return { type: 'conflict', message: staleDocumentMessage }
    throw error
  }
}
