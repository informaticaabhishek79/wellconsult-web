import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MessageSquareText, Plus, ClipboardPen, ArrowRight, MessagesSquare, Hourglass, CheckCircle2, Archive, CalendarDays,
  MoreHorizontal, Search, Video, PenLine, Check, ShieldCheck, Lock, Stethoscope, Leaf, Pill, Flower2, Sprout, FlaskConical,
  X, Copy, CornerDownRight, AlertTriangle,
} from 'lucide-react';
import { api } from '../api';
import { Person } from '../components/Illustrations';
import DoctorPhoto from '../components/DoctorPhoto';
import { useT } from '../i18n';

/* Same purple / indigo palette as My Appointments. */
const P = { main: '#6D28D9', mid: '#7C3AED', soft: '#EFEAFF', ink: '#1B1446', grey: '#6B6890', line: '#ECE8F7' };
const GRAD = 'linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%)';

const SPECIALTIES = [
  { id: 'allopathy',   label: 'Allopathy',    Icon: Stethoscope,  fg: '#3B5BDB', bg: '#E9EFFF' },
  { id: 'homeopathy',  label: 'Homeopathy',   Icon: Pill,         fg: '#0E7490', bg: '#E2F6FA' },
  { id: 'ayurveda',    label: 'Ayurveda',     Icon: Leaf,         fg: '#6D28D9', bg: '#F1EAFF' },
  { id: 'yoga',        label: 'Yoga Therapy', Icon: Flower2,      fg: '#BE185D', bg: '#FDECF4' },
  { id: 'naturopathy', label: 'Naturopathy',  Icon: Sprout,       fg: '#15803D', bg: '#E5F7EA' },
  { id: 'unani',       label: 'Unani',        Icon: FlaskConical, fg: '#B45309', bg: '#FFF2E2' },
];
const spec = (id: string) => SPECIALTIES.find(s => s.id === id) || SPECIALTIES[0];

const STATUS: Record<string, { label: string; bg: string; color: string; Icon: any }> = {
  pending:  { label: 'Awaiting doctor', bg: '#FFF3E3', color: '#C2570C', Icon: Hourglass },
  answered: { label: 'Answered',        bg: '#E5F7EC', color: '#15803D', Icon: CheckCircle2 },
  closed:   { label: 'Closed',          bg: '#F1F0F7', color: '#57536E', Icon: Archive },
};
const fmtDate = (v: any) => v ? new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const card: any = { background: '#fff', borderRadius: 24, border: `1px solid ${P.line}`, boxShadow: '0 10px 30px rgba(76,45,160,.07)' };
const label: any = { display: 'block', fontSize: 14, fontWeight: 700, color: P.ink, marginBottom: 8 };
const input: any = { width: '100%', padding: '12px 14px', borderRadius: 14, border: `1.5px solid ${P.line}`, fontSize: 15, outline: 'none', boxSizing: 'border-box', fontFamily: 'var(--font-body)', background: '#fff', color: P.ink };

