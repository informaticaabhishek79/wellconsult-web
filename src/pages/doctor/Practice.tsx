import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api';
import { useGet, Card, Empty, Pill, Kpis, Modal, Field, Tabs, LineChart, BarList, rupees, errText, Avatar, MONTHS } from '../admin/ui';
import { DW, Head, dayName, todayYmd, MODE_LABEL } from './kit';
import { CheckinsCard } from './Checkins';
import { CalendarCheck, XCircle, Clock, Star, MessageCircle, HelpCircle, AlertTriangle, Wallet, Banknote, Percent, RotateCcw, Users, CheckCircle2 } from 'lucide-react';

/* ── Follow-ups ─────────────────────────────────────────────────────── */
export function FollowUpsPage({ onPatient, onChat }: { onPatient: (id: string) => void; onChat?: (appointmentId: string, name: string) => void }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState('planned');
  const { data } = useGet<any[]>(['dw-fu'], '/doctor-workspace/follow-ups');
  const [edit, setEdit] = useState<any>(null);
  const rows = (data || []).filter(f => tab === 'all' || f.status === tab);
  const count = (s: string) => (data || []).filter(f => f.status === s).length;
  const save = async (patch: any, id = edit?.id) => {
    try { await api.patch(`/doctor-workspace/follow-ups/${id}`, patch); setEdit(null); qc.invalidateQueries({ queryKey: ['dw-fu'] }); qc.invalidateQueries({ queryKey: ['dw-home'] }); }
    catch (e) { alert(errText(e)); }
  };
  return (
    <DW>
      <Head title="Follow-ups" sub="Reviews you've planned. They're marked booked automatically when the patient books again, and missed a week after the due date. Patients get a reminder 2 days before." />
      <CheckinsCard onPatient={onPatient} onChat={onChat} />
      <div className="dw-sec-h" style={{ margin: '18px 0 8px' }}>Planned reviews</div>
      <Tabs value={tab} onChange={setTab} items={[{ id: 'planned', label: 'Planned', count: count('planned') }, { id: 'booked', label: 'Booked', count: count('booked') }, { id: 'missed', label: 'Missed', count: count('missed') }, { id: 'completed', label: 'Completed', count: count('completed') }, { id: 'all', label: 'All' }]} />
      <Card pad={false}>
        {!data ? <div className="ad-skel" style={{ height: 200, margin: 14 }} /> : rows.length === 0 ? <Empty>Nothing here.</Empty> :
          <div className="dw-list" style={{ padding: '4px 14px' }}>{rows.map(f => (
            <div key={f.id} className="dw-li">
              <Avatar name={f.patient_name} size={34} />
              <div style={{ cursor: 'pointer' }} onClick={() => onPatient(f.patient_id)}>
                <b>{f.patient_name}</b>
                <small>{f.reason || 'Review'}{f.instructions ? ` · ${f.instructions}` : ''}{f.booked_date ? ` · booked for ${dayName(f.booked_date)}` : ''}</small>
              </div>
              <span className={`dw-tag ${f.status === 'planned' && f.due_date < todayYmd() ? 'red' : 'blue'}`}>Due {dayName(f.due_date)}</span>
              <Pill v={f.status === 'planned' ? 'upcoming' : f.status}>{f.status}</Pill>
              <div className="dw-acts">
                {['planned', 'missed'].includes(f.status) && <button className="dw-mini" onClick={() => setEdit({ ...f })}>Change</button>}
                {f.status === 'missed' && <button className="dw-mini" onClick={() => save({ status: 'planned', due_date: todayYmd(3) }, f.id)}><RotateCcw size={12} /> Re-plan</button>}
                {['planned', 'booked'].includes(f.status) && <button className="dw-mini" onClick={() => save({ status: 'completed' }, f.id)}><CheckCircle2 size={12} /> Done</button>}
              </div>
            </div>))}</div>}
      </Card>
      {edit && (
        <Modal title={`Follow-up · ${edit.patient_name}`} onClose={() => setEdit(null)}>
          <Field label="Due"><input type="date" className="ad-in" value={edit.due_date} onChange={e => setEdit({ ...edit, due_date: e.target.value })} /></Field>
          <Field label="Reason"><input className="ad-in" value={edit.reason || ''} onChange={e => setEdit({ ...edit, reason: e.target.value })} /></Field>
          <Field label="Instructions"><textarea className="ad-in" rows={2} value={edit.instructions || ''} onChange={e => setEdit({ ...edit, instructions: e.target.value })} /></Field>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
            <button className="ad-btn danger" onClick={() => save({ status: 'cancelled' })}>Cancel follow-up</button>
            <button className="ad-btn primary" onClick={() => save({ due_date: edit.due_date, reason: edit.reason, instructions: edit.instructions, status: 'planned' })}>Save</button>
          </div>
        </Modal>
      )}
    </DW>
  );
}

