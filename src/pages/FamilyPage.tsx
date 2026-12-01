import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  UserPlus, ShieldCheck, Lock, Calendar, Pill, Syringe, AlertTriangle, Siren, Send, Copy, MessageCircle, History, Trash2, X,
  HeartHandshake, Upload, CheckCircle2, Clock, ChevronRight, Users,
} from 'lucide-react';
import { api, ActAs } from '../api';
import { useT } from '../i18n';
import { CARE_CSS } from '../components/care/CareKit';

/* Family: everyone's next step at a glance, and permission controls.
   Children: the guardian has full access. Adults: booking by default; health records and
   medicines only when the member agrees (via their own link) or a caregiver authorisation
   is verified by Deemona. Everything is logged and revocable. */

const RELS = [['child', 'Child'], ['spouse', 'Spouse'], ['parent', 'Parent'], ['sibling', 'Brother / sister'], ['grandparent', 'Grandparent'], ['grandchild', 'Grandchild'], ['other', 'Other']];
const ageOf = (dob: string) => { if (!dob) return null; const d = new Date(dob + 'T00:00:00'), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--; return a; };
const err = (e: any) => e?.response?.data?.error?.message || e?.message || 'Something went wrong.';
const dd = (s?: string | null) => (s ? new Date(`${String(s).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
const initials = (n: string) => String(n || '').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
const ACCESS: Record<string, { label: string; cls: string; note: string }> = {
  guardian: { label: 'Guardian · full access', cls: 'ok', note: 'You manage everything until they turn 18. Then they decide what you can see.' },
  caregiver: { label: 'Caregiver · verified', cls: 'ok', note: 'Deemona verified your caregiver authorisation.' },
  member_granted: { label: 'Shared by them', cls: 'pri', note: 'They chose what to share with you and can change it any time.' },
  declared: { label: 'Shared · please confirm', cls: 'warn', note: 'You confirmed their agreement when you added them. Ask them to confirm it themselves.' },
  booking_only: { label: 'Booking only', cls: '', note: 'You can book and manage consultations. Their records and medicines stay private unless they agree.' },
};
const AREA: Record<string, string> = {
  records: 'Opened health records', prescriptions: 'Opened prescriptions', timeline: 'Opened health timeline', readings: 'Opened health tracker', medicines: 'Opened medicines', veda: 'Used Veda with their records',
  'consultation notes': 'Opened consultation notes', member_decided: 'They updated what they share', member_unlinked: 'They left your family account',
  caregiver_requested: 'You requested caregiver access', caregiver_withdrawn: 'You withdrew caregiver access', caregiver_approved: 'Deemona approved caregiver access', caregiver_rejected: 'Deemona did not approve caregiver access', caregiver_document_viewed: 'Deemona reviewed your document',
};

export default function FamilyPage() {
  const t = useT();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['family'], queryFn: async () => (await api.get('/family')).data.data });
  const { data: ov } = useQuery({ queryKey: ['family-overview'], queryFn: async () => (await api.get('/family/overview')).data.data as any[] });
  const [f, setF] = useState<any>({ full_name: '', relation: 'child', date_of_birth: '', gender: '', consent: false });
  const [adding, setAdding] = useState(false);
  const [addErr, setAddErr] = useState('');
  const [ask, setAsk] = useState<any>(null);
  const [care, setCare] = useState<any>(null);
  const [log, setLog] = useState<any>(null);
  const act = ActAs.get();
  const age = ageOf(f.date_of_birth);
  const minor = age != null && age < 18;
  const refresh = () => { qc.invalidateQueries({ queryKey: ['family'] }); qc.invalidateQueries({ queryKey: ['family-overview'] }); };
  const members: any[] = data?.members || [];

  const add = async () => {
    setAddErr('');
    try { await api.post('/family', f); setF({ full_name: '', relation: 'child', date_of_birth: '', gender: '', consent: false }); setAdding(false); refresh(); }
    catch (e) { setAddErr(err(e)); }
  };
  const remove = async (m: any) => {
    if (!window.confirm(`Remove ${m.full_name}? You will no longer be able to book for them or see their records. Their past records are kept as the law requires.`)) return;
    await api.delete(`/family/${m.user_id}`).catch(() => {});
    if (act?.id === m.user_id) { ActAs.set(null); window.location.reload(); return; }
    refresh();
  };
  const openFor = (userId: string | null, name: string, page?: string) => {
    ActAs.set(userId ? { id: userId, name } : null);
    window.location.href = page ? `/?page=${page}` : '/';
  };
  const showLog = async (m: any) => { try { setLog({ m, rows: (await api.get(`/family/${m.user_id}/access-log`)).data.data }); } catch (e) { alert(err(e)); } };

  return (
    <div className="cx fam">
      <style>{CARE_CSS + FAM_CSS}</style>
      <div className="cx-wrap">
        <section className="fam-hero">
          <div>
            <div className="fam-kick"><Users size={14} /> Family care</div>
            <h1>Care for everyone, with their consent</h1>
            <p>Book for your family, see what's coming up, and keep vaccinations and emergency details ready. Adults decide for themselves what you can see — and can change it at any time.</p>
          </div>
          <div className="fam-rules">
            <div><ShieldCheck size={16} /><span><b>Children</b> — you have full access as their guardian</span></div>
            <div><Lock size={16} /><span><b>Adults</b> — records and medicines only if they agree</span></div>
            <div><HeartHandshake size={16} /><span><b>Caregivers</b> — verified by Deemona when someone can't decide</span></div>
          </div>
        </section>

        {act && <div className="fam-banner"><span>You are acting for <b>{act.name}</b>.</span><button className="cx-btn sm" onClick={() => openFor(null, '')}>{t('Switch back to me')}</button></div>}

        <h2 className="cx-h2" style={{ margin: '6px 0 12px' }}>This week</h2>
        <div className="fam-grid">
          {(ov || []).map(p => {
            const m = members.find(x => x.user_id === p.user_id);
            const locked = (s: string) => !p.scopes.includes(s);
            const next = p.appointments[0];
            return (
              <div key={p.user_id} className={`cx-card fam-person ${p.alert?.escalation === 'urgent' ? 'alert' : ''}`}>
                <div className="fam-p-h">
                  <div className="fam-av">{initials(p.name)}</div>
                  <div><b>{p.self ? `${p.name} (you)` : p.name}</b><small>{p.self ? 'Account holder' : `${p.relation}${p.age != null ? ` · ${p.age} yrs` : ''}`}</small></div>
                  {!p.self && m && <span className={`cx-chip ${ACCESS[m.access]?.cls || ''}`}>{ACCESS[m.access]?.label}</span>}
                </div>
                {p.alert && <div className="fam-alert"><AlertTriangle size={14} /> {p.alert.escalation === 'urgent' ? 'Result needs attention today' : 'Result to review soon'} · {p.alert.report}</div>}
                <div className="fam-rows">
                  <div><Calendar size={15} /><span>{next ? <><b>{dd(next.appt_date)}{next.appt_time ? `, ${next.appt_time}` : ''}</b> · {next.doctor_name}</> : 'No upcoming consultation'}</span></div>
                  <div><Pill size={15} /><span>{locked('medicines') ? <em><Lock size={11} /> Not shared</em> : p.medicines?.doses_today ? <><b>{p.medicines.taken_today}/{p.medicines.doses_today}</b> doses taken today</> : `${p.medicines?.count || 0} active medicines`}</span></div>
                  <div><Syringe size={15} /><span>{locked('records') ? <em><Lock size={11} /> Not shared</em> : p.vaccinations?.overdue ? <b className="bad">{p.vaccinations.overdue} vaccination{p.vaccinations.overdue > 1 ? 's' : ''} overdue</b> : p.vaccinations?.due_soon ? <b>{p.vaccinations.due_soon} due this month</b> : 'Vaccinations up to date'}</span></div>
                  <div><Siren size={15} /><span>{locked('records') ? <em><Lock size={11} /> Not shared</em> : p.emergency?.contacts ? <>{p.emergency.contacts} emergency contact{p.emergency.contacts > 1 ? 's' : ''}{p.emergency.card ? ' · card on' : ''}</> : <b className="warn">No emergency contact</b>}</span></div>
                </div>
                <div className="fam-acts">
                  <button className="cx-btn soft sm" onClick={() => openFor(p.self ? null : p.user_id, p.name)}>{p.self ? 'My home' : `Act for ${p.name.split(' ')[0]}`}</button>
                  {!locked('records') && <button className="cx-btn sm" onClick={() => openFor(p.self ? null : p.user_id, p.name, 'vaccinations')}>Vaccinations</button>}
                  {!locked('records') && <button className="cx-btn sm" onClick={() => openFor(p.self ? null : p.user_id, p.name, 'emergency')}>Emergency info</button>}
                  {!p.self && m && locked('records') && <button className="cx-btn pri sm" onClick={() => setAsk({ m, contact: '', scopes: ['records', 'medicines'] })}><Send size={13} /> Ask to share</button>}
                </div>
              </div>);
          })}
          {!ov && <div className="cx-card cx-pad"><div className="fam-skel" /></div>}
        </div>

        <h2 className="cx-h2" style={{ margin: '26px 0 6px' }}>{t('Family members')}</h2>
        <p className="cx-sub" style={{ marginBottom: 12 }}>Up to {data?.max_members || 4} members. Your plan's discounts and free consultations are shared.</p>
        <div className="fam-list">
          {members.map(m => {
            const a = ACCESS[m.access] || ACCESS.booking_only;
            return (
              <div key={m.user_id} className="cx-card fam-m">
                <div className="fam-av">{initials(m.full_name)}</div>
                <div className="fam-m-t">
                  <b>{m.full_name}</b>
                  <small><span style={{ textTransform: 'capitalize' }}>{m.relation}</span> · {m.age} yrs{m.gender ? ` · ${m.gender}` : ''}</small>
                  <div className="fam-perm">
                    <span className={`cx-chip ${a.cls}`}>{a.label}</span>
                    <span className="fam-scopes"><span className={m.scopes.includes('records') ? 'on' : ''}>Records</span><span className={m.scopes.includes('medicines') ? 'on' : ''}>Medicines</span></span>
                  </div>
                  <small className="fam-note">{a.note}{m.consent_request?.status === 'pending' ? ` Request sent to ${m.consent_request.contact} — waiting for them.` : ''}{m.caregiver?.status === 'pending' ? ' Caregiver authorisation is being reviewed.' : ''}{m.caregiver?.status === 'rejected' ? ` Caregiver request not approved: ${m.caregiver.note}` : ''}</small>
                </div>
                <div className="fam-m-a">
                  {m.adult && m.access !== 'caregiver' && <button className="cx-btn sm" onClick={() => setAsk({ m, contact: '', scopes: ['records', 'medicines'] })}><Send size={13} /> {m.access === 'member_granted' ? 'Ask again' : 'Ask to share'}</button>}
                  {m.adult && m.access !== 'member_granted' && <button className="cx-btn sm" onClick={() => setCare({ m, reason: '', file: null, declaration: false })}><HeartHandshake size={13} /> {m.caregiver?.status === 'approved' ? 'Caregiver' : 'Caregiver access'}</button>}
                  <button className="cx-btn sm" onClick={() => showLog(m)}><History size={13} /> History</button>
                  <button className="cx-btn sm danger" aria-label={`Remove ${m.full_name}`} onClick={() => remove(m)}><Trash2 size={13} /></button>
                </div>
              </div>);
          })}
          {data && !members.length && <div className="cx-card cx-pad cx-sub">No family members yet.</div>}
        </div>

        {members.length < (data?.max_members || 4) && (adding ? (
          <div className="cx-card cx-pad" style={{ marginTop: 12 }}>
            <h3 className="cx-h2" style={{ marginBottom: 14 }}>{t('Add family member')}</h3>
            <div className="fam-form">
              <label>{t('Full name')}<input className="cx-input" value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} /></label>
              <label>{t('Relation')}<select className="cx-input" value={f.relation} onChange={e => setF({ ...f, relation: e.target.value })}>{RELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label>{t('Date of birth')}<input type="date" className="cx-input" value={f.date_of_birth} max={new Date().toISOString().slice(0, 10)} onChange={e => setF({ ...f, date_of_birth: e.target.value, consent: false })} /></label>
              <label>{t('Gender')}<select className="cx-input" value={f.gender} onChange={e => setF({ ...f, gender: e.target.value })}><option value="">—</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label>
            </div>
            {age != null && (
              <label className="fam-consent">
                <input type="checkbox" checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} />
                <span>{minor ? data?.consent_text?.guardian : data?.consent_text?.member}{!minor && <><br /><small>After adding them, you can ask them to share their records — they decide.</small></>}</span>
              </label>
            )}
            {addErr && <div className="fam-err">{addErr}</div>}
            <div className="fam-btns"><button className="cx-btn" onClick={() => setAdding(false)}>{t('Cancel')}</button><button className="cx-btn pri" disabled={!f.full_name.trim() || !f.date_of_birth || !f.consent} onClick={add}>{t('Add family member')}</button></div>
          </div>
        ) : <button className="cx-btn pri" style={{ marginTop: 12 }} onClick={() => setAdding(true)}><UserPlus size={16} /> {t('Add family member')}</button>)}
      </div>

      {ask && <AskModal ask={ask} setAsk={setAsk} onDone={refresh} />}
      {care && <CaregiverModal care={care} setCare={setCare} onDone={refresh} />}
      {log && (
        <Modal title={`History · ${log.m.full_name}`} onClose={() => setLog(null)}>
          <p className="cx-sub" style={{ marginTop: 0 }}>What you opened for them, and permission changes. Repeat views within 30 minutes are shown once.</p>
          {log.rows.length ? <div className="fam-log">{log.rows.map((r: any, i: number) => <div key={i}><b>{AREA[r.area] || r.area}</b><small>{new Date(r.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{r.area === 'member_decided' && r.detail ? ` · ${r.detail}` : ''}</small></div>)}</div> : <p className="cx-sub">Nothing yet.</p>}
        </Modal>
      )}
    </div>
  );
}

function AskModal({ ask, setAsk, onDone }: { ask: any; setAsk: (a: any) => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [e, setE] = useState('');
  const [sent, setSent] = useState<any>(null);
  const first = ask.m.full_name.split(' ')[0];
  const send = async () => {
    setBusy(true); setE('');
    try { setSent((await api.post(`/family/${ask.m.user_id}/consent-request`, { contact: ask.contact, scopes: ask.scopes })).data.data); onDone(); }
    catch (x) { setE(err(x)); } finally { setBusy(false); }
  };
  const toggle = (s: string) => setAsk({ ...ask, scopes: ask.scopes.includes(s) ? ask.scopes.filter((x: string) => x !== s) : [...ask.scopes, s] });
  const msg = sent ? `Hi ${first}, I manage our family's consultations on Deemona Doctors. Could you choose what health information you're happy to share with me? You decide, and can change it any time: ${sent.link}` : '';
  return (
    <Modal title={`Ask ${first} to share`} onClose={() => setAsk(null)}>
      {!sent ? <>
        <p className="cx-sub" style={{ marginTop: 0 }}>{first} gets a link, confirms with a code sent to their own phone or email, and chooses what to share. Nothing is shared unless they agree.</p>
        <label className="cx-label" style={{ marginTop: 14 }}>What you're asking to see</label>
        <div className="fam-pick">
          <button className={ask.scopes.includes('records') ? 'on' : ''} onClick={() => toggle('records')}><b>Health records</b><small>Prescriptions, reports, history, insights, vaccinations, emergency info</small></button>
          <button className={ask.scopes.includes('medicines') ? 'on' : ''} onClick={() => toggle('medicines')}><b>Medicines</b><small>Today's doses and reminders, so you can help them stay on track</small></button>
        </div>
        <label className="cx-label" style={{ marginTop: 12 }}>{first}'s own mobile number or email</label>
        <input className="cx-input" value={ask.contact} onChange={ev => setAsk({ ...ask, contact: ev.target.value })} placeholder="98765 43210 or name@example.com" />
        {e && <div className="fam-err">{e}</div>}
        <div className="fam-btns"><button className="cx-btn" onClick={() => setAsk(null)}>Cancel</button><button className="cx-btn pri" disabled={busy || !ask.contact.trim() || !ask.scopes.length} onClick={send}><Send size={14} /> {busy ? 'Sending…' : 'Send request'}</button></div>
      </> : <>
        <div className="fam-ok"><CheckCircle2 size={18} /> {sent.sent ? `Sent to ${sent.sent_to} by ${sent.via === 'sms' ? 'SMS' : 'email'}.` : `We couldn't send it automatically — share the link below with ${first}.`}</div>
        <p className="cx-sub">You can also share the link yourself. Only {first} can approve it, with the code sent to {sent.sent_to}.</p>
        <div className="fam-link"><code>{sent.link}</code></div>
        <div className="fam-btns">
          <button className="cx-btn" onClick={() => { navigator.clipboard?.writeText(sent.link); }}><Copy size={14} /> Copy link</button>
          <a className="cx-btn pri" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Share on WhatsApp</a>
        </div>
      </>}
    </Modal>
  );
}

