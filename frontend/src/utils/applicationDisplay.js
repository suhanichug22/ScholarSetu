const labels = {
  draft: 'Draft', submitted: 'Submitted', under_review: 'Under Review',
  approved: 'Demo Approved', rejected: 'Demo Rejected', withdrawn: 'Withdrawn',
}
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })

export function applicationStatus(status) {
  return labels[status] ?? 'Status unavailable'
}

export function applicationDate(value) {
  const date = value ? new Date(value) : null
  return date && Number.isFinite(date.valueOf()) ? `${dateFormat.format(date)} IST` : '—'
}
