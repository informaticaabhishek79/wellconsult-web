import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Megaphone, Users, UserPlus, TrendingUp, Plus, FileText, HelpCircle, Image, Eye, EyeOff, Trash2, Pencil, Bell, Mail, MessageSquare, Smartphone, Send, CheckCircle2, XCircle, ShieldCheck, UserCog, Lock, KeyRound } from 'lucide-react';
import { api } from '../../api';
import AgentManagementAdmin from '../AgentManagementAdmin';
import { useGet, Kpis, Card, Tabs, Table, Pill, Notice, Modal, Field, Avatar, BarList, date, dateTime, num, errText, Empty, inr } from './ui';
import type { Nav } from './types';

/* ── Marketing & referrals ── */
export function Marketing() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'overview' | 'agents'>('overview');
  const { data } = useGet(['adm-mkt'], '/admin/console/marketing');
  const [form, setForm] = useState<any>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const agents = (data?.agents || []).reduce((a: number, r: any) => a + r.n, 0);
  const activeAgents = (data?.agents || []).find((r: any) => r.status === 'active')?.n || 0;
  const signups = (data?.campaigns || []).reduce((a: number, c: any) => a + c.signups, 0);
  const conv = (data?.campaigns || []).reduce((a: number, c: any) => a + c.converted, 0);

  const create = async () => {
    setMsg(null);
    try { await api.post('/admin/console/marketing/campaigns', form); setForm(null); setMsg({ ok: true, text: 'Campaign created. Share the code — new sign-ups using it are counted here.' }); qc.invalidateQueries({ queryKey: ['adm-mkt'] }); }
    catch (e) { setMsg({ ok: false, text: errText(e) }); }
  };
  const setStatus = async (id: number, status: string) => { await api.patch(`/admin/console/marketing/campaigns/${id}`, { status }).catch(() => {}); qc.invalidateQueries({ queryKey: ['adm-mkt'] }); };

  return (
    <>
      <Kpis items={[
        { label: 'Marketing agents', value: num(agents), Icon: Users, color: '#2F6FED', sub: `${activeAgents} active`, onClick: () => setTab('agents') },
        { label: 'Agent referrals', value: num(data?.referrals?.referrals), Icon: UserPlus, color: '#14B8A6', sub: `${num(data?.referrals?.referrals_30d)} in 30 days` },
        { label: 'Campaign sign-ups', value: num(signups), Icon: Megaphone, color: '#F97316' },
        { label: 'Converted to consultations', value: num(conv), Icon: TrendingUp, color: '#16A34A', sub: signups ? `${Math.round((conv / signups) * 100)}% conversion` : undefined },
      ]} />
      <Tabs value={tab} onChange={setTab} items={[{ id: 'overview', label: 'Campaigns & referrals' }, { id: 'agents', label: 'Agents, commissions & violations' }]} />
      <div style={{ marginTop: 14 }}>
        {tab === 'agents' ? <div className="ad-tabpage"><AgentManagementAdmin /></div> : <>
          {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}
          <Card title="Campaigns" right={<button className="ad-btn primary sm" onClick={() => setForm({ name: '', code: '', channel: '', budget_rupees: '', start_date: '', end_date: '' })}><Plus size={14} /> New campaign</button>}>
            <Table rows={data?.campaigns} empty="No campaigns yet. Create one and share its code in ads, posters or WhatsApp." cols={[
              ['Campaign', (c: any) => <span><b>{c.name}</b><small className="ad-sub">{c.channel || '—'}{c.start_date ? ` · ${date(c.start_date)}–${c.end_date ? date(c.end_date) : 'ongoing'}` : ''}</small></span>],
              ['Code', (c: any) => <code className="ad-code">{c.code}</code>], ['Budget', (c: any) => c.budget_paise ? inr(c.budget_paise / 100) : '—', 'r'],
              ['Sign-ups', (c: any) => num(c.signups), 'r'], ['Converted', (c: any) => <span>{num(c.converted)}{c.signups ? <small className="ad-sub">{Math.round((c.converted / c.signups) * 100)}%</small> : null}</span>, 'r'],
              ['Cost / sign-up', (c: any) => c.signups && c.budget_paise ? inr(c.budget_paise / 100 / c.signups) : '—', 'r'],
              ['Status', (c: any) => <select className="ad-in sm" value={c.status} onChange={e => setStatus(c.id, e.target.value)}><option value="active">Active</option><option value="paused">Paused</option><option value="ended">Ended</option></select>],
            ]} />
            <div className="ad-mini-note">New users are counted when they sign up with <code className="ad-code">?ref=CODE</code> (campaign or agent code). Agent codes also create a referral for that agent.</div>
          </Card>
          <section className="ad-row3" style={{ marginTop: 18 }}>
            <Card title="Top agents">
              <Table rows={data?.top_agents} empty="No agents yet." cols={[['Agent', (a: any) => <span><b>{a.full_name}</b><small className="ad-sub">{a.agent_code} · {a.city || '—'}</small></span>], ['Referrals', (a: any) => num(a.referrals), 'r'], ['Converted', (a: any) => num(a.converted), 'r'], ['Status', (a: any) => <Pill v={a.profile_status} />]]} />
            </Card>
            <Card title="Where new patients come from" right={<span className="ad-pill">90 days</span>}>
              {data?.sources?.length ? <BarList rows={data.sources.map((s: any, i: number) => ({ label: s.source === 'direct' ? 'Direct / organic' : s.source, v: s.n, c: ['#2F6FED', '#14B8A6', '#F97316', '#8B5CF6', '#E11D48'][i % 5] }))} /> : <Empty>No sign-ups yet.</Empty>}
            </Card>
          </section>
        </>}
      </div>
      {form && (
        <Modal title="New campaign" onClose={() => setForm(null)}>
          <div className="ad-g2">
            <Field label="Name"><input className="ad-in" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Diwali health check" /></Field>
            <Field label="Code" hint="Letters and numbers; people sign up with it."><input className="ad-in" value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="DIWALI26" /></Field>
            <Field label="Channel"><input className="ad-in" value={form.channel} onChange={e => setForm({ ...form, channel: e.target.value })} placeholder="Instagram, posters, WhatsApp…" /></Field>
            <Field label="Budget (₹)"><input className="ad-in" type="number" value={form.budget_rupees} onChange={e => setForm({ ...form, budget_rupees: e.target.value })} /></Field>
            <Field label="Starts"><input className="ad-in" type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} /></Field>
            <Field label="Ends"><input className="ad-in" type="date" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} /></Field>
          </div>
          {msg && !msg.ok && <Notice tone="red">{msg.text}</Notice>}
          <div className="ad-row-btns"><button className="ad-btn" onClick={() => setForm(null)}>Cancel</button><button className="ad-btn primary" onClick={create}>Create campaign</button></div>
        </Modal>
      )}
    </>
  );
}

