import { localized } from './labels.mjs'

const category = {
  matched: ['आपने बताया कि आप अनुसूचित जनजाति (ST) से हैं, जिसके छात्रों के लिए यह योजना है।', 'Aapne bataya ki aap Scheduled Tribe (ST) se hain, jiske students ke liye yeh scheme hai.'],
  unmet: ['यह योजना अनुसूचित जनजाति (ST) के छात्रों के लिए है। दर्ज श्रेणी मेल नहीं खाती।', 'Yeh scheme Scheduled Tribe (ST) students ke liye hai. Darj category match nahi karti.'],
  pending: ['पुष्टि करें कि आपकी सामाजिक श्रेणी अनुसूचित जनजाति (ST) है या नहीं।', 'Confirm karein ki aapki social category Scheduled Tribe (ST) hai ya nahi.'],
}

const ruleCopy = {
  'pre-matric': [
    category,
    {
      matched: ['आपकी दर्ज कक्षा प्रकाशित नियमों की कक्षा 9 या 10 की शर्त से मेल खाती है।', 'Aapki darj school class published rules ki Class 9 ya 10 ki shart se match karti hai.'],
      unmet: ['आपकी दर्ज कक्षा या मौजूदा शिक्षा का स्तर कक्षा 9 और 10 के दायरे से बाहर है।', 'Aapki darj class ya current education level Classes 9 aur 10 ke scope se bahar hai.'],
      pending: ['पुष्टि करें कि आप अभी कक्षा 9 या 10 में हैं।', 'Confirm karein ki aap abhi Class 9 ya 10 mein hain.'],
    },
    { pending: ['मौजूदा आय सीमा और पारिवारिक आय की गणना का तरीका जाँचें।', 'Current income limit aur parivaar ki aay calculate karne ka tareeka check karein.'] },
    {
      matched: ['आपने बताया कि आप भारत के किसी सरकारी या सरकार से मान्यता प्राप्त विद्यालय में पढ़ते हैं।', 'Aapne bataya ki aap India ke sarkari ya government-recognized school mein padhte hain.'],
      pending: ['पुष्टि करें कि आप भारत के किसी सरकारी या सरकार से मान्यता प्राप्त विद्यालय में पढ़ते हैं।', 'Confirm karein ki aap India ke sarkari ya government-recognized school mein padhte hain.'],
    },
    { pending: ['योजना प्रदाता से अपने अधिवास में अनुसूचित जनजाति की स्थिति की पुष्टि करें।', 'Scheme provider se apne domicile mein ST status confirm karein.'] },
    { pending: ['देखे गए दिशानिर्देश 2025–26 तक के हैं। अपने आवेदन वर्ष के नियमों और कक्षा दोहराने से जुड़ी पाबंदियों की पुष्टि करें।', 'Review ki gayi guidelines 2025–26 tak ki hain. Apne application year ke rules aur class repeat karne ki restrictions confirm karein.'] },
    { pending: ['प्रकाशित प्री-मैट्रिक नियम एक साथ छात्रवृत्तियाँ लेने पर रोक लगाते हैं। पुष्टि करें कि यह अलग छात्रवृत्ति है या उसी का नवीनीकरण।', 'Published Pre-Matric rules ek saath scholarships lene par restriction lagate hain. Confirm karein ki yeh alag award hai ya usi ka renewal.'] },
  ],
  'post-matric': [
    category,
    {
      matched: ['आपका दर्ज शिक्षा स्तर पोस्ट-मैट्रिक पढ़ाई के दायरे में है।', 'Aapka darj education level Post-Matric padhai ke scope mein hai.'],
      unmet: ['आपका मौजूदा शिक्षा स्तर पोस्ट-मैट्रिक पढ़ाई से नीचे है।', 'Aapka current education level Post-Matric padhai se neeche hai.'],
      pending: ['पुष्टि करें कि आपका मौजूदा पाठ्यक्रम पोस्ट-मैट्रिक स्तर का है।', 'Confirm karein ki aapka current course Post-Matric level ka hai.'],
    },
    { pending: ['आय की गणना और लागू छूट की पुष्टि करें। नियमों में अभिभावक के सहारे रहने वाले अनाथ छात्रों को छूट है।', 'Income calculation aur applicable exemption confirm karein. Guidelines mein guardian ke sahaare rehne wale orphan students ko chhoot hai.'] },
    {
      matched: ['आपने बताया कि आपने अर्हक परीक्षा, पाठ्यक्रम, संस्थान, अधिवास और बाकी लागू पोस्ट-मैट्रिक शर्तें आधिकारिक नियमों में जाँची हैं।', 'Aapne bataya ki qualifying exam, course, sansthaan, domicile aur baaki applicable Post-Matric shartein official guidelines mein check ki hain.'],
      pending: ['अर्हक परीक्षा, भारत में मान्यता प्राप्त पाठ्यक्रम और संस्थान, अधिवास और बाकी लागू शर्तें जाँचें, जिनमें टॉप क्लास के साथ छात्रवृत्ति लेने के नियम शामिल हैं।', 'Qualifying exam, India mein recognized course aur sansthaan, domicile aur baaki shartein confirm karein, including Top Class overlap.'],
    },
    { pending: ['पोस्ट-मैट्रिक में एक समय पर केवल एक छात्रवृत्ति या वजीफ़ा लिया जा सकता है। जाँचें कि आप छात्रवृत्तियों में से एक चुन सकते हैं या उसी का नवीनीकरण कर सकते हैं।', 'Post-Matric mein ek waqt par sirf ek scholarship ya stipend le sakte hain. Check karein ki awards mein se ek chun sakte hain ya wahi award renew kar sakte hain.'] },
  ],
  'top-class': [
    category,
    {
      matched: ['आपका दर्ज शिक्षा स्तर प्रकाशित स्नातक या स्नातकोत्तर नियमों से मेल खाता है।', 'Aapka darj education level published graduate ya postgraduate scope se match karta hai.'],
      unmet: ['आपका दर्ज पाठ्यक्रम विद्यालय स्तर का है। टॉप क्लास स्नातक और स्नातकोत्तर पढ़ाई के लिए है।', 'Aapka darj course school level ka hai. Top Class graduation aur postgraduation ki padhai cover karti hai.'],
      pending: ['पुष्टि करें कि जिस पाठ्यक्रम के लिए आवेदन कर रहे हैं, वह स्नातक या स्नातकोत्तर स्तर का है।', 'Confirm karein ki jis course ke liye apply kar rahe hain, woh graduate ya postgraduate level ka hai.'],
    },
    { pending: ['मौजूदा आय सीमा और लागू आय गणना जाँचें।', 'Current income limit aur applicable income calculation check karein.'] },
    {
      matched: ['आपने बताया कि आपने संस्थान, पाठ्यक्रम और प्रवेश की शर्तें जाँची हैं।', 'Aapne bataya ki sansthaan, course aur admission ki shartein check ki hain.'],
      pending: ['जाँचें कि मंत्रालय आपके संस्थान और पाठ्यक्रम को सूचीबद्ध करता है और आप प्रवेश की शर्तें पूरी करते हैं।', 'Check karein ki Mantralaya aapka sansthaan aur course list karta hai aur aap admission ki shartein poori karte hain.'],
    },
    { pending: ['देखे गए दिशानिर्देश 2025–26 तक के हैं। अपने आवेदन वर्ष के नियमों की पुष्टि करें।', 'Review ki gayi guidelines 2025–26 tak ki hain. Apne application year ke rules confirm karein.'] },
    { pending: ['प्रकाशित टॉप क्लास नियम उसी पढ़ाई के लिए केंद्र या राज्य सरकार की दूसरी छात्रवृत्ति पर रोक लगाते हैं। छात्रवृत्ति प्रदाता और पाठ्यक्रम की पुष्टि करें।', 'Published Top Class rules usi padhai ke liye doosri Central ya State Government scholarship par restriction lagate hain. Award provider aur course confirm karein.'] },
  ],
  nfst: [
    category,
    {
      matched: ['आपने बताया कि आप किसी अर्ह शोध कार्यक्रम में हैं या उसमें जाने की योजना है।', 'Aapne bataya ki aap qualifying research programme mein hain ya usmein jaane ka plan hai.'],
      unmet: ['आपने बताया कि इस शोधवृत्ति के दायरे में आने वाले शोध कार्यक्रम में जाने की आपकी योजना नहीं है।', 'Aapne bataya ki is fellowship ke scope mein aane wale research programme ka plan nahi hai.'],
      pending: ['बताएँ कि आप किसी अर्ह शोध कार्यक्रम में नामांकित हैं, प्रवेश पा चुके हैं या उसमें जाने की योजना है।', 'Batayein ki qualifying research programme mein enrolled hain, admission mila hai ya usmein jaane ka plan hai.'],
    },
    {
      matched: ['आपने बताया कि आपने स्नातकोत्तर अर्हता के अंक और आयु की शर्तें जाँची हैं।', 'Aapne bataya ki qualifying postgraduate marks aur umar ki shartein check ki hain.'],
      pending: ['आवेदन वर्ष के लिए स्नातकोत्तर अर्हता के अंक और आयु जाँचें। सामान्य प्रोफ़ाइल प्रतिशत से अर्हता पता नहीं चलती।', 'Application year ke liye qualifying postgraduate marks aur umar check karein. General profile percentage se qualification pata nahi chalti.'],
    },
    { pending: ['शोधवृत्ति प्रदाता से अर्ह प्रवेश और संस्थान की पुष्टि करें।', 'Fellowship provider se qualifying admission aur sansthaan confirm karein.'] },
    { pending: ['2021–22 से 2025–26 के दिशानिर्देशों में आय की कोई शर्त नहीं थी। अपने आवेदन वर्ष के नियमों की पुष्टि करें।', '2021–22 se 2025–26 ki guidelines mein income criterion nahi tha. Apne application year ke rules confirm karein.'] },
    { pending: ['प्रकाशित शोधवृत्ति नियम उसी पढ़ाई के लिए केंद्र या राज्य सरकार की दूसरी सहायता पर रोक लगाते हैं। सहायता प्रदाता और पाठ्यक्रम की पुष्टि करें।', 'Published fellowship rules usi padhai ke liye doosre Central ya State Government award par restriction lagate hain. Award provider aur course confirm karein.'] },
  ],
  nos: [
    category,
    {
      matched: ['आपने बताया कि आप विदेश में पढ़ते हैं या वहाँ पढ़ने की योजना है।', 'Aapne bataya ki aap videsh mein padhte hain ya wahan padhne ka plan hai.'],
      unmet: ['यह योजना विदेश में पढ़ाई के लिए है। आपने बताया कि आप विदेश में नहीं पढ़ रहे और ऐसी कोई योजना नहीं है।', 'Yeh scheme videsh mein padhai ke liye hai. Aapne bataya ki aap wahan nahi padh rahe aur aisa koi plan nahi hai.'],
      pending: ['पुष्टि करें कि आप विदेश में पढ़ रहे हैं या वहाँ पढ़ने की योजना है।', 'Confirm karein ki aap videsh mein padh rahe hain ya wahan padhne ka plan hai.'],
    },
    { pending: ['विदेश छात्रवृत्ति की मौजूदा आय सीमा, उसकी गणना और किसी लागू छूट की जाँच करें।', 'Overseas scholarship ki current income limit, calculation aur applicable exemption check karein.'] },
    {
      matched: ['आपने बताया कि आपने विदेशी कार्यक्रम, प्रवेश और योग्यताएँ जाँची हैं।', 'Aapne bataya ki overseas programme, admission aur qualifications check ki hain.'],
      pending: ['चयन वर्ष के नियमों से विदेश का कार्यक्रम, संस्थान, प्रवेश, आयु, अर्हक डिग्री और अंक जाँचें।', 'Selection year ke rules mein overseas programme, sansthaan, admission, umar, qualifying degree aur marks check karein.'],
    },
    { pending: ['अंक और प्रवेश की लागू शर्तों की पुष्टि योजना प्रदाता से करें। छूट प्रवेश और रैंकिंग पर निर्भर हो सकती है।', 'Applicable marks aur admission ki shartein scheme provider se confirm karein. Koi exception admission aur ranking par depend kar sakta hai.'] },
    { pending: ['2026–27 के चयन चक्र के विस्तृत नियम और संशोधन देखें, जिनमें पिछली छात्रवृत्तियाँ और पारिवारिक पाबंदियाँ शामिल हैं।', '2026–27 selection cycle ke detailed rules aur amendments check karein, including purane awards aur family restrictions.'] },
    { pending: ['प्रकाशित विदेश छात्रवृत्ति नियम उसी पढ़ाई के लिए केंद्र या राज्य सरकार की दूसरी छात्रवृत्ति पर रोक लगाते हैं। प्रदाता और पाठ्यक्रम की पुष्टि करें।', 'Published overseas guidelines usi padhai ke liye doosri Central ya State Government scholarship par restriction lagati hain. Award provider aur course confirm karein.'] },
  ],
}

