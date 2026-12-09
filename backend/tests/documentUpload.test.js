import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile, unlink, access } from 'node:fs/promises'
import test from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Document from '../models/Document.js'
import User from '../models/User.js'
import documentRoutes from '../routes/documentRoutes.js'

const uploads = new URL('../uploads/', import.meta.url)
const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n')
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aPl0AAAAASUVORK5CYII=',
  'base64',
)
const jpg = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAF//9k=',
  'base64',
)

test('authenticated document uploads and failure cleanup', async (t) => {
  const studentId = new mongoose.Types.ObjectId()
  const secret = 'document-upload-test-secret-only'
  const oldSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = secret
  t.after(() => {
    if (oldSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = oldSecret
  })

  let role = 'student'
  let duplicate = false
  let createError
  let saved
  const attemptedFiles = new Set()
  t.mock.method(User, 'findById', () => ({ select: async () => ({ _id: studentId, role }) }))
  t.mock.method(Document, 'init', async () => {})
  t.mock.method(Document, 'exists', async () => duplicate)
  t.mock.method(Document, 'create', async (metadata) => {
    saved = metadata
    attemptedFiles.add(metadata.storedFileName)
    await new Document(metadata).validate()
    if (createError) throw createError
    return { ...metadata, id: 'dummy-id', createdAt: new Date() }
  })
  t.after(async () => {
    for (const name of attemptedFiles) {
      await unlink(new URL(name, uploads)).catch((error) => {
        if (error.code !== 'ENOENT') throw error
      })
    }
  })

  const app = express()
  app.use('/api/documents', documentRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  const token = jwt.sign({ userId: studentId.toString() }, secret, { algorithm: 'HS256' })

  async function upload({ bytes = pdf, name = 'dummy.pdf', type = 'Identity Proof', field = 'documentType',
    authorized = true, includeFile = true, extraField = false } = {}) {
    const body = new FormData()
    body.append(field, type)
    if (includeFile) body.append('file', new Blob([bytes], { type: 'application/octet-stream' }), name)
    if (extraField) body.append('studentId', new mongoose.Types.ObjectId().toString())
    const response = await fetch(`${base}/api/documents/upload`, {
      method: 'POST',
      body,
      headers: authorized ? { Authorization: `Bearer ${token}` } : {},
    })
    return { status: response.status, data: await response.json() }
  }

  assert.equal((await upload({ authorized: false })).status, 401)
  role = 'admin'
  assert.equal((await upload()).status, 403)
  role = 'student'
  assert.equal((await upload({ includeFile: false })).status, 400)
  assert.equal((await upload({ type: 'Unknown' })).status, 400)
  assert.equal((await upload({ field: 'documentType[value]' })).status, 400)
  assert.equal((await upload({ extraField: true })).status, 400)
  assert.equal((await upload({ bytes: Buffer.from('not a PDF') })).status, 415)
  assert.equal((await upload({ bytes: png, name: 'mismatch.jpg' })).status, 415)
  assert.equal((await upload({ bytes: pdf, name: 'unsupported.txt' })).status, 415)
  assert.equal((await upload({ bytes: Buffer.alloc(5 * 1024 * 1024 + 1) })).status, 413)
  assert.equal(attemptedFiles.size, 0)

  for (const [bytes, name, mime] of [
    [pdf, '../dummy.pdf', 'application/pdf'],
    [png, 'dummy.png', 'image/png'],
    [jpg, 'dummy.JPG', 'image/jpeg'],
    [jpg, 'dummy.jpeg', 'image/jpeg'],
    [Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(5 * 1024 * 1024 - 15, 32), Buffer.from('%%EOF\n')]),
      'limit.pdf', 'application/pdf'],
  ]) {
    const { status, data } = await upload({ bytes, name })
    assert.equal(status, 201, JSON.stringify(data))
    assert.equal(data.document.mimeType, mime)
    assert.equal(data.document.verificationStatus, 'pending')
    assert.equal(data.document.fileSize, bytes.length)
    assert.equal(data.document.storedFileName, undefined)
    assert.equal(data.document.studentId, undefined)
    assert.equal(saved.studentId, studentId)
    assert.match(saved.storedFileName, /^[\da-f-]{36}\.(pdf|png|jpg)$/)
    assert.deepEqual(await readFile(new URL(saved.storedFileName, uploads)), bytes)
  }
  assert.equal(attemptedFiles.size, 5)
  const privateFile = await fetch(`${base}/uploads/${saved.storedFileName}`)
  assert.equal(privateFile.status, 404)
  await privateFile.text()

  duplicate = true
  const existing = await upload()
  assert.equal(existing.status, 409)
  assert.match(existing.data.message, /already have/)
  assert.equal(attemptedFiles.size, 5)
  duplicate = false
  createError = Object.assign(new Error('duplicate'), { code: 11000 })
  assert.equal((await upload()).status, 409)
  await assert.rejects(access(new URL(saved.storedFileName, uploads)), { code: 'ENOENT' })
  createError = new Error('simulated database failure')
  assert.equal((await upload()).status, 500)
  await assert.rejects(access(new URL(saved.storedFileName, uploads)), { code: 'ENOENT' })
})
