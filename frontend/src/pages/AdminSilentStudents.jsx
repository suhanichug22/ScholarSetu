import { useEffect, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Search, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { panelClass, reviewButtonClass } from '../components/AdminApplicationPanel.jsx'
import { SilentStudentList, SilentStudentSummary } from '../components/SilentStudentReport.jsx'
import { useAuth } from '../context/useAuth.js'
import { scholarships } from '../data/scholarships.js'
import { listSilentStudents, silentStudentsError } from '../services/adminSilentStudents.js'
import { applicationDate } from '../utils/applicationDisplay.js'
import { detectionReasonLabels, searchDetectionPage } from '../utils/silentStudents.js'

const defaultFilters = { scholarshipId: '', reason: '', inactivityDays: '', limit: 25 }
const controlClass = 'min-h-11 w-full min-w-0 rounded-lg border border-forest/35 bg-cream px-3 font-normal'
const filterLabelClass = 'grid min-w-0 content-start gap-1 text-sm font-semibold'

function Filters({ values, onChange, onApply, onReset }) {
  return (
    <form className={panelClass} onSubmit={onApply} aria-labelledby="silent-filters">
      <h2 id="silent-filters" className="mb-3 font-display text-2xl font-semibold">Filter detections</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.3fr_1fr_0.65fr]">
        <label className={filterLabelClass}>Scholarship
          <select className={controlClass} value={values.scholarshipId} onChange={(event) => onChange('scholarshipId', event.target.value)}>
            <option value="">All scholarships</option>
            {scholarships.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
          </select>
        </label>
        <label className={filterLabelClass}>Detection reason
          <select className={controlClass} value={values.reason} onChange={(event) => onChange('reason', event.target.value)}>
            <option value="">All reasons</option>
            {Object.entries(detectionReasonLabels).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        </label>
        <label className={filterLabelClass}>Draft inactivity threshold
          <input className={controlClass} type="number" min={1} max={365} step={1} value={values.inactivityDays}
            placeholder="Server default" aria-describedby="silent-threshold-help" onChange={(event) => onChange('inactivityDays', event.target.value)} />
          <span id="silent-threshold-help" className="text-xs font-normal text-ink">Days, from 1 to 365. Leave blank to use the server setting.</span>
        </label>
        <label className={filterLabelClass}>Rows per page
          <select className={controlClass} value={values.limit} onChange={(event) => onChange('limit', Number(event.target.value))}>
            {[10, 25, 50].map((limit) => <option key={limit} value={limit}>{limit}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" className={reviewButtonClass}>Apply filters</button>
        <button type="button" onClick={onReset} className="min-h-11 rounded-lg border border-forest/25 px-4 text-sm font-semibold hover:bg-cream">Reset filters</button>
      </div>
    </form>
  )
}

export default function AdminSilentStudents() {
  const { logout } = useAuth()
  const [draftFilters, setDraftFilters] = useState(defaultFilters)
  const [request, setRequest] = useState({ filters: defaultFilters, offsets: [0] })
  const [state, setState] = useState({ status: 'loading' })
  const [search, setSearch] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    listSilentStudents({ ...request.filters, offset: request.offsets.at(-1) }, signal)
      .then((report) => { if (!signal.aborted) setState({ status: 'ready', report }) })
      .catch((error) => {
        if (signal.aborted) return
        const status = error.response?.status
        if (status === 401) logout()
        else setState({ status: 'error', message: silentStudentsError(error), accessDenied: status === 403 })
      })
    return () => controller.abort()
  }, [request, logout])

  function load(filters, offsets = [0]) {
    setState({ status: 'loading' })
    setRequest({ filters, offsets })
  }

  const { report } = state
  const shown = report ? searchDetectionPage(report.results, search) : []
  const page = request.offsets.length
  return (
    <section className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-7 sm:px-8 sm:py-8" aria-labelledby="silent-students-title">
      <Link to="/admin/dashboard" className="inline-flex min-h-11 w-fit items-center gap-2 font-semibold underline-offset-4 hover:underline">
        <ArrowLeft size={17} aria-hidden="true" /> Back to Admin Dashboard
      </Link>
      <header className="relative isolate overflow-hidden rounded-2xl bg-forest p-5 text-cream sm:p-8">
        <div aria-hidden="true" className="woven-pattern pointer-events-none absolute inset-y-0 right-0 -z-10 w-3/5 [mask-image:linear-gradient(to_right,transparent,black)]" />
        <p className="flex items-center gap-2 text-sm font-semibold text-gold"><UsersRound size={19} aria-hidden="true" /> Admin Dashboard</p>
        <h1 id="silent-students-title" className="mt-2 font-display text-3xl font-semibold sm:text-5xl">Silent Students</h1>
        <p className="mt-3 max-w-prose text-sm leading-relaxed sm:text-base">
          Review students who may need help completing a ScholarSetu demo application. These flags indicate potential unmet support needs. Official eligibility and awards are determined by the scholarship provider.
        </p>
      </header>

      <Filters values={draftFilters} onChange={(key, value) => setDraftFilters((previous) => ({ ...previous, [key]: value }))}
        onApply={(event) => {
          event.preventDefault()
          const inactivityDays = draftFilters.inactivityDays === '' ? '' : Number(draftFilters.inactivityDays)
          load({ ...draftFilters, inactivityDays })
        }}
        onReset={() => { setDraftFilters(defaultFilters); setSearch(''); load(defaultFilters) }} />

      {state.status === 'loading' && <p className={panelClass} role="status">Loading silent student detections…</p>}
      {state.status === 'error' && (
        <div className={panelClass}>
          <p className="text-red-800" role="alert">{state.message}</p>
          {!state.accessDenied && (
            <button type="button" className={`mt-3 ${reviewButtonClass}`} onClick={() => load(request.filters, request.offsets)}>Try again</button>
          )}
        </div>
      )}

      {report && (
        <>
          <SilentStudentSummary summary={report.summary} />
          <section aria-labelledby="silent-results" className="grid min-w-0 gap-3">
            <div className={`${panelClass} grid gap-3 md:grid-cols-[1fr_minmax(16rem,23rem)]`}>
              <div>
                <h2 id="silent-results" className="font-display text-2xl font-semibold">Detected students</h2>
                <p className="mt-1 break-words text-sm text-ink">
                  Cycle {report.cycleId} · Draft threshold {report.inactivityDays} days
                </p>
                <p className="mt-1 text-sm text-ink">Evaluated <time dateTime={report.evaluatedAt}>{applicationDate(report.evaluatedAt)}</time></p>
              </div>
              <div className="min-w-0">
                <label htmlFor="silent-search" className="text-sm font-semibold">Search this page</label>
                <div className="mt-1 flex items-center gap-2 rounded-lg border border-forest/35 bg-cream px-3">
                  <Search size={17} className="shrink-0" aria-hidden="true" />
                  <input id="silent-search" type="search" className="min-h-11 min-w-0 flex-1 rounded-md text-sm" value={search}
                    onChange={(event) => setSearch(event.target.value)} placeholder="Student ID or scholarship"
                    aria-describedby="silent-search-help" autoComplete="off" maxLength={100} />
                </div>
                <p id="silent-search-help" className="mt-1 text-xs text-ink">Search applies to this page. Use the filters to narrow the full report.</p>
              </div>
            </div>

            <p role="status" className="text-sm text-ink">
              {report.results.length > 0
                ? `Showing ${shown.length} of ${report.results.length} rows on page ${page}.`
                : `No rows on page ${page}.`}
            </p>
            {shown.length > 0 ? <SilentStudentList results={shown} evaluatedAt={report.evaluatedAt} />
              : <p className={panelClass}>
                {report.results.length ? 'No detections on this page match your search.'
                  : report.summary.matches ? 'This page is empty. The report is live, so results may have moved. Go to the previous page or reapply the filters.'
                    : 'No silent student detections match these filters.'}
              </p>}

            {(page > 1 || report.pagination.nextOffset !== null) && (
              <nav className="flex flex-wrap items-center gap-3" aria-label="Silent student report pages">
                <button type="button" className={`gap-1 ${reviewButtonClass}`} disabled={page === 1}
                  onClick={() => load(request.filters, request.offsets.slice(0, -1))}><ChevronLeft size={16} aria-hidden="true" /> Previous</button>
                <span className="text-sm font-semibold">Page {page}</span>
                <button type="button" className={`gap-1 ${reviewButtonClass}`} disabled={report.pagination.nextOffset === null}
                  onClick={() => load(request.filters, [...request.offsets, report.pagination.nextOffset])}>Next <ChevronRight size={16} aria-hidden="true" /></button>
              </nav>
            )}
            <p className="border-l-2 border-gold pl-3 text-sm leading-relaxed text-ink">{report.notice}</p>
          </section>
        </>
      )}
    </section>
  )
}
