import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../store';

const MEDICAL_SYSTEMS = [
  { id:'allopathy',   label:'Allopathy',    icon:'⚕️', desc:'Modern medicine, MBBS/MD' },
  { id:'homeopathy',  label:'Homeopathy',   icon:'💊', desc:'BHMS, DHM' },
  { id:'ayurveda',    label:'Ayurveda',     icon:'🌿', desc:'BAMS, MD Ayurveda' },
  { id:'yoga',        label:'Yoga Therapy', icon:'🧘', desc:'Yoga & naturopathy' },
  { id:'naturopathy', label:'Naturopathy',  icon:'🌱', desc:'BNYS, DNY' },
  { id:'unani',       label:'Unani',        icon:'⚗️', desc:'BUMS, MD Unani' },
];

const CONSULT_TYPES = [
  { id:'video',  label:'Video call', icon:'📹' },
  { id:'phone',  label:'Phone call', icon:'📞' },
  { id:'clinic', label:'In-clinic',  icon:'🏥' },
];

const LANGUAGES = ['English','Hindi','Bengali','Telugu','Tamil','Marathi','Gujarati','Kannada','Malayalam','Punjabi','Urdu'];

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const SLOTS = ['08:00','08:30','09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30','20:00'];

const COUNCILS: Record<string, string[]> = {
  allopathy:   ['National Medical Commission (NMC)', 'Andhra Pradesh Medical Council', 'Bihar Medical Council', 'Delhi Medical Council', 'Gujarat Medical Council', 'Karnataka Medical Council', 'Kerala (TCMC)', 'Madhya Pradesh Medical Council', 'Maharashtra Medical Council', 'Punjab Medical Council', 'Rajasthan Medical Council', 'Tamil Nadu Medical Council', 'Telangana State Medical Council', 'Uttar Pradesh Medical Council', 'West Bengal Medical Council'],
  ayurveda:    ['NCISM — Central Register of Indian Medicine', 'State Board of Ayurvedic & Unani Medicine'],
  unani:       ['NCISM — Central Register of Indian Medicine', 'State Board of Ayurvedic & Unani Medicine'],
  homeopathy:  ['NCH — National Commission for Homoeopathy', 'State Homoeopathic Medical Council'],
  naturopathy: ['State Naturopathy / Yoga Board', 'NCISM'],
  yoga:        ['State Naturopathy / Yoga Board', 'Yoga Certification Board (Ministry of AYUSH)'],
};

const DAY_MAP: Record<string, number> = { Monday:1, Tuesday:2, Wednesday:3, Thursday:4, Friday:5, Saturday:6, Sunday:0 };

interface Step {
  title: string;
  subtitle: string;
}

const STEPS: Step[] = [
  { title: 'Medical system',     subtitle: 'Select your area of practice' },
  { title: 'Credentials',        subtitle: 'Your qualifications and registration' },
  { title: 'Practice details',   subtitle: 'Location and specialization' },
  { title: 'Consultation types', subtitle: 'How do you consult?' },
  { title: 'Your fees',          subtitle: 'Set your consultation fees' },
  { title: 'Availability',       subtitle: 'Set your working hours' },
  { title: 'Platform commission', subtitle: 'Review and accept the Deemona Doctors commission' },
];

