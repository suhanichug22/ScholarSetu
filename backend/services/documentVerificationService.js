import StudentProfile from '../models/StudentProfile.js'

// Demo fixtures only. These identifiers are for simulated verification.
const syntheticCertificates = {
  'ST Certificate': [
    { id: 'DEMO-ST-001', name: 'Demo Student', dateOfBirth: '2005-01-15' },
    { id: 'DEMO-ST-002', name: 'Scholar Student', dateOfBirth: '2007-06-15' },
  ],
  'PVTG Certificate': [
    { id: 'DEMO-PVTG-001', name: 'Demo Student', dateOfBirth: '2005-01-15' },
  ],
  'Income Certificate': [
    { id: 'DEMO-INCOME-001', name: 'Demo Student', dateOfBirth: '2005-01-15' },
    { id: 'DEMO-INCOME-002', name: 'Scholar Student', dateOfBirth: '2007-06-15' },
  ],
}

function normalizeName(name) {
  return name?.trim().replace(/\s+/g, ' ').toLowerCase()
}

function result(status, remarks) {
  return {
    verificationStatus: status,
    verificationRemarks: `Simulation only. ${remarks}`,
    verificationMethod: 'simulated_certificate_lookup',
    verificationTimestamp: new Date(),
  }
}

export async function verifyStudentDocument(documentType, certificateId, student) {
  const records = Object.hasOwn(syntheticCertificates, documentType) && syntheticCertificates[documentType]
  if (!records) {
    return result('manual_review', 'This document type is unsupported by the demo lookup.')
  }
  if (!certificateId) {
    return result('manual_review', 'A certificate identifier is required for the demo lookup.')
  }
  const normalizedId = certificateId.trim().toUpperCase()
  const record = records.find(({ id }) => id === normalizedId)
  if (!record) {
    return result('manual_review', 'No synthetic certificate record matched the identifier for this document type.')
  }

  const profile = await StudentProfile.findOne({ user: student._id }).select('dateOfBirth')
  const name = normalizeName(student.name)
  if (!name || !profile?.dateOfBirth) {
    return result('manual_review', 'The student account or profile is missing details required for matching.')
  }
  if (name !== normalizeName(record.name) || profile.dateOfBirth !== record.dateOfBirth) {
    return result('rejected', 'The student details did not match the synthetic certificate record.')
  }

  return result('verified', 'The student details matched the synthetic certificate record. File authenticity was not assessed.')
}
