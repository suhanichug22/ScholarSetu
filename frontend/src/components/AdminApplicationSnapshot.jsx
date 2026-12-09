import { AdminApplicationPanel } from './AdminApplicationPanel.jsx'
import { applicationDate } from '../utils/applicationDisplay.js'

const profileLabels = {
  socialCategory: 'Social category', state: 'State', educationLevel: 'Education level', course: 'Course',
  institution: 'Institution', familyIncome: 'Family income (INR)', receivesScholarship: 'Receives a scholarship',
  studyAbroad: 'Studies abroad', preMatricSchool: 'Pre-matric school criteria', topClassCourse: 'Top Class course criteria',
  fellowshipResearch: 'Fellowship research criteria', fellowshipQualifications: 'Fellowship qualifications',
  overseasQualifications: 'Overseas study qualifications', postMatricConfirmed: 'Post-Matric criteria confirmed',
}
const eligibilityGroups = {
  matched: 'Matched', unmet: 'Unmet', verification: 'Needs verification', conflicts: 'Conflicts', missingFields: 'Missing fields',
}
const methodLabels = {
  simulated_certificate_lookup: 'Simulated certificate lookup',
  manual_demo_review: 'Manual demo review',
}

function savedValue(value) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return value ?? 'Not provided'
}

export default function AdminApplicationSnapshot({ snapshot }) {
  if (!snapshot) return <AdminApplicationPanel title="Submission snapshot"><p>No snapshot was saved.</p></AdminApplicationPanel>
  const { profile, eligibility, documentEvidence, demoPolicy } = snapshot
  const profileFields = Object.entries(profileLabels).filter(([key]) => Object.hasOwn(profile ?? {}, key))

  return (
    <>
      <AdminApplicationPanel title="Submission snapshot">
        <p className="mb-3 text-sm">Captured <time dateTime={snapshot.capturedAt}>{applicationDate(snapshot.capturedAt)}</time></p>
        {profileFields.length ? <dl className="grid grid-cols-1 gap-3 text-sm [overflow-wrap:anywhere] sm:grid-cols-2">
          {profileFields.map(([key, label]) => (
            <div key={key}><dt className="font-semibold">{label}</dt><dd>{savedValue(profile[key] === '' ? null : profile[key])}</dd></div>
          ))}
        </dl> : <p>No profile answers were saved.</p>}
        {demoPolicy && (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-semibold">Saved demo policy</summary>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              <div><dt>Version</dt><dd>{savedValue(demoPolicy.version)}</dd></div>
              <div><dt>Cycle</dt><dd>{savedValue(demoPolicy.cycleId)}</dd></div>
              <div><dt>Required documents</dt><dd>{demoPolicy.requiredDocumentTypes?.join(', ') || 'None listed'}</dd></div>
              <div><dt>Accepted methods</dt><dd>{demoPolicy.acceptedVerificationMethods?.map((method) => methodLabels[method] ?? method).join(', ') || 'None listed'}</dd></div>
              <div><dt>Requires no declared scholarship</dt><dd>{savedValue(demoPolicy.requiresNoDeclaredScholarship)}</dd></div>
            </dl>
          </details>
        )}
      </AdminApplicationPanel>
      <AdminApplicationPanel title="Saved eligibility">
        {eligibility ? (
          <>
            <p className="font-semibold">{eligibility.status}</p>
            <p className="text-sm">Rules version {eligibility.rulesVersion}</p>
            {Object.entries(eligibilityGroups).map(([key, label]) => eligibility[key]?.length > 0 && (
              <div key={key} className="mt-3 text-sm">
                <h3 className="font-semibold">{label}</h3>
                <ul className="list-disc pl-5">{eligibility[key].map((message, index) => <li key={index}>{message}</li>)}</ul>
              </div>
            ))}
            {eligibility.advisoryChecks?.length > 0 && (
              <div className="mt-3 text-sm">
                <h3 className="font-semibold">Advisory checks</h3>
                <ul className="list-disc space-y-1 pl-5">
                  {eligibility.advisoryChecks.map(({ message, officialVerification, source }, index) => (
                    <li key={index}>
                      {message}
                      {officialVerification && <span> · Official verification required</span>}
                      {source?.academicYear && <span> · {source.academicYear}</span>}
                      {source?.historical && <span> · Historical source</span>}
                      {source?.verifiedOn && <span> · Source checked {source.verifiedOn}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : <p>No eligibility results were saved.</p>}
      </AdminApplicationPanel>
      <AdminApplicationPanel title="Captured document evidence">
        <p className="mb-3 text-sm">Verification metadata recorded at submission.</p>
        {documentEvidence?.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {documentEvidence.map((document) => (
              <li key={`${document.documentId}:${document.documentVersion}`} className="min-w-0 rounded-lg border border-forest/15 bg-cream p-3 text-sm">
                <h3 className="font-semibold">{document.documentType}</h3>
                <dl className="mt-2 grid gap-1">
                  <div><dt className="inline font-semibold">Status </dt><dd className="inline">{document.verificationStatus?.replaceAll('_', ' ')}</dd></div>
                  <div><dt className="inline font-semibold">Method </dt><dd className="inline">{methodLabels[document.verificationMethod] ?? document.verificationMethod ?? 'Not recorded'}</dd></div>
                  {document.verificationTimestamp && <div><dt className="inline font-semibold">Checked </dt><dd className="inline"><time dateTime={document.verificationTimestamp}>{applicationDate(document.verificationTimestamp)}</time></dd></div>}
                  <div><dt className="font-semibold">Captured version</dt><dd className="break-all">{document.documentVersion}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        ) : <p>No document evidence was saved.</p>}
      </AdminApplicationPanel>
    </>
  )
}
