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
    if (c.type === 'emergency') {
      return (
        <div key={i} className="veda-card veda-emergency" role="alert">
          <b>🚨 This may be an emergency</b>
          <p>{c.reason}. Do not wait — call emergency services or go to the nearest hospital now.</p>
          <a href="tel:112">📞 Call 112</a>
          <button onClick={() => onNav?.('/online')}>See online doctors</button>
        </div>
      );
    }
    if (c.type === 'doctors') {
      return (
        <div key={i} className="veda-cards" style={{ marginTop: 0 }}>
          {c.doctors.map((d: any) => (
            <div key={d.id} className="veda-card veda-doc">
              <div className="veda-doc-av">{d.full_name?.replace(/^Dr\.?\s*/i, '').split(' ').map((w: string) => w[0]).slice(0, 2).join('')}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{d.full_name}</b>
                <small>{d.medical_system ? d.medical_system[0].toUpperCase() + d.medical_system.slice(1) : ''}{d.specialization ? ` · ${d.specialization}` : ''}{d.experience_years ? ` · ${d.experience_years} yrs` : ''}</small>
                <em>{d.avg_rating ? `★ ${parseFloat(d.avg_rating).toFixed(1)}` : ''}{d.min_fee ? `  ·  from ₹${Math.round(d.min_fee)}` : ''}{c.online ? '  ·  🟢 online now' : ''}</em>
              </div>
              <button className="veda-chip-btn" onClick={() => sendMessage(`Check slots for ${d.full_name}`, `Check the earliest available slots for ${d.full_name} (doctor_id: ${d.id}), starting today.`)}>Check slots</button>
            </div>
          ))}
        </div>
      );
    }
    if (c.type === 'slots') {
      return (
        <div key={i} className="veda-card">
          <div className="veda-card-title">🗓️ {c.doctor_name} · {c.date}</div>
          <div className="veda-slots">{c.slots.map((t: string) => <button key={t} onClick={() => slotMessage(c, t)}>{t}</button>)}</div>
        </div>
      );
    }
    const st = bookingState[c.proposal_id];
    return (
      <div key={i} className="veda-card veda-proposal">
        <div className="eyebrow">PLEASE CONFIRM YOUR APPOINTMENT</div>
        <div className="who">{c.doctor_name}</div>
        <div className="what"><span style={{ textTransform: 'capitalize' }}>{c.medical_system}</span> · {c.date} at {c.time} · {c.consult_type} consultation{c.fee != null ? ` · ₹${Math.round(c.fee)}` : ''}</div>
        {st === 'done' ? <div className="veda-ok">✓ Confirmed</div>
          : st === 'dismissed' ? <div className="veda-muted">Cancelled</div>
          : <div className="row">
              <button className="veda-confirm" disabled={st === 'loading'} onClick={() => confirmBooking(c)}>{st === 'loading' ? 'Booking…' : '✓ Confirm & book'}</button>
              <button className="veda-dismiss" disabled={st === 'loading'} onClick={() => setBookingState(p => ({ ...p, [c.proposal_id]: 'dismissed' }))}>Cancel</button>
            </div>}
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
    <div className="veda-shell">
      <header className="veda-topbar">
        <div className="veda-brand">
          <div className="veda-brand-mark">✦</div>
          <div><strong>Deemona Doctors</strong><span>PERSONAL HEALTH COMPANION</span></div>
        </div>
        <div className="veda-top-actions">
          <div className="veda-secure"><span /> Private health conversation</div>
          <button className={`veda-voice-toggle ${voiceEnabled ? 'is-on' : ''}`} onClick={() => { setVoiceEnabled(!voiceEnabled); stopSpeaking(); }}>
            {voiceEnabled ? '🔊 Voice on' : '🔇 Voice off'}
          </button>
        </div>
      </header>

      <main className="veda-layout">
        <aside className="veda-side">
          <div className="veda-side-orb">✧</div>
          <div className="veda-eyebrow">MEET YOUR HEALTH AGENT</div>
          <h1>Care that<br /><em>starts with</em><br />a conversation.</h1>
          <p className="veda-side-copy">Veda guides you, finds the right doctor and books your appointment — you just tap Confirm.</p>
          <div className="veda-feature-list">
            <div><span className="veda-feature-icon">✚</span><section><b>Understand your concern</b><small>Guidance and precautions in your own words</small></section></div>
            <div><span className="veda-feature-icon">⌕</span><section><b>Find the right doctor</b><small>Live availability across all medical systems</small></section></div>
            <div><span className="veda-feature-icon">↗</span><section><b>Book in one tap</b><small>Veda prepares it, you confirm and pay</small></section></div>
          </div>
          <div className="veda-systems">
            <span>CARE SYSTEMS</span>
            <div>Allopathy <i>·</i> Ayurveda <i>·</i> Homeopathy</div>
            <div>Yoga Therapy <i>·</i> Naturopathy <i>·</i> Unani</div>
          </div>
          <div className="veda-disclaimer">Veda offers general guidance, not a medical diagnosis. In an emergency call 112 or go to the nearest hospital.</div>
        </aside>

        <section className="veda-chat-panel">
          <div className="veda-chat-heading">
            <div className="veda-avatar">V</div>
            <div className="veda-heading-copy"><h2>Chat with Veda</h2><p><span className="veda-online-dot" /> Your AI health agent · English &amp; Hindi</p></div>
            <div className="veda-session-tag">AI AGENT</div>
          </div>

          <div className="veda-messages">
            {messages.map(msg => (
              <div key={msg.id} className={`veda-message-row ${msg.role === 'user' ? 'from-user' : 'from-veda'}`}>
                {msg.role === 'assistant' && <div className="veda-message-avatar">V</div>}
                <div className="veda-message-content">
                  {msg.role === 'assistant' && <div className="veda-sender">VEDA <span>· HEALTH AGENT</span></div>}
                  <div className={`veda-bubble ${msg.role === 'user' ? 'user-bubble' : 'assistant-bubble'}`}>{msg.text}</div>
                  {msg.role === 'assistant' && msg.steps && msg.steps.length > 0 && <div className="veda-steps">{msg.steps.map(s => <span key={s}>{s}</span>)}</div>}
                  {msg.role === 'assistant' && msg.cards && msg.cards.length > 0 && <div className="veda-cards">{msg.cards.map((c, i) => renderCard(c, i))}</div>}
                  {msg.role === 'assistant' && (
                    <div className="veda-message-tools">
                      <button onClick={() => speak(msg.text)}>🔊 Listen</button>
                      {msg.actions?.includes('book') && <button className="veda-action-link" onClick={() => onNav?.('/doctors')}>Find a doctor ↗</button>}
                      {msg.actions?.includes('appointments') && <button className="veda-action-link" onClick={() => onNav?.('/appointments')}>View my appointments ↗</button>}
                      {msg.actions?.includes('online') && <button className="veda-action-link" onClick={() => onNav?.('/online')}>See online doctors ↗</button>}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && <div className="veda-message-row from-veda"><div className="veda-message-avatar">V</div><div className="veda-bubble assistant-bubble veda-typing"><i /><i /><i /></div></div>}
            {speaking && <div className="veda-speaking"><span /> Veda is speaking <button onClick={stopSpeaking}>Stop</button></div>}
            <div ref={bottomRef} />
          </div>

          {messages.length <= 2 && <div className="veda-suggestions"><div className="veda-suggestions-title">NOT SURE WHERE TO START?</div><div className="veda-suggestion-list">{quickQuestions.map(q => <button key={q} onClick={() => sendMessage(q.replace(/^[^\s]+\s/, ''))}>{q}</button>)}</div></div>}

          <div className="veda-composer-wrap">
            <div className="veda-composer">
              <textarea value={input} onChange={e => setInput(e.target.value)} aria-label="Message Veda"
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                placeholder={listening ? 'Listening… speak now' : 'Tell Veda what’s on your mind…'} rows={1} />
              <button className={`veda-mic ${listening ? 'recording' : ''}`} onClick={listening ? stopListening : startListening} title={listening ? 'Stop listening' : 'Use voice input'} aria-label={listening ? 'Stop listening' : 'Use voice input'}>{listening ? '■' : '🎤'}</button>
              <button className="veda-send" onClick={() => sendMessage()} disabled={!input.trim() || loading} aria-label="Send">↑</button>
            </div>
            <div className="veda-composer-foot"><span>Enter to send <b>·</b> Shift + Enter for a new line</span><span>🔒 Your conversation is private</span></div>
          </div>
        </section>
      </main>
      <style>{`
        .veda-shell{height:100vh;min-height:620px;display:flex;flex-direction:column;background:#f4f2fc;color:#151b48;font-family:Inter,ui-sans-serif,system-ui,-apple-system,sans-serif;overflow:hidden}
        .veda-topbar{height:76px;flex-shrink:0;background:#111943;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 clamp(18px,4vw,58px);box-shadow:0 8px 28px #10184222}
        .veda-brand{display:flex;align-items:center;gap:12px}.veda-brand-mark{width:39px;height:39px;border-radius:13px;background:linear-gradient(135deg,#9b42f5,#315df4);display:grid;place-items:center;font-size:25px;color:white;box-shadow:0 6px 18px #753df455}.veda-brand strong{display:block;font-size:16px;letter-spacing:-.3px}.veda-brand span{display:block;font-size:9px;letter-spacing:1.6px;color:#b9c3f4;margin-top:3px}
        .veda-top-actions{display:flex;align-items:center;gap:18px}.veda-secure{font-size:11px;color:#c8d0f4}.veda-secure span,.veda-online-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#48d6b0;margin-right:7px;box-shadow:0 0 0 4px #48d6b022}.veda-voice-toggle{border:1px solid #56618f;background:#202b5c;color:#dfe4ff;border-radius:30px;padding:9px 14px;font-size:12px;font-weight:650;cursor:pointer}.veda-voice-toggle.is-on{background:#34256f;border-color:#8c64f5;color:#fff}
        .veda-layout{width:min(1440px,100%);margin:0 auto;flex:1;min-height:0;padding:26px clamp(16px,3vw,42px);display:grid;grid-template-columns:minmax(250px,330px) minmax(0,1fr);gap:22px}
        .veda-side{position:relative;overflow:hidden;border-radius:25px;padding:34px 28px;background:radial-gradient(circle at 90% 8%,#6949d7 0,transparent 34%),linear-gradient(155deg,#151d50 0%,#202568 60%,#39217c 100%);color:white;display:flex;flex-direction:column;box-shadow:0 18px 45px #1b1c5630}.veda-side:after{content:"";position:absolute;width:280px;height:280px;border:1px solid #a99bff35;border-radius:50%;right:-170px;bottom:100px;box-shadow:0 0 0 28px #a99bff0c,0 0 0 58px #a99bff0a}.veda-side-orb{width:42px;height:42px;border-radius:14px;background:linear-gradient(135deg,#a44bff,#3d70ff);display:grid;place-items:center;font-size:25px;margin-bottom:26px}.veda-eyebrow{font-size:9px;letter-spacing:2px;color:#c6baff;font-weight:800}.veda-side h1{font-size:clamp(28px,2.6vw,38px);line-height:1.12;letter-spacing:-1.6px;margin:14px 0}.veda-side h1 em{font-style:normal;color:#b58cff}.veda-side-copy{font-size:13px;line-height:1.75;color:#d1d6f5;max-width:250px;margin:0 0 25px}.veda-feature-list{display:grid;gap:17px;margin-top:4px}.veda-feature-list>div{display:flex;gap:12px;align-items:center}.veda-feature-icon{width:35px;height:35px;flex-shrink:0;border-radius:12px;background:#ffffff16;border:1px solid #ffffff22;display:grid;place-items:center;color:#d4bdff;font-size:17px}.veda-feature-list b{display:block;font-size:12px}.veda-feature-list small{display:block;color:#bfc7ee;font-size:10px;margin-top:4px}.veda-systems{margin-top:auto;padding-top:25px;color:#e2e4ff;font-size:10px;line-height:1.9}.veda-systems>span{display:block;font-size:8px;letter-spacing:1.7px;color:#aeb8ee;margin-bottom:7px}.veda-systems i{color:#a989ff;font-style:normal;padding:0 3px}.veda-disclaimer{border-top:1px solid #ffffff24;margin-top:16px;padding-top:13px;color:#aeb8dc;font-size:9px;line-height:1.6}
        .veda-chat-panel{min-width:0;min-height:0;background:#fff;border:1px solid #e5e1f6;border-radius:25px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 16px 50px #25205c12}.veda-chat-heading{height:78px;flex-shrink:0;display:flex;align-items:center;gap:13px;padding:0 25px;border-bottom:1px solid #eeeaf8;background:linear-gradient(90deg,#fff,#faf9ff)}.veda-avatar,.veda-message-avatar{display:grid;place-items:center;background:linear-gradient(135deg,#873cf1,#315ef5);color:white;font-weight:800}.veda-avatar{width:43px;height:43px;border-radius:15px;font-size:20px;box-shadow:0 6px 16px #7048d633}.veda-heading-copy{flex:1}.veda-heading-copy h2{font-size:15px;margin:0 0 4px;letter-spacing:-.3px}.veda-heading-copy p{margin:0;font-size:10px;color:#777b9e}.veda-online-dot{width:6px;height:6px;background:#22c99a}.veda-session-tag{font-size:8px;font-weight:800;letter-spacing:1.2px;color:#7545d7;background:#f1ebff;border:1px solid #e4d8ff;border-radius:20px;padding:7px 10px}
        .veda-messages{flex:1;min-height:0;overflow-y:auto;padding:25px clamp(16px,3vw,42px);display:flex;flex-direction:column;gap:20px;background:radial-gradient(ellipse at 100% 0%,#f6f2ff 0,transparent 32%),#fff}.veda-message-row{display:flex;gap:10px;align-items:flex-start}.veda-message-row.from-user{justify-content:flex-end}.veda-message-avatar{width:30px;height:30px;border-radius:11px;font-size:13px;flex-shrink:0}.veda-message-content{max-width:min(76%,650px)}.veda-sender{font-size:9px;letter-spacing:1px;font-weight:800;color:#6c55b8;margin:0 0 7px 3px}.veda-sender span{color:#a0a0ba;font-weight:600}.veda-bubble{padding:14px 17px;font-size:13px;line-height:1.75;white-space:pre-wrap;box-shadow:0 5px 18px #29205c0a}.assistant-bubble{background:#f6f4fc;color:#292d54;border:1px solid #ebe7f7;border-radius:4px 17px 17px 17px}.user-bubble{background:linear-gradient(120deg,#713be8,#315ff2);color:#fff;border-radius:17px 4px 17px 17px;box-shadow:0 8px 20px #6049d52b}.veda-message-tools{display:flex;align-items:center;gap:8px;margin:7px 0 0 3px;flex-wrap:wrap}.veda-message-tools button{border:0;background:transparent;color:#8585a5;font-size:10px;cursor:pointer;padding:4px 6px}.veda-message-tools .veda-action-link{color:#7040d9;font-weight:750;background:#f3efff;border-radius:20px;padding:6px 11px}.veda-typing{display:flex;gap:5px;align-items:center}.veda-typing i{width:6px;height:6px;border-radius:50%;background:#8c68e6;animation:vedaPulse 1s infinite}.veda-typing i:nth-child(2){animation-delay:.15s}.veda-typing i:nth-child(3){animation-delay:.3s}.veda-speaking{align-self:center;color:#7040d9;background:#f3efff;border-radius:20px;padding:7px 12px;font-size:10px}.veda-speaking span{display:inline-block;width:6px;height:6px;background:#8c4df0;border-radius:50%;margin-right:5px}.veda-speaking button{border:0;background:none;color:#7040d9;font-weight:700;cursor:pointer}
        .veda-suggestions{padding:0 clamp(16px,3vw,42px) 15px}.veda-suggestions-title{font-size:8px;letter-spacing:1.5px;font-weight:800;color:#9996b5;margin-bottom:9px}.veda-suggestion-list{display:flex;gap:7px;flex-wrap:wrap}.veda-suggestion-list button{border:1px solid #e5e0f4;background:#fff;border-radius:20px;padding:8px 12px;color:#5d5b81;font-size:10px;cursor:pointer;transition:.18s}.veda-suggestion-list button:hover{border-color:#9970ed;background:#f7f3ff;color:#6038c7}
        .veda-composer-wrap{padding:15px clamp(16px,3vw,42px) 14px;border-top:1px solid #efedf7;background:#fcfbff}.veda-composer{display:flex;align-items:flex-end;gap:9px;padding:8px;border:1px solid #ded9f1;border-radius:17px;background:#fff;box-shadow:0 5px 20px #30236d0b}.veda-composer:focus-within{border-color:#9871ed;box-shadow:0 0 0 3px #8c5cf21a}.veda-composer textarea{flex:1;min-width:0;max-height:110px;resize:none;border:0;outline:0;padding:9px 10px;font:13px/1.5 inherit;color:#22264f;background:transparent}.veda-composer textarea::placeholder{color:#a2a0b8}.veda-mic,.veda-send{width:38px;height:38px;flex-shrink:0;border:0;border-radius:12px;cursor:pointer;font-size:17px}.veda-mic{background:#f2effb;color:#6953ad}.veda-mic.recording{background:#fff0f2;color:#e34e72}.veda-send{background:linear-gradient(135deg,#873cf1,#315ef5);color:#fff;font-size:22px;box-shadow:0 5px 13px #6549d533}.veda-send:disabled{opacity:.35;cursor:not-allowed;box-shadow:none}.veda-composer-foot{display:flex;justify-content:space-between;gap:10px;margin:8px 4px 0;color:#a09db5;font-size:9px}.veda-composer-foot b{padding:0 4px;color:#c4bfda}
        @keyframes vedaPulse{0%,100%{opacity:.35;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}@media(max-width:900px){.veda-layout{grid-template-columns:1fr;padding:14px}.veda-side{display:none}.veda-topbar{height:66px}.veda-messages{padding:18px}.veda-message-content{max-width:88%}}@media(max-width:520px){.veda-secure{display:none}.veda-brand strong{font-size:14px}.veda-chat-heading{padding:0 15px}.veda-session-tag{display:none}.veda-suggestion-list{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}.veda-suggestion-list button{white-space:nowrap}.veda-composer-foot span:last-child{display:none}.veda-bubble{font-size:12px;padding:12px 13px}}

        .veda-cards{display:flex;flex-direction:column;gap:10px;margin-top:10px;max-width:560px}
        .veda-card{background:#fff;border:1px solid #e9e4f8;border-radius:16px;padding:14px 15px;box-shadow:0 6px 18px #29205c0d}
        .veda-doc{display:flex;align-items:center;gap:12px}
        .veda-doc-av{width:42px;height:42px;border-radius:14px;flex-shrink:0;display:grid;place-items:center;background:linear-gradient(135deg,#ede6ff,#e4ecff);color:#5b3bd0;font-weight:800;font-size:13px}
        .veda-doc b{display:block;font-size:13.5px;color:#1b1f4b}.veda-doc small{display:block;font-size:11.5px;color:#7a7c9f;margin-top:2px}
        .veda-doc em{display:block;font-style:normal;font-size:11px;color:#9a98b4;margin-top:2px}
        .veda-chip-btn{border:1px solid #d9cdfb;background:#f5f0ff;color:#6a3fd6;border-radius:11px;padding:8px 12px;font-size:12px;font-weight:750;cursor:pointer;white-space:nowrap}
        .veda-chip-btn:hover{background:#ece3ff}
        .veda-card-title{font-size:12.5px;font-weight:800;color:#1b1f4b;margin-bottom:9px}
        .veda-slots{display:flex;flex-wrap:wrap;gap:7px}
        .veda-slots button{border:1px solid #ddd3fb;background:#faf8ff;color:#5b3bd0;border-radius:10px;padding:7px 13px;font-size:12.5px;font-weight:750;cursor:pointer}
        .veda-slots button:hover{background:linear-gradient(135deg,#873cf1,#315ef5);color:#fff;border-color:transparent}
        .veda-proposal{border:1.5px solid #c9b6fb;background:linear-gradient(140deg,#f6f1ff,#fff 70%)}
        .veda-proposal .eyebrow{font-size:9px;letter-spacing:1.4px;font-weight:800;color:#7545d7;margin-bottom:6px}
        .veda-proposal .who{font-size:15px;font-weight:800;color:#1b1f4b}.veda-proposal .what{font-size:12px;color:#6f7196;margin:3px 0 12px}
        .veda-proposal .row{display:flex;gap:8px}
        .veda-confirm{flex:1;border:0;border-radius:12px;padding:11px;background:linear-gradient(135deg,#873cf1,#315ef5);color:#fff;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 6px 16px #6549d533}
        .veda-confirm:disabled{opacity:.6;cursor:wait}
        .veda-dismiss{border:1px solid #e3def3;background:#fff;color:#6f7196;border-radius:12px;padding:11px 14px;font-size:13px;cursor:pointer}
        .veda-ok{font-size:13px;font-weight:800;color:#13a37a}.veda-muted{font-size:13px;color:#9a98b4}
        .veda-emergency{background:#fff3f5;border:1.5px solid #ffc2cf}
        .veda-emergency b{display:block;font-size:14px;color:#b0234a;margin-bottom:4px}.veda-emergency p{margin:0 0 11px;font-size:12.5px;color:#8a2442;line-height:1.6}
        .veda-emergency a{display:inline-block;padding:9px 16px;border-radius:11px;background:#e11d48;color:#fff;font-size:12.5px;font-weight:800;text-decoration:none;margin-right:8px}
        .veda-emergency button{padding:9px 14px;border-radius:11px;border:1px solid #ffc2cf;background:#fff;color:#b0234a;font-size:12.5px;font-weight:700;cursor:pointer}
        .veda-steps{display:flex;flex-wrap:wrap;gap:6px 12px;margin:7px 0 0 3px;font-size:10px;color:#8d8aa9}.veda-steps span:before{content:"✓ ";color:#22c99a}
      `}</style>
    </div>
  );
}