const special = {
  incomeMissing: ['प्रकाशित सीमा से तुलना के लिए वार्षिक पारिवारिक आय दर्ज करें।', 'Published limit se compare karne ke liye saalana parivaar ki aay darj karein.'],
  incomeInvalid: ['पुष्टि करें कि वार्षिक पारिवारिक आय की राशि मान्य है और ऋणात्मक नहीं है।', 'Confirm karein ki saalana family income ki rakam valid hai aur negative nahi hai.'],
  schoolMismatch: ['दर्ज कक्षा और शिक्षा स्तर मेल नहीं खाते। प्रोफ़ाइल में दोनों फ़ील्ड जाँचें।', 'Darj class aur education level match nahi karte. Profile mein dono fields check karein.'],
  noConflict: ['आपने बताया कि अभी कोई छात्रवृत्ति नहीं मिल रही है।', 'Aapne bataya ki abhi koi scholarship nahi mil rahi hai.'],
  conflictMissing: ['पुष्टि करें कि अभी कोई छात्रवृत्ति या वजीफ़ा मिल रहा है या नहीं।', 'Confirm karein ki abhi koi scholarship ya stipend mil raha hai ya nahi.'],
}

const purposes = {
  socialCategory: ['यह योजना प्रकाशित सामाजिक श्रेणी के छात्रों के लिए है।', 'Yeh scheme published social category ke students ke liye hai.'],
  educationLevel: ['योजना पढ़ाई के तय स्तरों पर लागू होती है।', 'Scheme padhai ke specific levels cover karti hai.'],
  course: ['प्री-मैट्रिक योजना विद्यालय की तय कक्षाओं के लिए है।', 'Pre-Matric scheme school ki specific classes ke liye hai.'],
  familyIncome: ['प्रकाशित आय नियम योजना का आर्थिक दायरा तय करता है और इसमें छूट हो सकती है।', 'Published income rule financial scope tay karta hai aur ismein exemptions ho sakti hain.'],
  receivesScholarship: ['इन नियमों से तय होता है कि इस योजना के साथ दूसरी छात्रवृत्ति ले सकते हैं या नहीं।', 'Overlap rules tay karte hain ki is award ke saath doosra award le sakte hain ya nahi.'],
  postMatricConfirmed: ['अर्हक परीक्षा, मान्यता प्राप्त पाठ्यक्रम, अधिवास और एक साथ छात्रवृत्ति लेने के नियम तय करते हैं कि पढ़ाई योजना के दायरे में है या नहीं।', 'Qualifying exam, course recognition, domicile aur overlap rules tay karte hain ki padhai cover hoti hai ya nahi.'],
  preMatricSchool: ['दिए गए दिशानिर्देशों में विद्यालय की मान्यता एक शर्त है।', 'Cited guidelines mein school ki recognition ek shart hai.'],
  topClassCourse: ['मंत्रालय छात्रवृत्ति को सूचीबद्ध संस्थानों, पाठ्यक्रमों और अर्ह प्रवेशों तक सीमित रखता है।', 'Mantralaya awards ko listed sansthaan, courses aur qualifying admissions tak limit karta hai.'],
  fellowshipResearch: ['यह शोधवृत्ति अर्ह शोध कार्यक्रमों के लिए है।', 'Yeh fellowship qualifying research programmes ko support karti hai.'],
  fellowshipQualifications: ['अर्हक डिग्री के अंक और आयु से शोधवृत्ति की पात्रता पर असर पड़ता है।', 'Qualifying degree ke marks aur umar fellowship eligibility par asar daalte hain.'],
  studyAbroad: ['यह योजना विदेश में पढ़ाई के लिए सहायता देती है।', 'Yeh scheme videsh mein padhai support karti hai.'],
  overseasQualifications: ['चयन उस वर्ष के कार्यक्रम, प्रवेश और अर्ह शैक्षणिक योग्यताओं पर निर्भर है।', 'Selection relevant year ke programme, admission aur qualifying credentials par depend karta hai.'],
  official: ['आधिकारिक निर्णय से पहले योजना प्रदाता को इस शर्त की पुष्टि करनी होगी।', 'Official decision se pehle scheme provider ko is condition ko resolve karna hoga.'],
}

