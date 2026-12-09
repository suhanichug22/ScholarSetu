import { ArrowRight, Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useReminderLanguage } from '../context/useReminderLanguage.js'
import { useReminders } from '../context/useReminders.js'
import { jagoLanguageTag } from '../data/jago.js'
import { describeReminder, reminderLabel, unreadReminderLabel } from '../data/reminders.js'
import ReminderInboxFeedback from './ReminderInboxFeedback.jsx'

export default function DashboardReminders() {
  const { inbox, loading, loadError, refresh, offline } = useReminders()
  const language = useReminderLanguage()
  const label = key => reminderLabel(key, language)
  const previews = inbox?.reminders.filter(item => !item.readAt).slice(0, 3) ?? []

  return (
    <section aria-labelledby="dashboard-reminders-title" lang={jagoLanguageTag(language)}
      className="grid gap-3 rounded-xl border border-forest/15 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id="dashboard-reminders-title" className="flex items-center gap-2 font-display text-2xl font-semibold text-forest">
          <Bell size={21} aria-hidden="true" /> {label('title')}
        </h2>
        <Link to="/reminders" className="inline-flex min-h-11 items-center gap-2 font-semibold text-forest underline underline-offset-4">
          {label('view')} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <ReminderInboxFeedback {...{ language, loading, loadError, refresh, offline }} />
      {inbox && <p className="text-sm font-semibold">{unreadReminderLabel(inbox.unreadCount, language)}</p>}
      {previews.length > 0 && (
        <ul className="divide-y divide-forest/10">
          {previews.map(item => {
            const { title, schemes } = describeReminder(item, language)
            return (
              <li key={item.key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm">
                <div>
                  <p className="font-semibold">{title}</p>
                  {schemes && <p>{schemes}</p>}
                </div>
                <span className="font-medium text-forest">{label(item.priority)}</span>
              </li>
            )
          })}
        </ul>
      )}
      {inbox && !previews.length && <p className="text-sm">{label(inbox.reminders.length ? 'emptyUnread' : 'empty')}</p>}
    </section>
  )
}
