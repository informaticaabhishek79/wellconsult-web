import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useT } from '../i18n';
import ReadingsChart from '../components/ReadingsChart';

export const METRICS: { kind: string; title: string; unit: string; band?: [number, number]; color: string }[] = [
  { kind: 'bp', title: 'Blood pressure', unit: 'mmHg', band: [80, 120], color: '#DC2626' },
  { kind: 'sugar', title: 'Blood sugar', unit: 'mg/dL', band: [70, 140], color: '#B45309' },
  { kind: 'weight', title: 'Weight', unit: 'kg', color: '#2563EB' },
  { kind: 'temp', title: 'Temperature', unit: '°F', band: [97, 99.5], color: '#EA580C' },
  { kind: 'spo2', title: 'Oxygen (SpO₂)', unit: '%', band: [95, 100], color: '#0369A1' },
  { kind: 'pulse', title: 'Pulse', unit: '/min', band: [60, 100], color: '#7C3AED' },
];
const LEVEL: Record<string, { bg: string; fg: string }> = {
  ok: { bg: '#F0FDF4', fg: '#166534' }, watch: { bg: '#FFFBEB', fg: '#92400E' }, high: { bg: '#FEF2F2', fg: '#B91C1C' },
  low: { bg: '#EFF6FF', fg: '#1D4ED8' }, urgent: { bg: '#DC2626', fg: '#fff' },
};
const fmtVal = (r: any) => r.kind === 'bp' ? `${r.value}/${r.value2}` : `${r.value}`;
const card: any = { background: '#fff', border: '1px solid #E6ECF5', borderRadius: 18, padding: 16, boxShadow: '0 2px 12px rgba(30,64,120,.05)' };
const inp: any = { padding: '9px 12px', borderRadius: 10, border: '1.5px solid var(--border)', fontSize: 14, fontFamily: 'var(--font-body)', boxSizing: 'border-box', width: '100%' };

