import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AdminApplicationPanel, AdminApplicationStatus, panelClass, reviewButtonClass } from '../components/AdminApplicationPanel.jsx'
import AdminApplicationSnapshot from '../components/AdminApplicationSnapshot.jsx'
import { useAuth } from '../context/useAuth.js'
import { scholarships } from '../data/scholarships.js'
import { adminApplicationError, getAdminApplication } from '../services/adminApplications.js'
import { demoApplicationStatus, remarksError, reviewActions, reviewRemarksLimit, submitAdminReview } from '../utils/adminApplicationReview.js'
import { applicationDate } from '../utils/applicationDisplay.js'

export function ApplicationReviewActions({ status, busy, remarks, validation, onRemarks, onReview }) {
  const actions = reviewActions(status)
  if (!actions.length) return null

  return (
    <AdminApplicationPanel title="Demo review">
      <label htmlFor="review-remarks" className="block text-sm font-semibold">Review remarks (required)</label>
      <textarea id="review-remarks" rows={4} maxLength={reviewRemarksLimit} disabled={busy} value={remarks}
        onChange={(event) => onRemarks(event.target.value)} aria-required="true"
        aria-invalid={Boolean(validation)} aria-describedby={validation ? 'remarks-help remarks-error' : 'remarks-help'}
        className="mt-1 w-full rounded-lg border border-forest/40 bg-cream p-3 disabled:opacity-50" />
      <p id="remarks-help" className="text-sm">Students can see these remarks. Limit 1,000 characters.</p>
      {validation && <p id="remarks-error" role="alert" className="mt-2 text-sm text-red-800">{validation}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {actions.map(({ toStatus, label }) => (
          <button key={toStatus} type="button" className={reviewButtonClass} disabled={busy}
            onClick={() => onReview(toStatus, label)}>{label}</button>
        ))}
      </div>
    </AdminApplicationPanel>
  )
}

function Details({ id }) {
  const { logout } = useAuth()
  const [application, setApplication] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [remarks, setRemarks] = useState('')
  const [validation, setValidation] = useState('')
  const [busy, setBusy] = useState(false)
  const session = useRef(null)
  const inFlight = useRef(false)

  const load = useCallback((signal) => getAdminApplication(id, signal)
    .then((result) => {
      if (signal.aborted) return
      setApplication(result)
      setLoadError('')
    })
    .catch((error) => {
      if (signal.aborted) return
      setApplication(null)
      if (error.response?.status === 401) logout()
      else setLoadError(adminApplicationError(error, 'Unable to load the demo application.'))
    }), [id, logout])

  useEffect(() => {
    const controller = new AbortController()
    session.current = controller
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  async function review(toStatus, label) {
    const signal = session.current?.signal
    if (inFlight.current || !signal || signal.aborted) return
    const errorMessage = remarksError(remarks)
    setValidation(errorMessage)
    if (errorMessage || !window.confirm(`Confirm this ScholarSetu demo action: ${label}? Students will see your remarks.`)) return

    inFlight.current = true
    setBusy(true)
    setFeedback(null)
    try {
      const result = await submitAdminReview(application, toStatus, remarks, signal, load)
      if (signal.aborted) return
      if (result.conflict) {
        setFeedback({ error: true, message: 'The application status changed. Check the current status before trying again.' })
      } else {
        setApplication(result.application)
        setRemarks('')
        setFeedback({ message: `Demo status saved. ${demoApplicationStatus(result.application.status)}.` })
      }
    } catch (error) {
      if (signal.aborted) return
      if (error.response?.status === 401) logout()
      else {
        setFeedback({ error: true, message: adminApplicationError(error, 'Unable to confirm the status update. Check the current status before trying again.') })
        await load(signal)
      }
    } finally {
      inFlight.current = false
      if (!signal.aborted) setBusy(false)
    }
  }

  return (
    <section className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-5 px-5 py-8 [overflow-wrap:anywhere] sm:px-8" aria-labelledby="application-heading" aria-busy={busy}>
      <Link to="/admin/applications" className="w-fit font-semibold underline underline-offset-4">Back to Applications</Link>
      <header className="rounded-2xl bg-forest p-5 text-cream sm:p-8">
        <h1 id="application-heading" className="font-display text-3xl font-semibold">
          {application ? scholarships.find(({ id: scholarshipId }) => scholarshipId === application.scholarshipId)?.name ?? application.scholarshipId : 'Application details'}
        </h1>
        <p className="mt-2 text-sm">ScholarSetu demo review. Decisions apply only within this demonstration.</p>
      </header>
      {feedback && <p role={feedback.error ? 'alert' : 'status'} className={`${panelClass} ${feedback.error ? 'text-red-800' : 'font-semibold'}`}>{feedback.message}</p>}
      {loadError && (
        <div className={panelClass}>
          <p role="alert" className="mb-3 text-red-800">{loadError}</p>
          <button className={reviewButtonClass} type="button" disabled={busy}
            onClick={() => { setLoadError(''); load(session.current.signal) }}>Try again</button>
        </div>
      )}
      {busy && <p role="status">Updating demo application…</p>}
      {!application && !loadError && !busy && <p role="status">Loading application…</p>}
      {application && (
        <>
          <AdminApplicationPanel title="Application summary">
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div><dt className="font-semibold">Status</dt><dd><AdminApplicationStatus status={application.status} /></dd></div>
              <div><dt className="font-semibold">Cycle</dt><dd>{application.cycleId}</dd></div>
              <div><dt className="font-semibold">Submitted</dt><dd><time dateTime={application.submittedAt}>{applicationDate(application.submittedAt)}</time></dd></div>
            </dl>
          </AdminApplicationPanel>
          <ApplicationReviewActions status={application.status} busy={busy} remarks={remarks} validation={validation}
            onRemarks={(value) => { setRemarks(value); setValidation('') }} onReview={review} />
          <AdminApplicationSnapshot snapshot={application.submissionSnapshot} />
          <AdminApplicationPanel title="Status history">
            {application.statusHistory?.length ? (
              <ol className="grid gap-3">
                {application.statusHistory.map(({ fromStatus, toStatus, timestamp, remarks: note, actorId }, index) => (
                  <li key={index} className="rounded-lg border border-forest/15 p-3 text-sm">
                    <p className="font-semibold">{fromStatus && `${demoApplicationStatus(fromStatus)} → `}{demoApplicationStatus(toStatus)}</p>
                    <time dateTime={timestamp}>{applicationDate(timestamp)}</time>
                    {actorId && <p className="break-all">Actor ID {actorId}</p>}
                    {note && <p className="mt-2 whitespace-pre-wrap">{note}</p>}
                  </li>
                ))}
              </ol>
            ) : <p>No status history was saved.</p>}
          </AdminApplicationPanel>
        </>
      )}
    </section>
  )
}

export default function AdminApplicationDetails() {
  const { id } = useParams()
  return <Details key={id} id={id} />
}
