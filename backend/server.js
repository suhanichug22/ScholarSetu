import { fileURLToPath } from 'node:url'
import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import mongoose from 'mongoose'
import connectDB from './config/db.js'
import adminRoutes from './routes/adminRoutes.js'
import applicationRoutes from './routes/applicationRoutes.js'
import authRoutes from './routes/authRoutes.js'
import documentRoutes from './routes/documentRoutes.js'
import jagoRoutes from './routes/jagoRoutes.js'
import reminderRoutes from './routes/reminderRoutes.js'
import studentProfileRoutes from './routes/studentProfileRoutes.js'

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)), quiet: true })

const jwtSecret = process.env.JWT_SECRET?.trim()

if (!jwtSecret || jwtSecret.length < 32 || jwtSecret === 'replace_with_a_random_jwt_secret') {
  console.error('JWT_SECRET must be configured with at least 32 characters and must not use the example value.')
  process.exit(1)
}

const app = express()
const port = process.env.PORT || 5000

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://[::1]:5173',
  ],
}))
app.use('/api/applications', applicationRoutes)
app.use('/api/jago', jagoRoutes)
app.use('/api/reminders', reminderRoutes)
app.use(express.json())
app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/profile', studentProfileRoutes)
app.use('/api/documents', documentRoutes)

app.get('/api/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1

  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'unavailable',
    message: 'ScholarSetu backend is running',
    database: databaseConnected ? 'connected' : 'disconnected',
  })
})

await connectDB()

app.listen(port, () => {
  console.log(`ScholarSetu backend listening on port ${port}`)
})
