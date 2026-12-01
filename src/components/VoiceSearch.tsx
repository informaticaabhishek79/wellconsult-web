import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, X, Search, Phone, Star, Volume2, VolumeX, Sparkles, Languages } from 'lucide-react';
import { api } from '../api';

/* Find a doctor by speaking (or typing) in any Indian language. */
const LOCALES: [string, string][] = [['en-IN', 'English'], ['hi-IN', 'हिंदी'], ['bn-IN', 'বাংলা'], ['mr-IN', 'मराठी'], ['ta-IN', 'தமிழ்'], ['te-IN', 'తెలుగు'], ['gu-IN', 'ગુજરાતી'], ['kn-IN', 'ಕನ್ನಡ'], ['ml-IN', 'മലയാളം'], ['pa-IN', 'ਪੰਜਾਬੀ'], ['ur-IN', 'اردو']];
const EXAMPLES: Record<string, string[]> = {
  'en-IN': ['Skin rash for a week, need a female doctor today on video', 'Ayurvedic doctor for acidity under ₹400', 'Child has fever since yesterday'],
  'hi-IN': ['दो दिन से बुखार है, आज हिंदी बोलने वाला डॉक्टर चाहिए', 'घुटने में दर्द के लिए आयुर्वेदिक डॉक्टर', 'बच्चे को खाँसी है, कल वीडियो पर'],
};
const SYS: Record<string, string> = { allopathy: 'Allopathy', homeopathy: 'Homeopathy', ayurveda: 'Ayurveda', yoga: 'Yoga', naturopathy: 'Naturopathy', unani: 'Unani' };
const FILTER_LABEL = (k: string, v: any) => ({ medical_system: SYS[v] || v, specialization: v, language: `Speaks ${v}`, consult_type: v === 'video' ? 'Video' : v === 'audio' ? 'Phone' : 'Chat', available: v === 'today' ? 'Available today' : v === 'tomorrow' ? 'By tomorrow' : 'This week', max_fee: `Up to ₹${Math.round(Number(v) / 100)}`, gender: v === 'female' ? 'Female doctor' : 'Male doctor', city: `In ${v}`, q: `“${v}”`, sort: null } as any)[k];

