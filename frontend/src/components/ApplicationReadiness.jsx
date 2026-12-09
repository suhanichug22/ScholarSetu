import { Link } from 'react-router-dom'
import { missingFieldLabels } from '../utils/scholarshipRecommendations.js'

const documentStatuses = {
  verified: 'Verified for demo', missing: 'Missing', pending: 'Pending verification',
  rejected: 'Rejected', manual_review: 'Awaiting manual review',
}
const profileLabels = {
  ...missingFieldLabels, state: 'State', dateOfBirth: 'Date of birth', district: 'District',
  residence: 'Residence', pvtgStatus: 'PVTG status', institutionType: 'Institution type',
  percentage: 'Percentage', scholarshipName: 'Current scholarship name',
}

function FieldList({ title, fields }) {
  if (!fields.length) return null
  return <p className="mt-2 text-sm"><strong>{title}</strong> {fields.map((field) => profileLabels[field] ?? field).join(', ')}.</p>
}

export default function ApplicationReadiness({ readiness }) {
  const documents = readiness.checks.filter(({ documentType }) => documentType)
  const conflict = readiness.checks.find(({ id }) => id === 'scholarship_conflict')

  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="application-readiness-score" className="font-semibold">Readiness score {readiness.readinessPercentage}%</label>
        <progress id="application-readiness-score" max={100} value={readiness.readinessPercentage}
          className="mt-2 block h-3 w-full accent-forest" />
        <p className="mt-2 text-sm">{readiness.canSubmit ? 'Ready for demo submission.' : 'Resolve the blocking requirements before submitting.'}</p>
      </div>

      {readiness.blockingIssues.length > 0 && (
        <div className="rounded-lg border border-gold bg-gold/15 p-4">
          <h3 className="font-semibold">Blocking requirements</h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
            {readiness.blockingIssues.map(({ id, message, nextAction }) => <li key={id}>{message} {nextAction}</li>)}
          </ul>
        </div>
      )}

      <section aria-labelledby="application-profile-checks">
        <h3 id="application-profile-checks" className="font-semibold">Profile and scholarship declaration</h3>
        <FieldList title="Required profile fields to complete" fields={readiness.missingInformation.profileFields} />
        <FieldList title="Additional eligibility information to check" fields={readiness.missingInformation.eligibilityFields} />
        {conflict && <p className="mt-2 text-sm">{conflict.passed ? 'No existing scholarship declared.' : conflict.message}</p>}
        <Link to="/profile" className="inline-flex min-h-11 items-center text-sm font-semibold underline">Go to Student Profile</Link>
      </section>

      <section aria-labelledby="application-documents">
        <h3 id="application-documents" className="font-semibold">Required demo documents</h3>
        <dl className="mt-2 divide-y divide-forest/10 rounded-lg border border-forest/15">
          {documents.map(({ documentType, verificationStatus, passed, nextAction }) => (
            <div key={documentType} className="px-3 py-2 text-sm">
              <dt className="font-semibold">{documentType}</dt>
              <dd>{verificationStatus === 'verified' && !passed ? 'Verification method needs review' : documentStatuses[verificationStatus] ?? verificationStatus}</dd>
              {nextAction && <dd className="text-ink">{nextAction}</dd>}
            </div>
          ))}
        </dl>
        <Link to="/documents" className="inline-flex min-h-11 items-center text-sm font-semibold underline">Go to Document Wallet</Link>
      </section>

      <section aria-labelledby="application-eligibility">
        <h3 id="application-eligibility" className="font-semibold">Preliminary eligibility · {readiness.eligibility.status}</h3>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
          {readiness.eligibility.checks.map(({ message, source, blocking, outcome, officialVerification }, index) => (
            <li key={`${index}-${message}`}>
              {blocking && <strong>Blocks demo submission. </strong>}
              {message}{' '}
              {source?.url && <a className="font-semibold underline" href={source.url}>
                {source.historical ? 'Earlier guidance' : officialVerification ? 'Confirm with scheme provider' : 'Scheme reference'}
              </a>}
              {!blocking && outcome === 'verification' && <span> · Advisory</span>}
            </li>
          ))}
        </ul>
      </section>
      {readiness.nextActions.length > 0 && (
        <section aria-labelledby="application-next-actions">
          <h3 id="application-next-actions" className="font-semibold">Recommended next steps</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {readiness.nextActions.map((action) => <li key={action}>{action}</li>)}
          </ul>
        </section>
      )}
      <p className="text-sm text-ink">{readiness.notice}</p>
    </div>
  )
}