function CaregiverModal({ care, setCare, onDone }: { care: any; setCare: (c: any) => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [e, setE] = useState('');
  const m = care.m, first = m.full_name.split(' ')[0];
  const st = m.caregiver?.status;
  const submit = async () => {
    setBusy(true); setE('');
    try {
      const { data } = await api.post(`/family/${m.user_id}/caregiver/upload-url`, { content_type: care.file.type });
      const r = await fetch(data.data.upload_url, { method: 'PUT', headers: { 'Content-Type': care.file.type }, body: care.file });
      if (!r.ok) throw new Error('Upload failed. Please try again.');
      await api.post(`/family/${m.user_id}/caregiver`, { document_key: data.data.key, reason: care.reason, declaration: care.declaration });
      onDone(); setCare(null);
    } catch (x) { setE(err(x)); } finally { setBusy(false); }
  };
  const withdraw = async () => { if (!confirm('Withdraw caregiver access?')) return; await api.delete(`/family/${m.user_id}/caregiver`).catch(() => {}); onDone(); setCare(null); };
  return (
    <Modal title={`Caregiver access · ${first}`} onClose={() => setCare(null)}>
      {st === 'approved' ? <>
        <div className="fam-ok"><CheckCircle2 size={18} /> Deemona verified you as {first}'s caregiver. You can see and manage their records and medicines.</div>
        <div className="fam-btns"><button className="cx-btn danger" onClick={withdraw}>Withdraw caregiver access</button></div>
      </> : st === 'pending' ? <>
        <div className="fam-ok warn"><Clock size={18} /> Your request is being reviewed, usually within 2 working days. You'll get a notification.</div>
        <div className="fam-btns"><button className="cx-btn" onClick={withdraw}>Withdraw request</button></div>
      </> : <>
        <p className="cx-sub" style={{ marginTop: 0 }}>For a family member who <b>can't give permission themselves</b> — for example because of dementia, a serious illness or disability. If {first} can use a phone, ask them to share instead.</p>
        <label className="cx-label">Why can't {first} decide for themselves?</label>
        <textarea className="cx-input" rows={3} value={care.reason} onChange={ev => setCare({ ...care, reason: ev.target.value })} placeholder="e.g. Advanced Parkinson's; she cannot use a phone or read messages" />
        <label className="cx-label" style={{ marginTop: 12 }}>Authorisation document</label>
        <small className="cx-sub" style={{ display: 'block', marginBottom: 6 }}>One of: a letter signed by {first} authorising you, a power of attorney, a guardianship order, or a doctor's certificate that they can't make healthcare decisions.</small>
        <label className="fam-file"><Upload size={15} /> {care.file ? care.file.name : 'Choose PDF or photo'}<input type="file" hidden accept="application/pdf,image/*" onChange={ev => setCare({ ...care, file: ev.target.files?.[0] || null })} /></label>
        <label className="fam-consent"><input type="checkbox" checked={care.declaration} onChange={ev => setCare({ ...care, declaration: ev.target.checked })} /><span>I declare that the information is true, that I am responsible for {first}'s care, and that I will use their health information only for their care. I understand Deemona may verify this and that false declarations lead to removal.</span></label>
        {st === 'rejected' && <div className="fam-err">Previous request not approved: {m.caregiver.note}</div>}
        {e && <div className="fam-err">{e}</div>}
        <div className="fam-btns"><button className="cx-btn" onClick={() => setCare(null)}>Cancel</button><button className="cx-btn pri" disabled={busy || care.reason.trim().length < 10 || !care.file || !care.declaration} onClick={submit}>{busy ? 'Submitting…' : 'Submit for verification'}</button></div>
      </>}
    </Modal>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: any; onClose: () => void }) {
  return (
    <div className="fam-modal" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="fam-dialog" role="dialog" aria-label={title}>
        <div className="fam-dialog-h"><h3>{title}</h3><button aria-label="Close" onClick={onClose}><X size={18} /></button></div>
        <div className="fam-dialog-b">{children}</div>
      </div>
    </div>
  );
}

export const FAM_CSS = `
.fam-hero{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(260px,1fr);gap:24px;align-items:center;border-radius:26px;padding:28px clamp(20px,3vw,36px);background:radial-gradient(circle at 10% 0%,rgba(128,101,255,.45),transparent 40%),linear-gradient(120deg,#111A39,#273A78);color:#fff;box-shadow:0 20px 44px rgba(24,35,74,.18);margin-bottom:16px}
.fam-hero h1{font-size:clamp(24px,2.6vw,32px);font-weight:850;letter-spacing:-.03em;margin:8px 0;line-height:1.15}
.fam-hero p{margin:0;font-size:14px;line-height:1.6;color:#DCE2FA;max-width:600px}
.fam-kick{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;background:rgba(255,255,255,.14);padding:5px 10px;border-radius:999px}
.fam-rules{display:flex;flex-direction:column;gap:8px}
.fam-rules>div{display:flex;gap:10px;align-items:flex-start;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:10px 12px;font-size:13px;line-height:1.45}
.fam-rules svg{flex-shrink:0;margin-top:2px;color:#BDB2FF}
.fam-banner{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:#FFF7E8;border:1px solid #FCD9A0;color:#8A4B06;border-radius:14px;padding:10px 14px;margin-bottom:14px;font-size:13.5px}
.fam-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.fam-person{padding:16px;display:flex;flex-direction:column;gap:12px}
.fam-person.alert{border-color:#F8C9D4!important;box-shadow:0 0 0 3px rgba(225,29,72,.08)}
.fam-p-h{display:flex;align-items:center;gap:10px}.fam-p-h>div:nth-child(2){flex:1;min-width:0}
.fam-p-h b{display:block;font-size:15px}.fam-p-h small{font-size:12px;color:var(--cx-muted);text-transform:capitalize}
.fam-av{width:42px;height:42px;border-radius:14px;background:linear-gradient(135deg,#EDE8FF,#E0E8FF);color:#5B47D6;display:grid;place-items:center;font-weight:850;font-size:14px;flex-shrink:0}
.fam-alert{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:#9F1239;background:var(--cx-bad-soft);border-radius:10px;padding:7px 10px}
.fam-rows{display:flex;flex-direction:column;gap:8px}
.fam-rows>div{display:flex;gap:9px;align-items:flex-start;font-size:13px;color:var(--cx-ink2);line-height:1.4}
.fam-rows svg{flex-shrink:0;margin-top:1px;color:var(--cx-pri)}
.fam-rows em{font-style:normal;color:var(--cx-muted);display:inline-flex;align-items:center;gap:4px}
.fam-rows .bad{color:#BE123C}.fam-rows .warn{color:#B45309}
.fam-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto}
.fam-list{display:flex;flex-direction:column;gap:10px}
.fam-m{display:flex;align-items:flex-start;gap:14px;padding:16px;flex-wrap:wrap}
.fam-m-t{flex:1;min-width:220px}.fam-m-t>b{display:block;font-size:15px}.fam-m-t>small{display:block;font-size:12.5px;color:var(--cx-muted)}
.fam-perm{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0 4px}
.fam-scopes{display:inline-flex;gap:4px}.fam-scopes span{font-size:11px;font-weight:700;padding:2px 8px;border-radius:7px;background:#F1F2F7;color:#9AA0B8;text-decoration:line-through}
.fam-scopes span.on{background:var(--cx-ok-soft);color:#05603A;text-decoration:none}
.fam-note{font-size:12px!important;color:var(--cx-muted);line-height:1.45}
.fam-m-a{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.fam-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}
.fam-form label{font-size:12.5px;color:var(--cx-muted);font-weight:650;display:flex;flex-direction:column;gap:4px}
.fam-consent{display:flex;gap:10px;align-items:flex-start;margin-top:14px;padding:12px;border-radius:12px;background:var(--cx-soft);border:1px solid var(--cx-line);font-size:13px;line-height:1.5;color:var(--cx-ink2);cursor:pointer}
.fam-consent input{margin-top:3px;width:16px;height:16px;accent-color:var(--cx-pri);flex-shrink:0}
.fam-consent small{color:var(--cx-muted)}
.fam-err{color:#BE123C;font-size:13px;margin-top:10px}
.fam-btns{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px}
.fam-btns a{text-decoration:none}
.fam-pick{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.fam-pick button{text-align:left;border:1.5px solid var(--cx-line);background:#fff;border-radius:14px;padding:11px 12px;cursor:pointer;font-family:inherit}
.fam-pick button b{display:block;font-size:13.5px;color:var(--cx-ink)}.fam-pick button small{font-size:11.5px;color:var(--cx-muted);line-height:1.4}
.fam-pick button.on{border-color:var(--cx-pri);background:var(--cx-pri-soft)}
.fam-ok{display:flex;gap:8px;align-items:center;background:var(--cx-ok-soft);color:#05603A;border-radius:12px;padding:11px 13px;font-size:13.5px;font-weight:650}
.fam-ok.warn{background:var(--cx-warn-soft);color:#8A4B06}
.fam-link{background:var(--cx-soft);border:1px dashed var(--cx-line);border-radius:12px;padding:10px 12px;font-size:12px;word-break:break-all}
.fam-file{display:inline-flex;align-items:center;gap:8px;border:1.5px dashed #C9BEFF;border-radius:12px;padding:10px 14px;cursor:pointer;font-size:13px;font-weight:650;color:var(--cx-pri)}
.fam-log{display:flex;flex-direction:column}.fam-log>div{padding:9px 0;border-top:1px solid var(--cx-line)}.fam-log>div:first-child{border-top:0}
.fam-log b{display:block;font-size:13.5px}.fam-log small{font-size:12px;color:var(--cx-muted)}
.fam-skel{height:140px;border-radius:14px;background:#F1F2F8}
.fam-modal{position:fixed;inset:0;background:rgba(15,18,40,.45);display:flex;align-items:flex-start;justify-content:center;padding:6vh 14px;z-index:2000;overflow:auto}
.fam-dialog{background:#fff;border-radius:20px;width:100%;max-width:540px;box-shadow:0 30px 80px rgba(15,18,40,.3)}
.fam-dialog-h{display:flex;justify-content:space-between;align-items:center;padding:16px 20px;border-bottom:1px solid var(--cx-line)}
.fam-dialog-h h3{margin:0;font-size:17px;font-weight:800}.fam-dialog-h button{border:0;background:var(--cx-soft);border-radius:10px;width:34px;height:34px;display:grid;place-items:center;cursor:pointer}
.fam-dialog-b{padding:16px 20px 20px}
@media(max-width:860px){.fam-hero{grid-template-columns:1fr}}
@media(max-width:560px){.fam-pick{grid-template-columns:1fr}}
`;
