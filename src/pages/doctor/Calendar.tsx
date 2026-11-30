import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api';
import { useGet, Card, Empty, Modal, Field, Notice, Tabs, errText } from '../admin/ui';
import { DW, Head, todayYmd, t12, MODE_LABEL } from './kit';
import { ChevronLeft, ChevronRight, Plus, X, Copy, Save, CalendarOff, Umbrella, Ban } from 'lucide-react';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TYPES = [['video', 'Video'], ['phone', 'Audio'], ['chat', 'Chat']] as const;
const KIND: Record<string, { label: string; Icon: any }> = { leave: { label: 'Leave', Icon: Umbrella }, holiday: { label: 'Holiday', Icon: CalendarOff }, blocked: { label: 'Blocked', Icon: Ban } };
type Range = { from: string; to: string; types: string[] | null };
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const addDays = (ymd: string, n: number) => new Date(new Date(`${ymd}T00:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);
const weekStart = (ymd: string) => addDays(ymd, -((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7)); // Monday

export default function CalendarPage() {
  const qc = useQueryClient();
  const { data } = useGet<any>(['schedule'], '/schedule/me');
  const [tab, setTab] = useState('week');
  const [start, setStart] = useState(weekStart(todayYmd()));
  const [weekly, setWeekly] = useState<Record<number, Range[]>>({});
  const [len, setLen] = useState(30);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string; conflicts?: any[] } | null>(null);
  const [off, setOff] = useState<any>(null);
  useEffect(() => { if (data && !dirty) { setWeekly(data.weekly); setLen(data.slot_minutes); } }, [data]);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['schedule'] }); qc.invalidateQueries({ queryKey: ['dw-home'] }); };

  const edit = (d: number, fn: (r: Range[]) => Range[]) => { setDirty(true); setWeekly(w => ({ ...w, [d]: fn(w[d] || []) })); };
  const saveWeekly = async () => {
    setMsg(null);
    try {
      const { data: r } = await api.put('/schedule/me/weekly', { slot_minutes: len, weekly });
      setDirty(false); refresh();
      setMsg({ ok: true, t: `Saved. ${r.data.slots} bookable slots a week.`, conflicts: r.data.conflicts });
    } catch (e) { setMsg({ ok: false, t: errText(e) }); }
  };
  const addOff = async () => {
    setMsg(null);
    try {
      const { data: r } = await api.post('/schedule/me/time-off', { off_date: off.off_date, to_date: off.to_date || undefined, from_time: off.partial ? off.from_time : undefined, to_time: off.partial ? off.to_time : undefined, reason: off.reason, kind: off.kind });
      setOff(null); refresh(); setMsg({ ok: true, t: `${KIND[off.kind].label} saved (${r.data.days} day${r.data.days > 1 ? 's' : ''}).`, conflicts: r.data.conflicts });
    } catch (e) { setMsg({ ok: false, t: errText(e) }); }
  };
  const delOff = async (id: number) => { await api.delete(`/schedule/me/time-off/${id}`).catch(() => {}); refresh(); };

  const perWeek = Object.values(weekly).reduce((n, rs) => n + rs.reduce((m, r) => m + Math.max(0, Math.floor((toMin(r.to) - toMin(r.from)) / len)), 0), 0);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const typesText = (t: string[] | null) => !t || t.length === TYPES.length ? 'All types' : t.map(x => MODE_LABEL[x] || x).join(' + ');

  return (
    <DW>
      <Head title="Calendar" sub={`${perWeek} bookable slots a week · ${len}-minute consultations. Changes never cancel existing bookings; clashes are listed for you.`}
        right={<><button className="ad-btn" onClick={() => setOff({ kind: 'leave', off_date: todayYmd(1), to_date: '', partial: false, from_time: '13:00', to_time: '14:00', reason: '' })}><Umbrella size={15} /> Add leave / holiday</button>
          <button className="ad-btn" onClick={() => setOff({ kind: 'blocked', off_date: todayYmd(), to_date: '', partial: true, from_time: '13:00', to_time: '14:00', reason: '' })}><Ban size={15} /> Block slots</button></>} />
      {msg && <Notice tone={msg.ok ? 'green' : 'red'}><b>{msg.t}</b>{msg.conflicts?.length ? <div style={{ marginTop: 6 }}>These bookings fall outside your hours — reschedule or cancel them from Appointments:{msg.conflicts.map((c: any) => <div key={c.id}>• {c.appt_date} {t12(c.appt_time)}: {c.patient_name}</div>)}</div> : null}</Notice>}
      <Tabs value={tab} onChange={setTab} items={[{ id: 'week', label: 'Week view' }, { id: 'hours', label: 'Weekly hours' }, { id: 'off', label: 'Leave & blocks', count: data?.time_off?.length || null }]} />

      {tab === 'week' && (
        <Card title={`${new Date(`${days[0]}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${new Date(`${days[6]}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`}
          right={<div style={{ display: 'flex', gap: 6 }}><button className="dw-mini" onClick={() => setStart(addDays(start, -7))} disabled={start <= weekStart(todayYmd())} aria-label="Previous week"><ChevronLeft size={14} /></button><button className="dw-mini" onClick={() => setStart(weekStart(todayYmd()))}>This week</button><button className="dw-mini" onClick={() => setStart(addDays(start, 7))} disabled={addDays(start, 7) > todayYmd(27)} aria-label="Next week"><ChevronRight size={14} /></button></div>}>
          <div className="dw-week">
            {days.map(d => {
              const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
              const hours: Range[] = data?.weekly?.[dow] || [];
              const offs = (data?.time_off || []).filter((o: any) => o.off_date === d);
              const allOff = offs.find((o: any) => !o.from_time);
              const appts = (data?.appointments || []).filter((a: any) => a.appt_date === d);
              return (
                <div key={d} className={`dw-day ${d === todayYmd() ? 'today' : ''} ${allOff ? 'off' : ''}`}>
                  <h4>{DAYS[dow].slice(0, 3)} <small>{new Date(`${d}T00:00:00`).getDate()}</small></h4>
                  {d < todayYmd() ? <span className="ad-muted" style={{ fontSize: 11.5 }}>Past</span>
                    : allOff ? <div className="dw-slot off">{KIND[allOff.kind]?.label || 'Off'}{allOff.reason ? ` · ${allOff.reason}` : ''}</div>
                    : hours.length ? hours.map((h, i) => <div key={i} className="dw-slot">{t12(h.from)}–{t12(h.to)}<br /><small>{typesText(h.types)}</small></div>)
                    : <span className="ad-muted" style={{ fontSize: 11.5 }}>Not available</span>}
                  {!allOff && offs.map((o: any) => <div key={o.id} className="dw-slot block">{KIND[o.kind]?.label || 'Blocked'} {t12(o.from_time)}–{t12(o.to_time)}</div>)}
                  {appts.map((a: any) => <div key={a.id} className="dw-slot appt">{t12(a.appt_time)} · {a.patient_name}<br /><small>{MODE_LABEL[a.consult_type] || a.consult_type}{a.status !== 'confirmed' ? ` · ${a.status.replace('_', ' ')}` : ''}</small></div>)}
                </div>);
            })}
          </div>
        </Card>
      )}

      {tab === 'hours' && (
        <Card title="Weekly consultation hours" right={<label style={{ fontSize: 12.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>Consultation length
          <select className="ad-in" value={len} onChange={e => { setLen(Number(e.target.value)); setDirty(true); }}>{[15, 20, 30, 45, 60].map(m => <option key={m} value={m}>{m} min</option>)}</select></label>}>
          <p className="ad-muted" style={{ fontSize: 12.5, marginTop: 0 }}>Each period can be offered for all consultation types or only some — for example video in the morning and chat in the evening.</p>
          {[1, 2, 3, 4, 5, 6, 0].map(d => (
            <div key={d} className="dw-li" style={{ alignItems: 'flex-start' }}>
              <div style={{ flex: '0 0 96px' }}><b>{DAYS[d]}</b><small>{(weekly[d] || []).length ? 'Available' : 'Day off'}</small></div>
              <div style={{ flex: 1 }}>
                {(weekly[d] || []).map((r, i) => (
                  <div key={i} className="dw-range">
                    <input className="ad-in sm" type="time" step={900} value={r.from} onChange={e => edit(d, rs => rs.map((x, j) => j === i ? { ...x, from: e.target.value } : x))} />
                    <span className="ad-muted">to</span>
                    <input className="ad-in sm" type="time" step={900} value={r.to} onChange={e => edit(d, rs => rs.map((x, j) => j === i ? { ...x, to: e.target.value } : x))} />
                    <div className="dw-chips">{TYPES.map(([k, l]) => {
                      const on = !r.types || r.types.includes(k);
                      return <button key={k} className={on ? 'on' : ''} onClick={() => edit(d, rs => rs.map((x, j) => {
                        if (j !== i) return x;
                        const cur = x.types || TYPES.map(t => t[0]) as string[];
                        const next = on ? cur.filter(t => t !== k) : [...cur, k];
                        return { ...x, types: next.length === TYPES.length || next.length === 0 ? null : next };
                      }))}>{l}</button>;
                    })}</div>
                    <button className="dw-mini" aria-label="Remove period" onClick={() => edit(d, rs => rs.filter((_, j) => j !== i))}><X size={12} /></button>
                  </div>))}
                {!(weekly[d] || []).length && <span className="ad-muted" style={{ fontSize: 12.5 }}>No consultation hours</span>}
              </div>
              <div className="dw-acts">
                <button className="dw-mini" onClick={() => edit(d, rs => [...rs, rs.length ? { from: '17:00', to: '20:00', types: null } : { from: '09:00', to: '13:00', types: null }])}><Plus size={12} /> Hours</button>
                {d === 1 && (weekly[1] || []).length > 0 && <button className="dw-mini" onClick={() => { setDirty(true); setWeekly(w => { const n = { ...w }; for (let x = 2; x <= 5; x++) n[x] = (w[1] || []).map(r => ({ ...r })); return n; }); }}><Copy size={12} /> Copy to Tue–Fri</button>}
              </div>
            </div>))}
          <div className="dw-sticky"><span className="grow">{dirty ? 'Unsaved changes' : `${perWeek} slots a week`}</span><button className="ad-btn primary" disabled={!dirty} onClick={saveWeekly}><Save size={15} /> Save hours</button></div>
        </Card>
      )}

      {tab === 'off' && (
        <Card title="Upcoming leave, holidays and blocked time">
          {data?.time_off?.length ? <div className="dw-list">{data.time_off.map((o: any) => {
            const K = KIND[o.kind] || KIND.leave;
            return <div key={o.id} className="dw-li"><K.Icon size={17} color="#B45309" /><div><b>{new Date(`${o.off_date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · {K.label}</b><small>{o.from_time ? `${t12(o.from_time)}–${t12(o.to_time)}` : 'All day'}{o.reason ? ` · ${o.reason}` : ''}</small></div><button className="dw-mini" onClick={() => delOff(o.id)}>Remove</button></div>;
          })}</div> : <Empty>No time off planned.</Empty>}
        </Card>
      )}

      {off && (
        <Modal title={off.kind === 'blocked' ? 'Block slots' : 'Add leave or holiday'} onClose={() => setOff(null)}>
          <Field label="Type"><div className="dw-chips">{Object.entries(KIND).map(([k, v]) => <button key={k} className={off.kind === k ? 'on' : ''} onClick={() => setOff({ ...off, kind: k, partial: k === 'blocked' })}>{v.label}</button>)}</div></Field>
          <div className="dw-form">
            <Field label="From"><input type="date" className="ad-in" min={todayYmd()} value={off.off_date} onChange={e => setOff({ ...off, off_date: e.target.value })} /></Field>
            <Field label="To (optional)"><input type="date" className="ad-in" min={off.off_date} value={off.to_date} onChange={e => setOff({ ...off, to_date: e.target.value })} /></Field>
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 12 }}><input type="checkbox" checked={off.partial} onChange={e => setOff({ ...off, partial: e.target.checked })} /> Only part of the day</label>
          {off.partial && <div className="dw-form">
            <Field label="Start"><input type="time" className="ad-in" value={off.from_time} onChange={e => setOff({ ...off, from_time: e.target.value })} /></Field>
            <Field label="End"><input type="time" className="ad-in" value={off.to_time} onChange={e => setOff({ ...off, to_time: e.target.value })} /></Field>
          </div>}
          <Field label="Private note"><input className="ad-in" value={off.reason} onChange={e => setOff({ ...off, reason: e.target.value })} placeholder="Only you see this" /></Field>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="ad-btn" onClick={() => setOff(null)}>Cancel</button><button className="ad-btn primary" onClick={addOff}>Save</button></div>
        </Modal>
      )}
    </DW>
  );
}
