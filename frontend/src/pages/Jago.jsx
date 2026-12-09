import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, ClipboardList, Languages, MessageCircle, Scale, Send, ShieldCheck, Sparkles, UserRound, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import JagoAnswer from '../components/JagoAnswer.jsx'
import JagoScenario from '../components/JagoScenario.jsx'
import { useAuth } from '../context/useAuth.js'
import { jagoCopy, jagoLanguageTag } from '../data/jago.js'
import { askJago, simulateJago } from '../services/jago.js'
import { displayJagoQuestion, readJagoLanguage, storeJagoLanguage } from '../utils/jagoConversation.js'
import { simulationCopy } from '../../../shared/jago/simulationResponses.mjs'

const resourceLinks = [
  ['/profile', 'profile', UserRound], ['/documents', 'documents', Wallet], ['/applications', 'applications', ClipboardList],
]

function failureText({ status, code, validationCode }, language) {
  const copy = jagoCopy[language]
  if (status === 400 && Object.hasOwn(simulationCopy[language], validationCode)) {
    return simulationCopy[language][validationCode]
  }
  if (status === 429) return copy.limit
  if (status === 403) return copy.forbidden
  if (status === 400 || status === 413) return copy.invalid
  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') return copy.timeout
  return copy.error
}

function UserMessage({ turn, language }) {
  const copy = jagoCopy[language]
  const display = displayJagoQuestion(turn, language)
  return (
    <article aria-label={copy.you} className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-tr-sm bg-forest px-4 py-2.5 text-sm text-white [overflow-wrap:anywhere]">
      <p lang={jagoLanguageTag(display.language)} className="whitespace-pre-wrap">{display.text}</p>
      {display.original && <p className="mt-1 text-xs text-cream/85">{copy.original}</p>}
    </article>
  )
}

