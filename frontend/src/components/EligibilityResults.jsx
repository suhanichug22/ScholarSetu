import { motion } from 'framer-motion'
import { useDecorativeMotionDisabled } from '../context/useLowInternet.js'
import { ArrowRight, CircleAlert, CircleCheck, CircleX, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { scholarships } from '../data/scholarships.js'
import { eligibilityStatuses } from '../utils/eligibilityEngine.js'

const statusStyles = {
  [eligibilityStatuses.potential]: { icon: CircleCheck, color: 'bg-emerald-100 text-emerald-950' },
  [eligibilityStatuses.ineligible]: { icon: CircleX, color: 'bg-red-100 text-red-950' },
  [eligibilityStatuses.verification]: { icon: CircleAlert, color: 'bg-amber-100 text-amber-950' },
}

function Requirements({ title, items }) {
  if (!items.length) return null

  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed text-ink">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  )
}

function ResultCard({ result, reduceMotion }) {
  const scheme = scholarships.find(({ id }) => id === result.id)
  const { icon: StatusIcon, color } = statusStyles[result.status]

  return (
    <motion.li
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.3 }}
    >
      <article className="flex h-full flex-col rounded-xl border border-forest/15 bg-white p-5 sm:p-7">
        <p className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${color}`}>
          <StatusIcon aria-hidden="true" size={17} className="shrink-0" /> {result.status}
        </p>
        <h2 className="mt-4 font-display text-2xl font-semibold leading-tight">{scheme.name}</h2>
        <div className="my-5 space-y-4">
          <Requirements title="Matched requirements" items={result.matched} />
          <Requirements title="Unmet requirements" items={result.unmet} />
          <Requirements title="Conditions requiring verification" items={result.verification} />
          {result.conflicts.length > 0 && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-950">
              <CircleAlert size={18} aria-hidden="true" className="shrink-0" />
              Possible active scholarship conflict. Check the award terms before accepting overlapping funding.
            </p>
          )}
        </div>

        <div className="mt-auto border-t border-forest/15 pt-4">
          <details className="mb-3">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">Official sources and rule years</summary>
            <ul className="space-y-3 pb-2 text-sm text-ink">
              {result.sources.map(({ url, academicYear, verifiedOn }, index) => (
                <li key={url}>
                  <a href={url} className="font-semibold underline underline-offset-4">
                    {academicYear}<span className="sr-only">, Ministry source {index + 1}</span>
                  </a>
                  <p>Source checked on <time dateTime={verifiedOn}>{verifiedOn}</time></p>
                </li>
              ))}
            </ul>
          </details>
          <Link to={`/scholarships/${result.id}`} className="inline-flex min-h-12 items-center gap-2 rounded-md border border-forest/30 px-4 py-2.5 font-semibold hover:bg-cream">
            View Scholarship Details<span className="sr-only"> for {scheme.name}</span>
            <ArrowRight aria-hidden="true" size={18} className="shrink-0" />
          </Link>
        </div>
      </article>
    </motion.li>
  )
}

export default function EligibilityResults({ results, headingRef, onEdit, onReset }) {
  const reduceMotion = useDecorativeMotionDisabled()

  return (
    <section aria-labelledby="eligibility-results">
      <h1 id="eligibility-results" ref={headingRef} tabIndex={-1} className="scroll-mt-6 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        Your scholarship results
      </h1>
      <p className="mt-4 max-w-3xl border-l-4 border-gold pl-4 text-ink sm:text-lg">
        These results are preliminary and do not represent official government approval. Confirm the rules for your application year with the official scheme provider.
      </p>
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-forest/15 bg-forest/15 lg:grid-cols-4">
        <div className="bg-forest p-4 text-white sm:p-5">
          <dt className="text-sm font-semibold">Total schemes evaluated</dt>
          <dd className="mt-1 font-display text-3xl">{results.length}</dd>
        </div>
        {Object.entries(statusStyles).map(([status, { icon: Icon, color }]) => (
          <div key={status} className={`p-4 sm:p-5 ${color}`}>
            <dt className="flex items-start gap-2 text-sm font-semibold">
              <Icon aria-hidden="true" size={17} className="shrink-0" /> {status}
            </dt>
            <dd className="mt-1 font-display text-3xl">{results.filter((result) => result.status === status).length}</dd>
          </div>
        ))}
      </dl>

      <div className="my-7 flex flex-wrap gap-3">
        <button type="button" onClick={onEdit} className="min-h-12 rounded-md bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest/90">
          Edit Information
        </button>
        <button type="button" onClick={onReset} aria-label="Check Again with a blank form" className="inline-flex min-h-12 items-center gap-2 rounded-md border border-forest/30 px-5 py-2.5 font-semibold hover:bg-white">
          <RotateCcw aria-hidden="true" size={18} /> Check Again
        </button>
      </div>

      <ul role="list" className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        {results.map((result) => <ResultCard key={result.id} result={result} reduceMotion={reduceMotion} />)}
      </ul>
    </section>
  )
}
