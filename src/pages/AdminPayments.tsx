import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { rupees } from '../utils/checkout';

const card: any = { background: '#fff', border: '1px solid #E6ECF5', borderRadius: 16, padding: 18, boxShadow: '0 2px 10px rgba(30,64,120,.05)' };
const h3: any = { fontSize: 15, fontWeight: 800, color: '#0F1F4B', marginBottom: 12 };
const th: any = { padding: '8px 10px', borderBottom: '1px solid #E6ECF5', textAlign: 'left', fontSize: 12, color: '#64748B', textTransform: 'uppercase', letterSpacing: '.04em' };
const td: any = { padding: '9px 10px', borderBottom: '1px solid #F1F5F9', fontSize: 13.5, color: '#0F1F4B' };
const btn: any = { padding: '6px 12px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' };

export default function AdminPayments({ section = 'all' }: { section?: 'all' | 'payments' | 'settlements' }) {
  const showPay = section !== 'settlements', showSet = section !== 'payments';
  const qc = useQueryClient();
  const { data: s } = useQuery({ queryKey: ['bill-summary'], queryFn: async () => (await api.get('/billing/admin/summary')).data.data, refetchInterval: 60000 });
  const { data: refunds } = useQuery({ enabled: showPay, queryKey: ['bill-refunds'], queryFn: async () => (await api.get('/billing/admin/refunds')).data.data as any[] });
  const { data: breaches } = useQuery({ enabled: showPay, queryKey: ['bill-breaches'], queryFn: async () => (await api.get('/billing/admin/breaches')).data.data as any[] });
  const { data: payables } = useQuery({ enabled: showSet, queryKey: ['bill-payables'], queryFn: async () => (await api.get('/billing/admin/payables')).data.data as any[] });
  const [form, setForm] = useState<any>(null);
  const [payout, setPayout] = useState<Record<string, { amount: string; ref: string }>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { if (s && !form) setForm(s.settings); }, [s]);

  const refresh = () => ['bill-summary', 'bill-refunds', 'bill-breaches', 'bill-payables'].forEach(k => qc.invalidateQueries({ queryKey: [k] }));
  const run = async (fn: () => Promise<any>, ok: string) => {
    setMsg(null);
    try { await fn(); setMsg({ ok: true, text: ok }); refresh(); }
    catch (e: any) { setMsg({ ok: false, text: e?.response?.data?.error?.message || 'Something went wrong.' }); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {showPay && s && (!s.payments_enabled || !s.webhook_configured) && (
        <div style={{ ...card, background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: 13.5, lineHeight: 1.6 }}>
          {!s.payments_enabled && <div><strong>Online payments are off.</strong> Bookings go through without payment. To switch on, set <code>PAYMENTS_ENABLED=true</code> and the Razorpay keys in the server .env, then restart.</div>}
          {!s.webhook_configured && <div><strong>Webhook secret missing.</strong> Add a Razorpay webhook to <code>https://doctors.deemona.com/api/v1/billing/webhook</code> (events: payment.captured, order.paid, payment.failed, refund.processed, refund.failed) and set <code>RAZORPAY_WEBHOOK_SECRET</code>.</div>}
        </div>
      )}
      {msg && <div style={{ padding: '10px 14px', borderRadius: 12, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#065F46' : '#991B1B', fontSize: 13.5 }}>{msg.text}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))', gap: 12 }}>
        {[
          ['Collected', s && rupees(s.collected), '#0F1F4B'], ['Refunded', s && rupees(s.refunded), '#B45309'],
          ['Platform net', s && rupees(s.platform_net), '#0A7B6C'], ['Owed to doctors', s && rupees(s.doctor_payable), '#7C3AED'],
          ['Paid out to doctors', s && rupees(s.paid_out), '#2563EB'], ['Refunds failing', s?.refunds_failed, '#DC2626'],
          ['Refunds processing', s?.refunds_pending, '#B45309'], ['15-min breaches (30 days)', s?.breaches_30d, '#DC2626'],
          ['Awaiting payment now', s?.awaiting_payment, '#64748B'], ['Webhook errors', s?.webhook_errors, '#DC2626'],
        ].filter(([label]: any) => section === 'all' || (section === 'settlements' ? ['Collected', 'Platform net', 'Owed to doctors', 'Paid out to doctors'].includes(label) : !['Owed to doctors', 'Paid out to doctors'].includes(label))).map(([label, value, color]: any) => (
          <div key={label} style={card}>
            <div style={{ fontSize: 24, fontWeight: 800, color, fontFamily: 'var(--font-display)' }}>{value ?? '—'}</div>
            <div style={{ fontSize: 12.5, color: '#64748B' }}>{label}</div>
          </div>
        ))}
      </div>

      {showPay && form && (
        <div style={card}>
          <div style={h3}>Payment rules</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
            {[
              ['tax_pct', 'Tax on consultation (%)'], ['patient_full_refund_hours', 'Full refund if patient cancels at least (hours before)'],
              ['slot_hold_minutes', 'Time to pay before slot is released (min)'], ['instant_sla_minutes', 'Instant response promise (min)'],
              ['instant_escalate_minutes', 'Pass to another doctor after (min)'],
              ['gold_video_credits', 'Gold: free video consultations / month'], ['gold_chat_credits', 'Gold: free chat consultations / month'],
              ['diamond_video_credits', 'Diamond: free video consultations / month'], ['diamond_chat_credits', 'Diamond: free chat consultations / month'],
            ].map(([k, label]) => (
              <label key={k} style={{ fontSize: 12.5, color: '#64748B' }}>{label}
                <input type="number" value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 14 }} />
              </label>
            ))}
          </div>
          <button onClick={() => run(() => api.put('/billing/admin/settings', form), 'Payment rules saved.')} style={{ ...btn, marginTop: 12, background: '#0A7B6C', color: '#fff', border: 'none', padding: '9px 16px' }}>Save rules</button>
          <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 8 }}>Ask your CA whether tax applies to your consultations before setting a tax rate. Free plan consultations are paid to the doctor by Deemona (fee minus commission); the Plans page updates automatically.</div>
        </div>
      )}

      {showPay && (<div style={card}>
        <div style={h3}>Refunds</div>
        {!refunds?.length ? <div style={{ fontSize: 13.5, color: '#64748B' }}>No refunds yet.</div> : (
          <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>{['Patient', 'Doctor', 'Amount', 'Status', 'Reason', ''].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{refunds.map(r => (
              <tr key={r.payment_id}>
                <td style={td}>{r.patient_name}</td><td style={td}>{r.doctor_name}</td><td style={td}>{rupees(r.refund_amount ?? r.amount)}</td>
                <td style={{ ...td, color: r.refund_status === 'failed' ? '#DC2626' : r.refund_status === 'processed' ? '#065F46' : '#B45309', fontWeight: 700 }}>{r.refund_status}{r.refund_status === 'failed' ? ` (${r.refund_attempts} tries)` : ''}</td>
                <td style={{ ...td, fontSize: 12.5, color: '#64748B' }}>{r.refund_error || r.refund_reason}</td>
                <td style={td}>{r.refund_status === 'failed' && <button style={btn} onClick={() => run(() => api.post(`/billing/admin/appointments/${r.appointment_id}/refund`, { reason: r.refund_reason, amount_paise: r.refund_amount }), 'Refund retried.')}>Retry</button>}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </div>)}

      {showPay && (<div style={card}>
        <div style={h3}>15-minute promise breaches</div>
        {!breaches?.length ? <div style={{ fontSize: 13.5, color: '#64748B' }}>No breaches recorded.</div> : (
          <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>{['When', 'Patient', 'Last doctor', 'Passed on', 'Refund'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{breaches.map(b => (
              <tr key={b.id}>
                <td style={td}>{new Date(b.breached_at).toLocaleString('en-IN')}</td><td style={td}>{b.patient_name}</td><td style={td}>{b.doctor_name || '—'}</td>
                <td style={td}>{b.escalation_level} time(s)</td><td style={td}>{b.refund_paise ? `${rupees(b.refund_paise)} · ${b.refund_status}` : b.refund_status}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </div>)}

      {showSet && (<div style={card}>
        <div style={h3}>Doctor payouts</div>
        {!payables?.length ? <div style={{ fontSize: 13.5, color: '#64748B' }}>No doctor earnings yet. Earnings appear when a paid consultation is marked complete.</div> : (
          <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>{['Doctor', 'Earned', 'Paid out', 'Balance', 'Record payout'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{payables.map(p => {
              const bal = Number(p.earned) - Number(p.paid_out); const f = payout[p.doctor_id] || { amount: '', ref: '' };
              return (
                <tr key={p.doctor_id}>
                  <td style={td}>{p.full_name}</td><td style={td}>{rupees(p.earned)}</td><td style={td}>{rupees(p.paid_out)}</td>
                  <td style={{ ...td, fontWeight: 800 }}>{rupees(bal)}</td>
                  <td style={td}><div style={{ display: 'flex', gap: 6 }}>
                    <input placeholder="₹" type="number" value={f.amount} onChange={e => setPayout({ ...payout, [p.doctor_id]: { ...f, amount: e.target.value } })} style={{ width: 80, padding: '6px 8px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
                    <input placeholder="UTR / reference" value={f.ref} onChange={e => setPayout({ ...payout, [p.doctor_id]: { ...f, ref: e.target.value } })} style={{ width: 130, padding: '6px 8px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
                    <button style={btn} disabled={!f.amount} onClick={() => run(() => api.post('/billing/admin/payouts', { doctor_id: p.doctor_id, amount_paise: Math.round(Number(f.amount) * 100), reference: f.ref }), `Payout recorded for ${p.full_name}.`).then(() => setPayout({ ...payout, [p.doctor_id]: { amount: '', ref: '' } }))}>Record</button>
                  </div></td>
                </tr>);
            })}</tbody>
          </table></div>
        )}
        <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 8 }}>Send the money by bank transfer first, then record it here with the UTR. Payouts cannot exceed the balance.</div>
      </div>)}
    </div>
  );
}
