import { api, authenticatedRequest } from './api.js'

export const reminderEvidenceChange = 'scholarsetu:reminder-evidence-change'

export function notifyReminderEvidenceChange() {
  globalThis.window?.dispatchEvent(new Event(reminderEvidenceChange))
}

export async function loadReminders(signal) {
  const { data } = await api.get('/reminders', authenticatedRequest(signal))
  return data
}

export async function markReminderRead({ key, revision }, signal) {
  const { data } = await api.patch('/reminders/' + encodeURIComponent(key),
    { read: true, revision }, authenticatedRequest(signal))
  return data
}
