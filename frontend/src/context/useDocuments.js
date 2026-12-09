import { useEffect, useState } from 'react'
import { useAuth } from './useAuth.js'
import { useConnectionStatus } from './useLowInternet.js'
import { getApiErrorMessage } from '../services/api.js'
import { listDocuments } from '../services/documents.js'

export function useDocuments() {
  const { logout } = useAuth()
  const offline = useConnectionStatus() === 'offline'
  const [documents, setDocuments] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  function retry() {
    setError('')
    setAttempt((count) => count + 1)
  }

  useEffect(() => {
    if (offline) return
    const controller = new AbortController()

    async function load() {
      try {
        const items = await listDocuments(controller.signal)
        if (!controller.signal.aborted) {
          setDocuments(items)
          setError('')
        }
      } catch (error) {
        if (controller.signal.aborted) return
        if (error.response?.status === 401) {
          logout()
          return
        }
        setError(getApiErrorMessage(error, 'Unable to load your documents.'))
      }
    }

    load()
    return () => controller.abort()
  }, [attempt, logout, offline])

  return { documents, setDocuments, error: offline && !documents ? 'Reconnect to load your documents.' : error, retry }
}
