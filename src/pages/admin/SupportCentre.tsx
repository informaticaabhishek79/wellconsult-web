import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, UserCheck, User, Clock, Timer, Gauge, Search, Lock, Send, ShieldAlert, History, CalendarDays, Mail, Phone, ArrowUpRight, Star } from 'lucide-react';
import { api } from '../../api';
import { useGet, Kpis, Card, Tabs, Table, Pill, Modal, Field, Notice, ago, dateTime, date, num, errText, Avatar } from './ui';
import type { Nav } from './types';

const TEAM_ACCESS: Record<string, string[]> = { super_admin: ['support', 'clinical', 'finance'], support: ['support', 'finance'], clinical: ['clinical'], finance: ['finance'] };
const TEAM_LABEL: Record<string, string> = { support: 'Customer support', clinical: 'Clinical safety', finance: 'Finance' };
const STATUS_LABEL: Record<string, string> = { open: 'Open', in_progress: 'In progress', waiting_on_user: 'Waiting on patient', resolved: 'Resolved', closed: 'Closed' };
const ACTION_LABEL: Record<string, string> = {
  created: 'Ticket created', assigned: 'Assigned', unassigned: 'Unassigned', priority: 'Priority changed', status: 'Status changed', team: 'Moved to team',
  escalated: 'Escalated to clinical safety', internal_note: 'Internal note', staff_reply: 'Staff replied', user_reply: 'Patient replied', reopened: 'Reopened', closed_by_user: 'Closed by patient',
};

