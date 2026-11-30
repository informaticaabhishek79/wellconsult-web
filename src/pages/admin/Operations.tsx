import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CalendarCheck, CalendarX, AlertTriangle, Search, CreditCard, XCircle, RotateCcw, Percent, Gem, Repeat, UserMinus, Sparkles, ShieldCheck, BadgeAlert, IdCard, CalendarDays } from 'lucide-react';
import { api } from '../../api';
import AdminReview from '../AdminReview';
import DoctorManagementAdmin from '../DoctorManagementAdmin';
import AdminCommission from '../AdminCommission';
import AdminPayments from '../AdminPayments';
import { useGet, Kpis, Card, Tabs, Table, Pill, Notice, Avatar, rupees, date, dateTime, num, errText, BarList } from './ui';
import type { Nav } from './types';
import { Governance, ScopeRules } from './Governance';

/* ── Doctor management: onboarding, credentials, suspension, renewal ── */
export function Doctors({ arg }: Nav) {
  const [tab, setTab] = useState<'verify' | 'manage' | 'renewals' | 'governance' | 'scope'>(arg === 'manage' ? 'manage' : 'verify');
  const { data: o } = useGet(['admin-overview'], '/admin/overview');
  const { data: ren } = useGet(['adm-renewals'], '/admin/console/doctors/renewals', { enabled: tab === 'renewals' });
  const due = (ren || []).filter((d: any) => d.renewal === 'due' || d.renewal === 'expired').length;
  return (
    <>
      <Kpis items={[
        { label: 'Awaiting review', value: num(o?.awaiting_review), Icon: ShieldCheck, color: '#F97316', onClick: () => setTab('verify') },
        { label: 'Verified doctors', value: num(o?.verified_doctors), Icon: IdCard, color: '#2F6FED', onClick: () => setTab('manage') },
        { label: 'Suspended', value: num(o?.suspended_doctors), Icon: BadgeAlert, color: '#64748B', onClick: () => setTab('manage') },
        { label: 'Declined commission', value: num(o?.declined_commission), Icon: Percent, color: '#E11D48' },
      ]} />
      <Tabs value={tab} onChange={setTab} items={[{ id: 'verify', label: 'Onboarding & credentials', count: o?.awaiting_review }, { id: 'manage', label: 'All doctors & suspension' }, { id: 'renewals', label: 'Licence renewals', count: ren ? due : null }, { id: 'governance', label: 'Credential governance' }, { id: 'scope', label: 'Scope of practice' }]} />
      <div className="ad-tabpage">
        {tab === 'verify' && <AdminReview />}
        {tab === 'manage' && <DoctorManagementAdmin />}
        {tab === 'renewals' && <Renewals rows={ren} />}
        {tab === 'governance' && <Governance />}
        {tab === 'scope' && <ScopeRules />}
      </div>
    </>
  );
}

function Renewals({ rows }: { rows: any[] | undefined }) {
  const qc = useQueryClient();
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const save = async (id: string) => {
    setMsg(null);
    try { await api.patch(`/admin/console/doctors/${id}/license`, { valid_until: edit[id] }); setMsg({ ok: true, text: 'Licence date saved.' }); qc.invalidateQueries({ queryKey: ['adm-renewals'] }); }
    catch (e) { setMsg({ ok: false, text: errText(e) }); }
  };
  return (
    <Card title="Registration & practice licence renewals" right={<span className="ad-pill">Due = within 60 days</span>}>
      <Notice tone="blue"><CalendarDays size={14} /> Record each doctor's licence expiry after checking it with the medical council. Expired licences should be suspended until renewed.</Notice>
      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}
      <Table rows={rows} empty="No verified doctors yet." cols={[
        ['Doctor', (d: any) => <span className="ad-person"><Avatar name={d.full_name} tone="#F97316" /><span><b>{d.full_name}</b><small style={{ textTransform: 'capitalize' }}>{d.medical_system}</small></span></span>],
        ['Registration', (d: any) => <span>{d.reg_number || '—'}<small className="ad-sub">{d.reg_body}</small></span>],
        ['Practice licence', (d: any) => d.practice_license_no || '—'],
        ['Valid until', (d: any) => d.license_valid_until ? date(d.license_valid_until) : <span className="ad-muted">Not recorded</span>],
        ['Renewal', (d: any) => <Pill v={d.renewal === 'due' ? 'due' : d.renewal}>{d.renewal === 'unknown' ? 'Not recorded' : d.renewal}</Pill>],
        ['Update', (d: any) => <div className="ad-inline"><input type="date" className="ad-in sm" value={edit[d.id] ?? (d.license_valid_until || '').slice(0, 10)} onChange={e => setEdit({ ...edit, [d.id]: e.target.value })} /><button className="ad-btn sm" disabled={!edit[d.id]} onClick={() => save(d.id)}>Save</button></div>],
      ]} />
    </Card>
  );
}

