import { useEffect, useRef, useState } from 'react';
import { Sparkles, Mic, MicOff, RefreshCw, AlertTriangle, HelpCircle, Lightbulb, Wand2, ShieldCheck, ShieldAlert, Info, X, Check, Languages, MessageSquareText } from 'lucide-react';
import { api } from '../../api';

/* Veda Assist for doctors: drafts the doctor reviews and applies. Nothing is saved or sent without them. */

const err = (e: any) => e?.response?.data?.error?.message || 'Veda Assist could not complete this. Try again.';
const feedback = (runId: number | null | undefined, used: string[]) => { if (runId) api.patch(`/doctor-workspace/assist/runs/${runId}`, { used }).catch(() => {}); };
export const LANGS = ['English', 'Hindi', 'Marathi', 'Bengali', 'Tamil', 'Telugu', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Odia', 'Urdu'];
const addDays = (n: number) => new Date(Date.now() + 330 * 60000 + n * 86400000).toISOString().slice(0, 10);

export const VA_CSS = `
.va{border:1px solid #E4DDFB;background:linear-gradient(180deg,#FBFAFF,#fff);border-radius:16px;padding:14px 16px;margin-bottom:14px;font-family:inherit}
.va-h{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.va-h b{font-size:14.5px;color:#1E1650;display:inline-flex;align-items:center;gap:6px}
.va-h .va-sp{flex:1}
.va-ic{color:#7C3AED}
.va-tag{font-size:10.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#6D28D9;background:#EFEAFE;border-radius:6px;padding:2px 6px}
.va-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #D9CCFB;background:#fff;color:#5B21B6;font-weight:700;font-size:12.5px;border-radius:10px;padding:7px 11px;cursor:pointer;font-family:inherit;white-space:nowrap}
.va-btn:hover{background:#F6F2FF}.va-btn:disabled{opacity:.55;cursor:not-allowed}
.va-btn.pri{background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;border-color:transparent}
.va-btn.rec{background:#FEE2E2;color:#B91C1C;border-color:#FCA5A5}
.va-muted{font-size:12px;color:#6B7280;line-height:1.5}
.va-err{font-size:12.5px;color:#B42318;margin-top:6px}
.va-head{font-size:13.5px;font-weight:700;line-height:1.5;color:#1F2440;margin:2px 0 8px}
.va-sec{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#6B7280;margin:10px 0 4px;display:flex;align-items:center;gap:5px}
.va-pt{font-size:12.8px;line-height:1.5;padding:3px 0 3px 10px;border-left:2px solid #E3E8F0;margin-bottom:3px;color:#283048}
.va-pt.att{border-color:#F04438}
.va-flag{display:flex;gap:7px;align-items:flex-start;font-size:12.8px;line-height:1.45;border-radius:10px;padding:8px 10px;margin-bottom:6px}
.va-flag.high,.va-flag.urgent{background:#FEF3F2;color:#912018}.va-flag.moderate,.va-flag.review{background:#FFFAEB;color:#93370D}.va-flag.info{background:#F0F5FF;color:#1D3A8A}
.va-flag svg{flex-shrink:0;margin-top:2px}
.va-ta{width:100%;border:1.5px solid #E4DDFB;border-radius:12px;padding:10px 12px;font:13px/1.5 inherit;resize:vertical;min-height:84px;box-sizing:border-box;background:#fff;color:#1F2440}
.va-ta:focus{outline:0;border-color:#A78BFA;box-shadow:0 0 0 3px rgba(124,58,237,.1)}
.va-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}
.va-chk{display:inline-flex;gap:6px;align-items:center;font-size:12.5px;color:#374151;cursor:pointer}
.va-sel{border:1px solid #D9CCFB;border-radius:10px;padding:7px 9px;font:12.5px inherit;background:#fff;color:#374151}
.va-bg{position:fixed;inset:0;background:rgba(15,18,40,.5);z-index:3000;display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto}
.va-dlg{background:#fff;border-radius:18px;max-width:860px;width:100%;box-shadow:0 30px 80px rgba(15,18,40,.35);font-family:inherit}
.va-dlg-h{display:flex;align-items:center;gap:8px;padding:14px 18px;border-bottom:1px solid #EEF0F6}
.va-dlg-h h3{margin:0;font-size:16px;flex:1;display:flex;align-items:center;gap:7px}
.va-dlg-h button{border:0;background:#F3F4F8;border-radius:9px;width:32px;height:32px;display:grid;place-items:center;cursor:pointer}
.va-dlg-b{padding:14px 18px;max-height:68vh;overflow:auto}
.va-dlg-f{display:flex;gap:8px;align-items:center;padding:12px 18px;border-top:1px solid #EEF0F6}
.va-dlg-f .grow{flex:1}
.va-diff{display:grid;grid-template-columns:22px 150px minmax(0,1fr);gap:10px;padding:10px 0;border-top:1px solid #F0F1F6;align-items:start}
.va-diff:first-child{border-top:0}
.va-diff input{margin-top:3px;width:16px;height:16px;accent-color:#7C3AED}
.va-diff label{font-size:12.5px;font-weight:750;color:#374151}
.va-new{font-size:13px;line-height:1.5;white-space:pre-wrap;color:#111827}
.va-old{font-size:12px;line-height:1.45;color:#9CA3AF;white-space:pre-wrap;margin-top:4px}
.va-old b{color:#6B7280}
.va-item{display:grid;grid-template-columns:22px minmax(0,1fr);gap:10px;padding:10px 0;border-top:1px solid #F0F1F6}
.va-item:first-child{border-top:0}
.va-item input{margin-top:3px;width:16px;height:16px;accent-color:#7C3AED}
.va-item b{font-size:13.5px}.va-item small{display:block;font-size:12px;color:#4B5563}.va-item em{display:block;font-style:normal;font-size:12px;color:#6D28D9;margin-top:2px}
.va-foot{font-size:11px;color:#9CA3AF;margin-top:8px}
@media(max-width:640px){.va-diff{grid-template-columns:22px minmax(0,1fr)}.va-diff>div:last-child{grid-column:2}}
`;

function Dialog({ title, onClose, children, foot }: { title: any; onClose: () => void; children: any; foot?: any }) {
  return (
    <div className="va-bg" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="va-dlg" role="dialog" aria-label={typeof title === 'string' ? title : 'Veda Assist'}>
        <div className="va-dlg-h"><h3><Sparkles size={17} className="va-ic" /> {title}</h3><button aria-label="Close" onClick={onClose}><X size={17} /></button></div>
        <div className="va-dlg-b">{children}</div>
        {foot && <div className="va-dlg-f">{foot}</div>}
      </div>
    </div>
  );
}

const Flag = ({ sev, children }: { sev: string; children: any }) => (
  <div className={`va-flag ${sev}`}>{sev === 'high' || sev === 'urgent' ? <ShieldAlert size={15} /> : sev === 'info' ? <Info size={15} /> : <AlertTriangle size={15} />}<span>{children}</span></div>
);

/* ── Pre-consultation brief ──────────────────────────────────────────── */
export function BriefCard({ appointmentId }: { appointmentId: string }) {
  const [b, setB] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [e, setE] = useState('');
  const run = async (refresh = false) => {
    setBusy(true); setE('');
    try { setB((await api.post(`/doctor-workspace/assist/brief/${appointmentId}`, { refresh })).data.data); } catch (x) { setE(err(x)); } finally { setBusy(false); }
  };
  const SRC: Record<string, string> = { full: 'This visit + shared records', summary: 'This visit + summary the patient shared', visit_only: 'This visit only (records not shared with you)' };
  return (
    <div className="va">
      <style>{VA_CSS}</style>
      <div className="va-h"><b><Sparkles size={15} className="va-ic" /> Veda brief</b><span className="va-tag">AI</span><span className="va-sp" />
        {b ? <button className="va-btn" disabled={busy} onClick={() => run(true)} aria-label="Refresh brief"><RefreshCw size={13} /> {busy ? '…' : 'Refresh'}</button>
          : <button className="va-btn pri" disabled={busy} onClick={() => run(false)}><Wand2 size={13} /> {busy ? 'Preparing…' : 'Prepare brief'}</button>}
      </div>
      {!b && !busy && <div className="va-muted">A 30-second read before you start: what matters, red flags, and what to ask.</div>}
      {e && <div className="va-err">{e}</div>}
      {b && <>
        <p className="va-head">{b.headline}</p>
        {b.red_flags?.length > 0 && b.red_flags.map((r: string, i: number) => <Flag key={i} sev="high">{r}</Flag>)}
        {b.key_points?.length > 0 && <>{b.key_points.map((p: any, i: number) => <div key={i} className={`va-pt ${p.attention ? 'att' : ''}`}>{p.text}</div>)}</>}
        {b.ask?.length > 0 && <><div className="va-sec"><HelpCircle size={12} /> Ask</div>{b.ask.map((q: string, i: number) => <div key={i} className="va-pt">{q}</div>)}</>}
        {b.consider?.length > 0 && <><div className="va-sec"><Lightbulb size={12} /> Consider</div>{b.consider.map((q: string, i: number) => <div key={i} className="va-pt">{q}</div>)}</>}
        {b.gaps?.length > 0 && <><div className="va-sec">Missing</div><div className="va-muted">{b.gaps.join(' · ')}</div></>}
        <div className="va-foot">{SRC[b.records] || ''} · {b.cached ? 'prepared' : 'updated'} {new Date(b.created_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. AI-generated: verify before acting.</div>
      </>}
    </div>
  );
}

/* ── Scribe: dictation / chat → consultation record ──────────────────── */
type SysField = { key: string; label: string; options?: string[]; multi?: boolean };
const TEXT_FIELDS: [string, string][] = [['chief_complaint', 'Chief complaint'], ['hpi', 'History of present illness'], ['history', 'Relevant history'], ['examination', 'Examination'], ['assessment', 'Assessment'], ['plan', 'Treatment plan']];
const VITAL_LABEL: Record<string, string> = { bp: 'BP', pulse: 'Pulse', temp: 'Temp', spo2: 'SpO₂', rr: 'Resp. rate', weight: 'Weight' };

export function useDictation(onText: (t: string) => void) {
  const rec = useRef<any>(null);
  const [on, setOn] = useState(false);
  const [lang, setLang] = useState('en-IN');
  const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
  useEffect(() => () => { try { rec.current?.stop(); } catch { /* */ } }, []);
  const toggle = () => {
    if (on) { try { rec.current?.stop(); } catch { /* */ } setOn(false); return; }
    if (!SR) return;
    const r = new SR(); r.lang = lang; r.continuous = true; r.interimResults = false;
    r.onresult = (ev: any) => { let t = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) t += ev.results[i][0].transcript; if (t.trim()) onText(t.trim()); };
    r.onend = () => setOn(false); r.onerror = () => setOn(false);
    rec.current = r; r.start(); setOn(true);
  };
  return { on, toggle, supported: !!SR, lang, setLang };
}

export function ScribeCard({ appointmentId, sysFields, form, onApply, consultType }: { appointmentId: string; sysFields: SysField[]; form: any; onApply: (patch: any) => void; consultType?: string }) {
  const [text, setText] = useState('');
  const [chat, setChat] = useState(consultType === 'chat');
  const [busy, setBusy] = useState(false);
  const [e, setE] = useState('');
  const [draft, setDraft] = useState<any>(null);
  const [pick, setPick] = useState<Record<string, boolean>>({});
  const dict = useDictation(t => setText(p => (p ? `${p} ${t}` : t)));

  const run = async () => {
    setBusy(true); setE('');
    try {
      const d = (await api.post(`/doctor-workspace/assist/draft/${appointmentId}`, { dictation: text, include_chat: chat, system_fields: sysFields.map(f => ({ key: f.key, label: f.label, options: f.options, multi: f.multi })) })).data.data;
      const rows = rowsFor(d);
      setPick(Object.fromEntries(rows.map(r => [r.id, !r.old])));
      setDraft(d);
    } catch (x) { setE(err(x)); } finally { setBusy(false); }
  };

  const rowsFor = (d: any) => {
    const rows: { id: string; label: string; val: string; old: string; apply: (p: any) => void }[] = [];
    for (const [k, l] of TEXT_FIELDS) { const v = String(d[k] || '').trim(); if (v && v !== String(form?.[k] || '').trim()) rows.push({ id: k, label: l, val: v, old: String(form?.[k] || ''), apply: p => { p[k] = v; } }); }
    for (const [k, v0] of Object.entries(d.vitals || {})) { const v = String(v0 || '').trim(); if (v && v !== String(form?.vitals?.[k] || '')) rows.push({ id: `v.${k}`, label: VITAL_LABEL[k] || k, val: v, old: String(form?.vitals?.[k] || ''), apply: p => { p.vitals = { ...(p.vitals || form?.vitals || {}), [k]: v }; } }); }
    for (const f of sysFields) { const v = String(d.system?.[f.key] || '').trim(); if (v && v !== String(form?.system?.[f.key] || '')) rows.push({ id: `s.${f.key}`, label: f.label, val: v, old: String(form?.system?.[f.key] || ''), apply: p => { p.system = { ...(p.system || form?.system || {}), [f.key]: v }; } }); }
    const fu = d.follow_up || {};
    if (fu.in_days || fu.reason || fu.instructions) {
      const val = [fu.in_days ? `In ${fu.in_days} days (${addDays(fu.in_days)})` : '', fu.reason, fu.instructions].filter(Boolean).join(' · ');
      rows.push({ id: 'follow_up', label: 'Follow-up', val, old: [form?.follow_up?.date, form?.follow_up?.reason].filter(Boolean).join(' · '), apply: p => { p.follow_up = { ...(form?.follow_up || {}), ...(fu.in_days ? { date: addDays(fu.in_days) } : {}), ...(fu.reason ? { reason: fu.reason } : {}), ...(fu.instructions ? { instructions: fu.instructions } : {}) }; } });
    }
    return rows;
  };
  const rows = draft ? rowsFor(draft) : [];
  const apply = () => {
    const patch: any = {};
    const used = rows.filter(r => pick[r.id]);
    used.forEach(r => r.apply(patch));
    onApply(patch); feedback(draft.run_id, used.map(r => r.id)); setDraft(null);
  };

  return (
    <div className="va">
      <style>{VA_CSS}</style>
      <div className="va-h"><b><Wand2 size={15} className="va-ic" /> Draft the record with Veda</b><span className="va-tag">AI</span></div>
      <textarea className="va-ta" value={text} onChange={x => setText(x.target.value)} placeholder="Dictate or type your notes in shorthand — e.g. “burning chest after meals 2 wks, worse lying down, no exertional pain. On ibuprofen for knee. Imp GERD. Pan 40 OD x4 wks, stop NSAID, review 2 wks.”" />
      <div className="va-row">
        {dict.supported && <>
          <button className={`va-btn ${dict.on ? 'rec' : ''}`} onClick={dict.toggle}>{dict.on ? <><MicOff size={13} /> Stop</> : <><Mic size={13} /> Dictate</>}</button>
          <select className="va-sel" value={dict.lang} disabled={dict.on} onChange={x => dict.setLang(x.target.value)} aria-label="Dictation language"><option value="en-IN">English (India)</option><option value="hi-IN">Hindi</option></select>
        </>}
        <label className="va-chk"><input type="checkbox" checked={chat} onChange={x => setChat(x.target.checked)} /> Use the consultation chat</label>
        <span style={{ flex: 1 }} />
        <button className="va-btn pri" disabled={busy} onClick={run}><Sparkles size={13} /> {busy ? 'Drafting…' : 'Draft record'}</button>
      </div>
      {e && <div className="va-err">{e}</div>}
      <div className="va-foot">Also uses the patient's intake form. You review every field before it's added.{dict.supported ? ' Dictation uses your browser\'s speech recognition.' : ''}</div>

      {draft && (
        <Dialog title="Review Veda's draft" onClose={() => setDraft(null)}
          foot={<><span className="grow va-muted">{rows.filter(r => pick[r.id]).length} of {rows.length} selected · fields you'd already filled are unticked</span>
            <button className="va-btn" onClick={() => setDraft(null)}>Discard</button>
            <button className="va-btn pri" disabled={!rows.some(r => pick[r.id])} onClick={apply}><Check size={14} /> Add to record</button></>}>
          <div className="va-muted" style={{ marginBottom: 8 }}>From {[draft.sources?.dictation && 'your notes', draft.sources?.chat_messages && `${draft.sources.chat_messages} chat messages`, draft.sources?.intake && 'the intake form'].filter(Boolean).join(', ')}.</div>
          {draft.uncertain?.map((u: string, i: number) => <Flag key={`u${i}`} sev="moderate"><b>Check:</b> {u}</Flag>)}
          {draft.considerations?.map((u: string, i: number) => <Flag key={`c${i}`} sev="info"><b>Consider:</b> {u}</Flag>)}
          {rows.length ? rows.map(r => (
            <div key={r.id} className="va-diff">
              <input type="checkbox" id={`va-${r.id}`} checked={!!pick[r.id]} onChange={x => setPick({ ...pick, [r.id]: x.target.checked })} />
              <label htmlFor={`va-${r.id}`}>{r.label}</label>
              <div><div className="va-new">{r.val}</div>{r.old && <div className="va-old"><b>Now:</b> {r.old}</div>}</div>
            </div>)) : <p className="va-muted">Nothing new to add — the record already has everything in the draft.</p>}
        </Dialog>
      )}
    </div>
  );
}

/* ── Prescription: suggest and safety check ───────────────────────────── */
export function RxAssist({ appointmentId, diagnosis, items, onAdd }: { appointmentId: string; diagnosis: string; items: any[]; onAdd: (items: any[], advice?: string) => void }) {
  const [busy, setBusy] = useState<'' | 'suggest' | 'check'>('');
  const [e, setE] = useState('');
  const [sug, setSug] = useState<any>(null);
  const [pick, setPick] = useState<Record<number, boolean>>({});
  const [useAdvice, setUseAdvice] = useState(true);
  const [check, setCheck] = useState<any>(null);
  const filled = items.filter(i => i.medicine_name?.trim());
  const sig = JSON.stringify(filled.map(i => [i.medicine_name, i.dosage, i.frequency, i.duration_days]));
  const lastSig = useRef('');
  useEffect(() => { if (check && sig !== lastSig.current) setCheck((c: any) => c && { ...c, stale: true }); }, [sig]); // eslint-disable-line

  const suggest = async () => {
    setBusy('suggest'); setE('');
    try { const d = (await api.post(`/doctor-workspace/assist/rx-suggest/${appointmentId}`, { diagnosis, items: filled })).data.data; setSug(d); setPick(Object.fromEntries(d.items.map((_: any, i: number) => [i, true]))); }
    catch (x) { setE(err(x)); } finally { setBusy(''); }
  };
  const runCheck = async () => {
    setBusy('check'); setE('');
    try { lastSig.current = sig; setCheck((await api.post(`/doctor-workspace/assist/rx-check/${appointmentId}`, { diagnosis, items: filled })).data.data); }
    catch (x) { setE(err(x)); } finally { setBusy(''); }
  };
  const add = () => {
    const chosen = sug.items.filter((_: any, i: number) => pick[i]);
    onAdd(chosen.map((i: any) => ({ kind: i.kind, medicine_name: i.medicine_name, dosage: i.dosage || '', frequency: i.frequency || '', duration_days: i.duration_days ? String(i.duration_days) : '', instructions: i.instructions || '', extra: {} })), useAdvice ? sug.advice : undefined);
    feedback(sug.run_id, [...chosen.map((i: any) => i.medicine_name), ...(useAdvice && sug.advice ? ['advice'] : [])]); setSug(null);
  };

  return (
    <div className="va">
      <style>{VA_CSS}</style>
      <div className="va-h"><b><Sparkles size={15} className="va-ic" /> Veda Assist</b><span className="va-tag">AI</span><span className="va-sp" />
        <button className="va-btn" disabled={!!busy} onClick={suggest} title={diagnosis ? '' : 'Write the diagnosis first'}><Wand2 size={13} /> {busy === 'suggest' ? 'Thinking…' : 'Suggest plan'}</button>
        <button className="va-btn" disabled={!!busy || !filled.length} onClick={runCheck}><ShieldCheck size={13} /> {busy === 'check' ? 'Checking…' : 'Safety check'}</button>
      </div>
      {!check && !e && <div className="va-muted">Suggests items for the diagnosis using your favourites and saved sets, and checks interactions, allergies, duplicates and doses for this patient.</div>}
      {e && <div className="va-err">{e}</div>}
      {check && <>
        <div className="va-head" style={{ marginBottom: 6 }}>{check.checks.length ? check.summary : <><ShieldCheck size={14} style={{ verticalAlign: -2, color: '#16A34A' }} /> {check.summary || 'No issues found.'}</>}</div>
        {check.checks.map((c: any, i: number) => <Flag key={i} sev={c.severity}>{c.items?.length ? <b>{c.items.join(' + ')}: </b> : null}{c.text}{c.source ? <i> ({c.source})</i> : null}</Flag>)}
        {check.stale && <div className="va-muted">The prescription changed — run the check again.</div>}
      </>}
      {sug && (
        <Dialog title={`Suggested plan · ${sug.diagnosis || diagnosis}`} onClose={() => setSug(null)}
          foot={<><span className="grow va-muted">Doses are a starting point — adjust for this patient.</span><button className="va-btn" onClick={() => setSug(null)}>Cancel</button><button className="va-btn pri" disabled={!Object.values(pick).some(Boolean) && !(useAdvice && sug.advice)} onClick={add}><Check size={14} /> Add selected</button></>}>
          {sug.checks?.map((c: any, i: number) => <Flag key={i} sev={c.severity}>{c.items?.length ? <b>{c.items.join(' + ')}: </b> : null}{c.text}</Flag>)}
          {sug.removed?.length > 0 && <Flag sev="info">Left out as outside your practice scope: {sug.removed.join(', ')}</Flag>}
          {sug.items.map((it: any, i: number) => (
            <label key={i} className="va-item">
              <input type="checkbox" checked={!!pick[i]} onChange={x => setPick({ ...pick, [i]: x.target.checked })} />
              <div><b>{it.medicine_name}</b><small>{[it.kind !== 'medicine' ? it.kind : '', it.dosage, it.frequency, it.duration_days && `${it.duration_days} days`, it.instructions].filter(Boolean).join(' · ')}</small><em>{it.why}</em></div>
            </label>))}
          {sug.advice && <label className="va-item"><input type="checkbox" checked={useAdvice} onChange={x => setUseAdvice(x.target.checked)} /><div><b>Advice for the patient</b><small style={{ whiteSpace: 'pre-wrap' }}>{sug.advice}</small></div></label>}
        </Dialog>
      )}
    </div>
  );
}

/* ── Care plan in the patient's language ─────────────────────────────── */
export function CarePlanDraft({ appointmentId, onDraft }: { appointmentId: string; onDraft: (f: any) => void }) {
  const [lang, setLang] = useState('English');
  const [busy, setBusy] = useState(false);
  const [e, setE] = useState('');
  const run = async () => {
    setBusy(true); setE('');
    try {
      const d = (await api.post(`/doctor-workspace/assist/care-plan/${appointmentId}`, { language: lang })).data.data;
      onDraft({ diagnosis: d.diagnosis, summary: d.summary, advice: d.advice, diet: d.diet, lifestyle: d.lifestyle, warning_signs: d.warning_signs, tests: (d.tests || []).join('\n'), ...(d.follow_up_days ? { follow_up_date: addDays(d.follow_up_days) } : {}) });
      feedback(d.run_id, ['drafted']);
    } catch (x) { setE(err(x)); } finally { setBusy(false); }
  };
  return (
    <div className="va" style={{ padding: '10px 12px' }}>
      <style>{VA_CSS}</style>
      <div className="va-row" style={{ marginTop: 0 }}>
        <b style={{ fontSize: 13, display: 'inline-flex', gap: 6, alignItems: 'center', color: '#1E1650' }}><Sparkles size={14} className="va-ic" /> Draft from your record</b>
        <span style={{ flex: 1 }} />
        <Languages size={14} color="#6B7280" />
        <select className="va-sel" value={lang} onChange={x => setLang(x.target.value)} aria-label="Care plan language">{LANGS.map(l => <option key={l}>{l}</option>)}</select>
        <button className="va-btn pri" disabled={busy} onClick={run}>{busy ? 'Writing…' : 'Draft care plan'}</button>
      </div>
      {e && <div className="va-err">{e}</div>}
      <div className="va-foot" style={{ marginTop: 6 }}>Fills the form below in plain words from your consultation record and prescription. Edit before saving.</div>
    </div>
  );
}

/* ── Chat reply draft ─────────────────────────────────────────────────── */
export function ReplyDraft({ appointmentId, onDraft }: { appointmentId: string; onDraft: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [flags, setFlags] = useState<any[]>([]);
  const [e, setE] = useState('');
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const run = async () => {
    setBusy(true); setE(''); setFlags([]);
    try { const d = (await api.post(`/doctor-workspace/assist/reply/${appointmentId}`, { instruction: note })).data.data; onDraft(d.reply); setFlags(d.flags || []); setOpen(false); setNote(''); feedback(d.run_id, ['inserted']); }
    catch (x) { setE(err(x)); } finally { setBusy(false); }
  };
  return (
    <div className="va-reply">
      <style>{VA_CSS + `.va-reply{max-width:1100px;margin:0 auto 8px;display:flex;flex-direction:column;gap:6px}.va-reply .va-row{margin:0}.va-reply input{flex:1;min-width:160px;border:1px solid #D9CCFB;border-radius:10px;padding:7px 10px;font:12.5px inherit}`}</style>
      {flags.filter(f => f.severity !== 'info').map((f, i) => <Flag key={i} sev={f.severity}>{f.text}</Flag>)}
      <div className="va-row">
        <button className="va-btn" disabled={busy} onClick={() => (open ? run() : setOpen(true))}><MessageSquareText size={13} /> {busy ? 'Drafting…' : open ? 'Draft' : 'Draft reply with Veda'}</button>
        {open && <input autoFocus value={note} onChange={x => setNote(x.target.value)} onKeyDown={x => x.key === 'Enter' && run()} placeholder="Optional: what to say (e.g. “continue same dose, send BP readings”)" />}
        {e && <span className="va-err" style={{ margin: 0 }}>{e}</span>}
      </div>
    </div>
  );
}
