export const documentTypes = [
  'Identity Proof',
  'ST Certificate',
  'PVTG Certificate',
  'Income Certificate',
  'Academic Marksheet',
  'Admission or Bonafide Certificate',
  'Bank Account Proof',
]

export const documentAccept = '.pdf,.jpg,.jpeg,.png'
const maxBytes = 5 * 1024 * 1024

export function validateDocumentFile(file) {
  if (!file?.size) return 'Choose a non-empty file.'
  if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return 'Choose a PDF, JPG, JPEG, or PNG file.'
  if (file.size > maxBytes) return 'Choose a file that is 5 MB or smaller.'
  return ''
}

export function documentUploadStage(count) {
  if (typeof count !== 'number') return count
  if (count === 0) return 'Not Started'
  return `In Progress · ${count} uploaded`
}