export function criterionText(criterion, language) {
  const original = criterion.explanation ?? criterion.message
  if (language === 'en') return original
  const { scholarshipId, reason, incomeLimit, historicalLimit } = criterion
  const rule = ruleCopy[scholarshipId]?.[criterion.ruleIndex ?? criterion.index]
  const pair = (values) => localized([undefined, ...values ?? []], language)
  if (reason === 'incomeWithin' || reason === 'incomeAbove') {
    const limit = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(incomeLimit)
    const within = reason === 'incomeWithin'
    const report = language === 'hi'
      ? `दर्ज आय ${historicalLimit ? 'पुराने दिशानिर्देशों में ' : ''}प्रकाशित ${limit} की वार्षिक सीमा ${within ? 'के भीतर है' : 'से अधिक है'}।`
      : `Darj aay ${historicalLimit ? 'purani guidelines mein ' : ''}published ${limit} ki saalana limit ${within ? 'ke andar hai' : 'se zyada hai'}.`
    return within ? report : `${report} ${pair(rule?.pending)}`
  }
  return pair(special[reason] ?? rule?.[reason]) ?? original
}

export function criterionPurpose(criterion, language) {
  return localized([criterion.whyItMatters, ...(purposes[criterion.field] ?? purposes.official)], language)
}
