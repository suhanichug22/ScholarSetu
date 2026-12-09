import { Link, useLocation } from 'react-router-dom'
import ApplicationStatusBadge from '../components/ApplicationStatusBadge.jsx'
import { DashboardQuickActions, DashboardSummary, ScholarshipJourney } from '../components/DashboardOverview.jsx'
import RecommendedScholarships from '../components/RecommendedScholarships.jsx'
import DashboardReminders from '../components/DashboardReminders.jsx'
import { useStudentProfile } from '../context/useStudentProfile.js'
import { useAuth } from '../context/useAuth.js'
import { useApplications } from '../context/useApplications.js'
import { useDocuments } from '../context/useDocuments.js'
import { scholarships } from '../data/scholarships.js'
import { recommendScholarships } from '../utils/scholarshipRecommendations.js'
import { summarizeRecommendations } from '../utils/studentDashboard.js'

function ProfileProgress({ data, error, retry }) {
  if (error) {
    return (
      <div>
        <p role="alert" className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={retry} className="mt-2 min-h-11 rounded-md border border-forest/20 px-4 font-semibold">Try again</button>
      </div>
    )
  }

  if (!data) return <p role="status" className="text-sm">Loading profile completion...</p>

  return (
    <div>
      <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
        <label htmlFor="profile-completion">General profile completion</label>
        <span>{data.completionPercentage}%</span>
      </div>
      <progress id="profile-completion" value={data.completionPercentage} max="100" className="mt-2 block h-3 w-full accent-forest" />
      <p className="mt-2 text-sm text-ink">Scholarship-specific answers and official checks are tracked separately below.</p>
      <Link to="/profile" className="mt-4 inline-flex min-h-11 items-center rounded-md bg-forest px-5 py-2 font-semibold text-white hover:bg-forest/90">
        {data.completionPercentage === 100 ? 'Edit Profile' : 'Complete Profile'}
      </Link>
    </div>
  )
}

function AccountCard({ user, message }) {
  return (
    <div className="max-w-3xl rounded-xl border border-forest/15 bg-white p-6 shadow-sm sm:p-8">
      <h1 id="dashboard-title" className="font-display text-3xl font-semibold">Student Dashboard</h1>
      {message && <p role="status" className="mt-3 text-sm text-forest">{message}</p>}
      <dl className="mt-6 space-y-4">
        <div>
          <dt className="text-sm font-semibold">Name</dt>
          <dd className="mt-1 break-words">{user.name}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold">Email</dt>
          <dd className="mt-1 break-words">{user.email}</dd>
        </div>
      </dl>
    </div>
  )
}

function StudentDashboardContent({ user, message }) {
  const profile = useStudentProfile()
  const wallet = useDocuments()
  const applicationRecords = useApplications()
  const { applications, error: applicationsError, retry: retryApplications } = applicationRecords
  const submittedCount = applicationsError ? 'Not Available' : applications
    ? applications.filter(({ submittedAt }) => Boolean(submittedAt)).length : 'Loading'
  const documentCount = wallet.error ? 'Not Available' : wallet.documents?.length ?? 'Loading'
  const { data, error } = profile
  const recommendations = data ? recommendScholarships(data.profile) : []
  const { potentiallyEligible, eligibilityChecked } = summarizeRecommendations(recommendations)
  const profileStatus = error ? 'Not Available' : data ? undefined : 'Loading'

  return (
    <div className="space-y-8">
      <header className="relative overflow-hidden rounded-2xl bg-forest px-5 py-6 text-white sm:px-8 sm:py-8">
        <div aria-hidden="true" className="woven-pattern pointer-events-none absolute inset-y-0 right-0 hidden w-1/3 opacity-60 sm:block" />
        <div className="relative grid items-center gap-5 md:grid-cols-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gold">Student Dashboard</p>
            <h1 id="dashboard-title" className="mt-2 font-display text-3xl font-semibold [overflow-wrap:anywhere] sm:text-5xl">Welcome, {user.name}</h1>
            <p className="mt-3 text-sm text-cream [overflow-wrap:anywhere]">{user.email}</p>
            {message && <p role="status" className="mt-3 text-sm text-cream">{message}</p>}
          </div>
          <div className="min-w-0 rounded-xl bg-cream p-4 text-forest sm:p-5">
            <ProfileProgress {...profile} />
          </div>
        </div>
      </header>
      <DashboardSummary potentiallyEligible={profileStatus ?? (data.hasProfile ? potentiallyEligible : 'Not Available')}
        documentCount={documentCount} submittedCount={submittedCount} />
      <section aria-labelledby="recent-applications" className="rounded-xl border border-forest/15 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="recent-applications" className="font-display text-2xl font-semibold">Recent applications</h2>
          <Link to="/applications" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">View My Applications</Link>
        </div>
        {applicationsError && (
          <div>
            <p role="alert" className="text-sm text-red-800">{applicationsError}</p>
            <button type="button" onClick={retryApplications} className="min-h-11 text-sm font-semibold underline">Try again</button>
          </div>
        )}
        {!applicationsError && !applications && <p role="status" className="text-sm">Loading applications…</p>}
        {applications?.length === 0 && <p className="text-sm">You haven’t started an application yet.</p>}
        {applications?.length > 0 && (
          <ul className="mt-2 divide-y divide-forest/15">
            {applications.slice(0, 3).map(({ id, scholarshipId, status }) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-x-3 py-2 text-sm">
                <Link to={`/applications/${id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                  {scholarships.find((scheme) => scheme.id === scholarshipId)?.name ?? scholarshipId}
                </Link>
                <ApplicationStatusBadge status={status} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <ScholarshipJourney profileComplete={data?.completionPercentage === 100}
          eligibilityChecked={Boolean(data?.hasProfile && eligibilityChecked)} profileStatus={profileStatus}
          documentCount={documentCount} submittedCount={submittedCount} />
        <DashboardQuickActions />
      </div>
      <DashboardReminders />
      <RecommendedScholarships data={data} error={error} recommendations={recommendations} applicationRecords={applicationRecords} />
    </div>
  )
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const { state } = useLocation()

  return (
    <section aria-labelledby="dashboard-title" className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      {user.role === 'student' ? <StudentDashboardContent user={user} message={state?.message} />
        : <AccountCard user={user} message={state?.message} />}
    </section>
  )
}
