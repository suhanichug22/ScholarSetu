import mongoose from 'mongoose'

const documentTypes = [
  'Identity Proof',
  'ST Certificate',
  'PVTG Certificate',
  'Income Certificate',
  'Academic Marksheet',
  'Admission or Bonafide Certificate',
  'Bank Account Proof',
]

const documentSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  documentType: { type: String, enum: documentTypes, required: true },
  originalName: { type: String, trim: true, required: true },
  storedFileName: { type: String, trim: true, required: true },
  mimeType: { type: String, trim: true, required: true },
  fileSize: {
    type: Number,
    required: true,
    min: 0,
    validate: { validator: Number.isSafeInteger, message: 'File size must be a whole number of bytes.' },
  },
  verificationStatus: {
    type: String,
    enum: ['pending', 'verified', 'rejected', 'manual_review'],
    default: 'pending',
    required: true,
  },
  verificationRemarks: { type: String, trim: true },
  verificationMethod: { type: String, enum: ['simulated_certificate_lookup', 'manual_demo_review'] },
  verificationTimestamp: { type: Date },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  uploadedAt: { type: Date },
  submissionGuard: { type: mongoose.Schema.Types.ObjectId, select: false },
}, { timestamps: true })

documentSchema.index({ studentId: 1, documentType: 1 }, { unique: true })

export default mongoose.model('Document', documentSchema)
