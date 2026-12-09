import { motion } from 'framer-motion'
import { ArrowRight, ClipboardCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import scholarshipIllustration from '../assets/scholarship-illustration.svg'
import { useDataSaver, useDecorativeMotionDisabled } from '../context/useLowInternet.js'

export default function Hero() {
  const { dataSaver } = useDataSaver()
  const reduceMotion = useDecorativeMotionDisabled()

  return (
    <section aria-labelledby="hero-heading" className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <div className={`mx-auto grid w-full max-w-[90rem] flex-1 content-center items-center gap-10 px-5 py-12 sm:gap-12 sm:px-8 lg:gap-8 lg:py-7 xl:gap-10 ${dataSaver ? '' : 'lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]'}`}>
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.55 }}
        >
          <p className="flex items-center gap-3 text-[0.68rem] font-bold uppercase tracking-[0.17em] sm:text-xs">
            <span aria-hidden="true" className="size-2 shrink-0 rotate-45 bg-gold" />
            Education. Equality. Opportunity.
          </p>

          <h1 id="hero-heading" className="mt-6 font-display text-[clamp(3rem,7.6vw,6.85rem)] font-semibold leading-[0.98] tracking-[-0.055em] lg:text-[clamp(4rem,6.7vw,6.85rem)]">
            Every Dream{' '}
            <em className="block font-normal">Deserves a Chance.</em>
          </h1>

          <p className="mt-7 max-w-[36rem] text-[1.0625rem] leading-relaxed text-ink sm:text-lg lg:text-xl">
            ScholarSetu helps tribal students in India find relevant scholarships, understand eligibility requirements, and get guidance through each step of the application.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/scholarships" className="inline-flex min-h-13 items-center gap-2.5 rounded-md bg-forest px-5 py-3 text-base font-semibold text-white sm:px-6">
              Explore Scholarships <ArrowRight size={19} className="shrink-0" aria-hidden="true" />
            </Link>
            <Link to="/eligibility" className="inline-flex min-h-13 items-center gap-2.5 rounded-md border border-forest/35 px-5 py-3 text-base font-semibold sm:px-6">
              <ClipboardCheck size={19} className="shrink-0" aria-hidden="true" /> Check Eligibility
            </Link>
          </div>
        </motion.div>

        {!dataSaver && <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.65, delay: reduceMotion ? 0 : 0.1 }}
          className="relative isolate mx-auto w-full max-w-[38.4rem] pr-3 pb-3 sm:pr-5 sm:pb-5 lg:max-w-[clamp(25rem,calc((100dvh-10rem)*5/6),38.4rem)]"
        >
          <div aria-hidden="true" className="absolute inset-[14px_0_0_14px] -z-10 rounded-[48%_48%_0.5rem_0.5rem/32%_32%_0.5rem_0.5rem] border border-gold" />
          <div aria-hidden="true" className="woven-pattern absolute -bottom-2 -left-4 -z-10 h-28 w-36 sm:-left-8 sm:w-44" />
          <img
            src={scholarshipIllustration}
            alt=""
            width="500"
            height="600"
            fetchPriority="high"
            className="aspect-[5/6] w-full rounded-[48%_48%_0.5rem_0.5rem/32%_32%_0.5rem_0.5rem] bg-forest object-cover"
          />
        </motion.div>}
      </div>
      <div aria-hidden="true" className="woven-pattern h-3 shrink-0 border-y border-gold/35" />
    </section>
  )
}
