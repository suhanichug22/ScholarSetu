import mongoose from 'mongoose'
import Document from './Document.js'

const scholarshipIds = ['pre-matric', 'post-matric', 'top-class', 'nfst', 'nos']
const applicationStatuses = ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'withdrawn']
const { ObjectId } = mongoose.Schema.Types

// Capture the profile answers used for eligibility without copying the account or full profile.
const profileSnapshotSchema = new mongoose.Schema({
  socialCategory: { type: String, enum: ['', 'ST', 'Other'] },
  state: { type: String, trim: true },
  educationLevel: { type: String, trim: true },
  course: { type: String, trim: true },
  institution: { type: String, trim: true },
  familyIncome: { type: Number, min: 0, max: Number.MAX_SAFE_INTEGER },
  receivesScholarship: { type: String, enum: ['', 'Yes', 'No'] },
  studyAbroad: { type: String, enum: ['', 'Yes', 'No'] },
  preMatricSchool: { type: String, enum: ['', 'Yes', 'No'] },
  topClassCourse: { type: String, enum: ['', 'Yes', 'No'] },
  fellowshipResearch: { type: String, enum: ['', 'Yes', 'No'] },
  fellowshipQualifications: { type: String, enum: ['', 'Yes', 'No'] },
  overseasQualifications: { type: String, enum: ['', 'Yes', 'No'] },
  postMatricConfirmed: { type: Boolean },
}, { _id: false })

const eligibilitySnapshotSchema = new mongoose.Schema({
  rulesVersion: { type: String, trim: true, required: true },
  status: { type: String, enum: ['Potentially Eligible', 'Not Eligible', 'Needs Verification'], required: true },
  matched: [String],
  unmet: [String],
  verification: [String],
  conflicts: [String],
  missingFields: [String],
  // Capture unresolved source context as well as the evaluator's summary messages.
  advisoryChecks: [{
    _id: false,
    message: String,
    officialVerification: Boolean,
    source: { url: String, academicYear: String, historical: Boolean, verifiedOn: String },
  }],
}, { _id: false })

// These fields record wallet state for one upload version. They carry no claim of authenticity.
const documentEvidenceSchema = new mongoose.Schema({
  documentId: { type: ObjectId, ref: 'Document', required: true },
  documentType: { type: String, enum: Document.schema.path('documentType').enumValues, required: true },
  documentVersion: { type: String, match: /^[a-f0-9]{64}$/, required: true },
  verificationStatus: {
    type: String, enum: Document.schema.path('verificationStatus').enumValues, required: true,
  },
  verificationMethod: { type: String, enum: Document.schema.path('verificationMethod').enumValues },
  verificationTimestamp: { type: Date },
}, { _id: false })

const submissionSnapshotSchema = new mongoose.Schema({
  capturedAt: { type: Date, required: true },
  profile: { type: profileSnapshotSchema, required: true },
  eligibility: { type: eligibilitySnapshotSchema, required: true },
  documentEvidence: [documentEvidenceSchema],
  demoPolicy: {
    version: String,
    cycleId: String,
    requiredDocumentTypes: [String],
    acceptedVerificationMethods: [String],
    requiresNoDeclaredScholarship: Boolean,
  },
}, { _id: false })

const statusHistorySchema = new mongoose.Schema({
  fromStatus: { type: String, enum: applicationStatuses },
  toStatus: { type: String, enum: applicationStatuses, required: true },
  actorId: { type: ObjectId, ref: 'User', required: true },
  timestamp: { type: Date, default: Date.now, required: true },
  remarks: { type: String, trim: true, maxlength: 1000 },
}, { _id: false })

const applicationSchema = new mongoose.Schema({
  studentId: { type: ObjectId, ref: 'User', required: true },
  scholarshipId: { type: String, enum: scholarshipIds, required: true },
  cycleId: { type: String, trim: true, maxlength: 100, required: true },
  // Even an approved application represents a ScholarSetu demo decision only.
  mode: { type: String, enum: ['demo'], default: 'demo', immutable: true, required: true },
  status: { type: String, enum: applicationStatuses, default: 'draft', required: true },
  submittedAt: { type: Date },
  submissionSnapshot: { type: submissionSnapshotSchema },
  statusHistory: [statusHistorySchema],
}, { timestamps: true })

applicationSchema.index({ studentId: 1, scholarshipId: 1, cycleId: 1 }, { unique: true })

export default mongoose.model('Application', applicationSchema)
