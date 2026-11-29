import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus, ChevronLeft, Send, Clock, CheckCircle2, ShieldCheck, PhoneCall, LifeBuoy, ChevronRight, Star, Inbox, X } from 'lucide-react';
import { api } from '../api';
import { useT } from '../i18n';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

const FONT = 'Inter,ui-sans-serif,system-ui,sans-serif';
const inp: any = { padding: '12px 14px', borderRadius: 13, border: '1.5px solid #E6E1F4', background: '#FCFBFF', fontSize: 14, fontFamily: FONT, boxSizing: 'border-box', width: '100%', color: '#1B1446', outline: 'none' };
export const STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  open: { label: 'Open', bg: '#FFFBEB', fg: '#92400E' }, in_progress: { label: 'In progress', bg: '#EEF2FF', fg: '#4338CA' },
  waiting_on_user: { label: 'Waiting for you', bg: '#FDF2F8', fg: '#BE185D' }, resolved: { label: 'Resolved', bg: '#F0FDF4', fg: '#166534' },
  closed: { label: 'Closed', bg: '#F1F5F9', fg: '#475569' },
};
export const Pill = ({ s }: { s: string }) => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 11px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: STATUS[s]?.bg, color: STATUS[s]?.fg, whiteSpace: 'nowrap' }}><i style={{ width: 6, height: 6, borderRadius: '50%', background: STATUS[s]?.fg }} />{STATUS[s]?.label || s}</span>;

