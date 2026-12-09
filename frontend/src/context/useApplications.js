import { useEffect, useState } from 'react'
import { applicationError, listApplications } from '../services/applications.js'
import { useAuth } from './useAuth.js'
import { useConnectionStatus } from './useLowInternet.js'

export function useApplications(enabled = true) {
  const { user, isCheckingSession, logout } = useAuth()
  const offline = useConnectionStatus() === 'offline'
  const studentId = enabled && !isCheckingSession && user?.role === 'student' ? user.id : null
  const [result, setResult] = useState({})
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!studentId || offline) return
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      try {
        const applications = await listApplications(signal)
        if (!signal.aborted) setResult({ studentId, applications })
      } catch (error) {
        if (signal.aborted) return
        if (error.response?.status === 401) logout()
        else setResult({ studentId, error: applicationError(error, 'Unable to load your applications.') })
      }
    }
    load()
    return () => controller.abort()
  }, [attempt, logout, offline, studentId])

  function retry() {
    setResult({})
    setAttempt((value) => value + 1)
  }

  const matchesStudent = studentId && result.studentId === studentId
  const applications = matchesStudent ? result.applications : undefined
  const error = matchesStudent ? result.error : undefined
  return {
    applications,
    error: offline && studentId && !applications ? 'Reconnect to load your applications.' : error,
    retry,
  }
}
