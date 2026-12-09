import { useCallback, useEffect, useRef, useState } from 'react'
import { api, sessionTokenKey as tokenKey } from '../services/api.js'
import { AuthContext } from './useAuth.js'
import { useConnectionStatus } from './useLowInternet.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [needsRestore, setNeedsRestore] = useState(
    () => Boolean(sessionStorage.getItem(tokenKey)),
  )
  const [sessionError, setSessionError] = useState(false)
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const offline = useConnectionStatus() === 'offline'
  const sessionRequest = useRef(null)

  useEffect(() => {
    const token = sessionStorage.getItem(tokenKey)
    if (!needsRestore || !token || offline) return

    const controller = new AbortController()
    sessionRequest.current = controller

    async function restoreSession() {
      try {
        const { data } = await api.get('/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (!controller.signal.aborted) {
          setUser(data.user)
          setNeedsRestore(false)
          setSessionError(false)
        }
      } catch (error) {
        if (controller.signal.aborted) return

        if (error.response?.status === 401) {
          sessionStorage.removeItem(tokenKey)
          setNeedsRestore(false)
          setSessionError(false)
        } else {
          setSessionError(true)
        }
      }
    }

    restoreSession()
    return () => controller.abort()
  }, [needsRestore, offline, restoreAttempt])

  function retrySession() {
    setSessionError(false)
    setRestoreAttempt(attempt => attempt + 1)
  }

  async function login(credentials) {
    const { data } = await api.post('/auth/login', credentials)
    sessionRequest.current?.abort()
    sessionStorage.setItem(tokenKey, data.token)
    setUser(data.user)
    setNeedsRestore(false)
    setSessionError(false)
    return { user: data.user, message: data.message }
  }

  const logout = useCallback(() => {
    sessionRequest.current?.abort()
    sessionStorage.removeItem(tokenKey)
    setUser(null)
    setNeedsRestore(false)
    setSessionError(false)
  }, [])

  return (
    <AuthContext.Provider value={{
      user, isCheckingSession: needsRestore && !sessionError && !offline,
      sessionUnavailable: needsRestore && (sessionError || offline), retrySession, login, logout,
    }}>
      {children}
    </AuthContext.Provider>
  )
}
