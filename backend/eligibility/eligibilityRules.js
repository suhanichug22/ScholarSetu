const verifiedOn = '2026-12-02'
export const eligibilityRulesVersion = 'scholarsetu-eligibility-v1'

function source(url, academicYear, historical = false) {
  return { url, academicYear, verifiedOn, historical }
}

const ministryScope = source('https://tribal.gov.in/about/divisions/scholarship', 'No academic year specified on scheme overview')
const preMatric = source('https://tribal.nic.in/downloads/guidelines/pre-matric/guidelines-Pre-matric-17-Oct-2022.pdf#page=3', '2021–22 to 2025–26', true)
const postMatric = source('https://tribal.gov.in/downloads/guidelines/post-matric/Post-matric-guidelines-15032023.pdf#page=3', 'From 2022–23 (effective 1 April 2022; no end year stated)')
const postMatricOverlap = { ...postMatric, url: postMatric.url.replace('#page=3', '#page=4') }
const postMatricIncome = { ...postMatric, url: postMatric.url.replace('#page=3', '#page=5') }
const higherEducation = 'https://tribal.nic.in/downloads/guidelines/Top-Class/GuidelinesFellowshipandScholarship2022.pdf'
const topClass = source(higherEducation + '#page=17', '2021–22 to 2025–26', true)
const topClassInstitution = { ...topClass, url: higherEducation + '#page=18' }
const fellowship = source(higherEducation + '#page=5', '2021–22 to 2025–26', true)
const fellowshipOverlap = { ...fellowship, url: higherEducation + '#page=8' }
const overseasScope = source('https://overseas.tribal.gov.in/', '2026–27 selection notice')
const overseas = source('https://tribal.nic.in/downloads/faqs/FAQs-NOS-2025-26.pdf', '2025–26', true)
const overseasOverlap = source('https://tribal.nic.in/downloads/guidelines/NOS/RevisedGuidelinesNOS07102022.pdf#page=7', '2021–22 to 2025–26', true)

const preMatricScope = source('https://tribal.gov.in/DivisionsFiles/CitizensCharter19052026.pdf#page=2', 'May 2026 Ministry charter')
const topClassScope = source('https://tribal.gov.in/uploads/2026/10/c53ef064-f55d-4fbc-9e85-599b645d81a3.pdf#page=127', 'Ministry annual report 2024-25')
const fellowshipScope = source('https://fellowship.tribal.gov.in/aboutus.aspx', 'National Fellowship scheme overview')

export const postMatricGuidelinesUrl = postMatric.url

const socialCategory = {
  type: 'choice',
  field: 'socialCategory',
  accept: ['Scheduled Tribe (ST)'],
  reject: ['Scheduled Caste (SC)', 'Other Backward Classes (OBC)', 'General / Unreserved', 'Not ST'],
  matched: 'You reported belonging to a Scheduled Tribe (ST), the group this scheme serves.',
  unmet: 'The scheme is for Scheduled Tribe (ST) students. The category entered does not match.',
  pending: 'Confirm whether your social category is Scheduled Tribe (ST).',
  source: ministryScope,
}

function verify(message, evidence) {
  return { type: 'verify', pending: message, source: evidence }
}

function income(limit, evidence, pending, historical = false) {
  return { type: 'income', limit, pending, historical, source: evidence }
}

function conflict(message, evidence) {
  return { type: 'conflict', pending: message, source: evidence }
}

export const scholarshipProfileQuestions = {
  preMatricSchool: {
    label: 'Pre-Matric: Are you enrolled at a government or government-recognized school in India?',
    source: preMatric,
  },
  topClassCourse: {
    label: 'Top Class: Have you checked that the Ministry lists your institution and course and that you meet the admission conditions?',
    source: topClassInstitution,
  },
  fellowshipResearch: {
    label: 'National Fellowship: Are you enrolled in, admitted to, or planning to pursue a research programme covered by this scheme?',
    source: fellowshipScope,
  },
  fellowshipQualifications: {
    label: 'National Fellowship: Have you checked that your qualifying postgraduate marks and age meet the rules for your application year?',
    source: fellowship,
  },
  overseasQualifications: {
    label: 'National Overseas: Have you checked your target course, institution, admission status, qualifying degree, marks, and age against the rules?',
    source: overseasScope,
  },
}

function selfCheck(field, pending, matched, unmet) {
  return {
    type: 'choice', field, accept: ['Yes'], pending, matched,
    source: scholarshipProfileQuestions[field].source,
    ...(unmet && { reject: ['No'], unmet }),
  }
}

