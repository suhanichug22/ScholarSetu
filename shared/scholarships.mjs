export const ministryScholarships = {
  label: 'Ministry of Tribal Affairs scholarship overview',
  url: 'https://tribal.nic.in/Scholarship.aspx',
}

const tribalScholarshipPortal = {
  label: 'Ministry of Tribal Affairs scheme directory',
  url: 'https://dbttribal.gov.in/AllScheme.aspx',
}

export const scholarships = [
  {
    id: 'pre-matric',
    name: 'Pre-Matric Scholarship',
    level: 'Secondary school',
    categories: ['School'],
    description: 'Helps Scheduled Tribe students continue their schooling before matriculation.',
    beneficiaries: 'Scheduled Tribe (ST) students in Classes 9 and 10.',
    source: tribalScholarshipPortal,
  },
  {
    id: 'post-matric',
    name: 'Post-Matric Scholarship',
    level: 'Higher secondary and beyond',
    categories: ['School', 'College'],
    description: 'Supports Scheduled Tribe students as they continue their education after Class 10.',
    beneficiaries: 'Scheduled Tribe (ST) students in higher secondary education or other post-matric courses in India.',
    source: tribalScholarshipPortal,
  },
  {
    id: 'top-class',
    name: 'Top Class Scholarship',
    level: 'Higher education',
    categories: ['College'],
    description: 'Supports Scheduled Tribe students pursuing higher education at institutions covered by the scheme.',
    beneficiaries: 'Scheduled Tribe (ST) students pursuing higher education in courses and institutions identified by the Ministry.',
    source: { label: 'National Scholarship Portal', url: 'https://scholarships.gov.in/' },
  },
  {
    id: 'nfst',
    name: 'National Fellowship for ST Students (NFST)',
    level: 'Doctoral research',
    categories: ['Research'],
    description: 'Provides fellowship support for Scheduled Tribe students pursuing advanced research in India.',
    beneficiaries: 'Scheduled Tribe (ST) students pursuing doctoral research in India.',
    source: { label: 'National Fellowship Portal', url: 'https://fellowship.tribal.gov.in/' },
  },
  {
    id: 'nos',
    name: 'National Overseas Scholarship (NOS)',
    level: 'Postgraduate study abroad',
    categories: ['Overseas'],
    description: 'Supports Scheduled Tribe students pursuing postgraduate study or research at institutions overseas.',
    beneficiaries: 'Scheduled Tribe (ST) students pursuing postgraduate degrees or research abroad.',
    source: { label: 'National Overseas Scholarship Portal', url: 'https://overseas.tribal.gov.in/' },
  },
]

