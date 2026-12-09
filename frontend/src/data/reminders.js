import { documentName, fieldName, localized, scholarshipName } from '../../../shared/jago/labels.mjs'
import { jagoLanguageTag } from './jago.js'

const labels = {
  title: ['Smart Reminders', 'स्मार्ट रिमाइंडर', 'Smart Reminders'],
  all: ['All', 'सभी', 'Sabhi'],
  unread: ['Unread', 'अपठित', 'Unread'],
  language: ['Reminder language', 'रिमाइंडर की भाषा', 'Reminders ki bhasha'],
  markRead: ['Mark as read', 'पढ़ा हुआ चिह्नित करें', 'Read mark karein'],
  saving: ['Saving…', 'सहेजा जा रहा है…', 'Save ho raha hai…'],
  loading: ['Loading reminders…', 'रिमाइंडर लोड हो रहे हैं…', 'Reminders load ho rahe hain…'],
  empty: ['You’re all caught up. No active reminders.', 'फ़िलहाल कोई सक्रिय रिमाइंडर नहीं है।', 'Filhaal koi active reminder nahi hai.'],
  emptyUnread: ['You have no unread reminders.', 'आपका कोई अपठित रिमाइंडर नहीं है।', 'Aapka koi unread reminder nahi hai.'],
  loadError: ['Unable to refresh reminders.', 'रिमाइंडर रीफ़्रेश नहीं हो सके।', 'Reminders refresh nahi ho sake.'],
  readError: ['Unable to mark the reminder as read. Try again.', 'रिमाइंडर को पढ़ा हुआ चिह्नित नहीं कर सके। फिर कोशिश करें।', 'Reminder ko read mark nahi kar sake. Dobara koshish karein.'],
  changed: ['This reminder changed. Check the refreshed list.', 'यह रिमाइंडर बदल गया है। नई सूची देखें।', 'Yeh reminder badal gaya hai. Nayi list dekhein.'],
  retry: ['Try again', 'फिर कोशिश करें', 'Dobara koshish karein'],
  view: ['View reminders', 'रिमाइंडर देखें', 'Reminders dekhein'],
  high: ['High priority', 'उच्च प्राथमिकता', 'High priority'],
  medium: ['Medium priority', 'मध्यम प्राथमिकता', 'Medium priority'],
  low: ['Low priority', 'कम प्राथमिकता', 'Low priority'],
  profile: ['Profile', 'प्रोफ़ाइल', 'Profile'],
  document: ['Documents', 'दस्तावेज़', 'Documents'],
  draft: ['Draft', 'ड्राफ़्ट', 'Draft'],
  status: ['Application update', 'आवेदन की स्थिति', 'Application update'],
  deadline: ['Deadline', 'अंतिम तिथि', 'Deadline'],
  updateProfile: ['Update profile', 'प्रोफ़ाइल अपडेट करें', 'Profile update karein'],
  openWallet: ['Open Document Wallet', 'दस्तावेज़ वॉलेट खोलें', 'Document Wallet kholein'],
  openDraft: ['Open draft', 'ड्राफ़्ट खोलें', 'Draft kholein'],
  openApplication: ['View application', 'आवेदन देखें', 'Application dekhein'],
  complete_profile: ['Complete your profile', 'अपनी प्रोफ़ाइल पूरी करें', 'Apni profile poori karein'],
  upload_document: ['Upload a required document', 'ज़रूरी दस्तावेज़ अपलोड करें', 'Zaroori document upload karein'],
  replace_document: ['Replace a rejected document', 'अस्वीकृत दस्तावेज़ बदलें', 'Rejected document badlein'],
  continue_draft: ['Continue your draft', 'अपना ड्राफ़्ट जारी रखें', 'Apna draft jaari rakhein'],
  application_status: ['Check your application status', 'अपने आवेदन की स्थिति देखें', 'Apni application ka status dekhein'],
  upcomingDeadline: ['Upcoming scholarship deadline', 'छात्रवृत्ति की आगामी अंतिम तिथि', 'Scholarship ki aane wali deadline'],
  unknown: ['Review this reminder', 'यह रिमाइंडर देखें', 'Yeh reminder dekhein'],
  incomplete: ['Review the remaining readiness steps.', 'तैयारी के बाकी चरण देखें।', 'Readiness ke baaki steps dekhein.'],
  inactive: ['This draft has been inactive.', 'यह ड्राफ़्ट निष्क्रिय है।', 'Yeh draft inactive hai.'],
  lastActivity: ['Last recorded update', 'आखिरी दर्ज अपडेट', 'Aakhiri recorded update'],
  remarks: ['Review remarks', 'समीक्षा टिप्पणी', 'Review remarks'],
  submitted: ['Submitted', 'जमा किया गया', 'Submit ho gaya'],
  under_review: ['Under review', 'समीक्षा जारी है', 'Review chal raha hai'],
  approved: ['Demo approved', 'डेमो स्वीकृत', 'Demo approve ho gaya'],
  rejected: ['Demo rejected', 'डेमो अस्वीकृत', 'Demo reject ho gaya'],
  withdrawn: ['Withdrawn', 'वापस लिया गया', 'Waapas liya gaya'],
}

export function reminderLabel(key, language) {
  return localized(labels[key], language) ?? ''
}

export function unreadReminderLabel(count, language) {
  const number = new Intl.NumberFormat(jagoLanguageTag(language)).format(count)
  return localized([`${number} unread ${count === 1 ? 'reminder' : 'reminders'}`, `${number} अपठित रिमाइंडर`,
    `${number} unread ${count === 1 ? 'reminder' : 'reminders'}`], language)
}

const presentation = {
  complete_profile: ['profile', 'updateProfile'],
  upload_document: ['document', 'openWallet'],
  replace_document: ['document', 'openWallet'],
  continue_draft: ['draft', 'openDraft'],
  application_status: ['status', 'openApplication'],
  deadline: ['deadline', 'openDraft'],
}

function formatReminderDate(value, language) {
  const date = new Date(value)
  if (!value || !Number.isFinite(date.valueOf())) return ''
  return new Intl.DateTimeFormat(jagoLanguageTag(language), {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
  }).format(date) + ' IST'
}

export function describeReminder({ kind, details = {}, actionLink }, language) {
  const [category, action] = Object.hasOwn(presentation, kind) ? presentation[kind] : []
  const label = key => reminderLabel(key, language)
  const scholarshipIds = details.scholarshipIds ?? (details.scholarshipId ? [details.scholarshipId] : [])
  const schemes = scholarshipIds.map(id => scholarshipName(id, language)).join(' · ')
  const fields = details.fields?.map(field => fieldName(field, language)).join(', ')
  const document = details.documentType && documentName(details.documentType, language)
  const activity = formatReminderDate(details.lastActivityAt, language)
  const lines = [
    fields, document, details.incomplete && label('incomplete'), details.inactive && label('inactive'),
    activity && `${label('lastActivity')} · ${activity}`, label(details.status),
    formatReminderDate(details.timestamp ?? details.closesAt, language),
  ].filter(Boolean)
  const safeActionLink = ['/profile', '/documents'].includes(actionLink) ||
    /^\/applications\/[a-f\d]{24}$/i.test(actionLink ?? '')

  return {
    title: label(kind === 'deadline' ? 'upcomingDeadline' : kind) || label('unknown'),
    category: label(category), schemes, lines, remarks: details.remarks,
    actionLabel: label(action), actionLink: action && safeActionLink ? actionLink : null,
  }
}
