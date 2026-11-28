import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../store';
import { api } from '../api';
import { payWithRazorpay, rupees } from '../utils/checkout';
import { useLang } from '../i18n';

interface Card {
  type: 'doctors' | 'slots' | 'booking_proposal' | 'emergency';
  [k: string]: any;
}
interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  apiText?: string;          // what the agent receives (may hold ids the patient doesn't need to see)
  timestamp: Date;
  actions?: string[];
  cards?: Card[];
  steps?: string[];
}

// Compact note so the agent remembers what it showed (ids, slots) on the next turn.
const cardsToNote = (cards: Card[] = []) => cards.map(c => {
  if (c.type === 'doctors') return `[Shown doctors: ${c.doctors.map((d: any) => `${d.full_name} (doctor_id: ${d.id}, ${d.medical_system}${d.specialization ? ', ' + d.specialization : ''})`).join('; ')}]`;
  if (c.type === 'slots') return `[Shown free slots for ${c.doctor_name} (doctor_id: ${c.doctor_id}) on ${c.date}: ${c.slots.join(', ')}; consult types: ${(c.consult_types || []).join('/')}]`;
  if (c.type === 'booking_proposal') return `[Confirmation card shown for ${c.doctor_name} on ${c.date} at ${c.time} (${c.consult_type}); waiting for patient to tap Confirm]`;
  if (c.type === 'emergency') return `[Emergency card shown]`;
  return '';
}).join('\n');

