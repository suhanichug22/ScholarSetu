import { ArrowUpRight, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { jagoCopy, jagoLanguageTag, jagoResources } from '../data/jago.js'
import { documentName, scholarshipName, sourceLabel } from '../../../shared/jago/labels.mjs'
import { criterionPurpose, criterionText } from '../../../shared/jago/criteria.mjs'
import { jagoStatus, localizeResponse } from '../../../shared/jago/responses.mjs'

const detailClass = 'rounded-xl border border-forest/15 bg-white px-3 py-2'
const linkClass = 'inline-flex min-h-10 items-center gap-1.5 font-semibold underline underline-offset-4 hover:text-ink'

function officialUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? value : null
  } catch {
    return null
  }
}

function ResourceLink({ to, children }) {
  if (!Object.hasOwn(jagoResources, to) && !/^\/(applications|scholarships)\/[a-z0-9-]+$/i.test(to ?? '')) return null
  return <Link to={to} className={linkClass}>{children}<ArrowUpRight size={14} aria-hidden="true" /></Link>
}

function ActionList({ actions, copy }) {
  if (!actions?.length) return null
  return (
    <div>
      <h4 className="font-semibold">{copy.next}</h4>
      <ul className="mt-2 space-y-2">
        {actions.map((action, index) => (
          <li key={`${action.code}-${index}`} className="rounded-lg bg-cream px-3 py-2">
            <p>{action.reason} {action.nextStep}</p>
            <ResourceLink to={action.link}>{copy[jagoResources[action.link]] ?? copy.open}</ResourceLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Criteria({ items, title, language }) {
  if (!items.length) return null
  return (
    <details className={detailClass}>
      <summary className="cursor-pointer py-1 font-semibold">{title} ({items.length})</summary>
      <ul className="my-2 space-y-3 border-t border-forest/10 pt-3">
        {items.map((criterion) => (
          <li key={criterion.ruleIndex}>
            <p className="font-semibold">{criterionText(criterion, language)}</p>
            <p className="text-ink">{criterionPurpose(criterion, language)}</p>
          </li>
        ))}
      </ul>
    </details>
  )
}

function DecisionDetails({ data, copy, language }) {
  const eligibility = data.preliminaryEligibility
  const groups = [eligibility.matchedCriteria, eligibility.failedCriteria,
    eligibility.missingInformation.criteria, eligibility.unresolvedOfficialRequirements]
  const decision = data.administrativeDecision
  return (
    <div className="grid gap-2">
      {groups.map((criteria, index) => <Criteria key={index} items={criteria} title={copy.criteria[index]} language={language} />)}
      {data.demoReadiness.canSubmit != null && (
        <p className={detailClass}>
          <strong>{copy.readiness}</strong> · {data.demoReadiness.readinessPercentage}%<br />
          {data.demoReadiness.canSubmit ? copy.canSubmit : copy.blocked}
        </p>
      )}
      {decision?.recordedDecision && (
        <div className={detailClass}>
          <p><strong>{copy.decision}</strong> · {jagoStatus(decision.recordedDecision.status, language)}</p>
          {decision.recordedDecision.remarks && (
            <>
              <p className="text-xs text-ink">{copy.recordedRemark}</p>
              <p className="whitespace-pre-wrap">{decision.recordedDecision.remarks}</p>
            </>
          )}
        </div>
      )}
      <ActionList actions={data.recommendedActions} copy={copy} />
      {!!data.alternatives.length && (
        <details className={detailClass}>
          <summary className="cursor-pointer py-1 font-semibold">{copy.alternatives}</summary>
          <ul>
            {data.alternatives.map((scheme) => (
              <li key={scheme.scholarshipId}><ResourceLink to={scheme.link}>{scholarshipName(scheme.scholarshipId, language)}</ResourceLink> · {jagoStatus(scheme.status, language)}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

function SimulationDetails({ comparisons, copy, language }) {
  return (
    <div className="grid gap-2">
      {comparisons.map(({ scholarshipId, draftReadiness, changedCriteria, recommendedActions, documents }) => (
        <details key={scholarshipId} className={detailClass}>
          <summary className="cursor-pointer py-1 font-semibold">{scholarshipName(scholarshipId, language)}</summary>
          {draftReadiness && (
            <dl className="mb-3 grid grid-cols-2 gap-2 rounded-lg bg-cream p-3">
              <div><dt>{copy.before}</dt><dd className="font-bold">{draftReadiness.current.readinessPercentage}%</dd></div>
              <div><dt>{copy.after}</dt><dd className="font-bold">{draftReadiness.simulated.readinessPercentage}%</dd></div>
            </dl>
          )}
          {(changedCriteria.length > 0 || documents.some(({ simulated }) => simulated.status === 'assumed_verified')) && (
            <>
              <h4 className="font-semibold">{copy.changes}</h4>
              <ul className="mb-3 list-disc space-y-1 pl-5">
                {changedCriteria.map(({ current, simulated }) => (
                  <li key={simulated.index}>
                    <p><strong>{copy.before}:</strong> {criterionText(current, language)}</p>
                    <p><strong>{copy.after}:</strong> {criterionText(simulated, language)}</p>
                  </li>
                ))}
                {documents.filter(({ simulated }) => simulated.status === 'assumed_verified')
                  .map(({ documentType, current, simulated }) => (
                    <li key={documentType}>{documentName(documentType, language)} · {jagoStatus(current.status, language)} → {jagoStatus(simulated.status, language)}</li>
                  ))}
              </ul>
            </>
          )}
          <ActionList actions={recommendedActions} copy={copy} />
        </details>
      ))}
    </div>
  )
}

export default function JagoAnswer({ answer, language, openSimulator }) {
  const view = localizeResponse(answer, language)
  const { data, intent, message, notice } = view
  const copy = jagoCopy[language] ?? jagoCopy.en
  const sources = (view.sources ?? []).filter(({ url }) => officialUrl(url))
  const isSimulationGuide = intent === 'simulate_decision' && data?.endpoint === '/api/jago/simulate'
  const linkedSchemes = data?.scholarships ?? []
  return (
    <div lang={jagoLanguageTag(language)} className="space-y-3 text-sm leading-relaxed [overflow-wrap:anywhere]">
      {!isSimulationGuide && <p className="whitespace-pre-line">{message}</p>}
      {data?.preliminaryEligibility && <DecisionDetails data={data} copy={copy} language={language} />}
      {data?.comparisons && <SimulationDetails comparisons={data.comparisons} copy={copy} language={language} />}
      {(isSimulationGuide || data?.hypotheticalSimulation) && (
        <button type="button" onClick={openSimulator} className="min-h-11 rounded-lg border border-forest/25 bg-white px-3 font-semibold hover:bg-cream">
          {copy.openSimulator}
        </button>
      )}
      {!!linkedSchemes.length && (
        <ul className="flex flex-wrap gap-x-4">
          {linkedSchemes.map(({ id }) => <li key={id}><ResourceLink to={`/scholarships/${id}`}>{scholarshipName(id, language)}</ResourceLink></li>)}
        </ul>
      )}
      {!!view.links?.length && (
        <ul className="flex flex-wrap gap-x-4">
          {view.links.filter((to) => Object.hasOwn(jagoResources, to) || !data?.comparisons)
            .map((to) => <li key={to}><ResourceLink to={to}>{copy[jagoResources[to]] ?? (to.startsWith('/applications/') ? copy.applications : copy.open)}</ResourceLink></li>)}
        </ul>
      )}
      {!!sources.length && (
        <details className={detailClass}>
          <summary className="cursor-pointer py-1 font-semibold">{copy.sources}</summary>
          <ul>
            {sources.map((source) => (
              <li key={source.url}>
                <a href={officialUrl(source.url)} className={linkClass} target="_blank" rel="noopener noreferrer">
                  {sourceLabel(source, language)} <ExternalLink size={13} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      {notice && <p className="border-l-2 border-gold pl-2 text-xs leading-relaxed text-ink">{notice}</p>}
    </div>
  )
}
