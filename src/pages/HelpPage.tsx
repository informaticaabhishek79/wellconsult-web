import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus, ChevronLeft, Send } from 'lucide-react';
import { api } from '../api';
import { useT } from '../i18n';

const card: any = { background: '#fff', border: '1px solid #E6ECF5', borderRadius: 18, padding: 18, boxShadow: '0 2px 12px rgba(30,64,120,.05)' };
const inp: any = { padding: '10px 12px', borderRadius: 10, border: '1.5px solid var(--border)', fontSize: 14, fontFamily: 'var(--font-body)', boxSizing: 'border-box', width: '100%' };
export const STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  open: { label: 'Open', bg: '#FFFBEB', fg: '#92400E' }, in_progress: { label: 'In progress', bg: '#EFF6FF', fg: '#1D4ED8' },
  waiting_on_user: { label: 'Waiting for you', bg: '#FDF2F8', fg: '#BE185D' }, resolved: { label: 'Resolved', bg: '#F0FDF4', fg: '#166534' },
  closed: { label: 'Closed', bg: '#F1F5F9', fg: '#475569' },
};
export const Pill = ({ s }: { s: string }) => <span style={{ padding: '3px 9px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: STATUS[s]?.bg, color: STATUS[s]?.fg }}>{STATUS[s]?.label || s}</span>;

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
  if (!c) return <div style={card}>Loading…</div>;
  return (
    <div style={card}>
      <button onClick={onBack} style={{ display: 'flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', color: 'var(--primary)', fontWeight: 700, cursor: 'pointer', padding: 0, marginBottom: 10 }}><ChevronLeft size={16} /> Back</button>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#0F1F4B' }}>{c.subject}</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Ref {c.ref} · {c.category_label}{admin ? ` · ${c.user_name} (${c.role})` : ''} · {new Date(c.created_at).toLocaleString('en-IN')}</div>
        </div>
        <Pill s={c.status} />
      </div>
      <div style={{ margin: '14px 0', padding: '12px 14px', borderRadius: 12, background: '#F8FAFC', fontSize: 14, whiteSpace: 'pre-wrap', color: '#334155' }}>{c.description}</div>
      {c.messages.map((m: any) => (
        <div key={m.id} style={{ display: 'flex', justifyContent: m.author_role === 'admin' ? 'flex-start' : 'flex-end', marginBottom: 8 }}>
          <div style={{ maxWidth: '80%', padding: '10px 12px', borderRadius: 12, background: m.author_role === 'admin' ? '#ECFDF5' : '#EFF6FF', fontSize: 14, whiteSpace: 'pre-wrap' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>{m.author_role === 'admin' ? 'Deemona support' : m.author_name} · {new Date(m.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
            {m.body}
          </div>
        </div>
      ))}
      {c.status !== 'closed' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <textarea rows={2} style={{ ...inp, resize: 'vertical' }} value={body} onChange={e => setBody(e.target.value)} placeholder={admin ? 'Reply to the user (they get a notification and email)' : 'Add more details or reply'} />
          <button disabled={!body.trim()} onClick={send} aria-label={t('Reply')} style={{ padding: '0 14px', borderRadius: 10, border: 'none', background: body.trim() ? 'var(--primary)' : 'var(--border)', color: '#fff', cursor: 'pointer' }}><Send size={16} /></button>
        </div>
      )}
      {admin ? (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
          {['in_progress', 'waiting_on_user', 'resolved', 'closed'].map(s => <button key={s} disabled={c.status === s} onClick={() => setStatus(s)} style={{ padding: '7px 12px', borderRadius: 9, border: '1px solid var(--border)', background: c.status === s ? STATUS[s].bg : '#fff', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}>Mark {STATUS[s].label.toLowerCase()}</button>)}
        </div>
      ) : c.status === 'resolved' ? (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: '#F0FDF4' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#166534', marginBottom: 6 }}>Is this sorted? Rate how we handled it.</div>
          <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>{[1, 2, 3, 4, 5].map(n => <button key={n} onClick={() => setRating(n)} style={{ fontSize: 22, border: 'none', background: 'none', cursor: 'pointer', color: n <= rating ? '#F59E0B' : '#CBD5E1' }}>★</button>)}</div>
          <button onClick={() => close()} style={{ padding: '8px 14px', borderRadius: 9, border: 'none', background: '#16A34A', color: '#fff', fontWeight: 700, cursor: 'pointer', marginRight: 6 }}>Yes, close it</button>
          <button onClick={() => close(true)} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #FCA5A5', background: '#fff', color: '#B91C1C', fontWeight: 700, cursor: 'pointer' }}>No, reopen</button>
        </div>
      ) : null}
      {c.rating && <div style={{ marginTop: 10, fontSize: 13, color: 'var(--text-muted)' }}>Rated {'★'.repeat(c.rating)}</div>}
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

  return (
    <div className="page-bg dd-help" style={{ padding: '28px 24px', fontFamily: 'var(--font-body)' }}>
      
<style>{`
.dd-help{--primary:#6D4AE8;--primary-light:#F1EDFF;--primary-dark:#4C3BB0;min-height:100%;padding:32px 24px!important;background:radial-gradient(ellipse at 90% 0%,#e6e4ff 0,transparent 32%),linear-gradient(135deg,#f5f6ff,#f8faff 60%,#f1f5ff)!important;color:#18234b}
.dd-help>div{max-width:900px!important}
.dd-help h1{font-size:clamp(28px,4vw,38px)!important;letter-spacing:-1.2px!important;color:#11183e!important;margin-bottom:8px!important}
.dd-help h1:before{content:"";display:inline-block;width:9px;height:30px;border-radius:8px;background:linear-gradient(180deg,#9b7cff,#4169ef);margin-right:12px;vertical-align:-4px}
.dd-help>div>div:nth-child(2){color:#667094!important;line-height:1.7!important;margin-bottom:24px!important}
.dd-help button{transition:transform .18s ease,box-shadow .18s ease!important}
.dd-help button:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 7px 18px #5364bb20}
.dd-help>div>div[style*="background: rgb(255, 255, 255)"],.dd-help>div>div>div[style*="background: rgb(255, 255, 255)"]{border:1px solid #e4e7fa!important;border-radius:22px!important;box-shadow:0 14px 40px rgba(45,53,120,.07)!important}
.dd-help input,.dd-help textarea,.dd-help select{border:1px solid #dce1f4!important;border-radius:13px!important;background:#fbfcff!important;padding:12px 14px!important;outline:none!important}
.dd-help input:focus,.dd-help textarea:focus,.dd-help select:focus{border-color:#7965ed!important;box-shadow:0 0 0 3px #7965ed20!important}
.dd-help [style*="border-top: 1px solid"]{border-color:#edf0fa!important}
.dd-help [style*="background: rgb(248, 250, 252)"]{background:#f3f4ff!important;border:1px solid #e7e8fb!important;border-radius:16px!important}
.dd-help [style*="background: rgb(236, 253, 245)"]{background:#f0edff!important;border:1px solid #e2dcff!important}
@media(max-width:640px){.dd-help{padding:22px 14px!important}.dd-help textarea{min-width:0}}
`}</style>

      <div style={{ maxWidth: 820, margin: '0 auto' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 800, color: '#0F1F4B', margin: 0 }}>{t('Help & complaints')}</h1>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>Tell us about any problem with a payment, a doctor, a prescription or the app. We reply within 24 hours and aim to resolve every complaint within 15 days. For a medical emergency call <a href="tel:112">112</a>.</div>

        {open ? <ComplaintThread id={open} onBack={() => setOpen(null)} /> : <>
          {form ? (
            <div style={{ ...card, marginBottom: 16 }}>
              <div style={{ fontWeight: 800, color: '#0F1F4B', marginBottom: 10 }}>{t('Raise a complaint')}</div>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('What is it about?')}</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '4px 0 10px' }}>
                {Object.entries(cats || {}).map(([k, l]: any) => <button key={k} onClick={() => setForm({ ...form, category: k })} style={{ padding: '7px 12px', borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer', border: `1.5px solid ${form.category === k ? 'var(--primary)' : 'var(--border)'}`, background: form.category === k ? 'var(--primary-light)' : '#fff', color: form.category === k ? 'var(--primary)' : 'var(--text-secondary)' }}>{l}</button>)}
              </div>
              {(appts || []).length > 0 && <select style={{ ...inp, marginBottom: 10 }} value={form.appointment_id || ''} onChange={e => setForm({ ...form, appointment_id: e.target.value || undefined })}>
                <option value="">Not about a specific appointment</option>
                {(appts || []).slice(0, 30).map((a: any) => <option key={a.id} value={a.id}>{String(a.appt_date).slice(0, 10)} · {a.doctor_name || a.patient_name} · {a.consult_type}</option>)}
              </select>}
              <input style={{ ...inp, marginBottom: 10 }} placeholder={t('Title')} value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} />
              <textarea rows={5} style={{ ...inp, resize: 'vertical' }} placeholder={t('What happened?')} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              {err && <div style={{ color: 'var(--error)', fontSize: 13, marginTop: 8 }}>{err}</div>}
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button onClick={() => setForm(null)} style={{ padding: '10px 16px', borderRadius: 10, border: '1px solid var(--border)', background: '#fff', cursor: 'pointer' }}>{t('Cancel')}</button>
                <button disabled={!form.category} onClick={submit} style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: form.category ? 'var(--primary)' : 'var(--border)', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>{t('Submit')}</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setForm({ category: '', subject: '', description: '' })} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 18px', borderRadius: 12, border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 800, cursor: 'pointer', marginBottom: 16 }}><MessageSquarePlus size={18} /> {t('Raise a complaint')}</button>
          )}

          <div style={{ ...card, marginBottom: 16 }}>
            <div style={{ fontWeight: 800, color: '#0F1F4B', marginBottom: 8 }}>{t('My complaints')}</div>
            {!list?.length && <div style={{ fontSize: 14, color: 'var(--text-muted)' }}>None so far.</div>}
            {(list || []).map(c => (
              <div key={c.id} onClick={() => setOpen(c.id)} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 0', borderTop: '1px solid #F1F5F9', cursor: 'pointer' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: '#0F1F4B' }}>{c.subject}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Ref {c.ref} · {new Date(c.updated_at).toLocaleDateString('en-IN')}{c.last_author === 'admin' && c.status !== 'closed' ? ' · new reply' : ''}</div>
                </div>
                <Pill s={c.status} />
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={{ fontWeight: 800, color: '#0F1F4B', marginBottom: 8 }}>{t('How likely are you to recommend Deemona Doctors to a friend?')}</div>
            {sent ? <div style={{ color: '#166534', fontSize: 14 }}>Thank you for the feedback!</div> : <>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                {Array.from({ length: 11 }, (_, n) => <button key={n} onClick={() => setScore(n)} style={{ width: 36, height: 36, borderRadius: 9, border: `1.5px solid ${score === n ? 'var(--primary)' : 'var(--border)'}`, background: score === n ? 'var(--primary)' : '#fff', color: score === n ? '#fff' : 'var(--text-secondary)', fontWeight: 700, cursor: 'pointer' }}>{n}</button>)}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-muted)', maxWidth: 440, marginBottom: 8 }}><span>Not likely</span><span>Very likely</span></div>
              {score != null && <>
                <textarea rows={2} style={{ ...inp, resize: 'vertical' }} placeholder="What's the one thing we should improve? (optional)" value={comment} onChange={e => setComment(e.target.value)} />
                <button onClick={sendFeedback} style={{ marginTop: 8, padding: '9px 16px', borderRadius: 10, border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Send feedback</button>
              </>}
            </>}
          </div>
        </>}
      </div>
    </div>
  );
}
