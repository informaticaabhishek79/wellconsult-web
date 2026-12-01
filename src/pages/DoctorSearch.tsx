import { useEffect, useRef, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import {
  SlidersHorizontal, Users, Briefcase, Star, Video, Phone, Building2, MessageCircle, Clock, Languages, X, Bot, ChevronLeft,
  ChevronRight, GraduationCap, ArrowRight, MapPin, Search,
} from 'lucide-react';
import { api } from '../api';
import AreaFinder from '../components/AreaFinder';
import DoctorPhoto from '../components/DoctorPhoto';
import {
  CARE_CSS, CareTopBar, SYSTEMS, systemOf, inr, nextSlotLabel, languagesOf, listOf, savedCity, Verified,
} from '../components/care/CareKit';

const SPECIALTIES = ['General Physician', 'Pediatrics', 'Dermatology', 'Gynecology', 'Cardiology', 'Orthopedics', 'ENT', 'Psychiatry', 'Neurology', 'Pulmonology', 'Gastroenterology', 'Endocrinology', 'Women\'s health', 'Joint pain', 'Allergies', 'Stress & sleep'];
const LANGUAGES = ['English', 'Hindi', 'Bengali', 'Marathi', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Gujarati', 'Punjabi', 'Urdu', 'Odia'];
const FEES = [['', 'Any fee'], ['30000', 'Up to ₹300'], ['50000', 'Up to ₹500'], ['80000', 'Up to ₹800'], ['120000', 'Up to ₹1,200']];
const EXPERIENCE = [['', 'Any experience'], ['3', '3+ years'], ['5', '5+ years'], ['10', '10+ years'], ['15', '15+ years']];
const AVAILABILITY = [['', 'Any time'], ['today', 'Available today'], ['tomorrow', 'By tomorrow'], ['week', 'Within 2 weeks']];
const MODE_OPTS = [['', 'Any mode'], ['video', 'Video'], ['phone', 'Audio call'], ['clinic', 'In-person']];
const SORTS = [['', 'Most relevant'], ['soonest', 'Earliest available'], ['rating', 'Highest rated'], ['experience', 'Most experienced'], ['fee_asc', 'Fee: low to high'], ['fee_desc', 'Fee: high to low']];
const MODE_ICON: Record<string, any> = { video: Video, phone: Phone, clinic: Building2, chat: MessageCircle };
const MODE_NAME: Record<string, string> = { video: 'Video', phone: 'Audio', clinic: 'In-person', chat: 'Chat' };
const PAGE = 12;

type Filters = { q: string; system: string; specialty: string; city: string; fee: string; exp: string; lang: string; gender: string; avail: string; mode: string; sort: string };

const CSS = `
.ds-head{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:16px}
.ds-filters{padding:16px 18px;margin-bottom:16px}
.ds-fgrid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px 14px}
.ds-f label{display:block;font-size:12px;font-weight:800;color:var(--cx-ink);margin-bottom:6px}
.ds-f select,.ds-f input{width:100%;padding:9px 30px 9px 12px;border-radius:999px;border:1.5px solid var(--cx-line);background:#fff;font-size:13px;color:var(--cx-ink2);outline:none;font-family:inherit;appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236E7491' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center}
.ds-f input{background-image:none;padding-right:12px}
.ds-f select:focus,.ds-f input:focus{border-color:#A996FF}
.ds-f.on select,.ds-f.on input{border-color:#B9AAFF;background-color:#FBFAFF;color:var(--cx-pri);font-weight:700}
.ds-ftop{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.ds-active{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.ds-active button{display:inline-flex;align-items:center;gap:5px;border:0;background:var(--cx-pri-soft);color:var(--cx-pri);font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;cursor:pointer}
.ds-tabs{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin-bottom:16px;scrollbar-width:none}
.ds-tabs::-webkit-scrollbar{display:none}
.ds-tab{flex-shrink:0;display:inline-flex;align-items:center;gap:7px;padding:8px 15px;border-radius:999px;border:1.5px solid var(--cx-line);background:#fff;font-size:13px;font-weight:700;color:var(--cx-ink2);cursor:pointer}
.ds-tab.on{background:var(--cx-grad);color:#fff;border-color:transparent;box-shadow:0 8px 18px rgba(91,59,234,.22)}
.ds-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:18px}
.ds-card{overflow:hidden;display:flex;flex-direction:column;transition:transform .18s,box-shadow .18s}
.ds-card:hover{transform:translateY(-4px);box-shadow:0 22px 40px rgba(28,32,80,.12)}
.ds-cover{position:relative;height:104px;margin:8px 8px 0;border-radius:14px;overflow:hidden;
  background:radial-gradient(ellipse 70px 26px at 22% 38%,rgba(255,255,255,.95),transparent 70%),radial-gradient(ellipse 110px 30px at 64% 26%,rgba(255,255,255,.85),transparent 70%),
  radial-gradient(ellipse 90px 24px at 84% 70%,rgba(255,255,255,.9),transparent 70%),radial-gradient(ellipse 60px 20px at 40% 82%,rgba(255,255,255,.7),transparent 70%),
  linear-gradient(180deg,#9CC4FF 0%,#C9DDFF 60%,#E6EEFF 100%)}
.ds-cover-tags{position:absolute;top:10px;right:10px;display:flex;gap:5px}
.ds-cover-tags span{width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.92);display:grid;place-items:center;color:var(--cx-pri);box-shadow:0 4px 10px rgba(30,50,120,.12)}
.ds-sys{position:absolute;left:10px;top:10px;display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.92);font-size:11px;font-weight:800}
.ds-body{padding:0 18px 16px;flex:1;display:flex;flex-direction:column}
.ds-photo{margin-top:-40px;width:80px;height:80px;border-radius:50%;padding:4px;background:#fff;box-shadow:0 8px 20px rgba(28,32,80,.14);position:relative}
.ds-name{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 6px}
.ds-name b{font-size:17px;font-weight:850;letter-spacing:-.02em}
.ds-qual{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--cx-muted);margin-top:7px;min-width:0}
.ds-qual span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ds-bio{font-size:12.5px;color:var(--cx-ink2);line-height:1.55;margin:8px 0 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:38px}
.ds-stats{display:grid;grid-template-columns:repeat(3,1fr);margin:14px 0 12px;border:1px solid var(--cx-line);border-radius:14px}
.ds-stats div{text-align:center;padding:10px 4px}
.ds-stats div+div{border-left:1px solid var(--cx-line)}
.ds-stats span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;margin:0 auto 5px}
.ds-stats b{display:block;font-size:14px;font-weight:850}
.ds-stats small{display:block;font-size:11px;color:var(--cx-muted)}
.ds-row{display:flex;align-items:center;gap:7px;font-size:12.5px;color:var(--cx-ink2);margin-bottom:6px;min-width:0}
.ds-row span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ds-row.ok{color:var(--cx-ok);font-weight:750}
.ds-row.muted{color:var(--cx-muted)}
.ds-foot{display:flex;align-items:center;gap:10px;margin:auto -18px -16px;padding:13px 18px;background:var(--cx-soft);border-top:1px solid var(--cx-line)}
.ds-fee b{display:block;font-size:17px;font-weight:850}
.ds-fee small{display:block;font-size:11px;color:var(--cx-muted)}
.ds-pager{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:24px}
.ds-veda{display:flex;align-items:center;gap:16px;padding:18px 22px;margin-top:22px;border-radius:18px;background:linear-gradient(120deg,#F3EFFF,#EAF1FF);border:1px solid #DCD3FF;flex-wrap:wrap}
.ds-veda>span{width:48px;height:48px;border-radius:15px;background:var(--cx-grad);color:#fff;display:grid;place-items:center;flex-shrink:0}
.ds-foot-legal{margin-top:34px;padding:18px 0 0;border-top:1px solid var(--cx-line);display:flex;flex-wrap:wrap;gap:8px 18px;font-size:12.5px;color:var(--cx-muted)}
.ds-foot-legal a{color:var(--cx-ink2);text-decoration:none}
.ds-mfilter{display:none}
@media(max-width:1100px){.ds-fgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:700px){.ds-mfilter{display:inline-flex}.ds-filters.closed .ds-fgrid{display:none}.ds-filters.closed .ds-ftop{margin-bottom:0}.ds-fgrid{grid-template-columns:repeat(2,minmax(0,1fr))}.ds-grid{grid-template-columns:1fr}}
`;

export default function DoctorSearch({ initial, onBook, onViewProfile, onNav }: {
  initial?: { specialty?: string; system?: string; q?: string; city?: string; mode?: string; near?: boolean; lang?: string; avail?: string; fee?: string; gender?: string };
  onBook: (doctorId: string) => void;
  onViewProfile?: (doctorId: string) => void;
  onNav?: (path: string, state?: any) => void;
}) {
  // Older links passed a medical system as "specialty"; accept both.
  const initSystem = initial?.system || (initial?.specialty && SYSTEMS[initial.specialty] ? initial.specialty : '');
  const initSpecialty = initial?.specialty && !SYSTEMS[initial.specialty] ? initial.specialty : '';
  const [f, setF] = useState<Filters>({
    q: initial?.q || '', system: initSystem, specialty: initSpecialty, city: initial?.city ?? '',
    fee: initial?.fee || '', exp: '', lang: initial?.lang || '', gender: initial?.gender || '', avail: initial?.avail || '', mode: initial?.mode || '', sort: '',
  });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const nearRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (initial?.near) setTimeout(() => nearRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300); }, [initial?.near]);

  const set = (k: keyof Filters, v: string) => { setF(x => ({ ...x, [k]: v })); setPage(1); };

  // Typing in the text boxes waits a moment before searching.
  const [typed, setTyped] = useState({ q: f.q, city: f.city });
  useEffect(() => { const t = setTimeout(() => setTyped({ q: f.q, city: f.city }), 350); return () => clearTimeout(t); }, [f.q, f.city]);
  const params = {
    q: typed.q || undefined, medical_system: f.system || undefined, specialization: f.specialty || undefined, city: typed.city || undefined,
    max_fee: f.fee || undefined, experience_min: f.exp || undefined, language: f.lang || undefined, gender: f.gender || undefined,
    available: f.avail || undefined, consult_type: f.mode || undefined, sort: f.sort || undefined, page, limit: PAGE,
  };
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['doctors-discovery', params],
    queryFn: async () => (await api.get('/doctors', { params })).data,
    placeholderData: keepPreviousData,
  });
  const doctors: any[] = data?.data || [];
  const total: number = data?.meta?.total ?? doctors.length;

  const chips: [keyof Filters, string][] = ([
    ['q', f.q && `“${f.q}”`], ['system', f.system && systemOf(f.system).label], ['specialty', f.specialty], ['city', f.city && `In ${f.city}`],
    ['fee', FEES.find(x => x[0] === f.fee)?.[1]], ['exp', EXPERIENCE.find(x => x[0] === f.exp)?.[1]], ['lang', f.lang && `Speaks ${f.lang}`],
    ['gender', f.gender && `${f.gender[0].toUpperCase()}${f.gender.slice(1)} doctor`], ['avail', AVAILABILITY.find(x => x[0] === f.avail)?.[1]],
    ['mode', MODE_OPTS.find(x => x[0] === f.mode)?.[1]],
  ] as [keyof Filters, any][]).filter(([k, v]) => v && f[k]) as any;
  const clearAll = () => { setF(x => ({ ...x, q: '', system: '', specialty: '', city: '', fee: '', exp: '', lang: '', gender: '', avail: '', mode: '' })); setPage(1); };

  const select = (k: keyof Filters, label: string, opts: string[][]) => (
    <div className={`ds-f ${f[k] ? 'on' : ''}`}>
      <label htmlFor={`ds-${k}`}>{label}</label>
      <select id={`ds-${k}`} value={f[k]} onChange={e => set(k, e.target.value)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </div>
  );

  return (
    <div className="cx">
      <style>{CARE_CSS + CSS}</style>
      <CareTopBar onNav={(p, s) => onNav?.(p, s)} initialQuery={f.q} title="Find a doctor" greeting="Verified doctors, six systems of care"
        onSearch={(q, city) => { setF(x => ({ ...x, q, city })); setPage(1); setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }} />

      <div className="cx-wrap">
        <div className="ds-head">
          <div>
            <h1 className="cx-h1">Doctors you can trust</h1>
            <p className="cx-sub">Every doctor's registration is checked before they can consult. Book by video, audio or in person.</p>
          </div>
          <div className="ds-f" style={{ minWidth: 200 }}>
            <label htmlFor="ds-sort" style={{ textAlign: 'right' }}>Sort by</label>
            <select id="ds-sort" value={f.sort} onChange={e => set('sort', e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
        </div>

        {/* Filters */}
        <section className={`cx-card ds-filters ${open ? '' : 'closed'}`}>
          <div className="ds-ftop">
            <b style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}><SlidersHorizontal size={16} color="#5B3BEA" /> Filters{chips.length ? ` · ${chips.length}` : ''}</b>
            <div style={{ display: 'flex', gap: 8 }}>
              {chips.length > 0 && <button className="cx-link" onClick={clearAll}>Clear all</button>}
              <button className="cx-btn sm ds-mfilter" onClick={() => setOpen(o => !o)}>{open ? 'Hide' : 'Show'} filters</button>
            </div>
          </div>
          <div className="ds-fgrid">
            {select('system', "Medical system", [['', 'All systems'], ...Object.entries(SYSTEMS).map(([id, s]) => [id, s.label])])}
            {select('specialty', "Speciality", [['', 'All specialities'], ...SPECIALTIES.map(s => [s, s])])}
            <div className={`ds-f ${f.city ? 'on' : ''}`}>
              <label htmlFor="ds-city">Location</label>
              <input id="ds-city" value={f.city} placeholder={savedCity() || 'Any city'} onChange={e => set('city', e.target.value)} list="cx-cities" />
            </div>
            {select('fee', "Consultation fee", FEES)}
            {select('exp', "Experience", EXPERIENCE)}
            {select('lang', "Language", [['', 'Any language'], ...LANGUAGES.map(l => [l, l])])}
            {select('gender', "Doctor's gender", [['', 'No preference'], ['female', 'Female'], ['male', 'Male']])}
            {select('avail', "Availability", AVAILABILITY)}
            {select('mode', "Consultation mode", MODE_OPTS)}
            <div className={`ds-f ${f.q ? 'on' : ''}`}>
              <label htmlFor="ds-q">Name or condition</label>
              <input id="ds-q" value={f.q} placeholder="e.g. Dr Sharma, acne" onChange={e => set('q', e.target.value)} />
            </div>
          </div>
          {chips.length > 0 && (
            <div className="ds-active">{chips.map(([k, l]) => <button key={k} onClick={() => set(k, '')}>{l} <X size={12} /></button>)}</div>
          )}
        </section>

        {/* System tabs */}
        <div className="ds-tabs" role="tablist" aria-label="Medical system">
          <button className={`ds-tab ${!f.system ? 'on' : ''}`} onClick={() => set('system', '')}>All</button>
          {Object.entries(SYSTEMS).map(([id, s]) => (
            <button key={id} className={`ds-tab ${f.system === id ? 'on' : ''}`} onClick={() => set('system', id)}><s.Icon size={15} />{s.label}</button>
          ))}
        </div>

        <div ref={resultsRef} style={{ scrollMarginTop: 80, display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <b style={{ fontSize: 14 }}>{isLoading ? 'Finding doctors…' : `${total} doctor${total === 1 ? '' : 's'} found`}</b>
          {isFetching && !isLoading && <small style={{ color: '#6E7491' }}>Updating…</small>}
        </div>

        {isLoading ? (
          <div className="ds-grid">{[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="cx-skel" style={{ height: 420 }} />)}</div>
        ) : doctors.length === 0 ? (
          <div className="cx-card cx-empty" style={{ padding: '48px 20px' }}>
            <Search size={34} color="#B4A6F5" />
            <div style={{ fontSize: 17, fontWeight: 800, color: '#141B3D', margin: '10px 0 4px' }}>No doctors match these filters</div>
            <div style={{ marginBottom: 16 }}>Try removing a filter, or let Veda suggest the right doctor.</div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              {chips.length > 0 && <button className="cx-btn" onClick={clearAll}>Clear filters</button>}
              <button className="cx-btn pri" onClick={() => onNav?.('/veda')}><Bot size={16} /> Ask Veda</button>
            </div>
          </div>
        ) : (
          <>
            <div className="ds-grid">
              {doctors.map(d => {
                const sys = systemOf(d.medical_system);
                const rating = Number(d.avg_rating) || 0;
                const langs = languagesOf(d.languages);
                const modes: string[] = listOf(d.consult_types);
                const online = modes.some(m => m !== 'clinic'); const inPerson = modes.includes('clinic');
                return (
                  <article key={d.id} className="cx-card ds-card">
                    <div className="ds-cover">
                      <span className="ds-sys" style={{ color: sys.color }}><sys.Icon size={12} /> {sys.label}</span>
                      <div className="ds-cover-tags">{modes.slice(0, 3).map(m => { const I = MODE_ICON[m] || Video; return <span key={m} title={MODE_NAME[m]}><I size={14} /></span>; })}</div>
                    </div>
                    <div className="ds-body">
                      <div className="ds-photo"><DoctorPhoto item={{ doctor_name: d.full_name, doctor_avatar: d.avatar_url }} size={72} round /></div>
                      <div className="ds-name"><b>{d.full_name}</b>{d.profile_status === 'verified' && <Verified label="Verified" />}</div>
                      {d.practice && <div style={{ fontSize: 11.5, fontWeight: 600, color: d.practice.medical_practitioner ? '#0B6B4C' : '#1D4ED8', marginTop: 2 }}>{d.practice.medical_practitioner ? 'Registered practitioner' : 'Therapist · not a medical doctor'}</div>}
                      {d.specialization && <div><span className="cx-chip line">{d.specialization.split(',')[0]}</span></div>}
                      <div className="ds-qual"><GraduationCap size={14} /><span>{d.degree || 'Qualification on profile'}{d.reg_body ? ` · ${d.reg_body}` : ''}</span></div>
                      <p className="ds-bio">{d.bio || `${sys.label} practitioner${d.city ? ` based in ${d.city}` : ''}.`}</p>
                      <div className="ds-stats">
                        <div><span style={{ background: '#EAF1FF', color: '#2563EB' }}><Users size={14} /></span><b>{d.patients_count ? `${d.patients_count}+` : 'New'}</b><small>Patients</small></div>
                        <div><span style={{ background: '#E7F8F0', color: '#0E9F6E' }}><Briefcase size={14} /></span><b>{d.experience_years || 0} Y</b><small>Experience</small></div>
                        <div><span style={{ background: '#FFF4E0', color: '#D97706' }}><Star size={14} /></span><b>{rating ? rating.toFixed(1) : '—'}</b><small>{d.total_reviews ? `${d.total_reviews} reviews` : 'Rating'}</small></div>
                      </div>
                      <div className={`ds-row ${d.next_slot ? 'ok' : 'muted'}`}><Clock size={14} /><span>{d.next_slot ? `Next available: ${nextSlotLabel(d.next_slot)}` : 'No open slots in the next 2 weeks'}</span></div>
                      {langs.length > 0 && <div className="ds-row"><Languages size={14} color="#8A90AB" /><span>{langs.join(', ')}</span></div>}
                      {d.city && <div className="ds-row"><MapPin size={14} color="#8A90AB" /><span>{d.city}</span></div>}
                      <div style={{ height: 12 }} />
                      <div className="ds-foot">
                        <div className="ds-fee" style={{ marginRight: 'auto' }}>
                          <b>{d.min_fee ? inr(d.min_fee) : '—'}</b>
                          <small>{online && inPerson ? 'Online / In-person' : inPerson ? 'In-person' : 'Online'}</small>
                        </div>
                        {onViewProfile && <button className="cx-btn sm" onClick={() => onViewProfile(d.id)}>View profile</button>}
                        <button className="cx-btn pri sm" onClick={() => onBook(d.id)}>Book</button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {total > PAGE && (
              <div className="ds-pager">
                <button className="cx-btn sm" disabled={page === 1} onClick={() => { setPage(p => p - 1); resultsRef.current?.scrollIntoView({ behavior: 'smooth' }); }}><ChevronLeft size={15} /> Previous</button>
                <span style={{ fontSize: 13, color: '#6E7491' }}>Page {page} of {Math.ceil(total / PAGE)}</span>
                <button className="cx-btn sm" disabled={page * PAGE >= total} onClick={() => { setPage(p => p + 1); resultsRef.current?.scrollIntoView({ behavior: 'smooth' }); }}>Next <ChevronRight size={15} /></button>
              </div>
            )}
          </>
        )}

        <div className="ds-veda">
          <span><Bot size={24} /></span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <b style={{ fontSize: 15.5 }}>Not sure which doctor you need?</b>
            <div style={{ fontSize: 13, color: '#3F4766', marginTop: 2 }}>Tell Veda your symptoms — it explains what to watch for and suggests the right speciality.</div>
          </div>
          <button className="cx-btn pri" onClick={() => onNav?.('/veda')}>Help me choose <ArrowRight size={16} /></button>
        </div>

        <section ref={nearRef} style={{ marginTop: 30, scrollMarginTop: 80 }}>
          <div className="cx-kicker">Near you</div>
          <h2 className="cx-h2" style={{ fontSize: 22, margin: '4px 0 4px' }}>Healthcare near you</h2>
          <p className="cx-sub" style={{ marginBottom: 16 }}>Pick your area to find doctors, hospitals, trauma centres, ambulances, chemists and emergency numbers nearby.</p>
          <AreaFinder onBook={onBook} onViewProfile={onViewProfile} />
        </section>

        <footer className="ds-foot-legal">
          {[['Terms of Service', '/terms.html'], ['Privacy Policy', '/privacy.html'], ['Refund Policy', '/refund-policy.html'], ['Medical Disclaimer', '/medical-disclaimer.html'], ['Contact Us', '/contact.html']].map(([l, h]) => <a key={h} href={h} target="_blank" rel="noreferrer">{l}</a>)}
          <span style={{ marginLeft: 'auto' }}>Deemona Doctors does not handle medical emergencies — call 112.</span>
        </footer>
      </div>
    </div>
  );
}
