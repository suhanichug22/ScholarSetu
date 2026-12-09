import { jagoLanguages } from '../../../shared/jago/labels.mjs'

const aliases = {
  'pre-matric': /\bpre\s*matric\b|प्री\s*मैट्रिक|पूर्व\s*मैट्रिक/,
  'post-matric': /\bpost\s*matric\b|पोस्ट\s*मैट्रिक|मैट्रिक\s*के\s*बाद/,
  'top-class': /\btop\s*class\b|टॉप\s*क्लास/,
  nfst: /\bnfst\b|\bnational fellowship\b|राष्ट्रीय फेलोशिप|एनएफएसटी/,
  nos: /\bnos\b|\boverseas scholarship\b|विदेशी छात्रवृत्ति|राष्ट्रीय ओवरसीज|एनओएस/,
}

export const languages = jagoLanguages

export function detectIntent(message, requestedLanguage) {
  const text = message.normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
  const language = requestedLanguage ?? (/\p{Script=Devanagari}/u.test(text) ? 'hi'
    : /\b(kya|kaise|kaun\w*|mera|meri|mere|batao|chahiye|chahie|hai|hain|check karo|hoga|ke liye|karna|sudhar\w*|agar|kyun|kyon|samjha\w*)\b/.test(text)
      ? 'hinglish' : 'en')
  const schemes = Object.keys(aliases).filter((id) => aliases[id].test(text))
  if (/\b(deadlines?|last date|due date|payment\w*|disburse\w*|bank|stipend|award amount|fees?|amount|kab|kitn[aei]|official status)\b|अंतिम तिथि|आखिरी तारीख|भुगतान|पैसे|राशि|बैंक|कब/.test(text)) {
    return { intent: 'unsupported', language }
  }
  if (/\b(what if|decision simulat\w*|simulat\w* (?:my |scholarship )?eligibility|hypothetical scenario|agar\b.*\b(?:income|scholarship|education|document)\b)\b|अगर.*(?:आय|पात्रता|छात्रवृत्ति|दस्तावेज़)|काल्पनिक स्थिति|क्या होगा अगर/.test(text)) {
    return { intent: 'simulate_decision', language }
  }
  if (schemes.length > 1) return { intent: 'clarify', language, schemes }
  const scholarshipId = schemes[0]
  if (/\b(explain\b.*\b(?:eligibility|decision|rejection|scholarship|readiness)|why\b.*\b(?:ineligible|eligible|qualify|rejected|denied)|(?:eligibility|decision|reject\w*)\b.*\b(?:kyun|kyon|samjha\w*))\b|(?:पात्रता|निर्णय|अस्वीकृत).*(?:समझा|क्यों|कारण)|क्यों.*(?:पात्र|अस्वीकृत)/u.test(text)) {
    return { intent: 'explain_decision', language, scholarshipId }
  }
  let intent = 'unsupported'
  if (/\b(recovery plan(?:ner)?|action plan|next steps?|what should i (?:do|fix) next|(?:fix|improve) my (?:scholarship )?(?:application|draft)|(?:application|scholarship).*(?:kaise (?:theek|sudhar\w*)|kya karna))\b|सुधार योजना|कार्य योजना|अगले कदम|आगे क्या कर|आवेदन कैसे सुधार/.test(text)) {
    intent = 'recovery_plan'
  } else if (/\b(ready|readiness|blockers?|can i submit|submit kar|submit ho|what is missing from my application)\b|जमा कर सक|आवेदन तैयार|सबमिट कर|क्या बाकी/.test(text)) {
    intent = 'readiness'
  } else if (/\b(status|track\w*|approved|rejected|under review|manzoor|where is my application|application progress)\b|स्थिति|स्टेटस|मंजूर|स्वीकृत|अस्वीकृत|आवेदन की प्रगति/.test(text)) {
    intent = 'application_status'
  } else if (/\b(documents?|certificates?|papers?|dastave[sz]|kagaz\w*|kaagaz\w*|what (do|should) i (need to )?upload)\b|दस्तावेज|प्रमाण\s*पत्र|कागज़|कागज/.test(text)) {
    intent = 'required_documents'
  } else if (/\b(eligibl\w*|qualif\w*|recommend\w*|suit\w*|yogya|patrata|kaun\w* scholarship)\b|पात्र|योग्य|कौन\s*सी\s*छात्रवृत्ति/.test(text)) {
    intent = 'eligibility'
  } else if (scholarshipId || /\b(scholarships?|fellowships?)\b|छात्रवृत्ति|स्कॉलरशिप/.test(text)) {
    intent = 'scholarship_info'
  }
  return { intent, language, scholarshipId }
}
