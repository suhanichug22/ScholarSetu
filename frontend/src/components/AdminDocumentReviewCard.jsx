import { useId, useRef, useState } from 'react'
import { Eye } from 'lucide-react'
import { reviewRemarksError, reviewRemarksLimit } from '../utils/adminDocumentReview.js'

const uploadDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const statusLabels = { manual_review: 'Awaiting manual review' }
const buttonStyle = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50'

export default function AdminDocumentReviewCard({ document, disabled, operation, onView, onReview }) {
  const id = useId()
  const remarksField = useRef(null)
  const [remarks, setRemarks] = useState('')
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    if (disabled) return
    const decision = event.nativeEvent.submitter?.value
    if (!decision) return
    const message = reviewRemarksError(remarks)
    setError(message)
    if (message) {
      remarksField.current.focus()
      return
    }
    const action = decision === 'approve' ? 'Approve' : 'Reject'
    if (window.confirm(`${action} this ${document.documentType} and share your remarks with the student?`)) {
      onReview(document, decision, remarks)
    }
  }

  return (
    <article aria-labelledby={id + '-title'} aria-busy={Boolean(operation)}
      className="grid min-w-0 gap-5 rounded-2xl border border-forest/15 bg-white p-5 shadow-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
      <div className="min-w-0">
        <span className="inline-block rounded-full bg-gold/25 px-3 py-1 text-xs font-semibold">
          {statusLabels[document.verificationStatus] ?? document.verificationStatus}
        </span>
        <h3 id={id + '-title'} className="mt-2 font-display text-2xl font-semibold">{document.documentType}</h3>
        <dl className="mt-3 space-y-2 text-sm [overflow-wrap:anywhere]">
          <div>
            <dt className="font-semibold">Student</dt>
            <dd>{document.student?.name ?? 'Student account unavailable'}</dd>
            {document.student?.email && <dd>{document.student.email}</dd>}
          </div>
          <div>
            <dt className="font-semibold">Uploaded</dt>
            <dd><time dateTime={document.uploadedAt}>{uploadDate.format(new Date(document.uploadedAt))} IST</time></dd>
          </div>
          <div>
            <dt className="font-semibold">Existing verification remarks</dt>
            <dd className="whitespace-pre-wrap">{document.verificationRemarks || 'No remarks yet.'}</dd>
          </div>
        </dl>
        <button type="button" className={`${buttonStyle} mt-4 border-forest/25 bg-cream`} disabled={disabled}
          onClick={() => onView(document)}>
          <Eye size={17} aria-hidden="true" /> View Document
        </button>
      </div>
      <form noValidate onSubmit={submit} className="min-w-0 lg:border-l lg:border-forest/10 lg:pl-8">
        <label htmlFor={id + '-remarks'} className="block text-sm font-semibold">Review remarks (required)</label>
        <p id={id + '-hint'} className="mt-1 text-sm text-ink">The student can read these remarks in their Document Wallet.</p>
        <textarea id={id + '-remarks'} ref={remarksField} value={remarks} required maxLength={reviewRemarksLimit} rows={4}
          disabled={disabled} aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-hint ${id}-error` : id + '-hint'}
          onChange={(event) => { setRemarks(event.target.value); setError('') }}
          className="mt-2 w-full resize-y rounded-lg border border-forest/35 bg-cream px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-forest"
        />
        {error && <p id={id + '-error'} role="alert" className="mt-1 text-sm font-semibold text-red-800">{error}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" value="approve" disabled={disabled}
            className={`${buttonStyle} border-forest bg-forest text-white`}>Approve</button>
          <button type="submit" value="reject" disabled={disabled}
            className={`${buttonStyle} border-red-800/40 bg-white text-red-800`}>Reject</button>
        </div>
        {operation && <p className="mt-3 text-sm font-semibold" role="status">{operation.label}</p>}
      </form>
    </article>
  )
}
