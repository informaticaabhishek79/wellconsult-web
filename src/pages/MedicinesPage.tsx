import { useState } from 'react';
import { useT } from '../i18n';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pill, Plus, Check, X, Clock, AlertTriangle, BellRing, Sparkles, CalendarCheck, Pencil, Square, Sun, Moon, Sunrise, History } from 'lucide-react';
import { api } from '../api';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

const FONT = 'Inter,ui-sans-serif,system-ui,sans-serif';
const inp: any = { padding: '12px 13px', borderRadius: 12, border: '1.5px solid #E6E1F4', background: '#FCFBFF', fontSize: 14, fontFamily: FONT, boxSizing: 'border-box', outline: 'none', color: '#1B1446', width: '100%' };
const fmtTime = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const fmtDate = (d?: string | null) => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
const partOfDay = (t: string) => { const h = Number(t.split(':')[0]); return h < 12 ? { Icon: Sunrise, label: 'Morning', c: '#D97706' } : h < 17 ? { Icon: Sun, label: 'Afternoon', c: '#EA580C' } : { Icon: Moon, label: 'Evening', c: '#6D28D9' }; };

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
  const takenToday = today.filter((d: any) => d.status === 'taken').length;
  const ring = pct ?? 0, R = 46, C = 2 * Math.PI * R;

  return (
    <div className="md-page">
      <style>{CSS}</style>

      <section className="md-hero">
        <div className="md-hero-text">
          <span className="md-eyebrow"><Pill size={13} /> Your medicine cabinet</span>
          <h1>{t('Medicines')}</h1>
          <p>{t('Doses from your prescriptions, with reminders on your phone.')}</p>
          <div className="md-hero-stats">
            <div><b>{today.length}</b><span>doses today</span></div>
            <div><b>{takenToday}</b><span>taken today</span></div>
            <div><b>{running.length}</b><span>current medicines</span></div>
          </div>
          <button className="md-btn-white" onClick={() => { setAdding(!adding); setWarn([]); }}><Plus size={17} /> {t('Add a medicine')}</button>
        </div>
        <StockPhoto src={PHOTOS.clinic} w={900} alt="Doctor explaining a prescription" className="md-hero-photo" position="center 30%">
          <div className="md-photo-chip"><BellRing size={16} /> Reminders on your phone</div>
        </StockPhoto>
      </section>

      {data?.allergies?.length > 0 && <div className="md-allergy"><AlertTriangle size={18} /><span>Your recorded allergies: <b>{data.allergies.join(', ')}</b>. Always tell a new doctor or chemist.</span></div>}

      {adding && (
        <section className="md-card md-add">
          <div className="md-card-head">
            <span className="md-head-icon"><Plus size={18} /></span>
            <div><div className="md-kicker">Add your own</div><h2>Add a medicine you take (not prescribed here)</h2></div>
            <button className="md-x" onClick={() => setAdding(false)} aria-label="Close"><X size={17} /></button>
          </div>
          <div className="md-form">
            <label>Medicine name *<input style={inp} placeholder="e.g. Metformin 500" value={form.medicine_name} onChange={e => setForm({ ...form, medicine_name: e.target.value })} /></label>
            <label>Dose<input style={inp} placeholder="e.g. 1 tablet" value={form.dosage} onChange={e => setForm({ ...form, dosage: e.target.value })} /></label>
            <label>How often<select style={inp} value={form.frequency} onChange={e => setForm({ ...form, frequency: e.target.value })}>
              <option value="once a day">Once a day (8 am)</option><option value="1-0-1">Twice a day (8 am, 9 pm)</option>
              <option value="1-1-1">Three times (8 am, 2 pm, 9 pm)</option><option value="at bedtime">At bedtime (10 pm)</option><option value="SOS">Only when needed</option>
            </select></label>
            <label>For how many days?<input style={inp} type="number" placeholder="Blank = ongoing" value={form.duration_days} onChange={e => setForm({ ...form, duration_days: e.target.value })} /></label>
          </div>
          <div className="md-add-foot">
            <span><AlertTriangle size={14} /> Don't start or stop prescription medicines without asking your doctor.</span>
            <button className="md-btn-primary" disabled={!form.medicine_name.trim()} onClick={add}><Plus size={16} /> Add</button>
          </div>
        </section>
      )}
      {warn.length > 0 && (
        <div className="md-warn">
          <div className="md-warn-title"><AlertTriangle size={17} /> Check with a doctor before taking this</div>
          {warn.map((w, i) => <div key={i}>• {w.reason}</div>)}
          <div style={{ marginTop: 6 }}>It's been added to your list. Remove it below if you decide not to take it.</div>
        </div>
      )}

      <div className="md-grid">
        <section className="md-card">
          <div className="md-card-head">
            <span className="md-head-icon"><Clock size={18} /></span>
            <div><div className="md-kicker">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div><h2>{t('Today')}</h2></div>
          </div>
          {isLoading && <div className="md-muted">Loading…</div>}
          {!isLoading && !today.length && <div className="md-empty"><span><CalendarCheck size={24} /></span><b>{t('No doses scheduled today.')}</b><small>Doses from your prescriptions show up here with reminders.</small></div>}
          <div className="md-timeline">
            {today.map((d: any) => {
              const done = d.status === 'taken' || d.status === 'skipped';
              const pod = partOfDay(d.time);
              return (
                <div key={d.schedule_id + d.due_at} className={`md-dose ${done ? 'done' : ''} ${d.status === 'due' ? 'due' : ''}`}>
                  <div className="md-dose-time"><pod.Icon size={15} color={pod.c} /><b>{fmtTime(d.time)}</b></div>
                  <span className="md-dose-pill"><Pill size={16} /></span>
                  <div className="md-dose-text">
                    <b style={{ textDecoration: d.status === 'skipped' ? 'line-through' : 'none' }}>{d.medicine_name}</b>
                    {d.dosage && <small>{d.dosage}</small>}
                    {d.status === 'due' && <em>Due now</em>}
                  </div>
                  {d.status === 'taken' ? <span className="md-tag ok"><Check size={13} /> {t('Taken')}</span>
                    : d.status === 'skipped' ? <span className="md-tag skip">{t('Skipped')}</span>
                    : <div className="md-dose-actions">
                        <button className={`md-take ${d.status === 'due' ? 'strong' : ''}`} onClick={() => mark(d, 'taken')} title="Taken"><Check size={14} /> {t('Taken')}</button>
                        <button className="md-skip" onClick={() => mark(d, 'skipped')} title="Skip" aria-label="Skip"><X size={14} /></button>
                      </div>}
                </div>
              );
            })}
          </div>
        </section>

        <aside className="md-side">
          <section className="md-card md-adh">
            <div className="md-kicker">{t('Last 7 days')}</div>
            <div className="md-ring">
              <svg viewBox="0 0 110 110" width="128" height="128" aria-hidden="true">
                <circle cx="55" cy="55" r={R} fill="none" stroke="#F1EEF9" strokeWidth="11" />
                {pct != null && <circle cx="55" cy="55" r={R} fill="none" stroke={pct >= 80 ? '#16A34A' : '#D97706'} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(ring / 100) * C} ${C}`} transform="rotate(-90 55 55)" />}
              </svg>
              <div><b style={{ color: pct == null ? '#A3A0BD' : pct >= 80 ? '#16A34A' : '#B45309' }}>{pct == null ? '—' : `${pct}%`}</b><span>on time</span></div>
            </div>
            <p>{adh?.total ? `${adh.taken} of ${adh.total} reminded doses marked taken` : 'Mark doses as taken to see how you\'re doing.'}</p>
          </section>
          <StockPhoto src={PHOTOS.doctor} w={600} alt="Smiling doctor" className="md-tip" position="center 20%">
            <div className="md-tip-overlay">
              <span><BellRing size={17} /></span>
              <h3>Never miss a dose</h3>
              <p>Reminders arrive as notifications in the Deemona Doctors app. On the website, check this page.</p>
            </div>
          </StockPhoto>
        </aside>
      </div>

      <section className="md-card" style={{ marginTop: 18 }}>
        <div className="md-card-head">
          <span className="md-head-icon"><Pill size={18} /></span>
          <div><div className="md-kicker">Ongoing</div><h2>{t('Current medicines')}</h2></div>
          <span className="md-count">{running.length}</span>
        </div>
        {!running.length && <div className="md-empty"><span><Pill size={24} /></span><b>None right now.</b><small>Prescribed medicines appear here automatically.</small></div>}
        <div className="md-meds">
          {running.map((m: any) => (
            <div key={m.id} className="md-med">
              <div className="md-med-top">
                <span className={`md-med-icon ${m.source === 'prescription' ? 'rx' : ''}`}><Pill size={19} /></span>
                <div className="md-med-text">
                  <b>{m.medicine_name}{m.dosage && <small> · {m.dosage}</small>}</b>
                  <div className="md-chips">
                    {m.times?.length ? m.times.map((x: string) => <span key={x}><Clock size={12} /> {fmtTime(x)}</span>) : <span>Only when needed (no reminders)</span>}
                    <span>{m.end_date ? `until ${fmtDate(m.end_date)}` : 'ongoing'}</span>
                    <span className={m.source === 'prescription' ? 'rx' : ''}>{m.source === 'prescription' ? `prescribed${m.doctor_name ? ' by ' + m.doctor_name : ''}` : 'added by you'}</span>
                  </div>
                  {m.instructions && <div className="md-instr">{m.instructions}</div>}
                </div>
                <div className="md-med-actions">
                  <button className="md-btn-soft" onClick={() => { setEditing(m.id); setTimes(m.times || []); }}><Pencil size={13} /> {t('Change times')}</button>
                  <button className="md-btn-danger" onClick={() => { if (window.confirm(m.source === 'prescription' ? `Stop reminders for ${m.medicine_name}? Ask your doctor before stopping a prescribed medicine early.` : `Remove ${m.medicine_name}?`)) patch(m.id, { active: false }); }}><Square size={12} /> {t('Stop')}</button>
                </div>
              </div>
              {editing === m.id && (
                <div className="md-times">
                  {times.map((tm, i) => <input key={i} type="time" value={tm} onChange={e => setTimes(times.map((x, j) => j === i ? e.target.value : x))} style={{ ...inp, width: 130, padding: '8px 10px' }} />)}
                  <button className="md-btn-ghost" onClick={() => setTimes([...times, '12:00'])}>+ time</button>
                  {times.length > 0 && <button className="md-btn-ghost" onClick={() => setTimes(times.slice(0, -1))}>− time</button>}
                  <button className="md-btn-primary sm" onClick={() => patch(m.id, { times })}>Save</button>
                  <button className="md-btn-link" onClick={() => setEditing(null)}>Cancel</button>
                </div>
              )}
            </div>
          ))}
        </div>
        {other.length > 0 && <>
          <div className="md-finished-title"><History size={14} /> Finished or stopped (last 2 weeks)</div>
          <div className="md-finished">{other.map((m: any) => <span key={m.id}>{m.medicine_name}{m.end_date ? ` · ended ${fmtDate(m.end_date)}` : ' · stopped'}</span>)}</div>
        </>}
      </section>
    </div>
  );
}

const CSS = `
.md-page{max-width:1180px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:${FONT}}
.md-page *{box-sizing:border-box}
.md-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(260px,.8fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:18px}
.md-hero-text{padding:30px 32px}
.md-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.md-hero h1{font-size:34px;letter-spacing:-.9px;margin:14px 0 6px;color:#fff;font-weight:850;font-family:${FONT}}
.md-hero p{font-size:14.5px;line-height:1.6;color:#E4DDFF;margin:0 0 18px;max-width:440px}
.md-hero-stats{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px}
.md-hero-stats div{background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:9px 14px}
.md-hero-stats b{display:block;font-size:21px;color:#fff}.md-hero-stats span{font-size:12px;color:#DDD6FE}
.md-btn-white{display:inline-flex;align-items:center;gap:8px;border:0;background:#fff;color:#5B21B6;font:800 14px ${FONT};padding:12px 18px;border-radius:13px;cursor:pointer;box-shadow:0 10px 22px rgba(20,14,70,.2)}
.md-hero-photo{min-height:290px}
.md-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.md-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.md-allergy{display:flex;align-items:center;gap:10px;margin-bottom:16px;padding:12px 16px;border-radius:16px;background:#FEF2F2;border:1px solid #FECACA;color:#991B1B;font-size:13.5px}
.md-allergy svg{flex-shrink:0}
.md-card{background:#fff;border:1px solid #ECE8F7;border-radius:24px;padding:22px;box-shadow:0 10px 28px rgba(40,30,110,.06)}
.md-card-head{display:flex;align-items:center;gap:12px;margin-bottom:16px}
.md-card-head>div{flex:1;min-width:0}
.md-head-icon{width:42px;height:42px;border-radius:14px;background:linear-gradient(135deg,#7C3AED,#4F46E5);color:#fff;display:grid;place-items:center;flex-shrink:0;box-shadow:0 8px 18px rgba(109,40,217,.28)}
.md-kicker{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.md-page h2{font-size:18px;margin:3px 0 0;color:#1B1446;letter-spacing:-.3px;font-family:${FONT}}
.md-x{width:34px;height:34px;border-radius:10px;border:1px solid #ECE8F7;background:#fff;color:#5B5880;display:grid;place-items:center;cursor:pointer}
.md-count{font-size:12.5px;font-weight:800;color:#6D28D9;background:#F3EEFF;padding:5px 11px;border-radius:999px}
.md-add{margin-bottom:16px}
.md-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}
.md-form label{display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:700;color:#5B5880}
.md-page input:focus,.md-page select:focus{border-color:#8B5CF6!important;background:#fff!important;box-shadow:0 0 0 4px rgba(139,92,246,.13)}
.md-add-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px}
.md-add-foot span{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#8A87A8}
.md-btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:0;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;font:800 14px ${FONT};padding:11px 20px;border-radius:12px;cursor:pointer;box-shadow:0 8px 18px rgba(91,59,234,.28)}
.md-btn-primary.sm{padding:8px 15px;font-size:13px}
.md-btn-primary:disabled{background:#E7E3F2;color:#A29FBD;box-shadow:none;cursor:not-allowed}
.md-btn-soft{display:inline-flex;align-items:center;gap:6px;border:1px solid #E4DAFE;background:#F3EEFF;color:#5B21B6;font:700 12.5px ${FONT};padding:8px 12px;border-radius:10px;cursor:pointer;white-space:nowrap}
.md-btn-danger{display:inline-flex;align-items:center;gap:6px;border:1px solid #FECACA;background:#FEF2F2;color:#B91C1C;font:700 12.5px ${FONT};padding:8px 12px;border-radius:10px;cursor:pointer}
.md-btn-ghost{border:1.5px dashed #D9D1F2;background:#fff;color:#5B5880;font:700 12.5px ${FONT};padding:8px 12px;border-radius:10px;cursor:pointer}
.md-btn-link{border:0;background:none;color:#8A87A8;font:600 13px ${FONT};cursor:pointer}
.md-warn{margin-bottom:16px;padding:14px 16px;border-radius:16px;background:#FEF2F2;border:1.5px solid #FCA5A5;color:#7F1D1D;font-size:13.5px;line-height:1.55}
.md-warn-title{display:flex;gap:7px;align-items:center;font-weight:800;margin-bottom:4px}
.md-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(260px,.9fr);gap:18px;align-items:start}
.md-side{display:flex;flex-direction:column;gap:18px;min-width:0}
.md-muted{color:#8A87A8;font-size:14px}
.md-empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:26px 10px;text-align:center}
.md-empty span{width:52px;height:52px;border-radius:16px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:4px}
.md-empty b{font-size:15px}.md-empty small{font-size:13px;color:#8A87A8}
.md-timeline{display:flex;flex-direction:column;gap:8px}
.md-dose{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;border:1px solid #F1EEF9;background:#FCFBFF;transition:.15s}
.md-dose.due{border-color:#FCD34D;background:#FFFBEB}
.md-dose.done{opacity:.6}
.md-dose-time{display:flex;align-items:center;gap:6px;width:92px;flex-shrink:0}
.md-dose-time b{font-size:13.5px;color:#1B1446}
.md-dose-pill{width:36px;height:36px;border-radius:12px;background:#F1ECFF;color:#7C3AED;display:grid;place-items:center;flex-shrink:0}
.md-dose-text{flex:1;min-width:0}
.md-dose-text b{display:block;font-size:14.5px;color:#1B1446}
.md-dose-text small{display:block;font-size:12.5px;color:#8A87A8}
.md-dose-text em{display:inline-block;font-style:normal;font-size:11px;font-weight:800;color:#B45309;background:#FEF3C7;padding:2px 8px;border-radius:999px;margin-top:3px}
.md-dose-actions{display:flex;gap:6px}
.md-take{display:inline-flex;align-items:center;gap:5px;border:0;background:#DCFCE7;color:#166534;font:700 12.5px ${FONT};padding:8px 12px;border-radius:10px;cursor:pointer}
.md-take.strong{background:#16A34A;color:#fff;box-shadow:0 6px 14px rgba(22,163,74,.3)}
.md-skip{border:1px solid #E4DFF3;background:#fff;color:#5B5880;padding:7px 9px;border-radius:10px;cursor:pointer;display:grid;place-items:center}
.md-tag{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;font-weight:700;padding:5px 10px;border-radius:999px}
.md-tag.ok{background:#F0FDF4;color:#16A34A}.md-tag.skip{background:#F1F5F9;color:#64748B}
.md-adh{text-align:center}
.md-ring{position:relative;width:128px;height:128px;margin:10px auto}
.md-ring>div{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.md-ring b{font-size:28px;font-weight:850;line-height:1}.md-ring span{font-size:11.5px;color:#8A87A8;margin-top:2px}
.md-adh p{margin:4px 0 0;font-size:13px;color:#5B5880;line-height:1.5}
.md-tip{border-radius:24px;min-height:250px;box-shadow:0 12px 28px rgba(40,30,110,.12)}
.md-tip-overlay{position:absolute;inset:0;padding:18px;display:flex;flex-direction:column;justify-content:flex-end;color:#fff;background:linear-gradient(180deg,rgba(27,20,70,0) 15%,rgba(27,20,70,.93) 72%)}
.md-tip-overlay>span{width:36px;height:36px;border-radius:11px;background:rgba(255,255,255,.18);display:grid;place-items:center;margin-bottom:8px;backdrop-filter:blur(6px)}
.md-tip h3{margin:0 0 5px;font-size:16px;color:#fff}
.md-tip p{margin:0;font-size:12.5px;line-height:1.55;color:#E4DDFF}
.md-meds{display:flex;flex-direction:column;gap:10px}
.md-med{padding:14px;border-radius:18px;border:1px solid #F1EEF9;background:#FCFBFF}
.md-med-top{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap}
.md-med-icon{width:42px;height:42px;border-radius:14px;background:#ECFDF5;color:#059669;display:grid;place-items:center;flex-shrink:0}
.md-med-icon.rx{background:#F1ECFF;color:#7C3AED}
.md-med-text{flex:1;min-width:200px}
.md-med-text>b{display:block;font-size:15px;color:#1B1446}
.md-med-text>b small{font-weight:500;color:#6B6890;font-size:13px}
.md-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
.md-chips span{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#5B5880;background:#fff;border:1px solid #ECE8F7;padding:4px 9px;border-radius:9px}
.md-chips span.rx{background:#F5F1FF;border-color:#E4DAFE;color:#5B21B6}
.md-instr{font-size:12.5px;color:#8A87A8;margin-top:6px}
.md-med-actions{display:flex;gap:6px;flex-wrap:wrap}
.md-times{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-top:12px;padding-top:12px;border-top:1px dashed #E4DFF3}
.md-finished-title{display:flex;align-items:center;gap:6px;font-size:12px;letter-spacing:.8px;text-transform:uppercase;font-weight:800;color:#8A87A8;margin:18px 0 8px}
.md-finished{display:flex;flex-wrap:wrap;gap:7px}
.md-finished span{font-size:12.5px;color:#6B6890;background:#F7F5FC;border:1px solid #EFEBF8;padding:5px 10px;border-radius:9px}
@media(max-width:920px){.md-hero{grid-template-columns:1fr}.md-hero-photo{min-height:190px;order:-1}.md-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}.md-grid{grid-template-columns:1fr}.md-side{display:grid;grid-template-columns:1fr 1fr}}
@media(max-width:600px){.md-hero-text{padding:22px 18px}.md-hero h1{font-size:27px}.md-card{padding:17px 15px}.md-side{display:flex}.md-dose{flex-wrap:wrap;gap:8px 10px}.md-dose-time{width:100%}.md-dose-pill{display:none}.md-dose-actions{margin-left:auto}}
`;
