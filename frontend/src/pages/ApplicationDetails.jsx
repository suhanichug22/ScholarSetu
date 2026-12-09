import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ApplicationReadiness from '../components/ApplicationReadiness.jsx'
import ApplicationStatusBadge from '../components/ApplicationStatusBadge.jsx'
import ApplicationTimeline from '../components/ApplicationTimeline.jsx'
import { useAuth } from '../context/useAuth.js'
import { useConnectionStatus } from '../context/useLowInternet.js'
import { scholarships } from '../data/scholarships.js'
import { applicationError, getApplication, getApplicationReadiness, submissionError, submitApplication } from '../services/applications.js'
import { applicationDate } from '../utils/applicationDisplay.js'

const panel = 'rounded-xl border border-forest/15 bg-white p-5 sm:p-6'
const secondaryButton = 'inline-flex min-h-11 items-center rounded-md border border-forest/30 px-4 text-sm font-semibold hover:bg-cream disabled:opacity-60'

function SubmittedEligibility({ snapshot }) {
  if (!snapshot?.eligibility) return null
  const { status, advisoryChecks } = snapshot.eligibility
  return (
    <section aria-labelledby="submitted-eligibility" className={panel}>
      <h2 id="submitted-eligibility" className="font-display text-2xl font-semibold">Eligibility at submission</h2>
      <p className="mt-2 text-sm">{status}. Based on the information saved when you submitted this demo application.</p>
      {advisoryChecks?.length > 0 && (
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
          {advisoryChecks.map(({ message, source }, index) => (
            <li key={`${index}-${message}`}>{message}{' '}
              {source?.url && <a href={source.url} className="font-semibold underline">
                {source.historical ? 'Earlier guidance' : 'Scheme reference'}
              </a>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ApplicationDetailsContent({ id }) {
  const { logout } = useAuth()
  const offline = useConnectionStatus() === 'offline'
  const active = useRef(null)
  const [application, setApplication] = useState(null)
  const [readiness, setReadiness] = useState(null)
  const [busy, setBusy] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [feedback, setFeedback] = useState(null)

  const load = useCallback(async (signal) => {
    try {
      const next = await getApplication(id, signal)
      if (signal.aborted) return
      setApplication(next)
      if (next.status === 'draft') {
        const result = await getApplicationReadiness(id, signal)
        if (!signal.aborted) setReadiness(result)
      }
      if (!signal.aborted) setLoadError('')
    } catch (error) {
      if (signal.aborted) return
      if (error.response?.status === 401) logout()
      else setLoadError(applicationError(error, 'Unable to load your application.'))
    }
  }, [id, logout])

  const run = useCallback(async (operation, action) => {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setBusy(operation)
    if (operation === 'loading') {
      setReadiness(null)
      setLoadError('')
    }
    try {
      await action(controller.signal)
    } finally {
      if (active.current === controller) active.current = null
      if (!controller.signal.aborted) setBusy('')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    active.current = controller
    // Strict Mode can clean up the first effect before starting its request.
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal)
    }).finally(() => {
      if (active.current === controller) active.current = null
      if (!controller.signal.aborted) setBusy('')
    })
    return () => {
      active.current?.abort()
      active.current = null
    }
  }, [load])

  const scheme = scholarships.find(({ id }) => id === application?.scholarshipId)
  const canSubmit = application?.status === 'draft' && readiness?.canSubmit === true && !busy && !loadError && !offline

  function submit() {
    if (!canSubmit || active.current) return
    if (!window.confirm('Submit this application to the ScholarSetu demonstration? This does not send it to a government portal.')) return
    setFeedback(null)
    run('submitting', async (signal) => {
      try {
        const result = await submitApplication(id, signal)
        if (signal.aborted) return
        setApplication(result.application)
        setReadiness(null)
        setFeedback({ message: result.message })
      } catch (error) {
        if (signal.aborted) return
        if (error.response?.status === 401) {
          logout()
          return
        }
        const result = submissionError(error)
        setReadiness(result.readiness)
        setFeedback({ error: true, message: result.message })
        if (result.refresh) await load(signal)
      }
    })
  }

  return (
    <section className="mx-auto w-full max-w-5xl space-y-5 px-5 py-8 sm:px-8" aria-labelledby="application-title">
      <Link to="/applications" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Back to My Applications</Link>
      <header className="rounded-2xl bg-forest p-6 text-cream sm:p-8">
        <h1 id="application-title" className="font-display text-3xl font-semibold sm:text-4xl">
          {scheme?.name ?? (application ? application.scholarshipId : 'Application details')}
        </h1>
        <p className="mt-2 text-sm">ScholarSetu demo application. For government submissions, use the official scheme portal.</p>
        {scheme && <Link to={`/scholarships/${scheme.id}`} className="mt-2 inline-flex min-h-11 items-center font-semibold text-gold underline">Scholarship information</Link>}
      </header>

      {feedback && <p role={feedback.error ? 'alert' : 'status'} className={`${panel} font-semibold ${feedback.error ? 'text-red-800' : ''}`}>{feedback.message}</p>}
      {loadError && <div className={panel}>
        <p role="alert" className="text-red-800">{loadError}</p>
        {application && <p className="mt-1 text-sm text-ink">Showing the last loaded application details.</p>}
        <button type="button" disabled={Boolean(busy) || offline} onClick={() => run('loading', load)} className={`${secondaryButton} mt-3`}>Refresh application</button>
      </div>}
      {busy && <p role="status">{busy === 'submitting' ? 'Submitting demo application…' : 'Loading application…'}</p>}

      {application && (
        <>
          <section aria-labelledby="application-summary-title" className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="application-summary-title" className="font-display text-2xl font-semibold">Application details</h2>
              {application.status !== 'draft' && !loadError && (
                <button type="button" className={secondaryButton} disabled={Boolean(busy) || offline}
                  onClick={() => { setFeedback(null); run('loading', load) }}>Refresh status</button>
              )}
            </div>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div><dt className="font-semibold">Status</dt><dd className="mt-1"><ApplicationStatusBadge status={application.status} /></dd></div>
              <div><dt className="font-semibold">Demo cycle</dt><dd>{application.cycleId}</dd></div>
              <div><dt className="font-semibold">Created</dt><dd><time dateTime={application.createdAt}>{applicationDate(application.createdAt)}</time></dd></div>
              <div><dt className="font-semibold">Submitted</dt><dd>{application.submittedAt
                ? <time dateTime={application.submittedAt}>{applicationDate(application.submittedAt)}</time>
                : 'Awaiting submission'}</dd></div>
            </dl>
          </section>

          {application.status !== 'draft' && <ApplicationTimeline status={application.status} history={application.statusHistory} />}

          {application.status === 'draft' ? (
            <section aria-labelledby="readiness-title" className={`${panel} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="readiness-title" className="font-display text-2xl font-semibold">Application readiness</h2>
                <button type="button" className={secondaryButton} disabled={Boolean(busy) || offline}
                  onClick={() => { setFeedback(null); run('loading', load) }}>Refresh readiness</button>
              </div>
              {readiness && <ApplicationReadiness readiness={readiness} />}
              <button type="button" disabled={!canSubmit} onClick={submit}
                className="min-h-11 rounded-md bg-forest px-4 text-sm font-semibold text-white hover:bg-forest/90 disabled:opacity-50">
                Submit Application
              </button>
            </section>
          ) : <SubmittedEligibility snapshot={application.submissionSnapshot} />}

          {application.status === 'draft' && <ApplicationTimeline status={application.status} history={application.statusHistory} />}
        </>
      )}
    </section>
  )
}

export default function ApplicationDetails() {
  const { id } = useParams()
  return <ApplicationDetailsContent key={id} id={id} />
}