/* ── Appointment operations ── */
export function Appointments({ go, can }: Nav) {
  const [bucket, setBucket] = useState('upcoming');
  const [q, setQ] = useState(''); const [qd, setQd] = useState('');
  useEffect(() => { const t = setTimeout(() => setQd(q), 300); return () => clearTimeout(t); }, [q]);
  const { data } = useGet(['adm-appts', bucket, qd], '/admin/console/appointments', { params: { bucket, q: qd || undefined }, refetch: 60_000 });
  const c = data?.counts || {};
  return (
    <>
      <Kpis items={[
        { label: 'Today', value: num(c.today), Icon: CalendarDays, color: '#2F6FED' },
        { label: 'Pending', value: num(c.pending), Icon: CalendarClock, color: '#F97316', onClick: () => setBucket('pending') },
        { label: 'Completed', value: num(c.completed), Icon: CalendarCheck, color: '#16A34A', onClick: () => setBucket('completed') },
        { label: 'Disputed', value: num(c.disputed), Icon: AlertTriangle, color: '#E11D48', sub: 'Ticket, refund or missed 15-min promise', onClick: () => setBucket('disputed') },
      ]} />
      <Card pad={false}>
        <div className="ad-filter">
          <Tabs value={bucket} onChange={setBucket} items={[
            { id: 'upcoming', label: 'Upcoming', count: c.upcoming }, { id: 'pending', label: 'Pending', count: c.pending }, { id: 'completed', label: 'Completed', count: c.completed },
            { id: 'cancelled', label: 'Cancelled', count: c.cancelled }, { id: 'disputed', label: 'Disputed', count: c.disputed }]} />
          <div className="ad-filter-row"><div className="ad-search sm"><Search size={15} /><input placeholder="Search patient or doctor…" value={q} onChange={e => setQ(e.target.value)} /></div></div>
        </div>
        <Table rows={data?.appointments} empty="No appointments here." rowKey={(a: any) => a.id} cols={[
          ['When', (a: any) => <span><b>{date(a.appt_date)}</b><small className="ad-sub">{String(a.appt_time || '').slice(0, 5)}{a.is_instant ? ' · instant' : ''}</small></span>],
          ['Patient', (a: any) => can('patients') ? <button className="ad-link" onClick={() => go('patients', a.patient_user_id)}>{a.patient_name}</button> : a.patient_name],
          ['Doctor', (a: any) => <span>{a.doctor_name}<small className="ad-sub" style={{ textTransform: 'capitalize' }}>{a.medical_system}</small></span>],
          ['Type', (a: any) => <span style={{ textTransform: 'capitalize' }}>{a.consult_type}</span>],
          ['Status', (a: any) => <Pill v={a.status} />],
          ['Payment', (a: any) => a.amount ? <span>{rupees(a.amount)} <Pill v={a.refund_status ? (a.refund_status === 'processed' ? 'resolved' : a.refund_status) : a.pay_status}>{a.refund_status ? `refund ${a.refund_status}` : a.pay_status}</Pill></span> : <Pill v={a.payment_status || 'unpaid'} />],
          ['Issue', (a: any) => <span className="ad-issue">{a.ticket_ref && <Pill tone="blue">{a.ticket_ref}</Pill>}{a.breach && <Pill tone="red">{String(a.breach).replace(/_/g, ' ')}</Pill>}{a.cancellation_reason && <small className="ad-sub">{a.cancellation_reason}</small>}{!a.ticket_ref && !a.breach && !a.cancellation_reason && '—'}</span>],
        ]} />
      </Card>
    </>
  );
}

