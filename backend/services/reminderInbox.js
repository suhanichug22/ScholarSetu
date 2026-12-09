import { randomUUID } from 'node:crypto'
import ReminderInbox from '../models/ReminderInbox.js'
import { draftInactivityDays } from './draftInactivity.js'
import { deriveReminders, loadReminderEvidence } from './reminderCandidates.js'

const priorityOrder = { high: 0, medium: 1, low: 2 }

export function reconcileReminders(previous, candidates, now) {
  const existing = new Map(previous.map(item => [item.key, item]))
  return candidates.map(candidate => {
    const old = existing.get(candidate.key)
    const hasNewAction = !old || candidate.attention.some(value => !old.attention.includes(value))
    return {
      ...candidate,
      revision: hasNewAction ? randomUUID() : old.revision,
      readAt: hasNewAction ? null : old.readAt,
      createdAt: hasNewAction ? now : old.createdAt,
    }
  })
}

function publicReminder({ attention, ...item }) {
  return item
}

function inboxResponse(reminders) {
  return {
    unreadCount: reminders.filter(item => !item.readAt).length,
    reminders: [...reminders].sort((first, second) =>
      priorityOrder[first.priority] - priorityOrder[second.priority] ||
      Number(Boolean(first.readAt)) - Number(Boolean(second.readAt)) ||
      second.createdAt - first.createdAt || first.key.localeCompare(second.key)).map(publicReminder),
  }
}

export async function refreshReminderInbox(studentId, readChange) {
  const inactivityDays = draftInactivityDays()
  if (inactivityDays === null) throw new Error('Invalid draft inactivity configuration')

  for (let attempt = 0; attempt < 8; attempt++) {
    // Read the inbox version before the evidence. A CAS retry reloads both.
    const inbox = await ReminderInbox.findById(studentId).lean()
    const evidence = await loadReminderEvidence(studentId)
    const now = new Date()
    const candidates = deriveReminders(evidence, { now, inactivityDays })
    const previous = inbox?.reminders ?? []
    const reminders = reconcileReminders(previous, candidates, now)
    let outcome = 'ok'
    if (readChange) {
      const item = reminders.find(reminder => reminder.key === readChange.key)
      if (!item) outcome = 'missing'
      else if (item.revision !== readChange.revision) outcome = 'stale'
      else item.readAt = readChange.read ? (item.readAt ?? now) : null
    }

    if (JSON.stringify(previous) !== JSON.stringify(reminders)) {
      if (inbox) {
        const write = await ReminderInbox.updateOne({ _id: studentId, version: inbox.version },
          { $set: { reminders }, $inc: { version: 1 } })
        if (!write.matchedCount) continue
      } else {
        try {
          await ReminderInbox.create({ _id: studentId, version: 1, reminders })
        } catch (error) {
          if (error.code === 11000) continue
          throw error
        }
      }
    }
    return { outcome, ...inboxResponse(reminders) }
  }

  return { outcome: 'busy' }
}
