import { useId, useState } from 'react'
import { Download, Eye, FileText, Trash2 } from 'lucide-react'
import { documentAccept, validateDocumentFile } from '../data/documentWallet.js'

const statuses = {
  pending: ['Pending Verification', 'bg-amber-100 text-amber-950'],
  verified: ['Verified', 'bg-emerald-100 text-emerald-950'],
  rejected: ['Rejected', 'bg-red-100 text-red-950'],
  manual_review: ['Manual Review Required', 'bg-amber-100 text-amber-950'],
}
const actionClass = 'inline-flex min-h-11 items-center gap-2 rounded-md border border-forest/20 px-3 text-sm font-semibold hover:bg-cream disabled:opacity-60'
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })
const verificationDateFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
})
const certificateTypes = ['ST Certificate', 'PVTG Certificate', 'Income Certificate']
const maxCertificateIdLength = 100

function fileSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

export default function DocumentCard({ type, document, pending, disabled, offline, writesBlocked, onSave, onAccess, onDelete, onVerify }) {
  const id = useId()
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [certificateId, setCertificateId] = useState('')
  const [certificateError, setCertificateError] = useState('')
  const writesDisabled = disabled || offline || writesBlocked
  const supportsCertificate = certificateTypes.includes(type)
  const hasAdminDecision = document?.verificationMethod === 'manual_demo_review'
    && ['verified', 'rejected'].includes(document.verificationStatus)
  const [status, color] = document
    ? statuses[document.verificationStatus] ?? ['Status Unavailable', 'bg-cream text-ink']
    : ['Not Uploaded', 'bg-cream text-ink']

  async function submit(event) {
    event.preventDefault()
    if (writesDisabled) return
    const form = event.currentTarget
    const validationError = validateDocumentFile(file)
    setError(validationError)
    if (validationError) return
    if (document && !window.confirm(`Replace your ${type}? Its verification status will return to pending.`)) return
    if (await onSave(file)) {
      form.reset()
      setFile(null)
      setCertificateId('')
      setCertificateError('')
    }
  }

  function submitVerification(event) {
    event.preventDefault()
    if (writesDisabled) return
    if (!supportsCertificate) {
      onVerify()
      return
    }
    const identifier = certificateId.trim()
    if (!identifier || identifier.length > maxCertificateIdLength) {
      setCertificateError('Enter a certificate identifier of 1 to 100 characters.')
      return
    }
    onVerify(identifier)
  }

  return (
    <article aria-labelledby={`${id}-title`} aria-busy={Boolean(pending)} className="flex min-w-0 flex-col rounded-2xl border border-forest/15 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FileText size={38} aria-hidden="true" className="rounded-lg bg-gold/25 p-2" />
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${color}`}>{status}</span>
      </div>
      <h2 id={`${id}-title`} className="mt-3 font-display text-xl font-semibold">{type}</h2>
      {type === 'PVTG Certificate' && <p className="mt-1 text-sm text-ink">Upload only if a scholarship asks for it and it applies to you.</p>}
      {document && (
        <div className="mt-3 space-y-1 text-sm text-ink">
          <p className="font-semibold [overflow-wrap:anywhere]">{document.originalName}</p>
          <p>{fileSize(document.fileSize)} · Uploaded <time dateTime={document.createdAt}>{dateFormat.format(new Date(document.createdAt))}</time></p>
          {document.updatedAt && document.updatedAt !== document.createdAt && (
            <p>Last updated <time dateTime={document.updatedAt}>{dateFormat.format(new Date(document.updatedAt))}</time></p>
          )}
          {document.verificationRemarks && <p className="[overflow-wrap:anywhere]">{document.verificationRemarks}</p>}
          {document.verificationTimestamp && (
            <p>Last verification attempt <time dateTime={document.verificationTimestamp}>
              {verificationDateFormat.format(new Date(document.verificationTimestamp))} IST
            </time></p>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="button" className={actionClass} disabled={disabled || offline} onClick={() => onAccess('view')} aria-label={`View ${type}`}><Eye size={15} aria-hidden="true" /> View</button>
            <button type="button" className={actionClass} disabled={disabled || offline} onClick={() => onAccess('download')} aria-label={`Download ${type}`}><Download size={15} aria-hidden="true" /> Download</button>
            <button type="button" className={`${actionClass} text-red-800`} disabled={writesDisabled} aria-label={`Delete ${type}`}
              onClick={() => { if (window.confirm(`Delete your ${type} from the wallet?`)) onDelete() }}><Trash2 size={15} aria-hidden="true" /> Delete</button>
          </div>
        </div>
      )}
      {hasAdminDecision && (
        <div className="mt-4 space-y-1 rounded-md bg-gold/20 px-3 py-2 text-sm text-forest">
          <p className="font-semibold">Manually reviewed by an administrator.</p>
          {document.verificationStatus === 'rejected' && (
            <p>Choose a replacement file below, then select Replace to submit a new document for verification.</p>
          )}
        </div>
      )}
      {document && !hasAdminDecision && (
        <form onSubmit={submitVerification} className="mt-4 space-y-2 border-t border-forest/15 pt-4">
          {supportsCertificate ? (
            <>
              <label htmlFor={`${id}-certificate`} className="block text-sm font-semibold">Certificate identifier</label>
              <input id={`${id}-certificate`} type="text" value={certificateId} maxLength={maxCertificateIdLength}
                disabled={disabled} aria-required="true" aria-invalid={Boolean(certificateError)}
                aria-describedby={certificateError ? `${id}-certificate-error` : undefined}
                onChange={(event) => { setCertificateId(event.target.value); setCertificateError('') }}
                className="min-h-11 w-full min-w-0 rounded-md border border-forest/20 bg-cream px-3 text-sm" />
              {certificateError && <p id={`${id}-certificate-error`} role="alert" className="text-sm text-red-800">{certificateError}</p>}
            </>
          ) : (
            <p className="text-sm text-ink">Marks this document for manual review in the demonstration.</p>
          )}
          <button type="submit" disabled={writesDisabled} className={actionClass}>
            {supportsCertificate ? 'Request Verification' : 'Request Manual Review'}
          </button>
        </form>
      )}
      <form onSubmit={submit} className="mt-auto space-y-2 pt-4">
        <label htmlFor={`${id}-file`} className="block text-sm font-semibold">
          {document ? 'Choose a replacement file' : 'Choose a file'} <span className="sr-only">for {type}</span>
        </label>
        <input id={`${id}-file`} type="file" accept={documentAccept} disabled={disabled}
          aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError('') }}
          className="block w-full min-w-0 rounded-md text-sm file:mr-2 file:min-h-11 file:rounded-md file:border-0 file:bg-cream file:px-3 file:font-semibold file:text-forest disabled:opacity-60" />
        {error && <p id={`${id}-error`} role="alert" className="text-sm text-red-800">{error}</p>}
        <button type="submit" disabled={writesDisabled} aria-label={`${document ? 'Replace' : 'Upload'} ${type}`}
          className="min-h-11 rounded-md bg-forest px-4 text-sm font-semibold text-white hover:bg-forest/90 disabled:opacity-60">
          {document ? 'Replace' : 'Upload'}
        </button>
        {pending && <p role="status" className="text-sm font-semibold">{pending}</p>}
      </form>
    </article>
  )
}
