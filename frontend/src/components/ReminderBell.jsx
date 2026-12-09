import { Bell } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { useReminderLanguage } from '../context/useReminderLanguage.js'
import { useReminders } from '../context/useReminders.js'
import { jagoLanguageTag } from '../data/jago.js'
import { reminderLabel, unreadReminderLabel } from '../data/reminders.js'

export default function ReminderBell({ onNavigate }) {
  const { user, isCheckingSession } = useAuth()
  const reminders = useReminders()
  const language = useReminderLanguage()
  if (isCheckingSession || user?.role !== 'student') return null

  const count = reminders?.inbox?.unreadCount
  const title = reminderLabel('title', language)
  const label = count === undefined ? title : title + ' · ' + unreadReminderLabel(count, language)
  return (
    <NavLink to="/reminders" onClick={onNavigate} aria-label={label} title={label} lang={jagoLanguageTag(language)}
      className="relative grid size-11 shrink-0 place-items-center rounded-md border border-forest/20 text-forest hover:bg-forest/5 aria-[current=page]:bg-forest/10">
      <Bell size={21} strokeWidth={1.8} aria-hidden="true" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border border-cream bg-forest px-1 text-[0.65rem] font-bold text-white">
          {count > 99 ? '99+' : new Intl.NumberFormat(jagoLanguageTag(language)).format(count)}
        </span>
      )}
    </NavLink>
  )
}
