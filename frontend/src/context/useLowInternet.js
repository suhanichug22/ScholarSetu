import { createContext, useContext, useSyncExternalStore } from 'react'
import { useReducedMotion } from 'framer-motion'
import { connectionStatus, subscribeToConnection } from '../services/connectivity.js'

export const DataSaverContext = createContext({ dataSaver: false, setDataSaver: () => {} })

export function useDataSaver() {
  return useContext(DataSaverContext)
}

export function useConnectionStatus() {
  return useSyncExternalStore(subscribeToConnection, connectionStatus, () => 'online')
}

export function useDecorativeMotionDisabled() {
  const { dataSaver } = useDataSaver()
  const reduceMotion = useReducedMotion()
  return dataSaver || reduceMotion
}
