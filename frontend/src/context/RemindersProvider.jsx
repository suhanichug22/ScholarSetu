import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { loadReminders, markReminderRead, reminderEvidenceChange } from '../services/reminders.js'
import { useAuth } from './useAuth.js'
import { useConnectionStatus, useDataSaver } from './useLowInternet.js'
import { connectionStatus } from '../services/connectivity.js'
import { RemindersContext } from './useReminders.js'

function StudentReminders({ children }) {
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const { dataSaver } = useDataSaver()
  const offline = useConnectionStatus() === 'offline'
  const refreshPath = dataSaver && !['/reminders', '/dashboard'].includes(pathname) ? '' : pathname
  const [inbox, setInbox] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [readError, setReadError] = useState(null)
  const [pendingKey, setPendingKey] = useState(null)
  const request = useRef(null)
  const mutation = useRef(null)
  const refreshPending = useRef(false)

  const refresh = useCallback(async () => {
    if (connectionStatus() === 'offline') return
    if (mutation.current) {
      refreshPending.current = true
      return
    }
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setLoadError(false)
    try {
      const data = await loadReminders(controller.signal)
      if (!controller.signal.aborted) setInbox(data)
    } catch (error) {
      if (controller.signal.aborted) return
      if (error.response?.status === 401) logout()
      else setLoadError(true)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [logout])

  useEffect(() => {
    const scheduled = window.setTimeout(refresh, 0)
    return () => window.clearTimeout(scheduled)
  }, [refreshPath, offline, refresh])

  useEffect(() => {
    window.addEventListener(reminderEvidenceChange, refresh)
    return () => {
      window.removeEventListener(reminderEvidenceChange, refresh)
      request.current?.abort()
      mutation.current?.abort()
    }
  }, [refresh])

  useEffect(() => {
    if (dataSaver) return
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [dataSaver, refresh])

  async function markRead(reminder) {
    if (mutation.current || connectionStatus() === 'offline') return
    request.current?.abort()
    setLoading(false)
    setPendingKey(reminder.key)
    setReadError(null)
    const controller = new AbortController()
    mutation.current = controller
    try {
      const data = await markReminderRead(reminder, controller.signal)
      if (!controller.signal.aborted) {
        setInbox(data)
        setLoadError(false)
      }
    } catch (error) {
      if (controller.signal.aborted) return
      const status = error.response?.status
      if (status === 401) logout()
      else if (status === 404 || status === 409) {
        setReadError('changed')
        refreshPending.current = true
      } else setReadError('readError')
    } finally {
      mutation.current = null
      if (!controller.signal.aborted) {
        setPendingKey(null)
        if (refreshPending.current) {
          refreshPending.current = false
          refresh()
        }
      }
    }
  }

  return (
    <RemindersContext.Provider value={{
      inbox, loading: loading && !offline, loadError: loadError || (offline && !inbox),
      offline, readError, pendingKey, refresh, markRead,
    }}>
      {children}
    </RemindersContext.Provider>
  )
}

export default function RemindersProvider({ children }) {
  const { user } = useAuth()
  return user?.role === 'student' ? <StudentReminders key={user.id}>{children}</StudentReminders> : children
}
