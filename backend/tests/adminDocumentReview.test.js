import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Document from '../models/Document.js'
import User from '../models/User.js'
import adminRoutes from '../routes/adminRoutes.js'
import documentRoutes from '../routes/documentRoutes.js'
import { removeDocumentFile } from '../services/documentStorage.js'

const runMongoTest = process.env.SCHOLARSETU_TEST_LOCAL_MONGO === '1'

test('admin document review with isolated MongoDB and private files', { skip: !runMongoTest }, async (t) => {
  const dbName = `scholarsetu_test_${randomUUID().replaceAll('-', '')}`
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 })
  t.after(async () => {
    try {
      for (const document of await Document.find().select('storedFileName')) {
        await removeDocumentFile(document.storedFileName)
      }
    } finally {
      try {
        await mongoose.connection.dropDatabase()
      } finally {
        await mongoose.disconnect()
      }
    }
  })

  const [student, admin] = await User.create([
    { name: 'Test Student', email: 'student@example.test', password: 'unused' },
    { name: 'Test Admin', email: 'admin@example.test', password: 'unused', role: 'admin' },
  ])
  const previousSecret = process.env.JWT_SECRET
  const secret = randomUUID()
  process.env.JWT_SECRET = secret
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const token = (user) => jwt.sign({ userId: String(user._id) }, secret)
  const adminToken = token(admin)
  const studentToken = token(student)

  const app = express()
  app.use(express.json())
  app.use('/api/admin', adminRoutes)
  app.use('/api/documents', documentRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/api`
  const queuePath = '/admin/documents'

  function request(path, { auth = adminToken, method = 'GET', body } = {}) {
    const headers = auth ? { Authorization: `Bearer ${auth}` } : {}
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(body)
    }
    return fetch(base + path, { method, body, headers })
  }

  function pdfForm(label) {
    const form = new FormData()
    form.append('file', new Blob([`%PDF-1.4\n${label}\n%%EOF\n`]), `${label}.pdf`)
    return form
  }

  function verify(id) {
    return request(`/documents/${id}/verify`, { auth: studentToken, method: 'POST', body: {} })
  }

  function review(id, body) {
    return request(`${queuePath}/${id}/review`, { method: 'PATCH', body })
  }

  const form = pdfForm('original')
  form.append('documentType', 'Identity Proof')
  const upload = await request('/documents/upload', { auth: studentToken, method: 'POST', body: form })
  assert.equal(upload.status, 201)
  const { document: { id } } = await upload.json()
  const viewPath = `${queuePath}/${id}/view`
  assert.equal((await verify(id)).status, 200)

  await t.test('all routes enforce authentication and current admin role', async () => {
    for (const [path, method] of [[queuePath, 'GET'], [viewPath, 'GET'], [`${queuePath}/${id}/review`, 'PATCH']]) {
      assert.equal((await request(path, { method, auth: null })).status, 401)
      assert.equal((await request(path, { method, auth: 'bad-token' })).status, 401)
      const forgedRole = jwt.sign({ userId: String(student._id), role: 'admin' }, secret)
      assert.equal((await request(path, { method, auth: forgedRole })).status, 403)
    }
  })

  const queue = await request(queuePath)
  assert.equal(queue.status, 200)
  assert.equal(queue.headers.get('cache-control'), 'no-store')
  const { documents: [queued] } = await queue.json()
  const body = { decision: 'approve', remarks: '  Demo evidence accepted.  ', documentVersion: queued.documentVersion }

  await t.test('queue and preview return only public metadata and the current private file', async () => {
    assert.deepEqual(queued.student, { id: String(student._id), name: student.name, email: student.email })
    assert.equal(queued.id, id)
    assert.equal(queued.documentType, 'Identity Proof')
    assert.ok(queued.uploadedAt)
    assert.equal(queued.verificationStatus, 'manual_review')
    assert.equal(queued.verificationMethod, 'simulated_certificate_lookup')
    assert.match(queued.verificationRemarks, /^Simulation only/)
    assert.equal(queued.storedFileName, undefined)
    const view = await request(viewPath)
    assert.equal(view.status, 200)
    assert.match(view.headers.get('content-disposition'), /^inline/)
    assert.match(view.headers.get('content-type'), /^application\/pdf/)
    assert.equal(view.headers.get('cache-control'), 'no-store')
    assert.equal(view.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(view.headers.get('x-document-version'), queued.documentVersion)
    assert.match(await view.text(), /original/)
  })

  await t.test('invalid review input and malformed or missing IDs are rejected', async () => {
    assert.equal((await request(`${queuePath}/invalid/view`)).status, 400)
    assert.equal((await review('invalid', body)).status, 400)
    assert.equal((await review(String(new mongoose.Types.ObjectId()), body)).status, 404)
    for (const invalid of [
      { decision: 'verify' }, { remarks: '  ' }, { remarks: null }, { remarks: undefined },
      { remarks: 'a'.repeat(1001) }, { documentVersion: undefined }, { documentVersion: 'invalid' },
    ]) {
      assert.equal((await review(id, { ...body, ...invalid })).status, 400)
    }
  })

  await t.test('concurrent approvals commit once and block an in-flight student lookup', async (reviewTest) => {
    const lookupReady = Promise.withResolvers()
    const resumeLookup = Promise.withResolvers()
    const originalUpdate = Document.findOneAndUpdate
    reviewTest.mock.method(Document, 'findOneAndUpdate', async function (filter, update, options) {
      if (update.$set.verificationMethod === 'simulated_certificate_lookup') {
        lookupReady.resolve()
        await resumeLookup.promise
      }
      return originalUpdate.call(this, filter, update, options)
    })
    const verification = verify(id)
    let responses
    try {
      await Promise.race([
        lookupReady.promise,
        verification.then(() => { assert.fail('Student verification did not reach its write.') }),
      ])
      responses = await Promise.all([review(id, body), review(id, body)])
    } finally {
      resumeLookup.resolve()
    }
    assert.equal((await verification).status, 409)
    assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409])
    assert.equal((await review(id, body)).status, 409)
    const persisted = await Document.findById(id)
    assert.equal(persisted.verificationStatus, 'verified')
    assert.equal(persisted.verificationRemarks, 'Demo evidence accepted.')
    assert.equal(persisted.verificationMethod, 'manual_demo_review')
    assert.equal(String(persisted.reviewedBy), String(admin._id))
    assert.ok(persisted.verificationTimestamp instanceof Date)
    assert.equal((await verify(id)).status, 409)
    assert.deepEqual(await (await request(queuePath)).json(), { documents: [] })
    const { documents: [wallet] } = await (await request('/documents', { auth: studentToken })).json()
    assert.equal(wallet.verificationStatus, 'verified')
    assert.equal(wallet.verificationRemarks, persisted.verificationRemarks)
    assert.equal(wallet.verificationMethod, 'manual_demo_review')
  })

  await t.test('replacement clears all review metadata and invalidates older decisions after re-queueing', async () => {
    const response = await request(`/documents/${id}`, {
      auth: studentToken, method: 'PUT', body: pdfForm('replacement'),
    })
    assert.equal(response.status, 200)
    const replaced = await Document.findById(id)
    assert.equal(replaced.verificationStatus, 'pending')
    for (const field of ['verificationRemarks', 'verificationMethod', 'verificationTimestamp', 'reviewedBy']) {
      assert.equal(replaced[field], undefined)
    }
    const preview = await request(viewPath)
    const version = preview.headers.get('x-document-version')
    assert.notEqual(version, body.documentVersion)
    assert.match(await preview.text(), /replacement/)
    assert.equal((await review(id, { ...body, documentVersion: version })).status, 409)
    assert.equal((await verify(id)).status, 200)
    assert.equal((await review(id, body)).status, 409)
  })

  await t.test('rejection persists and the student cannot overwrite it', async () => {
    const { documents: [replacement] } = await (await request(queuePath)).json()
    assert.ok(Date.parse(replacement.uploadedAt) > Date.parse(queued.uploadedAt))
    const rejected = await review(id, {
      documentVersion: replacement.documentVersion, decision: 'reject', remarks: 'Demo evidence incomplete.',
    })
    assert.equal(rejected.status, 200)
    assert.equal((await verify(id)).status, 409)
    const persisted = await Document.findById(id)
    assert.equal(persisted.verificationStatus, 'rejected')
    assert.equal(persisted.verificationRemarks, 'Demo evidence incomplete.')
    assert.equal(persisted.verificationMethod, 'manual_demo_review')
    assert.equal(String(persisted.reviewedBy), String(admin._id))
    assert.ok(persisted.verificationTimestamp instanceof Date)
    const { documents: [wallet] } = await (await request('/documents', { auth: studentToken })).json()
    assert.equal(wallet.verificationStatus, 'rejected')
    assert.equal(wallet.verificationRemarks, persisted.verificationRemarks)
  })
})
