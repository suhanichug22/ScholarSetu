import { WifiOff } from 'lucide-react'
import { useState } from 'react'
import { useConnectionStatus } from '../context/useLowInternet.js'
import { api } from '../services/api.js'

export default function ConnectivityBanner() {
  const status = useConnectionStatus()
  const [checking, setChecking] = useState(false)

  async function checkConnection() {
    setChecking(true)
    try {
      await api.get('/health')
    } catch {
      // The API client keeps the connection status current.
    } finally {
      setChecking(false)
    }
  }

  return (
    <div role="status" aria-live="polite">
      {status !== 'online' && (
        <div className="border-b border-gold/60 bg-gold/25 text-forest">
          <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2 text-sm sm:px-8">
            <p className="flex items-start gap-2">
              <WifiOff size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{status === 'offline'
                ? 'You’re offline. Reconnect before saving, uploading, or submitting.'
                : 'ScholarSetu isn’t responding. Check your connection and try again.'}</span>
            </p>
            {status === 'unreachable' && (
              <button type="button" disabled={checking} onClick={checkConnection}
                className="min-h-11 font-semibold underline underline-offset-4 disabled:opacity-60">
                {checking ? 'Checking…' : 'Check connection'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
