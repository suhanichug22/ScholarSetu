import assert from 'node:assert/strict'
import { once } from 'node:events'
import { access, readFile, unlink } from 'node:fs/promises'
import test from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Document from '../models/Document.js'
import User from '../models/User.js'
import StudentProfile from '../models/StudentProfile.js'
import documentRoutes from '../routes/documentRoutes.js'
import { storeDocumentFile } from '../services/documentStorage.js'

const uploads = new URL('../uploads/', import.meta.url)
const original = Buffer.from('%PDF-1.4\nDummy original\n%%EOF\n')
const replacement = Buffer.from('%PDF-1.4\nDummy replacement\n%%EOF\n')

test('document management protects ownership and preserves files on failed writes', async (t) => {
  const owner = new mongoose.Types.ObjectId()
  const stranger = new mongoose.Types.ObjectId()
  const id = new mongoose.Types.ObjectId()
  const secret = 'document-management-test-secret'
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = secret
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })

  const originalName = await storeDocumentFile(original, '.pdf')
  const storedFiles = new Set([originalName])
  t.after(async () => {
    for (const name of storedFiles) {
      await unlink(new URL(name, uploads)).catch((error) => {
        if (error.code !== 'ENOENT') throw error
      })
    }
  })

  let row = {
    id: String(id), _id: id, studentId: owner, documentType: 'Identity Proof',
    originalName: 'dummy.pdf', storedFileName: originalName, mimeType: 'application/pdf',
    fileSize: original.length, verificationStatus: 'verified', verificationRemarks: 'Dummy remarks',
  }
  let failure = ''
  let studentName = '  DEMO  Student '
  let dateOfBirth = '2005-01-15'
  function lookup(filter) {
    if (!row || String(filter.studentId) !== String(row.studentId)) return null
    if (filter._id && String(filter._id) !== row.id) return null
    if (filter.storedFileName && filter.storedFileName !== row.storedFileName) return null
    return { ...row }
  }
  t.mock.method(User, 'findById', (userId) => ({
    select: async () => ({ _id: userId, role: 'student', name: studentName }),
  }))
  t.mock.method(StudentProfile, 'findOne', ({ user }) => ({
    select: async () => {
      assert.equal(String(user), String(owner))
      return { dateOfBirth }
    },
  }))
  t.mock.method(Document, 'find', (filter) => ({
    sort: async () => {
      if (failure === 'list') throw new Error('Dummy DB failure')
      const match = lookup(filter)
      return match ? [match] : []
    },
  }))
  t.mock.method(Document, 'findOne', async (filter) => lookup(filter))
  t.mock.method(Document, 'findOneAndUpdate', async (filter, update) => {
    if (update.$set.storedFileName) storedFiles.add(update.$set.storedFileName)
    if (failure === 'replace') throw new Error('Dummy DB failure')
    if (failure === 'conflict' || !lookup(filter)) return null
    row = { ...row, ...update.$set }
    if (update.$unset) {
      for (const field of Object.keys(update.$unset)) delete row[field]
    }
    return { ...row }
  })
  t.mock.method(Document, 'findOneAndDelete', async (filter) => {
    if (failure === 'delete') throw new Error('Dummy DB failure')
    const match = lookup(filter)
    if (match) row = null
    return match
  })

  const app = express()
  app.use(express.json())
  app.use('/api/documents', documentRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/api/documents`
  const sign = (userId) => jwt.sign({ userId: String(userId) }, secret, { algorithm: 'HS256' })
  const ownerToken = sign(owner)
  const strangerToken = sign(stranger)

  function request(path = '', { method = 'GET', token = ownerToken, ...options } = {}) {
    return fetch(base + path, {
      ...options, method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
    })
  }
  function put(bytes = replacement, token = ownerToken, extraField = false, includeFile = true) {
    const body = new FormData()
    if (includeFile) body.append('file', new Blob([bytes]), 'replacement.pdf')
    if (extraField) body.append('studentId', String(stranger))
    return request(`/${id}`, { method: 'PUT', token, body })
  }
  const filePath = `/${id}/file`
  function verify(body, token = ownerToken, documentId = id) {
    return request(`/${documentId}/verify`, {
      method: 'POST', token, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
    })
  }
  async function expectVerification(body, status, remarks) {
    const response = await verify(body)
    assert.equal(response.status, 200)
    const { document } = await response.json()
    assert.equal(document.verificationStatus, status)
    assert.match(document.verificationRemarks, remarks)
    assert.match(document.verificationRemarks, /^Simulation only\./)
    assert.equal(document.verificationMethod, 'simulated_certificate_lookup')
    assert.ok(Number.isFinite(Date.parse(document.verificationTimestamp)))
    assert.equal(row.verificationStatus, status)
  }

  for (const [path, method] of [['', 'GET'], [filePath, 'GET'], [`/${id}`, 'PUT'], [`/${id}`, 'DELETE']]) {
    assert.equal((await request(path, { method, token: null })).status, 401)
  }
  const listing = await (await request()).json()
  assert.equal(listing.documents[0].id, String(id))
  assert.equal(listing.documents[0].storedFileName, undefined)
  assert.equal(listing.documents[0].studentId, undefined)
  assert.deepEqual(await (await request('', { token: strangerToken })).json(), { documents: [] })
  assert.equal((await request(filePath, { token: strangerToken })).status, 404)
  assert.equal((await put(replacement, strangerToken)).status, 404)
  assert.equal((await request(`/${id}`, { method: 'DELETE', token: strangerToken })).status, 404)
  for (const [path, method] of [['/bad/file', 'GET'], ['/bad', 'PUT'], ['/bad', 'DELETE']]) {
    assert.equal((await request(path, { method })).status, 400)
  }

  const download = await request(filePath)
  assert.equal(download.status, 200)
  assert.equal(download.headers.get('cache-control'), 'no-store')
  assert.equal(download.headers.get('x-content-type-options'), 'nosniff')
  assert.match(download.headers.get('content-disposition'), /^attachment;.*dummy\.pdf/)
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), original)
  const inline = await request(filePath + '?view=inline')
  assert.match(inline.headers.get('content-disposition'), /^inline/)
  assert.match(inline.headers.get('content-security-policy'), /^sandbox/)
  await inline.arrayBuffer()

  assert.equal((await put(replacement, ownerToken, false, false)).status, 400)
  assert.equal((await put(replacement, ownerToken, true)).status, 400)
  assert.equal((await put(Buffer.from('fake PDF'))).status, 415)
  assert.equal((await put(Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413)
  for (const [operation, status] of [['replace', 500], ['conflict', 409]]) {
    failure = operation
    assert.equal((await put()).status, status)
    assert.equal(row.storedFileName, originalName)
    assert.deepEqual(await readFile(new URL(originalName, uploads)), original)
    for (const name of storedFiles) {
      if (name !== originalName) await assert.rejects(access(new URL(name, uploads)), { code: 'ENOENT' })
    }
  }
  failure = 'list'
  assert.equal((await request()).status, 500)
  failure = ''

  assert.equal((await verify({}, null)).status, 401)
  assert.equal((await verify({}, 'invalid-token')).status, 401)
  assert.equal((await verify({}, strangerToken)).status, 404)
  assert.equal((await verify({}, ownerToken, 'bad')).status, 400)
  assert.equal((await verify({ verificationStatus: 'verified' })).status, 400)
  assert.equal((await verify({ certificateId: 1 })).status, 400)
  await expectVerification({ certificateId: 'DEMO-ST-001' }, 'manual_review', /unsupported/)
  row.documentType = 'ST Certificate'
  await expectVerification({}, 'manual_review', /identifier is required/)
  await expectVerification({ certificateId: 'DEMO-ST-999' }, 'manual_review', /No synthetic/)
  await expectVerification({ certificateId: 'DEMO-PVTG-001' }, 'manual_review', /No synthetic/)
  studentName = 'Different Student'
  await expectVerification({ certificateId: 'DEMO-ST-001' }, 'rejected', /did not match/)
  studentName = 'Demo Student'
  dateOfBirth = '2005-01-16'
  await expectVerification({ certificateId: 'DEMO-ST-001' }, 'rejected', /did not match/)
  dateOfBirth = ''
  await expectVerification({ certificateId: 'DEMO-ST-001' }, 'manual_review', /missing details/)
  dateOfBirth = '2005-01-15'
  failure = 'conflict'
  assert.equal((await verify({ certificateId: 'DEMO-ST-001' })).status, 409)
  failure = ''
  for (const [type, certificateId] of [
    ['ST Certificate', ' demo-st-001 '],
    ['PVTG Certificate', 'DEMO-PVTG-001'],
    ['Income Certificate', 'DEMO-INCOME-001'],
  ]) {
    row.documentType = type
    await expectVerification({ certificateId }, 'verified', /matched the synthetic/)
  }

  for (const [type, certificateId, otherCertificateId] of [
    ['ST Certificate', 'DEMO-ST-002', 'DEMO-INCOME-002'],
    ['Income Certificate', 'DEMO-INCOME-002', 'DEMO-ST-002'],
  ]) {
    row.documentType = type
    dateOfBirth = '2007-06-15'
    studentName = 'Different Student'
    await expectVerification({ certificateId }, 'rejected', /did not match/)

    studentName = 'Scholar Student'
    dateOfBirth = '2005-01-15'
    await expectVerification({ certificateId }, 'rejected', /did not match/)

    dateOfBirth = '2007-06-15'
    await expectVerification({ certificateId: otherCertificateId }, 'manual_review', /No synthetic/)
    await expectVerification({ certificateId }, 'verified', /matched the synthetic/)
  }

  const replaced = await put()
  assert.equal(replaced.status, 200)
  const { document } = await replaced.json()
  assert.equal(document.id, String(id))
  assert.equal(document.documentType, 'Income Certificate')
  assert.equal(document.verificationStatus, 'pending')
  assert.equal(document.verificationRemarks, undefined)
  assert.equal(document.verificationMethod, undefined)
  assert.equal(document.verificationTimestamp, undefined)
  assert.equal(document.storedFileName, undefined)
  await assert.rejects(access(new URL(originalName, uploads)), { code: 'ENOENT' })
  const currentFile = new URL(row.storedFileName, uploads)
  assert.deepEqual(await readFile(currentFile), replacement)
  row.storedFileName = new mongoose.Types.ObjectId().toString() + '.pdf'
  assert.equal((await request(filePath)).status, 500)
  row.storedFileName = '00000000-0000-4000-8000-000000000000.pdf'
  assert.equal((await request(filePath)).status, 404)
  row.storedFileName = currentFile.pathname.split('/').at(-1)

  failure = 'delete'
  assert.equal((await request(`/${id}`, { method: 'DELETE' })).status, 500)
  await access(currentFile)
  failure = ''
  assert.equal((await request(`/${id}`, { method: 'DELETE' })).status, 204)
  await assert.rejects(access(currentFile), { code: 'ENOENT' })
  assert.equal((await request(filePath)).status, 404)
  assert.deepEqual(await (await request()).json(), { documents: [] })
})
