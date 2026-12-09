import { extname } from 'node:path'
import multer from 'multer'

const maxFileSize = 5 * 1024 * 1024
const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex')
const pngEnd = Buffer.from('0000000049454e44ae426082', 'hex')
const jpegStart = Buffer.from('ffd8ff', 'hex')
const jpegEnd = Buffer.from('ffd9', 'hex')

const formats = {
  '.pdf': {
    extension: '.pdf',
    mimeType: 'application/pdf',
    matches: (bytes) => /^%PDF-\d\.\d[\r\n]/.test(bytes.subarray(0, 10).toString('latin1'))
      && /%%EOF[\t\r\n\f ]*$/.test(bytes.subarray(-1024).toString('latin1')),
  },
  '.jpg': {
    extension: '.jpg',
    mimeType: 'image/jpeg',
    matches: (bytes) => bytes.length > 5 && bytes.subarray(0, 3).equals(jpegStart)
      && bytes.subarray(-2).equals(jpegEnd),
  },
  '.png': {
    extension: '.png',
    mimeType: 'image/png',
    matches: (bytes) => bytes.length >= 45 && bytes.subarray(0, 8).equals(pngSignature)
      && bytes.readUInt32BE(8) === 13 && bytes.subarray(12, 16).toString() === 'IHDR'
      && bytes.subarray(-12).equals(pngEnd),
  },
}

const receiveFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    // Busboy signals its limit when reached, so allow exactly 5 MiB.
    fileSize: maxFileSize + 1,
    files: 1,
    fields: 1,
    fieldSize: 256,
    parts: 3,
  },
}).single('file')

export function documentUploadMiddleware(req, res, next) {
  parseDocumentFile(req, res, next, 'Send exactly one documentType field and one file field.')
}

export function documentReplacementMiddleware(req, res, next) {
  parseDocumentFile(req, res, () => {
    if (Object.keys(req.body).length) {
      return res.status(400).json({ message: 'Send only the replacement file field.' })
    }
    next()
  }, 'Send only the replacement file field.')
}

function parseDocumentFile(req, res, next, fieldsMessage) {
  if (!req.is('multipart/form-data')) {
    return res.status(400).json({ message: 'Send the document as multipart/form-data.' })
  }

  receiveFile(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE' || req.file?.size > maxFileSize) {
      return res.status(413).json({ message: 'The file must be 5 MB or smaller.' })
    }
    if (error) {
      return res.status(400).json({ message: fieldsMessage })
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Select a file to upload.' })
    }

    const extension = extname(req.file.originalname).toLowerCase()
    const format = formats[extension === '.jpeg' ? '.jpg' : extension]
    if (!format?.matches(req.file.buffer)) {
      return res.status(415).json({ message: 'Upload a PDF, JPG, JPEG, or PNG whose content matches its extension.' })
    }

    req.documentFormat = format
    next()
  })
}
