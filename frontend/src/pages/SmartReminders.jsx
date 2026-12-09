import { ArrowRight, Bell, Check } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ReminderInboxFeedback from '../components/ReminderInboxFeedback.jsx'
import { useReminderLanguage } from '../context/useReminderLanguage.js'
import { useReminders } from '../context/useReminders.js'
import { jagoLanguageTag } from '../data/jago.js'
import { describeReminder, reminderLabel, unreadReminderLabel } from '../data/reminders.js'
import { storeJagoLanguage } from '../utils/jagoConversation.js'

const priorityStyles = {
  high: 'bg-red-50 text-red-900',
  medium: 'bg-gold/25 text-forest',
  low: 'bg-forest/8 text-forest',
}

function ReminderCard({ item, language, markRead, pendingKey, offline }) {
  const content = describeReminder(item, language)
  const label = key => reminderLabel(key, language)
  const unread = !item.readAt

  return (
    <article className={`h-full rounded-xl border bg-white p-5 sm:p-6 ${unread ? 'border-l-4 border-forest/35 border-l-forest' : 'border-forest/15'}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        {content.category && <span className="font-semibold text-forest">{content.category}</span>}
        <span className={`rounded-full px-2.5 py-1 font-semibold ${priorityStyles[item.priority] ?? priorityStyles.low}`}>
          {label(item.priority)}
        </span>
        {unread && <span className="font-semibold text-forest">{label('unread')}</span>}
      </div>
      <h2 className="mt-3 font-display text-2xl font-semibold text-forest">{content.title}</h2>
      {content.schemes && <p className="mt-1 font-medium">{content.schemes}</p>}
      {content.lines.length > 0 && <p className="mt-2 text-sm leading-relaxed [overflow-wrap:anywhere]">{content.lines.join(' · ')}</p>}
      {content.remarks && (
        <blockquote className="mt-3 border-l-2 border-forest/20 pl-3 text-sm">
          <span className="font-semibold">{label('remarks')}</span>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{content.remarks}</p>
        </blockquote>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-4">
        {content.actionLink && (
          <Link to={content.actionLink} className="inline-flex min-h-11 items-center gap-2 font-semibold text-forest underline underline-offset-4">
            {content.actionLabel} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
        {unread && (
          <button type="button" onClick={() => markRead(item)} disabled={offline || pendingKey !== null}
            className="inline-flex min-h-11 items-center gap-2 font-medium text-forest underline-offset-4 hover:underline disabled:opacity-60">
            <Check size={16} aria-hidden="true" /> {label(pendingKey === item.key ? 'saving' : 'markRead')}
          </button>
        )}
      </div>
    </article>
  )
}

export default function SmartReminders() {
  const [unreadOnly, setUnreadOnly] = useState(false)
  const { inbox, loading, loadError, readError, refresh, markRead, pendingKey, offline } = useReminders()
  const language = useReminderLanguage()
  const label = key => reminderLabel(key, language)
  const shown = inbox?.reminders.filter(item => !unreadOnly || !item.readAt) ?? []

  return (
    <section aria-labelledby="smart-reminders-title" lang={jagoLanguageTag(language)}
      className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-5 px-4 py-7 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-start justify-between gap-5 rounded-2xl bg-forest p-5 text-cream sm:p-8">
        <div>
          <Bell size={23} className="text-gold" aria-hidden="true" />
          <h1 id="smart-reminders-title" className="mt-2 font-display text-4xl font-semibold sm:text-5xl">{label('title')}</h1>
          {inbox && <p role="status" className="mt-3 font-medium text-gold">{unreadReminderLabel(inbox.unreadCount, language)}</p>}
        </div>
        <label className="grid gap-1 text-sm font-medium">
          {label('language')}
          <select value={language} onChange={event => storeJagoLanguage(event.target.value)}
            className="min-h-11 rounded-md border border-cream/35 bg-forest px-3 text-cream">
            <option value="en" lang="en">English</option>
            <option value="hi" lang="hi">हिन्दी</option>
            <option value="hinglish" lang="hi-Latn">Hinglish</option>
          </select>
        </label>
      </header>
      <div className="flex flex-wrap gap-2">
        {[[false, 'all'], [true, 'unread']].map(([filter, name]) => (
          <button type="button" key={name} aria-pressed={unreadOnly === filter} onClick={() => setUnreadOnly(filter)}
            className="min-h-11 rounded-md border border-forest/20 px-5 font-semibold text-forest aria-pressed:bg-forest aria-pressed:text-white">
            {label(name)}
          </button>
        ))}
      </div>
      <ReminderInboxFeedback {...{ language, loading, loadError, readError, refresh, offline }} />
      {inbox && (shown.length > 0 ? (
        <ul className="grid gap-3">
          {shown.map(item => <li key={item.key}><ReminderCard {...{ item, language, markRead, pendingKey, offline }} /></li>)}
        </ul>
      ) : (
        <p className="rounded-xl border border-forest/15 bg-white p-5">{label(unreadOnly ? 'emptyUnread' : 'empty')}</p>
      ))}
    </section>
  )
}