export function ReadingsPanel({ data, onDelete, compact }: { data: any; onDelete?: (id: number) => void; compact?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fill,minmax(300px,1fr))', gap: 14 }}>
      {METRICS.map(m => {
        const rs = (data?.readings || []).filter((r: any) => r.kind === m.kind);
        const last = data?.latest?.[m.kind];
        if (compact && !last) return null;
        const lv = last ? LEVEL[last.status.level] : null;
        return (
          <div key={m.kind} style={card}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <div style={{ flex: 1, fontSize: 14, fontWeight: 800, color: '#0F1F4B' }}>{t(m.title)}</div>
              {last && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{new Date(last.taken_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>}
            </div>
            {last ? <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '4px 0 8px' }}>
                <span style={{ fontSize: 26, fontWeight: 800, color: '#0F1F4B', fontFamily: 'var(--font-display)' }}>{fmtVal(last)}</span>
                <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{m.unit}</span>
                <span style={{ marginLeft: 'auto', padding: '3px 9px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: lv!.bg, color: lv!.fg }}>{last.status.label}</span>
              </div>
              {rs.length > 1 && <ReadingsChart points={rs.map((r: any) => ({ t: new Date(r.taken_at).getTime(), v: r.value, v2: r.value2 }))} band={m.kind === 'bp' ? undefined : m.band} color={m.color} height={compact ? 110 : 140} />}
              {!compact && onDelete && (
                <button onClick={() => setOpen(open === m.kind ? null : m.kind)} style={{ marginTop: 6, border: 'none', background: 'none', color: 'var(--primary)', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', padding: 0 }}>
                  {open === m.kind ? 'Hide readings' : `All readings (${rs.length})`}</button>
              )}
              {open === m.kind && [...rs].reverse().map((r: any) => (
                <div key={r.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, padding: '5px 0', borderTop: '1px solid #F1F5F9' }}>
                  <span style={{ width: 95, color: 'var(--text-muted)' }}>{new Date(r.taken_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <b style={{ width: 60 }}>{fmtVal(r)}</b>
                  <span style={{ flex: 1, color: LEVEL[r.status.level].fg === '#fff' ? '#B91C1C' : LEVEL[r.status.level].fg }}>{r.status.label}{r.context ? ` · ${r.context.replace('_', ' ')}` : ''}{r.source === 'assessment' ? ' · from form' : ''}</span>
                  {onDelete && <button aria-label="Delete" onClick={() => { if (window.confirm('Delete this reading?')) onDelete(r.id); }} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#94A3B8' }}><Trash2 size={14} /></button>}
                </div>
              ))}
            </> : <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>{t('No readings yet')}</div>}
          </div>
        );
      })}
    </div>
  );
}

export default function HealthTrackerPage() {
  const t = useT();
  const qc = useQueryClient();
  const [days, setDays] = useState(90);
  const { data } = useQuery({ queryKey: ['readings', days], queryFn: async () => (await api.get('/tracker/me/readings', { params: { days } })).data.data });
  const [f, setF] = useState<any>({ kind: 'bp', value: '', value2: '', context: 'fasting', when: '' });
  const [msg, setMsg] = useState<{ ok: boolean; t: string; urgent?: boolean } | null>(null);
  const save = async () => {
    setMsg(null);
    try {
      const { data: r } = await api.post('/tracker/me/readings', { kind: f.kind, value: f.value, value2: f.value2, context: f.context, taken_at: f.when ? new Date(f.when).toISOString() : undefined });
      setMsg({ ok: true, t: `Saved: ${r.data.status.label}`, urgent: r.data.status.level === 'urgent' });
      setF({ ...f, value: '', value2: '' });
      qc.invalidateQueries({ queryKey: ['readings'] });
    } catch (e: any) { setMsg({ ok: false, t: e?.response?.data?.error?.message || 'Could not save.' }); }
  };
  const del = async (id: number) => { await api.delete(`/tracker/me/readings/${id}`).catch(() => {}); qc.invalidateQueries({ queryKey: ['readings'] }); };
  const m = METRICS.find(x => x.kind === f.kind)!;
  return (
    <div className="page-bg" style={{ padding: '28px 24px', fontFamily: 'var(--font-body)' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 800, color: '#0F1F4B', margin: 0 }}>{t('Health Tracker')}</h1>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>{t('Track BP, sugar, weight, temperature, oxygen and pulse. Your doctors see these too.')}</div>

        <div style={{ ...card, marginBottom: 16 }}>
          <div style={{ fontWeight: 800, color: '#0F1F4B', marginBottom: 10 }}><Plus size={15} style={{ verticalAlign: -2 }} /> {t('Add reading')}</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {METRICS.map(x => <button key={x.kind} onClick={() => setF({ ...f, kind: x.kind })} style={{ padding: '7px 12px', borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: 'pointer',
              border: `1.5px solid ${f.kind === x.kind ? 'var(--primary)' : 'var(--border)'}`, background: f.kind === x.kind ? 'var(--primary-light)' : '#fff', color: f.kind === x.kind ? 'var(--primary)' : 'var(--text-secondary)' }}>{t(x.title)}</button>)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, alignItems: 'end' }}>
            <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{f.kind === 'bp' ? 'Upper (systolic)' : `Value (${m.unit})`}
              <input type="number" inputMode="decimal" style={inp} value={f.value} onChange={e => setF({ ...f, value: e.target.value })} placeholder={f.kind === 'bp' ? '120' : f.kind === 'temp' ? '98.6' : ''} /></label>
            {f.kind === 'bp' && <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Lower (diastolic)
              <input type="number" inputMode="decimal" style={inp} value={f.value2} onChange={e => setF({ ...f, value2: e.target.value })} placeholder="80" /></label>}
            {f.kind === 'sugar' && <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>When
              <select style={inp} value={f.context} onChange={e => setF({ ...f, context: e.target.value })}>
                <option value="fasting">{t('Fasting')}</option><option value="after_meal">{t('After meal (2 hrs)')}</option><option value="random">{t('Random')}</option></select></label>}
            <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Taken at (blank = now)
              <input type="datetime-local" style={inp} value={f.when} onChange={e => setF({ ...f, when: e.target.value })} /></label>
            <button disabled={!f.value} onClick={save} style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: f.value ? 'var(--primary)' : 'var(--border)', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>{t('Save')}</button>
          </div>
          {msg && <div style={{ marginTop: 10, padding: msg.urgent ? '10px 12px' : 0, borderRadius: 10, background: msg.urgent ? '#FEF2F2' : 'none', fontSize: 13.5, fontWeight: 600, color: msg.urgent ? '#B91C1C' : msg.ok ? '#166534' : 'var(--error)' }}>
            {msg.t}{msg.urgent && <> · <a href="tel:112" style={{ color: '#B91C1C' }}>Call 112</a> if you feel unwell.</>}</div>}
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
          {[30, 90, 365].map(d => <button key={d} onClick={() => setDays(d)} style={{ padding: '6px 12px', borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', border: `1.5px solid ${days === d ? 'var(--primary)' : 'var(--border)'}`, background: days === d ? 'var(--primary-light)' : '#fff', color: days === d ? 'var(--primary)' : 'var(--text-secondary)' }}>{d === 365 ? '1 year' : `${d} days`}</button>)}
        </div>
        <ReadingsPanel data={data} onDelete={del} />
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 14 }}>Ranges are general adult guidance, not a diagnosis. BMI uses Asian cut-offs. Ask your doctor what's right for you.</div>
      </div>
    </div>
  );
}
