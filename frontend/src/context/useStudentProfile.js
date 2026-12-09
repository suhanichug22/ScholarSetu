import { useEffect, useState } from 'react'
import { getApiErrorMessage } from '../services/api.js'
import { loadStudentProfile } from '../services/studentProfile.js'
import { useAuth } from './useAuth.js'
import { useConnectionStatus } from './useLowInternet.js'

export function useStudentProfile() {
  const { logout } = useAuth()
  const offline = useConnectionStatus() === 'offline'
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  function retry() {
    setError('')
    setAttempt((count) => count + 1)
  }

  useEffect(() => {
    if (offline) return
    const controller = new AbortController()

    async function loadProfile() {
      try {
        const result = await loadStudentProfile(controller.signal)
        if (!controller.signal.aborted) {
          setData(result)
          setError('')
        }
      } catch (error) {
        if (controller.signal.aborted) return
        if (error.response?.status === 401) {
          logout()
          return
        }
        setError(getApiErrorMessage(error, 'Unable to load your profile. Please try again.'))
      }
    }

    loadProfile()
    return () => controller.abort()
  }, [attempt, logout, offline])

  return { data, error: offline && !data ? 'Reconnect to load your profile.' : error, retry }
}
