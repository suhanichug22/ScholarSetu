import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ministryScholarships, scholarships } from '../data/scholarships.js'
import ApplyNowButton from '../components/ApplyNowButton.jsx'
import { useApplications } from '../context/useApplications.js'

export default function ScholarshipDetails() {
  const { id } = useParams()
  const { state } = useLocation()
  const scheme = scholarships.find((item) => item.id === id)
  const applicationRecords = useApplications(Boolean(scheme))
  const Icon = scheme?.icon

  return (
    <div className="mx-auto max-w-[90rem] px-5 py-12 sm:px-8 sm:py-16 lg:py-20">
      <Link
        to={{ pathname: '/scholarships', search: state?.listSearch ?? '' }}
        className="inline-flex min-h-12 items-center gap-3 rounded-md border border-forest/30 px-4 py-2.5 font-semibold hover:bg-white motion-safe:transition-colors"
      >
        <ArrowLeft size={18} aria-hidden="true" /> Back to Scholarships
      </Link>

      {scheme ? (
        <article className="mt-9">
          <header className="max-w-4xl">
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-full border border-gold/65 bg-white">
                <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
              </span>
              <p className="text-sm font-semibold text-ink">{scheme.level}</p>
            </div>
            <h1 className="mt-5 font-display text-[clamp(2.5rem,6vw,4.75rem)] font-semibold leading-tight tracking-[-0.045em]">
              {scheme.name}
            </h1>
            <div className="mt-5">
              <ApplyNowButton key={scheme.id} scheme={scheme} applicationRecords={applicationRecords} />
              <p className="mt-2 text-sm text-ink">Opens a ScholarSetu demo application. Use the official sources below for government applications.</p>
            </div>
          </header>

          <div className="mt-8 grid items-start gap-8 border-t border-forest/15 pt-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-12">
            <div className="max-w-2xl space-y-8">
              <section>
                <h2 className="font-display text-2xl font-semibold">Scheme overview</h2>
                <p className="mt-2 text-lg leading-relaxed text-ink">{scheme.description}</p>
              </section>
              <section>
                <h2 className="font-display text-2xl font-semibold">Intended beneficiaries</h2>
                <p className="mt-2 text-lg leading-relaxed text-ink">{scheme.beneficiaries}</p>
              </section>
            </div>

            <aside aria-labelledby="official-sources" className="rounded-xl border border-forest/15 bg-white p-6 sm:p-8">
              <h2 id="official-sources" className="font-display text-2xl font-semibold">Official sources</h2>
              <p className="mt-3 leading-relaxed text-ink">
                ScholarSetu has not verified current eligibility rules, award amounts, or application deadlines. Check the latest official notices before applying.
              </p>
              <ul className="mt-4 divide-y divide-forest/12">
                {[scheme.source, ministryScholarships].map((source) => (
                  <li key={source.url}>
                    <a href={source.url} className="inline-flex min-h-12 items-center gap-2 py-2 font-semibold underline underline-offset-4">
                      {source.label} <ArrowUpRight size={16} aria-hidden="true" className="shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </article>
      ) : (
        <div className="mt-9">
          <h1 className="font-display text-4xl font-semibold">Scholarship not found</h1>
          <p className="mt-3 text-lg text-ink">Browse the scholarships list to find an available scheme.</p>
        </div>
      )}
    </div>
  )
}
