import { useState } from 'react';
import { IndianRupee, UserRound, CalendarCheck, Stethoscope, ChevronDown, ArrowRight, Hourglass, LifeBuoy, RotateCcw, AlertTriangle, Clock, Ban, CheckCircle2, Download } from 'lucide-react';
import { useGet, rupees, num, date, MONTHS, Kpis, Trend, Card, LineChart, Donut, Table, Avatar, Pill, Empty, BarList } from './ui';
import type { Nav } from './types';

const SYS: Record<string, string> = { allopathy: '#2F6FED', homeopathy: '#8B5CF6', ayurveda: '#16A34A', yoga: '#F97316', naturopathy: '#0EA5E9', unani: '#E11D48' };
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);

export default function Dashboard({ can, go, me }: Nav) {
  const [months, setMonths] = useState(12);
  const { data: ex } = useGet(['adm-exec', months], '/admin/console/executive', { params: { months }, refetch: 120_000 });
  const { data: o } = useGet(['admin-overview'], '/admin/overview', { refetch: 60_000 });
  const { data: bill } = useGet(['bill-summary'], '/billing/admin/summary', { enabled: can('payments'), refetch: 60_000 });
  const { data: comp } = useGet(['adm-tk-sum'], '/support/admin/complaints', { enabled: can('support'), params: { status: 'active' }, refetch: 60_000 });

  const s: any[] = ex?.series || [];
  const last = s[s.length - 1] || {}, prev = s[s.length - 2] || {};
  const labels = s.map(r => MONTHS[Number(r.month.slice(5)) - 1]);
  const full = s.map(r => `${MONTHS[Number(r.month.slice(5)) - 1]} ${r.month.slice(0, 4)}`);
  const t = ex?.totals || {};
  const withVisits = Number(t.patients_with_visits || 0), returning = Number(t.returning_patients || 0);
  const firstName = (me.name || 'Admin').split(' ')[0];
  const revChange = pct(Number(last.revenue_paise || 0), Number(prev.revenue_paise || 0));
  const activeTickets = comp?.summary?.active ?? 0;

  const exportCsv = () => {
    const rows = ['Month,Revenue (INR),Commission (INR),Appointments,Completed,New patients,New doctors',
      ...s.map(r => `${r.month},${Math.round(r.revenue_paise / 100)},${Math.round(r.commission_paise / 100)},${r.appointments},${r.completed},${r.new_patients},${r.new_doctors}`)];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
    a.download = `deemona-executive-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };

  const attention = [
    can('doctors') && { label: 'Doctors awaiting review', v: o?.awaiting_review, Icon: Hourglass, c: '#F97316', t: 'doctors' },
    can('support') && { label: 'Open tickets', v: activeTickets, Icon: LifeBuoy, c: '#2F6FED', t: 'support' },
    can('support') && { label: 'Tickets past SLA', v: comp ? (comp.summary?.resolve_overdue || 0) + (comp.summary?.ack_overdue || 0) : undefined, Icon: Clock, c: '#E11D48', t: 'support' },
    can('payments') && { label: 'Refunds pending', v: bill?.refunds_pending, Icon: RotateCcw, c: '#C026D3', t: 'payments' },
    can('payments') && { label: 'Refunds failed', v: bill?.refunds_failed, Icon: AlertTriangle, c: '#E11D48', t: 'payments' },
    can('doctors') && { label: 'Suspended doctors', v: o?.suspended_doctors, Icon: Ban, c: '#64748B', t: 'doctors' },
  ].filter(Boolean) as any[];

  return (
    <>
      <div className="ad-hello">
        <p><b>Hey {firstName} -</b> {revChange != null && Number(prev.revenue_paise) > 0 && Math.abs(revChange) >= 0.01
          ? <>your revenue {revChange >= 0 ? 'increased' : 'decreased'} by {Math.abs(revChange).toFixed(2)}% this month!</>
          : <>here's how Deemona Doctors is doing this month.</>}</p>
        <div className="ad-hello-r">
          <label className="ad-select"><select value={months} onChange={e => setMonths(Number(e.target.value))}><option value={12}>Last 12 months</option><option value={6}>Last 6 months</option><option value={3}>Last 3 months</option></select><ChevronDown size={14} /></label>
          <button className="ad-export" onClick={exportCsv} disabled={!s.length}><Download size={15} /> Export</button>
        </div>
      </div>

      <Kpis items={[
        { label: 'Total Earnings', value: ex ? rupees(t.revenue_paise) : '—', Icon: IndianRupee, color: '#2F6FED', chip: <Trend v={revChange} />, onClick: can('payments') ? () => go('payments') : undefined },
        { label: 'Total Patients', value: num(t.patients), Icon: UserRound, color: '#14B8A6', chip: <Trend v={pct(Number(last.new_patients || 0), Number(prev.new_patients || 0))} />, onClick: can('patients') ? () => go('patients') : undefined },
        { label: 'Total Appointments', value: num(t.appointments), Icon: CalendarCheck, color: '#C026D3', chip: <Trend v={pct(Number(last.appointments || 0), Number(prev.appointments || 0))} />, onClick: can('appointments') ? () => go('appointments') : undefined },
        { label: 'Total Doctors', value: num(t.verified_doctors), Icon: Stethoscope, color: '#F97316', chip: <Trend v={pct(Number(last.new_doctors || 0), Number(prev.new_doctors || 0))} />, onClick: can('doctors') ? () => go('doctors') : undefined },
      ]} />

      <section className="ad-row2">
        <Card title={<>Total Revenue</>} right={<span className="ad-pill">Monthly</span>}>
          <div className="ad-big" style={{ marginTop: -6, marginBottom: 6 }}>
            <b>{rupees(last.revenue_paise)}</b><Trend v={revChange} />
            <small>{rupees(Math.abs(Number(last.revenue_paise || 0) - Number(prev.revenue_paise || 0)))} {Number(last.revenue_paise || 0) >= Number(prev.revenue_paise || 0) ? 'increased' : 'decreased'} since last month</small>
          </div>
          {ex ? <LineChart labels={labels} fullLabels={full} format={v => `₹${Math.round(v).toLocaleString('en-IN')}`}
            series={[{ name: 'Total revenue', values: s.map(r => Number(r.revenue_paise) / 100), color: '#2F6FED' },
                     ...(can('settlements') || can('payments') ? [{ name: 'Platform commission', values: s.map(r => Number(r.commission_paise) / 100), color: '#14B8A6', fill: false }] : [])]} />
            : <div className="ad-skel" style={{ height: 250 }} />}
        </Card>

        <Card title="Patient Statistic" right={<span className="ad-pill">All time</span>}>
          <Donut label="Total" total={num(withVisits)} parts={[{ v: withVisits - returning, c: '#2F6FED' }, { v: returning, c: '#F97316' }]} />
          <div className="ad-legend">
            <div><i style={{ background: '#2F6FED' }} />New Patient<b>{num(withVisits - returning)}</b></div>
            <div><i style={{ background: '#F97316' }} />Existing Patient<b>{num(returning)}</b></div>
          </div>
          <div className="ad-mini-note">Patients with at least one consultation · {num(t.active_patients_30d)} active in the last 30 days</div>
        </Card>
      </section>

      <section className="ad-row3">
        <Card title="Top Performing Services" right={<span className="ad-pill">Last 90 days</span>}>
          <Table rows={ex?.top_services} empty="No consultations in the last 90 days." cols={[
            ['Service', (r: any) => <span className="ad-svc"><i style={{ background: SYS[String(r.medical_system).toLowerCase()] || '#64748B' }} /><span><b style={{ textTransform: 'capitalize' }}>{r.medical_system}</b><small style={{ textTransform: 'capitalize' }}>{r.consult_type} consultation</small></span></span>],
            ['Bookings', (r: any) => num(r.appointments), 'r'],
            ['Completed', (r: any) => `${r.appointments ? Math.round((r.completed / r.appointments) * 100) : 0}%`, 'r'],
            ['Revenue', (r: any) => <b>{rupees(r.revenue_paise)}</b>, 'r'],
          ]} />
        </Card>

        <Card title="Recent Patients" right={can('patients') ? <button className="ad-seeall" onClick={() => go('patients')}>See all <ArrowRight size={14} /></button> : undefined}>
          <div className="ad-recent">
            {ex && !ex.recent_patients?.length && <Empty>No patients have signed up yet.</Empty>}
            {(ex?.recent_patients || []).map((p: any) => (
              <div key={p.id}>
                <Avatar name={p.full_name} size={38} tone="#14B8A6" />
                <div><b>{p.full_name}</b><small>{p.email}</small></div>
                <div className="ad-recent-r">{p.is_active === false ? <Pill v="suspended" /> : <Pill tone="blue">{p.appointments} visit{p.appointments === 1 ? '' : 's'}</Pill>}<small>{date(p.created_at, { day: 'numeric', month: 'short' })}</small></div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section className="ad-row4">
        <Card title="Needs Attention" right={<span className="ad-pill live"><i /> Live</span>}>
          <div className="ad-attn">
            {attention.map(a => (
              <button key={a.label} onClick={() => go(a.t)} className={a.v ? '' : 'zero'}>
                <span style={{ background: `${a.c}14`, color: a.c }}><a.Icon size={16} /></span>
                <small>{a.label}</small><b>{a.v ?? '—'}</b>
              </button>
            ))}
          </div>
        </Card>

        {can('payments') ? (
          <Card title="Money Flow" right={<button className="ad-seeall" onClick={() => go('payments')}>Payments <ArrowRight size={14} /></button>}>
            {!bill ? <Empty>Billing summary isn't available.</Empty> : <>
              <BarList format={v => rupees(v)} rows={[
                { label: 'Collected', v: Number(bill.collected), c: '#2F6FED' }, { label: 'Platform net', v: Number(bill.platform_net), c: '#14B8A6' },
                { label: 'Doctor payable', v: Number(bill.doctor_payable), c: '#F97316' }, { label: 'Paid out', v: Number(bill.paid_out), c: '#8B5CF6' },
                { label: 'Refunded', v: Number(bill.refunded), c: '#E11D48' }]} />
              <div className={`ad-pay ${bill.payments_enabled ? 'ok' : 'off'}`}>{bill.payments_enabled ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />} Payments {bill.payments_enabled ? 'enabled' : 'disabled'}{bill.webhook_configured ? ' · webhook on' : ' · webhook not set'}</div>
            </>}
          </Card>
        ) : (
          <Card title="Growth this month">
            <BarList rows={[{ label: 'New patients', v: Number(last.new_patients || 0), c: '#14B8A6' }, { label: 'New doctors', v: Number(last.new_doctors || 0), c: '#F97316' },
              { label: 'Appointments', v: Number(last.appointments || 0), c: '#C026D3' }, { label: 'Completed', v: Number(last.completed || 0), c: '#2F6FED' }]} />
          </Card>
        )}

        <Card title="Consultation Types" right={<span className="ad-pill">All time</span>}>
          {!ex?.by_type?.length ? <Empty>No consultations yet.</Empty> : (
            <BarList rows={ex.by_type.map((r: any, i: number) => ({ label: <span style={{ textTransform: 'capitalize' }}>{r.consult_type || 'other'}</span>, v: r.n, c: ['#2F6FED', '#14B8A6', '#F97316', '#8B5CF6', '#E11D48'][i % 5] }))} />
          )}
          <div className="ad-mini-note">{num(t.completed)} completed · {num(t.cancelled)} cancelled · {num(t.active_subscriptions)} active plans</div>
        </Card>
      </section>
    </>
  );
}