/** One complaint with its messages; used by the user and by admin. */
export function ComplaintThread({ id, admin, onBack }: { id: number; admin?: boolean; onBack: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const { data: c } = useQuery({ queryKey: ['complaint', id], queryFn: async () => (await api.get(`/support/complaints/${id}`)).data.data });
  const [body, setBody] = useState('');
  const [rating, setRating] = useState(0);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['complaint', id] }); qc.invalidateQueries({ queryKey: ['complaints'] }); qc.invalidateQueries({ queryKey: ['admin-complaints'] }); };
  const send = async () => { try { await api.post(`/support/complaints/${id}/messages`, { body }); setBody(''); refresh(); } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); } };
  const setStatus = async (status: string) => { await api.patch(`/support/admin/complaints/${id}`, { status }); refresh(); };
  const close = async (reopen = false) => { await api.post(`/support/complaints/${id}/close`, reopen ? { reopen: true } : { rating }); refresh(); };
  const box: any = { background: '#fff', border: '1px solid #ECE8F7', borderRadius: 24, padding: 22, boxShadow: '0 10px 28px rgba(40,30,110,.06)', fontFamily: FONT, color: '#1B1446' };
  if (!c) return <div style={box}>Loading…</div>;
  return (
    <div style={box}>
      <button onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, border: '1px solid #E9E3FB', background: '#F7F4FF', color: '#5B21B6', fontWeight: 700, fontSize: 13, cursor: 'pointer', padding: '7px 12px', borderRadius: 10, marginBottom: 16, fontFamily: FONT }}><ChevronLeft size={16} /> Back</button>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <span style={{ width: 44, height: 44, borderRadius: 14, background: 'linear-gradient(135deg,#EDE8FF,#E0E8FF)', color: '#6D28D9', display: 'grid', placeItems: 'center', flexShrink: 0 }}><LifeBuoy size={20} /></span>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: '-.3px' }}>{c.subject}</div>
          <div style={{ fontSize: 12.5, color: '#8A87A8', marginTop: 3 }}>Ref {c.ref} · {c.category_label}{admin ? ` · ${c.user_name} (${c.role})` : ''} · {new Date(c.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
        </div>
        <Pill s={c.status} />
      </div>
      <div style={{ margin: '16px 0', padding: '14px 16px', borderRadius: 16, background: '#FAF8FF', border: '1px solid #EEE9FF', fontSize: 14, whiteSpace: 'pre-wrap', color: '#3F3D63', lineHeight: 1.6 }}>{c.description}</div>
      {!admin && c.sla && !['resolved', 'closed'].includes(c.status) && <div style={{ fontSize: 12.5, color: '#5B21B6', background: '#F5F1FF', border: '1px solid #E9E3FB', borderRadius: 12, padding: '8px 12px', margin: '-6px 0 14px' }}>Our promise for this ticket: {c.sla}</div>}
      {c.resolution && ['resolved', 'closed'].includes(c.status) && <div style={{ fontSize: 13.5, color: '#065F46', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 14, padding: '11px 14px', margin: '-6px 0 14px', whiteSpace: 'pre-wrap' }}><b>How we resolved it:</b> {c.resolution}</div>}
      {c.messages.map((m: any) => {
        const support = m.author_role === 'admin';
        return (
          <div key={m.id} style={{ display: 'flex', justifyContent: support ? 'flex-start' : 'flex-end', marginBottom: 10 }}>
            <div style={{ maxWidth: '80%', padding: '11px 14px', borderRadius: support ? '16px 16px 16px 4px' : '16px 16px 4px 16px', background: support ? '#F1ECFF' : 'linear-gradient(120deg,#7C3AED,#5B3BEA)', color: support ? '#1B1446' : '#fff', fontSize: 14, whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: support ? '#7C6BB0' : '#E4DDFF', marginBottom: 3 }}>{support ? 'Deemona support' : m.author_name} · {new Date(m.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
              {m.body}
            </div>
          </div>
        );
      })}
      {c.status !== 'closed' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'stretch' }}>
          <textarea rows={2} style={{ ...inp, resize: 'vertical' }} value={body} onChange={e => setBody(e.target.value)} placeholder={admin ? 'Reply to the user (they get a notification and email)' : 'Add more details or reply'} />
          <button disabled={!body.trim()} onClick={send} aria-label={t('Reply')} style={{ padding: '0 18px', borderRadius: 13, border: 'none', background: body.trim() ? 'linear-gradient(120deg,#7C3AED,#4F46E5)' : '#E7E3F2', color: '#fff', cursor: body.trim() ? 'pointer' : 'not-allowed' }}><Send size={17} /></button>
        </div>
      )}
      {admin ? (
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 14 }}>
          {['in_progress', 'waiting_on_user', 'resolved', 'closed'].map(s => <button key={s} disabled={c.status === s} onClick={() => setStatus(s)} style={{ padding: '8px 13px', borderRadius: 10, border: `1px solid ${c.status === s ? STATUS[s].fg : '#E4DFF3'}`, background: c.status === s ? STATUS[s].bg : '#fff', color: c.status === s ? STATUS[s].fg : '#4A4870', fontWeight: 700, fontSize: 12.5, cursor: c.status === s ? 'default' : 'pointer', fontFamily: FONT }}>Mark {STATUS[s].label.toLowerCase()}</button>)}
        </div>
      ) : c.status === 'resolved' ? (
        <div style={{ marginTop: 14, padding: 16, borderRadius: 16, background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, color: '#166534', marginBottom: 6 }}>Is this sorted? Rate how we handled it.</div>
          <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>{[1, 2, 3, 4, 5].map(n => <button key={n} onClick={() => setRating(n)} aria-label={`${n} stars`} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, color: n <= rating ? '#F59E0B' : '#CBD5E1' }}><Star size={26} fill={n <= rating ? '#F59E0B' : 'none'} /></button>)}</div>
          <button onClick={() => close()} style={{ padding: '9px 15px', borderRadius: 11, border: 'none', background: '#16A34A', color: '#fff', fontWeight: 700, cursor: 'pointer', marginRight: 6, fontFamily: FONT }}>Yes, close it</button>
          <button onClick={() => close(true)} style={{ padding: '9px 15px', borderRadius: 11, border: '1px solid #FCA5A5', background: '#fff', color: '#B91C1C', fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>No, reopen</button>
        </div>
      ) : null}
      {c.rating && <div style={{ marginTop: 12, fontSize: 13, color: '#8A87A8' }}>Rated <span style={{ color: '#F59E0B' }}>{'★'.repeat(c.rating)}</span></div>}
    </div>
  );
}