export default function SupportCentre({ me, go, can }: Nav) {
  const [status, setStatus] = useState('active');
  const [team, setTeam] = useState('');
  const [owner, setOwner] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [q, setQ] = useState('');
  const [qd, setQd] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { const t = setTimeout(() => setQd(q), 300); return () => clearTimeout(t); }, [q]);

  const params = { status, team: team || undefined, owner: owner || undefined, category: category || undefined, priority: priority || undefined, q: qd || undefined };
  const { data } = useGet(['adm-tickets', params], '/support/admin/complaints', { params, refetch: 45_000 });
  const { data: meta } = useGet(['adm-tk-meta'], '/support/admin/meta');
  const sm = data?.summary || {};
  const teams: string[] = data?.my_teams || me.ticket_teams || [];

  return (
    <>
      <Kpis items={[
        { label: 'Open tickets', value: num(sm.active), Icon: LifeBuoy, color: '#2F6FED', sub: <>{num(sm.unassigned)} unassigned</>, onClick: () => { setStatus('active'); setOwner('unassigned'); } },
        { label: 'Assigned to me', value: num(sm.mine), Icon: UserCheck, color: '#14B8A6', onClick: () => { setStatus('active'); setOwner('me'); } },
        { label: 'Past SLA', value: num((sm.ack_overdue || 0) + (sm.resolve_overdue || 0)), Icon: Clock, color: '#E11D48', sub: <>{num(sm.ack_overdue)} no reply · {num(sm.resolve_overdue)} unresolved</>, onClick: () => { setStatus('overdue'); setOwner(''); } },
        { label: 'SLA met (30 days)', value: sm.sla_met_pct != null ? `${sm.sla_met_pct}%` : '—', Icon: Gauge, color: '#F97316',
          sub: <>First reply {sm.avg_first_response_h != null ? `${sm.avg_first_response_h} h` : '—'} · resolve {sm.avg_resolve_h != null ? `${sm.avg_resolve_h} h` : '—'}{sm.avg_rating ? <> · <Star size={11} /> {sm.avg_rating}</> : null}</> },
      ]} />

      {teams.length < 3 && <Notice tone="blue"><Lock size={14} /> You see <b>{teams.map(t => TEAM_LABEL[t]).join(' & ')}</b> tickets. {!teams.includes('clinical') && 'Clinical tickets (prescriptions, consultation quality) are handled by the clinical safety team and stay private to them.'}</Notice>}

      <Card pad={false}>
        <div className="ad-filter">
          <Tabs value={status} onChange={setStatus} items={[
            { id: 'active', label: 'Active' }, { id: 'overdue', label: 'Past SLA' }, { id: 'open', label: 'New' }, { id: 'in_progress', label: 'In progress' },
            { id: 'waiting_on_user', label: 'Waiting on patient' }, { id: 'resolved', label: 'Resolved' }, { id: 'closed', label: 'Closed' }, { id: 'all', label: 'All' },
          ]} />
          <div className="ad-filter-row">
            <div className="ad-search sm"><Search size={15} /><input placeholder="Search ref, subject, patient…" value={q} onChange={e => setQ(e.target.value)} /></div>
            {teams.length > 1 && <select className="ad-in" value={team} onChange={e => setTeam(e.target.value)}><option value="">All my teams</option>{teams.map(t => <option key={t} value={t}>{TEAM_LABEL[t]}</option>)}</select>}
            <select className="ad-in" value={owner} onChange={e => setOwner(e.target.value)}><option value="">Any owner</option><option value="me">Assigned to me</option><option value="unassigned">Unassigned</option></select>
            <select className="ad-in" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{Object.entries(meta?.categories || {}).map(([k, v]: any) => <option key={k} value={k}>{v}</option>)}</select>
            <select className="ad-in" value={priority} onChange={e => setPriority(e.target.value)}><option value="">Any priority</option>{(meta?.priorities || []).map((p: string) => <option key={p} value={p} style={{ textTransform: 'capitalize' }}>{p}</option>)}</select>
          </div>
        </div>
        <Table rows={data?.complaints} onRow={(r: any) => setOpen(r.id)} rowKey={(r: any) => r.id} empty="No tickets match these filters." cols={[
          ['Ticket', (r: any) => <div className="ad-tk"><b>{r.subject}</b><small>{r.ref} · {meta?.categories?.[r.category] || r.category}{r.escalated ? ' · escalated' : ''}</small></div>],
          ['Patient', (r: any) => <div className="ad-tk"><b>{r.user_name}</b><small>{r.role === 'doctor' ? 'Doctor' : 'Patient'}{r.last_author === 'user' && !['resolved', 'closed'].includes(r.status) ? ' · awaiting reply' : ''}</small></div>],
          ['Team', (r: any) => <Pill v={r.team}>{({ support: 'Support', clinical: 'Clinical', finance: 'Finance' } as any)[r.team] || r.team}</Pill>],
          ['Priority', (r: any) => <Pill v={r.priority} />],
          ['Owner', (r: any) => r.owner_name ? <span className="ad-owner"><Avatar name={r.owner_name} size={24} />{r.owner_name.split(' ')[0]}</span> : <span className="ad-muted">Unassigned</span>],
          ['SLA', (r: any) => ['resolved', 'closed'].includes(r.status) ? <span className="ad-muted">{r.resolved_at && new Date(r.resolved_at) <= new Date(r.resolve_due_at) ? 'Met' : 'Missed'}</span>
            : <span className={r.ack_overdue || r.resolve_overdue ? 'ad-due late' : 'ad-due'}>{r.ack_overdue ? 'Reply overdue' : r.resolve_overdue ? 'Overdue' : !r.first_response_at ? `Reply ${ago(r.ack_due_at)}` : `Resolve ${ago(r.resolve_due_at)}`}</span>],
          ['Status', (r: any) => <Pill v={r.status}>{STATUS_LABEL[r.status]}</Pill>],
        ]} />
      </Card>

      {!!data?.by_category?.length && (
        <section className="ad-row3" style={{ marginTop: 18 }}>
          <Card title="Tickets by category" right={<span className="ad-pill">90 days</span>}>
            <div className="ad-catgrid">{data.by_category.map((c: any) => <button key={c.category} onClick={() => { setCategory(c.category); setStatus('all'); }}><b>{c.n}</b><small>{meta?.categories?.[c.category] || c.category}</small></button>)}</div>
          </Card>
          <Card title="Patient feedback" right={<span className="ad-pill">NPS · 90 days</span>}>
            <div className="ad-big" style={{ marginBottom: 10 }}><b>{data.feedback?.nps ?? '—'}</b><small>{num(data.feedback?.responses)} responses</small></div>
            <div className="ad-feedback">{(data.feedback?.comments || []).slice(0, 4).map((c: any, i: number) => <div key={i}><Pill tone={c.score >= 9 ? 'green' : c.score <= 6 ? 'red' : 'amber'}>{c.score}/10</Pill><p>{c.comment}</p></div>)}</div>
          </Card>
        </section>
      )}

      {open != null && <TicketDetail id={open} me={me} meta={meta} onClose={() => setOpen(null)} go={go} can={can} />}
    </>
  );
}