/* ── Content management ── */
const KIND_META: Record<string, { label: string; Icon: any }> = { article: { label: 'Medical articles', Icon: FileText }, faq: { label: 'FAQs', Icon: HelpCircle }, banner: { label: 'Banners', Icon: Image } };
export function Content({ me }: Nav) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<'article' | 'faq' | 'banner'>('article');
  const { data } = useGet(['adm-content'], '/admin/console/content');
  const [edit, setEdit] = useState<any>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const rows = (data || []).filter((c: any) => c.kind === kind);
  const canPublishArticles = ['clinical', 'super_admin'].includes(me.staff_role);
  const refresh = () => qc.invalidateQueries({ queryKey: ['adm-content'] });
  const run = async (fn: () => Promise<any>, ok: string) => { setMsg(null); try { await fn(); setMsg({ ok: true, text: ok }); refresh(); } catch (e) { setMsg({ ok: false, text: errText(e) }); } };
  const save = () => run(async () => {
    const body = { ...edit }; delete body.id;
    if (edit.id) await api.patch(`/admin/console/content/${edit.id}`, body); else await api.post('/admin/console/content', { ...body, kind });
    setEdit(null);
  }, 'Saved.');

  return (
    <>
      <Tabs value={kind} onChange={setKind} items={Object.entries(KIND_META).map(([k, v]) => ({ id: k as any, label: <><v.Icon size={14} /> {v.label}</>, count: (data || []).filter((c: any) => c.kind === k).length }))} />
      <div style={{ marginTop: 14 }}>
        {kind === 'article' && <Notice tone="blue"><ShieldCheck size={14} /> Medical articles go live only after the clinical safety team publishes them.{!canPublishArticles && ' You can draft them; a clinician will review and publish.'}</Notice>}
        {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}
        <Card title={KIND_META[kind].label} right={<button className="ad-btn primary sm" onClick={() => setEdit({ title: '', body: '', image_url: '', link_url: '', audience: 'all', tags: '', sort_order: 0 })}><Plus size={14} /> New</button>}>
          <Table rows={data ? rows : undefined} empty={`No ${KIND_META[kind].label.toLowerCase()} yet.`} cols={[
            ['Title', (c: any) => <span><b>{c.title}</b><small className="ad-sub">{c.tags || (c.body || '').slice(0, 80)}</small></span>],
            ['For', (c: any) => <span style={{ textTransform: 'capitalize' }}>{c.audience}</span>],
            ['Status', (c: any) => <Pill v={c.is_published ? 'published' : 'draft'}>{c.is_published ? 'Live' : 'Draft'}</Pill>],
            ['Reviewed', (c: any) => c.reviewed_by_name ? <small>{c.reviewed_by_name}<span className="ad-sub">{date(c.reviewed_at)}</span></small> : <span className="ad-muted">—</span>],
            ['Updated', (c: any) => date(c.updated_at)],
            ['', (c: any) => <span className="ad-actions">
              <button title="Edit" onClick={() => setEdit({ id: c.id, title: c.title, body: c.body || '', image_url: c.image_url || '', link_url: c.link_url || '', audience: c.audience, tags: c.tags || '', sort_order: c.sort_order })}><Pencil size={14} /></button>
              {(kind !== 'article' || canPublishArticles) && <button title={c.is_published ? 'Unpublish' : 'Publish'} onClick={() => run(() => api.patch(`/admin/console/content/${c.id}`, { is_published: !c.is_published }), c.is_published ? 'Unpublished.' : 'Published — it is live in the apps.')}>{c.is_published ? <EyeOff size={14} /> : <Eye size={14} />}</button>}
              <button title="Delete" className="danger" onClick={() => { if (window.confirm(`Delete “${c.title}”?`)) run(() => api.delete(`/admin/console/content/${c.id}`), 'Deleted.'); }}><Trash2 size={14} /></button>
            </span>],
          ]} />
          <div className="ad-mini-note">Published items are served to the apps from <code className="ad-code">/content?kind={kind}</code>.</div>
        </Card>
      </div>
      {edit && (
        <Modal wide title={`${edit.id ? 'Edit' : 'New'} ${kind === 'faq' ? 'FAQ' : kind}`} onClose={() => setEdit(null)}>
          <Field label={kind === 'faq' ? 'Question' : 'Title'}><input className="ad-in" value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} /></Field>
          <Field label={kind === 'faq' ? 'Answer' : kind === 'banner' ? 'Short text' : 'Article'}><textarea className="ad-in" rows={kind === 'article' ? 12 : 4} value={edit.body} onChange={e => setEdit({ ...edit, body: e.target.value })} /></Field>
          <div className="ad-g2">
            {kind !== 'faq' && <Field label="Image URL"><input className="ad-in" value={edit.image_url} onChange={e => setEdit({ ...edit, image_url: e.target.value })} placeholder="https://images.pexels.com/…" /></Field>}
            {kind === 'banner' && <Field label="Link (where the banner opens)"><input className="ad-in" value={edit.link_url} onChange={e => setEdit({ ...edit, link_url: e.target.value })} placeholder="/online or https://…" /></Field>}
            <Field label="Show to"><select className="ad-in" value={edit.audience} onChange={e => setEdit({ ...edit, audience: e.target.value })}><option value="all">Everyone</option><option value="patients">Patients</option><option value="doctors">Doctors</option></select></Field>
            <Field label="Tags"><input className="ad-in" value={edit.tags} onChange={e => setEdit({ ...edit, tags: e.target.value })} placeholder="diabetes, nutrition" /></Field>
            <Field label="Order"><input className="ad-in" type="number" value={edit.sort_order} onChange={e => setEdit({ ...edit, sort_order: e.target.value })} /></Field>
          </div>
          {edit.image_url && kind !== 'faq' && <img src={edit.image_url} alt="" className="ad-preview-img" onError={e => (e.currentTarget.style.display = 'none')} />}
          <div className="ad-row-btns"><button className="ad-btn" onClick={() => setEdit(null)}>Cancel</button><button className="ad-btn primary" onClick={save}>Save draft</button></div>
        </Modal>
      )}
    </>
  );
}

