import { scholarships } from '../scholarships.mjs'

export const jagoLanguages = ['en', 'hi', 'hinglish']

export function localized(values, language) {
  return values?.[jagoLanguages.indexOf(language)] ?? values?.[0]
}

const schemeNames = {
  'pre-matric': ['प्री-मैट्रिक छात्रवृत्ति', 'Pre-Matric Chhatravritti'],
  'post-matric': ['पोस्ट-मैट्रिक छात्रवृत्ति', 'Post-Matric Chhatravritti'],
  'top-class': ['टॉप क्लास छात्रवृत्ति', 'Top Class Chhatravritti'],
  nfst: ['अनुसूचित जनजाति छात्रों के लिए राष्ट्रीय शोधवृत्ति (NFST)', 'ST Students ke liye Rashtriya Fellowship (NFST)'],
  nos: ['राष्ट्रीय विदेश छात्रवृत्ति (NOS)', 'Rashtriya Videsh Scholarship (NOS)'],
}

export function scholarshipName(id, language) {
  return schemeNames[id]?.[language === 'hi' ? 0 : language === 'hinglish' ? 1 : -1]
    ?? scholarships.find((scheme) => scheme.id === id)?.name ?? id
}

const documents = {
  'Identity Proof': ['पहचान पत्र', 'Pehchaan patr'],
  'ST Certificate': ['अनुसूचित जनजाति प्रमाणपत्र', 'ST pramaan patr'],
  'PVTG Certificate': ['पीवीटीजी प्रमाणपत्र', 'PVTG pramaan patr'],
  'Income Certificate': ['आय प्रमाणपत्र', 'Aay pramaan patr'],
  'Academic Marksheet': ['अंकपत्र', 'Padhai ki marksheet'],
  'Admission or Bonafide Certificate': ['प्रवेश या बोनाफाइड प्रमाणपत्र', 'Admission ya Bonafide pramaan patr'],
  'Bank Account Proof': ['बैंक खाते का प्रमाण', 'Bank account ka pramaan'],
}

const educationLevels = {
  'Primary school': ['प्राथमिक विद्यालय', 'Primary school'],
  'Middle school': ['मध्य विद्यालय', 'Middle school'],
  'Secondary school': ['माध्यमिक विद्यालय', 'Secondary school'],
  'Higher secondary school': ['उच्च माध्यमिक विद्यालय', 'Higher secondary school'],
  'Diploma / Vocational': ['डिप्लोमा / व्यावसायिक शिक्षा', 'Diploma / vocational padhai'],
  Undergraduate: ['स्नातक', 'Graduation'],
  Postgraduate: ['स्नातकोत्तर', 'Postgraduation'],
  Doctoral: ['डॉक्टरेट', 'Doctoral padhai'],
  Other: ['अन्य', 'Anya'],
}

const fields = {
  dateOfBirth: ['Date of birth', 'जन्म तिथि', 'Janm ki tareekh'],
  state: ['State', 'राज्य', 'Rajya'],
  district: ['District', 'ज़िला', 'Zila'],
  residence: ['Residence', 'निवास', 'Nivaas'],
  socialCategory: ['Social category', 'सामाजिक श्रेणी', 'Samajik category'],
  pvtgStatus: ['PVTG status', 'पीवीटीजी स्थिति', 'PVTG status'],
  educationLevel: ['Education level', 'शिक्षा स्तर', 'Padhai ka level'],
  course: ['Course or class', 'पाठ्यक्रम या कक्षा', 'Course ya class'],
  institution: ['Institution', 'संस्थान', 'Sansthaan'],
  institutionType: ['Institution type', 'संस्थान का प्रकार', 'Sansthaan ka type'],
  familyIncome: ['Family income', 'पारिवारिक आय', 'Parivaar ki aay'],
  percentage: ['Percentage', 'प्रतिशत', 'Percentage'],
  receivesScholarship: ['Current scholarship declaration', 'मौजूदा छात्रवृत्ति की घोषणा', 'Current scholarship ki declaration'],
  scholarshipName: ['Current scholarship name', 'मौजूदा छात्रवृत्ति का नाम', 'Current scholarship ka naam'],
  studyAbroad: ['Overseas study plans', 'विदेश में पढ़ाई की योजना', 'Videsh mein padhai ka plan'],
  preMatricSchool: ['Government or recognized school', 'सरकारी या मान्यता प्राप्त विद्यालय', 'Sarkari ya recognized school'],
  topClassCourse: ['Listed institution, course and admission', 'सूचीबद्ध संस्थान, पाठ्यक्रम और प्रवेश', 'Listed sansthaan, course aur admission'],
  fellowshipResearch: ['Qualifying research programme', 'मान्य शोध कार्यक्रम', 'Qualifying research programme'],
  fellowshipQualifications: ['Postgraduate marks and age', 'स्नातकोत्तर अंक और आयु', 'Postgraduate marks aur umar'],
  overseasQualifications: ['Overseas programme, admission and qualifications', 'विदेशी पाठ्यक्रम, प्रवेश और योग्यता', 'Videshi course, admission aur qualifications'],
  postMatricConfirmed: ['Post-Matric criteria confirmation', 'पोस्ट-मैट्रिक मानदंडों की पुष्टि', 'Post-Matric criteria ki confirmation'],
}

