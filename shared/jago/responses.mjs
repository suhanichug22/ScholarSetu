import { scholarships } from '../scholarships.mjs'
import { formatRecoveryPlans, recoveryHeading } from './recoveryResponses.mjs'
import { simulationCopy } from './simulationResponses.mjs'
import { documentName, scholarshipName } from './labels.mjs'

const copy = {
  en: {
    catalog: 'ScholarSetu covers these schemes.',
    chooseScheme: 'Which scholarship do you mean?',
    missingProfile: 'Complete your student profile so I can check preliminary eligibility.',
    eligibility: 'Here is your preliminary eligibility check.',
    documents: 'Here are the demo document requirements and your wallet status.',
    ready: 'Your draft meets the current demo readiness checks. Open the application to submit it yourself.',
    blocked: 'Your draft has unresolved demo readiness checks. Open the application to see the full checklist.',
    statuses: 'Here are your ScholarSetu demo applications for the current cycle.',
    alreadyProgressed: 'This application is no longer a draft. Check its saved status.',
    noApplication: 'I found no matching application in your current ScholarSetu demo cycle.',
    unsupported: 'I can help with scholarship information, preliminary eligibility, demo documents, readiness, or application status. For official deadlines, awards, or payments, check the official portal.',
    notice: 'Eligibility is preliminary. Document verification and application decisions are for the ScholarSetu demo only. They do not establish document authenticity or an official government award or payment.',
    suggestions: ['Tell me about Post-Matric Scholarship', 'Which scholarships am I eligible for?', 'What documents do I need for Post-Matric?', 'Is my Post-Matric application ready?', 'Track my application'],
    statusesByCode: {
      draft: 'Draft', submitted: 'Submitted', under_review: 'Under Review', approved: 'Demo Approved',
      rejected: 'Demo verification rejected', withdrawn: 'Withdrawn', missing: 'Missing', pending: 'Pending verification',
      manual_review: 'Awaiting manual demo review', verified: 'Demo verified', verified_unaccepted: 'Verification method needs review',
      'Potentially Eligible': 'Potentially eligible', 'Not Eligible': 'Preliminary mismatch', 'Needs Verification': 'Needs verification',
    },
  },
  hi: {
    catalog: 'ScholarSetu में ये योजनाएँ उपलब्ध हैं।',
    chooseScheme: 'आप किस छात्रवृत्ति के बारे में पूछ रहे हैं?',
    missingProfile: 'प्रारंभिक पात्रता जाँचने के लिए अपनी छात्र प्रोफ़ाइल पूरी करें।',
    eligibility: 'आपकी प्रारंभिक पात्रता जाँच के नतीजे ये हैं।',
    documents: 'ये डेमो के लिए ज़रूरी दस्तावेज़ और आपके वॉलेट में उनकी स्थिति हैं।',
    ready: 'आपका आवेदन डेमो में जमा करने के लिए तैयार है। उसे खोलकर खुद जमा करें।',
    blocked: 'डेमो आवेदन की कुछ जाँचें बाकी हैं। पूरी सूची देखने के लिए आवेदन खोलें।',
    statuses: 'इस डेमो चक्र में आपके ScholarSetu आवेदन ये हैं।',
    alreadyProgressed: 'यह आवेदन अब ड्राफ़्ट नहीं है। इसकी दर्ज स्थिति देखें।',
    noApplication: 'मौजूदा ScholarSetu डेमो चक्र में कोई मिलता-जुलता आवेदन नहीं मिला।',
    unsupported: 'मैं योजना की जानकारी, प्रारंभिक पात्रता, डेमो दस्तावेज़, आवेदन की तैयारी और स्थिति बता सकता हूँ। आधिकारिक अंतिम तिथि, पुरस्कार या भुगतान के लिए सरकारी पोर्टल देखें।',
    notice: 'पात्रता की जाँच प्रारंभिक है। दस्तावेज़ सत्यापन और आवेदन के निर्णय केवल ScholarSetu डेमो के लिए हैं। इनसे दस्तावेज़ की प्रामाणिकता, सरकारी छात्रवृत्ति या भुगतान की पुष्टि नहीं होती।',
    suggestions: ['पोस्ट मैट्रिक छात्रवृत्ति क्या है?', 'मैं किन छात्रवृत्तियों के लिए पात्र हूँ?', 'पोस्ट मैट्रिक के लिए कौन से दस्तावेज़ चाहिए?', 'क्या मेरा पोस्ट मैट्रिक आवेदन तैयार है?', 'मेरे आवेदन की स्थिति क्या है?'],
    statusesByCode: {
      draft: 'ड्राफ़्ट', submitted: 'जमा किया गया', under_review: 'समीक्षा में', approved: 'डेमो में स्वीकृत',
      rejected: 'डेमो में अस्वीकृत', withdrawn: 'वापस लिया गया', missing: 'उपलब्ध नहीं', pending: 'सत्यापन बाकी',
      manual_review: 'डेमो समीक्षा बाकी', verified: 'डेमो में सत्यापित', verified_unaccepted: 'सत्यापन का तरीका जाँचना बाकी',
      'Potentially Eligible': 'संभावित रूप से पात्र', 'Not Eligible': 'प्रारंभिक मानदंड से मेल नहीं', 'Needs Verification': 'जाँच आवश्यक',
    },
  },
  hinglish: {
    catalog: 'ScholarSetu par ye scholarship schemes available hain.',
    chooseScheme: 'Aap kaunsi scholarship ke baare mein pooch rahe hain?',
    missingProfile: 'Preliminary eligibility check ke liye apni student profile complete karein.',
    eligibility: 'Aapki preliminary eligibility check ka result yeh hai.',
    documents: 'Ye demo ke required documents aur aapke wallet ki status hain.',
    ready: 'Aapka draft demo checks pass karta hai. Application kholkar khud submit karein.',
    blocked: 'Aapke demo draft mein kuch checks baaki hain. Puri checklist ke liye application kholein.',
    statuses: 'Current demo cycle mein aapki ScholarSetu applications ye hain.',
    alreadyProgressed: 'Yeh application ab draft nahi hai. Iski saved status dekhein.',
    noApplication: 'Current ScholarSetu demo cycle mein aapki matching application nahi mili.',
    unsupported: 'Main scholarship info, preliminary eligibility, demo documents, readiness aur application status mein madad kar sakta hoon. Official deadline, award ya payment ke liye sarkari portal dekhein.',
    notice: 'Eligibility check preliminary hai. Document verification aur application decisions sirf ScholarSetu demo ke liye hain. Yeh document authenticity, sarkari scholarship award ya payment ki pushti nahi karte.',
    suggestions: ['Post-Matric Scholarship kya hai?', 'Mere liye kaunsi scholarship suitable hai?', 'Post-Matric ke liye kaunse documents chahiye?', 'Mera Post-Matric application ready hai kya?', 'Meri application ka status batao'],
    statusesByCode: {
      draft: 'Draft', submitted: 'Submit ho gaya', under_review: 'Review chal raha hai', approved: 'Demo mein approved',
      rejected: 'Demo mein rejected', withdrawn: 'Wapas liya gaya', missing: 'Document nahi mila', pending: 'Verification baaki hai',
      manual_review: 'Manual demo review baaki hai', verified: 'Demo mein verified', verified_unaccepted: 'Verification method check karna hai',
      'Potentially Eligible': 'Eligible ho sakte hain', 'Not Eligible': 'Preliminary criteria match nahi hue', 'Needs Verification': 'Check karna baaki hai',
    },
  },
}

