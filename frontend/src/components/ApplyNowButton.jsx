import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { useConnectionStatus } from '../context/useLowInternet.js'
import { applicationError, findCurrentApplication, openScholarshipApplication } from '../services/applications.js'
import ApplicationStatusBadge from './ApplicationStatusBadge.jsx'

const button = 'inline-flex min-h-11 items-center justify-center rounded-md bg-forest px-4 text-sm font-semibold text-white hover:bg-forest/90 disabled:opacity-60'

function existingApplicationAction(status) {
  if (status === 'draft') return 'Continue Application'
  if (status === 'submitted' || status === 'under_review') return 'Track Application'
  return 'View Application'
}

export default function ApplyNowButton({ scheme, applicationRecords, allowNewApplication = true }) {
  const { user, isCheckingSession, logout } = useAuth()
  const offline = useConnectionStatus() === 'offline'
  const navigate = useNavigate()
  const request = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const returnTo = `/scholarships/${scheme.id}`
  const { applications, error: lookupError, retry } = applicationRecords
  const existing = applications && !lookupError ? findCurrentApplication(applications, scheme.id) : undefined

  useEffect(() => () => request.current?.abort(), [])

  async function apply() {
    if (offline || request.current || user?.role !== 'student' || !applications || lookupError || existing || !allowNewApplication) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    try {
      const application = await openScholarshipApplication(scheme.id, controller.signal)
      if (!controller.signal.aborted) navigate(`/applications/${application.id}`)
    } catch (error) {
      if (controller.signal.aborted) return
      if (error.response?.status === 401) {
        logout()
        navigate('/login', { state: { returnTo, message: 'Sign in again to continue your application.' } })
      } else {
        setError(applicationError(error, 'Unable to open your application. Please try again.'))
      }
    } finally {
      request.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  if (isCheckingSession) return <p role="status" className="text-sm text-ink">Checking your session…</p>
  if (offline) return <p className="text-sm text-ink">Reconnect to open an application.</p>
  if (!user) {
    return <Link to="/login" state={{ returnTo, message: 'Sign in with a student account to apply.' }}
      className={button}>Apply Now<span className="sr-only"> for {scheme.name}</span></Link>
  }
  if (user.role !== 'student') return <p className="text-sm text-ink">Applications are available to student accounts.</p>
  if (lookupError) {
    return (
      <div>
        <p role="alert" className="text-sm text-red-800">{lookupError}</p>
        <button type="button" onClick={retry} className="min-h-11 text-sm font-semibold underline">Retry application lookup</button>
      </div>
    )
  }
  if (!applications) return <p role="status" className="text-sm text-ink">Checking application status…</p>
  if (existing) {
    return (
      <div className="space-y-2">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">Application status</span>
          <ApplicationStatusBadge status={existing.status} />
        </p>
        <Link to={`/applications/${encodeURIComponent(existing.id)}`} className={button}>
          {existingApplicationAction(existing.status)}<span className="sr-only"> for {scheme.name}</span>
        </Link>
      </div>
    )
  }
  if (!allowNewApplication) return null

  return (
    <div>
      <button type="button" className={button} disabled={busy || offline} onClick={apply}>
        {busy ? 'Opening application…' : 'Apply Now'}<span className="sr-only"> for {scheme.name}</span>
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
    </div>
  )
}
