import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useConnectionStatus } from '../context/useLowInternet.js'
import { scholarships } from '../data/scholarships.js'
import { controlsOfflineScholarships } from '../services/offlineScholarships.js'

export default function PublicScholarshipPage({ children }) {
  const { id } = useParams()
  const offline = useConnectionStatus() === 'offline'
  const knownPage = !id || scholarships.some(scheme => scheme.id === id)

  useEffect(() => {
    if (!offline || !knownPage || !controlsOfflineScholarships()) return
    const url = new URL(window.location.href)
    // A worker may still reach the server even if this tab reports offline.
    // Request the saved public copy explicitly so this transition happens once.
    if (url.searchParams.get('offline') === '1') return
    url.searchParams.set('offline', '1')
    window.location.replace(url.href)
  }, [offline, knownPage])

  return children
}