/* ── Messages ───────────────────────────────────────────────────────── */
export function MessagesPage({ onChat, onNav }: { onChat: (id: string, name: string) => void; onNav: (p: string) => void }) {
  const qc = useQueryClient();
  const { data } = useGet<any[]>(['dw-msgs'], '/doctor-workspace/messages', { refetch: 30000 });
  const { data: home } = useGet<any>(['dw-home'], '/doctor-workspace/home');
  const open = async (m: any) => {
    api.post(`/doctor-workspace/messages/${m.appointment_id}/read`).then(() => { qc.invalidateQueries({ queryKey: ['dw-msgs'] }); qc.invalidateQueries({ queryKey: ['dw-home'] }); }).catch(() => {});
    onChat(m.appointment_id, m.patient_name);
  };
  return (
    <DW>
      <Head title="Messages" sub="Secure messages with your patients, one thread per consultation. Messages stay inside Deemona." right={<button className="ad-btn" onClick={() => onNav('/questions')}><HelpCircle size={15} /> Patient Q&A{home?.stats?.open_questions ? ` (${home.stats.open_questions})` : ''}</button>} />
      <Card pad={false}>
        {!data ? <div className="ad-skel" style={{ height: 200, margin: 14 }} /> : data.length === 0 ? <Empty>No messages yet. When a patient writes in a consultation chat it appears here.</Empty> :
          <div className="dw-list" style={{ padding: '4px 14px' }}>{data.map(m => (
            <div key={m.appointment_id} className="dw-li click" onClick={() => open(m)}>
              <Avatar name={m.patient_name} size={36} />
              <div><b>{m.patient_name}</b><small>{m.last_from_me ? 'You: ' : ''}{m.last_message || 'Attachment'}</small></div>
              <span className="ad-muted" style={{ fontSize: 11.5 }}>{new Date(m.last_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
              {m.unread > 0 && <span className="dw-tag blue">{m.unread} new</span>}
            </div>))}</div>}
      </Card>
    </DW>
  );
}

/* ── Performance & quality ──────────────────────────────────────────── */
export function PerformancePage() {
  const [days, setDays] = useState(90);
  const { data } = useGet<any>(['dw-analytics', days], '/doctor-workspace/analytics', { params: { days } });
  if (!data) return <DW><div className="ad-skel" style={{ height: 360 }} /></DW>;
  const t = data.totals, q = data.quality;
  const tone = (v: number | null, good: number, warn: number, higherBetter = true) => v == null ? '' : higherBetter ? (v >= good ? 'good' : v >= warn ? 'warn' : 'bad') : (v <= good ? 'good' : v <= warn ? 'warn' : 'bad');
  const totalR = data.ratings.reduce((s: number, r: any) => s + r.n, 0) || 1;
  return (
    <DW>
      <Head title="Performance & quality" sub="How your practice is doing. Quality measures are also reviewed by Deemona's clinical team."
        right={<select className="ad-in" value={days} onChange={e => setDays(Number(e.target.value))}><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={180}>Last 6 months</option><option value={365}>Last 12 months</option></select>} />
      <Kpis items={[
        { label: 'Consultations', value: t.completed, Icon: CalendarCheck, color: '#2F6FED', sub: `${t.patients} patients` },
        { label: 'Completion rate', value: t.completion_rate == null ? '—' : `${t.completion_rate}%`, Icon: CheckCircle2, color: '#16A34A', sub: 'of closed bookings' },
        { label: 'Rating', value: t.rating ? t.rating.toFixed(1) : '—', Icon: Star, color: '#F59E0B', sub: `${t.reviews} reviews` },
        { label: 'Avg. time to confirm', value: q.avg_confirm_minutes == null ? '—' : q.avg_confirm_minutes < 60 ? `${q.avg_confirm_minutes} min` : `${Math.round(q.avg_confirm_minutes / 60)} h`, Icon: Clock, color: '#7C3AED', sub: 'from booking' },
      ]} />
      <div className="dw-grid" style={{ marginTop: 18 }}>
        <div>
          <Card title="Weekly consultations">
            {data.weekly.length ? <LineChart labels={data.weekly.map((w: any) => { const d = new Date(w.week); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; })}
              series={[{ name: 'Completed', color: '#2F6FED', values: data.weekly.map((w: any) => w.completed) }, { name: 'Cancelled / missed', color: '#F97316', values: data.weekly.map((w: any) => w.lost) }] as any} /> : <Empty>No consultations in this period.</Empty>}
          </Card>
          <Card title="Consultation quality">
            <div className="dw-q">
              <div className={tone(q.missed, 0, 2, false)}><small>Missed (no-show)</small><b>{q.missed}</b><em>patient or doctor didn't join</em></div>
              <div className={tone(q.cancelled_by_doctor, 0, 2, false)}><small>Cancelled by you</small><b>{q.cancelled_by_doctor}</b><em>of {t.cancelled} cancellations</em></div>
              <div className={tone(q.instant_breaches, 0, 1, false)}><small>Instant SLA misses</small><b>{q.instant_breaches}</b><em>15-minute promise</em></div>
              <div className={tone(q.open_complaints, 0, 1, false)}><small>Open complaints</small><b>{q.open_complaints}</b><em>{q.complaints} in period</em></div>
              <div className={tone(q.open_questions, 3, 10, false)}><small>Unanswered Q&A</small><b>{q.open_questions}</b><em>in your system</em></div>
              <div className="good"><small>Questions answered</small><b>{q.answered_questions}</b><em>all time</em></div>
            </div>
          </Card>
        </div>
        <div>
          <Card title="Ratings">
            {data.ratings.map((r: any) => (
              <div key={r.rating} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, fontSize: 13 }}>
                <span style={{ width: 28 }}>{r.rating}★</span><div className="dw-meter" style={{ flex: 1 }}><i style={{ width: `${(r.n / totalR) * 100}%`, background: r.rating >= 4 ? '#16A34A' : r.rating === 3 ? '#F59E0B' : '#EF4444' }} /></div><span style={{ width: 28, textAlign: 'right' }}>{r.n}</span>
              </div>))}
          </Card>
          <Card title="By consultation type">
            {data.by_type.length ? <BarList rows={data.by_type.map((b: any) => ({ label: MODE_LABEL[b.consult_type] || b.consult_type, v: b.n }))} /> : <Empty>—</Empty>}
          </Card>
          <Card title="Recent reviews">
            {data.recent_reviews.length ? <div className="dw-list">{data.recent_reviews.map((r: any, i: number) => <div key={i} className="dw-li"><div><b>{'★'.repeat(r.rating)} <span className="ad-muted" style={{ fontWeight: 500 }}>· {r.patient_name}</span></b><small style={{ whiteSpace: 'normal' }}>{r.review_text || 'No comment'}</small></div></div>)}</div> : <Empty>No reviews yet.</Empty>}
          </Card>
        </div>
      </div>
    </DW>
  );
}

