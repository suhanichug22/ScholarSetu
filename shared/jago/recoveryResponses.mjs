import { documentName, fieldName } from './labels.mjs'
import { criterionText } from './criteria.mjs'

const copy = {
  en: {
    heading: 'Here are your preliminary scholarship recovery steps, ordered by priority for each plan.',
    complete_profile: ['Required profile information is missing', 'Fill in the listed fields in your student profile.'],
    missing_declaration: ['Your current scholarship declaration is missing', 'Record whether you currently receive a scholarship or stipend.'],
    scholarship_conflict: ['Your profile declares a current scholarship', 'Keep your declaration accurate and ask the scheme provider whether the awards can overlap.'],
    document_missing: ['The required document is missing from your wallet', 'Upload this document in your Document Wallet.'],
    document_pending: ['This document is awaiting verification', 'Open the document and request verification or manual demo review.'],
    document_rejected: ['This document was rejected during demo verification', 'Check the feedback in your wallet, replace the document and request verification again.'],
    document_manual_review: ['Manual demo review is pending', 'Check the document in your wallet for review updates.'],
    document_verified: ['The wallet shows verification, but the method does not satisfy readiness', 'Open the document in your wallet and check the recorded verification method.'],
    document_review: ['The saved wallet status needs review', 'Open the document in your wallet to check the recorded status.'],
    eligibility_mismatch: ['A preliminary requirement does not match your profile', 'Review the requirement and correct your profile only if the information is inaccurate. Confirm scheme scope with the provider.'],
    eligibility_missing: ['A preliminary requirement needs more information', 'Complete the missing answers in your profile and review the scheme criteria.'],
    eligibility_review: ['A preliminary requirement needs confirmation', 'Check this criterion against the scheme rules for your application year.'],
    official_checks: ['Some criteria need official confirmation or are based on earlier guidance', 'Check the linked scheme guidance and confirm the current conditions with the provider.'],
    track_submission: ['Your demo application has already been submitted', 'Open your application to track its recorded status.'],
    demo_decision: ['The saved decision is for demonstration only', 'Open your application to review the demo decision. Use the scheme provider for official decisions.'],
    withdrawn: ['Your demo application is withdrawn', 'Open the application to review its saved status.'],
    start_draft: ['There is no matching draft in the current demo cycle', 'Review the scheme and start a demo draft yourself if you wish to proceed.'],
    browse_scholarships: ['There is no application in the current demo cycle', 'Browse scholarships and choose one for a scheme-specific checklist.'],
    review_draft: ['Your draft meets the current demo readiness checks', 'Review the draft and submit it yourself if you wish to proceed in the demo.'],
  },
  hi: {
    heading: 'हर योजना के लिए प्राथमिकता के क्रम में आपके शुरुआती कदम ये हैं।',
    complete_profile: ['प्रोफ़ाइल में ज़रूरी जानकारी बाकी है', 'दिए गए फ़ील्ड छात्र प्रोफ़ाइल में भरें।'],
    missing_declaration: ['मौजूदा छात्रवृत्ति की घोषणा बाकी है', 'दर्ज करें कि आपको अभी कोई छात्रवृत्ति या वजीफ़ा मिलता है या नहीं।'],
    scholarship_conflict: ['प्रोफ़ाइल में मौजूदा छात्रवृत्ति दर्ज है', 'घोषणा सही रखें और योजना प्रदाता से पूछें कि क्या दोनों छात्रवृत्तियाँ साथ ली जा सकती हैं।'],
    document_missing: ['ज़रूरी दस्तावेज़ वॉलेट में नहीं है', 'दस्तावेज़ वॉलेट में इसे अपलोड करें।'],
    document_pending: ['इस दस्तावेज़ का सत्यापन बाकी है', 'दस्तावेज़ खोलकर सत्यापन या मैन्युअल डेमो समीक्षा का अनुरोध करें।'],
    document_rejected: ['दस्तावेज़ डेमो सत्यापन में अस्वीकृत हुआ', 'वॉलेट में टिप्पणी देखें, दस्तावेज़ बदलें और फिर से सत्यापन का अनुरोध करें।'],
    document_manual_review: ['मैन्युअल डेमो समीक्षा बाकी है', 'समीक्षा की ताज़ा स्थिति वॉलेट में देखें।'],
    document_verified: ['वॉलेट में सत्यापन दर्ज है, पर उसका तरीका डेमो के लिए मान्य नहीं है', 'वॉलेट में दस्तावेज़ खोलकर सत्यापन का तरीका जाँचें।'],
    document_review: ['वॉलेट में दर्ज स्थिति की जाँच बाकी है', 'दर्ज स्थिति देखने के लिए वॉलेट में दस्तावेज़ खोलें।'],
    eligibility_mismatch: ['एक प्रारंभिक मानदंड आपकी प्रोफ़ाइल से मेल नहीं खाता', 'मानदंड देखें। जानकारी गलत हो तभी उसे सुधारें और योजना प्रदाता से नियम की पुष्टि करें।'],
    eligibility_missing: ['प्रारंभिक पात्रता के लिए और जानकारी चाहिए', 'प्रोफ़ाइल में बाकी जवाब भरें और योजना के मानदंड देखें।'],
    eligibility_review: ['एक प्रारंभिक मानदंड की पुष्टि बाकी है', 'अपने आवेदन वर्ष के नियमों में यह मानदंड जाँचें।'],
    official_checks: ['कुछ मानदंडों की आधिकारिक पुष्टि बाकी है या वे पुराने दिशानिर्देशों पर आधारित हैं', 'योजना के दिशानिर्देश देखें और प्रदाता से मौजूदा शर्तों की पुष्टि करें।'],
    track_submission: ['डेमो आवेदन पहले ही जमा हो चुका है', 'आवेदन खोलकर उसकी दर्ज स्थिति देखें।'],
    demo_decision: ['दर्ज निर्णय केवल प्रदर्शन के लिए है', 'डेमो निर्णय देखने के लिए आवेदन खोलें। आधिकारिक निर्णय योजना प्रदाता से जानें।'],
    withdrawn: ['डेमो आवेदन वापस लिया जा चुका है', 'दर्ज स्थिति देखने के लिए आवेदन खोलें।'],
    start_draft: ['मौजूदा डेमो चक्र में इस योजना का ड्राफ़्ट नहीं है', 'योजना की जानकारी देखें और आगे बढ़ना चाहें तो खुद डेमो ड्राफ़्ट बनाएँ।'],
    browse_scholarships: ['मौजूदा डेमो चक्र में कोई आवेदन नहीं है', 'छात्रवृत्तियाँ देखें और उसकी जाँच सूची के लिए एक योजना चुनें।'],
    review_draft: ['आपका ड्राफ़्ट मौजूदा डेमो जाँचें पूरी करता है', 'ड्राफ़्ट की समीक्षा करें और डेमो में आगे बढ़ना चाहें तो खुद जमा करें।'],
  },
  hinglish: {
    heading: 'Har plan ke liye aapke preliminary steps priority ke order mein hain.',
    complete_profile: ['Profile ki zaroori information baaki hai', 'Listed fields apni student profile mein fill karein.'],
    missing_declaration: ['Current scholarship declaration baaki hai', 'Darj karein ki abhi koi scholarship ya stipend milta hai ya nahi.'],
    scholarship_conflict: ['Aapki profile mein current scholarship darj hai', 'Declaration sahi rakhein aur scheme provider se poochhein ki dono scholarships saath le sakte hain ya nahi.'],
    document_missing: ['Required document wallet mein nahi mila', 'Is document ko apne Document Wallet mein upload karein.'],
    document_pending: ['Is document ka verification baaki hai', 'Document kholkar verification ya manual demo review request karein.'],
    document_rejected: ['Document demo verification mein reject hua', 'Wallet mein feedback dekhein, document replace karein aur dobara verification request karein.'],
    document_manual_review: ['Manual demo review baaki hai', 'Review ka update wallet mein dekhein.'],
    document_verified: ['Wallet mein verification darj hai, par method demo checks ke liye accepted nahi hai', 'Wallet mein document kholkar verification method check karein.'],
    document_review: ['Wallet mein saved status check karna hai', 'Recorded status dekhne ke liye wallet mein document kholein.'],
    eligibility_mismatch: ['Ek preliminary requirement aapki profile se match nahi karti', 'Requirement dekhein. Sirf galat information sudharein aur scheme provider se rule confirm karein.'],
    eligibility_missing: ['Preliminary requirement ke liye aur information chahiye', 'Profile mein missing answers fill karein aur scheme criteria dekhein.'],
    eligibility_review: ['Ek preliminary requirement confirm karni hai', 'Apne application year ke scheme rules mein yeh criterion check karein.'],
    official_checks: ['Kuch criteria official confirmation maangte hain ya purane guidelines par based hain', 'Scheme guidelines dekhein aur provider se current conditions confirm karein.'],
    track_submission: ['Demo application pehle hi submit ho chuki hai', 'Recorded status dekhne ke liye application kholein.'],
    demo_decision: ['Saved decision sirf demonstration ke liye hai', 'Demo decision dekhne ke liye application kholein. Official decision scheme provider se confirm karein.'],
    withdrawn: ['Demo application wapas li ja chuki hai', 'Saved status dekhne ke liye application kholein.'],
    start_draft: ['Current demo cycle mein is scheme ka draft nahi mila', 'Scheme dekhein aur agar aage badhna hai to khud demo draft banayein.'],
    browse_scholarships: ['Current demo cycle mein koi application nahi mili', 'Scholarships browse karein aur uski checklist ke liye ek scheme choose karein.'],
    review_draft: ['Aapka draft current demo checks pass karta hai', 'Draft review karein aur agar demo mein aage badhna hai to khud submit karein.'],
  },
}

export function formatRecoveryPlans(plans, language) {
  return plans.map((plan) => ({
    ...plan,
    actions: plan.actions.map((action) => {
      const [reason, nextStep] = copy[language][action.code] ?? copy[language].document_review
      const subjects = action.fields?.map((field) => fieldName(field, language))
        ?? (action.documentType ? [documentName(action.documentType, language)] : [])
      const details = action.criteria?.map((criterion) => criterionText(criterion, language)) ?? []
      return {
        ...action,
        reason: [subjects.length ? `${reason} (${subjects.join(', ')}).` : `${reason}.`, ...details]
          .filter(Boolean).join(' '),
        nextStep,
      }
    }),
  }))
}

export function recoveryHeading(language) {
  return copy[language].heading
}
