import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Search, X, Check, Plus, ChevronLeft, ChevronRight, ArrowLeft, ArrowRight, Stethoscope, Star, Briefcase, MapPin, Sparkles, AlertTriangle, CalendarPlus } from 'lucide-react';
import StockPhoto, { PEXELS } from '../components/StockPhoto';
import DoctorPhoto from '../components/DoctorPhoto';

// Comprehensive symptom list sorted alphabetically
const ALL_SYMPTOMS = [
  { id:'abdominal_bloating', label:'Abdominal bloating', specialty:'allopathy' },
  { id:'abdominal_cramps', label:'Abdominal cramps', specialty:'allopathy' },
  { id:'abdominal_pain', label:'Abdominal pain', specialty:'allopathy' },
  { id:'acne', label:'Acne', specialty:'allopathy' },
  { id:'allergic_reaction', label:'Allergic reaction', specialty:'homeopathy' },
  { id:'anxiety', label:'Anxiety', specialty:'homeopathy' },
  { id:'appetite_loss', label:'Appetite loss', specialty:'ayurveda' },
  { id:'arm_pain', label:'Arm pain', specialty:'allopathy' },
  { id:'back_pain', label:'Back pain', specialty:'ayurveda' },
  { id:'bad_breath', label:'Bad breath', specialty:'ayurveda' },
  { id:'baldness', label:'Baldness / Hair loss', specialty:'ayurveda' },
  { id:'bloating', label:'Bloating', specialty:'allopathy' },
  { id:'blood_in_stool', label:'Blood in stool', specialty:'allopathy' },
  { id:'blood_in_urine', label:'Blood in urine', specialty:'allopathy' },
  { id:'blurred_vision', label:'Blurred vision', specialty:'allopathy' },
  { id:'body_ache', label:'Body ache', specialty:'allopathy' },
  { id:'breathlessness', label:'Breathlessness', specialty:'allopathy' },
  { id:'burning_urination', label:'Burning urination', specialty:'allopathy' },
  { id:'chest_pain', label:'Chest pain', specialty:'allopathy' },
  { id:'chest_tightness', label:'Chest tightness', specialty:'allopathy' },
  { id:'chills', label:'Chills', specialty:'allopathy' },
  { id:'chronic_fatigue', label:'Chronic fatigue', specialty:'naturopathy' },
  { id:'cold_hands', label:'Cold hands and feet', specialty:'allopathy' },
  { id:'confusion', label:'Confusion / Brain fog', specialty:'allopathy' },
  { id:'constipation', label:'Constipation', specialty:'ayurveda' },
  { id:'cough', label:'Cough', specialty:'allopathy' },
  { id:'dandruff', label:'Dandruff', specialty:'ayurveda' },
  { id:'depression', label:'Depression', specialty:'homeopathy' },
  { id:'diabetes', label:'Diabetes symptoms', specialty:'allopathy' },
  { id:'diarrhea', label:'Diarrhea', specialty:'allopathy' },
  { id:'dizziness', label:'Dizziness', specialty:'allopathy' },
  { id:'dry_eyes', label:'Dry eyes', specialty:'allopathy' },
  { id:'dry_mouth', label:'Dry mouth', specialty:'allopathy' },
  { id:'dry_skin', label:'Dry skin', specialty:'allopathy' },
  { id:'ear_pain', label:'Ear pain', specialty:'allopathy' },
  { id:'eczema', label:'Eczema', specialty:'homeopathy' },
  { id:'erectile_dysfunction', label:'Erectile dysfunction', specialty:'allopathy' },
  { id:'excessive_sweating', label:'Excessive sweating', specialty:'allopathy' },
  { id:'excessive_thirst', label:'Excessive thirst', specialty:'allopathy' },
  { id:'eye_pain', label:'Eye pain', specialty:'allopathy' },
  { id:'fatigue', label:'Fatigue', specialty:'allopathy' },
  { id:'fever', label:'Fever', specialty:'allopathy' },
  { id:'flatulence', label:'Flatulence / Gas', specialty:'ayurveda' },
  { id:'foot_pain', label:'Foot pain', specialty:'allopathy' },
  { id:'frequent_urination', label:'Frequent urination', specialty:'allopathy' },
  { id:'hair_fall', label:'Hair fall', specialty:'ayurveda' },
  { id:'headache', label:'Headache', specialty:'allopathy' },
  { id:'heartburn', label:'Heartburn', specialty:'allopathy' },
  { id:'high_bp', label:'High blood pressure', specialty:'allopathy' },
  { id:'high_cholesterol', label:'High cholesterol', specialty:'allopathy' },
  { id:'hives', label:'Hives / Urticaria', specialty:'homeopathy' },
  { id:'indigestion', label:'Indigestion', specialty:'ayurveda' },
  { id:'insomnia', label:'Insomnia', specialty:'homeopathy' },
  { id:'irregular_heartbeat', label:'Irregular heartbeat', specialty:'allopathy' },
  { id:'irregular_periods', label:'Irregular periods', specialty:'allopathy' },
  { id:'itching', label:'Itching', specialty:'homeopathy' },
  { id:'jaundice', label:'Jaundice', specialty:'allopathy' },
  { id:'joint_pain', label:'Joint pain', specialty:'ayurveda' },
  { id:'kidney_stones', label:'Kidney stones', specialty:'allopathy' },
  { id:'knee_pain', label:'Knee pain', specialty:'ayurveda' },
  { id:'leg_cramps', label:'Leg cramps', specialty:'allopathy' },
  { id:'leg_pain', label:'Leg pain', specialty:'allopathy' },
  { id:'leg_swelling', label:'Leg swelling', specialty:'allopathy' },
  { id:'loose_motion', label:'Loose motion', specialty:'allopathy' },
  { id:'low_bp', label:'Low blood pressure', specialty:'allopathy' },
  { id:'low_libido', label:'Low libido', specialty:'ayurveda' },
  { id:'memory_loss', label:'Memory loss', specialty:'allopathy' },
  { id:'menstrual_cramps', label:'Menstrual cramps', specialty:'allopathy' },
  { id:'migraine', label:'Migraine', specialty:'allopathy' },
  { id:'mood_swings', label:'Mood swings', specialty:'homeopathy' },
  { id:'mouth_ulcers', label:'Mouth ulcers', specialty:'allopathy' },
  { id:'muscle_cramps', label:'Muscle cramps', specialty:'allopathy' },
  { id:'muscle_weakness', label:'Muscle weakness', specialty:'allopathy' },
  { id:'nausea', label:'Nausea', specialty:'allopathy' },
  { id:'neck_pain', label:'Neck pain', specialty:'allopathy' },
  { id:'night_sweats', label:'Night sweats', specialty:'allopathy' },
  { id:'numbness', label:'Numbness / Tingling', specialty:'allopathy' },
  { id:'obesity', label:'Obesity / Overweight', specialty:'naturopathy' },
  { id:'oily_skin', label:'Oily skin', specialty:'ayurveda' },
  { id:'palpitations', label:'Palpitations', specialty:'allopathy' },
  { id:'panic_attacks', label:'Panic attacks', specialty:'homeopathy' },
  { id:'pid', label:'Pelvic pain', specialty:'allopathy' },
  { id:'psoriasis', label:'Psoriasis', specialty:'homeopathy' },
  { id:'rash', label:'Rash / Skin redness', specialty:'allopathy' },
  { id:'runny_nose', label:'Runny nose', specialty:'allopathy' },
  { id:'scalp_itching', label:'Scalp itching', specialty:'ayurveda' },
  { id:'sexual_weakness', label:'Sexual weakness', specialty:'unani' },
  { id:'shortness_of_breath', label:'Shortness of breath', specialty:'allopathy' },
  { id:'shoulder_pain', label:'Shoulder pain', specialty:'allopathy' },
  { id:'sinus', label:'Sinus / Sinusitis', specialty:'allopathy' },
  { id:'skin_dryness', label:'Skin dryness', specialty:'ayurveda' },
  { id:'skin_infection', label:'Skin infection', specialty:'allopathy' },
  { id:'sleep_apnea', label:'Sleep apnea', specialty:'allopathy' },
  { id:'sneezing', label:'Sneezing', specialty:'allopathy' },
  { id:'sore_throat', label:'Sore throat', specialty:'allopathy' },
  { id:'stomach_ulcer', label:'Stomach ulcer', specialty:'allopathy' },
  { id:'stress', label:'Stress', specialty:'yoga' },
  { id:'swollen_glands', label:'Swollen glands', specialty:'allopathy' },
  { id:'thyroid', label:'Thyroid issues', specialty:'allopathy' },
  { id:'toothache', label:'Toothache', specialty:'allopathy' },
  { id:'tremors', label:'Tremors / Shaking', specialty:'allopathy' },
  { id:'urinary_infection', label:'Urinary infection', specialty:'allopathy' },
  { id:'vomiting', label:'Vomiting', specialty:'allopathy' },
  { id:'weakness', label:'Weakness / Lethargy', specialty:'ayurveda' },
  { id:'weight_gain', label:'Weight gain', specialty:'naturopathy' },
  { id:'weight_loss', label:'Unexplained weight loss', specialty:'allopathy' },
  { id:'wheezing', label:'Wheezing', specialty:'allopathy' },
  { id:'wrist_pain', label:'Wrist pain', specialty:'allopathy' },
].sort((a, b) => a.label.localeCompare(b.label));

