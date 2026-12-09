import assert from 'node:assert/strict'
import test from 'node:test'
import { documentTypes, documentUploadStage, validateDocumentFile } from '../data/documentWallet.js'
import { api, sessionTokenKey } from './api.js'
import { deleteDocument, fetchDocumentFile, getDocumentError, listDocuments, saveDocument, verifyDocument } from './documents.js'

const file = new File(['%PDF-1.4\nDummy test file\n%%EOF\n'], 'dummy.pdf', { type: 'application/pdf' })

test('wallet sends authenticated document and verification requests with the expected payloads', async (t) => {
  const adapter = api.defaults.adapter
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem: (key) => key === sessionTokenKey ? 'dummy-token' : null },
  })
  t.after(() => {
    api.defaults.adapter = adapter
    if (previousStorage) Object.defineProperty(globalThis, 'sessionStorage', previousStorage)
    else delete globalThis.sessionStorage
  })
  const requests = []
  const document = { id: 'dummy-id', documentType: 'Identity Proof' }
  const verification = {
    document: { ...document, verificationStatus: 'manual_review', verificationRemarks: 'Simulation only.' },
    message: 'Simulated certificate verification completed.',
  }
  api.defaults.adapter = async (config) => {
    requests.push(config)
    const data = config.url.endsWith('/verify') ? verification : config.responseType === 'blob' ? file
      : config.method === 'get' ? { documents: [document] } : { document }
    return { data, status: 200, headers: {}, config }
  }
  const { signal } = new AbortController()

  assert.deepEqual(await listDocuments(signal), [document])
  await saveDocument({ documentType: document.documentType, file, signal })
  await saveDocument({ document, file, signal })
  assert.equal(await fetchDocumentFile(document.id, signal), file)
  await deleteDocument(document.id, signal)
  assert.deepEqual(await verifyDocument('certificate/id', 'DEMO-ST-001', signal), verification)
  assert.deepEqual(await verifyDocument(document.id, undefined, signal), verification)

  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
    ['get', '/documents'],
    ['post', '/documents/upload'],
    ['put', '/documents/dummy-id'],
    ['get', '/documents/dummy-id/file'],
    ['delete', '/documents/dummy-id'],
    ['post', '/documents/certificate%2Fid/verify'],
    ['post', '/documents/dummy-id/verify'],
  ])
  for (const request of requests) {
    assert.equal(request.headers.get('Authorization'), 'Bearer dummy-token')
    assert.equal(request.signal, signal)
  }
  assert.deepEqual([...requests[1].data.keys()], ['documentType', 'file'])
  assert.equal(requests[1].data.get('documentType'), 'Identity Proof')
  assert.equal(requests[1].data.get('file').name, 'dummy.pdf')
  assert.deepEqual([...requests[2].data.keys()], ['file'])
  assert.equal(requests[3].responseType, 'blob')
  assert.deepEqual(JSON.parse(requests[5].data), { certificateId: 'DEMO-ST-001' })
  assert.deepEqual(JSON.parse(requests[6].data), {})
})

test('wallet handles file rules, private-file errors, and incomplete journey stages', async () => {
  assert.equal(documentTypes.length, 7)
  for (const extension of ['pdf', 'jpg', 'jpeg', 'PNG']) {
    assert.equal(validateDocumentFile({ name: `dummy.${extension}`, size: 5 * 1024 * 1024 }), '')
  }
  assert.match(validateDocumentFile({ name: 'dummy.pdf', size: 5 * 1024 * 1024 + 1 }), /5 MB/)
  assert.match(validateDocumentFile({ name: 'dummy.exe', size: 12 }), /PDF/)
  assert.match(validateDocumentFile({ name: 'dummy.pdf', size: 0 }), /non-empty/)
  assert.equal(await getDocumentError({
    response: { data: new Blob(['{"message":"Document file not found."}'], { type: 'application/json' }) },
  }, 'Fallback'), 'Document file not found.')
  assert.equal(documentUploadStage(0), 'Not Started')
  assert.match(documentUploadStage(1), /In Progress/)
  assert.match(documentUploadStage(7), /In Progress/)
  assert.equal(documentUploadStage('Not Available'), 'Not Available')
})
