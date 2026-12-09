import { api, authenticatedRequest } from './api.js'

const queuePath = '/admin/documents'

export async function listAdminDocuments(signal) {
  const { data } = await api.get(queuePath, authenticatedRequest(signal))
  return data.documents
}

export async function fetchAdminDocument(id, signal) {
  const { data, headers } = await api.get(`${queuePath}/${encodeURIComponent(id)}/view`, {
    ...authenticatedRequest(signal), responseType: 'blob',
  })
  return { blob: data, documentVersion: headers.get('x-document-version') }
}

export async function reviewAdminDocument(document, decision, remarks, signal) {
  const { data } = await api.patch(`${queuePath}/${encodeURIComponent(document.id)}/review`, {
    decision,
    remarks,
    documentVersion: document.documentVersion,
  }, authenticatedRequest(signal))
  return data
}