const schemeSummaries = {
  'pre-matric': [
    'यह योजना अनुसूचित जनजाति के कक्षा 9 और 10 के छात्रों की पढ़ाई में सहायता देती है।',
    'Yeh scheme ST students ko Class 9 aur 10 ki padhai mein support karti hai.',
  ],
  'post-matric': [
    'यह योजना कक्षा 10 के बाद पढ़ाई जारी रखने वाले अनुसूचित जनजाति के छात्रों को सहायता देती है।',
    'Yeh scheme Class 10 ke baad padhai jaari rakhne wale ST students ko support karti hai.',
  ],
  'top-class': [
    'यह योजना तय संस्थानों में उच्च शिक्षा लेने वाले अनुसूचित जनजाति के छात्रों को सहायता देती है।',
    'Yeh scheme covered institutions mein higher education karne wale ST students ko support karti hai.',
  ],
  nfst: [
    'यह फेलोशिप भारत में उन्नत शोध करने वाले अनुसूचित जनजाति के छात्रों के लिए है।',
    'Yeh fellowship India mein advanced research karne wale ST students ke liye hai.',
  ],
  nos: [
    'यह योजना विदेश में स्नातकोत्तर पढ़ाई या शोध करने वाले अनुसूचित जनजाति के छात्रों को सहायता देती है।',
    'Yeh scheme abroad postgraduate padhai ya research karne wale ST students ko support karti hai.',
  ],
}

const decisions = {
  en: 'Demo Rejected', hi: 'डेमो में अस्वीकृत', hinglish: 'Demo mein rejected',
}

const blockerCopy = {
  profile: ['Complete the required profile fields.', 'प्रोफ़ाइल की ज़रूरी जानकारी भरें।', 'Required profile fields complete karein.'],
  preliminary_eligibility: ['Review the preliminary eligibility mismatch.', 'प्रारंभिक पात्रता में जो जानकारी मेल नहीं खाती, उसे देखें।', 'Preliminary eligibility mismatch check karein.'],
  scholarship_conflict: ['Check your current scholarship declaration.', 'मौजूदा छात्रवृत्ति की अपनी घोषणा जाँचें।', 'Current scholarship declaration check karein.'],
}

