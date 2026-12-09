import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ShieldCheck, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import AdminDocumentReviewCard from '../components/AdminDocumentReviewCard.jsx'
import DocumentPreview from '../components/DocumentPreview.jsx'
import { useAuth } from '../context/useAuth.js'
import { getDocumentError } from '../services/documents.js'
import { getReviewPreview, loadReviewQueue, staleDocumentMessage, submitReview } from '../utils/adminDocumentReview.js'

export default function AdminDashboard() {
  const { logout } = useAuth()
  const [queue, setQueue] = useState({ status: 'loading' })
  const [operation, setOperation] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [preview, setPreview] = useState(null)
  const session = useRef(null)
  const busy = useRef(false)
  const previewUrl = preview?.url

  const refresh = useCallback(async (signal) => {
    if (await loadReviewQueue(signal, setQueue) === 'expired' && !signal.aborted) logout()
  }, [logout])

  useEffect(() => {
    const controller = new AbortController()
    session.current = controller
    refresh(controller.signal)
    return () => controller.abort()
  }, [refresh])

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  async function run(id, label, action) {
    const signal = session.current?.signal
    if (busy.current || !signal || signal.aborted) return
    busy.current = true
    setOperation({ id, label })
    setFeedback(null)
    try {
      await action(signal)
    } catch (error) {
      if (signal.aborted) return
      if (error.response?.status === 401) {
        logout()
        return
      }
      const message = await getDocumentError(error, 'Unable to complete this action. Please try again.')
      if (!signal.aborted) setFeedback({ type: 'error', message })
    } finally {
      busy.current = false
      if (!signal.aborted) setOperation(null)
    }
  }

  function view(document) {
    return run(document.id, 'Retrieving private document…', async (signal) => {
      const result = await getReviewPreview(document, signal)
      if (signal.aborted) return
      if (!result) {
        setFeedback({ type: 'conflict', message: staleDocumentMessage })
        await refresh(signal)
        return
      }
      const { blob, ...details } = result
      setPreview({ ...details, url: URL.createObjectURL(blob) })
    })
  }

  function review(document, decision, remarks) {
    return run(document.id, 'Saving review decision…', async (signal) => {
      const result = await submitReview(document, decision, remarks, signal)
      if (signal.aborted) return
      setFeedback(result)
      if (result.type !== 'error') await refresh(signal)
    })
  }

  return (
    <section aria-labelledby="admin-title" className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <header className="rounded-2xl bg-forest p-5 text-cream sm:p-8">
        <p className="flex items-center gap-2 text-sm font-semibold text-gold">
          <ShieldCheck size={18} aria-hidden="true" /> Admin Dashboard
        </p>
        <h1 id="admin-title" className="mt-2 font-display text-3xl font-semibold sm:text-5xl">Document Review</h1>
        <p className="mt-3 max-w-prose text-sm sm:text-base">Manual demonstration review only. Decisions do not authenticate documents with any government authority.</p>
      </header>
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        <section aria-labelledby="admin-applications-title" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-forest/15 bg-white p-5">
          <h2 id="admin-applications-title" className="font-display text-2xl font-semibold">Applications</h2>
          <Link to="/admin/applications" className="inline-flex min-h-11 items-center rounded-lg bg-forest px-4 text-sm font-semibold text-cream">
            View applications
          </Link>
        </section>
        <section aria-labelledby="admin-silent-students-title" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-forest/15 bg-white p-5">
          <h2 id="admin-silent-students-title" className="flex items-center gap-2 font-display text-2xl font-semibold">
            <UsersRound size={20} aria-hidden="true" /> Silent Students
          </h2>
          <Link to="/admin/silent-students" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-gold/25 px-4 text-sm font-semibold hover:bg-gold/40">
            View detections <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </div>
      <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">Review queue</h2>
        {queue.status === 'ready' && (
          <p aria-live="polite" className="rounded-full bg-gold/25 px-3 py-1 text-sm font-semibold">
            {queue.documents.length} awaiting review
          </p>
        )}
      </div>
      {feedback && (
        <p role={feedback.type === 'success' ? 'status' : 'alert'}
          className={`mb-4 rounded-lg border p-3 text-sm font-semibold ${feedback.type === 'error'
            ? 'border-red-800/20 bg-white text-red-800' : 'border-forest/15 bg-gold/20'}`}>
          {feedback.message}
        </p>
      )}
      {queue.status === 'loading' && <p role="status" className="rounded-xl border border-forest/15 bg-white p-5">Loading the review queue…</p>}
      {queue.status === 'error' && (
        <div className="rounded-xl border border-forest/15 bg-white p-5">
          <p role="alert" className="text-red-800">{queue.message}</p>
          <button type="button" disabled={Boolean(operation)} onClick={() => run(null, '', refresh)}
            className="mt-3 min-h-11 rounded-lg bg-forest px-4 text-sm font-semibold text-white disabled:opacity-50">
            Try again
          </button>
        </div>
      )}
      {queue.status === 'ready' && (queue.documents.length === 0 ? (
        <p className="rounded-xl border border-forest/15 bg-white p-5">No documents are awaiting manual review.</p>
      ) : (
        <ul className="grid gap-4" role="list">
          {queue.documents.map((document) => (
            <li key={`${document.id}:${document.documentVersion}`} className="min-w-0">
              <AdminDocumentReviewCard document={document} disabled={Boolean(operation)}
                operation={operation?.id === document.id ? operation : null} onView={view} onReview={review} />
            </li>
          ))}
        </ul>
      ))}
      {preview && <DocumentPreview preview={preview} onClose={() => setPreview(null)} />}
    </section>
  )
}
