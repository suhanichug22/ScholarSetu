import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import test from 'node:test'
import { createServer } from 'vite'
import bcrypt from '../../backend/node_modules/bcryptjs/index.js'
import express from '../../backend/node_modules/express/index.js'
import mongoose from '../../backend/node_modules/mongoose/index.js'
import auth from '../../backend/routes/authRoutes.js'
import jago from '../../backend/routes/jagoRoutes.js'
import User from '../../backend/models/User.js'
import StudentProfile from '../../backend/models/StudentProfile.js'
import Document from '../../backend/models/Document.js'
import Application from '../../backend/models/Application.js'
import { demoApplicationCycleId } from '../../backend/config/applicationCycles.js'
import { jagoPreferenceKey } from '../src/utils/jagoConversation.js'

test('existing JAGO turns switch English → Hindi → Hinglish → English without new requests or writes', { timeout: 60000 }, async () => {
  const { chromium } = await import(process.env.JAGO_PLAYWRIGHT_MODULE
    ? pathToFileURL(process.env.JAGO_PLAYWRIGHT_MODULE).href : 'playwright-core')
  let browser
  let backend
  let frontend
  const queries = []
  const password = randomUUID()
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = randomUUID()

  try {
    await mongoose.connect('mongodb://127.0.0.1:27017', {
      dbName: `scholarsetu_test_${randomUUID().replaceAll('-', '')}`,
      serverSelectionTimeoutMS: 2500,
    })
    const user = await User.create({ name: 'Language Test', email: 'jago-language@example.test',
      password: await bcrypt.hash(password, 10), role: 'student' })
    await StudentProfile.create({ user: user._id, socialCategory: 'ST', educationLevel: 'Undergraduate',
      course: 'BA', familyIncome: 200000, receivesScholarship: 'No', state: 'Odisha', institution: 'Fixture college' })
    await Document.create({ studentId: user._id, documentType: 'Identity Proof', verificationStatus: 'rejected',
      originalName: 'fixture.pdf', storedFileName: 'fixture.pdf', mimeType: 'application/pdf', fileSize: 100 })
    await Application.create({ studentId: user._id, scholarshipId: 'post-matric', cycleId: demoApplicationCycleId })
    const snapshot = () => Promise.all([User, StudentProfile, Document, Application].map((model) =>
      model.find().sort({ _id: 1 }).lean()))
    const before = await snapshot()

    const app = express()
    app.use('/api/auth', express.json(), auth)
    app.use('/api/jago', (req, _res, next) => { queries.push(req.path); next() }, jago)
    await new Promise((resolve, reject) => {
      backend = app.listen(0, '127.0.0.1', resolve)
      backend.once('error', reject)
    })
    frontend = await createServer({
      root: fileURLToPath(new URL('../', import.meta.url)),
      define: { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') },
      server: { host: '127.0.0.1', port: 0, watch: null, proxy: {
        '/api': `http://127.0.0.1:${backend.address().port}`,
      } },
    })
    await frontend.listen()
    const origin = `http://127.0.0.1:${frontend.httpServer.address().port}`
    browser = await chromium.launch({ executablePath: process.env.JAGO_CHROMIUM_PATH, headless: true })
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    page.setDefaultTimeout(10000)
    const login = await page.request.post(`${origin}/api/auth/login`, { data: { email: user.email, password } })
    assert.equal(login.status(), 200)
    const { token } = await login.json()
    await page.addInitScript((value) => sessionStorage.setItem('scholarsetu.token', value), token)
    await page.goto(`${origin}/jago`)
    const log = page.getByRole('log')
    const answers = log.getByRole('article', { name: 'JAGO', exact: true })
    const language = page.getByRole('combobox').first()
    for (const [index, question] of [
      'Which scholarships am I eligible for?',
      'What documents do I need for Post-Matric?',
      'Give me a scholarship recovery plan',
      'Explain my Post-Matric eligibility',
    ].entries()) {
      await page.getByLabel('Your question').fill(question)
      await page.getByRole('button', { name: 'Send' }).click()
      await answers.nth(index).waitFor()
    }
    await page.getByRole('button', { name: 'Try a what-if scenario' }).first().click()
    await page.getByLabel('Annual family income (₹)').fill('260000')
    await page.getByText('Income Certificate', { exact: true }).last().click()
    await page.getByRole('button', { name: 'Compare scenario' }).click()
    await answers.nth(4).waitFor()
    const arbitrary = 'My cousin mentioned a grant of ₹18,750 for music camp. Can you help?'
    await page.getByLabel('Your question').fill(arbitrary)
    await page.getByRole('button', { name: 'Send' }).click()
    await answers.nth(5).waitFor()
    const english = await log.innerText()
    const urls = await log.locator('a[target="_blank"]').evaluateAll((links) => links.map((link) => link.getAttribute('href')))
    assert.ok(urls.length)
    assert.equal(queries.filter((route) => route === '/simulate').length, 1)
    const completedRequests = [...queries]
    const completedReplies = await answers.count()

    const matched = answers.nth(3).locator('summary').first()
    const simulation = answers.nth(4).locator('summary').nth(1)
    const sources = answers.nth(3).locator('summary').filter({ hasText: 'Official sources' })
    await matched.click()
    await simulation.click()
    await sources.click()
    await language.selectOption('hi')
    assert.match(await answers.nth(0).innerText(), /प्रारंभिक पात्रता.*नतीजे/s)
    assert.match(await answers.nth(1).innerText(), /पहचान पत्र.*अस्वीकृत/s)
    assert.match(await answers.nth(2).innerText(), /प्राथमिकता.*वॉलेट/s)
    assert.match(await answers.nth(3).innerText(), /मेल खाने वाले मानदंड.*आपने बताया.*अनुसूचित जनजाति/s)
    assert.match(await answers.nth(4).innerText(), /काल्पनिक स्थिति.*पोस्ट-मैट्रिक छात्रवृत्ति/s)
    assert.match(await answers.nth(4).innerText(), /₹2,50,000.*आय प्रमाणपत्र/s)
    assert.match(await answers.nth(3).innerText(), /आधिकारिक स्रोत.*2022–23 से/s)
    assert.match(await log.innerText(), /भरोसेमंद अनुवाद उपलब्ध नहीं/)
    assert.ok((await log.innerText()).includes(arbitrary))
    assert.ok(await log.getByText(/मैं किन छात्रवृत्तियों के लिए पात्र हूँ/).first().isVisible())

    await language.selectOption('hinglish')
    assert.match(await answers.nth(0).innerText(), /preliminary eligibility check ka result/)
    assert.match(await answers.nth(1).innerText(), /Pehchaan patr.*rejected/s)
    assert.match(await answers.nth(2).innerText(), /priority.*wallet/s)
    assert.match(await answers.nth(3).innerText(), /Matched criteria.*Aapne bataya/s)
    assert.match(await answers.nth(4).innerText(), /hypothetical scenario.*Post-Matric Chhatravritti/s)
    assert.match(await answers.nth(4).innerText(), /₹2,50,000.*Aay pramaan patr/s)
    assert.match(await log.innerText(), /bharosemand translation available nahi/)
    assert.deepEqual(await page.evaluate(() => Object.entries(localStorage)), [[jagoPreferenceKey, 'hinglish']])
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360)

    await language.selectOption('en')
    await matched.click()
    await simulation.click()
    await sources.click()
    assert.equal(await log.innerText(), english)
    assert.deepEqual(await log.locator('a[target="_blank"]').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href'))), urls)
    assert.equal(await answers.count(), completedReplies)
    assert.deepEqual(queries, completedRequests)
    assert.deepEqual(await snapshot(), before)

    await language.selectOption('hi')
    await page.reload()
    await page.getByRole('heading', { name: 'JAGO छात्रवृत्ति सहायक' }).waitFor()
    assert.equal(await answers.count(), 0)
    assert.deepEqual(await page.evaluate(() => Object.entries(localStorage)), [[jagoPreferenceKey, 'hi']])
    assert.deepEqual(queries, completedRequests)
  } finally {
    await browser?.close()
    await frontend?.close()
    if (backend) await new Promise((resolve) => backend.close(resolve))
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})
