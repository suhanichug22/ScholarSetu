import { useSyncExternalStore } from 'react'
import { jagoLanguageChange, jagoPreferenceKey, readSharedJagoLanguage } from '../utils/jagoConversation.js'

function subscribe(onChange) {
  function onStorage(event) {
    if (event.key === jagoPreferenceKey || event.key === null) onChange()
  }
  window.addEventListener(jagoLanguageChange, onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(jagoLanguageChange, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

export function useReminderLanguage() {
  return useSyncExternalStore(subscribe, readSharedJagoLanguage, () => 'en')
}