export default function HelpPage() {
  const t = useT();
  const qc = useQueryClient();
  const { data: list } = useQuery({ queryKey: ['complaints'], queryFn: async () => (await api.get('/support/complaints')).data.data as any[] });
  const { data: cats } = useQuery({ queryKey: ['complaint-cats'], queryFn: async () => (await api.get('/support/categories')).data.data });
  const { data: appts } = useQuery({ queryKey: ['help-appts'], queryFn: async () => (await api.get('/patients/me/appointments').catch(() => api.get('/doctors/me/appointments'))).data.data as any[], retry: false });
  const [open, setOpen] = useState<number | null>(null);
  const [form, setForm] = useState<any>(null);
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setErr('');
    try { const { data } = await api.post('/support/complaints', form); setForm(null); qc.invalidateQueries({ queryKey: ['complaints'] }); setOpen(data.data.id); }
    catch (e: any) { setErr(e?.response?.data?.error?.message || 'Could not submit.'); }
  };
  const sendFeedback = async () => { await api.post('/support/feedback', { score, comment, page: 'help' }).catch(() => {}); setSent(true); };
  const newForm = () => setForm({ category: '', subject: '', description: '' });

  return (
    <div className="hp-page">
      <style>{CSS}</style>

      <section className="hp-hero">
        <div className="hp-hero-text">
          <span className="hp-eyebrow"><LifeBuoy size={13} /> Support</span>
          <h1>{t('Help & complaints')}</h1>
          <p>Tell us about any problem with a payment, a doctor, a prescription or the app. Our team reads every message.</p>
          <div className="hp-hero-actions">
            <button className="hp-btn-white" onClick={() => { setOpen(null); newForm(); }}><MessageSquarePlus size={17} /> {t('Raise a complaint')}</button>
            <a className="hp-btn-glass" href="tel:112"><PhoneCall size={16} /> Emergency? Call 112</a>
          </div>
        </div>
        <StockPhoto src={PHOTOS.admin} w={900} alt="Our support team at work" className="hp-hero-photo" position="center 35%">
          <div className="hp-photo-chip"><span /> Real people reply, usually within a day</div>
        </StockPhoto>
      </section>

      <section className="hp-promises">
        <div><span style={{ background: '#EEF2FF', color: '#4F46E5' }}><Clock size={19} /></span><div><b>Reply within 24 hours</b><small>Every complaint is acknowledged</small></div></div>
        <div><span style={{ background: '#ECFDF5', color: '#059669' }}><CheckCircle2 size={19} /></span><div><b>Resolved within 15 days</b><small>We keep you updated throughout</small></div></div>
        <div><span style={{ background: '#F5F3FF', color: '#7C3AED' }}><ShieldCheck size={19} /></span><div><b>Private & secure</b><small>Only our support team sees it</small></div></div>
      </section>

      {open ? <ComplaintThread id={open} onBack={() => setOpen(null)} /> : (
        <div className="hp-grid">
          <div className="hp-main">
            {form && (
              <section className="hp-card">
                <div className="hp-card-head">
                  <div><div className="hp-kicker">New complaint</div><h2>{t('Raise a complaint')}</h2></div>
                  <button className="hp-x" onClick={() => setForm(null)} aria-label={t('Cancel')}><X size={17} /></button>
                </div>
                <div className="hp-label">{t('What is it about?')}</div>
                <div className="hp-cats">
                  {Object.entries(cats || {}).map(([k, l]: any) => <button key={k} className={form.category === k ? 'on' : ''} onClick={() => setForm({ ...form, category: k })}>{l}</button>)}
                </div>
                {(appts || []).length > 0 && <>
                  <div className="hp-label">Related appointment</div>
                  <select style={{ ...inp, marginBottom: 12 }} value={form.appointment_id || ''} onChange={e => setForm({ ...form, appointment_id: e.target.value || undefined })}>
                    <option value="">Not about a specific appointment</option>
                    {(appts || []).slice(0, 30).map((a: any) => <option key={a.id} value={a.id}>{String(a.appt_date).slice(0, 10)} · {a.doctor_name || a.patient_name} · {a.consult_type}</option>)}
                  </select></>}
                <div className="hp-label">{t('Title')}</div>
                <input style={{ ...inp, marginBottom: 12 }} placeholder="A short summary" value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} />
                <div className="hp-label">{t('What happened?')}</div>
                <textarea rows={5} style={{ ...inp, resize: 'vertical' }} placeholder="Tell us what happened, with dates if you can" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                {err && <div className="hp-err">{err}</div>}
                <div className="hp-actions">
                  <button className="hp-btn-ghost" onClick={() => setForm(null)}>{t('Cancel')}</button>
                  <button className="hp-btn-primary" disabled={!form.category} onClick={submit}>{t('Submit')}</button>
                </div>
              </section>
            )}

            <section className="hp-card">
              <div className="hp-card-head">
                <div><div className="hp-kicker">Your tickets</div><h2>{t('My complaints')}</h2></div>
                {!form && <button className="hp-btn-primary sm" onClick={newForm}><MessageSquarePlus size={15} /> New</button>}
              </div>
              {!list?.length && <div className="hp-empty"><span><Inbox size={24} /></span><b>No complaints so far</b><small>If something goes wrong, raise it here and we'll sort it out.</small></div>}
              {(list || []).map(c => (
                <button key={c.id} className="hp-row" onClick={() => setOpen(c.id)}>
                  <span className="hp-row-icon"><LifeBuoy size={17} /></span>
                  <div className="hp-row-text">
                    <b>{c.subject}</b>
                    <small>Ref {c.ref} · {new Date(c.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}{c.last_author === 'admin' && c.status !== 'closed' ? <em> · new reply</em> : ''}</small>
                  </div>
                  <Pill s={c.status} />
                  <ChevronRight size={17} className="hp-chev" />
                </button>
              ))}
            </section>
          </div>

          <aside className="hp-side">
            <section className="hp-card">
              <div className="hp-kicker">Quick feedback</div>
              <h2 style={{ fontSize: 16 }}>{t('How likely are you to recommend Deemona Doctors to a friend?')}</h2>
              {sent ? <div className="hp-thanks"><CheckCircle2 size={18} /> Thank you for the feedback!</div> : <>
                <div className="hp-nps">
                  {Array.from({ length: 11 }, (_, n) => <button key={n} className={score === n ? 'on' : ''} onClick={() => setScore(n)}>{n}</button>)}
                </div>
                <div className="hp-nps-scale"><span>Not likely</span><span>Very likely</span></div>
                {score != null && <>
                  <textarea rows={2} style={{ ...inp, resize: 'vertical', marginTop: 10 }} placeholder="What's the one thing we should improve? (optional)" value={comment} onChange={e => setComment(e.target.value)} />
                  <button className="hp-btn-primary" style={{ marginTop: 10, width: '100%' }} onClick={sendFeedback}>Send feedback</button>
                </>}
              </>}
            </section>
            <section className="hp-sos">
              <PhoneCall size={20} />
              <div><b>Medical emergency?</b><small>Don't wait for a reply here. Call 112 or go to the nearest hospital.</small></div>
              <a href="tel:112">Call 112</a>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}

const CSS = `
.hp-page{max-width:1180px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:${FONT}}
.hp-page *{box-sizing:border-box}
.hp-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(260px,.8fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:18px}
.hp-hero-text{padding:30px 32px}
.hp-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.hp-hero h1{font-size:34px;letter-spacing:-.9px;margin:14px 0 6px;color:#fff;font-weight:850;font-family:${FONT}}
.hp-hero p{font-size:14.5px;line-height:1.6;color:#E4DDFF;margin:0 0 20px;max-width:470px}
.hp-hero-actions{display:flex;gap:10px;flex-wrap:wrap}
.hp-btn-white{display:inline-flex;align-items:center;gap:8px;border:0;background:#fff;color:#5B21B6;font:800 14px ${FONT};padding:12px 18px;border-radius:13px;cursor:pointer;box-shadow:0 10px 22px rgba(20,14,70,.2)}
.hp-btn-glass{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.25);color:#fff;font:700 14px ${FONT};padding:12px 16px;border-radius:13px;text-decoration:none}
.hp-hero-photo{min-height:270px}
.hp-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.hp-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.hp-photo-chip span{width:8px;height:8px;border-radius:50%;background:#22C55E;box-shadow:0 0 0 4px rgba(34,197,94,.2)}
.hp-promises{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:22px}
.hp-promises>div{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #ECE8F7;border-radius:18px;padding:14px 16px;box-shadow:0 6px 18px rgba(40,30,110,.05)}
.hp-promises span{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;flex-shrink:0}
.hp-promises b{display:block;font-size:14px;color:#1B1446}.hp-promises small{display:block;font-size:12px;color:#8A87A8;margin-top:2px}
.hp-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(280px,.85fr);gap:18px;align-items:start}
.hp-main,.hp-side{display:flex;flex-direction:column;gap:18px;min-width:0}
.hp-card{background:#fff;border:1px solid #ECE8F7;border-radius:24px;padding:22px;box-shadow:0 10px 28px rgba(40,30,110,.06)}
.hp-card-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
.hp-kicker{font-size:11px;letter-spacing:1.3px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.hp-page h2{font-size:19px;margin:3px 0 0;color:#1B1446;letter-spacing:-.3px;line-height:1.35;font-family:${FONT}}
.hp-x{width:34px;height:34px;border-radius:10px;border:1px solid #ECE8F7;background:#fff;color:#5B5880;display:grid;place-items:center;cursor:pointer}
.hp-label{font-size:12.5px;font-weight:700;color:#5B5880;margin-bottom:7px}
.hp-cats{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:14px}
.hp-cats button{border:1.5px solid #E6E1F4;background:#fff;color:#4A4870;font:600 13px ${FONT};padding:8px 13px;border-radius:999px;cursor:pointer}
.hp-cats button.on{background:linear-gradient(120deg,#7C3AED,#5B3BEA);border-color:transparent;color:#fff}
.hp-page input:focus,.hp-page textarea:focus,.hp-page select:focus{border-color:#8B5CF6!important;background:#fff!important;box-shadow:0 0 0 4px rgba(139,92,246,.13)}
.hp-err{color:#B91C1C;background:#FEF2F2;border-radius:11px;padding:9px 12px;font-size:13px;margin-top:10px}
.hp-actions{display:flex;gap:8px;margin-top:14px;justify-content:flex-end}
.hp-btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:0;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;font:800 14px ${FONT};padding:11px 20px;border-radius:12px;cursor:pointer;box-shadow:0 8px 18px rgba(91,59,234,.28)}
.hp-btn-primary.sm{padding:8px 13px;font-size:13px}
.hp-btn-primary:disabled{background:#E7E3F2;color:#A29FBD;box-shadow:none;cursor:not-allowed}
.hp-btn-ghost{border:1.5px solid #E4DFF3;background:#fff;color:#4A4870;font:700 14px ${FONT};padding:11px 18px;border-radius:12px;cursor:pointer}
.hp-row{width:100%;display:flex;align-items:center;gap:12px;padding:13px 4px;border:0;border-top:1px solid #F1EEF9;background:none;cursor:pointer;text-align:left;font-family:${FONT}}
.hp-row:first-of-type{border-top:0}
.hp-row:hover .hp-row-text b{color:#5B21B6}
.hp-row-icon{width:40px;height:40px;border-radius:13px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;flex-shrink:0}
.hp-row-text{flex:1;min-width:0}
.hp-row-text b{display:block;font-size:14.5px;color:#1B1446;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hp-row-text small{display:block;font-size:12.5px;color:#8A87A8;margin-top:2px}
.hp-row-text em{font-style:normal;color:#DB2777;font-weight:700}
.hp-chev{color:#B5AFD0;flex-shrink:0}
.hp-empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:26px 10px;text-align:center}
.hp-empty span{width:52px;height:52px;border-radius:16px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:4px}
.hp-empty b{font-size:15px}.hp-empty small{font-size:13px;color:#8A87A8}
.hp-nps{display:grid;grid-template-columns:repeat(11,minmax(0,1fr));gap:4px;margin-top:14px}
.hp-nps button{height:36px;border-radius:9px;border:1.5px solid #E6E1F4;background:#fff;color:#4A4870;font:700 13px ${FONT};cursor:pointer;padding:0}
.hp-nps button:hover{border-color:#B9A6F5}
.hp-nps button.on{background:linear-gradient(120deg,#7C3AED,#4F46E5);border-color:transparent;color:#fff}
.hp-nps-scale{display:flex;justify-content:space-between;font-size:11.5px;color:#8A87A8;margin-top:6px}
.hp-thanks{display:flex;align-items:center;gap:8px;margin-top:12px;color:#166534;background:#F0FDF4;padding:11px 13px;border-radius:12px;font-size:14px;font-weight:600}
.hp-sos{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#FEF2F2;border:1px solid #FECACA;color:#991B1B;border-radius:20px;padding:16px 18px}
.hp-sos>div{flex:1;min-width:160px}.hp-sos b{display:block;font-size:14.5px}.hp-sos small{display:block;font-size:12.5px;color:#B45454;margin-top:2px;line-height:1.45}
.hp-sos a{background:#DC2626;color:#fff;text-decoration:none;font-weight:800;font-size:13.5px;padding:9px 14px;border-radius:11px}
@media(max-width:920px){.hp-hero{grid-template-columns:1fr}.hp-hero-photo{min-height:190px;order:-1}.hp-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}.hp-grid{grid-template-columns:1fr}.hp-promises{grid-template-columns:1fr}}
@media(max-width:600px){.hp-hero-text{padding:22px 18px}.hp-hero h1{font-size:27px}.hp-card{padding:17px 15px}.hp-nps{grid-template-columns:repeat(6,minmax(0,1fr))}.hp-row .hp-chev{display:none}}
`;
