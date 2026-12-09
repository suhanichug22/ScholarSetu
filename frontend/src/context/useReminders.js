import { createContext, useContext } from 'react'

export const RemindersContext = createContext(null)

export function useReminders() {
  return useContext(RemindersContext)
}