export default function Jago() {
  const { logout } = useAuth()
  const [language, setLanguage] = useState(readJagoLanguage)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [failure, setFailure] = useState(null)
  const [busy, setBusy] = useState(false)
  const [scenarioOpen, setScenarioOpen] = useState(false)
  const request = useRef(null)
  const transcript = useRef(null)
  const input = useRef(null)
  const scenarioForm = useRef(null)
  const scenarioTrigger = useRef(null)
  const copy = jagoCopy[language]

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    if (messages.length && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [messages, busy, failure])

  useEffect(() => {
    if (scenarioOpen) scenarioForm.current?.focus()
  }, [scenarioOpen])

  function openSimulator(event) {
    scenarioTrigger.current = event.currentTarget
    if (scenarioOpen) scenarioForm.current?.focus()
    else setScenarioOpen(true)
  }

  function closeSimulator() {
    setScenarioOpen(false)
    scenarioTrigger.current?.focus()
  }

  async function send(turn, retry = false) {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setFailure(null)
    if (!retry) {
      setMessages((previous) => [...previous, { turn }])
      if (turn.scenario) setScenarioOpen(false)
      else setQuestion('')
    }
    try {
      const answer = turn.scenario
        ? await simulateJago(turn.scenario, turn.language, controller.signal)
        : await askJago(turn.originalQuestion.trim(), turn.language, controller.signal)
      if (!controller.signal.aborted) setMessages((previous) => [...previous, { answer }])
    } catch (error) {
      if (controller.signal.aborted) return
      if (error.response?.status === 401) {
        logout()
        return
      }
      setFailure({
        turn,
        status: error.response?.status,
        code: error.code,
        validationCode: turn.scenario ? error.response?.data?.code : undefined,
      })
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function ask(originalQuestion) {
    if (!originalQuestion.trim()) return
    send({ originalQuestion, language })
    input.current?.focus()
  }

  function clearChat() {
    setMessages([])
    setFailure(null)
    setQuestion('')
    setScenarioOpen(false)
    input.current?.focus()
  }

  return (
    <div lang={jagoLanguageTag(language)} className="mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-8 sm:pt-10">
      <div className="relative isolate overflow-hidden rounded-[1.6rem] bg-forest px-5 py-7 text-cream sm:px-9 sm:py-9">
        <div aria-hidden="true" className="woven-pattern pointer-events-none absolute inset-y-0 right-0 -z-10 w-2/3 opacity-65 [mask-image:linear-gradient(to_right,transparent,black)]" />
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gold text-forest sm:size-15"><Sparkles aria-hidden="true" /></span>
            <div>
              <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-5xl">{copy.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-cream/90 sm:text-base">{copy.subtitle}</p>
            </div>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-cream/25 bg-[#204b3c] px-3 text-sm font-semibold focus-within:ring-2 focus-within:ring-gold">
            <Languages size={18} className="text-gold" aria-hidden="true" />
            <span className="sr-only">{copy.language}</span>
            <select value={language} onChange={(event) => {
              setLanguage(event.target.value)
              storeJagoLanguage(event.target.value)
            }}
              className="min-h-11 cursor-pointer bg-transparent pr-2 text-cream outline-none focus-visible:outline-none">
              <option className="bg-forest" value="en">English</option>
              <option className="bg-forest" value="hi" lang="hi">हिन्दी</option>
              <option className="bg-forest" value="hinglish" lang="hi-Latn">Hinglish</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_17.5rem]">
        <section aria-labelledby="jago-chat-title" className="min-w-0 overflow-hidden rounded-[1.35rem] border border-forest/15 bg-white shadow-sm">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-forest/12 px-4 py-2 sm:px-6">
            <h2 id="jago-chat-title" className="flex items-center gap-2.5 font-semibold"><MessageCircle size={19} aria-hidden="true" />{copy.conversation}</h2>
            <button type="button" onClick={clearChat} disabled={busy || !messages.length}
              className="min-h-11 rounded-md px-2 text-sm font-semibold text-ink hover:bg-cream disabled:hidden">{copy.clear}</button>
          </div>

          <div ref={transcript} tabIndex={0} role="log" aria-labelledby="jago-chat-title"
            className="min-h-75 max-h-[65dvh] overflow-y-auto overscroll-contain px-4 py-5 focus-visible:outline-offset-[-3px] sm:min-h-90 sm:px-6">
            {!messages.length && (
              <div className="mx-auto max-w-xl py-2 sm:py-6">
                <div className="grid size-12 place-items-center rounded-2xl bg-gold/22"><Sparkles size={21} aria-hidden="true" /></div>
                <h3 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">{copy.greeting}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink">{copy.intro}</p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {copy.prompts.map((prompt) => (
                    <button type="button" key={prompt} onClick={() => ask(prompt)}
                      className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-forest/15 bg-cream/65 px-3 py-2 text-left text-sm font-semibold hover:border-forest/35 hover:bg-cream">
                      {prompt}<ArrowUpRight size={16} aria-hidden="true" className="shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-4">
              {messages.map(({ turn, answer }, index) => answer ? (
                <article key={index} aria-label="JAGO" className="mr-3 rounded-2xl rounded-tl-sm border border-forest/12 bg-cream/65 p-3 sm:mr-10 sm:p-4">
                  <p className="mb-2 flex items-center gap-2 font-semibold"><Sparkles size={16} aria-hidden="true" />JAGO</p>
                  <JagoAnswer answer={answer} language={language} openSimulator={openSimulator} />
                </article>
              ) : (
                <UserMessage key={index} turn={turn} language={language} />
              ))}
              {busy && <p className="text-sm font-semibold text-ink">{copy.waiting}</p>}
              {failure && (
                <div role="alert" className="rounded-xl border border-red-800/20 bg-red-50 px-3 py-2 text-sm text-red-900">
                  <p>{failureText(failure, language)}</p>
                  <button type="button" onClick={() => { send({ ...failure.turn, language }, true); input.current?.focus() }} className="min-h-11 font-semibold underline underline-offset-4">{copy.retry}</button>
                </div>
              )}
            </div>
          </div>

          {scenarioOpen && <JagoScenario copy={copy} language={language} busy={busy} onClose={closeSimulator} formRef={scenarioForm}
            onSubmit={(scenario) => {
              send({ scenario, language })
              input.current?.focus()
            }} />}

          <form onSubmit={(event) => { event.preventDefault(); ask(question) }} className="border-t border-forest/12 p-3 sm:p-4">
            <div className="flex items-center gap-2 rounded-xl border border-forest/25 p-1.5 focus-within:border-forest sm:gap-3">
              <label className="sr-only" htmlFor="jago-question">{copy.question}</label>
              <input id="jago-question" ref={input} type="text" value={question} maxLength={500} autoComplete="off"
                placeholder={copy.placeholder} onChange={(event) => setQuestion(event.target.value)}
                className="min-h-11 min-w-0 flex-1 rounded-lg px-2 text-base sm:px-3" />
              <button type="submit" disabled={busy || !question.trim()} aria-label={copy.send}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-forest px-3 text-sm font-semibold text-white hover:bg-forest/90 disabled:opacity-45">
                <span className="hidden sm:inline">{copy.send}</span><Send size={16} aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>

        <aside className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <section className="rounded-2xl border border-[#dfc894] bg-[#f4ecd7] p-4 sm:p-5">
            <Scale size={21} aria-hidden="true" />
            <h2 className="mt-2 font-display text-xl font-semibold">{copy.simulator}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink">{copy.simulationHint}</p>
            <button type="button" onClick={openSimulator} className="mt-2 inline-flex min-h-11 items-center gap-2 text-left text-sm font-bold underline-offset-4 hover:underline">
              {copy.openSimulator}<ArrowRight size={16} aria-hidden="true" className="shrink-0" />
            </button>
          </section>
          <section className="rounded-2xl border border-forest/15 bg-white p-4 sm:p-5">
            <h2 className="font-display text-xl font-semibold">{copy.quickLinks}</h2>
            <ul className="mt-2 divide-y divide-forest/12">
              {resourceLinks.map(([path, label, Icon]) => (
                <li key={path}>
                  <Link to={path} className="flex min-h-11 items-center gap-2 rounded text-sm font-semibold hover:bg-cream">
                    <Icon size={16} aria-hidden="true" />{copy[label]}<ArrowUpRight size={14} aria-hidden="true" className="ml-auto" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <p className="flex gap-2 px-1 text-xs leading-relaxed text-ink sm:col-span-2 lg:col-span-1">
            <ShieldCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0" />{copy.note}
          </p>
        </aside>
      </div>
    </div>
  )
}
