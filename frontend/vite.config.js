import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { offlineCatalogPlugin } from './offline/catalog.js'

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineCatalogPlugin()],
  server: {
    fs: {
      allow: [
        fileURLToPath(new URL('.', import.meta.url)),
        fileURLToPath(new URL('../backend/eligibility/', import.meta.url)),
        fileURLToPath(new URL('../backend/config/applicationCycles.js', import.meta.url)),
      ],
    },
  },
})
