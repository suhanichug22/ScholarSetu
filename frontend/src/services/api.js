import axios from 'axios'
import { connectionStatus, isNetworkFailure, reportApiAvailability } from './connectivity.js'

export const sessionTokenKey = 'scholarsetu.token'

export const api = axios.create({
  baseURL: import.meta.env?.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 10000,
})

api.interceptors.request.use(config => {
  if (connectionStatus() === 'offline') {
    throw new axios.AxiosError('Offline', 'SCHOLARSETU_OFFLINE', config)
  }
  return config
})

api.interceptors.response.use(response => {
  reportApiAvailability(true)
  return response
}, error => {
  if (isNetworkFailure(error) || (error.config?.url === '/health' && error.response?.status >= 500)) {
    reportApiAvailability(false)
  } else if (error.response) {
    reportApiAvailability(true)
  }
  return Promise.reject(error)
})

export function authenticatedRequest(signal) {
  return { signal, headers: { Authorization: `Bearer ${sessionStorage.getItem(sessionTokenKey)}` } }
}

export function isUnconfirmedWrite(error) {
  return isNetworkFailure(error) || error.response?.status >= 500
}

export function getApiErrorMessage(error, fallback) {
  if (error.code === 'SCHOLARSETU_OFFLINE') return 'You’re offline. Reconnect and try again.'
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return 'The server took too long to respond. Please try again.'
  }

  if (error.code === 'ERR_NETWORK') {
    return 'Unable to reach ScholarSetu. Check your connection and try again.'
  }

  const message = error.response?.data?.message
  return typeof message === 'string' && message ? message : fallback
}