export default function VoiceSearch({ onClose, onBook, onProfile, onSeeAll }: { onClose: () => void; onBook: (id: string) => void; onProfile?: (id: string) => void; onSeeAll: (state: any) => void }) {
  const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const [loc, setLoc] = useState(() => localStorage.getItem('dd_voice_locale') || 'en-IN');
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<any>(null);
  const [e, setE] = useState('');
  const [speak, setSpeak] = useState(() => localStorage.getItem('dd_voice_speak') !== '0');
  const rec = useRef<any>(null);
  const finalRef = useRef('');

  useEffect(() => () => { try { rec.current?.abort(); } catch { /* */ } window.speechSynthesis?.cancel(); }, []);
  useEffect(() => { const k = (ev: KeyboardEvent) => ev.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);

  const say = (t: string, lang?: string) => {
    if (!speak || !window.speechSynthesis || !t) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t); u.lang = lang || loc; u.rate = 1; window.speechSynthesis.speak(u);
  };
  const search = async (q: string) => {
    if (!q.trim()) return;
    setBusy(true); setE(''); setR(null);
    try {
      const d = (await api.post('/voice-search', { text: q, locale: loc })).data.data; setR(d);
      say(d.emergency ? d.reply : d.doctors.length ? `${d.reply} ${loc.startsWith('hi') ? `${d.doctors.length} डॉक्टर मिले।` : `I found ${d.total > d.doctors.length ? d.total : d.doctors.length} doctors.`}` : d.reply, d.emergency ? loc : undefined);
    } catch (x: any) { setE(x?.response?.data?.error?.message || 'Search failed. Try again or use the filters.'); } finally { setBusy(false); }
  };
  const listen = () => {
    if (on) { try { rec.current?.stop(); } catch { /* */ } return; }
    if (!SR) return;
    window.speechSynthesis?.cancel();
    finalRef.current = ''; setText(''); setInterim(''); setR(null); setE('');
    const x = new SR(); x.lang = loc; x.interimResults = true; x.continuous = false; x.maxAlternatives = 1;
    x.onresult = (ev: any) => {
      let fin = '', mid = '';
      for (let i = 0; i < ev.results.length; i++) (ev.results[i].isFinal ? (fin += ev.results[i][0].transcript) : (mid += ev.results[i][0].transcript));
      finalRef.current = fin; setText(fin); setInterim(mid);
    };
    x.onerror = (ev: any) => { setOn(false); if (ev.error === 'not-allowed') setE('Allow microphone access to search by voice, or type below.'); else if (ev.error !== 'no-speech' && ev.error !== 'aborted') setE("Couldn't hear that. Try again or type below."); };
    x.onend = () => { setOn(false); setInterim(''); const q = finalRef.current.trim(); if (q) search(q); };
    rec.current = x; x.start(); setOn(true);
  };
  const changeLoc = (v: string) => { setLoc(v); localStorage.setItem('dd_voice_locale', v); };
  const toggleSpeak = () => { const n = !speak; setSpeak(n); localStorage.setItem('dd_voice_speak', n ? '1' : '0'); if (!n) window.speechSynthesis?.cancel(); };
  const chips = r && !r.emergency ? Object.entries(r.filters || {}).map(([k, v]) => [k, FILTER_LABEL(k, v), r.used?.[k] === undefined]).filter(x => x[1]) : [];

  return (
    <div className="vs-bg" onMouseDown={ev => ev.target === ev.currentTarget && onClose()}>
      <style>{VS_CSS}</style>
      <div className="vs" role="dialog" aria-label="Find a doctor by voice">
        <div className="vs-h">
          <b><Sparkles size={16} /> Find a doctor by voice</b>
          <span className="vs-sp" />
          <label className="vs-lang"><Languages size={14} /><select value={loc} onChange={x => changeLoc(x.target.value)} disabled={on} aria-label="Language">{LOCALES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <button className="vs-ic" onClick={toggleSpeak} aria-label={speak ? 'Mute spoken replies' : 'Speak replies'} title={speak ? 'Spoken replies on' : 'Spoken replies off'}>{speak ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>
          <button className="vs-ic" onClick={onClose} aria-label="Close"><X size={17} /></button>
        </div>
        <div className="vs-b">
          <div className="vs-mic-wrap">
            {SR ? <button className={`vs-mic ${on ? 'on' : ''}`} onClick={listen} aria-label={on ? 'Stop listening' : 'Start speaking'}>{on ? <MicOff size={30} /> : <Mic size={30} />}</button> : null}
            <div className="vs-said">{on ? (text || interim ? <>{text} <i>{interim}</i></> : <span className="vs-hint">Listening… say what you need</span>) : !text && !r ? <span className="vs-hint">{SR ? 'Tap the mic and describe your problem and what kind of doctor you want.' : 'Voice input isn\'t supported in this browser — type below.'}</span> : null}</div>
          </div>
          <form className="vs-type" onSubmit={ev => { ev.preventDefault(); search(text); }}>
            <Search size={16} /><input value={text} onChange={x => setText(x.target.value)} placeholder="…or type it: “bukhar aur khansi, Hindi doctor aaj”" aria-label="Describe what you need" />
            <button type="submit" disabled={busy || !text.trim()}>{busy ? 'Searching…' : 'Search'}</button>
          </form>
          {!r && !busy && !on && <div className="vs-ex">{(EXAMPLES[loc] || EXAMPLES['en-IN']).map(x => <button key={x} onClick={() => { setText(x); search(x); }}>{x}</button>)}</div>}
          {e && <div className="vs-err">{e}</div>}
          {busy && <div className="vs-load"><span /><span /><span /></div>}
          {r?.emergency && <div className="vs-sos"><b>{r.reply}</b><a href="tel:112"><Phone size={16} /> Call 112</a></div>}
          {r && !r.emergency && <>
            <p className="vs-reply">{r.reply}</p>
            {chips.length > 0 && <div className="vs-chips">{chips.map(([k, l, dropped]: any) => <span key={k} className={dropped ? 'off' : ''}>{l}</span>)}</div>}
            {r.relaxed?.length > 0 && <div className="vs-note">No exact match, so I widened the search: {r.relaxed.join(', ')}.</div>}
            {r.doctors.length ? <div className="vs-list">{r.doctors.map((d: any) => (
              <div key={d.id} className="vs-doc">
                <div className="vs-av">{d.avatar_url ? <img src={d.avatar_url} alt="" /> : String(d.full_name || '').replace(/^Dr\.?\s*/, '').split(' ').map((w: string) => w[0]).slice(0, 2).join('')}</div>
                <div className="vs-dt"><b>{d.full_name}</b><small>{[SYS[d.medical_system], d.specialization, d.experience_years ? `${d.experience_years} yrs` : null].filter(Boolean).join(' · ')}</small>
                  <small>{d.avg_rating ? <><Star size={11} fill="#F59E0B" color="#F59E0B" /> {Number(d.avg_rating).toFixed(1)} · </> : null}{d.min_fee != null ? `from ₹${Math.round(Number(d.min_fee) / 100)}` : ''}{d.languages?.length ? ` · ${d.languages.slice(0, 3).join(', ')}` : ''}</small></div>
                <div className="vs-da">{onProfile && <button onClick={() => onProfile(d.id)}>Profile</button>}<button className="pri" onClick={() => onBook(d.id)}>Book</button></div>
              </div>))}</div> : <div className="vs-note">No doctors found. Try different words or use the filters.</div>}
            {r.total > r.doctors.length && <button className="vs-all" onClick={() => onSeeAll({ system: r.used.medical_system, specialty: r.used.specialization, mode: r.used.consult_type, lang: r.used.language, avail: r.used.available, fee: r.used.max_fee ? String(r.used.max_fee) : undefined, gender: r.used.gender, city: r.used.city, q: r.used.q })}>See all {r.total} doctors with these filters</button>}
          </>}
        </div>
        <div className="vs-f">Your browser turns speech into text; Veda reads only the text to pick filters. For emergencies call 112.</div>
      </div>
    </div>
  );
}

const VS_CSS = `
.vs-bg{position:fixed;inset:0;background:rgba(15,18,40,.55);z-index:2500;display:flex;align-items:flex-start;justify-content:center;padding:5vh 12px;overflow:auto;font-family:var(--font-body,inherit)}
.vs{background:#fff;border-radius:24px;width:100%;max-width:640px;box-shadow:0 30px 80px rgba(15,18,40,.35);overflow:hidden}
.vs-h{display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid #EEF0F6}.vs-h b{display:flex;gap:6px;align-items:center;font-size:15.5px;color:#1E1650}.vs-h b svg{color:#7C3AED}.vs-sp{flex:1}
.vs-lang{display:inline-flex;align-items:center;gap:5px;border:1px solid #E2DDF5;border-radius:10px;padding:0 8px;color:#6B7280}.vs-lang select{border:0;background:transparent;font:600 13px inherit;padding:7px 0;color:#1F2440;outline:0}
.vs-ic{border:0;background:#F3F4F8;border-radius:10px;width:34px;height:34px;display:grid;place-items:center;cursor:pointer;color:#374151}
.vs-b{padding:18px 18px 8px}
.vs-mic-wrap{display:flex;flex-direction:column;align-items:center;gap:12px;padding:6px 0 14px}
.vs-mic{width:84px;height:84px;border-radius:50%;border:0;background:linear-gradient(135deg,#7C3AED,#4F46E5);color:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 12px 30px rgba(91,59,234,.35);transition:transform .15s}
.vs-mic:hover{transform:scale(1.04)}.vs-mic.on{background:#E11D48;animation:vsPulse 1.4s infinite}
@keyframes vsPulse{0%{box-shadow:0 0 0 0 rgba(225,29,72,.45)}70%{box-shadow:0 0 0 22px rgba(225,29,72,0)}100%{box-shadow:0 0 0 0 rgba(225,29,72,0)}}
.vs-said{min-height:24px;text-align:center;font-size:16px;font-weight:650;color:#1F2440;max-width:520px;line-height:1.5}.vs-said i{color:#9CA3AF;font-style:normal}
.vs-hint{font-size:13.5px;font-weight:500;color:#6B7280}
.vs-type{display:flex;align-items:center;gap:8px;border:1.5px solid #E2DDF5;border-radius:14px;padding:4px 4px 4px 12px}.vs-type svg{color:#9CA3AF;flex-shrink:0}
.vs-type input{flex:1;min-width:0;border:0;outline:0;font:14px inherit;padding:8px 0;color:#1F2440;background:transparent}
.vs-type button{border:0;background:#1E1650;color:#fff;border-radius:10px;padding:9px 14px;font:700 13px inherit;cursor:pointer}.vs-type button:disabled{opacity:.45;cursor:not-allowed}
.vs-ex{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}.vs-ex button{border:1px solid #E7E2F7;background:#FAF8FF;border-radius:999px;padding:7px 12px;font:600 12.5px inherit;color:#5B21B6;cursor:pointer;text-align:left}
.vs-err{color:#B42318;font-size:13px;margin-top:10px}
.vs-load{display:flex;gap:6px;justify-content:center;padding:18px}.vs-load span{width:8px;height:8px;border-radius:50%;background:#7C3AED;animation:vsDot 1s infinite}.vs-load span:nth-child(2){animation-delay:.15s}.vs-load span:nth-child(3){animation-delay:.3s}
@keyframes vsDot{0%,100%{opacity:.3;transform:translateY(0)}50%{opacity:1;transform:translateY(-4px)}}
.vs-sos{margin-top:14px;background:#BE123C;color:#fff;border-radius:16px;padding:16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}.vs-sos b{flex:1;font-size:15px}.vs-sos a{background:#fff;color:#BE123C;border-radius:12px;padding:10px 16px;font-weight:800;text-decoration:none;display:inline-flex;gap:6px;align-items:center}
.vs-reply{font-size:14.5px;font-weight:650;color:#1F2440;margin:16px 0 8px}
.vs-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.vs-chips span{background:#EFEAFE;color:#5B21B6;font-size:12px;font-weight:700;border-radius:8px;padding:4px 9px}.vs-chips span.off{background:#F3F4F6;color:#9CA3AF;text-decoration:line-through}
.vs-note{font-size:12.5px;color:#92400E;background:#FFF7E6;border-radius:10px;padding:8px 10px;margin-bottom:8px}
.vs-list{display:flex;flex-direction:column}
.vs-doc{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid #F0F1F6}.vs-doc:first-child{border-top:0}
.vs-av{width:44px;height:44px;border-radius:14px;background:linear-gradient(135deg,#EDE8FF,#E0E8FF);color:#5B47D6;display:grid;place-items:center;font-weight:800;font-size:14px;overflow:hidden;flex-shrink:0}.vs-av img{width:100%;height:100%;object-fit:cover}
.vs-dt{flex:1;min-width:0}.vs-dt b{display:block;font-size:14.5px}.vs-dt small{display:flex;align-items:center;gap:3px;font-size:12px;color:#6B7280;flex-wrap:wrap}
.vs-da{display:flex;gap:6px}.vs-da button{border:1px solid #E2DDF5;background:#fff;border-radius:10px;padding:8px 12px;font:700 12.5px inherit;color:#374151;cursor:pointer}.vs-da button.pri{background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;border-color:transparent}
.vs-all{width:100%;margin:8px 0 6px;border:1.5px dashed #C9BEFF;background:#FAF8FF;border-radius:12px;padding:10px;font:700 13px inherit;color:#5B21B6;cursor:pointer}
.vs-f{font-size:11px;color:#9CA3AF;padding:8px 18px 14px}
@media(max-width:520px){.vs-doc{flex-wrap:wrap}.vs-da{width:100%;padding-left:56px}.vs-lang select{max-width:80px}}
`;
