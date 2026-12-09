import { useRef } from 'react'
import { motion } from 'framer-motion'
import { useDecorativeMotionDisabled } from '../context/useLowInternet.js'
import { ArrowRight, Search, X } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { scholarships } from '../data/scholarships.js'

const filters = ['All', 'School', 'College', 'Research', 'Overseas']

function normalizeSearch(text) {
  return text.toLowerCase().replaceAll('-', ' ').trim()
}

function ScholarshipCard({ scheme, reduceMotion, listSearch }) {
  const Icon = scheme.icon

  return (
    <motion.li
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.25 }}
    >
      <article className="flex h-full flex-col rounded-xl border border-forest/15 bg-white p-6 hover:border-forest/40 hover:shadow-lg hover:shadow-forest/5 motion-safe:transition motion-safe:hover:-translate-y-1 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-full border border-gold/65 bg-cream">
            <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-ink">{scheme.level}</p>
        </div>
        <h2 className="font-display text-2xl font-semibold leading-tight tracking-tight sm:text-[1.75rem]">{scheme.name}</h2>
        <p className="mb-7 mt-3 leading-relaxed text-ink">{scheme.description}</p>
        <div className="mt-auto border-t border-forest/12 pt-5">
          <Link
            to={`/scholarships/${scheme.id}`}
            state={{ listSearch }}
            className="inline-flex min-h-12 items-center gap-3 rounded-md border border-forest/30 px-4 py-2.5 font-semibold hover:bg-forest hover:text-white motion-safe:transition-colors"
          >
            View Details<span className="sr-only"> for {scheme.name}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </article>
    </motion.li>
  )
}

export default function ScholarshipSection() {
  const reduceMotion = useDecorativeMotionDisabled()
  const { search } = useLocation()
  const searchInput = useRef(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const requestedFilter = searchParams.get('category')
  const activeFilter = filters.includes(requestedFilter) ? requestedFilter : 'All'
  const searchWords = normalizeSearch(query).split(/\s+/)

  const matches = scholarships.filter((scheme) => {
    const searchableText = normalizeSearch([scheme.name, scheme.level, scheme.description, ...scheme.categories].join(' '))
    const matchesFilter = activeFilter === 'All' || scheme.categories.includes(activeFilter)
    return matchesFilter && searchWords.every((word) => searchableText.includes(word))
  })

  function updateFilter(name, value) {
    const nextParams = new URLSearchParams(searchParams)
    if (value) nextParams.set(name, value)
    else nextParams.delete(name)
    setSearchParams(nextParams, { replace: true })
  }

  function resetFilters() {
    setSearchParams({}, { replace: true })
    searchInput.current?.focus()
  }

  return (
    <section aria-labelledby="scholarships-heading" className="bg-cream">
      <div className="mx-auto max-w-[90rem] px-5 py-12 sm:px-8 sm:py-16 lg:py-20">
        <div className="mb-9 max-w-2xl">
          <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.17em]">
            <span aria-hidden="true" className="size-2 shrink-0 rotate-45 bg-gold" />
            Find your opportunity
          </p>
          <h1 id="scholarships-heading" className="mt-5 font-display text-[clamp(2.6rem,6vw,5rem)] font-semibold leading-none tracking-[-0.045em]">
            Your future starts here.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink">
            Discover scholarship opportunities designed to support every stage of your educational journey.
          </p>
        </div>

        <div role="search" className="max-w-2xl">
          <label htmlFor="scholarship-search" className="mb-2 block font-semibold">Search scholarships</label>
          <div className="relative">
            <Search aria-hidden="true" size={22} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2" />
            <input
              id="scholarship-search"
              ref={searchInput}
              type="search"
              value={query}
              onChange={(event) => updateFilter('q', event.target.value)}
              placeholder="Search by scheme name or study level"
              className="min-h-14 w-full rounded-lg border border-forest/30 bg-white py-3 pr-14 pl-12 text-base placeholder:text-ink/80 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => {
                updateFilter('q', '')
                searchInput.current?.focus()
              }} className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-md hover:bg-cream">
                <X aria-hidden="true" size={20} />
              </button>
            )}
          </div>
        </div>

        <div role="group" aria-label="Filter by education category" className="mt-5 flex flex-wrap gap-2">
          {filters.map((filter) => (
            <button
              key={filter}
              type="button"
              aria-pressed={activeFilter === filter}
              onClick={() => updateFilter('category', filter === 'All' ? '' : filter)}
              className="min-h-11 rounded-full border border-forest/25 px-4 py-2 font-semibold hover:border-forest aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-white sm:px-5"
            >
              {filter}
            </button>
          ))}
        </div>

        <p role="status" className="mb-5 mt-8 border-t border-forest/15 pt-5 font-semibold text-ink">
          {matches.length} {matches.length === 1 ? 'scheme' : 'schemes'} found
        </p>

        {matches.length ? (
          <ul role="list" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {matches.map((scheme) => (
              <ScholarshipCard key={scheme.id} scheme={scheme} reduceMotion={reduceMotion} listSearch={search} />
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border border-forest/15 bg-white p-6 sm:p-8">
            <p className="font-semibold">No schemes match your search and filter.</p>
            <button type="button" onClick={resetFilters} className="mt-2 min-h-11 font-semibold underline underline-offset-4">Reset search and filters</button>
          </div>
        )}
      </div>
    </section>
  )
}
