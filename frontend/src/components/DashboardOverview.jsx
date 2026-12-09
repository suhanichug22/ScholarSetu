import {
  ArrowUpRight, BadgeIndianRupee, Check, Circle, ClipboardList, Clock3, Compass,
  FileText, GraduationCap, MessageCircle, Pencil, Send, Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { documentUploadStage } from '../data/documentWallet.js'

const surface = 'rounded-2xl border border-forest/15 bg-white'

export function DashboardSummary({ potentiallyEligible, documentCount, submittedCount }) {
  const metrics = [
    { label: 'Potentially eligible scholarships', icon: GraduationCap, value: potentiallyEligible },
    { label: 'Applications submitted', icon: Send, value: submittedCount },
    { label: 'Documents uploaded', icon: FileText, value: documentCount },
    { label: 'Scholarship funds received', icon: BadgeIndianRupee, value: 'Coming Soon' },
  ]

  return (
    <section aria-labelledby="summary-title">
      <h2 id="summary-title" className="mb-4 font-display text-2xl font-semibold">Dashboard Overview</h2>
      <dl className="grid grid-cols-1 gap-3 min-[390px]:grid-cols-2 lg:grid-cols-4">
        {metrics.map(({ label, icon: Icon, value }) => (
          <div key={label} className={`${surface} flex min-w-0 flex-col gap-2 p-4 sm:p-5`}>
            <Icon aria-hidden="true" className="mb-1 size-9 rounded-lg bg-gold/20 p-2" />
            <dt className="text-sm font-semibold text-ink">{label}</dt>
            <dd className={typeof value === 'number' ? 'font-display text-3xl leading-none' : 'text-sm font-semibold'}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const stageStyles = {
  Complete: { icon: Check, color: 'bg-forest text-white' },
  'Coming Soon': { icon: Clock3, color: 'bg-cream text-ink' },
}

export function ScholarshipJourney({ profileComplete, eligibilityChecked, profileStatus, documentCount, submittedCount }) {
  const stages = [
    ['Account Creation', 'Complete'],
    ['Profile Completion', profileStatus ?? (profileComplete ? 'Complete' : 'In Progress')],
    ['Eligibility Check', profileStatus ?? (eligibilityChecked ? 'Complete' : 'In Progress')],
    ['Document Upload', documentUploadStage(documentCount)],
    ['Application Submission', typeof submittedCount === 'number' ? (submittedCount > 0 ? 'Complete' : 'Not Started') : submittedCount],
  ]
  const completed = stages.filter(([, status]) => status === 'Complete').length

  return (
    <section aria-labelledby="journey-title" className={`${surface} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="journey-title" className="font-display text-2xl font-semibold">Scholarship Journey Tracker</h2>
        <p className="rounded-full bg-gold/20 px-3 py-1 text-sm font-semibold">{completed} of {stages.length} complete</p>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink">The eligibility stage is complete once your saved answers resolve the student checks for at least one scheme. Official verification may still be required.</p>
      <p className="mt-1 text-sm text-ink">Document requirements vary by scholarship. The wallet count tracks uploads.</p>
      <ol role="list" className="mt-5 grid gap-3 sm:grid-cols-2">
        {stages.map(([label, status]) => {
          const { icon: Icon, color } = stageStyles[status] ?? { icon: Circle, color: 'bg-gold/20 text-forest' }
          return (
            <li key={label} className="flex items-center gap-3 rounded-xl border border-forest/10 p-3">
              <span className={`grid size-9 shrink-0 place-items-center rounded-full ${color}`}>
                <Icon size={17} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-semibold">{label}</h3>
                <p className="text-sm text-ink">{status}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

const actions = [
  { label: 'Explore Scholarships', icon: Compass, to: '/scholarships' },
  { label: 'Edit Profile', icon: Pencil, to: '/profile' },
  { label: 'Document Wallet', icon: Wallet, to: '/documents' },
  { label: 'My Applications', icon: ClipboardList, to: '/applications' },
  { label: 'Ask JAGO', icon: MessageCircle, to: '/jago' },
]

export function DashboardQuickActions() {
  return (
    <section aria-labelledby="actions-title" className={`${surface} p-5 sm:p-6`}>
      <h2 id="actions-title" className="font-display text-2xl font-semibold">Quick Actions</h2>
      <ul role="list" className="mt-4 divide-y divide-forest/10">
        {actions.map(({ label, icon: Icon, to }) => (
          <li key={label}>
            <Link to={to} className="flex min-h-12 items-center gap-3 rounded-md px-2 py-2 text-sm font-semibold hover:bg-cream">
              <Icon size={18} aria-hidden="true" className="shrink-0" />
              <span className="flex-1">{label}</span>
              <ArrowUpRight size={16} aria-hidden="true" className="shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