/* ── Earnings & payouts ─────────────────────────────────────────────── */
const ENTRY: Record<string, string> = { doctor_earning: 'Consultation earning', doctor_earning_reversal: 'Reversal (refund)', payout: 'Payout', refund: 'Refund', commission: 'Commission' };
export function EarningsPage() {
  const { data } = useGet<any>(['dw-earn'], '/doctor-workspace/earnings');
  const [tab, setTab] = useState('activity');
  if (!data) return <DW><div className="ad-skel" style={{ height: 360 }} /></DW>;
  const s = data.summary;
  return (
    <DW>
      <Head title="Earnings & payouts" sub={`Deemona's commission on your consultations is ${s.commission_pct}%. Payouts go to your registered bank account.`} />
      <Kpis items={[
        { label: 'Payable to you', value: rupees(s.payable), Icon: Wallet, color: '#16A34A', sub: 'earned, not yet paid out' },
        { label: 'Pending', value: rupees(s.pending), Icon: Clock, color: '#F59E0B', sub: 'paid consultations not yet completed' },
        { label: 'Paid out', value: rupees(s.paid_out), Icon: Banknote, color: '#2F6FED', sub: `${data.payouts.length} payouts` },
        { label: 'Commission', value: rupees(s.commission), Icon: Percent, color: '#7C3AED', sub: `on ${rupees(s.gross)} gross · ${s.refunds} refunds` },
      ]} />
      <div className="dw-grid" style={{ marginTop: 18 }}>
        <div>
          <Card title={<Tabs value={tab} onChange={setTab} items={[{ id: 'activity', label: 'Activity' }, { id: 'payouts', label: 'Payout history' }]} />}>
            {tab === 'activity' ? (data.entries.length ? <div className="dw-list">{data.entries.map((e: any, i: number) => (
              <div key={i} className="dw-li"><div><b>{ENTRY[e.entry_type] || e.entry_type}{e.patient_name ? ` · ${e.patient_name}` : ''}</b><small>{new Date(e.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}{e.note ? ` · ${e.note}` : ''}</small></div>
                <b style={{ color: Number(e.amount_paise) < 0 ? '#D92D20' : '#15803D', fontSize: 14 }}>{Number(e.amount_paise) < 0 ? '−' : '+'}{rupees(Math.abs(Number(e.amount_paise)))}</b></div>))}</div> : <Empty>No earnings yet. Earnings are recorded when a paid consultation is completed.</Empty>)
              : (data.payouts.length ? <div className="dw-list">{data.payouts.map((p: any) => (
                <div key={p.id} className="dw-li"><Banknote size={16} color="#2F6FED" /><div><b>{rupees(p.amount_paise)}</b><small>{new Date(p.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}{p.reference ? ` · Ref ${p.reference}` : ''}</small></div><Pill v="paid" /></div>))}</div> : <Empty>No payouts yet.</Empty>)}
          </Card>
        </div>
        <div>
          <Card title="Net earnings by month">
            {data.monthly.length ? <BarList rows={data.monthly.map((m: any) => { const [y, mo] = m.month.split('-'); return { label: `${MONTHS[Number(mo) - 1]} ${y}`, v: m.net / 100, c: '#16A34A' }; })} format={v => `₹${Math.round(v).toLocaleString('en-IN')}`} /> : <Empty>—</Empty>}
          </Card>
          <Card title="How it works">
            <div className="ad-muted" style={{ fontSize: 13, lineHeight: 1.6 }}>
              <p style={{ margin: '0 0 8px' }}><b>Pending</b>: the patient has paid, the consultation hasn't happened yet.</p>
              <p style={{ margin: '0 0 8px' }}><b>Earned</b>: your share is recorded when you complete the consultation. If it's refunded later, a reversal is recorded.</p>
              <p style={{ margin: 0 }}><b>Payable</b>: earned minus reversals minus payouts already made.</p>
            </div>
          </Card>
        </div>
      </div>
    </DW>
  );
}

