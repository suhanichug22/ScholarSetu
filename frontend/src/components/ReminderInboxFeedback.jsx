import { reminderLabel } from '../data/reminders.js'

export default function ReminderInboxFeedback({ language, loading, loadError, readError, refresh, offline }) {
  return (
    <>
      {loading && <p role="status" className="text-sm text-forest">{reminderLabel('loading', language)}</p>}
      {loadError && (
        <div className="flex flex-wrap items-center gap-x-3">
          <p role="alert" className="text-sm text-red-800">{reminderLabel('loadError', language)}</p>
          <button type="button" disabled={offline} onClick={refresh} className="min-h-11 font-semibold underline underline-offset-4 disabled:opacity-60">
            {reminderLabel('retry', language)}
          </button>
        </div>
      )}
      {readError && <p role="alert" className="text-sm text-red-800">{reminderLabel(readError, language)}</p>}
    </>
  )
}
