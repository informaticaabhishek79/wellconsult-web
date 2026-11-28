import { useState } from 'react';
import { useT } from '../i18n';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pill, Plus, Check, X, Clock, AlertTriangle } from 'lucide-react';
import { api } from '../api';

const card: any = { background: '#fff', border: '1px solid #E6ECF5', borderRadius: 18, padding: 18, boxShadow: '0 2px 12px rgba(30,64,120,.05)' };
const inp: any = { padding: '9px 12px', borderRadius: 10, border: '1.5px solid var(--border)', fontSize: 14, fontFamily: 'var(--font-body)', boxSizing: 'border-box', outline: 'none' };
const fmtTime = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const fmtDate = (d?: string | null) => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';

export default function MedicinesPage() {
  const t = useT();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['medicines'], queryFn: async () => (await api.get('/clinical/me/medicines')).data.data, refetchInterval: 60000 });
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ medicine_name: '', dosage: '', frequency: 'once a day', duration_days: '' });
  const [warn, setWarn] = useState<any[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [times, setTimes] = useState<string[]>([]);
  const refresh = () => qc.invalidateQueries({ queryKey: ['medicines'] });

  const mark = async (d: any, status: 'taken' | 'skipped') => {
    try { await api.post('/clinical/me/doses', { schedule_id: d.schedule_id, due_at: d.due_at, status }); refresh(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Could not save.'); }
  };
  const add = async () => {
    try {
      const { data: r } = await api.post('/clinical/me/medicines', { ...form, duration_days: form.duration_days ? Number(form.duration_days) : undefined });
      setWarn(r.data.allergy_warnings || []);
      setForm({ medicine_name: '', dosage: '', frequency: 'once a day', duration_days: '' });
      if (!r.data.allergy_warnings?.length) setAdding(false);
      refresh();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Could not add.'); }
  };
  const patch = async (id: number, body: any) => {
    try { await api.patch(`/clinical/me/medicines/${id}`, body); setEditing(null); refresh(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Could not save.'); }
  };

  const today = data?.today || [];
  const running = (data?.schedules || []).filter((m: any) => m.running);
  const other = (data?.schedules || []).filter((m: any) => !m.running);
  const adh = data?.adherence_7d;
  const pct = adh?.total ? Math.round(adh.taken / adh.total * 100) : null;

  return (
    <div className="page-bg" style={{ padding: '28px 24px', fontFamily: 'var(--font-body)' }}>
      <div style={{ maxWidth: 920, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 800, color: '#0F1F4B', margin: 0 }}>{t('Medicines')}</h1>
            <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{t('Doses from your prescriptions, with reminders on your phone.')}</div>
          </div>
          <button onClick={() => { setAdding(!adding); setWarn([]); }} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', borderRadius: 12, border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}><Plus size={16} /> {t('Add a medicine')}</button>
        </div>

        {data?.allergies?.length > 0 && <div style={{ marginBottom: 14, padding: '9px 14px', borderRadius: 12, background: '#FEF2F2', color: '#991B1B', fontSize: 13.5 }}>⚠ Your recorded allergies: <b>{data.allergies.join(', ')}</b>. Always tell a new doctor or chemist.</div>}

        {adding && (
          <div style={{ ...card, marginBottom: 16 }}>
            <div style={{ fontWeight: 800, color: '#0F1F4B', marginBottom: 10 }}>Add a medicine you take (not prescribed here)</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 8 }}>
              <input style={inp} placeholder="Medicine name *" value={form.medicine_name} onChange={e => setForm({ ...form, medicine_name: e.target.value })} />
              <input style={inp} placeholder="Dose, e.g. 1 tablet" value={form.dosage} onChange={e => setForm({ ...form, dosage: e.target.value })} />
              <select style={inp} value={form.frequency} onChange={e => setForm({ ...form, frequency: e.target.value })}>
                <option value="once a day">Once a day (8 am)</option><option value="1-0-1">Twice a day (8 am, 9 pm)</option>
                <option value="1-1-1">Three times (8 am, 2 pm, 9 pm)</option><option value="at bedtime">At bedtime (10 pm)</option><option value="SOS">Only when needed</option>
              </select>
              <input style={inp} type="number" placeholder="For how many days? (blank = ongoing)" value={form.duration_days} onChange={e => setForm({ ...form, duration_days: e.target.value })} />
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 8 }}>Don't start or stop prescription medicines without asking your doctor.</div>
            <button disabled={!form.medicine_name.trim()} onClick={add} style={{ marginTop: 10, padding: '9px 16px', borderRadius: 10, border: 'none', background: form.medicine_name.trim() ? 'var(--primary)' : 'var(--border)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Add</button>
          </div>
        )}
        {warn.length > 0 && (
          <div style={{ marginBottom: 16, padding: 14, borderRadius: 14, background: '#FEF2F2', border: '1.5px solid #FCA5A5', color: '#7F1D1D', fontSize: 13.5 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 800, marginBottom: 4 }}><AlertTriangle size={16} /> Check with a doctor before taking this</div>
            {warn.map((w, i) => <div key={i}>• {w.reason}</div>)}
            <div style={{ marginTop: 6 }}>It's been added to your list. Remove it below if you decide not to take it.</div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)', gap: 16 }} className="med-grid">
          <div style={card}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 800, color: '#0F1F4B', marginBottom: 12 }}><Clock size={18} /> {t('Today')}</div>
            {isLoading && <div style={{ color: 'var(--text-muted)' }}>Loading…</div>}
            {!isLoading && !today.length && <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>{t('No doses scheduled today.')}</div>}
            {today.map((d: any) => {
              const done = d.status === 'taken' || d.status === 'skipped';
              return (
                <div key={d.schedule_id + d.due_at} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid #F1F5F9', opacity: done ? .6 : 1 }}>
                  <div style={{ width: 70, fontSize: 13.5, fontWeight: 800, color: d.status === 'due' ? '#B45309' : '#0F1F4B' }}>{fmtTime(d.time)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, color: '#0F1F4B', textDecoration: d.status === 'skipped' ? 'line-through' : 'none' }}>{d.medicine_name}</div>
                    {d.dosage && <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{d.dosage}</div>}
                  </div>
                  {d.status === 'taken' ? <span style={{ color: '#16A34A', fontWeight: 700, fontSize: 13 }}>✓ {t('Taken')}</span>
                    : d.status === 'skipped' ? <span style={{ color: '#64748B', fontWeight: 700, fontSize: 13 }}>{t('Skipped')}</span>
                    : <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => mark(d, 'taken')} title="Taken" style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '7px 12px', borderRadius: 10, border: 'none', background: d.status === 'due' ? '#16A34A' : '#DCFCE7', color: d.status === 'due' ? '#fff' : '#166534', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}><Check size={14} /> {t('Taken')}</button>
                        <button onClick={() => mark(d, 'skipped')} title="Skip" style={{ padding: '7px 9px', borderRadius: 10, border: '1px solid var(--border)', background: '#fff', cursor: 'pointer' }}><X size={14} /></button>
                      </div>}
                </div>
              );
            })}
          </div>
          <div style={card}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0F1F4B', marginBottom: 8 }}>{t('Last 7 days')}</div>
            <div style={{ fontSize: 38, fontWeight: 800, color: pct == null ? '#94A3B8' : pct >= 80 ? '#16A34A' : '#B45309', fontFamily: 'var(--font-display)' }}>{pct == null ? '—' : `${pct}%`}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{adh?.total ? `${adh.taken} of ${adh.total} reminded doses marked taken` : 'Mark doses as taken to see how you\'re doing.'}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 12, lineHeight: 1.5 }}>Reminders arrive as notifications in the Deemona Doctors app. On the website, check this page.</div>
          </div>
        </div>

        <div style={{ ...card, marginTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 800, color: '#0F1F4B', marginBottom: 10 }}><Pill size={18} /> {t('Current medicines')}</div>
          {!running.length && <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>None right now.</div>}
          {running.map((m: any) => (
            <div key={m.id} style={{ padding: '12px 0', borderBottom: '1px solid #F1F5F9' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#0F1F4B' }}>{m.medicine_name} {m.dosage && <span style={{ fontWeight: 500, color: 'var(--text-secondary)', fontSize: 13 }}>· {m.dosage}</span>}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {m.times?.length ? m.times.map(fmtTime).join(', ') : 'Only when needed (no reminders)'} · {m.end_date ? `until ${fmtDate(m.end_date)}` : 'ongoing'}
                    {m.source === 'prescription' ? ` · prescribed${m.doctor_name ? ' by ' + m.doctor_name : ''}` : ' · added by you'}
                  </div>
                  {m.instructions && <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{m.instructions}</div>}
                </div>
                <button onClick={() => { setEditing(m.id); setTimes(m.times || []); }} style={{ padding: '6px 12px', borderRadius: 9, border: '1px solid var(--border)', background: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>{t('Change times')}</button>
                <button onClick={() => { if (window.confirm(m.source === 'prescription' ? `Stop reminders for ${m.medicine_name}? Ask your doctor before stopping a prescribed medicine early.` : `Remove ${m.medicine_name}?`)) patch(m.id, { active: false }); }}
                  style={{ padding: '6px 12px', borderRadius: 9, border: '1px solid #FCA5A5', background: '#fff', color: '#B91C1C', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>{t('Stop')}</button>
              </div>
              {editing === m.id && (
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
                  {times.map((t, i) => <input key={i} type="time" value={t} onChange={e => setTimes(times.map((x, j) => j === i ? e.target.value : x))} style={{ ...inp, padding: '6px 8px' }} />)}
                  <button onClick={() => setTimes([...times, '12:00'])} style={{ padding: '6px 10px', borderRadius: 9, border: '1px dashed var(--border)', background: '#fff', cursor: 'pointer' }}>+ time</button>
                  {times.length > 0 && <button onClick={() => setTimes(times.slice(0, -1))} style={{ padding: '6px 10px', borderRadius: 9, border: '1px solid var(--border)', background: '#fff', cursor: 'pointer' }}>− time</button>}
                  <button onClick={() => patch(m.id, { times })} style={{ padding: '6px 14px', borderRadius: 9, border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Save</button>
                  <button onClick={() => setEditing(null)} style={{ padding: '6px 10px', borderRadius: 9, border: 'none', background: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>Cancel</button>
                </div>
              )}
            </div>
          ))}
          {other.length > 0 && <>
            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-muted)', margin: '14px 0 4px' }}>FINISHED OR STOPPED (LAST 2 WEEKS)</div>
            {other.map((m: any) => <div key={m.id} style={{ fontSize: 13.5, color: 'var(--text-secondary)', padding: '4px 0' }}>{m.medicine_name}{m.end_date ? ` · ended ${fmtDate(m.end_date)}` : ' · stopped'}</div>)}
          </>}
        </div>
      </div>
      <style>{'@media (max-width:760px){.med-grid{grid-template-columns:1fr !important}}'}</style>
    </div>
  );
}
