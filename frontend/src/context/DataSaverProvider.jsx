import { useState } from 'react'
import { DataSaverContext } from './useLowInternet.js'

const preferenceKey = 'scholarsetu.dataSaver'
const fontStylesheet = 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;1,400&display=swap'

function readPreference() {
  try {
    return localStorage.getItem(preferenceKey) === 'true'
  } catch {
    return false
  }
}

export default function DataSaverProvider({ children }) {
  const [dataSaver, setPreference] = useState(readPreference)

  function setDataSaver(enabled) {
    setPreference(enabled)
    try {
      localStorage.setItem(preferenceKey, String(enabled))
    } catch {
      // The preference still works for this tab.
    }
  }

  return (
    <DataSaverContext.Provider value={{ dataSaver, setDataSaver }}>
      <div data-data-saver={dataSaver ? 'true' : undefined} className="contents">
        {!dataSaver && <link rel="stylesheet" href={fontStylesheet} />}
        {children}
      </div>
    </DataSaverContext.Provider>
  )
}
