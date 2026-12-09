import mongoose from 'mongoose'

function validDateOfBirth(value) {
  if (!value) return true
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') return false

  const date = new Date(value)
  return Number.isFinite(date.getTime())
    && date.toISOString().slice(0, 10) === value
    && value <= new Date().toISOString().slice(0, 10)
}

const studentProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  gender: { type: String, trim: true, maxlength: 60, default: '' },
  dateOfBirth: {
    type: String, default: '',
    validate: { validator: validDateOfBirth, message: 'Enter a valid date of birth that is not in the future.' },
  },
  state: { type: String, trim: true, maxlength: 100, default: '' },
  district: { type: String, trim: true, maxlength: 100, default: '' },
  residence: { type: String, enum: ['', 'Rural', 'Urban'], default: '' },
  socialCategory: { type: String, enum: ['', 'ST', 'Other'], default: '' },
  pvtgStatus: { type: String, enum: ['', 'Yes', 'No', 'Unknown'], default: '' },
  educationLevel: {
    type: String,
    enum: ['', 'Primary school', 'Middle school', 'Secondary school', 'Higher secondary school',
      'Diploma / Vocational', 'Undergraduate', 'Postgraduate', 'Doctoral', 'Other'],
    default: '',
  },
  course: { type: String, trim: true, maxlength: 150, default: '' },
  institution: { type: String, trim: true, maxlength: 200, default: '' },
  institutionType: {
    type: String, enum: ['', 'Government', 'Government-aided', 'Private', 'Other'], default: '',
  },
  familyIncome: { type: Number, min: 0, max: Number.MAX_SAFE_INTEGER, default: null },
  percentage: { type: Number, min: 0, max: 100, default: null },
  receivesScholarship: { type: String, enum: ['', 'Yes', 'No'], default: '' },
  studyAbroad: { type: String, enum: ['', 'Yes', 'No'], default: '' },
  preMatricSchool: { type: String, enum: ['', 'Yes', 'No'], default: '' },
  topClassCourse: { type: String, enum: ['', 'Yes', 'No'], default: '' },
  fellowshipResearch: { type: String, enum: ['', 'Yes', 'No'], default: '' },
  fellowshipQualifications: { type: String, enum: ['', 'Yes', 'No'], default: '' },
  overseasQualifications: { type: String, enum: ['', 'Yes', 'No'], default: '' },
  postMatricConfirmed: { type: Boolean, default: false },
  scholarshipName: { type: String, trim: true, maxlength: 200, default: '' },
  submissionGuard: { type: mongoose.Schema.Types.ObjectId, select: false },
}, { timestamps: true })

export default mongoose.model('StudentProfile', studentProfileSchema)