/* ── Notification centre ── */
const CH_ICON: Record<string, any> = { inapp: Bell, push: Smartphone, email: Mail, sms: MessageSquare, whatsapp: MessageSquare };
const AUD_LABEL: Record<string, string> = { all: 'Everyone (patients, doctors, agents)', patients: 'All patients', doctors: 'All doctors', agents: 'Marketing agents', subscribers: 'Gold & Diamond members' };
export function Notifications() {
  const qc = useQueryClient();
  const { data } = useGet(['adm-notif'], '/admin/console/notifications', { refetch: 20_000 });
  const [f, setF] = useState({ audience: 'patients', channels: ['inapp', 'push'] as string[], title: '', body: '' });
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const ch = data?.channels || {};
  const toggle = (c: string) => setF({ ...f, channels: f.channels.includes(c) ? f.channels.filter(x => x !== c) : [...f.channels, c] });
  const send = async (test: boolean) => {
    setMsg(null); setConfirm(false);
    try {
      const { data: r } = await api.post('/admin/console/notifications/broadcast', { ...f, test });
      setMsg({ ok: true, text: test ? 'Test sent to you.' : `Sending to ${r.data.recipients} people. Results appear in the history below.` });
      if (!test) setF({ ...f, title: '', body: '' });
      qc.invalidateQueries({ queryKey: ['adm-notif'] });
    } catch (e) { setMsg({ ok: false, text: errText(e) }); }
  };
  const count = data?.audiences?.[f.audience];
  return (
    <>
      <div className="ad-channels">
        {Object.entries(ch).map(([k, v]: any) => { const I = CH_ICON[k] || Bell; return (
          <div key={k} className={v.ok ? 'ok' : 'off'}><span><I size={16} /></span><div><b>{v.label}</b><small>{v.ok ? 'Ready' : v.note}</small></div>{v.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}</div>); })}
      </div>
      <section className="ad-row2">
        <Card title="Compose a broadcast">
          <Field label="Send to"><select className="ad-in" value={f.audience} onChange={e => setF({ ...f, audience: e.target.value })}>{Object.keys(AUD_LABEL).map(k => <option key={k} value={k}>{AUD_LABEL[k]} · {num(data?.audiences?.[k])}</option>)}</select></Field>
          <Field label="Channels">
            <div className="ad-checks">{Object.entries(ch).map(([k, v]: any) => <label key={k} className={!v.ok ? 'off' : ''}><input type="checkbox" disabled={!v.ok} checked={v.ok && f.channels.includes(k)} onChange={() => toggle(k)} /> {v.label}</label>)}</div>
          </Field>
          <Field label="Title"><input className="ad-in" maxLength={120} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="New: consult an Ayurveda doctor in 15 minutes" /></Field>
          <Field label="Message" hint={`${f.body.length}/1000${f.channels.includes('sms') ? ' · SMS is charged per 160 characters' : ''}`}><textarea className="ad-in" rows={4} maxLength={1000} value={f.body} onChange={e => setF({ ...f, body: e.target.value })} /></Field>
          {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}
          <div className="ad-row-btns">
            <button className="ad-btn" disabled={!f.title || !f.body || !f.channels.length} onClick={() => send(true)}>Send test to me</button>
            <button className="ad-btn primary" disabled={!f.title || !f.body || !f.channels.length} onClick={() => setConfirm(true)}><Send size={14} /> Send to {num(count)} people</button>
          </div>
        </Card>
        <Card title="Preview">
          <div className="ad-phone"><div className="ad-notif"><Bell size={14} /><div><b>{f.title || 'Your title'}</b><p>{f.body || 'Your message appears here.'}</p><small>Deemona Doctors · now</small></div></div></div>
          <div className="ad-mini-note">{num(data?.sent_7d)} in-app notifications sent in the last 7 days (all types).</div>
        </Card>
      </section>
      <Card title="Broadcast history">
        <Table rows={data?.history} empty="No broadcasts yet." cols={[['Sent', (b: any) => dateTime(b.created_at)], ['Title', (b: any) => <span><b>{b.title}</b><small className="ad-sub">{b.body.slice(0, 90)}</small></span>],
          ['Audience', (b: any) => AUD_LABEL[b.audience]?.split(' (')[0] || b.audience], ['People', (b: any) => num(b.recipients), 'r'],
          ['Results', (b: any) => b.results ? <span className="ad-issue">{Object.entries(b.results).map(([c, r]: any) => <Pill key={c} tone={r.failed ? 'amber' : 'green'}>{c}: {r.sent}{r.failed ? ` · ${r.failed} failed` : ''}{r.skipped ? ` · ${r.skipped} skipped` : ''}</Pill>)}</span> : <Pill tone="blue">Sending…</Pill>],
          ['By', (b: any) => b.sent_by_name || '—']]} />
      </Card>
      {confirm && (
        <Modal title="Send this broadcast?" onClose={() => setConfirm(false)}>
          <p className="ad-p">This goes to <b>{num(count)} people</b> ({AUD_LABEL[f.audience]}) by <b>{f.channels.join(', ')}</b>. It can't be recalled.</p>
          <div className="ad-row-btns"><button className="ad-btn" onClick={() => setConfirm(false)}>Cancel</button><button className="ad-btn primary" onClick={() => send(false)}><Send size={14} /> Send now</button></div>
        </Modal>
      )}
    </>
  );
}

