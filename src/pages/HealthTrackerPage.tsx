import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, HeartPulse, Droplet, Scale, Thermometer, Wind, Activity, Sparkles, ShieldCheck, ChevronDown, ChevronUp, Stethoscope } from 'lucide-react';
import { api } from '../api';
import { useT } from '../i18n';
import ReadingsChart from '../components/ReadingsChart';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

export const METRICS: { kind: string; title: string; unit: string; band?: [number, number]; color: string }[] = [
  { kind: 'bp', title: 'Blood pressure', unit: 'mmHg', band: [80, 120], color: '#DC2626' },
  { kind: 'sugar', title: 'Blood sugar', unit: 'mg/dL', band: [70, 140], color: '#B45309' },
  { kind: 'weight', title: 'Weight', unit: 'kg', color: '#2563EB' },
  { kind: 'temp', title: 'Temperature', unit: '°F', band: [97, 99.5], color: '#EA580C' },
  { kind: 'spo2', title: 'Oxygen (SpO₂)', unit: '%', band: [95, 100], color: '#0369A1' },
  { kind: 'pulse', title: 'Pulse', unit: '/min', band: [60, 100], color: '#7C3AED' },
];
const ICONS: Record<string, any> = { bp: HeartPulse, sugar: Droplet, weight: Scale, temp: Thermometer, spo2: Wind, pulse: Activity };
const LEVEL: Record<string, { bg: string; fg: string }> = {
  ok: { bg: '#F0FDF4', fg: '#166534' }, watch: { bg: '#FFFBEB', fg: '#92400E' }, high: { bg: '#FEF2F2', fg: '#B91C1C' },
  low: { bg: '#EFF6FF', fg: '#1D4ED8' }, urgent: { bg: '#DC2626', fg: '#fff' },
};
const fmtVal = (r: any) => r.kind === 'bp' ? `${r.value}/${r.value2}` : `${r.value}`;

