import { Check, Circle, Clock3, Minus } from 'lucide-react'
import { applicationDate, applicationStatus } from '../utils/applicationDisplay.js'

const progressSteps = ['draft', 'submitted', 'under_review']
const decisionSteps = ['approved', 'rejected']
const stageStyles = {
  Current: { icon: Circle, color: 'bg-gold text-forest', card: 'border-gold bg-gold/10' },
  Completed: { icon: Check, color: 'bg-forest text-cream', card: 'border-forest/15 bg-cream' },
  Pending: { icon: Clock3, color: 'bg-cream text-ink', card: 'border-forest/15 bg-white' },
  'No record': { icon: Minus, color: 'bg-cream text-ink', card: 'border-forest/15 bg-white' },
  'Not applicable': { icon: Minus, color: 'bg-cream text-ink', card: 'border-forest/15 bg-white' },
}

function TimelineStage({ status, state, entries, latestDecision }) {
  const { icon: Icon, color, card } = stageStyles[state]
  return (
    <li aria-current={state === 'Current' ? 'step' : undefined} className={`min-w-0 rounded-xl border p-3 ${card}`}>
      <div className="flex items-center gap-2 lg:flex-wrap">
        <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full ${color}`}>
          <Icon size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{applicationStatus(status)}</h3>
          <p className="text-xs text-ink">{state}</p>
        </div>
      </div>
      {entries.length > 0 && (
        <ul className="mt-2 space-y-2 pl-10 text-sm lg:pl-0">
          {entries.map((entry, index) => (
            <li key={`${entry.timestamp}-${index}`}>
              {entry.timestamp && <time dateTime={entry.timestamp} className="text-ink">{applicationDate(entry.timestamp)}</time>}
              {entry.remarks && entry !== latestDecision && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{entry.remarks}</p>}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

export default function ApplicationTimeline({ status, history }) {
  const entries = Array.isArray(history) ? history : []
  const latestDecision = entries.findLast(({ toStatus }) => decisionSteps.includes(toStatus))
  const isFinalized = decisionSteps.includes(status)
  const isWithdrawn = status === 'withdrawn'
  const currentIndex = progressSteps.indexOf(status)

  function renderStage(stage, index) {
    const recorded = entries.filter(({ toStatus }) => toStatus === stage)
    let state = 'Pending'
    if (stage === status) state = 'Current'
    else if (decisionSteps.includes(stage) && (isFinalized || isWithdrawn)) state = 'Not applicable'
    else if (recorded.length) state = 'Completed'
    else if (isFinalized || isWithdrawn || (progressSteps.includes(stage) && index < currentIndex)) state = 'No record'
    return <TimelineStage key={stage} status={stage} state={state} entries={recorded} latestDecision={latestDecision} />
  }

  return (
    <section aria-labelledby="application-timeline" className="rounded-xl border border-forest/15 bg-white p-5 sm:p-6">
      <h2 id="application-timeline" className="font-display text-2xl font-semibold">Application timeline</h2>
      {latestDecision && (
        <div className="mt-4 rounded-xl border border-gold bg-gold/15 p-4">
          <h3 className="text-sm font-semibold">Latest admin decision</h3>
          <p className="mt-1 font-display text-xl font-semibold">{applicationStatus(latestDecision.toStatus)}</p>
          {latestDecision.timestamp && <time dateTime={latestDecision.timestamp} className="text-sm text-ink">{applicationDate(latestDecision.timestamp)}</time>}
          <p className="mt-2 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{latestDecision.remarks || 'No remarks were recorded for this decision.'}</p>
        </div>
      )}
      {!entries.length && <p className="mt-3 text-sm text-ink">No status history is available yet.</p>}
      <ol className="mt-4 grid gap-2 lg:grid-cols-3">
        {progressSteps.map(renderStage)}
      </ol>
      <h3 className="mb-2 mt-4 text-sm font-semibold">Decision outcomes</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {decisionSteps.map(renderStage)}
      </ul>
      {isWithdrawn && <ul className="mt-2">{renderStage('withdrawn')}</ul>}
      <p className="mt-4 border-t border-forest/15 pt-3 text-sm text-ink">
        ScholarSetu approval is for demonstration only and does not represent an official government scholarship award.
      </p>
    </section>
  )
}