/* ── Staff & roles ── */
const ROLE_DESC: Record<string, string> = {
  super_admin: 'Everything, including staff, compliance and system settings.',
  support: 'Customer service: patients (account only), appointments, plans, support & finance tickets, notifications. No medical records.',
  clinical: 'Clinical safety: doctors & credentials, clinical tickets, quality, Veda safety, content review, medical records (with a recorded reason).',
  finance: 'Payments, refunds, doctor settlements, subscriptions, finance tickets and agent commissions.',
};
const MOD_LABEL: Record<string, string> = { dashboard: 'Dashboard', patients: 'Patients', doctors: 'Doctors', appointments: 'Appointments', payments: 'Payments', settlements: 'Settlements', subscriptions: 'Subscriptions', veda: 'Veda AI', clinical: 'Clinical quality', support: 'Support', marketing: 'Marketing', content: 'Content', notifications: 'Notifications', compliance: 'Compliance', system: 'System', staff: 'Staff', clinical_records: 'Medical records' };
export function Staff({ me }: Nav) {
  const qc = useQueryClient();
  const { data } = useGet(['adm-staff'], '/admin/console/staff');
  const [form, setForm] = useState<any>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = async (fn: () => Promise<any>, ok: string) => { setMsg(null); try { await fn(); setMsg({ ok: true, text: ok }); qc.invalidateQueries({ queryKey: ['adm-staff'] }); } catch (e) { setMsg({ ok: false, text: errText(e) }); } };
  const roles = data?.roles || [];
  return (
    <>
      <Notice tone="blue"><Lock size={14} /> Each staff type only sees its own modules. Customer-service staff can never open medical records; clinical staff must give a reason, which is recorded in Compliance.</Notice>
      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}
      <Card title="Staff accounts" right={<button className="ad-btn primary sm" onClick={() => setForm({ full_name: '', email: '', phone: '', staff_role: 'support', password: '' })}><Plus size={14} /> Add staff</button>}>
        <Table rows={data?.staff} empty="No staff yet." rowKey={(s: any) => s.id} cols={[
          ['Name', (s: any) => <span className="ad-person"><Avatar name={s.full_name} tone="#7C3AED" /><span><b>{s.full_name}{s.id === me.id ? ' (you)' : ''}</b><small>{s.email}</small></span></span>],
          ['Staff type', (s: any) => s.id === me.id ? <Pill v={s.staff_role}>{roles.find((r: any) => r.id === s.staff_role)?.label}</Pill>
            : <select className="ad-in sm" value={s.staff_role} onChange={e => run(() => api.patch(`/admin/console/staff/${s.id}`, { staff_role: e.target.value }), 'Access updated.')}>{roles.map((r: any) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>],
          ['Open tickets', (s: any) => num(s.open_tickets), 'r'],
          ['Last active', (s: any) => s.last_action_at ? dateTime(s.last_action_at) : <span className="ad-muted">Never</span>],
          ['Status', (s: any) => <Pill v={s.is_active === false ? 'inactive' : 'active'} />],
          ['', (s: any) => s.id !== me.id && <button className={`ad-btn sm ${s.is_active === false ? '' : 'danger'}`} onClick={() => { if (s.is_active === false || window.confirm(`Remove access for ${s.full_name}? Their open tickets become unassigned.`)) run(() => api.patch(`/admin/console/staff/${s.id}`, { is_active: s.is_active === false }), s.is_active === false ? 'Access restored.' : 'Access removed.'); }}>{s.is_active === false ? 'Restore' : 'Remove access'}</button>],
        ]} />
      </Card>
      <h3 className="ad-sec">What each staff type can do</h3>
      <div className="ad-roles">
        {roles.map((r: any) => (
          <div key={r.id} className="ad-card">
            <div className="ad-card-h"><h3><UserCog size={16} /> {r.label}</h3><Pill v={r.id}>{(data?.staff || []).filter((s: any) => s.staff_role === r.id && s.is_active !== false).length} people</Pill></div>
            <p className="ad-p">{ROLE_DESC[r.id]}</p>
            <div className="ad-issue">{r.modules.map((m: string) => <Pill key={m} tone={m === 'clinical_records' ? 'pink' : 'gray'}>{MOD_LABEL[m] || m}</Pill>)}</div>
            <small className="ad-sub" style={{ marginTop: 8 }}>Ticket teams: {r.ticket_teams.join(', ')}</small>
          </div>
        ))}
      </div>
      {form && (
        <Modal title="Add a staff member" onClose={() => setForm(null)}>
          <div className="ad-g2">
            <Field label="Full name"><input className="ad-in" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></Field>
            <Field label="Work email"><input className="ad-in" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Phone (optional)"><input className="ad-in" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Staff type"><select className="ad-in" value={form.staff_role} onChange={e => setForm({ ...form, staff_role: e.target.value })}>{roles.map((r: any) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></Field>
          </div>
          <small className="ad-sub" style={{ margin: '-4px 0 10px' }}>{ROLE_DESC[form.staff_role]}</small>
          <Field label={<><KeyRound size={13} /> Temporary password</>} hint="At least 10 characters with upper and lower case letters and a number. Share it with them privately — never in a group chat."><input className="ad-in" type="password" autoComplete="new-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></Field>
          <div className="ad-row-btns"><button className="ad-btn" onClick={() => setForm(null)}>Cancel</button><button className="ad-btn primary" onClick={() => run(async () => { await api.post('/admin/console/staff', form); setForm(null); }, `${form.full_name} can now sign in.`)}>Create account</button></div>
        </Modal>
      )}
    </>
  );
}