export const eligibilityRules = {
  'pre-matric': [
    socialCategory,
    {
      type: 'school-class', field: 'course', source: preMatricScope,
      accept: [9, 10],
      outsideSchool: ['Primary school', 'Middle school', 'Higher secondary school', 'Diploma / Vocational', 'Undergraduate', 'Postgraduate', 'Doctoral'],
      unmet: 'Your reported class or current education level is outside Classes 9 and 10.',
      matched: 'Your reported class matches the Class 9 or 10 requirement in the published guidelines.',
      pending: 'Confirm that you are currently in Class 9 or 10.',
    },
    income(250000, preMatric, 'Check the current income limit and how the scheme counts family income.', true),
    selfCheck('preMatricSchool', 'Confirm that you attend a government or government-recognized school in India.', 'You reported enrollment at a government or government-recognized school in India.'),
    verify('Confirm ST status for your domicile with the scheme provider.', preMatric),
    verify('The guidelines reviewed cover through 2025–26. Confirm the rules for your application year, including any repeat-year restrictions.', preMatric),
    conflict('The published Pre-Matric guidelines restrict concurrent scholarships. Confirm whether this is a different award or a renewal of the same award.', preMatric),
  ],
  'post-matric': [
    { ...socialCategory, source: postMatric },
    {
      type: 'choice', field: 'educationLevel', source: postMatric,
      accept: ['Higher secondary school', 'Diploma / Vocational', 'Undergraduate', 'Postgraduate', 'Doctoral'],
      reject: ['Primary school', 'Middle school', 'Secondary school'],
      matched: 'Your reported study level is consistent with post-matric study.',
      unmet: 'Your current education level is below post-matric study.',
      pending: 'Confirm that your current course is at post-matric level.',
    },
    income(250000, postMatricIncome, 'Confirm the income calculation and any exemption. The guidelines exempt orphans supported by a guardian.'),
    {
      type: 'choice', field: 'postMatricConfirmed', accept: [true],
      requiredFields: ['region', 'course', 'institution'], source: postMatricOverlap,
      matched: 'You reported checking the qualifying exam, course, institution, domicile and other applicable Post-Matric conditions against the official guidelines.',
      pending: 'Confirm the qualifying exam, recognized course and institution in India, domicile and other applicable conditions, including the Top Class overlap.',
    },
    conflict('Post-Matric allows only one scholarship or stipend at a time. Check whether you can choose between awards or renew the same award.', postMatricOverlap),
  ],
  'top-class': [
    socialCategory,
    {
      type: 'choice', field: 'educationLevel', source: topClassScope,
      accept: ['Undergraduate', 'Postgraduate'],
      reject: ['Primary school', 'Middle school', 'Secondary school', 'Higher secondary school'],
      unmet: 'Your reported current course is school-level. Top Class covers graduate and postgraduate study.',
      matched: 'Your reported study level matches the graduate or postgraduate scope in the published guidelines.',
      pending: 'Confirm that the course for which you are applying is graduate or postgraduate.',
    },
    income(600000, topClass, 'Check the current income limit and applicable income calculation.', true),
    selfCheck('topClassCourse', 'Check that the Ministry lists your institution and course and that you meet the admission conditions.', 'You reported checking the institution, course and admission conditions.'),
    verify('The guidelines reviewed cover through 2025–26. Confirm the rules for your application year.', topClass),
    conflict('The published Top Class guidelines restrict another Central or State Government scholarship for the same study. Confirm the award provider and course.', topClass),
  ],
  nfst: [
    socialCategory,
    selfCheck('fellowshipResearch', 'Indicate whether you are enrolled in, admitted to, or planning to pursue a qualifying research programme.', 'You reported pursuing or planning to pursue a qualifying research programme.', 'You reported no plans to pursue a research programme covered by the fellowship.'),
    selfCheck('fellowshipQualifications', 'Check your qualifying postgraduate marks and age for the application year. The general profile percentage does not identify the qualification.', 'You reported checking your qualifying postgraduate marks and age.'),
    verify('Confirm qualifying admission and the institution with the fellowship provider.', fellowship),
    verify('The 2021–22 to 2025–26 guidelines listed no income criterion. Confirm the rules for your application year.', fellowship),
    conflict('The published fellowship guidelines restrict another Central or State Government award for the same study. Confirm the award provider and course.', fellowshipOverlap),
  ],
  nos: [
    { ...socialCategory, source: overseasScope },
    {
      type: 'choice', field: 'studyAbroad', source: overseasScope,
      accept: ['Yes'], reject: ['No'],
      matched: 'You reported overseas study or plans to study abroad.',
      unmet: 'The scheme is for overseas study, and you reported no overseas study or plans.',
      pending: 'Confirm whether you are studying abroad or plan to do so.',
    },
    income(600000, overseas, 'Check the current overseas income limit, calculation and any exemption.', true),
    selfCheck('overseasQualifications', 'Check your overseas programme, institution, admission, age, qualifying degree and marks against the selection-year rules.', 'You reported checking your overseas programme, admission and qualifications.'),
    verify('Confirm the applicable marks and admissions conditions with the scheme provider. Any exception can depend on admission and ranking.', overseas),
    verify('Check the detailed rules and amendments for the 2026–27 selection cycle, including prior awards and family restrictions.', overseasScope),
    conflict('The published overseas guidelines restrict another Central or State Government scholarship for the same study. Confirm the award provider and course.', overseasOverlap),
  ],
}
