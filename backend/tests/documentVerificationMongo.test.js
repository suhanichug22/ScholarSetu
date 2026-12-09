import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Document from '../models/Document.js'
import StudentProfile from '../models/StudentProfile.js'
import User from '../models/User.js'
import documentRoutes from '../routes/documentRoutes.js'
import { readDocumentFile, removeDocumentFile } from '../services/documentStorage.js'

const runMongoTest = process.env.SCHOLARSETU_TEST_LOCAL_MONGO === '1'

test('verification, replacement, and deletion persist in MongoDB', { skip: !runMongoTest }, async (t) => {
  const dbName = `scholarsetu_test_${randomUUID().replaceAll('-', '')}`
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 })
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })

  const student = await User.create({
    name: 'Demo Student', email: 'student@example.test', password: 'unused-test-value',
  })
  await StudentProfile.create({ user: student._id, dateOfBirth: '2005-01-15' })

  const secret = randomUUID()
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = secret
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const token = jwt.sign({ userId: String(student._id) }, secret)
  const app = express()
  app.use(express.json())
  app.use('/api/documents', documentRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/api/documents`
  const files = new Set()
  t.after(async () => {
    for (const file of files) await removeDocumentFile(file)
  })

  function request(path, method, body, headers) {
    return fetch(base + path, {
      method, body, headers: { Authorization: `Bearer ${token}`, ...headers },
    })
  }

  function pdfForm(label) {
    const form = new FormData()
    form.append('file', new Blob([`%PDF-1.4\n${label}\n%%EOF\n`]), `${label}.pdf`)
    return form
  }

  const original = pdfForm('original')
  original.append('documentType', 'ST Certificate')
  const upload = await request('/upload', 'POST', original)
  assert.equal(upload.status, 201)
  const { document: { id } } = await upload.json()
  const originalKey = (await Document.findById(id)).storedFileName
  files.add(originalKey)

  const verification = await request(`/${id}/verify`, 'POST', JSON.stringify({
    certificateId: 'DEMO-ST-001',
  }), { 'Content-Type': 'application/json' })
  assert.equal(verification.status, 200)
  const verified = await Document.findById(id)
  assert.equal(verified.verificationStatus, 'verified')
  assert.equal(verified.verificationMethod, 'simulated_certificate_lookup')
  assert.match(verified.verificationRemarks, /^Simulation only\./)
  assert.ok(verified.verificationTimestamp instanceof Date)

  const replacement = await request(`/${id}`, 'PUT', pdfForm('replacement'))
  assert.equal(replacement.status, 200)
  const replaced = await Document.findById(id)
  files.add(replaced.storedFileName)
  assert.equal(replaced.verificationStatus, 'pending')
  assert.equal(replaced.verificationMethod, undefined)
  assert.equal(replaced.verificationRemarks, undefined)
  assert.equal(replaced.verificationTimestamp, undefined)
  assert.notEqual(replaced.storedFileName, originalKey)
  await assert.rejects(readDocumentFile(originalKey), { code: 'ENOENT' })
  assert.match((await readDocumentFile(replaced.storedFileName)).toString(), /replacement/)

  assert.equal((await request(`/${id}`, 'DELETE')).status, 204)
  assert.equal(await Document.findById(id), null)
  assert.equal(await Document.countDocuments({ studentId: student._id }), 0)
  await assert.rejects(readDocumentFile(replaced.storedFileName), { code: 'ENOENT' })
})