/** Readings cards; also used inside the doctor's care sheet (compact). */
export function ReadingsPanel({ data, onDelete, compact }: { data: any; onDelete?: (id: number) => void; compact?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fill,minmax(300px,1fr))', gap: 16 }}>
      {METRICS.map(m => {
        const rs = (data?.readings || []).filter((r: any) => r.kind === m.kind);
        const last = data?.latest?.[m.kind];
        if (compact && !last) return null;
        const lv = last ? LEVEL[last.status.level] : null;
        const Icon = ICONS[m.kind];
        return (
          <div key={m.kind} style={{ background: '#fff', border: '1px solid #ECE8F7', borderRadius: 22, padding: compact ? 16 : 20, boxShadow: '0 8px 24px rgba(40,30,110,.06)', fontFamily: 'Inter,ui-sans-serif,system-ui,sans-serif' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <span style={{ width: 40, height: 40, borderRadius: 13, background: `${m.color}14`, color: m.color, display: 'grid', placeItems: 'center', flexShrink: 0 }}><Icon size={19} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: '#1B1446' }}>{t(m.title)}</div>
                <div style={{ fontSize: 12, color: '#8A87A8' }}>{last ? `Last reading ${new Date(last.taken_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : m.unit}</div>
              </div>
            </div>
            {last ? <>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, margin: '14px 0 10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 32, fontWeight: 850, color: '#1B1446', letterSpacing: '-1px', lineHeight: 1 }}>{fmtVal(last)}</span>
                <span style={{ fontSize: 13, color: '#8A87A8' }}>{m.unit}</span>
                <span style={{ marginLeft: 'auto', padding: '5px 11px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: lv!.bg, color: lv!.fg }}>{last.status.label}</span>
              </div>
              {rs.length > 1 && <div style={{ background: '#FBFAFF', border: '1px solid #F1EEFA', borderRadius: 14, padding: '6px 6px 2px' }}><ReadingsChart points={rs.map((r: any) => ({ t: new Date(r.taken_at).getTime(), v: r.value, v2: r.value2 }))} band={m.kind === 'bp' ? undefined : m.band} color={m.color} height={compact ? 110 : 140} /></div>}
              {!compact && onDelete && (
                <button onClick={() => setOpen(open === m.kind ? null : m.kind)} style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 5, border: '1px solid #E9E3FB', background: '#F7F4FF', color: '#5B21B6', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', padding: '7px 11px', borderRadius: 10, fontFamily: 'inherit' }}>
                  {open === m.kind ? <><ChevronUp size={14} /> Hide readings</> : <><ChevronDown size={14} /> All readings ({rs.length})</>}</button>
              )}
              {open === m.kind && <div style={{ marginTop: 10 }}>{[...rs].reverse().map((r: any) => (
                <div key={r.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, padding: '8px 0', borderTop: '1px solid #F1EEF9' }}>
                  <span style={{ width: 96, color: '#8A87A8', fontSize: 12 }}>{new Date(r.taken_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <b style={{ width: 60, color: '#1B1446' }}>{fmtVal(r)}</b>
                  <span style={{ flex: 1, color: LEVEL[r.status.level].fg === '#fff' ? '#B91C1C' : LEVEL[r.status.level].fg }}>{r.status.label}{r.context ? ` · ${r.context.replace('_', ' ')}` : ''}{r.source === 'assessment' ? ' · from form' : ''}</span>
                  {onDelete && <button aria-label="Delete" onClick={() => { if (window.confirm('Delete this reading?')) onDelete(r.id); }} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#A3A0BD' }}><Trash2 size={14} /></button>}
                </div>
              ))}</div>}
            </> : <div style={{ marginTop: 14, padding: '14px', borderRadius: 14, background: '#FBFAFF', border: '1px dashed #E2DCF5', fontSize: 13, color: '#8A87A8', textAlign: 'center' }}>{t('No readings yet')}</div>}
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
  const latest = METRICS.filter(x => data?.latest?.[x.kind]).slice(0, 3);

  return (
    <div className="ht-page">
      <style>{CSS}</style>

      <section className="ht-hero">
        <div className="ht-hero-text">
          <span className="ht-eyebrow"><Sparkles size={13} /> Your health, at a glance</span>
          <h1>{t('Health Tracker')}</h1>
          <p>{t('Track BP, sugar, weight, temperature, oxygen and pulse. Your doctors see these too.')}</p>
          <div className="ht-latest">
            {latest.length ? latest.map(x => {
              const r = data.latest[x.kind]; const Icon = ICONS[x.kind];
              return <div key={x.kind}><span><Icon size={15} /></span><div><b>{fmtVal(r)} <small>{x.unit}</small></b><em>{t(x.title)} · {r.status.label}</em></div></div>;
            }) : <div><span><HeartPulse size={15} /></span><div><b>Start tracking</b><em>Add your first reading below</em></div></div>}
          </div>
        </div>
        <StockPhoto src={PHOTOS.earnings} w={900} alt="Doctor reviewing health readings on a tablet" className="ht-hero-photo" position="center 30%">
          <div className="ht-photo-chip"><ShieldCheck size={16} /> Shared securely with your doctors</div>
        </StockPhoto>
      </section>

      <div className="ht-top">
        <section className="ht-card ht-add">
          <div className="ht-card-head"><span className="ht-add-icon"><Plus size={18} /></span><div><div className="ht-kicker">New entry</div><h2>{t('Add reading')}</h2></div></div>
          <div className="ht-metrics">
            {METRICS.map(x => { const Icon = ICONS[x.kind]; const on = f.kind === x.kind; return (
              <button key={x.kind} onClick={() => setF({ ...f, kind: x.kind })} className={on ? 'on' : ''}>
                <span style={{ background: on ? '#fff' : `${x.color}12`, color: x.color }}><Icon size={17} /></span>{t(x.title)}
              </button>); })}
          </div>
          <div className="ht-fields">
            <label>{f.kind === 'bp' ? 'Upper (systolic)' : `Value (${m.unit})`}
              <input type="number" inputMode="decimal" value={f.value} onChange={e => setF({ ...f, value: e.target.value })} placeholder={f.kind === 'bp' ? '120' : f.kind === 'temp' ? '98.6' : ''} /></label>
            {f.kind === 'bp' && <label>Lower (diastolic)
              <input type="number" inputMode="decimal" value={f.value2} onChange={e => setF({ ...f, value2: e.target.value })} placeholder="80" /></label>}
            {f.kind === 'sugar' && <label>When
              <select value={f.context} onChange={e => setF({ ...f, context: e.target.value })}>
                <option value="fasting">{t('Fasting')}</option><option value="after_meal">{t('After meal (2 hrs)')}</option><option value="random">{t('Random')}</option></select></label>}
            <label>Taken at (blank = now)
              <input type="datetime-local" value={f.when} onChange={e => setF({ ...f, when: e.target.value })} /></label>
            <button className="ht-save" disabled={!f.value} onClick={save}>{t('Save')}</button>
          </div>
          {msg && <div className={`ht-msg ${msg.urgent ? 'urgent' : msg.ok ? 'ok' : 'err'}`}>
            {msg.t}{msg.urgent && <> · <a href="tel:112">Call 112</a> if you feel unwell.</>}</div>}
        </section>

        <StockPhoto src={PHOTOS.doctor} w={700} alt="Smiling doctor" className="ht-tip" position="center 20%">
          <div className="ht-tip-overlay">
            <span><Stethoscope size={17} /></span>
            <h3>Tips for accurate readings</h3>
            <ul>
              <li>Sit quietly for 5 minutes before checking BP</li>
              <li>Check sugar at the same times each day</li>
              <li>Weigh yourself in the morning, before breakfast</li>
            </ul>
          </div>
        </StockPhoto>
      </div>

      <div className="ht-trends-head">
        <div><div className="ht-kicker">Trends</div><h2>Your readings</h2></div>
        <div className="ht-range" role="tablist">
          {[30, 90, 365].map(d => <button key={d} role="tab" aria-selected={days === d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d === 365 ? '1 year' : `${d} days`}</button>)}
        </div>
      </div>
      <ReadingsPanel data={data} onDelete={del} />
      <div className="ht-note"><ShieldCheck size={15} /> Ranges are general adult guidance, not a diagnosis. BMI uses Asian cut-offs. Ask your doctor what's right for you.</div>
    </div>
  );
}

const CSS = `
.ht-page{max-width:1180px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.ht-page *{box-sizing:border-box}
.ht-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(260px,.8fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:20px}
.ht-hero-text{padding:30px 32px}
.ht-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.ht-hero h1{font-size:34px;letter-spacing:-.9px;margin:14px 0 6px;color:#fff;font-weight:850;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.ht-hero p{font-size:14.5px;line-height:1.6;color:#E4DDFF;margin:0 0 20px;max-width:470px}
.ht-latest{display:flex;flex-wrap:wrap;gap:10px}
.ht-latest>div{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.2);border-radius:15px;padding:10px 13px;backdrop-filter:blur(6px)}
.ht-latest span{width:32px;height:32px;border-radius:10px;background:#fff;color:#6D28D9;display:grid;place-items:center;flex-shrink:0}
.ht-latest b{display:block;font-size:16px;color:#fff}.ht-latest b small{font-size:11px;font-weight:600;color:#DDD6FE}
.ht-latest em{display:block;font-style:normal;font-size:11.5px;color:#DDD6FE}
.ht-hero-photo{min-height:280px}
.ht-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.ht-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.ht-top{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(260px,.85fr);gap:18px;margin-bottom:26px;align-items:stretch}
.ht-card{background:#fff;border:1px solid #ECE8F7;border-radius:24px;padding:22px;box-shadow:0 10px 28px rgba(40,30,110,.06)}
.ht-card-head{display:flex;align-items:center;gap:12px;margin-bottom:16px}
.ht-add-icon{width:42px;height:42px;border-radius:14px;background:linear-gradient(135deg,#7C3AED,#4F46E5);color:#fff;display:grid;place-items:center;box-shadow:0 8px 18px rgba(109,40,217,.3)}
.ht-kicker{font-size:11px;letter-spacing:1.3px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.ht-page h2{font-size:19px;margin:3px 0 0;color:#1B1446;letter-spacing:-.3px;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.ht-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:16px}
.ht-metrics button{display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:14px;border:1.5px solid #ECE8F7;background:#fff;color:#4A4870;font:700 13px Inter,ui-sans-serif,system-ui;cursor:pointer;text-align:left;transition:.15s}
.ht-metrics button:hover{border-color:#CDBDF8}
.ht-metrics button.on{border-color:#7C3AED;background:#F6F2FF;color:#4C1D95;box-shadow:0 0 0 3px rgba(124,58,237,.1)}
.ht-metrics button span{width:30px;height:30px;border-radius:10px;display:grid;place-items:center;flex-shrink:0}
.ht-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;align-items:end}
.ht-fields label{display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:700;color:#5B5880}
.ht-fields input,.ht-fields select{width:100%;border:1.5px solid #E6E1F4;background:#FCFBFF;border-radius:12px;padding:11px 12px;font:14px Inter,ui-sans-serif,system-ui;color:#1B1446;outline:none}
.ht-fields input:focus,.ht-fields select:focus{border-color:#8B5CF6;background:#fff;box-shadow:0 0 0 4px rgba(139,92,246,.13)}
.ht-save{height:44px;border:0;border-radius:12px;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;font:800 14px Inter,ui-sans-serif,system-ui;cursor:pointer;box-shadow:0 8px 18px rgba(91,59,234,.3)}
.ht-save:disabled{background:#E7E3F2;color:#A29FBD;box-shadow:none;cursor:not-allowed}
.ht-msg{margin-top:12px;padding:10px 13px;border-radius:12px;font-size:13.5px;font-weight:600}
.ht-msg.ok{background:#F0FDF4;color:#166534}.ht-msg.err{background:#FEF2F2;color:#B91C1C}.ht-msg.urgent{background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA}
.ht-msg a{color:#B91C1C;font-weight:800}
.ht-tip{border-radius:24px;min-height:280px;box-shadow:0 12px 28px rgba(40,30,110,.12)}
.ht-tip-overlay{position:absolute;inset:0;padding:20px;display:flex;flex-direction:column;justify-content:flex-end;color:#fff;background:linear-gradient(180deg,rgba(27,20,70,0) 15%,rgba(27,20,70,.93) 75%)}
.ht-tip-overlay>span{width:36px;height:36px;border-radius:11px;background:rgba(255,255,255,.18);display:grid;place-items:center;margin-bottom:10px;backdrop-filter:blur(6px)}
.ht-tip h3{margin:0 0 8px;font-size:17px;color:#fff}
.ht-tip ul{margin:0;padding-left:18px;font-size:13px;line-height:1.7;color:#E4DDFF}
.ht-trends-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-bottom:14px;flex-wrap:wrap}
.ht-range{display:flex;gap:4px;padding:4px;background:#F1EEFA;border-radius:14px}
.ht-range button{border:0;background:transparent;color:#5B5880;font:700 13px Inter,ui-sans-serif,system-ui;padding:8px 14px;border-radius:10px;cursor:pointer}
.ht-range button.on{background:#fff;color:#5B21B6;box-shadow:0 3px 10px rgba(40,30,110,.1)}
.ht-note{display:flex;gap:8px;align-items:flex-start;margin-top:18px;font-size:12.5px;line-height:1.5;color:#6B6890;background:#FAF8FF;border:1px solid #EEE9FF;border-radius:14px;padding:11px 13px}
.ht-note svg{flex-shrink:0;color:#7C3AED;margin-top:1px}
@media(max-width:920px){.ht-hero{grid-template-columns:1fr}.ht-hero-photo{min-height:190px;order:-1}.ht-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}.ht-top{grid-template-columns:1fr}.ht-tip{min-height:230px}}
@media(max-width:600px){.ht-hero-text{padding:22px 18px}.ht-hero h1{font-size:27px}.ht-card{padding:17px 15px}.ht-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.ht-latest>div{flex:1 1 100%}}
`;