/* ── Payment management ── */
export function Payments() {
  const [filter, setFilter] = useState('all');
  const { data } = useGet(['adm-payments', filter], '/admin/console/payments', { params: { filter } });
  const c = data?.counts || {};
  return (
    <>
      <Kpis items={[
        { label: 'Collected (30 days)', value: rupees(c.paid_30d_paise), Icon: CreditCard, color: '#2F6FED' },
        { label: 'Successful payments', value: num(c.paid), Icon: CalendarCheck, color: '#16A34A', onClick: () => setFilter('paid') },
        { label: 'Failed transactions', value: num(c.failed), Icon: XCircle, color: '#E11D48', sub: c.failure_pct != null ? `${c.failure_pct}% failure rate` : undefined, onClick: () => setFilter('failed') },
        { label: 'Refunds', value: num(c.refunds), Icon: RotateCcw, color: '#C026D3', onClick: () => setFilter('refunds') },
      ]} />
      <Card pad={false}>
        <div className="ad-filter"><Tabs value={filter} onChange={setFilter} items={[{ id: 'all', label: 'All' }, { id: 'paid', label: 'Paid' }, { id: 'failed', label: 'Failed' }, { id: 'refunds', label: 'Refunds' }]} /></div>
        <Table rows={data?.payments} empty="No transactions." rowKey={(p: any) => p.id} cols={[
          ['Date', (p: any) => dateTime(p.created_at)], ['Patient', (p: any) => p.patient_name || '—'], ['Doctor', (p: any) => p.doctor_name || '—'],
          ['Amount', (p: any) => <b>{rupees(p.amount)}</b>, 'r'], ['Status', (p: any) => <Pill v={p.status} />],
          ['Refund', (p: any) => p.refund_status ? <span><Pill v={p.refund_status === 'processed' ? 'resolved' : p.refund_status}>{p.refund_status}</Pill> {p.refund_amount ? rupees(p.refund_amount) : ''}</span> : '—'],
          ['Note', (p: any) => <small className="ad-sub">{p.failure_reason || p.gateway || ''}</small>],
        ]} />
      </Card>
      <h3 className="ad-sec">Refunds, promise breaches & payment rules</h3>
      <div className="ad-tabpage"><AdminPayments section="payments" /></div>
    </>
  );
}

/* ── Doctor settlements ── */
export function Settlements() {
  const [tab, setTab] = useState<'payouts' | 'commission'>('payouts');
  return (
    <>
      <Tabs value={tab} onChange={setTab} items={[{ id: 'payouts', label: 'Payable amounts & payouts' }, { id: 'commission', label: 'Platform commission' }]} />
      <div className="ad-tabpage" style={{ marginTop: 14 }}>{tab === 'payouts' ? <AdminPayments section="settlements" /> : <AdminCommission />}</div>
    </>
  );
}

/* ── Subscription management ── */
export function Subscriptions() {
  const [tab, setTab] = useState<'renewals' | 'cancellations' | 'recent'>('renewals');
  const { data } = useGet(['adm-subs'], '/admin/console/subscriptions', { refetch: 120_000 });
  const c = data?.counts || {};
  const plans: Record<string, number> = {};
  (data?.by_plan || []).filter((r: any) => r.status === 'active').forEach((r: any) => { plans[r.plan] = (plans[r.plan] || 0) + r.n; });
  const rows = tab === 'renewals' ? data?.renewals : tab === 'cancellations' ? data?.cancellations : data?.recent;
  return (
    <>
      <Kpis items={[
        { label: 'Active plans', value: num(c.active), Icon: Gem, color: '#7C3AED' },
        { label: 'Monthly recurring', value: c.mrr != null ? `₹${Number(c.mrr).toLocaleString('en-IN')}` : '—', Icon: Repeat, color: '#2F6FED' },
        { label: 'New in 30 days', value: num(c.new_30d), Icon: Sparkles, color: '#16A34A' },
        { label: 'Cancelled in 30 days', value: num(c.cancelled_30d), Icon: UserMinus, color: '#E11D48', onClick: () => setTab('cancellations') },
      ]} />
      <section className="ad-row2">
        <Card pad={false}>
          <div className="ad-filter"><Tabs value={tab} onChange={setTab} items={[{ id: 'renewals', label: 'Renewing in 14 days', count: data?.renewals?.length }, { id: 'cancellations', label: 'Cancellations', count: data?.cancellations?.length }, { id: 'recent', label: 'All recent' }]} /></div>
          <Table rows={rows} empty={tab === 'renewals' ? 'No renewals in the next 14 days.' : 'Nothing here.'} cols={[
            ['Member', (s: any) => <span className="ad-person"><Avatar name={s.full_name} tone="#7C3AED" /><span><b>{s.full_name}</b><small>{s.email}</small></span></span>],
            ['Plan', (s: any) => <Pill tone={s.plan === 'diamond' ? 'purple' : 'amber'}>{s.plan}</Pill>], ['Status', (s: any) => <Pill v={s.status} />],
            ['Amount', (s: any) => `₹${s.amount}/mo`, 'r'], [tab === 'cancellations' ? 'Access until' : 'Renews', (s: any) => date(s.expires_at)],
          ]} />
        </Card>
        <Card title="Active by plan">
          {Object.keys(plans).length ? <BarList rows={Object.entries(plans).map(([p, n]) => ({ label: <span style={{ textTransform: 'capitalize' }}>{p}</span>, v: n, c: p === 'diamond' ? '#7C3AED' : '#F59E0B' }))} /> : <div className="ad-empty">No active plans yet.</div>}
          <div className="ad-mini-note">Plan prices and free-consultation credits are set under Payments → Payment rules.</div>
        </Card>
      </section>
    </>
  );
}