export default function DoctorOnboarding({ onComplete }: { onComplete: () => void }) {
  const { user, logout } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    medical_system:    '',
    degree:            '',
    reg_number:        '',
    reg_body:          '',
    reg_year:          '',
    practice_license_no: '',
    practice_license_authority: '',
    experience_years:  '',
    specialization:    '',
    city:              '',
    bio:               '',
    languages:         [] as string[],
    consult_types:     [] as string[],
    fees:              { video: '', phone: '', clinic: '' },
    availability:      {} as Record<string, { from: string; to: string; enabled: boolean }>,
  });

  // Init availability
  const initAvail = () => {
    const avail: Record<string, { from: string; to: string; enabled: boolean }> = {};
    DAYS.forEach(d => { avail[d] = { from: '09:00', to: '17:00', enabled: ['Monday','Tuesday','Wednesday','Thursday','Friday'].includes(d) }; });
    return avail;
  };

  const [availability, setAvailability] = useState(initAvail);

  const setField = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const toggleLanguage = (lang: string) => {
    setForm(f => ({
      ...f,
      languages: f.languages.includes(lang) ? f.languages.filter(l => l !== lang) : [...f.languages, lang],
    }));
  };

  const toggleConsultType = (type: string) => {
    setForm(f => ({
      ...f,
      consult_types: f.consult_types.includes(type) ? f.consult_types.filter(t => t !== type) : [...f.consult_types, type],
    }));
  };

  const [agreed, setAgreed] = useState(false);
  const { data: commission } = useQuery({
    queryKey: ['my-commission'],
    queryFn: async () => (await api.get('/onboarding/doctors/commission')).data.data,
  });
  const pct: number | undefined = commission?.offered_pct;

  const handleSave = async (accept: boolean) => {
    if (!accept && !window.confirm(`If you decline the ${pct}% platform commission you cannot be verified or listed on Deemona Doctors. You can accept later from the Verification page. Decline?`)) return;
    setSaving(true); setError('');
    try {
      // Update doctor profile
      await api.put('/doctors/me/profile', {
        medical_system:   form.medical_system,
        degree:           form.degree,
        reg_number:       form.reg_number,
        reg_body:         form.reg_body,
        experience_years: parseInt(form.experience_years) || 0,
        specialization:   form.specialization,
        city:             form.city,
        bio:              form.bio,
        languages:        form.languages,
        consult_types:    form.consult_types,
      });

      await api.post('/onboarding/doctors/credentials', {
        reg_number: form.reg_number, reg_body: form.reg_body, reg_year: form.reg_year,
        practice_license_no: form.practice_license_no, practice_license_authority: form.practice_license_authority,
      });

      // Save fees
      for (const type of form.consult_types) {
        const fee = (form.fees as any)[type];
        if (fee) {
          await api.post('/doctors/me/fees', {
            consult_type: type,
            fee_amount:   Math.round(parseFloat(fee) * 100),
            currency:     'INR',
          });
        }
      }

      // Save availability
      for (const [day, slot] of Object.entries(availability)) {
        if (slot.enabled) {
          // Generate 30-min slots between from and to
          const fromIdx = SLOTS.indexOf(slot.from);
          const toIdx   = SLOTS.indexOf(slot.to);
          const dayNum  = DAY_MAP[day];
          for (let i = fromIdx; i < toIdx; i++) {
            await api.post('/doctors/me/availability', {
              day_of_week: dayNum,
              slot_start:  SLOTS[i],
              slot_end:    SLOTS[i+1] || slot.to,
            }).catch(() => {}); // ignore duplicate conflicts
          }
        }
      }

      await api.post('/onboarding/doctors/commission', { accept, pct });

      onComplete();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const canNext = () => {
    if (step === 0) return !!form.medical_system;
    if (step === 1) return !!(form.degree && form.reg_number && form.reg_body && form.reg_year && form.practice_license_no && form.experience_years);
    if (step === 2) return !!(form.city && form.languages.length > 0);
    if (step === 3) return form.consult_types.length > 0;
    if (step === 4) return form.consult_types.every(t => !!(form.fees as any)[t]);
    return true;
  };

  return (
    <div className="dd-redesign" style={{ minHeight:'100vh', background:'var(--bg)', display:'flex', flexDirection:'column', fontFamily:'var(--font-body)' }}>
<style>{`
.dd-redesign{--dd-ink:#151d40;--dd-muted:#7b83a1;--dd-line:#e7e9f5;--dd-violet:#7057e8;--dd-blue:#4569e9;color:var(--dd-ink)!important;font-family:Inter,ui-sans-serif,system-ui,sans-serif!important}
.dd-redesign h1,.dd-redesign h2,.dd-redesign h3{color:#171f43!important;letter-spacing:-.35px}
.dd-redesign input:not([type=checkbox]):not([type=radio]),.dd-redesign textarea,.dd-redesign select{border-radius:11px!important;border-color:#e2e5f2!important;padding:11px 13px!important}
.dd-redesign button{transition:all .18s ease}
.dd-redesign button:not(:disabled):hover{filter:brightness(1.04);transform:translateY(-1px)}
.dd-redesign .dd-search{padding-left:38px!important}.dd-photo-hero{position:relative;overflow:hidden;min-height:176px;border-radius:22px;margin:0 0 24px;padding:26px 30px;display:flex;align-items:center;color:white;background-position:center;background-size:cover}
.dd-photo-hero h1{color:#fff!important;font-size:26px!important;margin:0 0 8px!important}
.dd-photo-hero p{color:#e0e2ff!important;font-size:13px;max-width:560px;line-height:1.6;margin:0}
.dd-photo-hero .dd-eyebrow{font-size:10px;letter-spacing:1.7px;text-transform:uppercase;color:#c9c5ff;font-weight:800;margin-bottom:9px}
.dd-photo-hero-content{position:relative;z-index:1;max-width:650px}
@media(max-width:650px){.dd-redesign .dd-search{padding-left:38px!important}.dd-photo-hero{padding:22px 19px;min-height:150px}.dd-photo-hero h1{font-size:22px!important}}
`}</style>
      {/* Header */}
      <div style={{ background:'#fff', borderBottom:'1px solid var(--border)', padding:'16px 24px', display:'flex', alignItems:'center', gap:16 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:32, height:32, borderRadius:8, background:'var(--primary)', display:'flex', alignItems:'center', justifyContent:'center', position:'relative' }}>
            <div style={{ position:'absolute', width:14, height:3, background:'#fff', borderRadius:2 }}/>
            <div style={{ position:'absolute', width:3, height:14, background:'#fff', borderRadius:2 }}/>
          </div>
          <span style={{ fontFamily:'var(--font-display)', fontSize:18, fontWeight:700, color:'var(--text-primary)' }}>Deemona Doctors</span>
        </div>
        <div style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:16 }}>
          <span style={{ fontSize:13, color:'var(--text-muted)' }}>Step {step+1} of {STEPS.length}</span>
          <button type="button" onClick={() => { if (window.confirm('Sign out? Your progress on this page will not be saved.')) logout(); }}
            style={{ padding:'7px 14px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border)', background:'#fff', fontSize:13, fontWeight:500, cursor:'pointer', color:'var(--text-secondary)' }}>
            Sign out
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ height:3, background:'var(--border)' }}>
        <div style={{ height:'100%', background:'var(--primary)', width:`${((step+1)/STEPS.length)*100}%`, transition:'width 0.3s ease' }}/>
      </div>

      {/* Content */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', padding:'40px 24px' }}>
        <div style={{ width:'100%', maxWidth:600 }}>

          <div className="dd-photo-hero" style={{backgroundImage:"linear-gradient(100deg,rgba(15,23,56,.97),rgba(40,39,103,.88) 54%,rgba(76,64,165,.45)),url('https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=1100&q=85')"}}><div className="dd-photo-hero-content"><div className="dd-eyebrow">Deemona Doctors · Practitioner onboarding</div><h1>Build your trusted digital practice</h1><p>Complete your professional profile, consultation preferences and availability to start connecting with patients.</p></div></div>

          {/* Step header */}
          <div style={{ marginBottom:32 }}>
            <div style={{ display:'flex', gap:8, marginBottom:8 }}>
              {STEPS.map((_, i) => (
                <div key={i} style={{ flex:1, height:3, borderRadius:2, background: i <= step ? 'var(--primary)' : 'var(--border)' }}/>
              ))}
            </div>
            <h1 style={{ fontFamily:'var(--font-display)', fontSize:28, fontWeight:700, color:'var(--text-primary)', marginBottom:6 }}>
              {STEPS[step].title}
            </h1>
            <p style={{ fontSize:15, color:'var(--text-secondary)' }}>{STEPS[step].subtitle}</p>
          </div>

          {/* Step 0 — Medical system */}
          {step === 0 && (
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              {MEDICAL_SYSTEMS.map(sys => (
                <div key={sys.id} onClick={() => setField('medical_system', sys.id)} style={{
                  padding:'20px', borderRadius:'var(--r-lg)', border:`2px solid ${form.medical_system===sys.id ? 'var(--primary)' : 'var(--border)'}`,
                  background: form.medical_system===sys.id ? 'var(--primary-light)' : '#fff',
                  cursor:'pointer', transition:'all 0.15s',
                }}>
                  <div style={{ fontSize:32, marginBottom:8 }}>{sys.icon}</div>
                  <div style={{ fontSize:15, fontWeight:700, color: form.medical_system===sys.id ? 'var(--primary)' : 'var(--text-primary)', marginBottom:3 }}>{sys.label}</div>
                  <div style={{ fontSize:12, color:'var(--text-muted)' }}>{sys.desc}</div>
                </div>
              ))}
            </div>
          )}

          {/* Step 1 — Credentials */}
          {step === 1 && (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {[
                { key:'degree',           label:'Degree / Qualification', ph:'e.g. MBBS, MD or BAMS' },
                { key:'reg_number',       label:'Medical council registration number', ph:'As printed on your registration certificate' },
                { key:'reg_body',         label:'Registering council', ph:'Choose or type your council', list:'councils' },
                { key:'reg_year',         label:'Year of registration', ph:'e.g. 2014', type:'number' },
                { key:'practice_license_no', label:'Private practice licence / approval number', ph:'e.g. clinic or practice registration no.' },
                { key:'practice_license_authority', label:'Licence issued by (optional)', ph:'e.g. District Health Authority, State Council' },
                { key:'experience_years', label:'Years of experience',    ph:'e.g. 10', type:'number' },
              ].map(f => (
                <div key={f.key}>
                  <label style={{ display:'block', fontSize:13, fontWeight:500, color:'var(--text-primary)', marginBottom:5 }}>{f.label}</label>
                  <input
                    type={f.type || 'text'} placeholder={f.ph} list={(f as any).list}
                    value={(form as any)[f.key]}
                    onChange={e => setField(f.key, e.target.value)}
                    style={{ width:'100%', padding:'10px 14px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border)', fontSize:14, outline:'none', boxSizing:'border-box' as any }}
                    onFocus={e => e.target.style.borderColor='var(--primary)'}
                    onBlur={e => e.target.style.borderColor='var(--border)'}
                  />
                </div>
              ))}
              <datalist id="councils">{(COUNCILS[form.medical_system] || COUNCILS.allopathy).map(c => <option key={c} value={c} />)}</datalist>
              <div style={{ fontSize:12.5, color:'var(--text-muted)', lineHeight:1.5, background:'var(--primary-light)', padding:'10px 12px', borderRadius:'var(--r-md)' }}>
                Our team checks these details against the official register (NMC Indian Medical Register, NCISM or NCH). You will upload your degree, council registration certificate, practice licence and ID next, from the Verification page.
              </div>
            </div>
          )}

          {/* Step 2 — Practice details */}
          {step === 2 && (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              {[
                { key:'city',           label:'City',           ph:'Mumbai, Delhi, Bangalore...' },
                { key:'specialization', label:'Specialization', ph:'e.g. General Physician, Panchakarma...' },
              ].map(f => (
                <div key={f.key}>
                  <label style={{ display:'block', fontSize:13, fontWeight:500, color:'var(--text-primary)', marginBottom:5 }}>{f.label}</label>
                  <input
                    placeholder={f.ph} value={(form as any)[f.key]}
                    onChange={e => setField(f.key, e.target.value)}
                    style={{ width:'100%', padding:'10px 14px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border)', fontSize:14, outline:'none', boxSizing:'border-box' as any }}
                  />
                </div>
              ))}
              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:500, color:'var(--text-primary)', marginBottom:5 }}>Bio</label>
                <textarea placeholder="Describe your practice, expertise and approach to patient care..."
                  value={form.bio} onChange={e => setField('bio', e.target.value)} rows={4}
                  style={{ width:'100%', padding:'10px 14px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border)', fontSize:14, outline:'none', resize:'vertical' as any, fontFamily:'var(--font-body)', boxSizing:'border-box' as any }}
                />
              </div>
              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:500, color:'var(--text-primary)', marginBottom:8 }}>Languages spoken</label>
                <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                  {LANGUAGES.map(lang => (
                    <div key={lang} onClick={() => toggleLanguage(lang)} style={{
                      padding:'6px 14px', borderRadius:'var(--r-full)', cursor:'pointer',
                      border:`1.5px solid ${form.languages.includes(lang) ? 'var(--primary)' : 'var(--border)'}`,
                      background: form.languages.includes(lang) ? 'var(--primary)' : '#fff',
                      color: form.languages.includes(lang) ? '#fff' : 'var(--text-secondary)',
                      fontSize:13, fontWeight: form.languages.includes(lang) ? 600 : 400,
                    }}>{lang}</div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 3 — Consultation types */}
          {step === 3 && (
            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
              {CONSULT_TYPES.map(ct => (
                <div key={ct.id} onClick={() => toggleConsultType(ct.id)} style={{
                  padding:'20px', borderRadius:'var(--r-lg)', cursor:'pointer',
                  border:`2px solid ${form.consult_types.includes(ct.id) ? 'var(--primary)' : 'var(--border)'}`,
                  background: form.consult_types.includes(ct.id) ? 'var(--primary-light)' : '#fff',
                  display:'flex', alignItems:'center', gap:16,
                }}>
                  <span style={{ fontSize:28 }}>{ct.icon}</span>
                  <div>
                    <div style={{ fontSize:16, fontWeight:600, color: form.consult_types.includes(ct.id) ? 'var(--primary)' : 'var(--text-primary)' }}>{ct.label}</div>
                  </div>
                  <div style={{ marginLeft:'auto', width:22, height:22, borderRadius:'50%', border:`2px solid ${form.consult_types.includes(ct.id) ? 'var(--primary)' : 'var(--border)'}`, background: form.consult_types.includes(ct.id) ? 'var(--primary)' : '#fff', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    {form.consult_types.includes(ct.id) && <span style={{ color:'#fff', fontSize:12 }}>✓</span>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Step 4 — Fees */}
          {step === 4 && (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {form.consult_types.map(type => {
                const ct = CONSULT_TYPES.find(c => c.id === type);
                return (
                  <div key={type} style={{ padding:'20px', borderRadius:'var(--r-lg)', border:'1px solid var(--border)', background:'#fff' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
                      <span style={{ fontSize:24 }}>{ct?.icon}</span>
                      <span style={{ fontSize:15, fontWeight:600, color:'var(--text-primary)', textTransform:'capitalize' }}>{ct?.label}</span>
                    </div>
                    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <span style={{ fontSize:20, color:'var(--text-secondary)' }}>₹</span>
                      <input
                        type="number" placeholder="Enter fee amount"
                        value={(form.fees as any)[type] || ''}
                        onChange={e => setForm(f => ({ ...f, fees: { ...f.fees, [type]: e.target.value } }))}
                        style={{ flex:1, padding:'10px 14px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border)', fontSize:16, fontWeight:600, outline:'none' }}
                      />
                      <span style={{ fontSize:13, color:'var(--text-muted)' }}>per session</span>
                    </div>
                  </div>
                );
              })}
              <div style={{ padding:'12px 16px', borderRadius:'var(--r-md)', background:'var(--primary-light)', fontSize:13, color:'var(--primary-dark)' }}>
                💡 Fees are in Indian Rupees (₹). You can update them anytime from your profile.
              </div>
            </div>
          )}

          {/* Step 5 — Availability */}
          {step === 5 && (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {DAYS.map(day => {
                const slot = availability[day];
                return (
                  <div key={day} style={{ padding:'14px 16px', borderRadius:'var(--r-lg)', border:`1.5px solid ${slot.enabled ? 'var(--primary)' : 'var(--border)'}`, background: slot.enabled ? 'var(--primary-light)' : '#fff' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                      <div onClick={() => setAvailability(a => ({ ...a, [day]: { ...a[day], enabled: !a[day].enabled } }))} style={{
                        width:20, height:20, borderRadius:4, border:`2px solid ${slot.enabled ? 'var(--primary)' : 'var(--border)'}`,
                        background: slot.enabled ? 'var(--primary)' : '#fff', cursor:'pointer',
                        display:'flex', alignItems:'center', justifyContent:'center',
                      }}>
                        {slot.enabled && <span style={{ color:'#fff', fontSize:11 }}>✓</span>}
                      </div>
                      <span style={{ fontSize:14, fontWeight:600, color: slot.enabled ? 'var(--primary)' : 'var(--text-secondary)', flex:1 }}>{day}</span>
                      {slot.enabled && (
                        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                          <select value={slot.from} onChange={e => setAvailability(a => ({ ...a, [day]: { ...a[day], from: e.target.value } }))} style={{ padding:'4px 8px', borderRadius:'var(--r-sm)', border:'1px solid var(--border)', fontSize:13, color:'var(--text-primary)', outline:'none' }}>
                            {SLOTS.slice(0,-1).map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                          <span style={{ fontSize:13, color:'var(--text-muted)' }}>to</span>
                          <select value={slot.to} onChange={e => setAvailability(a => ({ ...a, [day]: { ...a[day], to: e.target.value } }))} style={{ padding:'4px 8px', borderRadius:'var(--r-sm)', border:'1px solid var(--border)', fontSize:13, color:'var(--text-primary)', outline:'none' }}>
                            {SLOTS.slice(1).map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <div style={{ marginTop:16, padding:'12px 16px', borderRadius:'var(--r-md)', background:'var(--error-light)', color:'var(--error)', fontSize:13, border:'1px solid #FECACA' }}>
              {error}
            </div>
          )}

          {/* Step 6 — Commission */}
          {step === 6 && (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              <div style={{ padding:'18px 20px', borderRadius:'var(--r-lg)', background:'linear-gradient(135deg,#E6F4F1,#fff)', border:'1px solid #9ADBCF' }}>
                <div style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:4 }}>Deemona Doctors platform commission</div>
                <div style={{ fontSize:36, fontWeight:800, color:'var(--primary)', fontFamily:'var(--font-display)' }}>{pct == null ? '…' : `${pct}%`}</div>
                <div style={{ fontSize:13, color:'var(--text-secondary)' }}>of each consultation fee you receive through the app</div>
              </div>
              {pct != null && form.consult_types.length > 0 && (
                <div style={{ border:'1px solid var(--border)', borderRadius:'var(--r-lg)', overflow:'hidden' }}>
                  {form.consult_types.map(t => {
                    const fee = parseFloat((form.fees as any)[t]) || 0;
                    const cut = Math.round(fee * pct) / 100;
                    return (
                      <div key={t} style={{ display:'flex', justifyContent:'space-between', padding:'10px 14px', fontSize:13.5, borderBottom:'1px solid var(--border)', textTransform:'capitalize' }}>
                        <span>{t} · ₹{fee}</span>
                        <span>Commission ₹{cut.toFixed(0)} · <strong>You receive ₹{(fee - cut).toFixed(0)}</strong></span>
                      </div>
                    );
                  })}
                </div>
              )}
              <label style={{ display:'flex', gap:10, alignItems:'flex-start', fontSize:13.5, color:'var(--text-primary)', lineHeight:1.5, cursor:'pointer' }}>
                <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} style={{ marginTop:3 }} />
                I agree that Deemona Doctors will keep {pct ?? '…'}% of each consultation fee as platform commission. I understand that I can only be verified and listed on the platform if I accept this commission.
              </label>
              <button type="button" disabled={saving} onClick={() => handleSave(false)} style={{ alignSelf:'flex-start', background:'none', border:'none', color:'#B91C1C', fontSize:13, cursor:'pointer', padding:0, textDecoration:'underline' }}>
                I do not accept this commission
              </button>
            </div>
          )}

          {/* Navigation */}
          <div style={{ display:'flex', gap:10, marginTop:28 }}>
            {step === 0 && (
              <button type="button" onClick={() => { if (window.confirm('Sign out? Your progress on this page will not be saved.')) logout(); }} style={{ padding:'12px 24px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border)', background:'#fff', fontSize:14, fontWeight:500, cursor:'pointer', color:'var(--text-secondary)' }}>
                Cancel &amp; sign out
              </button>
            )}
            {step > 0 && (
              <button onClick={() => setStep(s => s-1)} style={{ padding:'12px 24px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border)', background:'#fff', fontSize:14, fontWeight:500, cursor:'pointer', color:'var(--text-secondary)' }}>
                ← Back
              </button>
            )}
            {step < STEPS.length-1 ? (
              <button onClick={() => setStep(s => s+1)} disabled={!canNext()} style={{
                flex:1, padding:'12px', borderRadius:'var(--r-md)', border:'none',
                background: canNext() ? 'var(--primary)' : 'var(--border)',
                color: canNext() ? '#fff' : 'var(--text-muted)',
                fontSize:15, fontWeight:600, cursor: canNext() ? 'pointer' : 'not-allowed',
              }}>
                Continue →
              </button>
            ) : (
              <button onClick={() => handleSave(true)} disabled={saving || !agreed || pct == null} style={{
                flex:1, padding:'12px', borderRadius:'var(--r-md)', border:'none',
                background: saving || !agreed ? 'var(--border)' : 'var(--primary)',
                color: saving || !agreed ? 'var(--text-muted)' : '#fff',
                fontSize:15, fontWeight:600, cursor: saving || !agreed ? 'not-allowed' : 'pointer',
              }}>
                {saving ? 'Saving...' : 'Accept & complete setup →'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
