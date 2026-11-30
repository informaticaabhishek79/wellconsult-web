import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft, MapPin, Briefcase, Languages, Video, Phone, Building2, MessageCircle, CalendarDays, ArrowRight, ShieldCheck,
  GraduationCap, BadgeCheck, Lock, Sun, Sunset, Moon, Users, Star, Clock, HelpCircle,
} from 'lucide-react';
import { api } from '../api';
import DoctorPhoto from '../components/DoctorPhoto';
import {
  CARE_CSS, CareTopBar, systemOf, MODES, inr, todayIST, addDays, dayLabel, time12, nextSlotLabel, languagesOf, expertiseOf, Stars, Verified,
} from '../components/care/CareKit';

const MODE_ICON: Record<string, any> = { video: Video, phone: Phone, clinic: Building2, chat: MessageCircle };
const ORDER = ['video', 'phone', 'clinic', 'chat'];

const CSS = `
.dp-crumb{display:flex;align-items:center;gap:12px;margin-bottom:16px}
.dp-back{width:38px;height:38px;border-radius:50%;border:1px solid var(--cx-line);background:#fff;display:grid;place-items:center;cursor:pointer;color:var(--cx-ink);flex-shrink:0}
.dp-back:hover{border-color:#CFC4FF;color:var(--cx-pri)}
.dp-grid{display:grid;grid-template-columns:minmax(0,1fr) 370px;gap:20px;align-items:start}
.dp-main{display:flex;flex-direction:column;gap:18px;min-width:0}
.dp-top{display:flex;gap:18px;padding:22px 22px 0;flex-wrap:wrap}
.dp-id{flex:1;min-width:220px}
.dp-id h2{font-size:21px;font-weight:850;letter-spacing:-.02em;margin:0}
.dp-id .spec{font-size:13.5px;color:var(--cx-muted);margin:3px 0 7px}
.dp-line{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--cx-ink2);margin-top:5px}
.dp-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:11px}
.dp-tabs{display:flex;border-bottom:1px solid var(--cx-line);margin-top:18px;padding:0 10px;overflow-x:auto}
.dp-tab{flex:1;min-width:110px;background:none;border:0;border-bottom:2.5px solid transparent;padding:12px 10px;font-size:13.5px;font-weight:750;color:var(--cx-muted);cursor:pointer;white-space:nowrap}
.dp-tab.on{color:var(--cx-pri);border-bottom-color:var(--cx-pri)}
.dp-panel{padding:20px 22px 22px}
.dp-dl{display:grid;grid-template-columns:190px minmax(0,1fr);gap:14px 18px;margin:0;font-size:14px}
.dp-dl dt{font-weight:800;color:var(--cx-ink)}
.dp-dl dd{margin:0;color:var(--cx-ink2);line-height:1.6;min-width:0}
.dp-fee{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px dashed var(--cx-line)}
.dp-fee:last-child{border:0}
.dp-fee b{margin-left:auto;font-size:15px}
.dp-cred{display:flex;gap:12px;padding:13px 0;border-bottom:1px solid var(--cx-line)}
.dp-cred:last-child{border:0}
.dp-cred>span{width:38px;height:38px;border-radius:12px;background:var(--cx-pri-soft);color:var(--cx-pri);display:grid;place-items:center;flex-shrink:0}
.dp-cred small{display:block;font-size:12px;color:var(--cx-muted)}
.dp-cred b{display:block;font-size:14px;margin-top:1px}
.dp-rsum{display:flex;gap:24px;align-items:center;padding:4px 0 16px;border-bottom:1px solid var(--cx-line);margin-bottom:6px;flex-wrap:wrap}
.dp-rbig{text-align:center}
.dp-rbig b{display:block;font-size:40px;font-weight:850;line-height:1}
.dp-bars{flex:1;min-width:200px;display:flex;flex-direction:column;gap:5px}
.dp-bar{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--cx-muted)}
.dp-bar i{flex:1;height:7px;border-radius:5px;background:var(--cx-soft);overflow:hidden;font-style:normal}
.dp-bar i em{display:block;height:100%;background:#F5A524;border-radius:5px}
.dp-review{padding:14px 0;border-bottom:1px solid var(--cx-line)}
.dp-review:last-child{border:0}
.dp-how{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.dp-how div{padding:14px;border-radius:14px;background:var(--cx-soft)}
.dp-how i{font-style:normal;width:28px;height:28px;border-radius:9px;background:var(--cx-pri);color:#fff;display:grid;place-items:center;font-size:13px;font-weight:800;margin-bottom:8px}
.dp-how b{display:block;font-size:13.5px}
.dp-how small{display:block;font-size:12px;color:var(--cx-muted);margin-top:3px;line-height:1.45}
.dp-slot{position:sticky;top:84px;padding:20px}
.dp-modes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:14px}
.dp-mode{display:flex;align-items:center;gap:8px;padding:10px;border-radius:12px;border:1.5px solid var(--cx-line);background:#fff;cursor:pointer;text-align:left;min-width:0}
.dp-mode.on{border-color:var(--cx-pri);background:#FBFAFF;box-shadow:0 0 0 3px rgba(91,59,234,.1)}
.dp-mode span{width:30px;height:30px;border-radius:9px;background:var(--cx-pri-soft);color:var(--cx-pri);display:grid;place-items:center;flex-shrink:0}
.dp-mode b{display:block;font-size:12.5px}
.dp-mode small{display:block;font-size:11.5px;color:var(--cx-muted)}
.dp-days{display:flex;gap:7px;overflow-x:auto;padding:2px 2px 8px;margin:0 -2px 6px;scrollbar-width:thin}
.dp-day{flex:0 0 56px;border-radius:12px;border:1.5px solid var(--cx-line);background:#fff;padding:7px 0;text-align:center;cursor:pointer}
.dp-day small{display:block;font-size:10.5px;font-weight:700;color:var(--cx-muted);text-transform:uppercase}
.dp-day b{display:block;font-size:17px;font-weight:850}
.dp-day.on{background:var(--cx-pri);border-color:var(--cx-pri);color:#fff}
.dp-day.on small{color:#E4DEFF}
.dp-part{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:800;color:var(--cx-muted);text-transform:uppercase;letter-spacing:.06em;margin:12px 0 8px}
.dp-times{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.dp-time{padding:9px 4px;border-radius:999px;border:1.5px solid var(--cx-line);background:#fff;font-size:12.5px;font-weight:700;cursor:pointer;color:var(--cx-ink)}
.dp-time:hover{border-color:#B9AAFF}
.dp-time.on{background:var(--cx-pri);border-color:var(--cx-pri);color:#fff}
.dp-total{display:flex;align-items:center;justify-content:space-between;margin:16px 0 12px;padding-top:14px;border-top:1px solid var(--cx-line)}
.dp-total b{font-size:24px;font-weight:850;color:var(--cx-pri)}
.dp-mbar{display:none}
@media(max-width:1100px){.dp-grid{grid-template-columns:1fr}.dp-main{display:contents}.dp-main>:first-child{order:0}.dp-slot{position:static;order:1}.dp-main>:nth-child(2){order:2}.dp-how{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.dp-dl{grid-template-columns:1fr;gap:4px}.dp-dl dd{margin-bottom:10px}.dp-top{padding:18px 16px 0}.dp-panel{padding:16px}.dp-how{grid-template-columns:1fr}
  .dp-mbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:50;background:#fff;border-top:1px solid var(--cx-line);padding:10px 14px;gap:10px;align-items:center;box-shadow:0 -10px 24px rgba(20,24,70,.08)}
  .dp-wrap-m{padding-bottom:90px}}
`;

