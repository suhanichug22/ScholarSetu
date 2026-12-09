import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalizeEmail(email) {
  return email.trim().toLowerCase()
}

function safeUserDetails(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role }
}

export async function signup(req, res) {
  const { name, email, password } = req.body ?? {}

  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Name, email, and password are required and must be text.' })
  }

  const trimmedName = name.trim()
  const normalizedEmail = normalizeEmail(email)

  if (!trimmedName || !emailPattern.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Enter a name and a valid email address.' })
  }

  if (password.length < 8 || bcrypt.truncates(password)) {
    return res.status(400).json({ message: 'Password must contain at least 8 characters and use at most 72 UTF-8 bytes.' })
  }

  try {
    // Wait for the unique email index before accepting registrations.
    await User.init()

    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An account with this email already exists.' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)
    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password: hashedPassword,
      role: 'student',
    })

    return res.status(201).json({
      message: 'Student account created.',
      user: safeUserDetails(user),
    })
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' })
    }

    console.error('Signup failed due to an unexpected server error.')
    return res.status(500).json({ message: 'Unable to create the account. Please try again later.' })
  }
}

export async function login(req, res) {
  const { email, password } = req.body ?? {}

  if (typeof email !== 'string' || typeof password !== 'string' || !password || bcrypt.truncates(password)) {
    return res.status(400).json({ message: 'Email and password are required. Password must use at most 72 UTF-8 bytes.' })
  }

  const normalizedEmail = normalizeEmail(email)

  if (!emailPattern.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Enter a valid email address.' })
  }

  try {
    const user = await User.findOne({ email: normalizedEmail }).select('+password')

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1d' })

    return res.status(200).json({ token, user: safeUserDetails(user) })
  } catch {
    console.error('Login failed due to an unexpected server error.')
    return res.status(500).json({ message: 'Unable to log in. Please try again later.' })
  }
}

export function getMe(req, res) {
  return res.status(200).json({ user: safeUserDetails(req.user) })
}