function QuestionCard({ q, onFollowUp }: { q: any; onFollowUp: (q: any) => void }) {
  const s = spec(q.specialty);
  const st = STATUS[q.status] || STATUS.pending;
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const long = (q.answer || '').length > 220;
  return (
    <div className="ad-q" style={{ ...card, padding: 20, display: 'flex', gap: 16 }}>
      <div className="ad-qicon" style={{ width: 60, height: 60, borderRadius: 18, background: s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <s.Icon size={28} color={s.fg} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ padding: '6px 14px', borderRadius: 12, background: s.bg, color: s.fg, fontSize: 14, fontWeight: 700 }}>{s.label}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14, color: P.grey }}><CalendarDays size={17} /> {fmtDate(q.created_at)}</span>
          <span style={{ flex: 1 }} />
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '7px 14px', borderRadius: 12, background: st.bg, color: st.color, fontSize: 14, fontWeight: 700 }}><st.Icon size={16} /> {st.label}</span>
          <div style={{ position: 'relative' }}>
            <button aria-label="More" onClick={() => setMenu(!menu)} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 4, color: P.ink }}><MoreHorizontal size={22} /></button>
            {menu && (
              <div onMouseLeave={() => setMenu(false)} style={{ position: 'absolute', right: 0, top: 32, zIndex: 20, background: '#fff', borderRadius: 14, border: `1px solid ${P.line}`, boxShadow: '0 16px 36px rgba(27,20,70,.16)', padding: 6, minWidth: 200 }}>
                <button onClick={() => { navigator.clipboard?.writeText(q.question); setMenu(false); }} style={menuItem}><Copy size={15} /> Copy question</button>
                <button onClick={() => { onFollowUp(q); setMenu(false); }} style={menuItem}><CornerDownRight size={15} /> Ask a follow-up</button>
              </div>
            )}
          </div>
        </div>
        <p style={{ margin: '12px 0 0', fontSize: 16.5, fontWeight: 700, color: P.ink, lineHeight: 1.5 }}>{q.question}</p>
        {(q.patient_age || q.patient_gender) && <div style={{ fontSize: 13, color: P.grey, marginTop: 4, textTransform: 'capitalize' }}>{[q.patient_age && `${q.patient_age} yrs`, q.patient_gender].filter(Boolean).join(' · ')}</div>}

        {q.answer && (
          <div style={{ marginTop: 14, padding: 16, borderRadius: 18, background: 'linear-gradient(160deg,#F7F5FF,#F1EEFD)', border: `1px solid ${P.line}`, display: 'flex', gap: 14 }}>
            <div className="ad-ansphoto"><DoctorPhoto item={q} size={64} round /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: P.ink }}>{q.doctor_name || 'Deemona doctor'}</div>
                  {(q.doctor_specialization || q.doctor_experience) && <div style={{ fontSize: 13, color: P.grey }}>{[q.doctor_specialization, q.doctor_experience && `${q.doctor_experience} yrs experience`].filter(Boolean).join('  •  ')}</div>}
                </div>
                {q.answered_at && <span style={{ fontSize: 13, color: P.grey }}>Answered on {fmtDate(q.answered_at)}</span>}
              </div>
              <p style={{ margin: '10px 0 0', fontSize: 14.5, color: '#2E2A4F', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
                {long && !open ? q.answer.slice(0, 220).trimEnd() + '… ' : q.answer + ' '}
                {long && <button onClick={() => setOpen(!open)} style={{ border: 'none', background: 'none', padding: 0, color: P.mid, fontWeight: 700, cursor: 'pointer', fontSize: 14.5 }}>{open ? 'Show less' : 'Read more'}</button>}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
const menuItem: any = { display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 12px', border: 'none', background: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 14, color: P.ink, textAlign: 'left' };

export default function AskDoctorPage({ onNav }: { onNav?: (path: string) => void }) {
  const t = useT();
  const qc = useQueryClient();
  const [view, setView] = useState<'list' | 'ask'>('list');
  const [filter, setFilter] = useState<'all' | 'pending' | 'answered' | 'closed'>('all');
  const [specialty, setSpecialty] = useState('allopathy');
  const [question, setQuestion] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const go = (path: string) => (onNav ? onNav(path) : (window.location.href = '/'));

  const { data: confirmedAppts, isLoading: checkingAppts } = useQuery({
    queryKey: ['confirmed-appts-check'],
    queryFn: async () => ((await api.get('/patients/me/appointments')).data.data || []).filter((a: any) => a.status === 'confirmed' || a.status === 'completed'),
  });
  const { data: questions, isLoading } = useQuery({
    queryKey: ['my-questions'],
    queryFn: async () => (await api.get('/consultations/questions')).data.data as any[] || [],
  });

  const handleSubmit = async () => {
    if (question.trim().length < 20) { alert('Please provide more details (at least 20 characters).'); return; }
    setSubmitting(true);
    try {
      await api.post('/consultations/questions', { specialty, question: question.trim(), patient_age: age ? parseInt(age) : undefined, patient_gender: gender || undefined });
      setSuccess(true); setQuestion(''); setAge(''); setGender('');
      qc.invalidateQueries({ queryKey: ['my-questions'] });
      setTimeout(() => { setSuccess(false); setView('list'); }, 2000);
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to submit. Please try again.');
    } finally { setSubmitting(false); }
  };
  const followUp = (q: any) => {
    setSpecialty(q.specialty || 'allopathy');
    setQuestion(`Follow-up to my question of ${fmtDate(q.created_at)} ("${q.question.slice(0, 80)}${q.question.length > 80 ? '…' : ''}"): `);
    setView('ask'); window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const all = questions || [];
  const counts = { all: all.length, pending: all.filter(q => (q.status || 'pending') === 'pending').length, answered: all.filter(q => q.status === 'answered').length, closed: all.filter(q => q.status === 'closed').length };
  const list = all.filter(q => filter === 'all' || (q.status || 'pending') === filter);

  const page = (children: any) => (
    <div style={{ minHeight: '100%', fontFamily: 'var(--font-body)', background: 'radial-gradient(1200px 500px at 85% -10%, #EEE8FF 0%, rgba(238,232,255,0) 60%), linear-gradient(180deg,#FBFAFF 0%,#F6F4FD 100%)' }}>
      {children}
      <style>{`
        .ad-press { transition: transform .12s, box-shadow .12s; }
        .ad-press:not(:disabled):hover { transform: translateY(-1px); }
        .ad-q:hover { box-shadow: 0 16px 36px rgba(76,45,160,.11) !important; }
        @media (max-width: 1100px) { .ad-wrap { grid-template-columns: 1fr !important; } .ad-side { position: static !important; } }
        @media (max-width: 720px) {
          .ad-wrap { padding: 20px 14px 40px !important; }
          .ad-steps { grid-template-columns: 1fr !important; } .ad-arrow { display: none !important; }
          .ad-head { flex-wrap: wrap; } .ad-title { font-size: 32px !important; }
          .ad-q { padding: 16px !important; } .ad-qicon, .ad-ansphoto { display: none !important; } .ad-two { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );

  if (checkingAppts) return page(<div style={{ padding: 60, textAlign: 'center', color: P.grey }}>Checking access…</div>);

  if (!confirmedAppts || confirmedAppts.length === 0) {
    return page(
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '70px 20px' }}>
        <div style={{ ...card, padding: '36px 30px', textAlign: 'center' }}>
          <div style={{ width: 84, height: 84, borderRadius: 26, margin: '0 auto 18px', background: P.soft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Lock size={38} color={P.main} /></div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: P.ink, margin: '0 0 8px' }}>Consultation required</h2>
          <p style={{ fontSize: 15, color: P.grey, lineHeight: 1.7, margin: '0 0 24px' }}>Ask a Doctor is available once you've had a confirmed consultation, so the doctor has your context. Book one to get started.</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="ad-press" onClick={() => go('/doctors')} style={btn('primary')}><Search size={17} /> Find a doctor</button>
            <button className="ad-press" onClick={() => go('/online')} style={btn('outline')}><Video size={17} color={P.main} /> Consult now</button>
          </div>
        </div>
      </div>
    );
  }

  return page(
    <div className="ad-wrap" style={{ maxWidth: 1260, margin: '0 auto', padding: '30px 28px 56px', display: 'grid', gridTemplateColumns: 'minmax(0,1.55fr) minmax(320px,1fr)', gap: 26 }}>
      {/* ── Main ── */}
      <div style={{ minWidth: 0 }}>
        <div className="ad-head" style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 24 }}>
          <div style={{ width: 76, height: 76, borderRadius: 22, background: GRAD, boxShadow: '0 12px 26px rgba(109,40,217,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <MessageSquareText size={36} color="#fff" />
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h1 className="ad-title" style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 40, fontWeight: 800, letterSpacing: '-0.02em', color: P.ink, lineHeight: 1.05 }}>
              {t('Ask a Doctor') === 'Ask a Doctor' ? <>Ask a <span style={{ background: 'linear-gradient(90deg,#7C3AED,#9333EA)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Doctor</span></> : t('Ask a Doctor')}
            </h1>
            <div style={{ fontSize: 17, color: P.grey, marginTop: 6 }}>Get medical guidance from verified practitioners.</div>
          </div>
          {view === 'list' && <button className="ad-press" onClick={() => setView('ask')} style={{ ...btn('primary'), padding: '14px 24px', fontSize: 16 }}><Plus size={20} /> Ask a question</button>}
        </div>

        {view === 'ask' ? (
          <div style={{ ...card, padding: 26 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
              <div style={{ width: 44, height: 44, borderRadius: 14, background: P.soft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ClipboardPen size={22} color={P.main} /></div>
              <h2 style={{ flex: 1, margin: 0, fontFamily: 'var(--font-display)', fontSize: 23, fontWeight: 800, color: P.ink }}>Describe your health concern</h2>
              <button aria-label="Close" onClick={() => setView('list')} style={{ border: 'none', background: '#F4F2FB', borderRadius: 12, padding: 8, cursor: 'pointer' }}><X size={18} /></button>
            </div>

            {success && <div style={{ padding: '13px 16px', borderRadius: 14, background: '#E5F7EC', color: '#15803D', fontSize: 15, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={18} /> Your question has been submitted. A doctor will respond within 24 hours.</div>}

            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '11px 14px', borderRadius: 14, background: '#FFF1F2', color: '#9F1239', fontSize: 13.5, marginBottom: 18 }}>
              <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Not for emergencies. For chest pain, breathing trouble, severe injury or bleeding, call <a href="tel:112" style={{ color: '#9F1239', fontWeight: 800 }}>112</a> now.</span>
            </div>

            <span style={label}>Which type of doctor do you want to consult?</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
              {SPECIALTIES.map(s => {
                const on = specialty === s.id;
                return (
                  <button key={s.id} onClick={() => setSpecialty(s.id)} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderRadius: 14, cursor: 'pointer', fontSize: 14.5, fontWeight: 700,
                    border: `1.5px solid ${on ? 'transparent' : P.line}`, background: on ? GRAD : '#fff', color: on ? '#fff' : P.ink, boxShadow: on ? '0 8px 18px rgba(109,40,217,.25)' : 'none' }}>
                    <s.Icon size={17} color={on ? '#fff' : s.fg} /> {s.label}
                  </button>
                );
              })}
            </div>

            <div className="ad-two" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18 }}>
              <label><span style={label}>Age <span style={{ fontWeight: 500, color: P.grey }}>(optional)</span></span>
                <input type="number" min={0} max={120} placeholder="e.g. 35" value={age} onChange={e => setAge(e.target.value)} style={input} /></label>
              <label><span style={label}>Gender <span style={{ fontWeight: 500, color: P.grey }}>(optional)</span></span>
                <select value={gender} onChange={e => setGender(e.target.value)} style={input}>
                  <option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
                </select></label>
            </div>

            <label style={{ display: 'block', marginBottom: 18 }}>
              <span style={label}>Your health concern <span style={{ color: '#E11D48' }}>*</span></span>
              <textarea rows={7} value={question} onChange={e => setQuestion(e.target.value)}
                placeholder="Describe your symptoms, how long you've had them, any medicines you're taking, and what you'd like guidance on…"
                style={{ ...input, resize: 'vertical', lineHeight: 1.6 }} />
              <div style={{ fontSize: 13, marginTop: 6, textAlign: 'right', color: question.length > 0 && question.length < 20 ? '#C2570C' : P.grey }}>
                {question.length} characters{question.length > 0 && question.length < 20 ? ' (minimum 20)' : ''}
              </div>
            </label>

            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={() => setView('list')} style={btn('outline')}>{t('Cancel')}</button>
              <button className="ad-press" onClick={handleSubmit} disabled={submitting || question.trim().length < 20}
                style={{ ...btn('primary'), flex: 1, opacity: submitting || question.trim().length < 20 ? .5 : 1, cursor: submitting || question.trim().length < 20 ? 'not-allowed' : 'pointer' }}>
                {submitting ? 'Submitting…' : <>Submit question <ArrowRight size={18} /></>}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* How it works */}
            <div style={{ borderRadius: 26, padding: '20px 22px 22px', marginBottom: 26, background: 'linear-gradient(135deg,#F1EDFF 0%,#EAF0FF 60%,#E8E4FF 100%)', border: '1px solid #E2DBFA', boxShadow: '0 12px 30px rgba(76,45,160,.08)' }}>
              <div style={{ fontSize: 21, fontWeight: 800, color: P.ink, fontFamily: 'var(--font-display)', marginBottom: 14 }}>How it works</div>
              <div className="ad-steps" style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr auto 1fr', alignItems: 'center', gap: 10 }}>
                {[
                  { n: 1, title: 'Describe your concern', desc: 'Write your health question in detail.', art: <ClipboardPen size={46} color={P.mid} strokeWidth={1.8} /> },
                  { n: 2, title: 'Doctor reviews', desc: 'A verified doctor reads and responds.', art: <DoctorPhoto item={{ doctor_name: 'Dr. Arjun' }} size={66} round /> },
                  { n: 3, title: 'Get guidance', desc: 'Receive medical advice within 24 hours.', art: <MessagesSquare size={46} color="#7C3AED" fill="#E9D5FF" strokeWidth={1.8} /> },
                ].flatMap((s, i) => {
                  const box = (
                    <div key={s.n} style={{ position: 'relative', background: 'rgba(255,255,255,.85)', borderRadius: 20, padding: '16px 16px 18px', textAlign: 'center', minHeight: 150, border: '1px solid rgba(255,255,255,.9)' }}>
                      <span style={{ position: 'absolute', left: 12, top: 12, width: 30, height: 30, borderRadius: '50%', background: GRAD, color: '#fff', fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{s.n}</span>
                      <div style={{ height: 66, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{s.art}</div>
                      <div style={{ fontSize: 16.5, fontWeight: 800, color: P.ink, marginTop: 6 }}>{s.title}</div>
                      <div style={{ fontSize: 14, color: P.grey, marginTop: 4, lineHeight: 1.45 }}>{s.desc}</div>
                    </div>
                  );
                  return i < 2 ? [box, <ArrowRight key={`a${i}`} className="ad-arrow" size={22} color={P.main} />] : [box];
                })}
              </div>
            </div>

            {/* Your questions */}
            <div style={{ fontSize: 26, fontWeight: 800, color: P.ink, fontFamily: 'var(--font-display)', marginBottom: 14 }}>Your questions</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
              {([['all', 'All', null], ['pending', 'Awaiting doctor', Hourglass], ['answered', 'Answered', CheckCircle2], ['closed', 'Closed', Archive]] as const).map(([k, l, I]) => {
                const on = filter === k;
                return (
                  <button key={k} onClick={() => setFilter(k as any)} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 18px', borderRadius: 14, cursor: 'pointer', fontSize: 15, fontWeight: 700,
                    border: `1.5px solid ${on ? 'transparent' : P.line}`, background: on ? GRAD : '#fff', color: on ? '#fff' : P.ink, boxShadow: on ? '0 8px 18px rgba(109,40,217,.28)' : '0 4px 12px rgba(76,45,160,.05)' }}>
                    {I && <I size={17} color={on ? '#fff' : P.main} />} {l} ({(counts as any)[k]})
                  </button>
                );
              })}
            </div>

            {isLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{[0, 1].map(i => <div key={i} style={{ height: 130, borderRadius: 24, background: '#F1EEFA' }} />)}</div>
            ) : list.length === 0 ? (
              <div style={{ ...card, padding: '46px 24px', textAlign: 'center', borderStyle: 'dashed' }}>
                <div style={{ width: 76, height: 76, borderRadius: 24, margin: '0 auto 14px', background: P.soft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><MessageSquareText size={36} color={P.main} /></div>
                <div style={{ fontSize: 19, fontWeight: 800, color: P.ink, marginBottom: 6 }}>{filter === 'all' ? 'No questions yet' : `No ${STATUS[filter]?.label.toLowerCase()} questions`}</div>
                <div style={{ fontSize: 14.5, color: P.grey, marginBottom: 18 }}>Ask your first question and get guidance from a verified doctor.</div>
                <button className="ad-press" onClick={() => setView('ask')} style={btn('primary')}><Plus size={18} /> Ask a question</button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {list.map(q => <QuestionCard key={q.id} q={q} onFollowUp={followUp} />)}
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Side ── */}
      <div className="ad-side" style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0, alignSelf: 'start', position: 'sticky', top: 20 }}>
        <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 28, padding: '26px 24px 24px', color: '#fff', minHeight: 250, background: 'linear-gradient(140deg,#5B3BEA 0%,#6D3BEA 45%,#8B5CF6 100%)', boxShadow: '0 22px 44px rgba(91,59,234,.32)' }}>
          <div style={{ position: 'absolute', right: -40, top: -40, width: 200, height: 200, borderRadius: '50%', background: 'rgba(255,255,255,.08)' }} />
          <svg viewBox="0 0 200 240" width={170} height={204} style={{ position: 'absolute', right: -6, bottom: 52 }}>
            <Person skin="#E0AC83" hair="#1C1C1C" coat="#fff" shirt="#C4B5FD" long steth x={0} y={0} w={200} h={240} />
          </svg>
          <div style={{ position: 'relative', maxWidth: '62%' }}>
            <div style={{ fontSize: 27, fontWeight: 800, lineHeight: 1.15, fontFamily: 'var(--font-display)' }}>Need a faster consultation?</div>
            <div style={{ fontSize: 15, opacity: .9, marginTop: 10, lineHeight: 1.5 }}>Talk to a doctor directly via video, audio or chat and get timely care.</div>
          </div>
          <div style={{ position: 'relative', display: 'flex', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
            <button className="ad-press" onClick={() => go('/doctors')} style={{ ...btn('outline'), background: '#fff', border: 'none', color: P.ink }}><Search size={18} /> Find a doctor</button>
            <button className="ad-press" onClick={() => go('/online')} style={{ ...btn('primary'), background: 'linear-gradient(135deg,#4F2CD9,#6D28D9)', border: '1.5px solid rgba(255,255,255,.45)' }}><Video size={18} /> Book consultation</button>
          </div>
        </div>

        <div style={{ ...card, padding: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
            <PenLine size={24} color={P.main} />
            <div style={{ fontSize: 21, fontWeight: 800, color: P.ink, fontFamily: 'var(--font-display)' }}>Write a helpful question</div>
          </div>
          <div style={{ fontSize: 15, color: P.grey, lineHeight: 1.55, marginBottom: 14 }}>Get more accurate and useful guidance from the doctor by including:</div>
          {['How long you\'ve had the symptoms (symptom duration)', 'Current medications and any known allergies', 'The level and location of pain or discomfort', 'Relevant medical history (e.g. chronic conditions, past treatments)'].map(tip => (
            <div key={tip} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '7px 0', fontSize: 15, color: P.ink, lineHeight: 1.45 }}>
              <span style={{ width: 22, height: 22, borderRadius: 6, background: GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}><Check size={15} color="#fff" strokeWidth={3} /></span>
              {tip}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '18px 20px', borderRadius: 22, background: 'linear-gradient(135deg,#F5F1FF,#EFE9FF)', border: `1px solid ${P.line}` }}>
          <ShieldCheck size={40} color={P.main} strokeWidth={1.8} />
          <div style={{ flex: 1, fontSize: 15.5, fontWeight: 600, color: P.ink, lineHeight: 1.4 }}>Your health information is private and securely handled.</div>
          <span style={{ width: 44, height: 44, borderRadius: '50%', background: '#fff', border: `1.5px solid ${P.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Lock size={20} color={P.main} /></span>
        </div>
      </div>
    </div>
  );
}

function btn(kind: 'primary' | 'outline'): any {
  return {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 20px', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
    ...(kind === 'primary' ? { background: GRAD, color: '#fff', border: 'none', boxShadow: '0 10px 22px rgba(109,40,217,.28)' }
      : { background: '#fff', color: P.ink, border: `1.5px solid ${P.line}` }),
  };
}
