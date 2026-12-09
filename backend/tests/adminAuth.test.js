import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import bcrypt from 'bcryptjs'
import express from 'express'
import mongoose from 'mongoose'
import User from '../models/User.js'
import adminRoutes from '../routes/adminRoutes.js'
import authRoutes from '../routes/authRoutes.js'
import documentRoutes from '../routes/documentRoutes.js'
import studentProfileRoutes from '../routes/studentProfileRoutes.js'

const runMongoTest = process.env.SCHOLARSETU_TEST_LOCAL_MONGO === '1'

test('admin authorization uses the current MongoDB role and public signup cannot grant it', { skip: !runMongoTest }, async () => {
  const dbName = `scholarsetu_test_${randomUUID().replaceAll('-', '')}`
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 })
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = randomUUID()
  const app = express()
  app.use(express.json())
  app.use('/api/auth', authRoutes)
  app.use('/api/admin', adminRoutes)
  app.use('/api/profile', studentProfileRoutes)
  app.use('/api/documents', documentRoutes)
  const server = app.listen(0, '127.0.0.1')

  try {
    await once(server, 'listening')
    const base = `http://127.0.0.1:${server.address().port}/api`
    function request(path, { token, body } = {}) {
      const headers = { 'Content-Type': 'application/json' }
      if (token) headers.Authorization = `Bearer ${token}`
      return fetch(base + path, {
        headers, method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
      })
    }

    async function login(credentials) {
      const response = await request('/auth/login', { body: credentials })
      assert.equal(response.status, 200)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      return response.json()
    }

    const student = { email: 'student@example.test', password: randomUUID() }
    const signup = await request('/auth/signup', { body: { ...student, name: 'Test Student', role: 'admin' } })
    assert.equal(signup.status, 201)
    assert.equal((await signup.json()).user.role, 'student')
    assert.equal((await User.findOne({ email: student.email })).role, 'student')
    const studentSession = await login(student)
    const restored = await request('/auth/me', studentSession)
    assert.equal(restored.status, 200)
    assert.equal(restored.headers.get('cache-control'), 'no-store')

    const admin = { email: 'admin@example.test', password: randomUUID() }
    const adminRecord = await User.create({
      ...admin, name: 'Test Admin', password: await bcrypt.hash(admin.password, 10), role: 'admin',
    })
    const adminSession = await login(admin)

    const allowed = await request('/admin/me', adminSession)
    assert.equal(allowed.status, 200)
    assert.equal(allowed.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await allowed.json(), {
      user: { id: adminRecord.id, name: 'Test Admin', email: admin.email, role: 'admin' },
    })
    assert.equal((await request('/admin/me', studentSession)).status, 403)
    assert.equal((await request('/admin/me')).status, 401)
    for (const path of ['/profile', '/documents']) {
      assert.equal((await request(path, adminSession)).status, 403)
      assert.equal((await request(path, studentSession)).status, 200)
    }

    await User.updateOne({ _id: adminRecord._id }, { role: 'student' })
    assert.equal((await request('/admin/me', adminSession)).status, 403)
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
    try {
      await new Promise((resolve) => server.close(resolve))
      await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  }
})
