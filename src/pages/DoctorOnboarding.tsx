import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../store';
import { Plus, LogOut, Sparkles, Check, ShieldCheck, Lock, Video, Phone, Building2, IndianRupee, Percent, AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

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

  const signOut = () => { if (window.confirm('Sign out? Your progress on this page will not be saved.')) logout(); };
  const firstName = (user?.full_name || '').replace(/^dr\.?\s+/i, '').split(' ')[0];
  const pctDone = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div className="ob-page">
      <style>{OB_CSS}</style>

      {/* Top bar */}
      <header className="ob-top">
        <div className="ob-brand">
          <span className="ob-logo"><Plus size={18} strokeWidth={3} /></span>
          <div><b>Deemona Doctors</b><small>Practitioner onboarding</small></div>
        </div>
        <div className="ob-top-right">
          <span className="ob-stepcount">Step {step+1} of {STEPS.length}</span>
          <button type="button" className="ob-signout" onClick={signOut}><LogOut size={15} /> <span>Sign out</span></button>
        </div>
      </header>
      <div className="ob-topbar"><i style={{ width: `${pctDone}%` }} /></div>

      <div className="ob-body">
        {/* Left: photo + steps */}
        <aside className="ob-aside">
          <StockPhoto src={PHOTOS.onboarding} w={900} alt="Doctor consulting a patient online" className="ob-photo" position="center 30%">
            <div className="ob-photo-overlay">
              <span className="ob-photo-tag"><Sparkles size={13} /> Welcome{firstName ? `, Dr. ${firstName}` : ''}</span>
              <h2>Build your trusted digital practice</h2>
              <p>Set up your profile once — patients across India can then book video, phone and clinic consultations with you.</p>
            </div>
          </StockPhoto>
          <ol className="ob-steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className={i < step ? 'done' : i === step ? 'current' : ''}>
                <span className="ob-step-dot">{i < step ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
                <div><b>{s.title}</b><small>{s.subtitle}</small></div>
              </li>
            ))}
          </ol>
          <div className="ob-trust">
            <div><ShieldCheck size={16} /> Credentials checked against official registers</div>
            <div><Lock size={16} /> Your details are stored securely</div>
          </div>
        </aside>

        {/* Right: form */}
        <div className="ob-main">
          <div className="ob-card">
            <div className="ob-card-head">
              <span className="ob-kicker">Step {step+1} · {pctDone}% complete</span>
              <h1>{STEPS[step].title}</h1>
              <p>{STEPS[step].subtitle}</p>
              <div className="ob-segs">{STEPS.map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
            </div>

            {/* Step 0 — Medical system */}
            {step === 0 && (
              <div className="ob-grid2">
                {MEDICAL_SYSTEMS.map(sys => {
                  const on = form.medical_system === sys.id;
                  return (
                    <button type="button" key={sys.id} onClick={() => setField('medical_system', sys.id)} className={`ob-choice ${on ? 'on' : ''}`}>
                      <span className="ob-choice-icon">{sys.icon}</span>
                      <span className="ob-choice-text"><b>{sys.label}</b><small>{sys.desc}</small></span>
                      <span className="ob-check">{on && <Check size={13} strokeWidth={3} />}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Step 1 — Credentials */}
            {step === 1 && (
              <div className="ob-fields">
                {[
                  { key:'degree',           label:'Degree / Qualification', ph:'e.g. MBBS, MD or BAMS' },
                  { key:'reg_number',       label:'Medical council registration number', ph:'As printed on your registration certificate' },
                  { key:'reg_body',         label:'Registering council', ph:'Choose or type your council', list:'councils' },
                  { key:'reg_year',         label:'Year of registration', ph:'e.g. 2014', type:'number' },
                  { key:'practice_license_no', label:'Private practice licence / approval number', ph:'e.g. clinic or practice registration no.' },
                  { key:'practice_license_authority', label:'Licence issued by (optional)', ph:'e.g. District Health Authority, State Council' },
                  { key:'experience_years', label:'Years of experience',    ph:'e.g. 10', type:'number' },
                ].map(f => (
                  <label key={f.key} className="ob-field">
                    <span>{f.label}</span>
                    <input className="ob-input" type={f.type || 'text'} placeholder={f.ph} list={(f as any).list}
                      value={(form as any)[f.key]} onChange={e => setField(f.key, e.target.value)} />
                  </label>
                ))}
                <datalist id="councils">{(COUNCILS[form.medical_system] || COUNCILS.allopathy).map(c => <option key={c} value={c} />)}</datalist>
                <div className="ob-note"><ShieldCheck size={16} /><span>Our team checks these details against the official register (NMC Indian Medical Register, NCISM or NCH). You will upload your degree, council registration certificate, practice licence and ID next, from the Verification page.</span></div>
              </div>
            )}

            {/* Step 2 — Practice details */}
            {step === 2 && (
              <div className="ob-fields">
                <div className="ob-grid2 tight">
                  {[
                    { key:'city',           label:'City',           ph:'Mumbai, Delhi, Bangalore…' },
                    { key:'specialization', label:'Specialization', ph:'e.g. General Physician, Panchakarma…' },
                  ].map(f => (
                    <label key={f.key} className="ob-field">
                      <span>{f.label}</span>
                      <input className="ob-input" placeholder={f.ph} value={(form as any)[f.key]} onChange={e => setField(f.key, e.target.value)} />
                    </label>
                  ))}
                </div>
                <label className="ob-field">
                  <span>Bio</span>
                  <textarea className="ob-input" placeholder="Describe your practice, expertise and approach to patient care…"
                    value={form.bio} onChange={e => setField('bio', e.target.value)} rows={4} />
                </label>
                <div className="ob-field">
                  <span>Languages spoken</span>
                  <div className="ob-chips">
                    {LANGUAGES.map(lang => (
                      <button type="button" key={lang} onClick={() => toggleLanguage(lang)} className={form.languages.includes(lang) ? 'on' : ''}>
                        {form.languages.includes(lang) && <Check size={13} strokeWidth={3} />}{lang}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Step 3 — Consultation types */}
            {step === 3 && (
              <div className="ob-fields">
                {CONSULT_TYPES.map(ct => {
                  const on = form.consult_types.includes(ct.id);
                  const Icon = ct.id === 'video' ? Video : ct.id === 'phone' ? Phone : Building2;
                  const sub = ct.id === 'video' ? 'Face-to-face consultations over secure video' : ct.id === 'phone' ? 'Voice consultations for quick follow-ups' : 'Patients visit you at your clinic';
                  return (
                    <button type="button" key={ct.id} onClick={() => toggleConsultType(ct.id)} className={`ob-choice wide ${on ? 'on' : ''}`}>
                      <span className="ob-choice-icon svg"><Icon size={22} /></span>
                      <span className="ob-choice-text"><b>{ct.label}</b><small>{sub}</small></span>
                      <span className="ob-check">{on && <Check size={13} strokeWidth={3} />}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Step 4 — Fees */}
            {step === 4 && (
              <div className="ob-fields">
                {form.consult_types.map(type => {
                  const ct = CONSULT_TYPES.find(c => c.id === type);
                  const Icon = type === 'video' ? Video : type === 'phone' ? Phone : Building2;
                  return (
                    <div key={type} className="ob-fee">
                      <span className="ob-choice-icon svg"><Icon size={20} /></span>
                      <b>{ct?.label}</b>
                      <div className="ob-fee-input">
                        <span>₹</span>
                        <input type="number" placeholder="Fee" value={(form.fees as any)[type] || ''}
                          onChange={e => setForm(f => ({ ...f, fees: { ...f.fees, [type]: e.target.value } }))} />
                        <small>per session</small>
                      </div>
                    </div>
                  );
                })}
                <div className="ob-note"><IndianRupee size={16} /><span>Fees are in Indian Rupees (₹). You can update them anytime from your profile.</span></div>
              </div>
            )}

            {/* Step 5 — Availability */}
            {step === 5 && (
              <div className="ob-days">
                {DAYS.map(day => {
                  const slot = availability[day];
                  return (
                    <div key={day} className={`ob-day ${slot.enabled ? 'on' : ''}`}>
                      <button type="button" role="switch" aria-checked={slot.enabled} aria-label={`${day} available`} className="ob-switch"
                        onClick={() => setAvailability(a => ({ ...a, [day]: { ...a[day], enabled: !a[day].enabled } }))}><i /></button>
                      <b>{day}</b>
                      {slot.enabled ? (
                        <div className="ob-times">
                          <select value={slot.from} onChange={e => setAvailability(a => ({ ...a, [day]: { ...a[day], from: e.target.value } }))}>
                            {SLOTS.slice(0,-1).map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                          <span>to</span>
                          <select value={slot.to} onChange={e => setAvailability(a => ({ ...a, [day]: { ...a[day], to: e.target.value } }))}>
                            {SLOTS.slice(1).map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>
                      ) : <small className="ob-off">Not available</small>}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Step 6 — Commission */}
            {step === 6 && (
              <div className="ob-fields">
                <div className="ob-commission">
                  <div>
                    <small>Deemona Doctors platform commission</small>
                    <strong>{pct == null ? '…' : `${pct}%`}</strong>
                    <span>of each consultation fee you receive through the app</span>
                  </div>
                  <Percent size={46} />
                </div>
                {pct != null && form.consult_types.length > 0 && (
                  <div className="ob-split">
                    {form.consult_types.map(t => {
                      const fee = parseFloat((form.fees as any)[t]) || 0;
                      const cut = Math.round(fee * pct) / 100;
                      return (
                        <div key={t}>
                          <span>{t} · ₹{fee}</span>
                          <span>Commission ₹{cut.toFixed(0)} · <strong>You receive ₹{(fee - cut).toFixed(0)}</strong></span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <label className="ob-agree">
                  <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
                  <span>I agree that Deemona Doctors will keep {pct ?? '…'}% of each consultation fee as platform commission. I understand that I can only be verified and listed on the platform if I accept this commission.</span>
                </label>
                <button type="button" disabled={saving} onClick={() => handleSave(false)} className="ob-decline">
                  I do not accept this commission
                </button>
              </div>
            )}

            {error && <div className="ob-error"><AlertCircle size={16} /> {error}</div>}

            {/* Navigation */}
            <div className="ob-nav">
              {step === 0 && <button type="button" className="ob-btn ghost" onClick={signOut}>Cancel &amp; sign out</button>}
              {step > 0 && <button type="button" className="ob-btn ghost" onClick={() => setStep(s => s-1)}><ArrowLeft size={16} /> Back</button>}
              {step < STEPS.length-1 ? (
                <button type="button" className="ob-btn primary" onClick={() => setStep(s => s+1)} disabled={!canNext()}>
                  Continue <ArrowRight size={16} />
                </button>
              ) : (
                <button type="button" className="ob-btn primary" onClick={() => handleSave(true)} disabled={saving || !agreed || pct == null}>
                  {saving ? 'Saving…' : <>Accept &amp; complete setup <ArrowRight size={16} /></>}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const OB_CSS = `
.ob-page{min-height:100vh;background:#F7F5FD;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif;display:flex;flex-direction:column}
.ob-page *{box-sizing:border-box}
.ob-top{display:flex;align-items:center;gap:14px;padding:14px clamp(14px,3vw,30px);background:#fff;border-bottom:1px solid #ECE8F7}
.ob-brand{display:flex;align-items:center;gap:10px}
.ob-logo{width:38px;height:38px;border-radius:12px;background:linear-gradient(135deg,#7C3AED,#4F46E5);color:#fff;display:grid;place-items:center;box-shadow:0 6px 14px rgba(109,40,217,.3)}
.ob-brand b{display:block;font-size:16px;color:#1B1446}
.ob-brand small{display:block;font-size:11.5px;color:#8A87A8}
.ob-top-right{margin-left:auto;display:flex;align-items:center;gap:12px}
.ob-stepcount{font-size:13px;font-weight:700;color:#6D28D9;background:#F3EEFF;padding:7px 12px;border-radius:999px;white-space:nowrap}
.ob-signout{display:inline-flex;align-items:center;gap:6px;border:1px solid #E4DFF3;background:#fff;color:#4A4870;font:700 13px Inter,ui-sans-serif,system-ui;padding:8px 13px;border-radius:11px;cursor:pointer}
.ob-topbar{height:3px;background:#ECE8F7}.ob-topbar i{display:block;height:100%;background:linear-gradient(90deg,#7C3AED,#4F46E5);transition:width .3s}
.ob-body{flex:1;display:grid;grid-template-columns:minmax(300px,400px) minmax(0,1fr);gap:26px;width:100%;max-width:1200px;margin:0 auto;padding:26px clamp(14px,3vw,30px) 40px;align-items:start}
.ob-aside{position:sticky;top:20px;display:flex;flex-direction:column;gap:14px}
.ob-photo{border-radius:24px;min-height:290px;box-shadow:0 16px 36px rgba(60,40,150,.18)}
.ob-photo-overlay{position:absolute;inset:0;padding:22px;display:flex;flex-direction:column;justify-content:flex-end;background:linear-gradient(180deg,rgba(91,59,234,.05) 15%,rgba(41,26,120,.93) 85%);color:#fff}
.ob-photo-tag{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;background:rgba(255,255,255,.18);backdrop-filter:blur(6px);padding:6px 11px;border-radius:999px;margin-bottom:10px}
.ob-photo h2{margin:0 0 6px;font-size:22px;line-height:1.2;letter-spacing:-.5px;color:#fff}
.ob-photo p{margin:0;font-size:13px;line-height:1.55;color:#E4DDFF}
.ob-steps{list-style:none;margin:0;padding:10px;background:#fff;border:1px solid #ECE8F7;border-radius:20px}
.ob-steps li{display:flex;align-items:center;gap:11px;padding:8px 8px;border-radius:13px}
.ob-steps li.current{background:#F3EEFF}
.ob-step-dot{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;background:#F1EEF9;color:#8A87A8;flex-shrink:0}
.ob-steps li.done .ob-step-dot{background:#7C3AED;color:#fff}
.ob-steps li.current .ob-step-dot{background:linear-gradient(135deg,#7C3AED,#4F46E5);color:#fff;box-shadow:0 0 0 4px rgba(124,58,237,.15)}
.ob-steps b{display:block;font-size:13.5px;color:#1B1446}
.ob-steps li:not(.current):not(.done) b{color:#6B6890}
.ob-steps small{display:block;font-size:11.5px;color:#9A97B5;margin-top:1px}
.ob-trust{display:flex;flex-direction:column;gap:8px;font-size:12.5px;color:#5B5880;padding:0 6px}
.ob-trust div{display:flex;align-items:center;gap:8px}.ob-trust svg{color:#7C3AED;flex-shrink:0}
.ob-card{background:#fff;border:1px solid #ECE8F7;border-radius:26px;padding:28px clamp(18px,3vw,34px);box-shadow:0 14px 36px rgba(40,30,110,.07)}
.ob-card-head{margin-bottom:24px}
.ob-kicker{font-size:11.5px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.ob-card h1{margin:8px 0 4px;font-size:28px;letter-spacing:-.7px;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif;font-weight:800}
.ob-card-head p{margin:0;font-size:14.5px;color:#6B6890}
.ob-segs{display:flex;gap:6px;margin-top:16px}.ob-segs i{flex:1;height:5px;border-radius:9px;background:#F1EEF9}.ob-segs i.on{background:linear-gradient(90deg,#7C3AED,#5B3BEA)}
.ob-grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.ob-grid2.tight{gap:14px}
.ob-choice{display:flex;align-items:center;gap:13px;text-align:left;padding:15px;border-radius:17px;border:1.5px solid #E9E4F6;background:#fff;cursor:pointer;font-family:inherit;transition:.16s;width:100%}
.ob-choice:hover{border-color:#C9B8F8;transform:translateY(-1px)}
.ob-choice.on{border-color:#7C3AED;background:#FAF7FF;box-shadow:0 0 0 3px rgba(124,58,237,.12)}
.ob-choice-icon{width:46px;height:46px;border-radius:14px;background:#F3EEFF;display:grid;place-items:center;font-size:24px;flex-shrink:0}
.ob-choice-icon.svg{color:#6D28D9}
.ob-choice.on .ob-choice-icon{background:linear-gradient(135deg,#EDE4FF,#E0E7FF)}
.ob-choice-text{flex:1;min-width:0}
.ob-choice-text b{display:block;font-size:15px;color:#1B1446}
.ob-choice-text small{display:block;font-size:12.5px;color:#8A87A8;margin-top:2px}
.ob-check{width:22px;height:22px;border-radius:50%;border:2px solid #DCD5F0;display:grid;place-items:center;flex-shrink:0;color:#fff}
.ob-choice.on .ob-check{background:#7C3AED;border-color:#7C3AED}
.ob-fields{display:flex;flex-direction:column;gap:15px}
.ob-field{display:flex;flex-direction:column;gap:7px;min-width:0}
.ob-field>span{font-size:13px;font-weight:700;color:#2E2A5A}
.ob-input{width:100%;border:1.5px solid #E6E1F4;background:#FCFBFF;border-radius:13px;padding:12px 14px;font:14.5px Inter,ui-sans-serif,system-ui;color:#1B1446;outline:none;transition:.15s;resize:vertical}
.ob-input:focus{border-color:#8B5CF6;background:#fff;box-shadow:0 0 0 4px rgba(139,92,246,.13)}
.ob-chips{display:flex;flex-wrap:wrap;gap:8px}
.ob-chips button{display:inline-flex;align-items:center;gap:5px;border:1.5px solid #E6E1F4;background:#fff;color:#4A4870;font:600 13px Inter,ui-sans-serif,system-ui;padding:8px 14px;border-radius:999px;cursor:pointer;transition:.15s}
.ob-chips button:hover{border-color:#C9B8F8}
.ob-chips button.on{background:linear-gradient(120deg,#7C3AED,#5B3BEA);border-color:transparent;color:#fff}
.ob-note{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.55;color:#4C3F8F;background:#F5F1FF;border:1px solid #E7DEFF;border-radius:14px;padding:12px 14px}
.ob-note svg{flex-shrink:0;color:#7C3AED;margin-top:2px}
.ob-fee{display:flex;align-items:center;gap:13px;padding:14px 16px;border:1.5px solid #E9E4F6;border-radius:17px;flex-wrap:wrap}
.ob-fee>b{font-size:15px;flex:1;min-width:90px}
.ob-fee-input{display:flex;align-items:center;gap:8px;border:1.5px solid #E6E1F4;border-radius:13px;padding:0 12px;background:#FCFBFF}
.ob-fee-input:focus-within{border-color:#8B5CF6;box-shadow:0 0 0 4px rgba(139,92,246,.13)}
.ob-fee-input span{font-size:18px;font-weight:700;color:#6D28D9}
.ob-fee-input input{width:110px;border:0;outline:none;background:transparent;font:700 17px Inter,ui-sans-serif,system-ui;color:#1B1446;padding:11px 0}
.ob-fee-input small{font-size:12px;color:#8A87A8;white-space:nowrap}
.ob-days{display:flex;flex-direction:column;gap:8px}
.ob-day{display:flex;align-items:center;gap:13px;padding:11px 14px;border-radius:15px;border:1.5px solid #ECE8F7;background:#fff;flex-wrap:wrap}
.ob-day.on{border-color:#D9CCFB;background:#FBF9FF}
.ob-day>b{flex:1;font-size:14.5px;min-width:90px;color:#1B1446}
.ob-day:not(.on)>b{color:#8A87A8}
.ob-switch{width:42px;height:24px;border-radius:99px;border:0;background:#DCD7EA;position:relative;cursor:pointer;flex-shrink:0;transition:.15s;padding:0}
.ob-switch i{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:.15s}
.ob-day.on .ob-switch{background:#7C3AED}.ob-day.on .ob-switch i{left:21px}
.ob-times{display:flex;align-items:center;gap:8px}
.ob-times select{border:1.5px solid #E6E1F4;border-radius:10px;padding:7px 9px;font:600 13.5px Inter,ui-sans-serif,system-ui;color:#1B1446;background:#fff;outline:none}
.ob-times span,.ob-off{font-size:13px;color:#8A87A8}
.ob-commission{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:20px 22px;border-radius:20px;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 14px 30px rgba(79,70,229,.22)}
.ob-commission small{display:block;font-size:13px;color:#E4DDFF}
.ob-commission strong{display:block;font-size:42px;font-weight:850;letter-spacing:-1px;line-height:1.15}
.ob-commission span{font-size:13px;color:#E4DDFF}
.ob-commission svg{opacity:.35;flex-shrink:0}
.ob-split{border:1.5px solid #ECE8F7;border-radius:16px;overflow:hidden}
.ob-split div{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:11px 15px;font-size:13.5px;border-top:1px solid #F1EEF9}.ob-split div span:first-child{text-transform:capitalize}
.ob-split div:first-child{border-top:0}
.ob-split strong{color:#5B21B6}
.ob-agree{display:flex;gap:11px;align-items:flex-start;font-size:13.5px;line-height:1.55;color:#2E2A5A;cursor:pointer;background:#FAF8FF;border:1px solid #EEE9FF;border-radius:14px;padding:13px 14px}
.ob-agree input{width:18px;height:18px;margin-top:2px;accent-color:#7C3AED;flex-shrink:0}
.ob-decline{align-self:flex-start;background:none;border:0;color:#B91C1C;font:600 13px Inter,ui-sans-serif,system-ui;cursor:pointer;padding:0;text-decoration:underline}
.ob-error{display:flex;gap:8px;align-items:center;margin-top:16px;padding:12px 14px;border-radius:13px;background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;font-size:13.5px}
.ob-nav{display:flex;gap:10px;margin-top:26px;padding-top:20px;border-top:1px solid #F1EEF9}
.ob-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:14px;padding:13px 22px;font:700 14.5px Inter,ui-sans-serif,system-ui;cursor:pointer;transition:.16s}
.ob-btn.ghost{border:1.5px solid #E4DFF3;background:#fff;color:#4A4870}
.ob-btn.ghost:hover{border-color:#C9B8F8;color:#5B21B6}
.ob-btn.primary{flex:1;border:0;background:linear-gradient(120deg,#7C3AED,#5B3BEA 60%,#4F46E5);color:#fff;box-shadow:0 10px 22px rgba(91,59,234,.3)}
.ob-btn.primary:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 14px 26px rgba(91,59,234,.36)}
.ob-btn.primary:disabled{background:#E7E3F2;color:#A29FBD;box-shadow:none;cursor:not-allowed}
@media(max-width:900px){.ob-body{grid-template-columns:1fr;gap:16px;padding-top:16px}.ob-aside{position:static}.ob-photo{min-height:200px}.ob-steps,.ob-trust{display:none}}
@media(max-width:600px){.ob-brand small,.ob-signout span{display:none}.ob-grid2{grid-template-columns:1fr}.ob-card{padding:20px 16px;border-radius:22px}.ob-card h1{font-size:24px}.ob-photo{min-height:180px;border-radius:20px}.ob-photo h2{font-size:19px}.ob-day{gap:10px}.ob-times{width:100%;padding-left:55px}.ob-commission strong{font-size:34px}.ob-nav{flex-wrap:wrap}.ob-btn.ghost{padding:13px 16px}}
`;
