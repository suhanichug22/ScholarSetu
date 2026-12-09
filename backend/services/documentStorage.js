import { createHash, randomUUID } from 'node:crypto'
import { mkdir, open, readFile, unlink } from 'node:fs/promises'

const uploadsDirectory = new URL('../uploads/', import.meta.url)

export function documentVersion(storedFileName) {
  return createHash('sha256').update(storedFileName).digest('hex')
}

function fileLocation(name) {
  if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}\.(pdf|jpg|png)$/.test(name)) {
    throw new Error('Invalid private storage key')
  }
  return new URL(name, uploadsDirectory)
}

export async function storeDocumentFile(bytes, extension) {
  const name = `${randomUUID()}${extension}`
  const location = fileLocation(name)
  await mkdir(uploadsDirectory, { recursive: true, mode: 0o700 })
  const file = await open(location, 'wx', 0o600)
  try {
    try {
      await file.writeFile(bytes)
    } finally {
      await file.close()
    }
  } catch (error) {
    await cleanUpDocumentFile(name)
    throw error
  }
  return name
}

export function readDocumentFile(name) {
  return readFile(fileLocation(name))
}

export async function removeDocumentFile(name) {
  try {
    await unlink(fileLocation(name))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export async function cleanUpDocumentFile(name) {
  try {
    await removeDocumentFile(name)
  } catch {
    console.error('Unable to clean up a private document file.')
  }
}
