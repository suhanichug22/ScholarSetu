const workerPath = '/scholarship-worker.js'

export function controlsOfflineScholarships() {
  const scriptUrl = navigator.serviceWorker?.controller?.scriptURL
  return Boolean(scriptUrl && new URL(scriptUrl).pathname === workerPath)
}

export async function registerOfflineScholarships() {
  if (!import.meta.env?.PROD || !window.isSecureContext || !navigator.serviceWorker) return

  try {
    const registration = await navigator.serviceWorker.register(workerPath, { updateViaCache: 'none' })
    window.addEventListener('online', () => {
      registration.update().catch(() => {
        // Keep the current catalog when an update cannot be downloaded.
      })
    })
  } catch {
    // Online scholarship browsing works when the worker cannot install.
  }
}
