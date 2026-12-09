import { api, authenticatedRequest, getApiErrorMessage } from './api.js'
import { notifyReminderEvidenceChange } from './reminders.js'

export async function listDocuments(signal) {
  const { data } = await api.get('/documents', authenticatedRequest(signal))
  return data.documents
}

export async function saveDocument({ document, documentType, file, signal }) {
  const form = new FormData()
  if (!document) form.append('documentType', documentType)
  form.append('file', file)

  const response = document
    ? await api.put(`/documents/${encodeURIComponent(document.id)}`, form, authenticatedRequest(signal))
    : await api.post('/documents/upload', form, authenticatedRequest(signal))
  notifyReminderEvidenceChange()
  return response.data
}

export async function deleteDocument(id, signal) {
  await api.delete(`/documents/${encodeURIComponent(id)}`, authenticatedRequest(signal))
  notifyReminderEvidenceChange()
}

export async function verifyDocument(id, certificateId, signal) {
  const payload = certificateId === undefined ? {} : { certificateId }
  const { data } = await api.post(`/documents/${encodeURIComponent(id)}/verify`, payload, authenticatedRequest(signal))
  notifyReminderEvidenceChange()
  return data
}

export async function fetchDocumentFile(id, signal) {
  const { data } = await api.get(`/documents/${encodeURIComponent(id)}/file`, {
    ...authenticatedRequest(signal), responseType: 'blob',
  })
  return data
}

export async function getDocumentError(error, fallback) {
  const body = error.response?.data
  if (body instanceof Blob && body.type.includes('application/json')) {
    try {
      const { message } = JSON.parse(await body.text())
      if (typeof message === 'string' && message) return message
    } catch {
      // Use the standard error message if the response body cannot be read.
    }
  }
  return getApiErrorMessage(error, fallback)
}
