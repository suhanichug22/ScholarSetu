import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import User from '../models/User.js'

export async function requireAuth(req, res, next) {
  const authorization = req.get('Authorization') ?? ''
  const bearer = /^Bearer +([^\s,]+)$/i.exec(authorization)

  if (!bearer) {
    return res.status(401).json({ message: 'Authentication required.' })
  }

  let payload
  try {
    payload = jwt.verify(bearer[1], process.env.JWT_SECRET, { algorithms: ['HS256'] })
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' })
  }

  if (typeof payload?.userId !== 'string' || !mongoose.isObjectIdOrHexString(payload.userId)) {
    return res.status(401).json({ message: 'Invalid or expired token.' })
  }

  let user
  try {
    user = await User.findById(payload.userId).select('name email role')
  } catch {
    console.error('Authentication failed due to an unexpected database error.')
    return res.status(500).json({ message: 'Unable to authenticate. Please try again later.' })
  }

  if (!user) {
    return res.status(401).json({ message: 'Invalid or expired token.' })
  }

  req.user = user
  next()
}

// Run after requireAuth, which loads the user's current role from MongoDB.
export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Authentication required.' })
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Administrator access required.' })
  }
  next()
}
