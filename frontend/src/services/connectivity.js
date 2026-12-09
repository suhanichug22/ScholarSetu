const listeners = new Set()
let apiUnavailable = false

export function connectionStatus() {
  if (globalThis.navigator?.onLine === false) return 'offline'
  return apiUnavailable ? 'unreachable' : 'online'
}

function notifyListeners() {
  for (const listener of listeners) listener()
}

function browserConnectionChanged() {
  apiUnavailable = false
  notifyListeners()
}

export function subscribeToConnection(listener) {
  if (listeners.size === 0) {
    window.addEventListener('online', browserConnectionChanged)
    window.addEventListener('offline', browserConnectionChanged)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      window.removeEventListener('online', browserConnectionChanged)
      window.removeEventListener('offline', browserConnectionChanged)
    }
  }
}

export function isNetworkFailure(error) {
  return !error.response && ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error.code)
}

export function reportApiAvailability(available) {
  if (apiUnavailable === !available) return
  apiUnavailable = !available
  notifyListeners()
}
