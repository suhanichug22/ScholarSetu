import { demoApplicationStatus } from '../utils/adminApplicationReview.js'

export const panelClass = 'min-w-0 rounded-xl border border-forest/15 bg-white p-5'
export const reviewButtonClass = 'inline-flex min-h-11 items-center rounded-lg bg-forest px-4 text-sm font-semibold text-cream disabled:opacity-50'

export function AdminApplicationPanel({ title, children }) {
  return (
    <section className={panelClass}>
      <h2 className="mb-3 font-display text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export function AdminApplicationStatus({ status }) {
  return <span className="inline-block rounded-full bg-gold/25 px-3 py-1 text-sm font-semibold">{demoApplicationStatus(status)}</span>
}
