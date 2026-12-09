import { jagoCopy } from '../data/jago.js'
import { jagoLanguages, localized, scholarshipName } from '../../../shared/jago/labels.mjs'

export const jagoPreferenceKey = 'scholarsetu.jago.language'
export const jagoLanguageChange = 'scholarsetu:jago-language-change'
let currentLanguage = 'en'

export function readJagoLanguage(fallback = 'en') {
  try {
    const stored = localStorage.getItem(jagoPreferenceKey)
    if (jagoLanguages.includes(stored)) return stored
  } catch {
    // Chat remains available when browser storage is blocked.
    return fallback
  }
  return 'en'
}

export function readSharedJagoLanguage() {
  return readJagoLanguage(currentLanguage)
}

export function storeJagoLanguage(language) {
  if (!jagoLanguages.includes(language)) return
  currentLanguage = language
  try {
    localStorage.setItem(jagoPreferenceKey, language)
  } catch {
    // The selection still applies for the current page.
  }
  globalThis.window?.dispatchEvent(new Event(jagoLanguageChange))
}

const normalize = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
const approvedQuestions = new Map()

function addQuestion(versions, aliases = []) {
  for (const text of [...versions, ...aliases]) approvedQuestions.set(normalize(text), versions)
}

for (let index = 0; index < jagoCopy.en.prompts.length; index++) {
  addQuestion(jagoLanguages.map((language) => jagoCopy[language].prompts[index]))
}
addQuestion(['Track my application', 'मेरे आवेदन की स्थिति क्या है?', 'Meri application ka status batao'])
addQuestion(['What if my income changes?', 'अगर मेरी आय बदल जाए तो क्या होगा?', 'Agar meri income badal jaye to kya hoga?'])

const schemeAliases = {
  'pre-matric': ['Pre-Matric', 'प्री मैट्रिक', 'पूर्व मैट्रिक'],
  'post-matric': ['Post-Matric', 'पोस्ट मैट्रिक', 'मैट्रिक के बाद'],
  'top-class': ['Top Class', 'टॉप क्लास'],
  nfst: ['NFST', 'National Fellowship', 'राष्ट्रीय फेलोशिप', 'एनएफएसटी'],
  nos: ['NOS', 'National Overseas Scholarship', 'विदेशी छात्रवृत्ति', 'एनओएस'],
}

for (const [id, aliases] of Object.entries(schemeAliases)) {
  const [en, hi, mixed] = jagoLanguages.map((language) => scholarshipName(id, language))
  const templates = [
    [(name) => `Tell me about ${name}`, (name) => `${name} क्या है?`, (name) => `${name} kya hai?`],
    [(name) => `Explain my eligibility for ${name}`, (name) => `${name} के लिए मेरी पात्रता समझाइए`, (name) => `${name} ke liye meri eligibility samjhao`],
    [(name) => `What documents do I need for ${name}?`, (name) => `${name} के लिए कौन से दस्तावेज़ चाहिए?`, (name) => `${name} ke liye kaunse documents chahiye?`],
    [(name) => `Is my ${name} application ready?`, (name) => `क्या मेरा ${name} आवेदन तैयार है?`, (name) => `Mera ${name} application ready hai kya?`],
    [(name) => `Am I eligible for ${name}?`, (name) => `क्या मैं ${name} के लिए पात्र हूँ?`, (name) => `Kya main ${name} ke liye eligible hoon?`],
  ]
  for (const template of templates) {
    addQuestion(template.map((render, index) => render([en, hi, mixed][index])),
      [...aliases, en, hi, mixed].flatMap((name) => template.map((render) => render(name))))
  }
  addQuestion([`Explain my ${en} eligibility`, `${hi} की पात्रता समझाइए`, `${mixed} eligibility samjhao`],
    aliases.flatMap((name) => [`Explain my ${name} eligibility`, `${name} की पात्रता समझाइए`, `${name} eligibility samjhao`]))
}

export function displayJagoQuestion(turn, language) {
  if (turn.scenario) return { text: jagoCopy[language].scenario, original: false, language }
  const translations = approvedQuestions.get(normalize(turn.originalQuestion))
  if (translations) return { text: localized(translations, language), original: false, language }
  // A script match can identify Devanagari. Roman text may mix multiple languages.
  return { text: turn.originalQuestion, original: true,
    language: /\p{Script=Devanagari}/u.test(turn.originalQuestion) ? 'hi' : undefined }
}
