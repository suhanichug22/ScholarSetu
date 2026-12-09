import { Link } from 'react-router-dom'
import ApplicationStatusBadge from '../components/ApplicationStatusBadge.jsx'
import { useApplications } from '../context/useApplications.js'
import { scholarships } from '../data/scholarships.js'
import { applicationDate } from '../utils/applicationDisplay.js'

export default function MyApplications() {
  const { applications, error, retry } = useApplications()

  return (
    <section aria-labelledby="applications-title" className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
      <header className="rounded-2xl bg-forest p-6 text-cream sm:p-8">
        <h1 id="applications-title" className="font-display text-4xl font-semibold">My Applications</h1>
        <p className="mt-2 text-sm">Track your ScholarSetu demo drafts and submissions.</p>
      </header>
      {error && <div className="mt-5 rounded-xl border border-forest/15 bg-white p-5">
        <p role="alert" className="text-red-800">{error}</p>
        <button type="button" onClick={retry} className="mt-2 min-h-11 font-semibold underline">Try again</button>
      </div>}
      {!error && !applications && <p className="mt-5" role="status">Loading applications…</p>}
      {applications?.length === 0 && (
        <div className="mt-5 rounded-xl border border-forest/15 bg-white p-5">
          <p>You don’t have any applications yet.</p>
          <Link className="mt-2 inline-flex min-h-11 items-center font-semibold underline" to="/scholarships">Explore scholarships</Link>
        </div>
      )}
      {applications?.length > 0 && (
        <ul role="list" className="mt-5 grid gap-3">
          {applications.map((application) => (
            <li key={application.id} className="rounded-xl border border-forest/15 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-2xl font-semibold">
                    <Link className="underline decoration-forest/35 underline-offset-4 hover:decoration-forest"
                      to={`/applications/${application.id}`}>
                      {scholarships.find(({ id }) => id === application.scholarshipId)?.name ?? application.scholarshipId}
                    </Link>
                  </h2>
                  <p className="mt-2 text-sm text-ink">Created <time dateTime={application.createdAt}>{applicationDate(application.createdAt)}</time></p>
                </div>
                <ApplicationStatusBadge status={application.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