export default function DoctorProfilePage({ doctorId, onBook, onAsk, onBack, onNav }: {
  doctorId: string;
  onBook: (doctorId: string, preset?: { date?: string; time?: string; type?: string }) => void;
  onAsk: () => void;
  onBack?: () => void;
  onNav?: (path: string, state?: any) => void;
}) {
  const [tab, setTab] = useState<'overview' | 'qualifications' | 'reviews'>('overview');
  const [mode, setMode] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [showAll, setShowAll] = useState(false);
  const slotRef = useRef<HTMLDivElement>(null);

  const { data: doctor, isLoading } = useQuery({
    queryKey: ['doctor-profile-public', doctorId],
    queryFn: async () => (await api.get(`/doctors/${doctorId}`)).data.data,
  });
  const { data: reviews } = useQuery({
    queryKey: ['doctor-reviews-public', doctorId],
    queryFn: async () => ((await api.get(`/reviews/doctor/${doctorId}`)).data.data || []) as any[],
  });

  const fees = useMemo(() => (Array.isArray(doctor?.fees) ? doctor.fees.filter((f: any) => f?.type && f?.fee) : [])
    .sort((a: any, b: any) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type)), [doctor]);

  useEffect(() => {
    if (!doctor) return;
    if (!mode && fees[0]) setMode(fees[0].type);
    if (!date) setDate(doctor.next_slot ? doctor.next_slot.slice(0, 10) : todayIST());
  }, [doctor]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: avail, isFetching: loadingSlots } = useQuery({
    queryKey: ['avail', doctorId, date],
    queryFn: async () => (await api.get(`/doctors/${doctorId}/availability`, { params: { date } })).data.data,
    enabled: !!date, staleTime: 0,
  });
  const { data: quote } = useQuery({
    queryKey: ['quote', doctorId, mode],
    queryFn: async () => (await api.get('/billing/quote', { params: { doctor_id: doctorId, consult_type: mode } })).data.data,
    enabled: !!mode, retry: false,
  });

  if (isLoading) return <div className="cx"><style>{CARE_CSS}</style><div className="cx-wrap"><div className="cx-skel" style={{ height: 260, marginBottom: 18 }} /><div className="cx-skel" style={{ height: 380 }} /></div></div>;
  if (!doctor) return (
    <div className="cx"><style>{CARE_CSS}</style><div className="cx-wrap"><div className="cx-card cx-empty" style={{ padding: 50 }}>
      <div style={{ fontSize: 17, fontWeight: 800, color: '#141B3D', marginBottom: 6 }}>This doctor's profile isn't available.</div>
      {onBack && <button className="cx-btn" onClick={onBack}><ArrowLeft size={15} /> Back to doctors</button>}
    </div></div></div>
  );

  const sys = systemOf(doctor.medical_system);
  const rating = Number(doctor.avg_rating) || 0;
  const langs = languagesOf(doctor.languages);
  const expertise = expertiseOf(doctor.specialization);
  const verified = doctor.profile_status === 'verified' && doctor.registration_status !== 'suspended';
  const practice = doctor.practice as { title: string; medical_practitioner: boolean; scope: string; councils: string[] } | null;
  const creds: any[] = Array.isArray(doctor.credentials) ? doctor.credentials : [];
  const slots: string[] = (avail?.available_slots || []).filter((s: any) => !s.is_booked).map((s: any) => String(s.slot_start).slice(0, 5));
  const parts = [
    { label: 'Morning', Icon: Sun, list: slots.filter(t => t < '12:00') },
    { label: 'Afternoon', Icon: Sunset, list: slots.filter(t => t >= '12:00' && t < '17:00') },
    { label: 'Evening', Icon: Moon, list: slots.filter(t => t >= '17:00') },
  ].filter(p => p.list.length);
  const LIMIT = 9;
  let shown = 0;
  const feeFor = (t: string) => fees.find((f: any) => f.type === t)?.fee;
  const total = quote ? quote.total_paise : feeFor(mode);
  const dist = [5, 4, 3, 2, 1].map(n => ({ n, c: (reviews || []).filter(r => r.rating === n).length }));
  const days = Array.from({ length: 14 }, (_, i) => addDays(todayIST(), i));

  const book = () => onBook(doctorId, { date, time, type: mode });

  return (
    <div className="cx">
      <style>{CARE_CSS + CSS}</style>
      {onNav && <CareTopBar onNav={onNav} />}
      <div className="cx-wrap dp-wrap-m">
        <div className="dp-crumb">
          {onBack && <button className="dp-back" onClick={onBack} aria-label="Back"><ArrowLeft size={18} /></button>}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12.5, color: '#6E7491' }}>Doctors › {sys.label}</div>
            <h1 className="cx-h1" style={{ fontSize: 26 }}>{doctor.full_name}</h1>
          </div>
        </div>

        <div className="dp-grid">
          <div className="dp-main">
            <section className="cx-card">
              <div className="dp-top">
                <DoctorPhoto item={{ doctor_name: doctor.full_name, doctor_avatar: doctor.avatar_url }} size={104} />
                <div className="dp-id">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                    <h2>{doctor.full_name}</h2>{verified && <Verified label={practice && !practice.medical_practitioner ? 'Certificate verified' : 'Registration verified'} />}
                  </div>
                  <div className="spec">{[doctor.degree, doctor.specialization].filter(Boolean).join(' · ') || sys.label}</div>
                  {practice && <div className="dp-line" style={{ fontSize: 12.5, color: practice.medical_practitioner ? '#0B6B4C' : '#1D4ED8', fontWeight: 600 }}><ShieldCheck size={14} /> {practice.title}</div>}
                  {doctor.registration_status === 'under_review' && <div className="dp-line" style={{ fontSize: 12.5, color: '#B45309' }}>Credentials are being re-checked by Deemona.</div>}
                  <div className="dp-line"><Stars value={rating} /> <b>{rating ? rating.toFixed(1) : 'New'}</b> <span style={{ color: '#6E7491' }}>({doctor.total_reviews || 0} reviews)</span></div>
                  {doctor.city && <div className="dp-line"><MapPin size={14} color="#8A90AB" /> {doctor.city}{doctor.state ? `, ${doctor.state}` : ''}</div>}
                  <div className="dp-chips">
                    <span className="cx-chip" style={{ background: sys.tint, color: sys.color }}><sys.Icon size={12} /> {sys.label}</span>
                    {doctor.experience_years > 0 && <span className="cx-chip"><Briefcase size={12} /> {doctor.experience_years} years</span>}
                    {doctor.patients_count > 0 && <span className="cx-chip"><Users size={12} /> {doctor.patients_count}+ patients</span>}
                    {doctor.next_slot && <span className="cx-chip ok"><Clock size={12} /> {nextSlotLabel(doctor.next_slot)}</span>}
                  </div>
                </div>
              </div>

              <div className="dp-tabs" role="tablist">
                {([['overview', 'Overview'], ['qualifications', 'Qualifications'], ['reviews', `Reviews (${reviews?.length || 0})`]] as const).map(([id, l]) => (
                  <button key={id} role="tab" aria-selected={tab === id} className={`dp-tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{l}</button>
                ))}
              </div>

              <div className="dp-panel">
                {tab === 'overview' && (
                  <dl className="dp-dl">
                    <dt>Experience</dt><dd>{doctor.experience_years ? `${doctor.experience_years} years` : 'Not stated'}</dd>
                    <dt>Medical system</dt><dd>{sys.label}{sys.sub ? ` — ${sys.sub.toLowerCase()}` : ''}</dd>
                    {langs.length > 0 && <><dt>Languages</dt><dd>{langs.join(', ')}</dd></>}
                    {expertise.length > 0 && <><dt>Areas of expertise</dt><dd style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{expertise.map(e => <span key={e} className="cx-chip pri">{e}</span>)}</dd></>}
                    <dt>Consultation fees</dt>
                    <dd>{fees.length === 0 ? 'Fees not added yet.' : fees.map((f: any) => { const I = MODE_ICON[f.type] || Video; return <div key={f.type} className="dp-fee"><I size={15} color="#5B3BEA" /> {MODES[f.type]?.label || f.type}<b>{inr(f.fee)}</b></div>; })}</dd>
                    {doctor.bio && <><dt>About</dt><dd style={{ whiteSpace: 'pre-line' }}>{doctor.bio}</dd></>}
                  </dl>
                )}

                {tab === 'qualifications' && (
                  <div>
                    {[
                      [GraduationCap, 'Qualification', doctor.degree],
                      [BadgeCheck, 'Registration number', doctor.reg_number],
                      [ShieldCheck, 'Registering council', doctor.reg_body],
                      [CalendarDays, 'Registered since', doctor.reg_year],
                      [BadgeCheck, 'Practice licence', doctor.practice_license_no ? `${doctor.practice_license_no}${doctor.practice_license_authority ? ` · ${doctor.practice_license_authority}` : ''}` : null],
                      [Briefcase, 'Experience', doctor.experience_years ? `${doctor.experience_years} years in practice` : null],
                    ].filter(r => r[2]).map(([I, l, v]: any) => (
                      <div key={l} className="dp-cred"><span><I size={18} /></span><div><small>{l}</small><b>{v}</b></div></div>
                    ))}
                    {creds.length > 0 && (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', fontWeight: 800, color: '#6E7491', marginBottom: 6 }}>Verified by Deemona</div>
                        {creds.map((c, i) => <div key={i} className="dp-cred"><span><BadgeCheck size={18} /></span><div><small>{c.issuer || c.kind}</small><b>{c.title}{c.number ? ` · ${c.number}` : ''}</b>{c.valid_until && <small>Valid until {new Date(c.valid_until).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</small>}</div></div>)}
                      </div>
                    )}
                    {practice && (
                      <div style={{ marginTop: 12, padding: 14, borderRadius: 14, background: practice.medical_practitioner ? '#F4F6FA' : '#EEF3FE', fontSize: 13, lineHeight: 1.55 }}>
                        <b>Scope of practice.</b> {practice.scope}{!practice.medical_practitioner && ' This practitioner is not a registered medical doctor; see a doctor for diagnosis or medicines.'}
                      </div>
                    )}
                    {verified && (
                      <div style={{ marginTop: 12, padding: 14, borderRadius: 14, background: '#E7F8F0', color: '#0B6B4C', fontSize: 13, lineHeight: 1.55 }}>
                        <b>Checked by Deemona.</b> We verified this {practice && !practice.medical_practitioner ? "practitioner's certification" : "doctor's registration"}{doctor.verified_at ? ` on ${new Date(doctor.verified_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''} before they could consult, and re-check it periodically.
                      </div>
                    )}
                  </div>
                )}

                {tab === 'reviews' && (
                  !reviews?.length ? <div className="cx-empty">No reviews yet. Patients can review after a completed consultation.</div> : (
                    <>
                      <div className="dp-rsum">
                        <div className="dp-rbig"><b>{rating.toFixed(1)}</b><Stars value={rating} size={15} /><div style={{ fontSize: 12, color: '#6E7491', marginTop: 4 }}>{doctor.total_reviews || reviews.length} reviews</div></div>
                        <div className="dp-bars">{dist.map(d => <div key={d.n} className="dp-bar">{d.n} <Star size={11} fill="#F5A524" color="#F5A524" /><i><em style={{ width: `${reviews.length ? (d.c / reviews.length) * 100 : 0}%` }} /></i>{d.c}</div>)}</div>
                      </div>
                      {reviews.map(r => (
                        <div key={r.id} className="dp-review">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <b style={{ fontSize: 13.5 }}>{(r.patient_name || 'Patient').split(' ')[0]} {(r.patient_name || '').split(' ')[1]?.[0] ? `${(r.patient_name || '').split(' ')[1][0]}.` : ''}</b>
                            {r.appointment_id && <span className="cx-chip ok" style={{ fontSize: 10.5 }}><BadgeCheck size={11} /> Verified consultation</span>}
                            <span style={{ marginLeft: 'auto', fontSize: 11.5, color: '#8A90AB' }}>{new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          </div>
                          <div style={{ margin: '5px 0' }}><Stars value={r.rating} size={12} /></div>
                          {r.review_text && <p style={{ fontSize: 13.5, color: '#3F4766', lineHeight: 1.6, margin: 0 }}>{r.review_text}</p>}
                        </div>
                      ))}
                    </>
                  )
                )}
              </div>
            </section>

            <section className="cx-card cx-pad">
              <div className="cx-head"><h2 className="cx-h2">How it works</h2></div>
              <div className="dp-how">
                {[['Choose a slot', 'Pick video, audio or in-person and a time that suits you.'], ['Share your concern', 'Tell the doctor what is wrong and add any reports.'], ['Pay securely', 'Plan benefits apply automatically. Full refund if the doctor cancels.'], ['Consult & follow up', 'Join from the app and get your prescription digitally.']].map(([t, d], i) => (
                  <div key={t}><i>{i + 1}</i><b>{t}</b><small>{d}</small></div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 14, fontSize: 12.5, color: '#3F4766' }}>
                <Lock size={15} color="#5B3BEA" /> Your contact details stay private. All communication happens securely through Deemona Doctors.
              </div>
            </section>
          </div>

          {/* Slot picker */}
          <aside ref={slotRef} className="cx-card dp-slot" style={{ scrollMarginTop: 90 }}>
            <h2 className="cx-h2" style={{ marginBottom: 12 }}>Select a slot</h2>
            {fees.length > 0 && (
              <div className="dp-modes">
                {fees.map((f: any) => { const I = MODE_ICON[f.type] || Video; return (
                  <button key={f.type} className={`dp-mode ${mode === f.type ? 'on' : ''}`} onClick={() => setMode(f.type)}>
                    <span><I size={15} /></span><div style={{ minWidth: 0 }}><b>{MODES[f.type]?.short || f.type}</b><small>{inr(f.fee)}</small></div>
                  </button>
                ); })}
              </div>
            )}
            <div className="dp-days" role="listbox" aria-label="Date">
              {days.map(d => { const dt = new Date(`${d}T00:00:00Z`); return (
                <button key={d} className={`dp-day ${date === d ? 'on' : ''}`} onClick={() => { setDate(d); setTime(''); setShowAll(false); }} aria-selected={date === d}>
                  <small>{d === todayIST() ? 'Today' : dt.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })}</small><b>{dt.getUTCDate()}</b>
                </button>
              ); })}
            </div>
            <div style={{ fontSize: 12.5, color: '#6E7491' }}>{dayLabel(date, { weekday: 'long', day: 'numeric', month: 'long' })} · Times in IST</div>
            {loadingSlots ? <div className="cx-skel" style={{ height: 110, marginTop: 12 }} />
              : slots.length === 0 ? (
                <div className="cx-empty" style={{ padding: '18px 6px' }}>
                  No open slots on this day.
                  {doctor.next_slot && doctor.next_slot.slice(0, 10) !== date && <div style={{ marginTop: 8 }}><button className="cx-btn soft sm" onClick={() => { setDate(doctor.next_slot.slice(0, 10)); setTime(''); }}>Go to next available · {nextSlotLabel(doctor.next_slot)}</button></div>}
                </div>
              ) : (
                <>
                  {parts.map(p => {
                    const list = showAll ? p.list : p.list.slice(0, Math.max(0, LIMIT - shown));
                    shown += list.length;
                    if (!list.length) return null;
                    return (
                      <div key={p.label}>
                        <div className="dp-part"><p.Icon size={13} /> {p.label}</div>
                        <div className="dp-times">{list.map(t => <button key={t} className={`dp-time ${time === t ? 'on' : ''}`} onClick={() => setTime(time === t ? '' : t)}>{time12(t)}</button>)}</div>
                      </div>
                    );
                  })}
                  {!showAll && slots.length > LIMIT && <div style={{ textAlign: 'center', marginTop: 10 }}><button className="cx-link" onClick={() => setShowAll(true)}>See all {slots.length} times <ArrowRight size={13} /></button></div>}
                </>
              )}
            <div className="dp-total">
              <div><div style={{ fontSize: 13, fontWeight: 750 }}>Total</div>{quote?.discount_paise > 0 && <div style={{ fontSize: 11.5, color: '#0E9F6E', fontWeight: 700 }}>{quote.credit_applied ? 'Free with your plan' : `${quote.plan[0].toUpperCase()}${quote.plan.slice(1)} plan −${quote.discount_pct}%`}</div>}</div>
              <b>{total != null ? inr(total) : '—'}</b>
            </div>
            <button className="cx-btn pri lg block" disabled={!fees.length} onClick={book}>{time ? <>Continue <ArrowRight size={17} /></> : <>Book consultation <ArrowRight size={17} /></>}</button>
            <button className="cx-btn block" style={{ marginTop: 8 }} onClick={onAsk}><HelpCircle size={16} /> Ask a question first</button>
          </aside>
        </div>
      </div>

      <div className="dp-mbar">
        <div style={{ flex: 1 }}><div style={{ fontSize: 11.5, color: '#6E7491' }}>{time ? `${dayLabel(date)} · ${time12(time)}` : 'From'}</div><b style={{ fontSize: 18 }}>{total != null ? inr(total) : ''}</b></div>
        {time ? <button className="cx-btn pri" onClick={book}>Continue <ArrowRight size={16} /></button>
          : <button className="cx-btn pri" onClick={() => slotRef.current?.scrollIntoView({ behavior: 'smooth' })}>Pick a time</button>}
      </div>
    </div>
  );
}
