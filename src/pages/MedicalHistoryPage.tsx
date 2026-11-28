import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../store';
import { Activity, Droplet, Ruler, Scale, Gauge, HeartPulse, AlertTriangle, Pill, Leaf, PhoneCall, Pencil, Plus, Save, ShieldCheck, ClipboardList, Cigarette, Wine, Check } from 'lucide-react';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

const BLOOD_GROUPS = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];
const COMMON_CONDITIONS = ['Diabetes','Hypertension','Asthma','Heart disease','Thyroid','Arthritis','Kidney disease','Liver disease','Cancer','Depression'];
const COMMON_ALLERGIES = ['Penicillin','Aspirin','Ibuprofen','Sulfa drugs','Codeine','Peanuts','Latex','Shellfish','Dust mites'];
const FONT = 'Inter,ui-sans-serif,system-ui,sans-serif';
const inp: any = { width:'100%', padding:'12px 13px', borderRadius:12, border:'1.5px solid #E6E1F4', background:'#FCFBFF', fontSize:14, outline:'none', boxSizing:'border-box', fontFamily:FONT, color:'#1B1446' };

function Section({ Icon, tint, title, children, right }: { Icon: any; tint: [string, string]; title: string; children: any; right?: any }) {
  return (
    <section className="mh-card">
      <div className="mh-card-head">
        <span style={{ background: tint[0], color: tint[1] }}><Icon size={18} /></span>
        <h2>{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export default function MedicalHistoryPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: history, isLoading } = useQuery({
    queryKey: ['medical-history'],
    queryFn: async () => {
      const { data } = await api.get('/patients/me/history');
      return data.data;
    },
    enabled: user?.role === 'patient',
  });

  const [form, setForm] = useState<any>({});

  const startEdit = () => {
    setForm({
      blood_group: history?.blood_group || '',
      height_cm: history?.height_cm || '',
      weight_kg: history?.weight_kg || '',
      chronic_conditions: history?.chronic_conditions || [],
      allergies: history?.allergies || [],
      current_medications: history?.current_medications || '',
      past_surgeries: history?.past_surgeries || '',
      family_history: history?.family_history || '',
      smoking: history?.smoking || 'never',
      alcohol: history?.alcohol || 'never',
      emergency_contact_name: history?.emergency_contact_name || '',
      emergency_contact_phone: history?.emergency_contact_phone || '',
    });
    setEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/patients/me/history', form);
      qc.invalidateQueries({ queryKey: ['medical-history'] });
      setEditing(false);
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to save.');
    } finally { setSaving(false); }
  };

  const toggleItem = (field: string, item: string) => {
    setForm((f: any) => ({
      ...f,
      [field]: f[field]?.includes(item)
        ? f[field].filter((i: string) => i !== item)
        : [...(f[field] || []), item],
    }));
  };

  const bmi = form.height_cm && form.weight_kg
    ? (form.weight_kg / Math.pow(form.height_cm / 100, 2)).toFixed(1)
    : history?.height_cm && history?.weight_kg
    ? (history.weight_kg / Math.pow(history.height_cm / 100, 2)).toFixed(1)
    : null;

  const bmiCategory = bmi
    ? parseFloat(bmi) < 18.5 ? { label: 'Underweight', color: '#3B82F6' }
      : parseFloat(bmi) < 25 ? { label: 'Normal', color: '#16A34A' }
      : parseFloat(bmi) < 30 ? { label: 'Overweight', color: '#F59E0B' }
      : { label: 'Obese', color: '#EF4444' }
    : null;

  if (isLoading) return <div style={{ padding:60, textAlign:'center', color:'#8A87A8', fontFamily:FONT }}>Loading...</div>;

  const filled = history ? [history.blood_group, history.height_cm, history.weight_kg, history.chronic_conditions?.length, history.allergies?.length, history.current_medications, history.emergency_contact_phone].filter(Boolean).length : 0;
  const pct = Math.round(filled / 7 * 100);
  const VITALS = [
    { Icon: Droplet, bg:'#FEF2F2', fg:'#DC2626', label:'Blood group', value: history?.blood_group || '—' },
    { Icon: Ruler, bg:'#EEF2FF', fg:'#4F46E5', label:'Height', value: history?.height_cm ? `${history.height_cm} cm` : '—' },
    { Icon: Scale, bg:'#ECFDF5', fg:'#059669', label:'Weight', value: history?.weight_kg ? `${history.weight_kg} kg` : '—' },
    { Icon: Gauge, bg:'#FFF7E6', fg:'#D97706', label:'BMI', value: bmi || '—', sub: bmiCategory?.label, subColor: bmiCategory?.color },
  ];
  const chip = (on: boolean, c: [string, string, string]) => ({ display:'inline-flex', alignItems:'center', gap:5, padding:'8px 14px', borderRadius:999, cursor:'pointer', border:`1.5px solid ${on ? c[0] : '#E6E1F4'}`, background: on ? c[1] : '#fff', color: on ? c[2] : '#4A4870', fontSize:13, fontWeight: on ? 700 : 500, fontFamily:FONT } as any);

  return (
    <div className="mh-page">
      <style>{CSS}</style>

      <section className="mh-hero">
        <div className="mh-hero-text">
          <span className="mh-eyebrow"><ClipboardList size={13} /> Health profile</span>
          <h1>Medical History</h1>
          <p>Your health profile — shared with doctors during consultation, so every doctor starts with the full picture.</p>
          {history && !editing && (
            <div className="mh-progress">
              <div><span>Profile {pct}% complete</span><b>{filled}/7</b></div>
              <i><em style={{ width: `${pct}%` }} /></i>
            </div>
          )}
          {!editing && (
            <button className="mh-btn-white" onClick={startEdit}>{history ? <><Pencil size={16} /> Edit history</> : <><Plus size={16} /> Add history</>}</button>
          )}
        </div>
        <StockPhoto src={PHOTOS.doctor} w={900} alt="Doctor reviewing a patient's health profile" className="mh-hero-photo" position="center 20%">
          <div className="mh-photo-chip"><ShieldCheck size={16} /> Seen only by your doctors</div>
        </StockPhoto>
      </section>

      {!editing && !history && (
        <div className="mh-empty">
          <span><HeartPulse size={28} /></span>
          <b>No medical history yet</b>
          <small>Add your health information to help doctors understand your condition better</small>
          <button className="mh-btn-primary" onClick={startEdit}><Plus size={16} /> Add medical history</button>
        </div>
      )}

      {!editing && history && (
        <>
          <section className="mh-vitals">
            {VITALS.map(v => (
              <div key={v.label}>
                <span style={{ background: v.bg, color: v.fg }}><v.Icon size={20} /></span>
                <div><small>{v.label}</small><b>{v.value}</b>{v.sub && <em style={{ color: v.subColor, background: `${v.subColor}14` }}>{v.sub}</em>}</div>
              </div>
            ))}
          </section>

          <div className="mh-grid">
            <Section Icon={Activity} tint={['#FEF2F2','#DC2626']} title="Chronic conditions">
              {history.chronic_conditions?.length > 0
                ? <div className="mh-tags">{history.chronic_conditions.map((c: string) => <span key={c} className="red">{c}</span>)}</div>
                : <div className="mh-none">None recorded</div>}
            </Section>
            <Section Icon={AlertTriangle} tint={['#FFF7E6','#D97706']} title="Allergies">
              {history.allergies?.length > 0
                ? <div className="mh-tags">{history.allergies.map((a: string) => <span key={a} className="amber">{a}</span>)}</div>
                : <div className="mh-none">None recorded</div>}
            </Section>
          </div>

          {(history.current_medications || history.past_surgeries || history.family_history) && (
            <Section Icon={Pill} tint={['#F3EEFF','#7C3AED']} title="Medical details">
              <div className="mh-details">
                {history.current_medications && <div><small>Current medications</small><p>{history.current_medications}</p></div>}
                {history.past_surgeries && <div><small>Past surgeries</small><p>{history.past_surgeries}</p></div>}
                {history.family_history && <div><small>Family history</small><p>{history.family_history}</p></div>}
              </div>
            </Section>
          )}

          <div className="mh-grid">
            <Section Icon={Leaf} tint={['#ECFDF5','#059669']} title="Lifestyle">
              <div className="mh-life">
                <div><Cigarette size={17} /><small>Smoking</small><b>{history.smoking || 'Not specified'}</b></div>
                <div><Wine size={17} /><small>Alcohol</small><b>{history.alcohol || 'Not specified'}</b></div>
              </div>
            </Section>
            <Section Icon={PhoneCall} tint={['#FEF2F2','#DC2626']} title="Emergency contact">
              {(history.emergency_contact_name || history.emergency_contact_phone)
                ? <div className="mh-contact"><span>{(history.emergency_contact_name || '?').slice(0, 1).toUpperCase()}</span><div><b>{history.emergency_contact_name}</b><small>{history.emergency_contact_phone}</small></div>{history.emergency_contact_phone && <a href={`tel:${history.emergency_contact_phone}`}><PhoneCall size={15} /></a>}</div>
                : <div className="mh-none">Not added yet</div>}
            </Section>
          </div>
        </>
      )}

      {editing && (
        <div className="mh-edit">
          <Section Icon={HeartPulse} tint={['#F3EEFF','#7C3AED']} title="Vitals" right={bmi ? <span className="mh-bmi" style={{ color: bmiCategory?.color, background: `${bmiCategory?.color}14` }}>BMI {bmi} · {bmiCategory?.label}</span> : null}>
            <div className="mh-form3">
              <label>Blood group
                <select value={form.blood_group} onChange={e => setForm((f: any) => ({...f, blood_group: e.target.value}))} style={inp}>
                  <option value="">Select</option>
                  {BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                </select></label>
              <label>Height (cm)<input type="number" value={form.height_cm} onChange={e => setForm((f: any) => ({...f, height_cm: e.target.value}))} placeholder="170" style={inp}/></label>
              <label>Weight (kg)<input type="number" value={form.weight_kg} onChange={e => setForm((f: any) => ({...f, weight_kg: e.target.value}))} placeholder="70" style={inp}/></label>
            </div>
          </Section>

          <Section Icon={Activity} tint={['#FEF2F2','#DC2626']} title="Chronic conditions">
            <div className="mh-chips">
              {COMMON_CONDITIONS.map(c => { const on = form.chronic_conditions?.includes(c); return (
                <button type="button" key={c} onClick={() => toggleItem('chronic_conditions', c)} style={chip(on, ['#EF4444','#FEF2F2','#991B1B'])}>{on && <Check size={13} />}{c}</button>); })}
            </div>
          </Section>

          <Section Icon={AlertTriangle} tint={['#FFF7E6','#D97706']} title="Allergies">
            <div className="mh-chips">
              {COMMON_ALLERGIES.map(a => { const on = form.allergies?.includes(a); return (
                <button type="button" key={a} onClick={() => toggleItem('allergies', a)} style={chip(on, ['#F59E0B','#FFFBEB','#92400E'])}>{on && <Check size={13} />}{a}</button>); })}
            </div>
          </Section>

          <Section Icon={Pill} tint={['#F3EEFF','#7C3AED']} title="Medical details">
            {[
              { key:'current_medications', label:'Current medications', ph:'List medicines you are currently taking...' },
              { key:'past_surgeries', label:'Past surgeries', ph:'Any surgeries or procedures in the past...' },
              { key:'family_history', label:'Family medical history', ph:'Conditions that run in your family...' },
            ].map(f => (
              <label key={f.key} className="mh-label">{f.label}
                <textarea value={form[f.key]} onChange={e => setForm((fm: any) => ({...fm, [f.key]: e.target.value}))} placeholder={f.ph} rows={2} style={{ ...inp, resize:'vertical' }}/>
              </label>
            ))}
          </Section>

          <Section Icon={Leaf} tint={['#ECFDF5','#059669']} title="Lifestyle">
            <div className="mh-form2">
              {[
                { key:'smoking', label:'Smoking', options:['never','occasional','regular','ex-smoker'] },
                { key:'alcohol', label:'Alcohol', options:['never','occasional','regular'] },
              ].map(f => (
                <div key={f.key}>
                  <div className="mh-sublabel">{f.label}</div>
                  <div className="mh-seg">
                    {f.options.map(o => <button type="button" key={o} className={form[f.key]===o ? 'on' : ''} onClick={() => setForm((fm: any) => ({...fm, [f.key]: o}))}>{o}</button>)}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section Icon={PhoneCall} tint={['#FEF2F2','#DC2626']} title="Emergency contact">
            <div className="mh-form2">
              <label>Name<input value={form.emergency_contact_name} onChange={e => setForm((f: any) => ({...f, emergency_contact_name: e.target.value}))} placeholder="Contact name" style={inp}/></label>
              <label>Phone<input value={form.emergency_contact_phone} onChange={e => setForm((f: any) => ({...f, emergency_contact_phone: e.target.value}))} placeholder="+91 98765 43210" style={inp}/></label>
            </div>
          </Section>

          <div className="mh-actions">
            <button className="mh-btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
            <button className="mh-btn-primary wide" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : <><Save size={16} /> Save medical history</>}</button>
          </div>
        </div>
      )}
    </div>
  );
}

const CSS = `
.mh-page{max-width:1120px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:${FONT}}
.mh-page *{box-sizing:border-box}
.mh-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(260px,.8fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:18px}
.mh-hero-text{padding:30px 32px}
.mh-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.mh-hero h1{font-size:34px;letter-spacing:-.9px;margin:14px 0 6px;color:#fff;font-weight:850;font-family:${FONT}}
.mh-hero p{font-size:14.5px;line-height:1.6;color:#E4DDFF;margin:0 0 18px;max-width:460px}
.mh-progress{max-width:340px;margin-bottom:18px}
.mh-progress>div{display:flex;justify-content:space-between;font-size:12.5px;color:#EDE9FE;margin-bottom:6px}
.mh-progress i{display:block;height:8px;border-radius:99px;background:rgba(255,255,255,.2);overflow:hidden}
.mh-progress em{display:block;height:100%;background:#fff;border-radius:99px}
.mh-btn-white{display:inline-flex;align-items:center;gap:8px;border:0;background:#fff;color:#5B21B6;font:800 14px ${FONT};padding:12px 18px;border-radius:13px;cursor:pointer;box-shadow:0 10px 22px rgba(20,14,70,.2)}
.mh-hero-photo{min-height:280px}
.mh-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.mh-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.mh-empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:50px 18px;background:#fff;border:1px dashed #DCD5F0;border-radius:24px}
.mh-empty>span{width:60px;height:60px;border-radius:19px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:4px}
.mh-empty b{font-size:17px}.mh-empty small{font-size:13.5px;color:#8A87A8;margin-bottom:10px;max-width:420px}
.mh-vitals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}
.mh-vitals>div{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #ECE8F7;border-radius:18px;padding:15px 16px;box-shadow:0 6px 18px rgba(40,30,110,.05)}
.mh-vitals span{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;flex-shrink:0}
.mh-vitals small{display:block;font-size:12px;color:#8A87A8}
.mh-vitals b{display:block;font-size:20px;color:#1B1446;letter-spacing:-.4px}
.mh-vitals em{display:inline-block;font-style:normal;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;margin-top:3px}
.mh-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}
.mh-card{background:#fff;border:1px solid #ECE8F7;border-radius:22px;padding:20px;box-shadow:0 8px 24px rgba(40,30,110,.05)}
.mh-page>.mh-card,.mh-edit .mh-card{margin-bottom:16px}
.mh-card-head{display:flex;align-items:center;gap:11px;margin-bottom:14px}
.mh-card-head>span{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex-shrink:0}
.mh-card-head h2{flex:1;margin:0;font-size:16.5px;color:#1B1446;font-family:${FONT}}
.mh-tags{display:flex;flex-wrap:wrap;gap:7px}
.mh-tags span{font-size:13px;font-weight:600;padding:6px 12px;border-radius:999px}
.mh-tags .red{background:#FEF2F2;color:#991B1B;border:1px solid #FECACA}
.mh-tags .amber{background:#FFFBEB;color:#92400E;border:1px solid #FDE68A}
.mh-none{font-size:13.5px;color:#A3A0BD}
.mh-details{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.mh-details>div{background:#FAF8FF;border:1px solid #EEE9FF;border-radius:14px;padding:12px 14px}
.mh-details small{font-size:12px;color:#8A87A8;font-weight:700}
.mh-details p{margin:4px 0 0;font-size:14px;color:#1B1446;line-height:1.5;white-space:pre-wrap}
.mh-life{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.mh-life>div{background:#FAF8FF;border:1px solid #EEE9FF;border-radius:14px;padding:12px 14px;color:#7C3AED}
.mh-life small{display:block;font-size:12px;color:#8A87A8;margin-top:6px}
.mh-life b{display:block;font-size:15px;color:#1B1446;text-transform:capitalize}
.mh-contact{display:flex;align-items:center;gap:12px}
.mh-contact>span{width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,#EDE8FF,#E0E8FF);color:#5B21B6;display:grid;place-items:center;font-weight:800;flex-shrink:0}
.mh-contact>div{flex:1;min-width:0}.mh-contact b{display:block;font-size:15px}.mh-contact small{font-size:13px;color:#6B6890}
.mh-contact a{width:38px;height:38px;border-radius:12px;background:#FEF2F2;color:#DC2626;display:grid;place-items:center}
.mh-form3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.mh-form2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.mh-page label{display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:700;color:#5B5880}
.mh-label{margin-bottom:12px}
.mh-sublabel{font-size:12.5px;font-weight:700;color:#5B5880;margin-bottom:7px}
.mh-page input:focus,.mh-page select:focus,.mh-page textarea:focus{border-color:#8B5CF6!important;background:#fff!important;box-shadow:0 0 0 4px rgba(139,92,246,.13)}
.mh-chips{display:flex;flex-wrap:wrap;gap:8px}
.mh-seg{display:flex;flex-wrap:wrap;gap:4px;padding:4px;background:#F1EEFA;border-radius:13px}
.mh-seg button{flex:1;border:0;background:transparent;color:#5B5880;font:700 13px ${FONT};padding:8px 10px;border-radius:9px;cursor:pointer;text-transform:capitalize;white-space:nowrap}
.mh-seg button.on{background:#fff;color:#5B21B6;box-shadow:0 3px 10px rgba(40,30,110,.1)}
.mh-bmi{font-size:12.5px;font-weight:700;padding:5px 11px;border-radius:999px}
.mh-actions{display:flex;gap:10px;position:sticky;bottom:12px;background:rgba(255,255,255,.9);backdrop-filter:blur(8px);padding:10px;border-radius:18px;border:1px solid #ECE8F7;box-shadow:0 10px 30px rgba(40,30,110,.1)}
.mh-btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:0;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;font:800 14.5px ${FONT};padding:12px 20px;border-radius:12px;cursor:pointer;box-shadow:0 8px 18px rgba(91,59,234,.28)}
.mh-btn-primary.wide{flex:1}
.mh-btn-primary:disabled{background:#E7E3F2;color:#A29FBD;box-shadow:none;cursor:not-allowed}
.mh-btn-ghost{border:1.5px solid #E4DFF3;background:#fff;color:#4A4870;font:700 14px ${FONT};padding:12px 20px;border-radius:12px;cursor:pointer}
@media(max-width:920px){.mh-hero{grid-template-columns:1fr}.mh-hero-photo{min-height:190px;order:-1}.mh-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}.mh-vitals{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.mh-hero-text{padding:22px 18px}.mh-hero h1{font-size:27px}.mh-grid,.mh-form2,.mh-form3{grid-template-columns:1fr}.mh-card{padding:17px 15px}.mh-vitals>div{padding:12px;gap:9px}.mh-vitals span{width:38px;height:38px}.mh-vitals b{font-size:17px}}
`;
