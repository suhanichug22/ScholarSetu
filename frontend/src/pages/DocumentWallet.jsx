import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LockKeyhole } from 'lucide-react'
import DocumentCard from '../components/DocumentCard.jsx'
import DocumentPreview from '../components/DocumentPreview.jsx'
import { useAuth } from '../context/useAuth.js'
import { useConnectionStatus } from '../context/useLowInternet.js'
import { useDocuments } from '../context/useDocuments.js'
import { documentTypes } from '../data/documentWallet.js'
import { isUnconfirmedWrite } from '../services/api.js'
import { deleteDocument, fetchDocumentFile, getDocumentError, listDocuments, saveDocument, verifyDocument } from '../services/documents.js'

function downloadFile(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = window.document.createElement('a')
  link.href = url
  link.download = name
  window.document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function DocumentWallet() {
  const { logout } = useAuth()
  const offline = useConnectionStatus() === 'offline'
  const { documents, setDocuments, error, retry } = useDocuments()
  const [operation, setOperation] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [unconfirmedType, setUnconfirmedType] = useState(null)
  const [preview, setPreview] = useState(null)
  const activeRequest = useRef(null)
  const previewUrl = preview?.url

  useEffect(() => () => activeRequest.current?.abort(), [])
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  async function run(type, label, action, writes = true) {
    if (activeRequest.current || offline || (writes && unconfirmedType)) return false

    const controller = new AbortController()
    activeRequest.current = controller
    setOperation({ type, label })
    setFeedback(null)
    try {
      const message = await action(controller.signal)
      if (controller.signal.aborted) return false
      if (message) setFeedback({ type, message })
      return true
    } catch (error) {
      if (controller.signal.aborted) return false
      if (error.response?.status === 401) {
        logout()
        return false
      }
      const unconfirmed = writes && isUnconfirmedWrite(error)
      const message = unconfirmed
        ? 'We couldn’t confirm the document change. Check your wallet before trying again.'
        : await getDocumentError(error, 'Unable to complete this action. Please try again.')
      if (unconfirmed) setUnconfirmedType(type)
      if (!controller.signal.aborted) setFeedback({ type, message, error: true })
      return false
    } finally {
      activeRequest.current = null
      if (!controller.signal.aborted) setOperation(null)
    }
  }

  function save(type, document, file) {
    return run(type, document ? 'Replacing document…' : 'Uploading document…', async (signal) => {
      const result = await saveDocument({ documentType: type, document, file, signal })
      if (!signal.aborted) {
        setDocuments((current) => [...current.filter((item) => item.documentType !== type), result.document])
      }
      return result.message
    })
  }

  function access(type, document, action) {
    return run(type, 'Retrieving private file…', async (signal) => {
      const blob = await fetchDocumentFile(document.id, signal)
      if (signal.aborted) return
      if (action === 'download') {
        downloadFile(blob, document.originalName)
        return 'Download started.'
      }
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(blob.type)) {
        throw new Error('Unsupported preview format')
      }
      setPreview({ url: URL.createObjectURL(blob), name: document.originalName, mimeType: blob.type })
    }, false)
  }

  function checkWallet() {
    return run(unconfirmedType, 'Checking your wallet…', async signal => {
      const items = await listDocuments(signal)
      if (signal.aborted) return
      setDocuments(items)
      setUnconfirmedType(null)
      return 'Wallet refreshed. Check the current document and its last update before trying again.'
    }, false)
  }

  function verify(type, document, certificateId) {
    const label = certificateId === undefined ? 'Requesting manual review…' : 'Requesting verification…'
    return run(type, label, async (signal) => {
      const result = await verifyDocument(document.id, certificateId, signal)
      if (!signal.aborted) {
        setDocuments((current) => current.map((item) => item.id === document.id ? result.document : item))
      }
      return result.message
    })
  }

  function remove(type, document) {
    return run(type, 'Deleting document…', async (signal) => {
      await deleteDocument(document.id, signal)
      if (!signal.aborted) setDocuments((current) => current.filter(({ id }) => id !== document.id))
      return 'Document deleted.'
    })
  }

  return (
    <section aria-labelledby="wallet-title" className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <header className="rounded-2xl bg-forest p-5 text-white sm:p-8">
        <Link to="/dashboard" className="inline-flex min-h-11 items-center text-sm font-semibold text-gold underline underline-offset-4 focus-visible:outline-white">Back to Dashboard</Link>
        <h1 id="wallet-title" className="mt-1 font-display text-3xl font-semibold sm:text-5xl">Document Wallet</h1>
        <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-cream">
          <LockKeyhole size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-gold" />
          Store the documents your scholarships ask for. PDF, JPG, JPEG, and PNG files up to 5 MB are accepted.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-cream">
          Document verification is for demonstration only. The simulation checks student details against dummy records and provides no government authentication of uploaded files.
        </p>
        {documents && <p className="mt-4 font-semibold text-gold">{documents.length} uploaded</p>}
      </header>
      {error && (
        <div className="mt-5">
          <p role="alert" className="text-red-800">{error}</p>
          <button className="mt-2 min-h-11 rounded-md border border-forest/20 px-4 font-semibold disabled:opacity-60" type="button" disabled={offline || Boolean(operation)} onClick={retry}>Try again</button>
        </div>
      )}
      {unconfirmedType && (
        <button type="button" disabled={offline || Boolean(operation)} onClick={checkWallet}
          className="mt-5 min-h-11 rounded-md border border-forest/20 px-4 font-semibold disabled:opacity-60">
          Check document wallet
        </button>
      )}
      {!documents && !error && <p role="status" className="mt-5 text-sm">Loading your documents…</p>}
      {documents && (
        <ul role="list" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {documentTypes.map((type) => {
            const document = documents.find((item) => item.documentType === type)
            return (
              <li key={type} className="min-w-0">
                <DocumentCard type={type} document={document} disabled={Boolean(operation)}
                  offline={offline} writesBlocked={Boolean(unconfirmedType)}
                  pending={operation?.type === type ? operation.label : null}
                  onSave={(file) => save(type, document, file)}
                  onVerify={(certificateId) => verify(type, document, certificateId)}
                  onAccess={(action) => access(type, document, action)}
                  onDelete={() => remove(type, document)} />
                {feedback?.type === type && (
                  <p role={feedback.error ? 'alert' : 'status'} className={`mt-2 px-2 text-sm font-semibold ${feedback.error ? 'text-red-800' : 'text-forest'}`}>
                    {feedback.message}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {preview && <DocumentPreview preview={preview} onClose={() => setPreview(null)} />}
    </section>
  )
}