export function fieldName(field, language) {
  return localized(fields[field === 'region' ? 'state' : field], language) ?? field
}

export function documentName(value, language) {
  return localized([value, ...documents[value] ?? []], language)
}

export function educationName(value, language) {
  return localized([value, ...educationLevels[value] ?? []], language)
}

const sourceLabels = {
  'Ministry of Tribal Affairs scholarship overview': ['जनजातीय कार्य मंत्रालय की छात्रवृत्तियों का परिचय', 'Janjatiya Karya Mantralaya ki scholarship jaankari'],
  'Ministry of Tribal Affairs scheme directory': ['जनजातीय कार्य मंत्रालय की योजना सूची', 'Janjatiya Karya Mantralaya ki scheme list'],
  'National Scholarship Portal': ['राष्ट्रीय छात्रवृत्ति पोर्टल', 'Rashtriya Scholarship Portal'],
  'National Fellowship Portal': ['राष्ट्रीय शोधवृत्ति पोर्टल', 'Rashtriya Fellowship Portal'],
  'National Overseas Scholarship Portal': ['राष्ट्रीय विदेश छात्रवृत्ति पोर्टल', 'Rashtriya Videsh Scholarship Portal'],
}

const sourcePeriods = {
  'No academic year specified on scheme overview': ['योजना परिचय में शैक्षणिक वर्ष नहीं दिया गया है', 'Scheme overview mein academic year nahi diya gaya hai'],
  'From 2022–23 (effective 1 April 2022; no end year stated)': ['2022–23 से (1 अप्रैल 2022 से लागू, अंतिम वर्ष का उल्लेख नहीं)', '2022–23 se (1 April 2022 se laagu, aakhiri saal nahi diya gaya)'],
  '2026–27 selection notice': ['2026–27 की चयन सूचना', '2026–27 ka selection notice'],
  'May 2026 Ministry charter': ['मंत्रालय का मई 2026 का नागरिक चार्टर', 'Mantralaya ka May 2026 citizens charter'],
  'Ministry annual report 2024-25': ['मंत्रालय की वार्षिक रिपोर्ट 2024-25', 'Mantralaya ki annual report 2024-25'],
  'National Fellowship scheme overview': ['राष्ट्रीय शोधवृत्ति योजना का परिचय', 'Rashtriya Fellowship scheme ki jaankari'],
}

export function sourceLabel({ label, academicYear }, language) {
  const scheme = scholarships.find(({ name }) => name === label)
  const title = scheme ? scholarshipName(scheme.id, language) : localized([label, ...sourceLabels[label] ?? []], language)
  return [title ?? localized(['Official guidance', 'आधिकारिक दिशानिर्देश', 'Official disha-nirdesh'], language),
    localized([academicYear, ...sourcePeriods[academicYear] ?? []], language)].filter(Boolean).join(' · ')
}