export function jagoStatus(code, language) {
  if (code === 'assumed_verified') return {
    en: 'Assumed verified for the demo', hi: 'डेमो के लिए सत्यापित माना गया', hinglish: 'Demo ke liye verified maana gaya',
  }[language]
  return copy[language].statusesByCode[code] ?? code
}

export function localizeResponse(answer, language) {
  const { intent, presentation, data, links, sources } = answer
  if (!presentation) return answer
  const scheme = scholarships.find(({ id }) => id === presentation.scholarshipId)
  return formatResponse({ intent, language }, { key: presentation.key, scheme, data, links, sources })
}

export function formatResponse({ intent, language }, { key, data, links = [], scheme, sources }) {
  const messages = copy[language]
  const labels = messages.statusesByCode
  const simulation = simulationCopy[language]
  let message = messages[key] ?? simulation[key]
  let suggestions = messages.suggestions
  let detailLines = []
  if (key === 'decisionExplanation') {
    const [plan] = formatRecoveryPlans([{ actions: data.recommendedActions }], language)
    data = { ...data, recommendedActions: plan.actions }
    const heading = {
      en: 'Preliminary eligibility based on your saved profile',
      hi: 'आपकी सहेजी गई प्रोफ़ाइल पर आधारित प्रारंभिक पात्रता',
      hinglish: 'Saved profile par aadharit preliminary eligibility',
    }
    message = `${heading[language]} — ${labels[data.preliminaryEligibility.status]}`
    links = [...new Set([...links, data.administrativeDecision?.link,
      ...plan.actions.map(({ link }) => link)].filter(Boolean))]
  }
  if (key === 'simulationResult') {
    const comparisons = data.comparisons.map((comparison) => {
      const [plan] = formatRecoveryPlans([{ actions: comparison.recommendedActions }], language)
      return { ...comparison, recommendedActions: plan.actions }
    })
    data = { ...data, comparisons }
    links = [...new Set(comparisons.flatMap(({ application, recommendedActions }) =>
      [application.link, ...recommendedActions.map(({ link }) => link)]))]
    detailLines = comparisons.map(({ scholarshipId, eligibility }) =>
      `${scholarshipName(scholarshipId, language)} — ${labels[eligibility.current.status]} → ${labels[eligibility.simulated.status]}`)
    if (data.assumptions.recheckPostMatric) detailLines.unshift(simulation.postMatricRecheck)
  }
  if (key === 'recoveryPlan') {
    const plans = formatRecoveryPlans(data.plans, language)
    data = { plans }
    message = recoveryHeading(language)
    links = [...new Set(plans.flatMap((plan) => [plan.link, ...plan.actions.map(({ link }) => link)]))]
    detailLines = plans.flatMap(({ scholarshipId, status, actions }) => [
      ...(scholarshipId ? [[scholarshipName(scholarshipId, language), status === 'rejected' ? decisions[language] : labels[status]].filter(Boolean).join(' — ')] : []),
      ...actions.map(({ reason, nextStep }) => `• ${reason} ${nextStep}`),
    ])
  } else {
    const recoveryPrompt = {
      en: 'Give me a scholarship recovery plan',
      hi: 'मेरी छात्रवृत्ति की सुधार योजना बताइए',
      hinglish: 'Meri scholarship recovery plan batao',
    }
    suggestions = [...suggestions, recoveryPrompt[language]]
  }
  if (key === 'schemeInfo') {
    message = language === 'en' ? scheme.description : schemeSummaries[scheme.id][language === 'hi' ? 0 : 1]
  }
  const documentLine = ({ documentType, status, acceptedForDemo }) => {
    const documentLabel = documentName(documentType, language)
    const statusCode = status === 'verified' && !acceptedForDemo ? 'verified_unaccepted' : status
    return `${documentLabel} — ${labels[statusCode]}`
  }
  const lines = [
    ...(data?.scholarships ?? []).map(({ id }) => scholarshipName(id, language)),
    ...(data?.evaluations ?? []).map(({ scholarshipId, status }) => `${scholarshipName(scholarshipId, language)} — ${labels[status]}`),
    ...(data?.applications ?? []).map(({ scholarshipId, status }) => `${scholarshipName(scholarshipId, language)} — ${status === 'rejected' ? decisions[language] : labels[status]}`),
    ...(data?.documents ?? []).map(documentLine),
    ...(data?.blockers ?? []).map((blocker) => blocker.documentType ? documentLine(blocker)
      : blockerCopy[blocker.code]?.[language === 'en' ? 0 : language === 'hi' ? 1 : 2]).filter(Boolean),
  ]

  return {
    intent, language, mode: 'demo',
    message: [message, ...lines, ...detailLines].join('\n'),
    notice: intent === 'simulate_decision' ? simulation.notice : messages.notice,
    data: data ?? {},
    links, sources, suggestions, presentation: { key, scholarshipId: scheme?.id ?? null },
  }
}
