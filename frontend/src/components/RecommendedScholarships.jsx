import { ArrowRight, ChevronDown, CircleAlert, CircleCheck, CircleX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { scholarships } from '../data/scholarships.js'
import { eligibilityStatuses } from '../utils/eligibilityEngine.js'
import { missingFieldLabels, recommendationLabels } from '../utils/scholarshipRecommendations.js'
import ApplyNowButton from './ApplyNowButton.jsx'

const statusStyles = {
  [eligibilityStatuses.potential]: { icon: CircleCheck, color: 'bg-emerald-100 text-emerald-950' },
  [eligibilityStatuses.ineligible]: { icon: CircleX, color: 'bg-red-100 text-red-950' },
  [eligibilityStatuses.verification]: { icon: CircleAlert, color: 'bg-amber-100 text-amber-950' },
}

function Reasons({ title, checks }) {
  if (!checks.length) return null

  return (
    <div>
      <h4 className="font-semibold">{title}</h4>
      <ul className="mt-1 list-disc space-y-2 pl-5 text-sm leading-relaxed">
        {checks.map(({ message, source, outcome }) => (
          <li key={message}>
            {message}{' '}
            <a href={source.url} className="font-semibold text-forest underline underline-offset-2">
              {source.historical ? 'Earlier official guidance' : 'Official source'}
              <span className="sr-only"> ({source.academicYear})</span>
            </a>
            {outcome === 'verification' && <span className="sr-only">. Still requires verification.</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function RecommendationCard({ scheme, result, applicationRecords }) {
  const { icon: StatusIcon, color } = statusStyles[result.status]
  const missing = result.missingFields.map((field) => missingFieldLabels[field]).filter(Boolean)
  const checks = (outcome) => result.checks.filter((check) => check.outcome === outcome)
  const pending = checks('verification')
  const official = pending.filter((check) => check.officialVerification)
  const readyForReview = !missing.length && !result.unmet.length && pending.length > 0

  return (
    <li className="min-w-0">
      <article className="flex h-full flex-col rounded-xl border border-forest/15 bg-white p-5 shadow-sm sm:p-6">
        <p className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${color}`}>
          <StatusIcon size={17} aria-hidden="true" className="shrink-0" />
          <span className="sr-only">Eligibility status: </span>{recommendationLabels[result.status]}
        </p>
        <h3 className="mt-3 font-display text-2xl font-semibold leading-tight">{scheme.name}</h3>
        <details className="group my-4 rounded-lg bg-cream/70">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-cream [&::-webkit-details-marker]:hidden">
            <span>Eligibility reasons and sources<span className="sr-only"> for {scheme.name}</span></span>
            <ChevronDown size={17} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className="space-y-3 px-3 pb-4 pt-2">
            {result.conflicts.length > 0 && (
              <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-950">
                <CircleAlert size={17} aria-hidden="true" className="shrink-0" />
                Possible scholarship overlap. Check the terms of both awards.
              </p>
            )}
            {missing.length > 0 && (
              <p className="text-sm"><strong>Missing from your profile:</strong> {missing.join(', ')}.</p>
            )}
            <Reasons title="Reported details that do not match" checks={checks('unmet')} />
            <Reasons title="Reported details that match published guidance" checks={checks('matched')} />
            {readyForReview && (
              <p className="rounded-md bg-cream px-3 py-2 text-sm">The answers used for this scheme are filled in. The checks below still need review.</p>
            )}
            <Reasons title="Answers or details to review" checks={pending.filter((check) => !check.officialVerification)} />
            <Reasons title="Confirm with the scheme provider" checks={official} />
          </div>
        </details>
        <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-forest/15 pt-4">
          <ApplyNowButton scheme={scheme} applicationRecords={applicationRecords}
            allowNewApplication={result.status !== eligibilityStatuses.ineligible} />
          <Link to={`/scholarships/${scheme.id}`} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-forest/30 px-4 font-semibold hover:bg-cream">
            View Details<span className="sr-only"> for {scheme.name}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
          {pending.some((check) => !check.officialVerification) && (
            <Link to="/profile#scholarship-checks" className="inline-flex min-h-11 items-center px-2 font-semibold text-forest underline underline-offset-4">Update Scholarship Answers</Link>
          )}
        </div>
      </article>
    </li>
  )
}

export default function RecommendedScholarships({ data, error, recommendations, applicationRecords }) {
  const results = recommendations.flatMap((result) => {
    const scheme = scholarships.find(({ id }) => id === result.id)
    return scheme ? [{ result, scheme }] : []
  })

  return (
    <section aria-labelledby="recommendation-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="recommendation-title" className="font-display text-3xl font-semibold">Recommended Scholarships</h2>
        {data && <Link to="/profile" className="inline-flex min-h-11 items-center rounded-md bg-forest px-4 font-semibold text-white hover:bg-forest/90">Update Profile</Link>}
      </div>
      <p className="mt-3 max-w-3xl border-l-4 border-gold pl-3 text-sm leading-relaxed text-ink">
        These recommendations are preliminary and do not represent official government approval. General profile completion measures saved profile fields. Each scheme has separate answers and official checks for its application year.
      </p>
      {error && <p className="mt-5 text-sm">Recommendations are unavailable until your profile can be loaded.</p>}
      {!error && !data && <p role="status" className="mt-5 text-sm">Loading scholarship recommendations...</p>}
      {data && results.length === 0 && <p className="mt-5 text-sm">No scholarship recommendations are available right now.</p>}
      {results.length > 0 && (
        <>
          {!data.hasProfile && <p className="mt-4 text-sm">Add your details to get recommendations based on your profile.</p>}
          <dl className="my-5 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-forest/15 bg-forest/15 sm:grid-cols-3">
            {Object.entries(statusStyles).map(([status, { icon: Icon, color }]) => (
              <div key={status} className={`flex items-center justify-between gap-3 px-4 py-3 sm:block ${color}`}>
                <dt className="flex items-center gap-2 text-sm font-semibold">
                  <Icon size={17} aria-hidden="true" className="shrink-0" /> {recommendationLabels[status]}
                </dt>
                <dd className="font-display text-3xl sm:mt-1">{results.filter(({ result }) => result.status === status).length}</dd>
              </div>
            ))}
          </dl>
          <ul role="list" className="grid items-start gap-5 lg:grid-cols-2">
            {results.map(({ scheme, result }) => (
              <RecommendationCard key={scheme.id} scheme={scheme} result={result} applicationRecords={applicationRecords} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
