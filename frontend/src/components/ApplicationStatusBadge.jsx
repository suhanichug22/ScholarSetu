import { applicationStatus } from '../utils/applicationDisplay.js'

export default function ApplicationStatusBadge({ status }) {
  return (
    <span className="inline-block rounded-full bg-gold/25 px-3 py-1 text-sm font-semibold text-forest">
      {applicationStatus(status)}
    </span>
  )
}
