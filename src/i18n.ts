import { create } from 'zustand';

/* English ↔ Hindi. Strings are keyed by their English text, so anything not yet
   translated simply shows in English. */

export type Lang = 'en' | 'hi';

const HI: Record<string, string> = {
  // Navigation
  'Home': 'होम', 'Doctors Online': 'ऑनलाइन डॉक्टर', 'Ask Veda AI': 'वेदा AI से पूछें', 'Subscription': 'सदस्यता',
  'Appointments': 'अपॉइंटमेंट', 'Symptom search': 'लक्षण खोजें', 'Ask a Doctor': 'डॉक्टर से पूछें', 'Prescriptions': 'पर्चे',
  'Medicines': 'दवाइयाँ', 'Health Timeline': 'स्वास्थ्य टाइमलाइन', 'Health Tracker': 'हेल्थ ट्रैकर', 'Family': 'परिवार',
  'My Records': 'मेरी रिपोर्ट', 'Medical History': 'मेडिकल हिस्ट्री', 'Profile': 'प्रोफ़ाइल', 'Help & complaints': 'सहायता और शिकायत',
  'Sign out': 'साइन आउट', 'Patient': 'मरीज़', 'Language': 'भाषा', 'Booking for': 'किसके लिए',
  'Myself': 'मैं ख़ुद', 'Manage family': 'परिवार संभालें',
  // Emergency
  'Medical emergency? Call 112 now': 'मेडिकल इमरजेंसी? अभी 112 पर कॉल करें', 'Call 112': '112 पर कॉल करें',
  'Ambulance 108': 'एम्बुलेंस 108', 'Nearest hospitals & trauma centres': 'नज़दीकी अस्पताल और ट्रॉमा सेंटर',
  'Not an emergency? Talk to a doctor online': 'इमरजेंसी नहीं है? डॉक्टर से ऑनलाइन बात करें',
  // Appointments
  'My Appointments': 'मेरे अपॉइंटमेंट', 'Upcoming': 'आने वाले', 'Past': 'पिछले', '+ Book appointment': '+ अपॉइंटमेंट बुक करें',
  'Chat': 'चैट', 'Join video': 'वीडियो से जुड़ें', 'Reschedule': 'समय बदलें', 'Cancel': 'रद्द करें', 'Book again': 'फिर से बुक करें',
  'Rate consultation': 'रेटिंग दें', 'Video': 'वीडियो', 'Phone': 'फ़ोन', 'Clinic': 'क्लिनिक', 'Ongoing': 'जारी', 'No-show': 'नहीं आए', 'Care plan': 'केयर प्लान', 'Details': 'विवरण',
  'Awaiting payment': 'भुगतान बाकी', 'Awaiting doctor': 'डॉक्टर की पुष्टि बाकी', 'Confirmed': 'पक्का', 'Booked': 'बुक हुआ', 'Completed': 'पूरा हुआ', 'Cancelled': 'रद्द',
  'Fill the 2-minute pre-consultation form so your doctor is prepared →': '2 मिनट का फ़ॉर्म भरें ताकि डॉक्टर पहले से तैयार रहें →',
  'Pre-consultation form sent to the doctor · tap to update': 'फ़ॉर्म डॉक्टर को भेजा गया · बदलने के लिए टैप करें',
  // Care sheet / form
  'Before consultation': 'परामर्श से पहले', 'What\'s the main problem? *': 'मुख्य समस्या क्या है? *', 'Since when?': 'कब से?',
  'Symptoms': 'लक्षण', 'Any of these right now?': 'क्या अभी इनमें से कुछ है?', 'Readings, if you have them': 'रीडिंग (अगर हों)',
  'Medicines you\'re taking now': 'अभी ली जा रही दवाइयाँ', 'Allergies (medicines or foods)': 'एलर्जी (दवा या खाना)',
  'Anything else for the doctor?': 'डॉक्टर के लिए और कुछ?', 'Send to doctor': 'डॉक्टर को भेजें',
  'Two minutes now saves time in the consultation. Only your doctor sees this.': 'अभी 2 मिनट देने से परामर्श में समय बचेगा। इसे सिर्फ़ आपके डॉक्टर देखेंगे।',
  // Medicines
  'Today': 'आज', 'Taken': 'ले ली', 'Skipped': 'छोड़ी', 'Last 7 days': 'पिछले 7 दिन', 'Current medicines': 'चल रही दवाइयाँ',
  'Add a medicine': 'दवा जोड़ें', 'Change times': 'समय बदलें', 'Stop': 'बंद करें', 'No doses scheduled today.': 'आज कोई खुराक नहीं।',
  'Doses from your prescriptions, with reminders on your phone.': 'आपके पर्चों की खुराकें, फ़ोन पर रिमाइंडर के साथ।',
  // Tracker
  'Track BP, sugar, weight, temperature, oxygen and pulse. Your doctors see these too.': 'BP, शुगर, वज़न, बुख़ार, ऑक्सीजन और पल्स दर्ज करें। आपके डॉक्टर भी इन्हें देख सकते हैं।',
  'Add reading': 'रीडिंग जोड़ें', 'Blood pressure': 'ब्लड प्रेशर', 'Blood sugar': 'ब्लड शुगर', 'Weight': 'वज़न',
  'Temperature': 'तापमान', 'Oxygen (SpO₂)': 'ऑक्सीजन (SpO₂)', 'Pulse': 'पल्स', 'No readings yet': 'अभी कोई रीडिंग नहीं',
  'Fasting': 'खाली पेट', 'After meal (2 hrs)': 'खाने के 2 घंटे बाद', 'Random': 'कभी भी', 'Save': 'सेव करें',
  'Normal': 'सामान्य', 'High': 'ज़्यादा', 'Fever': 'बुख़ार',
  // Timeline
  'Health timeline': 'स्वास्थ्य टाइमलाइन', 'Everything': 'सब कुछ',
  // Family
  'Family members': 'परिवार के सदस्य', 'Add family member': 'परिवार का सदस्य जोड़ें', 'Full name': 'पूरा नाम',
  'Relation': 'रिश्ता', 'Date of birth': 'जन्म तिथि', 'Gender': 'लिंग', 'Remove': 'हटाएँ', 'Act for': 'इनके लिए काम करें',
  'You are acting for': 'आप इनके लिए काम कर रहे हैं', 'Switch back to me': 'वापस अपने प्रोफ़ाइल पर जाएँ',
  // Help
  'Raise a complaint': 'शिकायत दर्ज करें', 'My complaints': 'मेरी शिकायतें', 'What is it about?': 'शिकायत किस बारे में है?',
  'Title': 'शीर्षक', 'What happened?': 'क्या हुआ?', 'Submit': 'भेजें', 'Reply': 'जवाब दें',
  'How likely are you to recommend Deemona Doctors to a friend?': 'आप Deemona Doctors को किसी दोस्त को सुझाने की कितनी संभावना रखते हैं?',
  // Home
  'Care is a tap away.': 'इलाज बस एक टैप दूर।', 'Book a consultation': 'परामर्श बुक करें', 'Find a doctor': 'डॉक्टर खोजें',
};

export const useLang = create<{ lang: Lang; setLang: (l: Lang) => void }>((set) => ({
  lang: ((typeof localStorage !== 'undefined' && localStorage.getItem('wc_lang')) as Lang) || 'en',
  setLang: (l) => { try { localStorage.setItem('wc_lang', l); } catch { /* ignore */ } document.documentElement.lang = l; set({ lang: l }); },
}));

export const translate = (lang: Lang, s: string) => (lang === 'hi' ? HI[s] || s : s);

/** const t = useT();  t('Appointments') */
export function useT() {
  const lang = useLang(st => st.lang);
  return (s: string) => translate(lang, s);
}
