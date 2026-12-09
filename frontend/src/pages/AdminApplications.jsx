import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminApplicationStatus, panelClass, reviewButtonClass } from '../components/AdminApplicationPanel.jsx'
import { useAuth } from '../context/useAuth.js'
import { scholarships } from '../data/scholarships.js'
import { adminApplicationError, listAdminApplications } from '../services/adminApplications.js'
import { demoApplicationStatus, reviewStatuses } from '../utils/adminApplicationReview.js'
import { applicationDate } from '../utils/applicationDisplay.js'

export function AdminApplicationList({ applications }) {
  if (!applications.length) return <p className={panelClass}>No applications match these filters.</p>

  return (
    <ul className="grid gap-3">
      {applications.map((application) => (
        <li key={application.id} className={panelClass}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Link className="font-semibold underline underline-offset-4" to={`/admin/applications/${application.id}`}>
              {application.studentName || 'Student name unavailable'}
              <span className="sr-only">, application {application.id}</span>
            </Link>
            <AdminApplicationStatus status={application.status} />
          </div>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
            <div><dt className="font-semibold">Scholarship</dt><dd>{scholarships.find(({ id }) => id === application.scholarshipId)?.name ?? application.scholarshipId}</dd></div>
            <div><dt className="font-semibold">Cycle</dt><dd>{application.cycleId}</dd></div>
            <div><dt className="font-semibold">Submitted</dt><dd><time dateTime={application.submittedAt}>{applicationDate(application.submittedAt)}</time></dd></div>
          </dl>
        </li>
      ))}
    </ul>
  )
}

export default function AdminApplications() {
  const { logout } = useAuth()
  const [scholarshipId, setScholarshipId] = useState('')
  const [status, setStatus] = useState('')
  const [cursors, setCursors] = useState([null])
  const [page, setPage] = useState({})
  const [retry, setRetry] = useState(0)
  const cursor = cursors.at(-1)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    listAdminApplications({ scholarshipId, status, cursor }, signal)
      .then((result) => { if (!signal.aborted) setPage(result) })
      .catch((error) => {
        if (signal.aborted) return
        if (error.response?.status === 401) logout()
        else setPage({ error: adminApplicationError(error, 'Unable to load demo applications.') })
      })
    return () => controller.abort()
  }, [scholarshipId, status, cursor, retry, logout])

  function changeFilter(setFilter, value) {
    setFilter(value)
    setCursors([null])
    setPage({})
  }

  return (
    <section className="mx-auto grid w-full max-w-6xl gap-5 px-5 py-8 sm:px-8" aria-labelledby="applications-heading">
      <Link to="/admin/dashboard" className="w-fit font-semibold underline underline-offset-4">Back to Admin Dashboard</Link>
      <header className="rounded-2xl bg-forest p-5 text-cream sm:p-8">
        <h1 id="applications-heading" className="font-display text-3xl font-semibold sm:text-5xl">Applications</h1>
        <p className="mt-2 text-sm">Review submitted ScholarSetu demo applications.</p>
      </header>
      <div className={`${panelClass} grid gap-4 sm:grid-cols-2`}>
        <label className="grid gap-1 text-sm font-semibold">
          Scholarship
          <select className="min-h-11 rounded-lg border border-forest/40 bg-cream px-2" value={scholarshipId}
            onChange={(event) => changeFilter(setScholarshipId, event.target.value)}>
            <option value="">All scholarships</option>
            {scholarships.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Status
          <select className="min-h-11 rounded-lg border border-forest/40 bg-cream px-2" value={status}
            onChange={(event) => changeFilter(setStatus, event.target.value)}>
            <option value="">All statuses</option>
            {reviewStatuses.map((value) => <option key={value} value={value}>{demoApplicationStatus(value)}</option>)}
          </select>
        </label>
      </div>
      {page.error ? (
        <div className={panelClass}>
          <p role="alert" className="mb-3 text-red-800">{page.error}</p>
          <button type="button" className={reviewButtonClass} onClick={() => { setPage({}); setRetry(retry + 1) }}>Try again</button>
        </div>
      ) : page.applications ? <AdminApplicationList applications={page.applications} />
        : <p className={panelClass} role="status">Loading applications…</p>}
      {(cursors.length > 1 || page.nextCursor) && (
        <nav className="flex flex-wrap items-center gap-3" aria-label="Application pages">
          <button type="button" className={reviewButtonClass} disabled={cursors.length === 1}
            onClick={() => { setPage({}); setCursors(cursors.slice(0, -1)) }}>Previous</button>
          <span aria-live="polite">Page {cursors.length}</span>
          <button type="button" className={reviewButtonClass} disabled={!page.nextCursor}
            onClick={() => { setCursors([...cursors, page.nextCursor]); setPage({}) }}>Next</button>
        </nav>
      )}
    </section>
  )
}