function TicketDetail({ id, me, meta, onClose, go, can }: { id: number; me: Nav['me']; meta: any; onClose: () => void; go: Nav['go']; can: Nav['can'] }) {
  const qc = useQueryClient();
  const { data: t, error } = useGet(['adm-ticket', id], `/support/admin/complaints/${id}`, { refetch: 30_000 });
  const { data: staff } = useGet(['adm-staff'], '/admin/console/staff');
  const [reply, setReply] = useState('');
  const [internal, setInternal] = useState(false);
  const [form, setForm] = useState<any>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (t) setForm({ owner_id: t.owner_id || '', priority: t.priority, team: t.team, status: t.status, resolution_code: t.resolution_code || '', resolution: t.resolution || '' }); }, [t?.updated_at, t?.id]);

  const refresh = () => { qc.invalidateQueries({ queryKey: ['adm-ticket', id] }); qc.invalidateQueries({ queryKey: ['adm-tickets'] }); qc.invalidateQueries({ queryKey: ['adm-tk-sum'] }); };
  const owners = useMemo(() => (staff?.staff || []).filter((s: any) => TEAM_ACCESS[s.staff_role || 'super_admin']?.includes(form?.team || t?.team)), [staff, form?.team, t?.team]);
  const resolving = form && ['resolved', 'closed'].includes(form.status) && form.status !== t?.status;

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const body: any = {};
      for (const k of ['priority', 'team', 'status', 'resolution_code', 'resolution']) if ((form[k] || '') !== (t[k] || '')) body[k] = form[k];
      if ((form.owner_id || '') !== (t.owner_id || '') && form.team === t.team) body.owner_id = form.owner_id || null;
      if (!Object.keys(body).length) { setMsg({ ok: true, text: 'Nothing to change.' }); return; }
      await api.patch(`/support/admin/complaints/${id}`, body);
      setMsg({ ok: true, text: body.team === 'clinical' ? 'Escalated to clinical safety.' : 'Ticket updated.' });
      refresh();
      if (body.team && !TEAM_ACCESS[me.staff_role]?.includes(body.team)) setTimeout(onClose, 900);
    } catch (e) { setMsg({ ok: false, text: errText(e) }); } finally { setBusy(false); }
  };
  const send = async () => {
    if (!reply.trim()) return;
    setBusy(true); setMsg(null);
    try { await api.post(`/support/complaints/${id}/messages`, { body: reply, internal }); setReply(''); refresh(); }
    catch (e) { setMsg({ ok: false, text: errText(e) }); } finally { setBusy(false); }
  };

  if (error) return <Modal title="Ticket" onClose={onClose}><Notice tone="red">{errText(error)}</Notice></Modal>;
  if (!t || !form) return <Modal title="Loading ticket…" onClose={onClose} wide><div className="ad-skel" style={{ height: 300 }} /></Modal>;
  const late = (d: any) => !['resolved', 'closed'].includes(t.status) && new Date(d) < new Date();

  return (
    <Modal wide onClose={onClose} title={<span className="ad-tk-title"><span>{t.subject}</span><small>{t.ref} · {t.category_label} · opened {dateTime(t.created_at)}</small></span>}>
      <div className="ad-tk-grid">
        <div className="ad-tk-main">
          <div className="ad-tk-pills"><Pill v={t.status}>{STATUS_LABEL[t.status]}</Pill><Pill v={t.priority} /><Pill v={t.team}>{TEAM_LABEL[t.team]}</Pill>{t.escalated && <Pill tone="pink"><ShieldAlert size={11} /> Escalated</Pill>}</div>
          <div className="ad-msg user"><div className="ad-msg-h"><b>{t.user?.full_name}</b><small>{dateTime(t.created_at)}</small></div><p>{t.description}</p></div>
          {t.messages.map((m: any) => (
            <div key={m.id} className={`ad-msg ${m.is_internal ? 'note' : m.author_role === 'admin' ? 'staff' : 'user'}`}>
              <div className="ad-msg-h"><b>{m.is_internal && <Lock size={12} />} {m.author_name}{m.is_internal ? ' · internal note' : m.author_role === 'admin' ? ' · staff' : ''}</b><small>{dateTime(m.created_at)}</small></div>
              <p>{m.body}</p>
            </div>
          ))}
          {t.status !== 'closed' && (
            <div className={`ad-compose ${internal ? 'note' : ''}`}>
              <textarea rows={3} value={reply} onChange={e => setReply(e.target.value)} placeholder={internal ? 'Internal note — only staff can see this…' : `Reply to ${t.user?.full_name?.split(' ')[0] || 'the patient'} (sent by email and in-app)…`} />
              <div className="ad-compose-b">
                <label className="ad-switch"><input type="checkbox" checked={internal} onChange={e => setInternal(e.target.checked)} /><i /> Internal note</label>
                <button className="ad-btn primary" disabled={busy || !reply.trim()} onClick={send}><Send size={14} /> {internal ? 'Add note' : 'Send reply'}</button>
              </div>
            </div>
          )}
          <div className="ad-hist">
            <h4><History size={15} /> Audit history</h4>
            {t.events.map((e: any) => (
              <div key={e.id}><i /><div><b>{ACTION_LABEL[e.action] || e.action}</b>{(e.from_value || e.to_value) && e.action !== 'internal_note' && <span> {e.from_value ? `${e.from_value.replace(/_/g, ' ')} → ` : ''}{e.to_value?.replace(/_/g, ' ')}</span>}{e.note && <em>“{e.note}”</em>}<small>{e.actor_name || e.actor_role} · {dateTime(e.created_at)}</small></div></div>
            ))}
          </div>
        </div>

        <aside className="ad-tk-side">
          <div className="ad-box">
            <h4>Ticket</h4>
            <Field label="Owner">
              <select className="ad-in" value={form.team !== t.team ? '' : form.owner_id} disabled={form.team !== t.team} onChange={e => setForm({ ...form, owner_id: e.target.value })}>
                <option value="">Unassigned</option>
                {owners.map((s: any) => <option key={s.id} value={s.id}>{s.full_name}{s.id === me.id ? ' (me)' : ''} · {s.open_tickets} open</option>)}
              </select>
            </Field>
            {!form.owner_id && form.team === t.team && me.id && owners.some((s: any) => s.id === me.id) && <button className="ad-link" onClick={() => setForm({ ...form, owner_id: me.id })}>Assign to me</button>}
            <Field label="Priority" hint={meta?.sla?.[form.priority]?.label}>
              <select className="ad-in" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>{(meta?.priorities || []).map((p: string) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</select>
            </Field>
            <Field label="Team" hint={form.team === 'clinical' && t.team !== 'clinical' ? 'Escalates to clinical safety — they take over and you lose access.' : undefined}>
              <select className="ad-in" value={form.team} onChange={e => setForm({ ...form, team: e.target.value })}>{['support', 'clinical', 'finance'].map(x => <option key={x} value={x}>{TEAM_LABEL[x]}</option>)}</select>
            </Field>
            <Field label="Status">
              <select className="ad-in" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </Field>
            {(resolving || ['resolved', 'closed'].includes(form.status) || form.resolution) && <>
              <Field label="Resolution type">
                <select className="ad-in" value={form.resolution_code} onChange={e => setForm({ ...form, resolution_code: e.target.value })}><option value="">Choose…</option>{Object.entries(meta?.resolution_codes || {}).map(([k, v]: any) => <option key={k} value={k}>{v}</option>)}</select>
              </Field>
              <Field label="What was done" hint={resolving ? 'Sent to the patient when you resolve.' : undefined}>
                <textarea className="ad-in" rows={3} value={form.resolution} onChange={e => setForm({ ...form, resolution: e.target.value })} placeholder="e.g. Refund of ₹499 issued on 28 Nov, reference RF123" />
              </Field>
            </>}
            {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}
            <button className="ad-btn primary full" disabled={busy} onClick={save}>Save changes</button>
          </div>

          <div className="ad-box">
            <h4><Timer size={14} /> SLA · {meta?.sla?.[t.priority]?.label}</h4>
            <div className="ad-kv"><span>First reply due</span><b className={!t.first_response_at && late(t.ack_due_at) ? 'late' : ''}>{t.first_response_at ? `Replied ${ago(t.first_response_at)}` : ago(t.ack_due_at)}</b></div>
            <div className="ad-kv"><span>Resolve by</span><b className={late(t.resolve_due_at) ? 'late' : ''}>{t.resolved_at ? `Done ${date(t.resolved_at)}` : `${dateTime(t.resolve_due_at)}`}</b></div>
            {t.rating && <div className="ad-kv"><span>Patient rating</span><b>{t.rating}/5</b></div>}
          </div>

          <div className="ad-box">
            <h4><User size={14} /> Requester</h4>
            <div className="ad-kv"><span>Name</span><b>{t.user?.full_name}</b></div>
            {t.user?.email && <div className="ad-kv"><span><Mail size={12} /></span><b>{t.user.email}</b></div>}
            {t.user?.phone && <div className="ad-kv"><span><Phone size={12} /></span><b>{t.user.phone}</b></div>}
            {t.user?.role === 'patient' && can('patients') && <button className="ad-link" onClick={() => { onClose(); go('patients', t.user.id); }}>Open patient account <ArrowUpRight size={13} /></button>}
          </div>

          {t.appointment && (
            <div className="ad-box">
              <h4><CalendarDays size={14} /> Appointment</h4>
              <div className="ad-kv"><span>Doctor</span><b>{t.appointment.doctor_name}</b></div>
              <div className="ad-kv"><span>When</span><b>{date(t.appointment.appt_date)} {String(t.appointment.appt_time || '').slice(0, 5)}</b></div>
              <div className="ad-kv"><span>Type</span><b style={{ textTransform: 'capitalize' }}>{t.appointment.consult_type}{t.appointment.is_instant ? ' · instant' : ''}</b></div>
              <div className="ad-kv"><span>Status</span><Pill v={t.appointment.status} /></div>
              {t.appointment.payment_status && <div className="ad-kv"><span>Payment</span><Pill v={t.appointment.payment_status} /></div>}
              <small className="ad-muted">Appointment facts only. Clinical notes are visible to the clinical safety team.</small>
            </div>
          )}
        </aside>
      </div>
    </Modal>
  );
}
