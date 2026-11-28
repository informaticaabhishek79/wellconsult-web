import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X, CalendarOff } from 'lucide-react';
import { api } from '../api';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const card: any = { background: '#fff', border: '1px solid #E6ECF5', borderRadius: 18, padding: 18, boxShadow: '0 2px 12px rgba(30,64,120,.05)' };
const inp: any = { padding: '7px 9px', borderRadius: 9, border: '1.5px solid var(--border)', fontSize: 13.5, fontFamily: 'var(--font-body)' };
const istDate = (n = 0) => new Date(Date.now() + 330 * 60000 + n * 86400000).toISOString().slice(0, 10);
const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const ampm = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`; };

export default function DoctorSchedulePage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['schedule'], queryFn: async () => (await api.get('/schedule/me')).data.data });
  const [weekly, setWeekly] = useState<Record<number, { from: string; to: string }[]>>({});
  const [len, setLen] = useState(30);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string; conflicts?: any[] } | null>(null);
  const [off, setOff] = useState<any>({ off_date: istDate(1), to_date: '', partial: false, from_time: '09:00', to_time: '13:00', reason: '' });
  useEffect(() => { if (data && !dirty) { setWeekly(data.weekly); setLen(data.slot_minutes); } }, [data]);
  const refresh = () => qc.invalidateQueries({ queryKey: ['schedule'] });

  const setRange = (d: number, i: number, k: 'from' | 'to', v: string) => { setDirty(true); setWeekly(w => ({ ...w, [d]: w[d].map((r, j) => j === i ? { ...r, [k]: v } : r) })); };
  const addRange = (d: number) => { setDirty(true); setWeekly(w => ({ ...w, [d]: [...(w[d] || []), (w[d] || []).length ? { from: '17:00', to: '20:00' } : { from: '09:00', to: '13:00' }] })); };
  const delRange = (d: number, i: number) => { setDirty(true); setWeekly(w => ({ ...w, [d]: w[d].filter((_, j) => j !== i) })); };
  const copyToWeekdays = (d: number) => { setDirty(true); setWeekly(w => { const n = { ...w }; for (let x = 1; x <= 5; x++) n[x] = (w[d] || []).map(r => ({ ...r })); return n; }); };

  const saveWeekly = async () => {
    setMsg(null);
    try {
      const { data: r } = await api.put('/schedule/me/weekly', { slot_minutes: len, weekly });
      setDirty(false); refresh();
      setMsg({ ok: true, t: `Saved. ${r.data.slots} bookable slots a week.`, conflicts: r.data.conflicts });
    } catch (e: any) { setMsg({ ok: false, t: e?.response?.data?.error?.message || 'Could not save.' }); }
  };
  const addOff = async () => {
    setMsg(null);
    try {
      const { data: r } = await api.post('/schedule/me/time-off', { off_date: off.off_date, to_date: off.to_date || undefined, from_time: off.partial ? off.from_time : undefined, to_time: off.partial ? off.to_time : undefined, reason: off.reason });
      refresh(); setMsg({ ok: true, t: `Time off saved (${r.data.days} day${r.data.days > 1 ? 's' : ''}).`, conflicts: r.data.conflicts });
    } catch (e: any) { setMsg({ ok: false, t: e?.response?.data?.error?.message || 'Could not save.' }); }
  };
  const delOff = async (id: number) => { await api.delete(`/schedule/me/time-off/${id}`).catch(() => {}); refresh(); };

  // Next 14 days: hours, time off and bookings at a glance.
  const days = Array.from({ length: 14 }, (_, i) => istDate(i));
  const slotsPerWeek = Object.values(weekly).reduce((n, rs) => n + rs.reduce((m, r) => m + Math.max(0, Math.floor((toMin(r.to) - toMin(r.from)) / len)), 0), 0);

  return (
    <div className="page-bg" style={{ padding: '28px 24px', fontFamily: 'var(--font-body)' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 800, color: '#0F1F4B', margin: 0 }}>Schedule</h1>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>Set the hours patients can book you, and block days or hours off. Changes never cancel existing bookings; any that clash are listed so you can reschedule or cancel them.</div>
        {msg && (
          <div style={{ ...card, marginBottom: 14, background: msg.ok ? '#F0FDF4' : '#FEF2F2', borderColor: msg.ok ? '#BBF7D0' : '#FCA5A5', color: msg.ok ? '#166534' : '#B91C1C', fontSize: 14 }}>
            {msg.t}
            {msg.conflicts?.length ? <div style={{ color: '#92400E', marginTop: 6 }}>⚠ These bookings fall outside your hours now. Please reschedule or cancel them from Appointments:
              {msg.conflicts.map((c: any) => <div key={c.id}>• {fmt(c.appt_date)} {ampm(c.appt_time)}: {c.patient_name}</div>)}</div> : null}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,1fr)', gap: 16 }} className="sched-grid">
          <div style={card}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, fontSize: 16, fontWeight: 800, color: '#0F1F4B' }}>Weekly hours</div>
              <label style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Appointment length{' '}
                <select style={inp} value={len} onChange={e => { setLen(Number(e.target.value)); setDirty(true); }}>{[15, 20, 30, 45, 60].map(m => <option key={m} value={m}>{m} min</option>)}</select></label>
            </div>
            {DAYS.map((name, d) => (
              <div key={d} style={{ display: 'flex', gap: 10, padding: '9px 0', borderTop: '1px solid #F1F5F9', alignItems: 'flex-start' }}>
                <div style={{ width: 92, fontSize: 14, fontWeight: 700, color: (weekly[d] || []).length ? '#0F1F4B' : '#94A3B8', paddingTop: 6 }}>{name}</div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {!(weekly[d] || []).length && <div style={{ fontSize: 13, color: '#94A3B8', paddingTop: 6 }}>Not available</div>}
                  {(weekly[d] || []).map((r, i) => (
                    <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input type="time" step={900} style={inp} value={r.from} onChange={e => setRange(d, i, 'from', e.target.value)} />
                      <span style={{ color: '#94A3B8' }}>to</span>
                      <input type="time" step={900} style={inp} value={r.to} onChange={e => setRange(d, i, 'to', e.target.value)} />
                      <button aria-label="Remove" onClick={() => delRange(d, i)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#94A3B8' }}><X size={16} /></button>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                  <button onClick={() => addRange(d)} style={{ display: 'flex', alignItems: 'center', gap: 3, border: 'none', background: 'none', color: 'var(--primary)', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}><Plus size={13} /> Hours</button>
                  {d === 1 && (weekly[1] || []).length > 0 && <button onClick={() => copyToWeekdays(1)} style={{ border: 'none', background: 'none', color: 'var(--text-muted)', fontSize: 12, cursor: 'pointer' }}>Copy to Mon–Fri</button>}
                </div>
              </div>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <div style={{ flex: 1, fontSize: 13, color: 'var(--text-muted)' }}>{slotsPerWeek} bookable slots a week</div>
              <button disabled={!dirty} onClick={saveWeekly} style={{ padding: '10px 18px', borderRadius: 10, border: 'none', background: dirty ? 'var(--primary)' : 'var(--border)', color: '#fff', fontWeight: 800, cursor: dirty ? 'pointer' : 'default' }}>Save hours</button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={card}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 800, color: '#0F1F4B', marginBottom: 10 }}><CalendarOff size={18} /> Time off</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>From<input type="date" min={istDate()} style={{ ...inp, width: '100%' }} value={off.off_date} onChange={e => setOff({ ...off, off_date: e.target.value })} /></label>
                <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>To (optional)<input type="date" min={off.off_date} style={{ ...inp, width: '100%' }} value={off.to_date} onChange={e => setOff({ ...off, to_date: e.target.value })} /></label>
              </div>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, marginTop: 8, color: 'var(--text-secondary)' }}><input type="checkbox" checked={off.partial} onChange={e => setOff({ ...off, partial: e.target.checked })} /> Only part of the day</label>
              {off.partial && <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6 }}>
                <input type="time" style={inp} value={off.from_time} onChange={e => setOff({ ...off, from_time: e.target.value })} /> to
                <input type="time" style={inp} value={off.to_time} onChange={e => setOff({ ...off, to_time: e.target.value })} /></div>}
              <input placeholder="Reason (only you see this)" style={{ ...inp, width: '100%', marginTop: 8, boxSizing: 'border-box' }} value={off.reason} onChange={e => setOff({ ...off, reason: e.target.value })} />
              <button onClick={addOff} style={{ marginTop: 10, padding: '9px 16px', borderRadius: 10, border: 'none', background: '#0F1F4B', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Block time</button>
              {(data?.time_off || []).length > 0 && <div style={{ marginTop: 12 }}>
                {data.time_off.map((o: any) => (
                  <div key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, padding: '6px 0', borderTop: '1px solid #F1F5F9' }}>
                    <span style={{ flex: 1 }}><b>{fmt(o.off_date)}</b> {o.from_time ? `${ampm(o.from_time)}–${ampm(o.to_time)}` : 'all day'}{o.reason ? ` · ${o.reason}` : ''}</span>
                    <button aria-label="Remove" onClick={() => delOff(o.id)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#94A3B8' }}><X size={15} /></button>
                  </div>
                ))}
              </div>}
            </div>
          </div>
        </div>

        <div style={{ ...card, marginTop: 16 }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: '#0F1F4B', marginBottom: 12 }}>Next 2 weeks</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 8 }} className="sched-cal">
            {days.map(d => {
              const dow = new Date(d + 'T00:00:00Z').getUTCDay();
              const hours = data?.weekly?.[dow] || [];
              const offs = (data?.time_off || []).filter((o: any) => o.off_date === d);
              const allOff = offs.some((o: any) => !o.from_time);
              const appts = (data?.appointments || []).filter((a: any) => a.appt_date === d);
              return (
                <div key={d} style={{ borderRadius: 12, padding: 8, minHeight: 96, background: allOff ? '#F8FAFC' : hours.length ? '#F0FDF4' : '#F8FAFC', border: `1px solid ${d === istDate() ? 'var(--primary)' : '#E6ECF5'}` }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#0F1F4B' }}>{fmt(d)}</div>
                  <div style={{ fontSize: 11.5, color: allOff ? '#B91C1C' : hours.length ? '#166534' : '#94A3B8', marginBottom: 4 }}>
                    {allOff ? 'Day off' : hours.length ? hours.map((h: any) => `${ampm(h.from)}–${ampm(h.to)}`).join(', ') : 'Closed'}</div>
                  {!allOff && offs.map((o: any) => <div key={o.id} style={{ fontSize: 11, color: '#B91C1C' }}>Off {ampm(o.from_time)}–{ampm(o.to_time)}</div>)}
                  {appts.map((a: any) => <div key={a.id} style={{ fontSize: 11.5, padding: '2px 6px', borderRadius: 6, background: a.status === 'confirmed' ? '#DBEAFE' : '#FEF3C7', color: '#0F1F4B', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ampm(a.appt_time)} {a.patient_name}</div>)}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <style>{'@media (max-width:860px){.sched-grid{grid-template-columns:1fr !important}.sched-cal{grid-template-columns:repeat(2,minmax(0,1fr)) !important}}'}</style>
    </div>
  );
}
