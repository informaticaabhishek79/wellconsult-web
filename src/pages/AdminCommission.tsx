import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { Badge } from './AdminReview';

const card: any = { background: '#fff', border: '1px solid #E6ECF5', borderRadius: 16, padding: 18, boxShadow: '0 2px 10px rgba(30,64,120,.05)' };

export default function AdminCommission() {
  const qc = useQueryClient();
  const { data: setting } = useQuery({ queryKey: ['admin-commission'], queryFn: async () => (await api.get('/admin/settings/commission')).data.data });
  const { data: doctors } = useQuery({ queryKey: ['admin-review', 'all'], queryFn: async () => (await api.get('/admin/review/doctors', { params: { status: 'all' } })).data.data as any[] });
  const [pct, setPct] = useState('');
  const [rates, setRates] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { if (setting) setPct(String(setting.default_pct)); }, [setting]);

  const save = async () => {
    setMsg(null);
    try {
      await api.put('/admin/settings/commission', { default_pct: Number(pct) });
      qc.invalidateQueries({ queryKey: ['admin-commission'] }); qc.invalidateQueries({ queryKey: ['admin-review'] });
      setMsg({ ok: true, text: `Default commission set to ${Number(pct)}%. Doctors on the default must accept the new rate; their old rate applies until they do.` });
    } catch (e: any) { setMsg({ ok: false, text: e?.response?.data?.error?.message || 'Could not save.' }); }
  };

  const setDoctor = async (id: string, value: number | null) => {
    setMsg(null);
    try { await api.put(`/admin/doctors/${id}/commission`, { pct: value }); qc.invalidateQueries({ queryKey: ['admin-review'] }); setRates(r => ({ ...r, [id]: '' })); }
    catch (e: any) { setMsg({ ok: false, text: e?.response?.data?.error?.message || 'Could not save.' }); }
  };

  const example = 500, cut = (example * (Number(pct) || 0)) / 100;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={card}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0F1F4B', marginBottom: 6 }}>Platform commission (default)</div>
        <div style={{ fontSize: 13, color: '#64748B', marginBottom: 14 }}>Charged on every consultation fee. Doctors must accept the rate before they can be verified.</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative' }}>
            <input type="number" min={0} max={60} step={0.5} value={pct} onChange={e => setPct(e.target.value)} style={{ width: 120, padding: '10px 30px 10px 12px', borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 18, fontWeight: 800 }} />
            <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontWeight: 800, color: '#64748B' }}>%</span>
          </div>
          <button onClick={save} disabled={pct === '' || Number(pct) === setting?.default_pct} style={{ padding: '11px 20px', borderRadius: 10, border: 'none', background: '#0A7B6C', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', opacity: pct === '' || Number(pct) === setting?.default_pct ? 0.5 : 1 }}>Save</button>
          <span style={{ fontSize: 13, color: '#3B4A6B' }}>On a ₹{example} consultation: platform ₹{cut.toFixed(0)}, doctor ₹{(example - cut).toFixed(0)}</span>
        </div>
        {msg && <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 12, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#065F46' : '#991B1B', fontSize: 13.5 }}>{msg.text}</div>}
      </div>

      <div style={card}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0F1F4B', marginBottom: 12 }}>Commission by doctor</div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#64748B', fontSize: 12, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                {['Doctor', 'Status', 'Rate offered', 'Doctor response', 'Custom rate'].map(h => <th key={h} style={{ padding: '8px 10px', borderBottom: '1px solid #E6ECF5' }}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {(doctors || []).map(d => (
                <tr key={d.id}>
                  <td style={{ padding: '10px', borderBottom: '1px solid #F1F5F9', fontWeight: 700, color: '#0F1F4B' }}>{d.full_name}</td>
                  <td style={{ padding: '10px', borderBottom: '1px solid #F1F5F9' }}><Badge s={d.profile_status} /></td>
                  <td style={{ padding: '10px', borderBottom: '1px solid #F1F5F9' }}>{d.offered_pct}% {d.commission_pct == null && <span style={{ color: '#94A3B8', fontSize: 12 }}>default</span>}</td>
                  <td style={{ padding: '10px', borderBottom: '1px solid #F1F5F9', textTransform: 'capitalize', fontWeight: 600, color: d.commission_status === 'accepted' ? '#065F46' : d.commission_status === 'declined' ? '#991B1B' : '#92400E' }}>
                    {d.commission_status}{d.commission_accepted_pct != null && Number(d.commission_accepted_pct) !== d.offered_pct ? ` (${Number(d.commission_accepted_pct)}%)` : ''}
                  </td>
                  <td style={{ padding: '10px', borderBottom: '1px solid #F1F5F9' }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input type="number" min={0} max={60} step={0.5} placeholder={String(d.offered_pct)} value={rates[d.id] ?? ''} onChange={e => setRates(r => ({ ...r, [d.id]: e.target.value }))} style={{ width: 80, padding: '6px 8px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
                      <button disabled={!rates[d.id]} onClick={() => setDoctor(d.id, Number(rates[d.id]))} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>Set</button>
                      {d.commission_pct != null && <button onClick={() => setDoctor(d.id, null)} style={{ background: 'none', border: 'none', color: '#0A7B6C', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>Default</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
