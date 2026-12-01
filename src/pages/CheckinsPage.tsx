import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HeartPulse, Smile, Meh, Frown, Phone, MessageCircle, CalendarPlus, CheckCircle2, ShieldAlert, Bell, BellOff, Sparkles } from 'lucide-react';
import { api, ActAs } from '../api';
import { CARE_CSS } from '../components/care/CareKit';

/* Follow-up check-ins: a few questions a few days after a consultation. */
const err = (e: any) => e?.response?.data?.error?.message || 'Something went wrong. Please try again.';
const dd = (s?: string | null) => (s ? new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
const FEEL: [string, string, any][] = [['better', 'Better', Smile], ['same', 'About the same', Meh], ['worse', 'Worse', Frown]];
const ADH: [string, string][] = [['all', 'Yes, all of them'], ['some', 'Some / missed a few'], ['none', 'Not taking them'], ['na', 'No medicines were prescribed']];
const REASONS = ['Forgot', 'Side effects', 'Felt better', 'Too costly', "Couldn't get them", 'Other'];

type Props = { onChat: (appointmentId: string, doctorName: string) => void; onBook: (doctorId: string) => void };

export default function CheckinsPage({ onChat, onBook }: Props) {
  const qc = useQueryClient();
  const who = ActAs.get()?.name;
  const { data, isLoading } = useQuery({ queryKey: ['checkins'], queryFn: async () => (await api.get('/patients/me/checkins')).data.data });
  const items: any[] = data?.items || [];
  const pending = items.filter(i => i.status === 'sent');
  const done = items.filter(i => i.status === 'answered');
  const [just, setJust] = useState<Record<number, any>>({});
  const toggle = async () => { await api.put('/patients/me/checkins/settings', { enabled: !data.enabled }).catch(() => {}); qc.invalidateQueries({ queryKey: ['checkins'] }); };

  return (
    <div className="cx">
      <style>{CARE_CSS + CI_CSS}</style>
      <div className="cx-wrap" style={{ maxWidth: 860 }}>
        <div className="ci-head">
          <div><h1><HeartPulse size={22} /> Check-ins{who ? ` · ${who}` : ''}</h1><p className="cx-sub">A few quick questions a few days after a consultation. Veda tells you what to do next, and your doctor is told if anything needs attention.</p></div>
          {data && <button className="cx-btn sm" onClick={toggle}>{data.enabled ? <><BellOff size={14} /> Turn off check-ins</> : <><Bell size={14} /> Turn on check-ins</>}</button>}
        </div>
        {isLoading && <div className="cx-card cx-pad cx-sub">Loading…</div>}
        {Object.values(just).map((r: any) => <Result key={r.id} r={r} onChat={onChat} onBook={onBook} />)}
        {pending.filter(p => !just[p.id]).map(c => <Form key={c.id} c={c} symptoms={data.symptoms} onDone={r => { setJust(j => ({ ...j, [c.id]: r })); qc.invalidateQueries({ queryKey: ['checkins'] }); qc.invalidateQueries({ queryKey: ['checkins-pending'] }); }} />)}
        {!isLoading && !pending.length && !Object.keys(just).length && <div className="cx-card cx-pad ci-empty"><CheckCircle2 size={22} /><div><b>No check-ins waiting</b><span>You'll get one a few days after your next consultation{data && !data.enabled ? ' — check-ins are turned off' : ''}.</span></div></div>}
        {done.filter(d => !just[d.id]).length > 0 && <>
          <h2 className="cx-h2" style={{ margin: '22px 0 10px' }}>Earlier check-ins</h2>
          {done.filter(d => !just[d.id]).map(d => {
            const F = FEEL.find(f => f[0] === d.response?.feeling);
            const Icon = F?.[2];
            return (
              <details key={d.id} className="cx-card ci-past">
                <summary><span className={`ci-dot ${d.response?.feeling}`}>{Icon && <Icon size={15} />}</span><b>{d.doctor_name}</b><span className="cx-sub">· consultation {dd(d.appt_date)} · {F?.[1]}</span>{d.doctor_seen_at && <span className="cx-chip ok">Seen by doctor</span>}</summary>
                <p>{d.guidance?.message}</p>
                {d.guidance?.points?.length > 0 && <ul>{d.guidance.points.map((p: string, i: number) => <li key={i}>{p}</li>)}</ul>}
              </details>);
          })}
        </>}
      </div>
    </div>
  );
}

function Form({ c, symptoms, onDone }: { c: any; symptoms: any[]; onDone: (r: any) => void }) {
  const [f, setF] = useState<any>({ feeling: '', adherence: '', adherence_reason: '', side_effects: '', symptoms: [], details: '' });
  const [busy, setBusy] = useState(false);
  const [e, setE] = useState('');
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const tog = (k: string) => set('symptoms', f.symptoms.includes(k) ? f.symptoms.filter((x: string) => x !== k) : [...f.symptoms, k]);
  const red = symptoms.filter(s => s.red);
  const submit = async () => {
    setBusy(true); setE('');
    try { onDone((await api.post(`/patients/me/checkins/${c.id}`, f)).data.data); } catch (x) { setE(err(x)); } finally { setBusy(false); }
  };
  return (
    <div className="cx-card ci-form">
      <div className="ci-top"><Sparkles size={16} /> <span>Consultation with <b>{c.doctor_name}</b> on {dd(c.appt_date)}{c.diagnosis ? <> · {c.diagnosis}</> : null}</span></div>
      <div className="ci-q">1. How are you feeling now?</div>
      <div className="ci-feel">{FEEL.map(([k, l, I]) => <button key={k} className={`${k} ${f.feeling === k ? 'on' : ''}`} onClick={() => set('feeling', k)}><I size={26} /><span>{l}</span></button>)}</div>
      <div className="ci-q">2. Are you taking the medicines as prescribed?</div>
      <div className="ci-opts">{ADH.map(([k, l]) => <button key={k} className={f.adherence === k ? 'on' : ''} onClick={() => set('adherence', k)}>{l}</button>)}</div>
      {['some', 'none'].includes(f.adherence) && <div className="ci-opts sm"><span>Why?</span>{REASONS.map(r => <button key={r} className={f.adherence_reason === r ? 'on' : ''} onClick={() => set('adherence_reason', r)}>{r}</button>)}</div>}
      {(f.adherence_reason === 'Side effects' || f.side_effects) && <textarea className="cx-input" rows={2} placeholder="What side effects? e.g. headache, stomach upset" value={f.side_effects} onChange={x => set('side_effects', x.target.value)} />}
      <div className="ci-q">3. Anything new since the consultation? <small>Tick all that apply</small></div>
      <div className="ci-opts">{symptoms.filter(s => !s.red).map(s => <button key={s.key} className={f.symptoms.includes(s.key) ? 'on' : ''} onClick={() => tog(s.key)}>{s.label}</button>)}</div>
      <div className="ci-opts red">{red.map(s => <button key={s.key} className={f.symptoms.includes(s.key) ? 'on' : ''} onClick={() => tog(s.key)}>{s.label}</button>)}</div>
      <div className="ci-q">4. Anything else for your doctor? <small>Optional · any language</small></div>
      <textarea className="cx-input" rows={2} value={f.details} onChange={x => set('details', x.target.value)} placeholder="e.g. Burning is less but still there at night" />
      {e && <div className="ci-err">{e}</div>}
      <div className="ci-foot"><span className="cx-sub">In an emergency, don't wait — call <a href="tel:112">112</a>.</span><button className="cx-btn pri" disabled={busy || !f.feeling || !f.adherence} onClick={submit}>{busy ? 'Sending…' : 'Send check-in'}</button></div>
    </div>
  );
}

function Result({ r, onChat, onBook }: { r: any; onChat: Props['onChat']; onBook: Props['onBook'] }) {
  const g = r.guidance || {};
  const urgent = r.escalation === 'urgent';
  return (
    <div className={`cx-card ci-res ${r.escalation}`}>
      <div className="ci-res-h">{urgent ? <ShieldAlert size={20} /> : <CheckCircle2 size={20} />}<b>{urgent ? 'Get help now' : r.escalation === 'review' ? `We've told ${r.doctor_name}` : 'Thanks for checking in'}</b></div>
      <p>{g.message}</p>
      {g.points?.length > 0 && <ul>{g.points.map((p: string, i: number) => <li key={i}>{p}</li>)}</ul>}
      <div className="ci-acts">
        {urgent && <a className="cx-btn ci-sos" href="tel:112"><Phone size={15} /> Call 112</a>}
        {(g.next_step === 'message_doctor' || r.escalation === 'review') && <button className="cx-btn pri" onClick={() => onChat(r.appointment_id, r.doctor_name)}><MessageCircle size={15} /> Message {r.doctor_name}</button>}
        {(g.next_step === 'book_followup' || r.escalation === 'review') && <button className="cx-btn" onClick={() => onBook(r.doctor_id)}><CalendarPlus size={15} /> Book a follow-up</button>}
      </div>
      <p className="ci-small">Veda's guidance follows your doctor's care plan. It doesn't replace your doctor — don't start, stop or change medicines without asking them.</p>
    </div>
  );
}

const CI_CSS = `
.ci-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.ci-head h1{font-size:26px;font-weight:850;margin:0 0 4px;display:flex;align-items:center;gap:8px}.ci-head h1 svg{color:var(--cx-pri)}
.ci-empty{display:flex;gap:12px;align-items:center}.ci-empty svg{color:var(--cx-ok)}.ci-empty b{display:block}.ci-empty span{font-size:13px;color:var(--cx-muted)}
.ci-form{padding:20px;margin-bottom:14px}
.ci-top{display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--cx-ink2);background:var(--cx-pri-soft);border-radius:12px;padding:9px 12px}.ci-top svg{color:var(--cx-pri);flex-shrink:0}
.ci-q{font-weight:800;font-size:14.5px;margin:18px 0 8px}.ci-q small{font-weight:600;color:var(--cx-muted);font-size:12px;margin-left:4px}
.ci-feel{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.ci-feel button{border:1.5px solid var(--cx-line);background:#fff;border-radius:16px;padding:14px 8px;display:flex;flex-direction:column;align-items:center;gap:6px;font:700 13.5px inherit;color:var(--cx-ink2);cursor:pointer}
.ci-feel button.better svg{color:#16A34A}.ci-feel button.same svg{color:#D97706}.ci-feel button.worse svg{color:#DC2626}
.ci-feel button.on{border-color:var(--cx-pri);background:var(--cx-pri-soft);color:var(--cx-ink)}
.ci-opts{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin-bottom:8px}.ci-opts>span{font-size:12.5px;color:var(--cx-muted);margin-right:2px}
.ci-opts button{border:1.5px solid var(--cx-line);background:#fff;border-radius:999px;padding:8px 13px;font:650 13px inherit;color:var(--cx-ink2);cursor:pointer}
.ci-opts.sm button{padding:6px 11px;font-size:12.5px}
.ci-opts button.on{border-color:var(--cx-pri);background:var(--cx-pri-soft);color:var(--cx-pri)}
.ci-opts.red button{border-color:#F8C9D4;color:#9F1239}.ci-opts.red button.on{background:#FFE4E8;border-color:#E11D48;color:#9F1239}
.ci-err{color:#BE123C;font-size:13px;margin-top:8px}
.ci-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:16px}.ci-foot a{color:#BE123C;font-weight:800}
.ci-res{padding:20px;margin-bottom:14px;border-left:4px solid var(--cx-ok)!important}
.ci-res.review{border-left-color:var(--cx-warn)!important}.ci-res.urgent{border-left-color:var(--cx-bad)!important;background:#FFF5F6!important}
.ci-res-h{display:flex;gap:8px;align-items:center;font-size:17px}.ci-res-h svg{color:var(--cx-ok)}.ci-res.review .ci-res-h svg{color:var(--cx-warn)}.ci-res.urgent .ci-res-h svg{color:var(--cx-bad)}
.ci-res p{font-size:14px;line-height:1.6;color:var(--cx-ink2);white-space:pre-line}.ci-res ul{margin:0 0 8px;padding-left:20px;font-size:13.5px;line-height:1.7;color:var(--cx-ink2)}
.ci-acts{display:flex;gap:8px;flex-wrap:wrap}.ci-acts a{text-decoration:none}
.ci-sos{background:#BE123C!important;color:#fff!important;border-color:#BE123C!important}
.ci-small{font-size:11.5px!important;color:var(--cx-muted)!important;margin:12px 0 0}
.ci-past{padding:12px 16px;margin-bottom:8px}.ci-past summary{display:flex;gap:8px;align-items:center;cursor:pointer;flex-wrap:wrap;font-size:13.5px}
.ci-past p,.ci-past ul{font-size:13px;color:var(--cx-ink2);line-height:1.6}
.ci-dot{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--cx-soft)}.ci-dot.better{color:#16A34A}.ci-dot.same{color:#D97706}.ci-dot.worse{color:#DC2626}
@media(max-width:520px){.ci-feel button span{font-size:12px}}
`;