export default function ChatbotPage({ onNav }: { onNav?: (path: string) => void }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([{
    id: '0',
    role: 'assistant',
    text: `Namaste! 🙏 I'm Veda, your Deemona Doctors health agent.\n\nTell me what you're feeling and I will:\n• guide you on what to do and which precautions to take\n• find the right doctor for you\n• check live availability and prepare your appointment — you just tap Confirm\n\nHow are you feeling today?`,
    timestamp: new Date(),
  }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [bookingState, setBookingState] = useState<Record<string, 'loading' | 'done' | 'error' | 'dismissed'>>({});
  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  useEffect(() => {
    synthRef.current = window.speechSynthesis;
    return () => { synthRef.current?.cancel(); };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Speak text using Web Speech API
  const speak = (text: string) => {
    if (!voiceEnabled || !synthRef.current) return;
    synthRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*_#]/g, ''));
    utterance.rate = 0.9;
    utterance.pitch = 1.1;
    utterance.volume = 1;
    // Prefer Indian English voice if available
    const voices = synthRef.current.getVoices();
    const indVoice = voices.find(v => v.lang.includes('en-IN')) || voices.find(v => v.lang.includes('en'));
    if (indVoice) utterance.voice = indVoice;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    synthRef.current.speak(utterance);
  };

  const stopSpeaking = () => {
    synthRef.current?.cancel();
    setSpeaking(false);
  };

  const pendingVoiceText = useRef('');

  // Voice input using Web Speech API
  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { alert('Voice input not supported. Please use Chrome.'); return; }
    pendingVoiceText.current = '';
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onstart = () => { setListening(true); console.log('[Veda] Listening started'); };
    recognition.onresult = (e: any) => {
      let interim = '';
      let final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      const current = final || interim;
      pendingVoiceText.current = current;
      setInput(current);
      console.log('[Veda] Heard:', current, 'final:', !!final);
    };
    recognition.onerror = (e: any) => {
      console.log('[Veda] Speech error:', e.error);
      setListening(false);
    };
    recognition.onend = () => {
      console.log('[Veda] Listening ended, text:', pendingVoiceText.current);
      setListening(false);
      if (pendingVoiceText.current.trim()) {
        const text = pendingVoiceText.current.trim();
        pendingVoiceText.current = '';
        setInput('');
        setTimeout(() => sendMessage(text), 100);
      }
    };
    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const sendMessage = async (text?: string, apiText?: string) => {
    const msgText = text || input.trim();
    if (!msgText || loading) return;
    setInput('');
    stopSpeaking();

    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: msgText, apiText, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const history = [...messages, userMsg].slice(-20).map(m => ({
        role: m.role,
        content: m.apiText || (m.text + (m.cards?.length ? '\n' + cardsToNote(m.cards) : '')),
      }));

      const { data: respData } = await api.post('/chatbot/agent', { messages: history, lang: useLang.getState().lang });
      const replyText: string = respData.data?.text || "I'm sorry, I couldn't process that. Please try again.";
      const cards: Card[] = respData.data?.cards || [];
      const steps: string[] = respData.data?.steps || [];

      const assistantMsg: Message = { id: (Date.now() + 1).toString(), role: 'assistant', text: replyText, timestamp: new Date(), cards, steps };
      setMessages(prev => [...prev, assistantMsg]);
      speak(replyText);
    } catch (err: any) {
      const code = err?.response?.data?.error?.code;
      const errText = code === 'RATE_LIMITED'
        ? 'You are sending messages very quickly. Please wait a few minutes and try again.'
        : code === 'AI_UNAVAILABLE'
          ? "I'm temporarily unavailable. You can still find a doctor or book right now:"
          : "I'm having trouble connecting. Please try again in a moment, or book a doctor directly:";
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'assistant', text: errText, timestamp: new Date(), actions: code === 'RATE_LIMITED' ? [] : ['book', 'online'] }]);
    } finally {
      setLoading(false);
    }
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
          setMessages(prev => [...prev, { id: Date.now().toString(), role: 'assistant', text: `${why} Your slot with ${r.doctor_name} is held for 15 minutes — you can pay from My Appointments.`, timestamp: new Date(), actions: ['appointments'] }]);
          return;
        }
      }
      setBookingState(p => ({ ...p, [id]: 'done' }));
      const paidLine = r.payment?.required ? ` Payment of ${rupees(r.quote?.total_paise)} received.` : '';
      const t = `✅ Booked!${paidLine} Your ${r.consult_type} consultation with ${r.doctor_name} is set for ${r.appt_date} at ${r.appt_time}. The doctor will confirm it, and you can see it under Appointments.`;
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'assistant', text: t, timestamp: new Date(), actions: ['appointments'] }]);
      speak(`Your appointment with ${r.doctor_name} is booked.`);
    } catch (err: any) {
      setBookingState(p => ({ ...p, [id]: 'error' }));
      const m = err?.response?.data?.error?.message || 'Could not complete the booking.';
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'assistant', text: `${m} Tell me and I will find another slot for you.`, timestamp: new Date() }]);
    }
  };

  const slotMessage = (c: Card, time: string) => {
    const type = (c.consult_types || []).includes('video') || !(c.consult_types || []).length ? 'video' : c.consult_types[0];
    sendMessage(`Book ${time} on ${c.date}`, `Book the ${time} slot on ${c.date} with ${c.doctor_name} (doctor_id: ${c.doctor_id}) as a ${type} consultation.`);
  };

  const renderCard = (c: Card, i: number) => {
    const box: any = { background:'#fff', border:'1px solid #E6ECF5', borderRadius:16, padding:14, boxShadow:'0 2px 10px rgba(30,64,120,.06)', maxWidth:560, width:'100%' };
    if (c.type === 'emergency') {
      return (
        <div key={i} style={{ ...box, background:'#FEF2F2', border:'1px solid #FCA5A5' }}>
          <div style={{ fontSize:14, fontWeight:800, color:'#991B1B', marginBottom:4 }}>🚨 This may be an emergency</div>
          <div style={{ fontSize:13, color:'#7F1D1D', marginBottom:10 }}>{c.reason}. Do not wait — call emergency services or go to the nearest hospital now.</div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <a href="tel:112" style={{ padding:'9px 16px', borderRadius:10, background:'#DC2626', color:'#fff', fontSize:13, fontWeight:700, textDecoration:'none' }}>📞 Call 112</a>
            <button onClick={() => onNav?.('/online')} style={{ padding:'9px 16px', borderRadius:10, border:'1px solid #FCA5A5', background:'#fff', color:'#991B1B', fontSize:13, fontWeight:700, cursor:'pointer' }}>See online doctors</button>
          </div>
        </div>
      );
    }
    if (c.type === 'doctors') {
      return (
        <div key={i} style={{ display:'flex', flexDirection:'column', gap:8, maxWidth:560, width:'100%' }}>
          {c.doctors.map((d: any) => (
            <div key={d.id} style={{ ...box, display:'flex', alignItems:'center', gap:12 }}>
              <div style={{ width:44, height:44, borderRadius:'50%', background:'linear-gradient(135deg,#0A7B6C,#52B0A0)', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, flexShrink:0 }}>
                {d.full_name?.replace(/^Dr\.?\s*/i, '').split(' ').map((w: string) => w[0]).slice(0, 2).join('')}
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:14, fontWeight:700, color:'#0F1F4B' }}>{d.full_name}</div>
                <div style={{ fontSize:12, color:'var(--text-secondary)', textTransform:'capitalize' }}>
                  {d.medical_system}{d.specialization ? ` · ${d.specialization}` : ''}{d.experience_years ? ` · ${d.experience_years} yrs` : ''}
                </div>
                <div style={{ fontSize:12, color:'var(--text-muted)' }}>
                  {d.avg_rating ? `⭐ ${parseFloat(d.avg_rating).toFixed(1)}` : ''}{d.min_fee ? `  ·  from ₹${Math.round(d.min_fee)}` : ''}{c.online ? '  ·  🟢 online now' : ''}
                </div>
              </div>
              <button onClick={() => sendMessage(`Check slots for ${d.full_name}`, `Check the earliest available slots for ${d.full_name} (doctor_id: ${d.id}), starting today.`)}
                style={{ padding:'8px 12px', borderRadius:10, border:'1px solid var(--primary)', background:'var(--primary-light)', color:'var(--primary)', fontSize:12, fontWeight:700, cursor:'pointer', whiteSpace:'nowrap' }}>
                Check slots
              </button>
            </div>
          ))}
        </div>
      );
    }
    if (c.type === 'slots') {
      return (
        <div key={i} style={box}>
          <div style={{ fontSize:13, fontWeight:700, color:'#0F1F4B', marginBottom:8 }}>🗓️ {c.doctor_name} · {c.date}</div>
          <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
            {c.slots.map((t: string) => (
              <button key={t} onClick={() => slotMessage(c, t)}
                style={{ padding:'7px 14px', borderRadius:10, border:'1px solid #CFE3DF', background:'#F2FAF8', color:'var(--primary)', fontSize:13, fontWeight:700, cursor:'pointer' }}>{t}</button>
            ))}
          </div>
        </div>
      );
    }
    // booking_proposal
    const st = bookingState[c.proposal_id];
    return (
      <div key={i} style={{ ...box, border:'1px solid #9ADBCF', background:'linear-gradient(135deg,#F2FAF8,#fff)' }}>
        <div style={{ fontSize:12, fontWeight:700, color:'var(--primary)', marginBottom:6, textTransform:'uppercase', letterSpacing:'.04em' }}>Please confirm your appointment</div>
        <div style={{ fontSize:15, fontWeight:800, color:'#0F1F4B' }}>{c.doctor_name}</div>
        <div style={{ fontSize:13, color:'var(--text-secondary)', margin:'2px 0 10px' }}>
          <span style={{ textTransform:'capitalize' }}>{c.medical_system}</span> · {c.date} at {c.time} · {c.consult_type} consultation{c.fee != null ? ` · ₹${Math.round(c.fee)}` : ''}
        </div>
        {st === 'done' ? (
          <div style={{ fontSize:13, fontWeight:700, color:'#16A34A' }}>✓ Confirmed</div>
        ) : st === 'dismissed' ? (
          <div style={{ fontSize:13, color:'var(--text-muted)' }}>Cancelled</div>
        ) : (
          <div style={{ display:'flex', gap:8 }}>
            <button disabled={st === 'loading'} onClick={() => confirmBooking(c)}
              style={{ flex:1, padding:'10px', borderRadius:10, border:'none', background:'linear-gradient(135deg,#0A7B6C,#12A58F)', color:'#fff', fontSize:13, fontWeight:700, cursor: st === 'loading' ? 'wait' : 'pointer' }}>
              {st === 'loading' ? 'Booking…' : '✓ Confirm & book'}
            </button>
            <button disabled={st === 'loading'} onClick={() => setBookingState(p => ({ ...p, [c.proposal_id]: 'dismissed' }))}
              style={{ padding:'10px 14px', borderRadius:10, border:'1px solid var(--border)', background:'#fff', color:'var(--text-secondary)', fontSize:13, cursor:'pointer' }}>Cancel</button>
          </div>
        )}
      </div>
    );
  };

  const quickQuestions = [
    '🤒 I have fever and body ache — what should I do?',
    '🩺 Find me a doctor and book the earliest slot',
    '😰 I feel stressed and anxious',
    '⚡ I need a doctor right now',
    '📅 Show my upcoming appointments',
  ];

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100vh', background:'var(--bg)', fontFamily:'var(--font-body)' }}>
      {/* Header */}
      <div style={{ padding:'14px 20px', background:'#fff', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:12, flexShrink:0 }}>
        <div style={{ width:40, height:40, borderRadius:'50%', background:'linear-gradient(135deg, var(--primary) 0%, #7C3AED 100%)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18 }}>
          🤖
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:16, fontWeight:700, color:'var(--text-primary)', fontFamily:'var(--font-display)' }}>Veda — your AI health agent</div>
          <div style={{ fontSize:12, color:'#22C55E', display:'flex', alignItems:'center', gap:4 }}>
            <div style={{ width:6, height:6, borderRadius:'50%', background:'#22C55E' }}/>
            Guides you · finds doctors · books for you · English & Hindi
          </div>
        </div>
        <button onClick={() => { setVoiceEnabled(!voiceEnabled); stopSpeaking(); }}
          style={{ padding:'6px 12px', borderRadius:20, border:'1px solid var(--border)', background: voiceEnabled ? 'var(--primary-light)' : '#fff', color: voiceEnabled ? 'var(--primary)' : 'var(--text-muted)', fontSize:12, cursor:'pointer', fontWeight:600 }}>
          {voiceEnabled ? '🔊 Voice On' : '🔇 Voice Off'}
        </button>
      </div>

      {/* Messages */}
      <div style={{ flex:1, overflowY:'auto', padding:'16px 20px', display:'flex', flexDirection:'column', gap:12 }}>
        {messages.map(msg => (
          <div key={msg.id} style={{ display:'flex', flexDirection:'column', alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start', gap:4 }}>
            {msg.role === 'assistant' && (
              <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                <div style={{ width:24, height:24, borderRadius:'50%', background:'linear-gradient(135deg, var(--primary) 0%, #7C3AED 100%)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12 }}>🤖</div>
                <span style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>Veda</span>
              </div>
            )}
            <div style={{
              maxWidth:'80%', padding:'10px 14px', borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
              background: msg.role === 'user' ? 'var(--primary)' : '#fff',
              color: msg.role === 'user' ? '#fff' : 'var(--text-primary)',
              border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
              fontSize:14, lineHeight:1.6, boxShadow:'var(--shadow-sm)',
              whiteSpace:'pre-wrap' as any,
            }}>
              {msg.text}
            </div>
            {msg.role === 'assistant' && msg.steps && msg.steps.length > 0 && (
              <div style={{ fontSize:11, color:'var(--text-muted)', display:'flex', gap:10, flexWrap:'wrap' }}>
                {msg.steps.map(st => <span key={st}>✓ {st}</span>)}
              </div>
            )}
            {msg.role === 'assistant' && msg.cards && msg.cards.length > 0 && (
              <div style={{ display:'flex', flexDirection:'column', gap:8, width:'100%', maxWidth:'75%' }}>
                {msg.cards.map((c, i) => renderCard(c, i))}
              </div>
            )}
            {msg.role === 'assistant' && (
              <div style={{ display:'flex', gap:6, flexWrap:'wrap', alignItems:'center' }}>
                <button onClick={() => speak(msg.text)}
                  style={{ fontSize:11, color:'var(--text-muted)', background:'none', border:'none', cursor:'pointer', padding:'2px 6px' }}>
                  🔊 Replay
                </button>
                {msg.actions?.includes('book') && (
                  <button onClick={() => onNav?.('/appointments')}
                    style={{ fontSize:11, padding:'4px 10px', borderRadius:20, border:'1px solid var(--primary)', background:'var(--primary-light)', color:'var(--primary)', cursor:'pointer', fontWeight:600 }}>
                    📅 Book Appointment
                  </button>
                )}
                {msg.actions?.includes('appointments') && (
                  <button onClick={() => onNav?.('/appointments')}
                    style={{ fontSize:11, padding:'4px 10px', borderRadius:20, border:'1px solid var(--primary)', background:'var(--primary-light)', color:'var(--primary)', cursor:'pointer', fontWeight:600 }}>
                    📅 View my appointments
                  </button>
                )}
                {msg.actions?.includes('online') && (
                  <button onClick={() => onNav?.('/online')}
                    style={{ fontSize:11, padding:'4px 10px', borderRadius:20, border:'1px solid #22C55E', background:'#ECFDF5', color:'#16A34A', cursor:'pointer', fontWeight:600 }}>
                    ⚡ See Online Doctors
                  </button>
                )}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{ width:24, height:24, borderRadius:'50%', background:'linear-gradient(135deg, var(--primary) 0%, #7C3AED 100%)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12 }}>🤖</div>
            <div style={{ padding:'10px 14px', borderRadius:'16px 16px 16px 4px', background:'#fff', border:'1px solid var(--border)', display:'flex', gap:4 }}>
              {[0,1,2].map(i => <div key={i} style={{ width:7, height:7, borderRadius:'50%', background:'var(--primary)', animation:`pulse 1.2s ${i*0.2}s ease-in-out infinite` }}/>)}
            </div>
          </div>
        )}

        {speaking && (
          <div style={{ display:'flex', justifyContent:'center' }}>
            <div style={{ padding:'6px 14px', borderRadius:20, background:'var(--primary-light)', color:'var(--primary)', fontSize:12, fontWeight:600, display:'flex', alignItems:'center', gap:6 }}>
              <div style={{ width:8, height:8, borderRadius:'50%', background:'var(--primary)', animation:'pulse 0.8s ease-in-out infinite' }}/>
              Veda is speaking...
              <button onClick={stopSpeaking} style={{ background:'none', border:'none', cursor:'pointer', fontSize:11, color:'var(--primary)', marginLeft:4 }}>Stop</button>
            </div>
          </div>
        )}

        <div ref={bottomRef}/>
      </div>

      {/* Quick questions */}
      {messages.length <= 2 && (
        <div style={{ padding:'0 20px 12px', display:'flex', gap:8, flexWrap:'wrap' }}>
          {quickQuestions.map(q => (
            <button key={q} onClick={() => sendMessage(q.replace(/^[^\s]+\s/, ''))}
              style={{ padding:'6px 12px', borderRadius:20, border:'1px solid var(--border)', background:'#fff', color:'var(--text-secondary)', fontSize:12, cursor:'pointer', whiteSpace:'nowrap' }}>
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div style={{ padding:'12px 20px', background:'#fff', borderTop:'1px solid var(--border)', display:'flex', gap:10, alignItems:'flex-end', flexShrink:0 }}>
        <div style={{ flex:1, position:'relative' }}>
          <textarea value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
            placeholder={listening ? '🎤 Listening...' : 'Ask Veda anything about your health...'}
            rows={1}
            style={{ width:'100%', padding:'10px 14px', borderRadius:12, border:'1px solid var(--border)', fontSize:14, outline:'none', resize:'none', fontFamily:'var(--font-body)', lineHeight:1.5, background: listening ? 'var(--primary-light)' : '#fff', boxSizing:'border-box' as any }}/>
        </div>
        <button onClick={listening ? stopListening : startListening}
          style={{ width:42, height:42, borderRadius:'50%', border:'none', background: listening ? '#EF4444' : 'var(--bg)', cursor:'pointer', fontSize:18, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
          {listening ? '⏹' : '🎤'}
        </button>
        <button onClick={() => sendMessage()} disabled={!input.trim() || loading}
          style={{ width:42, height:42, borderRadius:'50%', border:'none', background: !input.trim() || loading ? 'var(--bg)' : 'var(--primary)', color: !input.trim() || loading ? 'var(--text-muted)' : '#fff', cursor: !input.trim() || loading ? 'not-allowed' : 'pointer', fontSize:18, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
          ➤
        </button>
      </div>
      <style>{"@keyframes pulse { 0%,60%,100% { opacity:0.3; transform:scale(1); } 30% { opacity:1; transform:scale(1.2); } }"}</style>
    </div>
  );
}
