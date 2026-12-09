export function draftInactivityDays(override) {
  const value = override ?? process.env.JAGO_DRAFT_INACTIVITY_DAYS ?? '30'
  const days = Number(value)
  return Number.isSafeInteger(days) && String(days) === value && days >= 1 && days <= 365 ? days : null
}

export function draftInactivityCutoff(now, days) {
  return new Date(now.getTime() - days * 86_400_000)
}

export function inactiveDraftActivity(application, cutoff) {
  const lastActivityAt = application?.updatedAt ?? application?.createdAt
  return application?.status === 'draft' && lastActivityAt instanceof Date && lastActivityAt <= cutoff
    ? lastActivityAt : null
}
