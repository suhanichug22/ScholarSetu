// Internal demo checklist. These lists are not official scheme document requirements.
export const demoReadinessPolicyVersion = 'demo-readiness-v1'
const identityAndCategory = ['Identity Proof', 'ST Certificate']
export const demoDocumentsByScheme = {
  'pre-matric': [...identityAndCategory, 'Admission or Bonafide Certificate'],
  'post-matric': [...identityAndCategory, 'Income Certificate', 'Admission or Bonafide Certificate'],
  'top-class': [...identityAndCategory, 'Income Certificate', 'Academic Marksheet', 'Admission or Bonafide Certificate'],
  nfst: [...identityAndCategory, 'Academic Marksheet'],
  nos: [...identityAndCategory, 'Academic Marksheet', 'Admission or Bonafide Certificate'],
}

export const demoVerificationMethods = ['manual_demo_review', 'simulated_certificate_lookup']

export const profileCompletionFields = [
  'dateOfBirth', 'state', 'district', 'residence', 'socialCategory', 'pvtgStatus',
  'educationLevel', 'course', 'institution', 'institutionType', 'familyIncome',
  'percentage', 'receivesScholarship',
]
