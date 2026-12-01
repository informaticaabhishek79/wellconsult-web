import { useState, useEffect, useRef, Fragment, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../store';
import { api, ActAs } from '../api';
import { payWithRazorpay, rupees } from '../utils/checkout';
import { useLang } from '../i18n';
import {
  Stethoscope, FileText, Pill, ClipboardList, UserSearch, AlarmClock, Users, BookOpen, ArrowUpRight, Plus, Mic, Send, Square,
  Copy, ThumbsUp, ThumbsDown, Volume2, VolumeX, ShieldCheck, Lock, X, Check, AlertTriangle, Phone, CalendarDays, Clock,
  HeartPulse, Activity, Video, MessageCircle, History, ChevronRight, Siren, FolderOpen, Sparkles, Eye, Languages, MicOff,
} from 'lucide-react';

interface Card { type: 'doctors' | 'slots' | 'booking_proposal' | 'emergency' | 'sources' | 'summary_proposal'; [k: string]: any }
interface Message { id: string; role: 'user' | 'assistant'; text: string; apiText?: string; timestamp: Date; actions?: string[]; cards?: Card[]; steps?: string[] }

/* Compact note so the agent remembers what it showed (ids, slots) on the next turn. */
const cardsToNote = (cards: Card[] = []) => cards.map(c => {
  if (c.type === 'doctors') return `[Shown doctors: ${c.doctors.map((d: any) => `${d.full_name} (doctor_id: ${d.id}, ${d.medical_system}${d.specialization ? ', ' + d.specialization : ''})`).join('; ')}]`;
  if (c.type === 'slots') return `[Shown free slots for ${c.doctor_name} (doctor_id: ${c.doctor_id}) on ${c.date}: ${c.slots.join(', ')}; consult types: ${(c.consult_types || []).join('/')}]`;
  if (c.type === 'booking_proposal') return `[Confirmation card shown for ${c.doctor_name} on ${c.date} at ${c.time} (${c.consult_type}); waiting for patient to tap Confirm]`;
  if (c.type === 'summary_proposal') return `[Consultation summary card shown for the appointment with ${c.doctor_name} (appointment_id: ${c.appointment_id}); waiting for the patient to tap Send to doctor]`;
  if (c.type === 'sources') return `[Sources used: ${c.sources.map((s: any) => `${s.title}${s.date ? ` ${s.date}` : ''}`).join('; ')}]`;
  if (c.type === 'emergency') return '[Emergency card shown]';
  return '';
}).filter(Boolean).join('\n');

/* What Veda can do — one assistant, many capabilities. */
const CAPABILITIES = [
  { id: 'symptoms', label: 'Check my symptoms', sub: 'Guidance, urgency and next steps', Icon: Stethoscope, tone: '#E11D48', prompt: 'I want to check some symptoms.' },
  { id: 'report', label: 'Explain my report', sub: 'Lab values and what to ask your doctor', Icon: FileText, tone: '#2563EB', prompt: 'Please explain my latest report in simple words.', records: true },
  { id: 'rx', label: 'Explain my prescription', sub: "Your doctor's instructions, simply", Icon: Pill, tone: '#7C3AED', prompt: 'Explain my latest prescription in simple words.', records: true },
  { id: 'prep', label: 'Prepare for my consultation', sub: 'A short summary for your doctor', Icon: ClipboardList, tone: '#0D9488', prompt: 'Help me prepare for my next consultation.', records: true },
  { id: 'doctor', label: 'Find the right doctor', sub: 'Speciality, system, language, availability', Icon: UserSearch, tone: '#EA580C', prompt: 'Help me find the right doctor.' },
  { id: 'care', label: 'Medicines & follow-ups', sub: "Today's doses and doctor follow-ups", Icon: AlarmClock, tone: '#16A34A', prompt: "What medicines do I need today, and do I have any follow-ups due?", records: true },
  { id: 'family', label: 'Family health', sub: 'Help a family member you look after', Icon: Users, tone: '#DB2777', prompt: '', family: true },
  { id: 'learn', label: 'Learn about a condition', sub: 'Medical terms and prevention, plainly', Icon: BookOpen, tone: '#0369A1', prompt: 'I want to understand a health condition better.' },
] as const;

/* English plus the 22 languages of the Eighth Schedule. rec = speech-recognition code; voice = text-to-speech language prefix. */
export const VEDA_LANGS = [
  { code: 'en', name: 'English', native: 'English / Hinglish', rec: 'en-IN', voice: 'en-IN' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', rec: 'hi-IN', voice: 'hi' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', rec: 'bn-IN', voice: 'bn' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', rec: 'te-IN', voice: 'te' },
  { code: 'mr', name: 'Marathi', native: 'मराठी', rec: 'mr-IN', voice: 'mr' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', rec: 'ta-IN', voice: 'ta' },
  { code: 'ur', name: 'Urdu', native: 'اردو', rec: 'ur-IN', voice: 'ur' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', rec: 'gu-IN', voice: 'gu' },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', rec: 'kn-IN', voice: 'kn' },
  { code: 'or', name: 'Odia', native: 'ଓଡ଼ିଆ', rec: 'or-IN', voice: 'or' },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം', rec: 'ml-IN', voice: 'ml' },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', rec: 'pa-Guru-IN', voice: 'pa' },
  { code: 'as', name: 'Assamese', native: 'অসমীয়া', rec: 'as-IN', voice: 'as' },
  { code: 'mai', name: 'Maithili', native: 'मैथिली', rec: 'mai-IN', voice: 'mai' },
  { code: 'sat', name: 'Santali', native: 'ᱥᱟᱱᱛᱟᱲᱤ', rec: 'sat-IN', voice: 'sat' },
  { code: 'ks', name: 'Kashmiri', native: 'کٲشُر', rec: 'ks-IN', voice: 'ks' },
  { code: 'ne', name: 'Nepali', native: 'नेपाली', rec: 'ne-NP', voice: 'ne' },
  { code: 'kok', name: 'Konkani', native: 'कोंकणी', rec: 'kok-IN', voice: 'kok' },
  { code: 'sd', name: 'Sindhi', native: 'سنڌي', rec: 'sd-IN', voice: 'sd' },
  { code: 'doi', name: 'Dogri', native: 'डोगरी', rec: 'doi-IN', voice: 'doi' },
  { code: 'mni', name: 'Manipuri', native: 'ꯃꯩꯇꯩꯂꯣꯟ', rec: 'mni-IN', voice: 'mni' },
  { code: 'brx', name: 'Bodo', native: 'बड़ो', rec: 'brx-IN', voice: 'brx' },
  { code: 'sa', name: 'Sanskrit', native: 'संस्कृतम्', rec: 'sa-IN', voice: 'sa' },
] as const;
type VedaLang = typeof VEDA_LANGS[number];
const langOf = (code: string): VedaLang => VEDA_LANGS.find(l => l.code === code) || VEDA_LANGS[0];
/** A device voice for the language, if it has one. */
const voiceFor = (l: VedaLang) => {
  const vs = window.speechSynthesis?.getVoices() || [];
  const norm = (x: string) => x.replace('_', '-').toLowerCase();
  return vs.find(v => norm(v.lang) === norm(l.rec)) || vs.find(v => norm(v.lang).split('-')[0] === l.voice.split('-')[0]) || null;
};

const ACCESS_LABEL: Record<string, string> = {
  consent_granted: 'Health records access switched on', consent_revoked: 'Health records access switched off',
  used_health_profile: 'Used your allergies, conditions and medicines', list_reports: 'Looked through your report list',
  read_report: 'Read a report', read_prescriptions: 'Opened your prescriptions', read_medicines: "Checked today's medicines",
  read_care_plans: 'Opened your care plans', read_vitals: 'Checked your readings', sent_consultation_summary: 'Sent a summary to your doctor (you confirmed)',
};

const ymdIST = (d = new Date()) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
const dateOf = (v?: string) => { if (!v) return ''; const s = String(v); return s.includes('T') ? new Date(new Date(s).getTime() + 330 * 60000).toISOString().slice(0, 10) : s.slice(0, 10); };
const t12 = (t?: string) => { if (!t) return ''; const [h, m] = t.slice(0, 5).split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const initialsOf = (n = '') => n.replace(/^Dr\.?\s*/i, '').split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';

/* Light formatting for replies: **bold**, bullet lines, [Source] tags. */
function Rich({ text }: { text: string }) {
  const inline = (s: string, k: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*|\[(?:Report|Prescription|Care plan|Readings)[^\]]*\])/g).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <b key={`${k}${i}`}>{part.slice(2, -2)}</b>;
    if (/^\[(Report|Prescription|Care plan|Readings)/.test(part)) return <span key={`${k}${i}`} className="vd-ref">{part.slice(1, -1)}</span>;
    return <Fragment key={`${k}${i}`}>{part}</Fragment>;
  });
  const lines = text.replace(/\r/g, '').split('\n');
  return <>{lines.map((l, i) => {
    const b = l.match(/^\s*(?:[-•*]|\d+\.)\s+(.*)$/);
    if (b) return <div key={i} className="vd-li"><i /><span>{inline(b[1], `l${i}`)}</span></div>;
    if (/^#{1,3}\s/.test(l)) return <div key={i} className="vd-h">{inline(l.replace(/^#{1,3}\s/, ''), `h${i}`)}</div>;
    return l.trim() ? <p key={i}>{inline(l, `p${i}`)}</p> : <div key={i} style={{ height: 6 }} />;
  })}</>;
}

/* Veda's mascot: a friendly care companion. */
function Mascot({ size = 140, listening = false, mini = false }: { size?: number; listening?: boolean; mini?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 160 160" className={`vd-mascot ${listening ? 'listening' : ''} ${mini ? 'mini' : ''}`} aria-hidden>
      <defs>
        <linearGradient id="vdHead" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#CFE8FF" /><stop offset="1" stopColor="#8EC5FF" /></linearGradient>
        <linearGradient id="vdFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1E3A8A" /><stop offset="1" stopColor="#172554" /></linearGradient>
        <radialGradient id="vdGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#93C5FD" stopOpacity=".55" /><stop offset="1" stopColor="#93C5FD" stopOpacity="0" /></radialGradient>
      </defs>
      {!mini && <circle cx="80" cy="84" r="76" fill="url(#vdGlow)" />}
      <rect x="18" y="64" width="16" height="34" rx="8" fill="#7DB6F5" />
      <rect x="126" y="64" width="16" height="34" rx="8" fill="#7DB6F5" />
      <rect x="28" y="30" width="104" height="100" rx="38" fill="url(#vdHead)" />
      <rect x="28" y="30" width="104" height="100" rx="38" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" />
      <path d="M52 40 Q80 30 108 40" stroke="#fff" strokeOpacity=".8" strokeWidth="5" strokeLinecap="round" fill="none" />
      <rect x="42" y="56" width="76" height="56" rx="24" fill="url(#vdFace)" />
      <g className="vd-eyes">
        <ellipse cx="64" cy="80" rx="7.5" ry="10" fill="#7DD3FC" />
        <ellipse cx="96" cy="80" rx="7.5" ry="10" fill="#7DD3FC" />
        <circle cx="66" cy="76" r="2.4" fill="#fff" /><circle cx="98" cy="76" r="2.4" fill="#fff" />
      </g>
      <path d="M70 98 Q80 105 90 98" stroke="#7DD3FC" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <rect x="74" y="20" width="12" height="14" rx="4" fill="#7DB6F5" />
      <circle cx="80" cy="16" r="6" fill="#60A5FA" className="vd-antenna" />
    </svg>
  );
}

export default function ChatbotPage({ onNav }: { onNav?: (path: string) => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const act = ActAs.get();
  const lang = useLang(s => s.lang);
  const firstName = (act?.name || user?.full_name || '').split(' ')[0];
  const [vlang, setVlang] = useState<string>(() => { try { return localStorage.getItem('veda_lang') || (lang === 'hi' ? 'hi' : 'en'); } catch { return 'en'; } });
  const L = langOf(vlang);
  const [langOpen, setLangOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const pickLang = (code: string) => { setVlang(code); setLangOpen(false); try { localStorage.setItem('veda_lang', code); } catch { /* ignore */ } };
  const say = (m: string) => { setNotice(m); setTimeout(() => setNotice(''), 5000); };

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [bookingState, setBookingState] = useState<Record<string, 'loading' | 'done' | 'error' | 'dismissed'>>({});
  const [feedback, setFeedback] = useState<Record<string, 'up' | 'down'>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [consentOpen, setConsentOpen] = useState<null | { then?: string }>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const pendingVoiceText = useRef('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isPatient = user?.role === 'patient';

  const { data: consent, refetch: refetchConsent } = useQuery({
    queryKey: ['veda-consent'], enabled: isPatient,
    queryFn: async () => (await api.get('/chatbot/consent')).data.data as { granted: boolean; granted_at: string | null },
    retry: false,
  });
  const recordsOn = !!consent?.granted;

  useEffect(() => () => { window.speechSynthesis?.cancel(); recognitionRef.current?.abort?.(); }, []);
  useEffect(() => { if (messages.length || loading) bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, loading]);

  /* ── voice ── */
  const speak = (id: string, text: string) => {
    const synth = window.speechSynthesis; if (!synth) { say('Read-aloud is not supported in this browser.'); return; }
    if (speakingId === id) { synth.cancel(); setSpeakingId(null); return; }
    synth.cancel();
    // Read in the chosen language; English replies (or English parts) fall back to an Indian English voice.
    const latinOnly = !/[^\u0000-\u024F\s\d.,;:!?'"()\-–—₹%/+*#[\]…]/.test(text);
    const target = latinOnly ? VEDA_LANGS[0] : L;
    const v = voiceFor(target);
    if (!v && target.code !== 'en') { say(`This device has no ${target.name} voice for reading aloud. You can add one in your phone's text-to-speech settings.`); return; }
    const u = new SpeechSynthesisUtterance(text.replace(/[*_#[\]]/g, ''));
    u.lang = v?.lang || target.rec; if (v) u.voice = v; u.rate = 0.95;
    u.onend = u.onerror = () => setSpeakingId(null);
    setSpeakingId(id); synth.speak(u);
  };
  const startListening = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { say('Voice input works in Chrome and Edge. You can type instead — or use your keyboard\'s mic button.'); return; }
    window.speechSynthesis?.cancel();
    pendingVoiceText.current = '';
    const r = new SR();
    r.lang = L.rec; r.continuous = false; r.interimResults = true;
    r.onstart = () => setListening(true);
    r.onresult = (e: any) => { let t = ''; for (let i = e.resultIndex; i < e.results.length; i++) t += e.results[i][0].transcript; pendingVoiceText.current = t; setInput(t); };
    r.onerror = (e: any) => {
      setListening(false);
      if (e?.error === 'language-not-supported') say(`Voice input in ${L.name} isn't supported by this browser yet. Please type — your phone keyboard's mic (for example Gboard) can type ${L.name} by voice.`);
      else if (e?.error === 'not-allowed') say('Microphone access is blocked. Allow it in your browser settings to talk to Veda.');
      else if (e?.error === 'no-speech') say("I didn't hear anything — tap the mic and try again.");
    };
    r.onend = () => {
      setListening(false);
      const t = pendingVoiceText.current.trim(); pendingVoiceText.current = '';
      if (t) { setInput(''); setAutoSpeak(true); setTimeout(() => sendMessage(t), 80); }
    };
    recognitionRef.current = r; r.start();
  };
  const stopListening = () => { recognitionRef.current?.stop(); setListening(false); };

  /* ── chat ── */
  const sendMessage = async (text?: string, apiText?: string) => {
    const msgText = (text ?? input).trim();
    if (!msgText || loading) return;
    setInput(''); setMenuOpen(false);
    window.speechSynthesis?.cancel(); setSpeakingId(null);
    const userMsg: Message = { id: `${Date.now()}`, role: 'user', text: msgText, apiText, timestamp: new Date() };
    const next = [...messages, userMsg];
    setMessages(next); setLoading(true);
    try {
      const history = next.slice(-20).map(m => ({ role: m.role, content: m.apiText || (m.text + (m.cards?.length ? '\n' + cardsToNote(m.cards) : '')) }));
      const { data } = await api.post('/chatbot/agent', { messages: history, lang: vlang });
      const reply: Message = { id: `${Date.now() + 1}`, role: 'assistant', text: data.data?.text || "I'm sorry, I couldn't process that. Please try again.", timestamp: new Date(), cards: data.data?.cards || [], steps: data.data?.steps || [] };
      setMessages(prev => [...prev, reply]);
      if (autoSpeak) speak(reply.id, reply.text);
    } catch (err: any) {
      const code = err?.response?.data?.error?.code;
      const errText = code === 'RATE_LIMITED' ? 'You are sending messages very quickly. Please wait a few minutes and try again.'
        : code === 'AI_UNAVAILABLE' ? "I'm temporarily unavailable. You can still find a doctor or book right now."
        : "I'm having trouble connecting. Please try again in a moment, or book a doctor directly.";
      setMessages(prev => [...prev, { id: `${Date.now() + 1}`, role: 'assistant', text: errText, timestamp: new Date(), actions: code === 'RATE_LIMITED' ? [] : ['book', 'online'] }]);
    } finally { setLoading(false); setAutoSpeak(false); }
  };

  const useCapability = (c: typeof CAPABILITIES[number]) => {
    if ('family' in c && c.family) {
      if (act) sendMessage(`I'm helping ${act.name.split(' ')[0]}. What should I know about their health today?`);
      else onNav?.('/family');
      return;
    }
    if ('records' in c && c.records && isPatient && !recordsOn) { setConsentOpen({ then: c.prompt }); return; }
    if (c.id === 'symptoms' || c.id === 'learn') { setInput(c.id === 'symptoms' ? 'I have ' : 'Explain '); setTimeout(() => inputRef.current?.focus(), 30); return; }
    sendMessage(c.prompt);
  };

  const setRecordsConsent = async (granted: boolean, then?: string) => {
    try {
      await api.put('/chatbot/consent', { granted });
      await refetchConsent();
      qc.invalidateQueries({ queryKey: ['veda-access-log'] });
      setConsentOpen(null);
      if (granted && then) setTimeout(() => sendMessage(then), 100);
    } catch { setConsentOpen(null); }
  };

  const confirmBooking = async (card: Card) => {
    const id = card.proposal_id as string;
    setBookingState(p => ({ ...p, [id]: 'loading' }));
    try {
      const { data } = await api.post('/chatbot/confirm-booking', { proposal_id: id });
      const r = data.data;
      if (r.payment?.required) {
        const pay = r.payment.error ? { outcome: 'failed', message: r.payment.error } as any : await payWithRazorpay(r.payment);
        if (pay.outcome !== 'paid') {
          setBookingState(p => ({ ...p, [id]: 'error' }));
          const why = pay.outcome === 'dismissed' ? 'Payment was not completed.' : pay.message;
          setMessages(prev => [...prev, { id: `${Date.now()}`, role: 'assistant', text: `${why} Your slot with ${r.doctor_name} is held for 15 minutes — you can pay from My Appointments.`, timestamp: new Date(), actions: ['appointments'] }]);
          return;
        }
      }
      setBookingState(p => ({ ...p, [id]: 'done' }));
      const paid = r.payment?.required ? ` Payment of ${rupees(r.quote?.total_paise)} received.` : '';
      setMessages(prev => [...prev, { id: `${Date.now()}`, role: 'assistant', text: `Booked!${paid} Your ${r.consult_type} consultation with ${r.doctor_name} is on ${r.appt_date} at ${t12(r.appt_time)}. The doctor will confirm it — you'll find it under Appointments.\n\nWant me to prepare a short summary of your symptoms for the doctor?`, timestamp: new Date(), actions: ['appointments'] }]);
      qc.invalidateQueries({ queryKey: ['vd-appts'] });
    } catch (err: any) {
      setBookingState(p => ({ ...p, [id]: 'error' }));
      setMessages(prev => [...prev, { id: `${Date.now()}`, role: 'assistant', text: `${err?.response?.data?.error?.message || 'Could not complete the booking.'} Tell me and I'll find another slot.`, timestamp: new Date() }]);
    }
  };
  const confirmSummary = async (card: Card) => {
    const id = card.proposal_id as string;
    setBookingState(p => ({ ...p, [id]: 'loading' }));
    try {
      await api.post('/chatbot/confirm-summary', { proposal_id: id });
      setBookingState(p => ({ ...p, [id]: 'done' }));
      qc.invalidateQueries({ queryKey: ['veda-access-log'] });
    } catch (err: any) {
      setBookingState(p => ({ ...p, [id]: 'error' }));
      setMessages(prev => [...prev, { id: `${Date.now()}`, role: 'assistant', text: err?.response?.data?.error?.message || "Couldn't send the summary. Please try again.", timestamp: new Date() }]);
    }
  };
  const slotMessage = (c: Card, time: string) => {
    const type = (c.consult_types || []).includes('video') || !(c.consult_types || []).length ? 'video' : c.consult_types[0];
    sendMessage(`Book ${t12(time)} on ${c.date}`, `Book the ${time} slot on ${c.date} with ${c.doctor_name} (doctor_id: ${c.doctor_id}) as a ${type} consultation.`);
  };
  const rate = (m: Message, r: 'up' | 'down') => {
    if (feedback[m.id]) return;
    setFeedback(f => ({ ...f, [m.id]: r }));
    api.post('/chatbot/feedback', { rating: r, reply: m.text.slice(0, 400) }).catch(() => {});
  };
  const copy = (m: Message) => { navigator.clipboard?.writeText(m.text); setCopied(m.id); setTimeout(() => setCopied(null), 1500); };

  /* ── cards ── */
  const renderCard = (c: Card, i: number) => {
    if (c.type === 'emergency') return (
      <div key={i} className="vd-card vd-emergency" role="alert">
        <div className="vd-em-head"><Siren size={18} /> This may be an emergency</div>
        <p>{c.reason}. Don't wait — call emergency services or go to the nearest hospital now.</p>
        <div className="vd-row"><a className="vd-btn danger" href="tel:112"><Phone size={15} /> Call 112</a><button className="vd-btn line" onClick={() => onNav?.('/online')}>See doctors online now</button></div>
      </div>
    );
    if (c.type === 'sources') return (
      <div key={i} className="vd-sources">
        <span>Sources</span>
        {c.sources.map((s: any, k: number) => (
          <button key={k} className="vd-src" onClick={() => onNav?.(s.kind === 'summary' || s.kind === 'trends' ? '/insights' : s.kind === 'report' ? '/records' : s.kind === 'prescription' ? '/prescriptions' : s.kind === 'medicines' ? '/medicines' : s.kind === 'vitals' ? '/tracker' : '/timeline')}>
            {s.kind === 'report' ? <FileText size={12} /> : s.kind === 'prescription' ? <Pill size={12} /> : s.kind === 'vitals' ? <HeartPulse size={12} /> : <ClipboardList size={12} />}
            {s.title}{s.date ? ` · ${s.date}` : ''}
          </button>
        ))}
      </div>
    );
    if (c.type === 'doctors') return (
      <div key={i} className="vd-docs">
        {c.doctors.map((d: any) => (
          <div key={d.id} className="vd-card vd-doc">
            <span className="vd-doc-av">{initialsOf(d.full_name)}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{d.full_name}</b>
              <small>{d.medical_system ? d.medical_system[0].toUpperCase() + d.medical_system.slice(1) : ''}{d.specialization ? ` · ${d.specialization}` : ''}{d.experience_years ? ` · ${d.experience_years} yrs` : ''}</small>
              <em>{d.avg_rating ? `★ ${parseFloat(d.avg_rating).toFixed(1)}` : ''}{d.min_fee ? ` · from ₹${Math.round(d.min_fee)}` : ''}{c.online ? ' · online now' : ''}</em>
            </div>
            <button className="vd-btn soft sm" onClick={() => sendMessage(`Check slots for ${d.full_name}`, `Check the earliest available slots for ${d.full_name} (doctor_id: ${d.id}), starting today.`)}>Slots</button>
          </div>
        ))}
      </div>
    );
    if (c.type === 'slots') return (
      <div key={i} className="vd-card">
        <div className="vd-card-t"><CalendarDays size={15} /> {c.doctor_name} · {c.date}</div>
        <div className="vd-slots">{c.slots.map((t: string) => <button key={t} onClick={() => slotMessage(c, t)}>{t12(t)}</button>)}</div>
      </div>
    );
    if (c.type === 'summary_proposal') {
      const st = bookingState[c.proposal_id];
      return (
        <div key={i} className="vd-card vd-summary">
          <div className="vd-eyebrow"><ClipboardList size={13} /> Summary for {c.doctor_name} · {c.date} {t12(c.time)}</div>
          <dl>
            <dt>Main concern</dt><dd>{c.chief_complaint}</dd>
            {c.duration && <><dt>Since</dt><dd>{c.duration}</dd></>}
            {c.symptoms?.length > 0 && <><dt>Symptoms</dt><dd>{c.symptoms.join(', ')}</dd></>}
            {c.severity && <><dt>Severity</dt><dd>{c.severity}/10</dd></>}
            {c.notes && <><dt>Notes</dt><dd>{c.notes}</dd></>}
          </dl>
          {st === 'done' ? <div className="vd-ok"><Check size={15} /> Sent — your doctor will see it before the consultation</div>
            : st === 'dismissed' ? <div className="vd-muted">Not sent</div>
            : <div className="vd-row">
                <button className="vd-btn pri" disabled={st === 'loading'} onClick={() => confirmSummary(c)}>{st === 'loading' ? 'Sending…' : <><Send size={14} /> Send to doctor</>}</button>
                <button className="vd-btn line" disabled={st === 'loading'} onClick={() => setBookingState(p => ({ ...p, [c.proposal_id]: 'dismissed' }))}>Not now</button>
              </div>}
          <small className="vd-fine">Check it first — it's sent exactly as shown.</small>
        </div>
      );
    }
    const st = bookingState[c.proposal_id];
    return (
      <div key={i} className="vd-card vd-proposal">
        <div className="vd-eyebrow"><CalendarDays size={13} /> Please confirm your appointment</div>
        <b className="vd-prop-who">{c.doctor_name}</b>
        <div className="vd-prop-what"><span style={{ textTransform: 'capitalize' }}>{c.medical_system}</span> · {c.date} at {t12(c.time)} · {c.consult_type === 'phone' ? 'audio' : c.consult_type}{c.fee != null ? ` · ₹${Math.round(c.fee)}` : ''}</div>
        {st === 'done' ? <div className="vd-ok"><Check size={15} /> Confirmed</div>
          : st === 'dismissed' ? <div className="vd-muted">Cancelled</div>
          : <div className="vd-row">
              <button className="vd-btn pri" disabled={st === 'loading'} onClick={() => confirmBooking(c)}>{st === 'loading' ? 'Booking…' : <><Check size={15} /> Confirm & book</>}</button>
              <button className="vd-btn line" disabled={st === 'loading'} onClick={() => setBookingState(p => ({ ...p, [c.proposal_id]: 'dismissed' }))}>Cancel</button>
            </div>}
      </div>
    );
  };

  const started = messages.length > 0;
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="vd">
      <style>{CSS}</style>
      <div className="vd-shell">
        {/* Health summary (left) */}
        <HealthSummary open={summaryOpen} onClose={() => setSummaryOpen(false)} onNav={onNav} firstName={firstName}
          onAsk={(q) => { setSummaryOpen(false); sendMessage(q); }} isPatient={isPatient} />

        {/* Veda */}
        <section className="vd-main">
          <header className="vd-top">
            <button className="vd-sum-btn" onClick={() => setSummaryOpen(true)} aria-label="Health summary"><Activity size={17} /></button>
            <div className="vd-top-id"><Mascot size={34} mini /><div><b>Veda</b><small>{listening ? 'Listening…' : loading ? 'Thinking…' : 'Your AI health assistant'}</small></div></div>
            <button className="vd-lang" onClick={() => setLangOpen(true)} title="Language for Veda"><Languages size={15} /><span>{L.native}</span></button>
            {isPatient && (
              <button className={`vd-consent ${recordsOn ? 'on' : ''}`} onClick={() => setConsentOpen({})} title="Health records access">
                {recordsOn ? <ShieldCheck size={14} /> : <Lock size={14} />}<span>{recordsOn ? 'Records: on' : 'Records: off'}</span>
              </button>
            )}
            {isPatient && <button className="vd-icon" onClick={() => setLogOpen(true)} aria-label="What Veda opened" title="What Veda opened"><History size={17} /></button>}
            {started && <button className="vd-icon" onClick={() => { setMessages([]); window.speechSynthesis?.cancel(); }} aria-label="New chat" title="New chat"><Plus size={17} /></button>}
          </header>

          {act && <div className="vd-family"><Users size={14} /> You're asking about <b>{act.name}</b>'s health. Veda only uses their records, with your family access.</div>}

          <div className="vd-scroll">
            {!started ? (
              <div className="vd-welcome">
                <div className="vd-listening">{listening ? 'Listening…' : greeting}</div>
                <Mascot size={150} listening={listening} />
                <h1>Hi {firstName || 'there'}! Ready to<br /><span>look after your health?</span></h1>
                <button className="vd-lang-hint" onClick={() => setLangOpen(true)}><Languages size={14} /> Veda speaks {L.code === 'en' ? 'English, Hindi and 21 more Indian languages' : <><b>{L.native}</b> · change</>}</button>
                <div className="vd-caps">
                  {CAPABILITIES.map(c => (
                    <button key={c.id} className="vd-cap" onClick={() => useCapability(c)}>
                      <span style={{ color: c.tone, background: `${c.tone}14` }}><c.Icon size={17} /></span>
                      <div><b>{c.label}</b><small>{c.sub}</small></div>
                      {'records' in c && c.records && isPatient && !recordsOn ? <Lock size={14} className="vd-cap-lock" /> : <ArrowUpRight size={16} className="vd-cap-go" />}
                    </button>
                  ))}
                </div>
                <p className="vd-disclaimer">Veda gives general guidance, not a diagnosis or prescription, and always points you back to your doctor. In an emergency call <a href="tel:112">112</a>.</p>
              </div>
            ) : (
              <div className="vd-msgs">
                {messages.map(m => (
                  <div key={m.id} className={`vd-msg ${m.role}`}>
                    {m.role === 'assistant' ? <span className="vd-av bot"><Mascot size={30} mini /></span> : <span className="vd-av me">{initialsOf(user?.full_name)}</span>}
                    <div className="vd-msg-body">
                      {m.role === 'assistant' && m.steps && m.steps.length > 0 && <div className="vd-steps">{m.steps.map(s => <span key={s}><Check size={11} /> {s}</span>)}</div>}
                      <div className="vd-bubble" dir="auto">{m.role === 'assistant' ? <Rich text={m.text} /> : m.text}</div>
                      {m.role === 'assistant' && m.cards && m.cards.length > 0 && <div className="vd-cards">{m.cards.map(renderCard)}</div>}
                      {m.role === 'assistant' && (
                        <div className="vd-tools">
                          <button onClick={() => copy(m)} aria-label="Copy" title="Copy">{copied === m.id ? <Check size={15} /> : <Copy size={15} />}</button>
                          <button onClick={() => rate(m, 'up')} className={feedback[m.id] === 'up' ? 'on' : ''} aria-label="Helpful" title="Helpful" disabled={!!feedback[m.id]}><ThumbsUp size={15} /></button>
                          <button onClick={() => rate(m, 'down')} className={feedback[m.id] === 'down' ? 'on' : ''} aria-label="Not helpful" title="Not helpful" disabled={!!feedback[m.id]}><ThumbsDown size={15} /></button>
                          <button onClick={() => speak(m.id, m.text)} aria-label={speakingId === m.id ? 'Stop reading' : 'Read aloud'} title={speakingId === m.id ? 'Stop' : 'Read aloud'} className={speakingId === m.id ? 'on' : ''}>{speakingId === m.id ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
                          {m.actions?.includes('book') && <button className="vd-link" onClick={() => onNav?.('/doctors')}>Find a doctor <ChevronRight size={13} /></button>}
                          {m.actions?.includes('appointments') && <button className="vd-link" onClick={() => onNav?.('/appointments')}>My appointments <ChevronRight size={13} /></button>}
                          {m.actions?.includes('online') && <button className="vd-link" onClick={() => onNav?.('/online')}>Doctors online <ChevronRight size={13} /></button>}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {loading && <div className="vd-msg assistant"><span className="vd-av bot"><Mascot size={30} mini /></span><div className="vd-bubble vd-typing"><i /><i /><i /></div></div>}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <div className="vd-composer-wrap">
            {menuOpen && (
              <div className="vd-menu">
                {CAPABILITIES.filter(c => c.id !== 'learn').map(c => (
                  <button key={c.id} onClick={() => { setMenuOpen(false); useCapability(c); }}><c.Icon size={15} style={{ color: c.tone }} /> {c.label}</button>
                ))}
              </div>
            )}
            <div className="vd-composer">
              <button className={`vd-plus ${menuOpen ? 'on' : ''}`} onClick={() => setMenuOpen(o => !o)} aria-label="What Veda can do"><Plus size={19} /></button>
              <textarea ref={inputRef} value={input} rows={1} aria-label="Message Veda"
                placeholder={listening ? `Listening in ${L.name}…` : vlang === 'en' ? (started ? 'Type your message…' : 'Start a new chat…') : `Type or speak in ${L.name}…`} dir="auto"
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }} />
              <button className={`vd-mic ${listening ? 'rec' : ''}`} onClick={listening ? stopListening : startListening} aria-label={listening ? 'Stop listening' : `Speak in ${L.name}`} title={`Speak in ${L.name}`}>
                {listening ? <Square size={14} fill="currentColor" /> : <Mic size={18} />}
              </button>
            </div>
            <button className="vd-send" onClick={() => sendMessage()} disabled={!input.trim() || loading} aria-label="Send"><Send size={19} /></button>
          </div>
        </section>
      </div>

      {notice && <div className="vd-notice" role="status"><MicOff size={15} /> <span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></div>}
      {langOpen && <LanguageSheet current={vlang} onPick={pickLang} onClose={() => setLangOpen(false)} />}
      {consentOpen && <ConsentSheet granted={recordsOn} grantedAt={consent?.granted_at || null} forName={act?.name}
        onClose={() => setConsentOpen(null)} onSet={(g) => setRecordsConsent(g, consentOpen.then)} onLog={() => { setConsentOpen(null); setLogOpen(true); }} />}
      {logOpen && <AccessLog onClose={() => setLogOpen(false)} />}
    </div>
  );
}

/* ───────── Health summary panel ───────── */
function HealthSummary({ open, onClose, onNav, firstName, onAsk, isPatient }: { open: boolean; onClose: () => void; onNav?: (p: string) => void; firstName: string; onAsk: (q: string) => void; isPatient: boolean }) {
  const today = ymdIST();
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + i - 2); return d.toISOString().slice(0, 10); });
  const [day, setDay] = useState(today);
  const { data: appts } = useQuery({ queryKey: ['vd-appts'], enabled: isPatient, queryFn: async () => ((await api.get('/patients/me/appointments')).data.data || []) as any[], retry: false });
  const { data: meds } = useQuery({ queryKey: ['vd-meds'], enabled: isPatient, queryFn: async () => (await api.get('/clinical/me/medicines')).data.data, retry: false });
  const { data: vit } = useQuery({ queryKey: ['vd-vitals'], enabled: isPatient, queryFn: async () => (await api.get('/tracker/me/readings', { params: { days: 30 } })).data.data, retry: false });
  const { data: recs } = useQuery({ queryKey: ['vd-recs'], enabled: isPatient, queryFn: async () => ((await api.get('/patients/me/records')).data.data || []) as any[], retry: false });

  const upcoming = (appts || []).filter(a => ['pending_payment', 'booked', 'confirmed', 'ongoing'].includes(a.status) && (a.status === 'ongoing' || dateOf(a.appt_date) >= today))
    .sort((a, b) => `${dateOf(a.appt_date)}${a.appt_time}`.localeCompare(`${dateOf(b.appt_date)}${b.appt_time}`));
  const onDay = upcoming.find(a => dateOf(a.appt_date) === day) || (day === today ? upcoming[0] : null);
  const apptDays = new Set(upcoming.map(a => dateOf(a.appt_date)));
  const adh = meds?.adherence_7d; const adhPct = adh?.total ? Math.round((adh.taken / adh.total) * 100) : null;
  const dosesToday = (meds?.today || []).length; const takenToday = (meds?.today || []).filter((d: any) => d.status === 'taken').length;
  const pulse = vit?.latest?.pulse; const bp = vit?.latest?.bp; const sugar = vit?.latest?.sugar;
  const pulseSeries = (vit?.readings || []).filter((r: any) => r.kind === 'pulse').slice(-12).map((r: any) => r.value);
  const spark = (vals: number[]) => {
    if (vals.length < 2) return null;
    const min = Math.min(...vals), max = Math.max(...vals), w = 70, h = 26;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * w},${h - ((v - min) / (max - min || 1)) * h}`).join(' ');
    return <svg width={w} height={h} className="vd-spark"><polyline points={pts} fill="none" stroke="#F43F5E" strokeWidth="2" strokeLinejoin="round" /></svg>;
  };
  const ring = (pct: number | null, color: string) => (
    <svg width="46" height="46" viewBox="0 0 46 46" className="vd-ring"><circle cx="23" cy="23" r="18" stroke="#EEF0F7" strokeWidth="6" fill="none" />
      {pct != null && <circle cx="23" cy="23" r="18" stroke={color} strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 113} 113`} transform="rotate(-90 23 23)" />}</svg>
  );

  return (
    <>
      {open && <div className="vd-sheet-bg" onClick={onClose} />}
      <aside className={`vd-side ${open ? 'open' : ''}`} aria-label="Health summary">
        <div className="vd-side-head"><h2>Health Summary</h2><button className="vd-icon only-m" onClick={onClose} aria-label="Close"><X size={17} /></button></div>
        <div className="vd-days">
          {days.map(d => { const dt = new Date(`${d}T00:00:00Z`); return (
            <button key={d} className={`${d === day ? 'on' : ''}`} onClick={() => setDay(d)}>
              <i>{apptDays.has(d) ? '••' : ''}</i><b>{String(dt.getUTCDate()).padStart(2, '0')}</b><small>{dt.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })}</small>
            </button>
          ); })}
        </div>

        {!isPatient ? <div className="vd-tile-empty">Health summary is available for patient accounts.</div> : (
          <>
            {onDay ? (
              <div className="vd-next">
                <span className="vd-next-av">{initialsOf(onDay.doctor_name)}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <b>{onDay.doctor_name}</b>
                  <small>{dateOf(onDay.appt_date) === today ? 'Today' : new Date(`${dateOf(onDay.appt_date)}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })} · {t12(onDay.appt_time)}</small>
                  <div className="vd-next-btns">
                    <button onClick={() => onNav?.('/appointments')} aria-label="Open appointment">{onDay.consult_type === 'video' ? <Video size={14} /> : onDay.consult_type === 'phone' ? <Phone size={14} /> : <MessageCircle size={14} />}</button>
                    <button onClick={() => onAsk('Help me prepare for my next consultation.')} className="txt">Prepare with Veda</button>
                  </div>
                </div>
                <Mascot size={44} mini />
              </div>
            ) : (
              <div className="vd-next empty"><CalendarDays size={18} /><div><b>No appointment {day === today ? 'today' : 'this day'}</b><small>Ask Veda to find you a doctor</small></div></div>
            )}

            <div className="vd-tiles">
              <button className="vd-tile" onClick={() => onNav?.('/medicines')}>
                <div className="vd-tile-h"><Pill size={14} color="#7C3AED" /> Medicines</div>
                <div className="vd-tile-v"><div><small>Adherence</small><b>{adhPct != null ? `${adhPct}%` : '—'}</b></div>{ring(adhPct, '#7C3AED')}</div>
                <small className="vd-tile-f">{dosesToday ? `${takenToday} of ${dosesToday} doses today` : 'No doses today'}</small>
              </button>
              <button className="vd-tile" onClick={() => onNav?.('/tracker')}>
                <div className="vd-tile-h"><HeartPulse size={14} color="#F43F5E" /> Heart rate</div>
                <div className="vd-tile-v"><div><small>BPM</small><b>{pulse ? Math.round(pulse.value) : '—'}</b></div>{spark(pulseSeries)}</div>
                <small className="vd-tile-f">{pulse ? `Recorded ${dateOf(pulse.taken_at)}` : 'Add a reading'}</small>
              </button>
              <button className="vd-tile" onClick={() => onNav?.('/tracker')}>
                <div className="vd-tile-h"><Activity size={14} color="#EA580C" /> Blood pressure</div>
                <div className="vd-tile-v"><div><small>mmHg</small><b>{bp ? `${Math.round(bp.value)}/${Math.round(bp.value2)}` : '—'}</b></div></div>
                <small className={`vd-tile-f ${bp?.status && bp.status !== 'normal' ? 'warn' : ''}`}>{bp ? (bp.status && bp.status !== 'normal' ? `${bp.status[0].toUpperCase()}${bp.status.slice(1)}` : 'In range') : 'Add a reading'}</small>
              </button>
              <button className="vd-tile" onClick={() => onNav?.('/records')}>
                <div className="vd-tile-h"><FolderOpen size={14} color="#2563EB" /> Reports</div>
                <div className="vd-tile-v"><div><small>Uploaded</small><b>{recs ? recs.length : '—'}</b></div>
                  <div className="vd-bars">{[0.4, 0.7, 0.55, 0.9, 0.65].map((h, i) => <i key={i} style={{ height: `${h * 26}px`, opacity: recs?.length ? 1 : 0.35 }} />)}</div></div>
                <small className="vd-tile-f">{sugar ? `Sugar ${Math.round(sugar.value)} mg/dL` : 'Ask Veda to explain one'}</small>
              </button>
            </div>
            <button className="vd-ask-sum" onClick={() => onAsk('Give me a quick summary of my health right now.')}><Sparkles size={15} /> Ask Veda for my health summary</button>
          </>
        )}
        <div className="vd-side-foot">Hi {firstName || 'there'} — Veda reads this only with your permission.</div>
      </aside>
    </>
  );
}

/* ───────── Language picker ───────── */
function LanguageSheet({ current, onPick, onClose }: { current: string; onPick: (c: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [voices, setVoices] = useState(0);
  useEffect(() => { const s = window.speechSynthesis; if (!s) return; const f = () => setVoices(s.getVoices().length); f(); s.addEventListener?.('voiceschanged', f); return () => s.removeEventListener?.('voiceschanged', f); }, []);
  const list = VEDA_LANGS.filter(l => !q || `${l.name} ${l.native}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="vd-modal-bg" onClick={onClose}>
      <div className="vd-modal wide" role="dialog" aria-modal="true" aria-label="Choose Veda's language" onClick={e => e.stopPropagation()}>
        <button className="vd-modal-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <span className="vd-modal-ico"><Languages size={22} /></span>
        <h3>Talk to Veda in your language</h3>
        <p>English and all 22 scheduled Indian languages. Veda replies in the language you pick, and listens in it when your browser supports voice for it.</p>
        <input className="vd-lang-search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search languages" aria-label="Search languages" />
        <div className="vd-langs">
          {list.map(l => {
            const hasVoice = voices > 0 && !!voiceFor(l);
            return (
              <button key={l.code} className={`vd-lang-opt ${current === l.code ? 'on' : ''}`} onClick={() => onPick(l.code)}>
                <b dir="auto">{l.native}</b><small>{l.name}</small>
                <span className="vd-lang-tags">{hasVoice && <i title="Can read replies aloud on this device"><Volume2 size={11} /></i>}{current === l.code && <Check size={14} />}</span>
              </button>
            );
          })}
        </div>
        <p className="vd-lang-note"><Volume2 size={12} /> = this device can read replies aloud in that language. Speech input depends on your browser; if it isn't available, your phone keyboard's mic can type by voice in most Indian languages.</p>
      </div>
    </div>
  );
}

/* ───────── Consent & transparency ───────── */
function ConsentSheet({ granted, grantedAt, forName, onClose, onSet, onLog }: { granted: boolean; grantedAt: string | null; forName?: string; onClose: () => void; onSet: (g: boolean) => void; onLog: () => void }) {
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async (g: boolean) => { setBusy(true); await onSet(g); setBusy(false); };
  return (
    <div className="vd-modal-bg" onClick={onClose}>
      <div className="vd-modal" role="dialog" aria-modal="true" aria-label="Health records access" onClick={e => e.stopPropagation()}>
        <button className="vd-modal-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <span className="vd-modal-ico"><ShieldCheck size={24} /></span>
        <h3>{granted ? 'Veda can use your health records' : 'Let Veda use your health records?'}</h3>
        <p>{forName ? `For ${forName}: ` : ''}With your permission, Veda can explain your reports and prescriptions, check your medicines and follow-ups, and prepare summaries for your doctor.</p>
        <ul className="vd-consent-list">
          <li><Eye size={15} /><span><b>What Veda reads:</b> your saved allergies, conditions and medicines, and — only when you ask — the reports, prescriptions, care plans and readings needed to answer.</span></li>
          <li><Sparkles size={15} /><span><b>Who processes it:</b> to write a reply, your message and these details are sent to Anthropic, the AI provider that powers Veda. They are not shared with anyone else, and Veda never sells or advertises with your data.</span></li>
          <li><History size={15} /><span><b>Every access is logged:</b> you can see what Veda opened, and when, at any time.</span></li>
          <li><Stethoscope size={15} /><span><b>Doctors stay in charge:</b> Veda doesn't diagnose, prescribe or change treatment. Urgent findings are flagged for a doctor.</span></li>
          <li><Lock size={15} /><span><b>Your choice:</b> you can switch this off any time. Veda still helps with symptoms and finding doctors without it.</span></li>
        </ul>
        {granted ? (
          <>
            <div className="vd-consent-on"><Check size={15} /> On{grantedAt ? ` since ${new Date(grantedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</div>
            <div className="vd-row end">
              <button className="vd-btn line" onClick={onLog}><History size={15} /> What Veda opened</button>
              <button className="vd-btn danger-line" disabled={busy} onClick={() => go(false)}>Switch off</button>
            </div>
          </>
        ) : (
          <>
            <label className="vd-check"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /><span>I agree to Veda using my health records as described{forName ? `, on behalf of ${forName}` : ''}. See the <a href="/privacy.html" target="_blank" rel="noreferrer">Privacy Policy</a>.</span></label>
            <div className="vd-row end">
              <button className="vd-btn line" onClick={onClose}>Not now</button>
              <button className="vd-btn pri" disabled={!agree || busy} onClick={() => go(true)}><ShieldCheck size={15} /> Allow access</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function AccessLog({ onClose }: { onClose: () => void }) {
  const { data, isLoading } = useQuery({ queryKey: ['veda-access-log'], queryFn: async () => ((await api.get('/chatbot/access-log')).data.data || []) as any[] });
  return (
    <div className="vd-modal-bg" onClick={onClose}>
      <div className="vd-modal" role="dialog" aria-modal="true" aria-label="What Veda opened" onClick={e => e.stopPropagation()}>
        <button className="vd-modal-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <span className="vd-modal-ico"><History size={22} /></span>
        <h3>What Veda opened</h3>
        <p>Every time Veda reads your health records, it's recorded here.</p>
        {isLoading ? <div className="vd-skel" /> : !data?.length ? <div className="vd-tile-empty">Nothing yet.</div> : (
          <div className="vd-log">
            {data.map((r: any, i: number) => (
              <div key={i}><span>{ACCESS_LABEL[r.action] || r.action}{r.by_family ? ' · by a family member' : ''}</span>
                <small>{new Date(r.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small></div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const CSS = `
.vd{--ink:#1B1F3B;--muted:#6B7094;--line:rgba(120,130,190,.16);--blue:#3B82F6;--blue2:#60A5FA;--violet:#7C6CF2;
  min-height:100vh;font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;color:var(--ink);
  background:radial-gradient(900px 500px at 10% -5%,#E9E4FF 0%,transparent 60%),radial-gradient(900px 600px at 100% 0%,#DCEBFF 0%,transparent 55%),linear-gradient(180deg,#F5F3FF,#EEF4FF)}
.vd *{box-sizing:border-box}.vd button{font-family:inherit}
.vd-shell{display:grid;grid-template-columns:340px minmax(0,1fr);gap:22px;max-width:1360px;margin:0 auto;padding:22px clamp(12px,2.4vw,30px);height:100vh;height:100dvh}
.vd-side,.vd-main{background:rgba(255,255,255,.62);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.85);border-radius:30px;box-shadow:0 24px 60px rgba(70,80,160,.12)}
.vd-side{padding:22px 18px;display:flex;flex-direction:column;gap:14px;overflow-y:auto;min-height:0}
.vd-side-head{display:flex;align-items:center;justify-content:space-between}
.vd-side h2{margin:0;font-size:24px;font-weight:800;font-style:italic;letter-spacing:-.02em}
.vd-days{display:flex;gap:6px}
.vd-days button{flex:1;min-width:0;border:0;border-radius:16px;background:rgba(255,255,255,.75);padding:7px 0 9px;cursor:pointer;color:var(--ink);box-shadow:0 2px 8px rgba(70,80,160,.06)}
.vd-days button i{display:block;height:8px;font-style:normal;font-size:9px;line-height:6px;color:var(--blue);letter-spacing:1px}
.vd-days button b{display:block;font-size:16px;font-weight:800}
.vd-days button small{display:block;font-size:10.5px;color:var(--muted)}
.vd-days button.on{background:#fff;box-shadow:0 8px 20px rgba(59,130,246,.18);position:relative}
.vd-days button.on:after{content:'';position:absolute;left:35%;right:35%;bottom:3px;height:3px;border-radius:3px;background:var(--blue2)}
.vd-next{display:flex;gap:12px;align-items:center;padding:14px;border-radius:22px;background:rgba(255,255,255,.8);box-shadow:0 10px 26px rgba(70,80,160,.08)}
.vd-next.empty{color:var(--muted)}.vd-next.empty b{color:var(--ink);display:block;font-size:14px}.vd-next.empty small{font-size:12px}
.vd-next-av{width:54px;height:54px;border-radius:16px;background:linear-gradient(135deg,#DBEAFE,#E0E7FF);color:#3730A3;display:grid;place-items:center;font-weight:800;font-size:17px;flex-shrink:0}
.vd-next b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vd-next small{display:block;font-size:12px;color:var(--muted)}
.vd-next-btns{display:flex;gap:6px;margin-top:8px}
.vd-next-btns button{height:30px;min-width:30px;border-radius:999px;border:1px solid var(--line);background:#fff;color:var(--ink);display:grid;place-items:center;cursor:pointer;padding:0 8px}
.vd-next-btns button.txt{font-size:11.5px;font-weight:700;color:#3730A3;background:#EEF2FF;border-color:transparent}
.vd-tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.vd-tile{border:0;text-align:left;cursor:pointer;padding:13px;border-radius:20px;background:#fff;box-shadow:0 8px 22px rgba(70,80,160,.07);color:var(--ink);min-width:0}
.vd-tile:hover{box-shadow:0 12px 28px rgba(70,80,160,.14)}
.vd-tile-h{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700}
.vd-tile-v{display:flex;align-items:flex-end;justify-content:space-between;gap:6px;margin-top:10px;min-height:46px}
.vd-tile-v small{display:block;font-size:10.5px;color:var(--muted)}
.vd-tile-v b{display:block;font-size:24px;font-weight:800;letter-spacing:-.02em;line-height:1.1}
.vd-tile-f{display:block;font-size:11px;color:var(--muted);margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vd-tile-f.warn{color:#D97706;font-weight:700}
.vd-bars{display:flex;align-items:flex-end;gap:3px;height:28px}.vd-bars i{width:6px;border-radius:3px;background:#93C5FD;display:block}
.vd-tile-empty{font-size:13px;color:var(--muted);text-align:center;padding:16px}
.vd-ask-sum{border:0;border-radius:16px;padding:12px;background:linear-gradient(120deg,#E0E7FF,#DBEAFE);color:#3730A3;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}
.vd-side-foot{margin-top:auto;font-size:11px;color:var(--muted);text-align:center;padding-top:6px}
.vd-main{display:flex;flex-direction:column;min-height:0;overflow:hidden;position:relative}
.vd-top{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--line)}
.vd-top-id{display:flex;align-items:center;gap:10px;flex:1;min-width:0}
.vd-top-id b{display:block;font-size:16px}.vd-top-id small{display:block;font-size:12px;color:var(--muted)}
.vd-consent{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:999px;border:1px solid #F5D0A9;background:#FFF7ED;color:#C2410C;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap}
.vd-consent.on{border-color:#BBF7D0;background:#F0FDF4;color:#15803D}
.vd-icon{width:36px;height:36px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.8);display:grid;place-items:center;cursor:pointer;color:var(--ink);flex-shrink:0}
.vd-sum-btn{display:none;width:36px;height:36px;border-radius:12px;border:1px solid var(--line);background:#fff;place-items:center;cursor:pointer;color:var(--ink)}
.vd-family{display:flex;align-items:center;gap:8px;margin:10px 18px 0;padding:9px 12px;border-radius:14px;background:#FDF2F8;color:#9D174D;font-size:12.5px}
.vd-scroll{flex:1;min-height:0;overflow-y:auto;padding:18px clamp(14px,3vw,36px)}
.vd-welcome{max-width:560px;margin:0 auto;display:flex;flex-direction:column;align-items:center;text-align:center}
.vd-listening{font-size:13px;color:var(--muted);font-weight:600;margin-bottom:2px}
.vd-welcome h1{font-size:clamp(24px,2.6vw,30px);font-weight:800;letter-spacing:-.02em;line-height:1.2;margin:4px 0 18px}
.vd-welcome h1 span{font-weight:600;font-size:.72em;color:#3F4466}
.vd-caps{width:100%;display:flex;flex-direction:column;gap:9px;padding:12px;border-radius:26px;background:rgba(255,255,255,.55);border:1px solid rgba(255,255,255,.9)}
.vd-cap{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;border:0;background:rgba(255,255,255,.92);box-shadow:0 4px 14px rgba(70,80,160,.06);cursor:pointer;text-align:left;color:var(--ink);transition:transform .15s,box-shadow .15s}
.vd-cap:hover{transform:translateY(-1px);box-shadow:0 10px 24px rgba(70,80,160,.12)}
.vd-cap>span{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;flex-shrink:0}
.vd-cap>div{flex:1;min-width:0}
.vd-cap b{display:block;font-size:14px;font-weight:650}
.vd-cap small{display:block;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vd-cap-go{color:#4B5280}.vd-cap-lock{color:#C2410C}
.vd-disclaimer{font-size:11.5px;color:var(--muted);line-height:1.55;margin:14px 8px 0}
.vd-disclaimer a{color:#B91C1C;font-weight:700}
.vd-mascot.listening{animation:vdbob 1.6s ease-in-out infinite}
.vd-mascot.listening .vd-antenna{animation:vdblink 1s infinite}
.vd-mascot .vd-eyes{transform-origin:80px 80px;animation:vdeyes 5s infinite}
@keyframes vdbob{50%{transform:translateY(-6px)}}
@keyframes vdblink{50%{fill:#F472B6}}
@keyframes vdeyes{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
.vd-msgs{max-width:780px;margin:0 auto;display:flex;flex-direction:column;gap:18px}
.vd-msg{display:flex;gap:10px;align-items:flex-start}
.vd-msg.user{flex-direction:row-reverse}
.vd-av{width:34px;height:34px;border-radius:50%;flex-shrink:0;display:grid;place-items:center;overflow:hidden}
.vd-av.bot{background:#EAF2FF}.vd-av.me{background:linear-gradient(135deg,#A78BFA,#60A5FA);color:#fff;font-size:12px;font-weight:800}
.vd-msg-body{max-width:min(82%,620px);min-width:0;display:flex;flex-direction:column}
.vd-msg.user .vd-msg-body{align-items:flex-end}
.vd-bubble{padding:12px 15px;border-radius:20px;font-size:14px;line-height:1.6;background:#fff;box-shadow:0 6px 18px rgba(70,80,160,.08);overflow-wrap:anywhere}
.vd-msg.assistant .vd-bubble{border-top-left-radius:6px}
.vd-msg.user .vd-bubble{background:linear-gradient(120deg,#7DB5FF,#60A5FA);color:#fff;border-top-right-radius:6px;white-space:pre-wrap}
.vd-bubble p{margin:0 0 4px}.vd-bubble p:last-child{margin:0}
.vd-li{display:flex;gap:8px;margin:3px 0}.vd-li i{width:6px;height:6px;border-radius:50%;background:var(--blue2);margin-top:8px;flex-shrink:0}
.vd-h{font-weight:800;margin:6px 0 2px}
.vd-ref{display:inline-block;padding:1px 7px;border-radius:6px;background:#EEF2FF;color:#3730A3;font-size:12px;font-weight:600}
.vd-steps{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px}
.vd-steps span{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:#3730A3;background:rgba(224,231,255,.8);padding:3px 9px;border-radius:999px}
.vd-tools{display:flex;align-items:center;gap:2px;margin-top:6px;flex-wrap:wrap}
.vd-tools button{width:30px;height:28px;border:0;border-radius:8px;background:transparent;color:#6B7094;display:grid;place-items:center;cursor:pointer}
.vd-tools button:hover:not(:disabled){background:rgba(255,255,255,.8);color:var(--ink)}
.vd-tools button.on{color:var(--blue)}
.vd-tools button:disabled{cursor:default}
.vd-tools .vd-link{width:auto;display:inline-flex;gap:2px;padding:0 10px;font-size:12px;font-weight:700;color:#3730A3;background:#EEF2FF;border-radius:999px;margin-left:4px}
.vd-typing{display:flex;gap:5px;align-items:center;padding:14px 16px}
.vd-typing i{width:7px;height:7px;border-radius:50%;background:var(--blue2);animation:vdp 1s infinite}
.vd-typing i:nth-child(2){animation-delay:.15s}.vd-typing i:nth-child(3){animation-delay:.3s}
@keyframes vdp{0%,100%{opacity:.35;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}
.vd-cards{display:flex;flex-direction:column;gap:8px;margin-top:8px;width:100%}
.vd-card{background:#fff;border-radius:18px;padding:14px;box-shadow:0 6px 18px rgba(70,80,160,.08);font-size:13.5px}
.vd-card-t{display:flex;align-items:center;gap:6px;font-weight:700;margin-bottom:10px}
.vd-docs{display:flex;flex-direction:column;gap:8px}
.vd-doc{display:flex;align-items:center;gap:11px}
.vd-doc-av{width:42px;height:42px;border-radius:14px;background:#E0E7FF;color:#3730A3;display:grid;place-items:center;font-weight:800;flex-shrink:0}
.vd-doc b{display:block;font-size:14px}.vd-doc small{display:block;font-size:12px;color:var(--muted)}.vd-doc em{display:block;font-style:normal;font-size:12px;color:#B45309;margin-top:1px}
.vd-slots{display:flex;flex-wrap:wrap;gap:6px}
.vd-slots button{border:1.5px solid #DBEAFE;background:#F8FBFF;color:#1D4ED8;border-radius:999px;padding:7px 12px;font-size:12.5px;font-weight:700;cursor:pointer}
.vd-slots button:hover{background:#DBEAFE}
.vd-eyebrow{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#4F46E5;margin-bottom:8px}
.vd-prop-who{display:block;font-size:16px}.vd-prop-what{font-size:13px;color:var(--muted);margin:2px 0 12px}
.vd-summary dl{display:grid;grid-template-columns:auto 1fr;gap:5px 12px;margin:0 0 12px;font-size:13px}
.vd-summary dt{color:var(--muted)}.vd-summary dd{margin:0;font-weight:600}
.vd-fine{display:block;font-size:11px;color:var(--muted);margin-top:8px}
.vd-emergency{background:#FEF2F2;border:1px solid #FECACA}
.vd-em-head{display:flex;align-items:center;gap:7px;font-weight:800;color:#B91C1C;font-size:15px}
.vd-emergency p{margin:6px 0 12px;color:#7F1D1D;line-height:1.5}
.vd-sources{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.vd-sources>span{font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;margin-right:2px}
.vd-src{display:inline-flex;align-items:center;gap:5px;border:1px solid #E0E7FF;background:#fff;color:#3730A3;border-radius:999px;padding:5px 10px;font-size:11.5px;font-weight:600;cursor:pointer}
.vd-row{display:flex;gap:8px;flex-wrap:wrap}.vd-row.end{justify-content:flex-end}
.vd-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 16px;border-radius:14px;border:1.5px solid transparent;font-size:13.5px;font-weight:700;cursor:pointer;text-decoration:none;white-space:nowrap}
.vd-btn.sm{padding:7px 12px;font-size:12.5px;border-radius:12px}
.vd-btn.pri{background:linear-gradient(120deg,#6366F1,#3B82F6);color:#fff;box-shadow:0 8px 18px rgba(79,70,229,.25)}
.vd-btn.soft{background:#EEF2FF;color:#3730A3}
.vd-btn.line{background:#fff;color:var(--ink);border-color:#E2E5F1}
.vd-btn.danger{background:#DC2626;color:#fff}
.vd-btn.danger-line{background:#fff;color:#DC2626;border-color:#FECACA}
.vd-btn:disabled{opacity:.5;cursor:not-allowed}
.vd-ok{display:flex;align-items:center;gap:6px;color:#15803D;font-weight:700}
.vd-muted{color:var(--muted)}
.vd-composer-wrap{position:relative;display:flex;align-items:center;gap:10px;padding:12px clamp(12px,2.4vw,28px) 16px}
.vd-composer{flex:1;display:flex;align-items:center;gap:8px;padding:6px;border-radius:999px;background:#fff;box-shadow:0 10px 28px rgba(70,80,160,.12);min-width:0}
.vd-plus,.vd-mic{width:40px;height:40px;border-radius:50%;border:0;display:grid;place-items:center;cursor:pointer;flex-shrink:0}
.vd-plus{background:#F1F3FA;color:var(--ink)}.vd-plus.on{background:#E0E7FF;color:#3730A3}
.vd-mic{background:#F1F3FA;color:var(--ink)}.vd-mic.rec{background:#FEE2E2;color:#DC2626;animation:vdpulse 1.2s infinite}
@keyframes vdpulse{0%{box-shadow:0 0 0 0 rgba(220,38,38,.35)}70%{box-shadow:0 0 0 12px rgba(220,38,38,0)}100%{box-shadow:0 0 0 0 rgba(220,38,38,0)}}
.vd-composer textarea{flex:1;min-width:0;border:0;outline:0;resize:none;font:14px/1.5 inherit;padding:9px 4px;background:transparent;color:var(--ink);max-height:120px;border-left:1.5px solid #CBD2E6;padding-left:12px}
.vd-send{width:52px;height:52px;border-radius:50%;border:0;background:linear-gradient(135deg,#93C5FD,#60A5FA);color:#fff;display:grid;place-items:center;cursor:pointer;flex-shrink:0;box-shadow:0 10px 22px rgba(96,165,250,.45)}
.vd-send:disabled{opacity:.55;box-shadow:none;cursor:not-allowed}
.vd-menu{position:absolute;left:clamp(12px,2.4vw,28px);bottom:76px;z-index:20;width:min(300px,86vw);padding:8px;border-radius:20px;background:#fff;box-shadow:0 20px 50px rgba(30,40,100,.2)}
.vd-menu button{width:100%;display:flex;align-items:center;gap:10px;padding:10px 12px;border:0;border-radius:12px;background:none;cursor:pointer;font-size:13.5px;color:var(--ink);text-align:left}
.vd-menu button:hover{background:#F4F6FC}
.vd-modal-bg,.vd-sheet-bg{position:fixed;inset:0;z-index:1100;background:rgba(20,24,60,.45);backdrop-filter:blur(3px)}
.vd-modal-bg{display:grid;place-items:center;padding:16px}
.vd-modal{position:relative;width:100%;max-width:520px;max-height:90vh;overflow-y:auto;background:#fff;border-radius:26px;padding:26px;box-shadow:0 30px 80px rgba(20,24,60,.35)}
.vd-modal-x{position:absolute;top:14px;right:14px;width:34px;height:34px;border-radius:10px;border:0;background:#F4F6FC;cursor:pointer;display:grid;place-items:center}
.vd-modal-ico{width:50px;height:50px;border-radius:16px;background:linear-gradient(135deg,#E0E7FF,#DBEAFE);color:#3730A3;display:grid;place-items:center;margin-bottom:12px}
.vd-modal h3{margin:0 0 6px;font-size:20px;letter-spacing:-.01em}
.vd-modal>p{margin:0 0 14px;color:var(--muted);font-size:14px;line-height:1.55}
.vd-consent-list{list-style:none;margin:0 0 16px;padding:0;display:flex;flex-direction:column;gap:10px}
.vd-consent-list li{display:flex;gap:10px;font-size:13px;line-height:1.55;color:#33385E}
.vd-consent-list svg{flex-shrink:0;margin-top:2px;color:#4F46E5}
.vd-check{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.5;margin-bottom:16px;cursor:pointer}
.vd-check input{width:18px;height:18px;margin-top:1px;accent-color:#4F46E5;flex-shrink:0}
.vd-check a{color:#4F46E5}
.vd-consent-on{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:#F0FDF4;color:#15803D;font-size:13px;font-weight:700;margin-bottom:16px}
.vd-log{display:flex;flex-direction:column;max-height:50vh;overflow-y:auto}
.vd-log div{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #EEF0F7;font-size:13px}
.vd-log small{color:var(--muted);white-space:nowrap}
.vd-skel{height:120px;border-radius:14px;background:#F1F3FA}
.vd-lang{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:999px;border:1px solid #E0E7FF;background:#fff;color:#3730A3;font-size:12.5px;font-weight:700;cursor:pointer;max-width:170px}
.vd-lang span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vd-lang-hint{display:inline-flex;align-items:center;gap:6px;margin:-8px 0 16px;padding:6px 12px;border-radius:999px;border:0;background:rgba(224,231,255,.7);color:#3730A3;font-size:12.5px;cursor:pointer}
.vd-modal.wide{max-width:640px}
.vd-lang-search{width:100%;padding:11px 14px;border-radius:14px;border:1.5px solid #E2E5F1;font-size:14px;outline:none;margin-bottom:12px;font-family:inherit}
.vd-lang-search:focus{border-color:#818CF8}
.vd-langs{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;max-height:46vh;overflow-y:auto;padding:2px}
.vd-lang-opt{position:relative;text-align:left;padding:11px 12px;border-radius:14px;border:1.5px solid #EEF0F7;background:#FAFBFF;cursor:pointer;color:var(--ink)}
.vd-lang-opt:hover{border-color:#C7D2FE}
.vd-lang-opt.on{border-color:#6366F1;background:#EEF2FF}
.vd-lang-opt b{display:block;font-size:16px;font-weight:700;line-height:1.3}
.vd-lang-opt small{display:block;font-size:11.5px;color:var(--muted)}
.vd-lang-tags{position:absolute;top:8px;right:8px;display:flex;gap:4px;align-items:center;color:#4F46E5}
.vd-lang-tags i{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#E0E7FF;font-style:normal}
.vd-lang-note{display:flex;gap:6px;align-items:flex-start;font-size:11.5px;color:var(--muted);margin:12px 0 0;line-height:1.5}
.vd-notice{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:1200;display:flex;align-items:flex-start;gap:8px;max-width:min(520px,92vw);padding:11px 12px 11px 14px;border-radius:14px;background:#1B1F3B;color:#fff;font-size:13px;line-height:1.5;box-shadow:0 16px 40px rgba(20,24,60,.35)}
.vd-notice svg{flex-shrink:0;margin-top:2px}
.vd-notice button{border:0;background:none;color:#fff;cursor:pointer;padding:2px;display:grid;opacity:.7}
.only-m{display:none}
.vd-sheet-bg{display:none}
@media(max-width:1020px){
  .vd-shell{grid-template-columns:1fr;padding:10px;gap:0}
  .vd-side{position:fixed;left:0;top:0;bottom:0;width:min(360px,92vw);z-index:1101;border-radius:0 26px 26px 0;transform:translateX(-105%);transition:transform .25s;background:#F7F6FF}
  .vd-side.open{transform:none}
  .vd-sheet-bg{display:block}
  .only-m{display:grid}
  .vd-sum-btn{display:grid}
}
@media(max-width:768px){
  .vd-shell{padding:6px 8px 8px;height:calc(100vh - 56px);height:calc(100dvh - 56px)}
  .vd-main{border-radius:24px}
  .vd-top{padding:10px 12px;gap:8px}
  .vd-top-id small{display:none}
  .vd-consent span{display:none}.vd-consent{padding:9px}
  .vd-lang{padding:8px 10px;max-width:110px}
  .vd-msg-body{max-width:88%}
  .vd-composer-wrap{padding:10px 10px 12px;gap:8px}
  .vd-send{width:46px;height:46px}
  .vd-plus,.vd-mic{width:36px;height:36px}
  .vd-cap small{white-space:normal}
}
`;
