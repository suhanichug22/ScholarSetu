import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { useConnectionStatus } from '../context/useLowInternet.js'
import { dashboardPath } from '../utils/dashboardPath.js'

export default function ProtectedRoute({ children, role }) {
  const { user, isCheckingSession, sessionUnavailable, retrySession } = useAuth()
  const offline = useConnectionStatus() === 'offline'

  if (isCheckingSession) {
    return <p role="status" className="px-5 py-8 text-center">Checking your session...</p>
  }

  if (sessionUnavailable) {
    return (
      <div className="mx-auto max-w-lg px-5 py-8 text-center">
        <p role="status">Reconnect to confirm your session and open this page.</p>
        <button type="button" onClick={retrySession} disabled={offline}
          className="mt-3 min-h-11 rounded-md border border-forest/25 px-4 font-semibold disabled:opacity-60">Retry session</button>
      </div>
    )
  }

  if (!user || !['student', 'admin'].includes(user.role)) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={dashboardPath(user.role)} replace />

  return children
}