const SPECIALTY_LABELS: Record<string, string> = {
  allopathy:'Allopathy', homeopathy:'Homeopathy', ayurveda:'Ayurveda',
  yoga:'Yoga Therapy', naturopathy:'Naturopathy', unani:'Unani',
};

const SPECIALTY_COLORS: Record<string, string> = {
  allopathy:'#2563EB', homeopathy:'#7C3AED', ayurveda:'#0A7B6C',
  yoga:'#EA580C', naturopathy:'#16A34A', unani:'#0369A1',
};

const PAGE_SIZE = 20;

export default function SymptomSearch({ onBook }: { onBook: (doctorId: string) => void }) {
  const [selected, setSelected] = useState<typeof ALL_SYMPTOMS[0][]>([]);
  const [step, setStep] = useState<'symptoms'|'results'>('symptoms');
  const [searchText, setSearchText] = useState('');
  const [customSymptom, setCustomSymptom] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const [page, setPage] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const filtered = ALL_SYMPTOMS.filter(s =>
    !searchText || s.label.toLowerCase().includes(searchText.toLowerCase())
  );

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  const suggestedSpecialty = selected.length > 0
    ? selected[0].specialty
    : 'allopathy';

  const { data: doctors, isLoading } = useQuery({
    queryKey: ['symptom-doctors', suggestedSpecialty],
    queryFn: async () => {
      const { data } = await api.get('/doctors', { params: { medical_system: suggestedSpecialty, limit: 6 } });
      return data.data || [];
    },
    enabled: step === 'results',
  });

  const toggleSymptom = (s: typeof ALL_SYMPTOMS[0]) => {
    setSelected(prev =>
      prev.find(p => p.id === s.id)
        ? prev.filter(p => p.id !== s.id)
        : [...prev, s]
    );
  };

  const addCustomSymptom = () => {
    if (!customSymptom.trim()) return;
    const custom = { id: `custom_${Date.now()}`, label: customSymptom.trim(), specialty: 'allopathy' };
    setSelected(prev => [...prev, custom]);
    setCustomSymptom('');
    setShowCustom(false);
  };

  useEffect(() => { setPage(0); }, [searchText]);


  const sc = SPECIALTY_COLORS[suggestedSpecialty];

  return (
    <div className="ss-page">
      <style>{CSS}</style>
      {step === 'symptoms' ? (
        <>
          {/* Header */}
          <section className="ss-hero">
            <div className="ss-hero-text">
              <span className="ss-eyebrow"><Sparkles size={13} /> Symptom checker</span>
              <h1>What are your symptoms?</h1>
              <p>Search and select your symptoms — we'll recommend the right specialist.</p>
              <div className="ss-hero-search">
                <Search size={19} />
                <input
                  ref={searchRef}
                  placeholder="Search symptoms... (e.g. headache, fever, back pain)"
                  value={searchText}
                  onChange={e => setSearchText(e.target.value)}
                />
                {searchText && <button onClick={() => setSearchText('')} aria-label="Clear"><X size={15} /></button>}
              </div>
              <div className="ss-steps">
                <span className="on"><i>1</i> Pick symptoms</span>
                <span className={selected.length ? 'on' : ''}><i>2</i> See specialist</span>
                <span><i>3</i> Book a doctor</span>
              </div>
            </div>
            <StockPhoto src={PEXELS.consult} w={1000} alt="Doctor listening to a patient" className="ss-hero-photo" position="center 30%">
              <div className="ss-photo-chip"><Stethoscope size={15} /> 110+ symptoms · 6 systems</div>
            </StockPhoto>
          </section>

          <div className="ss-grid">
            <div className="ss-main">
              <section className="ss-card">
                {/* Results count */}
                <div className="ss-count">
                  <span>Showing <b>{paged.length}</b> of {filtered.length} symptoms{searchText && ` matching "${searchText}"`}</span>
                  {selected.length > 0 && <em>{selected.length} selected</em>}
                </div>

                {/* Symptom list */}
                {paged.length === 0 ? (
                  <div className="ss-empty">
                    <span><Search size={22} /></span>
                    <b>No matching symptoms</b>
                    <small>Can't find your symptom? Add it manually below.</small>
                    <button className="ss-btn-primary" onClick={() => { setShowCustom(true); setCustomSymptom(searchText); }}><Plus size={15} /> Add "{searchText}" as custom symptom</button>
                  </div>
                ) : (
                  <div className="ss-chips">
                    {paged.map(s => {
                      const isSelected = !!selected.find(p => p.id === s.id);
                      const color = SPECIALTY_COLORS[s.specialty];
                      return (
                        <button key={s.id} onClick={() => toggleSymptom(s)} className={`ss-sym ${isSelected ? 'on' : ''}`} style={{ ['--c' as any]: color }}>
                          <span className="ss-box">{isSelected && <Check size={13} />}</span>
                          <span className="ss-sym-text"><b>{s.label}</b><small>{SPECIALTY_LABELS[s.specialty]}</small></span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="ss-pages">
                    <button onClick={() => setPage(p => Math.max(0, p-1))} disabled={page === 0}><ChevronLeft size={15} /> Prev</button>
                    <span>Page {page+1} of {totalPages}</span>
                    <button onClick={() => setPage(p => Math.min(totalPages-1, p+1))} disabled={page >= totalPages-1}>Next <ChevronRight size={15} /></button>
                  </div>
                )}

                {/* Custom symptom */}
                {!showCustom ? (
                  <button className="ss-custom-btn" onClick={() => setShowCustom(true)}><Plus size={16} /> Can't find your symptom? Add it manually</button>
                ) : (
                  <div className="ss-custom">
                    <input
                      autoFocus
                      placeholder="Describe your symptom..."
                      value={customSymptom}
                      onChange={e => setCustomSymptom(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && addCustomSymptom()}
                    />
                    <button className="ss-btn-primary" onClick={addCustomSymptom} disabled={!customSymptom.trim()}>Add</button>
                    <button className="ss-btn-ghost" onClick={() => { setShowCustom(false); setCustomSymptom(''); }}>Cancel</button>
                  </div>
                )}
              </section>
            </div>

            <aside className="ss-side">
              {/* Selected symptoms */}
              <section className="ss-card ss-sel">
                <div className="ss-kicker">Your selection</div>
                <h2>Selected symptoms ({selected.length})</h2>
                {selected.length === 0 ? (
                  <p className="ss-hint">Tap the symptoms you have. You can choose more than one.</p>
                ) : (
                  <>
                    <div className="ss-tags">
                      {selected.map(s => (
                        <span key={s.id} style={{ ['--c' as any]: SPECIALTY_COLORS[s.specialty] }}>
                          {s.label}
                          <button onClick={() => setSelected(prev => prev.filter(p => p.id !== s.id))} aria-label={`Remove ${s.label}`}><X size={12} /></button>
                        </span>
                      ))}
                    </div>
                    <div className="ss-rec" style={{ ['--c' as any]: sc }}>
                      <span><Stethoscope size={18} /></span>
                      <div><small>Recommended specialist</small><b>{SPECIALTY_LABELS[suggestedSpecialty]}</b></div>
                    </div>
                    <button className="ss-btn-primary wide" onClick={() => setStep('results')}>
                      Find {SPECIALTY_LABELS[suggestedSpecialty]} doctors <ArrowRight size={16} />
                    </button>
                  </>
                )}
              </section>

              {selected.length > 0 && (
                <button className="ss-float" onClick={() => setStep('results')} style={{ ['--c' as any]: sc }}>
                  <span>{selected.length}</span> Find {SPECIALTY_LABELS[suggestedSpecialty]} doctors <ArrowRight size={16} />
                </button>
              )}

              <div className="ss-warn"><AlertTriangle size={16} /><span>Not for emergencies. For chest pain, breathing trouble or severe injury call <a href="tel:112">112</a>.</span></div>
            </aside>
          </div>
        </>
      ) : (
        <>
          {/* Results */}
          <section className="ss-res-hero" style={{ ['--c' as any]: sc }}>
            <StockPhoto src={PEXELS.stethoscope} w={1200} alt="Doctor with a stethoscope" className="ss-res-photo" position="center 30%" />
            <div className="ss-res-text">
              <button className="ss-back" onClick={() => setStep('symptoms')}><ArrowLeft size={15} /> Back</button>
              <div className="ss-kicker light">Matched for you</div>
              <h2>Recommended doctors</h2>
              <p><b>{SPECIALTY_LABELS[suggestedSpecialty]}</b> specialists for your symptoms</p>
              {/* Selected symptoms chips */}
              <div className="ss-res-tags">
                {selected.map(s => <span key={s.id}>{s.label}</span>)}
              </div>
            </div>
          </section>

          {isLoading ? (
            <div className="ss-loading"><span className="ss-spin" /> Finding the best doctors for you...</div>
          ) : !doctors?.length ? (
            <div className="ss-empty boxed">
              <span><Search size={24} /></span>
              <b>No doctors available</b>
              <small>Try different symptoms or browse all doctors</small>
            </div>
          ) : (
            <div className="ss-docs">
              {doctors.map((doc: any) => {
                const color = SPECIALTY_COLORS[doc.medical_system] || '#7C3AED';
                const rating = doc.avg_rating ? parseFloat(String(doc.avg_rating)).toFixed(1) : null;
                const fees = Array.isArray(doc.fees) ? doc.fees : [];
                const minFee = fees.length > 0 ? Math.min(...fees.filter((f: any) => f?.fee).map((f: any) => f.fee)) : null;

                return (
                  <div key={doc.id} className="ss-doc" style={{ ['--c' as any]: color }}>
                    <div className="ss-doc-top">
                      <DoctorPhoto item={{ doctor_name: doc.full_name, doctor_avatar: doc.avatar_url || doc.doctor_avatar }} size={60} round />
                      <div className="ss-doc-name">
                        <b>{doc.full_name}</b>
                        <small>{doc.degree}{doc.specialization ? ` · ${doc.specialization}` : ''}</small>
                        <em>{SPECIALTY_LABELS[doc.medical_system] || doc.medical_system}</em>
                      </div>
                    </div>
                    <div className="ss-doc-meta">
                      {rating && <span className="star"><Star size={13} /> {rating}</span>}
                      {doc.experience_years > 0 && <span><Briefcase size={13} /> {doc.experience_years} yrs</span>}
                      {doc.city && <span><MapPin size={13} /> {doc.city}</span>}
                    </div>
                    <div className="ss-doc-foot">
                      <div>{minFee ? <><b>₹{(minFee/100).toFixed(0)}</b><small> onwards</small></> : <small>Fee on booking</small>}</div>
                      <button onClick={() => onBook(doc.id)}><CalendarPlus size={15} /> Book</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,sans-serif';
const CSS = `
.ss-page{max-width:1160px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:${F}}
.ss-page *{box-sizing:border-box}
.ss-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(260px,.8fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:20px}
.ss-hero-text{padding:32px;min-width:0}
.ss-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.ss-hero h1{font-size:36px;letter-spacing:-1px;margin:14px 0 6px;color:#fff;font-weight:850;font-family:${F}}
.ss-hero p{font-size:15px;line-height:1.6;color:#E4DDFF;margin:0 0 18px}
.ss-hero-search{display:flex;align-items:center;gap:10px;background:#fff;border-radius:16px;padding:0 8px 0 16px;color:#8A87A8;box-shadow:0 14px 30px rgba(20,14,70,.25);max-width:540px}
.ss-hero-search input{flex:1;min-width:0;border:0;outline:none;background:transparent;font:15px ${F};color:#1B1446;padding:15px 0}
.ss-hero-search button{border:0;background:#F3EEFF;color:#6D28D9;width:30px;height:30px;border-radius:9px;display:grid;place-items:center;cursor:pointer}
.ss-steps{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}
.ss-steps span{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:700;color:#C4B5FD}
.ss-steps span+span:before{content:"";width:18px;height:1.5px;background:rgba(255,255,255,.3);margin-right:2px}
.ss-steps i{font-style:normal;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:11.5px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.25)}
.ss-steps .on{color:#fff}.ss-steps .on i{background:#fff;color:#5B21B6;border-color:#fff}
.ss-hero-photo{min-height:280px}
.ss-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.ss-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.ss-grid{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:18px;align-items:start}
.ss-main{min-width:0}
.ss-side{display:flex;flex-direction:column;gap:14px;position:sticky;top:16px}
.ss-card{background:#fff;border:1px solid #ECE8F7;border-radius:24px;padding:20px;box-shadow:0 10px 28px rgba(40,30,110,.06)}
.ss-kicker{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.ss-kicker.light{color:#DDD6FE}
.ss-page h2{font-size:18px;margin:3px 0 12px;font-weight:850;color:#1B1446;font-family:${F}}
.ss-count{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#8A87A8;margin-bottom:14px}
.ss-count b{color:#1B1446}
.ss-count em{font-style:normal;font-size:12px;font-weight:800;color:#6D28D9;background:#F3EEFF;padding:4px 10px;border-radius:999px}
.ss-chips{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:9px}
.ss-sym{display:flex;align-items:center;gap:10px;text-align:left;padding:11px 12px;border-radius:14px;border:1.5px solid #EEEAF8;background:#FCFBFF;cursor:pointer;font-family:inherit;transition:.14s;min-width:0}
.ss-sym:hover{border-color:color-mix(in srgb,var(--c) 45%,white);background:#fff;transform:translateY(-1px)}
.ss-sym.on{border-color:var(--c);background:color-mix(in srgb,var(--c) 7%,white);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 12%,transparent)}
.ss-box{width:22px;height:22px;border-radius:7px;border:2px solid #D8D2EC;background:#fff;display:grid;place-items:center;color:#fff;flex-shrink:0}
.ss-sym.on .ss-box{background:var(--c);border-color:var(--c)}
.ss-sym-text{min-width:0}
.ss-sym-text b{display:block;font-size:13.5px;font-weight:600;color:#1B1446;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ss-sym.on .ss-sym-text b{color:var(--c);font-weight:800}
.ss-sym-text small{display:block;font-size:11px;font-weight:700;color:var(--c);opacity:.85}
.ss-empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:28px 12px;text-align:center}
.ss-empty.boxed{background:#fff;border:1px dashed #DCD5F0;border-radius:24px;padding:50px 18px}
.ss-empty>span{width:52px;height:52px;border-radius:16px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:4px}
.ss-empty b{font-size:15.5px}.ss-empty small{font-size:13px;color:#8A87A8;margin-bottom:8px}
.ss-pages{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:16px}
.ss-pages span{font-size:13px;color:#8A87A8}
.ss-pages button{display:inline-flex;align-items:center;gap:4px;border:1px solid #E4DFF3;background:#fff;color:#4A4870;font:700 13px ${F};padding:8px 13px;border-radius:10px;cursor:pointer}
.ss-pages button:disabled{opacity:.45;cursor:not-allowed}
.ss-custom-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:7px;margin-top:14px;padding:12px;border-radius:14px;border:1.5px dashed #D3C8F2;background:#FCFBFF;color:#5B21B6;font:700 13.5px ${F};cursor:pointer}
.ss-custom{display:flex;gap:8px;margin-top:14px;padding:12px;border-radius:16px;border:1.5px solid #C9B8F8;background:#FCFBFF;flex-wrap:wrap}
.ss-custom input{flex:1;min-width:180px;border:1.5px solid #E6E1F4;border-radius:11px;padding:10px 12px;font:14px ${F};outline:none;color:#1B1446}
.ss-custom input:focus{border-color:#8B5CF6}
.ss-btn-primary,.ss-btn-ghost{display:inline-flex;align-items:center;justify-content:center;gap:7px;font:800 13.5px ${F};padding:10px 16px;border-radius:12px;cursor:pointer;white-space:nowrap}
.ss-btn-primary{border:0;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;box-shadow:0 8px 18px rgba(91,59,234,.25)}
.ss-btn-primary:disabled{background:#E7E3F2;color:#A29FBD;box-shadow:none;cursor:not-allowed}
.ss-btn-primary.wide{width:100%;padding:13px;font-size:14.5px}
.ss-btn-ghost{border:1.5px solid #E4DFF3;background:#fff;color:#4A4870}
.ss-hint{font-size:13px;color:#8A87A8;line-height:1.55;margin:0;padding:14px;border-radius:14px;background:#FAF8FF;border:1px dashed #E2DBF5}
.ss-tags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}
.ss-tags span{display:inline-flex;align-items:center;gap:5px;padding:5px 6px 5px 11px;border-radius:999px;background:color-mix(in srgb,var(--c) 9%,white);border:1px solid color-mix(in srgb,var(--c) 25%,white);font-size:12.5px;font-weight:700;color:var(--c)}
.ss-tags button{border:0;background:color-mix(in srgb,var(--c) 15%,white);color:var(--c);width:18px;height:18px;border-radius:50%;display:grid;place-items:center;cursor:pointer;padding:0}
.ss-rec{display:flex;align-items:center;gap:11px;padding:12px;border-radius:16px;background:color-mix(in srgb,var(--c) 7%,white);border:1px solid color-mix(in srgb,var(--c) 22%,white);margin-bottom:12px}
.ss-rec>span{width:40px;height:40px;border-radius:12px;background:var(--c);color:#fff;display:grid;place-items:center;flex-shrink:0}
.ss-rec small{display:block;font-size:11.5px;color:#6B6890}
.ss-rec b{display:block;font-size:16px;color:var(--c)}
.ss-warn{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;color:#991B1B;background:#FEF2F2;border:1px solid #FECACA;border-radius:14px;padding:11px 12px;line-height:1.45}
.ss-warn svg{flex-shrink:0;margin-top:1px}.ss-warn a{color:#991B1B;font-weight:800}
.ss-res-hero{position:relative;border-radius:26px;overflow:hidden;margin-bottom:20px;min-height:230px;box-shadow:0 20px 44px rgba(79,70,229,.2)}
.ss-res-photo{position:absolute!important;inset:0}
.ss-res-hero:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(76,29,149,.95) 0%,rgba(79,70,229,.85) 50%,rgba(79,70,229,.25) 100%)}
.ss-res-text{position:relative;z-index:2;padding:26px 30px;color:#fff;max-width:640px}
.ss-back{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.14);color:#fff;font:700 13px ${F};padding:8px 13px;border-radius:11px;cursor:pointer;margin-bottom:14px}
.ss-res-text h2{color:#fff!important;font-size:28px!important;margin:4px 0 4px!important;letter-spacing:-.6px}
.ss-res-text p{margin:0 0 14px;color:#E4DDFF;font-size:14.5px}.ss-res-text p b{color:#fff}
.ss-res-tags{display:flex;gap:6px;flex-wrap:wrap}
.ss-res-tags span{font-size:12.5px;font-weight:700;padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.25)}
.ss-loading{display:flex;align-items:center;justify-content:center;gap:10px;padding:60px;color:#8A87A8;font-size:14px}
.ss-spin{width:18px;height:18px;border-radius:50%;border:2.5px solid #E4DCFB;border-top-color:#7C3AED;animation:ssr .8s linear infinite}
@keyframes ssr{to{transform:rotate(360deg)}}
.ss-docs{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:14px}
.ss-doc{background:#fff;border:1px solid #ECE8F7;border-radius:22px;padding:18px;box-shadow:0 8px 24px rgba(40,30,110,.05);transition:transform .15s,box-shadow .15s,border-color .15s;position:relative;overflow:hidden}
.ss-doc:before{content:"";position:absolute;left:0;right:0;top:0;height:4px;background:var(--c)}
.ss-doc:hover{transform:translateY(-3px);box-shadow:0 16px 32px rgba(91,59,234,.13);border-color:#D6CBFA}
.ss-doc-top{display:flex;gap:13px;margin-bottom:12px}
.ss-doc-name{flex:1;min-width:0}
.ss-doc-name b{display:block;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ss-doc-name small{display:block;font-size:12.5px;color:#6B6890;margin:2px 0 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ss-doc-name em{font-style:normal;font-size:11.5px;font-weight:800;color:var(--c);background:color-mix(in srgb,var(--c) 10%,white);padding:3px 9px;border-radius:999px}
.ss-doc-meta{display:flex;gap:12px;flex-wrap:wrap;font-size:12.5px;color:#6B6890;margin-bottom:14px;padding-bottom:14px;border-bottom:1px dashed #ECE8F7}
.ss-doc-meta span{display:inline-flex;align-items:center;gap:4px}
.ss-doc-meta .star{color:#D97706;font-weight:800}
.ss-doc-foot{display:flex;align-items:center;justify-content:space-between}
.ss-doc-foot b{font-size:18px;font-weight:850}.ss-doc-foot small{font-size:12px;color:#8A87A8}
.ss-doc-foot button{display:inline-flex;align-items:center;gap:6px;border:0;background:var(--c);color:#fff;font:800 13.5px ${F};padding:10px 18px;border-radius:12px;cursor:pointer;box-shadow:0 8px 18px color-mix(in srgb,var(--c) 30%,transparent)}
.ss-float{display:none}
@media(max-width:960px){.ss-grid{grid-template-columns:1fr}.ss-side{position:static}.ss-float{display:flex;align-items:center;justify-content:center;gap:8px;position:fixed;left:14px;right:14px;bottom:14px;z-index:900;border:0;border-radius:16px;padding:15px;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;font:800 15px Inter,ui-sans-serif,system-ui;box-shadow:0 14px 34px rgba(76,29,149,.4);cursor:pointer}.ss-float span{width:24px;height:24px;border-radius:50%;background:#fff;color:#5B21B6;display:grid;place-items:center;font-size:12.5px}.ss-page{padding-bottom:96px}}
@media(max-width:860px){.ss-hero{grid-template-columns:1fr}.ss-hero-photo{min-height:180px;order:-1}.ss-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}}
@media(max-width:600px){.ss-hero-text{padding:22px 18px}.ss-hero h1{font-size:27px}.ss-card{padding:15px 13px}.ss-chips{grid-template-columns:1fr 1fr;gap:7px}.ss-sym{padding:9px;gap:8px}.ss-res-text{padding:20px 18px}.ss-res-hero:after{background:linear-gradient(0deg,rgba(76,29,149,.95) 30%,rgba(79,70,229,.6))}.ss-docs{grid-template-columns:1fr}.ss-steps span+span:before{display:none}}
`;
