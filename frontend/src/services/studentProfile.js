import { api, sessionTokenKey } from './api.js'
import { notifyReminderEvidenceChange } from './reminders.js'

function profileRequestConfig(signal) {
  return {
    headers: { Authorization: `Bearer ${sessionStorage.getItem(sessionTokenKey)}` },
    signal,
  }
}

export async function loadStudentProfile(signal) {
  const { data } = await api.get('/profile', profileRequestConfig(signal))
  return data
}

export async function saveStudentProfile(details, signal) {
  const { data } = await api.put('/profile', details, profileRequestConfig(signal))
  notifyReminderEvidenceChange()
  return data
}
