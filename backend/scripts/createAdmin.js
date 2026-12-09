import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import connectDB from '../config/db.js'
import User from '../models/User.js'

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true })

const name = process.env.ADMIN_NAME?.trim()
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD
delete process.env.ADMIN_PASSWORD

if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Set ADMIN_NAME and ADMIN_EMAIL to a name and a valid email address.')
  process.exit(1)
}

if (!password || password.length < 12 || bcrypt.truncates(password)) {
  console.error('Set ADMIN_PASSWORD to at least 12 characters and at most 72 UTF-8 bytes.')
  process.exit(1)
}

try {
  await connectDB()
  // The unique index also protects against concurrent provisioning attempts.
  await User.init()
  if (await User.exists({ email })) {
    console.error('An account with that email already exists.')
    process.exitCode = 1
  } else {
    await User.create({ name, email, password: await bcrypt.hash(password, 10), role: 'admin' })
    console.log('Admin account created.')
  }
} catch (error) {
  console.error(error?.code === 11000
    ? 'An account with that email already exists.'
    : 'Unable to create the admin account.')
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
