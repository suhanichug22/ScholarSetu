import { api, authenticatedRequest } from './api.js'

export async function askJago(message, language, signal) {
  const { data } = await api.post('/jago/query', { message, language }, authenticatedRequest(signal))
  return data
}

export async function simulateJago(assumptions, language, signal) {
  const { data } = await api.post('/jago/simulate', { ...assumptions, language }, {
    ...authenticatedRequest(signal),
    // A missing saved profile is a structured assistant response.
    validateStatus: (status) => status === 200 || status === 409,
  })
  return data
}
