import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthProvider.jsx'
import RemindersProvider from './context/RemindersProvider.jsx'
import DataSaverProvider from './context/DataSaverProvider.jsx'
import { registerOfflineScholarships } from './services/offlineScholarships.js'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <DataSaverProvider>
        <AuthProvider>
          <RemindersProvider><App /></RemindersProvider>
        </AuthProvider>
      </DataSaverProvider>
    </BrowserRouter>
  </StrictMode>,
)

registerOfflineScholarships()
