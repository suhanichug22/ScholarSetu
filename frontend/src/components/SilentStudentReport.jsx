import { Clock3, GraduationCap, Layers3, UsersRound } from 'lucide-react'
import { fieldName } from '../../../shared/jago/labels.mjs'
import { applicationDate, applicationStatus } from '../utils/applicationDisplay.js'
import { detectionReasonLabels, inactivityDuration, scholarshipName } from '../utils/silentStudents.js'

export function SilentStudentSummary({ summary }) {
  const counts = [
    { icon: UsersRound, label: 'Unique students', value: summary.students },
    { icon: Layers3, label: 'Student–scholarship matches', value: summary.matches },
    { icon: GraduationCap, label: 'Preliminary matches without an application', value: summary.byReason.potentially_eligible_without_application },
    { icon: Clock3, label: 'Inactive drafts', value: summary.byReason.inactive_draft },
  ]
  return (
    <section aria-labelledby="silent-summary">
      <h2 id="silent-summary" className="mb-1 font-display text-2xl font-semibold">Detection summary</h2>
      <p className="mb-3 text-sm text-ink">Counts cover the applied filters across all pages. One student can appear under several scholarships.</p>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {counts.map(({ icon: Icon, label, value }) => (
          <div key={label} className="min-w-0 rounded-xl border border-forest/15 bg-white p-4">
            <Icon size={34} className="mb-2 rounded-lg bg-gold/25 p-2" aria-hidden="true" />
            <dt className="text-sm font-semibold text-ink">{label}</dt>
            <dd className="mt-1 font-display text-3xl font-semibold tabular-nums">{value.toLocaleString('en-IN')}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function DetectionReason({ reason, evaluatedAt }) {
  const days = inactivityDuration(reason.lastActivityAt, evaluatedAt)
  return (
    <li>
      <p className="font-semibold">{detectionReasonLabels[reason.code] ?? 'Detection reason'}</p>
      <p className="text-ink">{reason.message}</p>
      {reason.eligibilityStatus && (
        <p className="mt-1 font-medium">
          Preliminary check: {reason.eligibilityStatus === 'Potentially Eligible' ? 'Potentially eligible' : reason.eligibilityStatus}
        </p>
      )}
      {!!reason.fields?.length && <p className="mt-1 text-ink">{reason.fields.map((field) => fieldName(field, 'en')).join(', ')}</p>}
      {!!reason.documentTypes?.length && <p className="mt-1 text-ink">{reason.documentTypes.join(', ')}</p>}
      {days !== null && (
        <p className="mt-1">
          <strong>{days === 1 ? '1 day' : `${days} days`} since the last recorded draft update</strong>
          <br /><time className="text-ink" dateTime={reason.lastActivityAt}>{applicationDate(reason.lastActivityAt)}</time>
        </p>
      )}
    </li>
  )
}

export function SilentStudentList({ results, evaluatedAt }) {
  return (
    <ul className="grid gap-3">
      {results.map(({ studentId, scholarshipId, applicationStatus: status, reasons, recommendedActions }) => (
        <li key={`${studentId}:${scholarshipId}`} className="min-w-0 rounded-xl border border-forest/15 bg-white">
          <article className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Student ···{studentId.slice(-8)}</p>
              <h3 className="mt-1 font-display text-xl font-semibold">{scholarshipName(scholarshipId)}</h3>
              <span className="mt-2 inline-block rounded-full bg-gold/25 px-2.5 py-1 text-xs font-semibold">
                {status ? applicationStatus(status) : 'No demo application'}
              </span>
              <details className="mt-2 text-sm">
                <summary className="min-h-9 cursor-pointer py-2 text-ink">Show student ID</summary>
                <code className="break-all">{studentId}</code>
              </details>
            </div>
            <div className="min-w-0 border-t border-forest/12 pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
              <h4 className="mb-2 text-sm font-bold">Why it was flagged</h4>
              <ul className="space-y-3 border-l-2 border-gold/75 pl-3 text-sm leading-relaxed">
                {reasons.map((reason) => <DetectionReason key={reason.code} reason={reason} evaluatedAt={evaluatedAt} />)}
              </ul>
            </div>
            <div className="min-w-0 rounded-lg bg-cream px-3 py-3 text-sm leading-relaxed">
              <h4 className="mb-2 font-bold">Suggested student next steps</h4>
              {recommendedActions.length ? (
                <ul className="list-disc space-y-2 pl-4">
                  {recommendedActions.map(({ code, documentType, fields, nextStep }, index) => (
                    <li key={`${code}:${index}`}>
                      {documentType && <strong>{documentType}: </strong>}
                      {nextStep}
                      {!!fields?.length && <span className="block text-ink">{fields.map((field) => fieldName(field, 'en')).join(', ')}</span>}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-ink">No suggested actions were returned for this detection.</p>}
            </div>
          </article>
        </li>
      ))}
    </ul>
  )
}
