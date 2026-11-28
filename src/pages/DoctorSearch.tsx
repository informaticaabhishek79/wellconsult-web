import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search, Stethoscope, Video, MessageCircle, Bot, FileText, Gem, ShieldCheck, Clock, Award, HeartPulse,
  ArrowRight, Star, Briefcase, MapPin, User, Sparkles,
} from 'lucide-react';
import { api } from '../api';
import { Person } from '../components/Illustrations';
import AreaFinder from '../components/AreaFinder';

const ORANGE = '#7657F6';
const TEAL = '#315BEA';

const SYSTEMS = [
  { id:'',            label:'All' },
  { id:'allopathy',   label:'Allopathy' },
  { id:'homeopathy',  label:'Homeopathy' },
  { id:'ayurveda',    label:'Ayurveda' },
  { id:'yoga',        label:'Yoga Therapy' },
  { id:'naturopathy', label:'Naturopathy' },
  { id:'unani',       label:'Unani' },
];

const SYSTEM_COLORS: Record<string, string> = {
  allopathy:'#315BEA', homeopathy:'#7657F6', ayurveda:'#0D9488',
  yoga:'#D97706', naturopathy:'#16A34A', unani:'#0E7490',
};

const POPULAR = [
  { label:'Fever',       system:'allopathy' },
  { label:'Cough & cold', system:'allopathy' },
  { label:'Skin rash',   system:'homeopathy' },
  { label:'Stress',      system:'yoga' },
  { label:'Digestion',   system:'ayurveda' },
];

const SPECIALITIES = [
  'General Physician', 'Pediatrics', 'Dermatology', 'Gynecology', 'ENT', 'Orthopedics',
  'Psychiatry', 'Cardiology', 'Neurology', 'Pulmonology',
];

const CONCERNS = [
  { emoji:'🤒', title:'Cold, cough or fever',      system:'allopathy' },
  { emoji:'😔', title:'Stress or anxiety',         system:'yoga' },
  { emoji:'👶', title:'Child not feeling well',    system:'allopathy' },
  { emoji:'🧴', title:'Acne, pimples & skin',      system:'homeopathy' },
  { emoji:'🌿', title:'Digestion & lifestyle',     system:'ayurveda' },
  { emoji:'🤧', title:'Allergy issues',            system:'homeopathy' },
];

const CSS = `
.fd-wrap{font-family:var(--font-body);color:#0F1F4B}
.fd-in{max-width:1200px;margin:0 auto;padding:0 28px}
.fd-hero{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:40px;align-items:center}
.fd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.fd-services{display:grid;grid-template-columns:repeat(5,1fr);gap:16px}
.fd-two{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:start}
.fd-pills{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.fd-concerns{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.fd-why{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
.fd-foot{display:grid;grid-template-columns:1.2fr 1fr 1.6fr;gap:32px}
.fd-card{background:#fff;border:1px solid #E6ECF5;border-radius:20px;box-shadow:0 2px 12px rgba(30,64,120,.06)}
.fd-hover{transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease;cursor:pointer}
.fd-hover:hover{transform:translateY(-3px);box-shadow:0 12px 26px rgba(30,64,120,.12)}
.fd-chip{padding:7px 16px;border-radius:999px;border:1px solid #BFE6EE;background:#fff;color:#0E7490;font-size:13.5px;font-weight:500;cursor:pointer}
.fd-chip:hover{background:#ECFEFF}
.fd-pill{display:flex;align-items:center;gap:10px;padding:13px 18px;border-radius:999px;border:1.5px solid #FDBA74;background:#fff;font-size:14.5px;font-weight:500;color:#0F1F4B;cursor:pointer;text-align:left}
.fd-pill:hover{background:#FFF7ED}
.fd-h2{font-family:var(--font-display);font-size:clamp(26px,3vw,38px);font-weight:800;letter-spacing:-.01em;color:#0F1F4B}
.fd-btn{display:inline-flex;align-items:center;gap:8px;padding:14px 26px;border-radius:12px;border:none;font-size:15px;font-weight:700;cursor:pointer}
@media (max-width:1100px){.fd-services{grid-template-columns:repeat(3,1fr)}.fd-why{grid-template-columns:repeat(2,1fr)}}
@media (max-width:900px){.fd-hero,.fd-two,.fd-foot{grid-template-columns:1fr}.fd-art{display:none}}
@media (max-width:560px){.fd-services,.fd-why,.fd-pills,.fd-concerns{grid-template-columns:1fr}.fd-in{padding:0 16px}}

`;

const PREMIUM_CSS = `
.fd-wrap{background:#F7F8FC!important;color:#18234A!important}
.fd-in{max-width:1280px;padding-left:clamp(18px,3vw,40px);padding-right:clamp(18px,3vw,40px)}
.fd-hero{gap:clamp(28px,4vw,64px)}
.fd-wrap section{scroll-margin-top:24px}
.fd-hero h1{color:#fff!important;letter-spacing:-.045em!important}
.fd-hero p{color:#D8DDF4!important}
.fd-wrap section:first-of-type{background:radial-gradient(circle at 82% 8%,rgba(118,87,246,.42),transparent 32%),linear-gradient(125deg,#101936 0%,#182653 56%,#273B78 100%)!important;padding:clamp(42px,6vw,76px) 0!important;position:relative;overflow:hidden}
.fd-wrap section:first-of-type:after{content:"";position:absolute;inset:auto -10% -190px 35%;height:300px;border-radius:50%;background:rgba(118,87,246,.12);filter:blur(28px);pointer-events:none}
.fd-hero>div:first-child{position:relative;z-index:1}
.fd-hero>div:first-child>div:nth-of-type(1) input{border:1px solid rgba(255,255,255,.22)!important;background:rgba(255,255,255,.97)!important;min-height:60px;border-radius:16px!important}
.fd-chip{border-color:rgba(255,255,255,.24)!important;background:rgba(255,255,255,.08)!important;color:#F0EEFF!important;backdrop-filter:blur(8px)}
.fd-chip:hover{background:rgba(255,255,255,.18)!important}
.fd-btn{border-radius:13px!important;box-shadow:0 12px 28px rgba(49,91,234,.22)}
.fd-hero .fd-btn{background:linear-gradient(115deg,#8065FF,#4269F5)!important}
.fd-hero .fd-v{background:rgba(255,255,255,.09)!important;border:1px solid rgba(255,255,255,.16)!important;color:#fff!important;backdrop-filter:blur(14px)}
.fd-hero .fd-v strong{color:#fff!important}
.fd-hero .fd-art{padding:10px!important;background:rgba(255,255,255,.12)!important;border:1px solid rgba(255,255,255,.2);box-shadow:0 28px 70px rgba(0,0,0,.28)!important;transform:rotate(1deg)}
.fd-hero .fd-art>.fd-photo{height:clamp(330px,36vw,470px)!important}
.fd-card{border:1px solid #E7EAF4!important;border-radius:22px!important;box-shadow:0 8px 28px rgba(24,35,74,.055)!important}
.fd-hover:hover{transform:translateY(-5px);box-shadow:0 18px 38px rgba(38,55,112,.12)!important;border-color:#D8D1FF!important}
.fd-h2{color:#18234A!important;letter-spacing:-.035em}
.fd-wrap section:not(:first-of-type){background:#F7F8FC!important}
.fd-wrap section:nth-of-type(3),.fd-wrap section:nth-of-type(5){background:#F0F2FA!important}
.fd-services{grid-template-columns:repeat(5,minmax(0,1fr));gap:18px}
.fd-services .fd-card{padding:26px 20px!important;transition:transform .2s ease,box-shadow .2s ease}
.fd-services .fd-card>div:first-child{border-radius:20px!important;background:linear-gradient(135deg,#7657F6,#315BEA)!important;box-shadow:0 10px 22px rgba(93,79,219,.2)}
.fd-services .fd-card button{border-color:#DCD7FF!important;color:#6549E8!important}
.fd-grid{grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:20px}
.fd-grid>.fd-card{padding:22px!important;min-height:210px}
.fd-grid>.fd-card>div:first-child>div:first-child{border-radius:17px!important;box-shadow:0 8px 18px rgba(49,91,234,.18)}
.fd-grid button:last-child{background:linear-gradient(115deg,#7657F6,#315BEA)!important;border-radius:11px!important}
.fd-grid button:not(:last-child){border-radius:11px!important}
.fd-wrap footer{background:linear-gradient(125deg,#111A39,#202F63 70%,#3B3B83)!important}
.fd-wrap .fd-pill{border:1px solid #E1DDFB!important;border-radius:14px!important;background:#fff!important;color:#27345D!important}
.fd-wrap .fd-pill:hover{background:#F5F2FF!important}
.fd-wrap .fd-concerns .fd-card{background:#fff!important}
.fd-wrap .fd-why .fd-card{background:rgba(255,255,255,.88)!important}
.fd-wrap .fd-why .fd-card>div:first-child{background:#F0EDFF!important;border-radius:20px!important}
@media(max-width:1100px){.fd-services{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:700px){.fd-services{grid-template-columns:repeat(2,minmax(0,1fr))}.fd-hero .fd-art{transform:none}}
@media(max-width:560px){.fd-services{grid-template-columns:1fr}.fd-in{padding-left:16px;padding-right:16px}.fd-hero h1{font-size:36px!important}}
`;

export default function DoctorSearch({ initial, onBook, onViewProfile, onNav }: {
  initial?: { specialty?: string; q?: string; near?: boolean };
  onBook: (doctorId: string) => void;
  onViewProfile?: (doctorId: string) => void;
  onNav?: (path: string) => void;
}) {
  const [specialty, setSpecialty] = useState(initial?.specialty || '');
  const [search,    setSearch]    = useState(initial?.q || '');
  const [page, setPage] = useState(1);
  const resultsRef = useRef<HTMLDivElement>(null);
  const nearRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (initial?.near) setTimeout(() => nearRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300); }, [initial?.near]);
  const searching = search.trim().length > 0;

  const { data, isLoading } = useQuery({
    queryKey: ['doctors', specialty, searching ? 'all' : page],
    queryFn: async () => {
      const { data } = await api.get('/doctors', {
        params: { medical_system: specialty || undefined, page: searching ? 1 : page, limit: searching ? 100 : 12 },
      });
      return data;
    },
  });

  const allDoctors: any[] = data?.data || [];
  const meta = data?.meta || {};

  // Search by name, specialization, degree or medical system (done here because the API filters by system only)
  const doctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allDoctors;
    return allDoctors.filter(d =>
      [d.full_name, d.specialization, d.degree, d.medical_system, d.city].filter(Boolean).join(' ').toLowerCase().includes(q));
  }, [allDoctors, search]);

  const goToResults = () => setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  const pickSystem = (id: string) => { setSpecialty(id); setSearch(''); setPage(1); goToResults(); };
  const pickSpeciality = (s: string) => { setSpecialty(''); setSearch(s); setPage(1); goToResults(); };
  const nav = (p: string) => onNav?.(p);

  const SERVICES = [
    { Icon: Video,         color: ORANGE, title:'Online Consultation', sub:'with verified doctors', points:['Video, audio & chat', 'Digital prescriptions', 'Follow-up care'], action: goToResults },
    { Icon: MessageCircle, color:'#0891B2', title:'Ask a Doctor',      sub:'quick text advice',    points:['Ask any health question', 'Answers from doctors', 'No appointment needed'], action: () => nav('/ask') },
    { Icon: Bot,           color: ORANGE, title:'Veda AI',             sub:'your 24×7 health agent', points:['Symptom guidance', 'Precautions to take', 'Books doctors for you'], action: () => nav('/veda') },
    { Icon: FileText,      color:'#0891B2', title:'Health Records',    sub:'all in one place',     points:['Prescriptions', 'Reports & documents', 'Medical history'], action: () => nav('/records') },
    { Icon: Gem,           color: ORANGE, title:'Care Plans',          sub:'for regular care',     points:['Monthly plans', 'More consultations', 'Better value'], action: () => nav('/subscription') },
  ];

  const WHY = [
    { Icon: ShieldCheck, title:'Verified doctors',   text:'Every doctor\'s registration and qualifications are checked before they can consult.' },
    { Icon: Clock,       title:'15-minute response', text:'Ask a question or start a consultation and get a response fast — or a full refund.' },
    { Icon: Award,       title:'Six systems of care', text:'Allopathy, Homeopathy, Ayurveda, Yoga Therapy, Naturopathy and Unani in one app.' },
    { Icon: HeartPulse,  title:'Secure & private',   text:'Your health records stay private and are shared only with the doctors you consult.' },
  ];

  return (
    <div className="fd-wrap" style={{ background:'#fff' }}>
      <style>{CSS + PREMIUM_CSS}</style>

      {/* ───────── Hero ───────── */}
      <section style={{ background:'linear-gradient(180deg,#E6F9FC 0%,#F2FCFE 100%)', padding:'48px 0 44px' }}>
        <div className="fd-in fd-hero">
          <div style={{ minWidth:0 }}>
            <h1 style={{ fontFamily:'var(--font-display)', fontSize:'clamp(34px,4.6vw,58px)', lineHeight:1.08, fontWeight:800, letterSpacing:'-0.02em', marginBottom:16 }}>
              Consult Verified, Experienced Doctors <span style={{ color: '#B9A6FF' }}>in 15 Minutes</span>
            </h1>
            <p style={{ fontSize:18, lineHeight:1.6, color:'#3B4A6B', marginBottom:26, maxWidth:560 }}>
              Modern and traditional medicine from doctors you can trust — by video, audio or chat, from anywhere.
            </p>

            <div style={{ position:'relative', marginBottom:14 }}>
              <Search size={20} color="#94A3B8" style={{ position:'absolute', left:18, top:'50%', transform:'translateY(-50%)' }} />
              <input
                placeholder="Search by doctor name, speciality or medical system"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                onKeyDown={e => { if (e.key === 'Enter') goToResults(); }}
                style={{ width:'100%', padding:'17px 18px 17px 50px', borderRadius:14, border:'1px solid #E2E8F0', fontSize:15.5, outline:'none', background:'#fff', boxShadow:'0 6px 20px rgba(30,64,120,.08)' }}
              />
            </div>
            <div style={{ display:'flex', alignItems:'center', flexWrap:'wrap', gap:10, marginBottom:22 }}>
              <span style={{ fontSize:14.5, color:'#C9CEEA' }}>Popular searches:</span>
              {POPULAR.map(p => <button key={p.label} className="fd-chip" onClick={() => pickSystem(p.system)}>{p.label}</button>)}
            </div>

            {/* Veda match card */}
            <div className="fd-v" style={{ display:'flex', alignItems:'center', gap:16, padding:'18px 22px', borderRadius:18, border:'1px solid rgba(255,255,255,.18)', background:'rgba(255,255,255,.09)', marginBottom:22, flexWrap:'wrap' }}>
              <div style={{ width:52, height:52, borderRadius:'50%', background:'#EFEBFF', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <Stethoscope size={24} color="#6D4AE8" />
              </div>
              <div style={{ flex:1, minWidth:200 }}>
                <div style={{ fontSize:14, fontWeight:700, color:'#B9A6FF' }}>Veda AI</div>
                <div style={{ fontSize:16, fontWeight:800 }}>Not sure which doctor you need?</div>
                <div style={{ fontSize:13.5, color:'#C9CEEA' }}>Tell Veda your symptoms — it guides you and finds the right doctor.</div>
              </div>
              <button onClick={() => nav('/veda')} className="fd-btn" style={{ background:'#0891B2', color:'#fff', padding:'12px 20px' }}>
                Help Me Choose <ArrowRight size={17} />
              </button>
            </div>

            <button onClick={goToResults} className="fd-btn" style={{ background: ORANGE, color:'#fff', boxShadow:'0 12px 26px rgba(91,59,234,.35)' }}>
              Book an Appointment <ArrowRight size={18} />
            </button>

            <div style={{ display:'flex', gap:40, marginTop:28, flexWrap:'wrap' }}>
              {[
                { v: meta.total ? `${meta.total}` : '—', l:'Verified doctors' },
                { v: '6', l:'Systems of medicine' },
                { v: '15 min', l:'Response time' },
              ].map(s => (
                <div key={s.l}>
                  <div style={{ fontSize:26, fontWeight:800, color:'#C4B5FD', lineHeight:1.1 }}>{s.v}</div>
                  <div style={{ fontSize:14.5, color:'#C9CEEA', fontWeight:500 }}>{s.l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Real healthcare photography */}
          <div className="fd-art" style={{ position:'relative', borderRadius:28, padding:10, background:'rgba(255,255,255,.12)', border:'1px solid rgba(255,255,255,.2)', boxShadow:'0 28px 70px rgba(0,0,0,.28)' }}>
            <div className="fd-photo" style={{ position:'relative', overflow:'hidden', borderRadius:21, height:440, background:'linear-gradient(140deg,#3B3B83,#7657F6)' }}>
              <img src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=1100&q=85" alt="Doctor speaking with a patient in a modern clinic" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} style={{ width:'100%',height:'100%',objectFit:'cover',objectPosition:'center 28%',display:'block' }} />
              <div style={{ position:'absolute',inset:0,background:'linear-gradient(180deg,rgba(12,22,53,.02) 35%,rgba(12,22,53,.72) 100%)' }} />
              <div style={{ position:'absolute',left:20,right:20,bottom:20,color:'#fff' }}>
                <div style={{fontSize:12,fontWeight:800,letterSpacing:'.12em',textTransform:'uppercase',opacity:.82}}>Care that comes closer</div>
                <div style={{fontSize:25,fontWeight:800,lineHeight:1.15,marginTop:6}}>A trusted doctor, wherever you are.</div>
              </div>
              <span style={{ position:'absolute',top:16,right:16,padding:'9px 14px',borderRadius:999,background:'rgba(255,255,255,.94)',color:'#315BEA',fontSize:12,fontWeight:800,boxShadow:'0 6px 20px rgba(0,0,0,.12)' }}>✦ Verified care</span>
            </div>
            <div style={{ position:'absolute',left:-24,top:70,padding:'14px 17px',borderRadius:16,background:'#fff',color:'#18234A',boxShadow:'0 16px 40px rgba(0,0,0,.2)',display:'flex',alignItems:'center',gap:11 }}>
              <div style={{width:38,height:38,borderRadius:12,background:'#EFECFF',display:'grid',placeItems:'center',color:'#7657F6',fontSize:19}}>✚</div>
              <div><div style={{fontSize:13,fontWeight:800}}>Care across 6 systems</div><div style={{fontSize:11,color:'#6B7391',marginTop:2}}>Modern & traditional medicine</div></div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Doctors ───────── */}
      <section ref={resultsRef} style={{ padding:'48px 0', scrollMarginTop:20 }}>
        <div className="fd-in">
          <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'space-between', gap:16, flexWrap:'wrap', marginBottom:18 }}>
            <div>
              <h2 className="fd-h2">Find a Doctor</h2>
              <p style={{ fontSize:15, color:'#64748B', marginTop:4 }}>
                {isLoading ? 'Loading doctors…' : `${searching ? doctors.length : (meta.total || doctors.length)} doctor${(searching ? doctors.length : meta.total) === 1 ? '' : 's'} found`}
                {searching && <> for “{search}” · <button onClick={() => setSearch('')} style={{ background:'none', border:'none', color: TEAL, fontWeight:700, cursor:'pointer', fontSize:15 }}>clear</button></>}
              </p>
            </div>
          </div>

          <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:24 }}>
            {SYSTEMS.map(s => (
              <button key={s.id} onClick={() => { setSpecialty(s.id); setPage(1); }} style={{
                padding:'8px 18px', borderRadius:999, border: specialty === s.id ? 'none' : '1px solid #E2E8F0',
                background: specialty === s.id ? TEAL : '#fff', color: specialty === s.id ? '#fff' : '#3B4A6B',
                fontSize:14, fontWeight: specialty === s.id ? 700 : 500, cursor:'pointer',
              }}>{s.label}</button>
            ))}
          </div>

          {isLoading ? (
            <div style={{ textAlign:'center', padding:60, color:'var(--text-muted)' }}>Loading doctors…</div>
          ) : doctors.length === 0 ? (
            <div className="fd-card" style={{ textAlign:'center', padding:'48px 20px' }}>
              <div style={{ fontSize:44, marginBottom:10 }}>🔍</div>
              <div style={{ fontSize:18, fontWeight:700, marginBottom:6 }}>No doctors found</div>
              <div style={{ fontSize:14, color:'#64748B', marginBottom:18 }}>Try another speciality or system — or let Veda find the right doctor for you.</div>
              <button onClick={() => nav('/veda')} className="fd-btn" style={{ background:'#0891B2', color:'#fff', padding:'11px 20px', fontSize:14 }}><Bot size={17} /> Ask Veda</button>
            </div>
          ) : (
            <>
              <div className="fd-grid">
                {doctors.map((doc: any) => {
                  const color = SYSTEM_COLORS[doc.medical_system] || TEAL;
                  const initials = doc.full_name?.replace(/^Dr\.?\s*/i, '').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase() || 'D';
                  const rating = doc.avg_rating ? parseFloat(String(doc.avg_rating)).toFixed(1) : null;
                  const feeVal = doc.min_fee ? Math.round(doc.min_fee / 100) : 0;
                  return (
                    <div key={doc.id} className="fd-card fd-hover" style={{ padding:18, display:'flex', flexDirection:'column' }}>
                      <div style={{ display:'flex', gap:14, marginBottom:14 }}>
                        <div style={{ width:56, height:56, borderRadius:'50%', background:`linear-gradient(135deg,${color},${color}AA)`, color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, fontWeight:800, flexShrink:0 }}>{initials}</div>
                        <div style={{ minWidth:0 }}>
                          <div className="truncate" style={{ fontSize:16.5, fontWeight:800 }}>{doc.full_name}</div>
                          <div className="truncate" style={{ fontSize:13, color:'#64748B', marginTop:1 }}>{[doc.degree, doc.specialization].filter(Boolean).join(' · ') || ' '}</div>
                          <span style={{ display:'inline-block', marginTop:6, padding:'3px 10px', borderRadius:999, background:`${color}14`, color, fontSize:12, fontWeight:700, textTransform:'capitalize' }}>{doc.medical_system}</span>
                        </div>
                      </div>
                      <div style={{ display:'flex', gap:14, flexWrap:'wrap', fontSize:13, color:'#3B4A6B', marginBottom:16, minHeight:18 }}>
                        {rating && <span style={{ display:'flex', alignItems:'center', gap:4 }}><Star size={14} color="#F59E0B" fill="#F59E0B" /> {rating} ({doc.total_reviews})</span>}
                        {doc.experience_years ? <span style={{ display:'flex', alignItems:'center', gap:4 }}><Briefcase size={14} color="#94A3B8" /> {doc.experience_years} yrs</span> : null}
                        {doc.city && <span className="truncate" style={{ display:'flex', alignItems:'center', gap:4, maxWidth:170 }}><MapPin size={14} color="#94A3B8" /> {doc.city}</span>}
                      </div>
                      <div style={{ marginTop:'auto', display:'flex', alignItems:'center', gap:8 }}>
                        <div style={{ flex:1 }}>
                          {feeVal > 0 && <><span style={{ fontSize:18, fontWeight:800 }}>₹{feeVal}</span><span style={{ fontSize:12, color:'#94A3B8', marginLeft:4 }}>onwards</span></>}
                        </div>
                        {onViewProfile && (
                          <button onClick={() => onViewProfile(doc.id)} style={{ display:'flex', alignItems:'center', gap:5, padding:'9px 14px', borderRadius:10, border:'1.5px solid #E2E8F0', background:'#fff', color:'#0F1F4B', fontSize:13, fontWeight:700, cursor:'pointer' }}>
                            <User size={14} /> Profile
                          </button>
                        )}
                        <button onClick={() => onBook(doc.id)} style={{ padding:'9px 18px', borderRadius:10, border:'none', background: ORANGE, color:'#fff', fontSize:13.5, fontWeight:700, cursor:'pointer' }}>Book</button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!searching && meta.total > 12 && (
                <div style={{ display:'flex', justifyContent:'center', gap:8, marginTop:24 }}>
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} style={{ padding:'9px 16px', borderRadius:10, border:'1px solid #E2E8F0', background:'#fff', cursor: page === 1 ? 'not-allowed' : 'pointer', opacity: page === 1 ? 0.5 : 1 }}>← Prev</button>
                  <span style={{ padding:'9px 16px', fontSize:13, color:'#64748B' }}>Page {page}</span>
                  <button onClick={() => setPage(p => p + 1)} disabled={page * 12 >= meta.total} style={{ padding:'9px 16px', borderRadius:10, border:'1px solid #E2E8F0', background:'#fff', cursor: page * 12 >= meta.total ? 'not-allowed' : 'pointer', opacity: page * 12 >= meta.total ? 0.5 : 1 }}>Next →</button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* ───────── Near you ───────── */}
      <section ref={nearRef} style={{ background:'#F2FCFE', padding:'56px 0', borderTop:'1px solid #E0F2F7', scrollMarginTop:20 }}>
        <div className="fd-in">
          <h2 className="fd-h2">Healthcare Near You</h2>
          <p style={{ fontSize:16, color:'#3B4A6B', margin:'6px 0 22px' }}>Pick your area to find doctors, hospitals, trauma centres, ambulances, chemists and emergency numbers nearby.</p>
          <AreaFinder onBook={onBook} onViewProfile={onViewProfile} />
        </div>
      </section>

      {/* ───────── Services ───────── */}
      <section style={{ background:'#F7F9FB', padding:'64px 0' }}>
        <div className="fd-in">
          <div style={{ textAlign:'center', marginBottom:36 }}>
            <h2 className="fd-h2">Our Services</h2>
            <p style={{ fontSize:17, color:'#3B4A6B', marginTop:8 }}>Everything you need for your health, in one place</p>
          </div>
          <div className="fd-services">
            {SERVICES.map(s => (
              <div key={s.title} className="fd-card" style={{ padding:'28px 22px', display:'flex', flexDirection:'column', textAlign:'center' }}>
                <div style={{ width:70, height:70, borderRadius:'50%', background:s.color, margin:'0 auto 16px', display:'flex', alignItems:'center', justifyContent:'center' }}><s.Icon size={30} color="#fff" /></div>
                <div style={{ fontSize:19, fontWeight:800, lineHeight:1.2 }}>{s.title}</div>
                <div style={{ fontSize:14, color:'#64748B', margin:'6px 0 16px' }}>{s.sub}</div>
                <ul style={{ textAlign:'left', listStyle:'none', margin:'0 0 22px', display:'flex', flexDirection:'column', gap:8 }}>
                  {s.points.map(p => <li key={p} style={{ fontSize:14, color:'#0F1F4B', display:'flex', gap:8 }}><span style={{ color: ORANGE }}>•</span>{p}</li>)}
                </ul>
                <button onClick={s.action} style={{ marginTop:'auto', padding:'10px', borderRadius:10, border:`1.5px solid ${ORANGE}`, background:'#fff', color: ORANGE, fontSize:14.5, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
                  Learn More <ArrowRight size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Specialities + concerns ───────── */}
      <section style={{ padding:'64px 0' }}>
        <div className="fd-in fd-two">
          <div>
            <h2 className="fd-h2" style={{ marginBottom:12 }}>Our Specialities</h2>
            <p style={{ fontSize:16, color:'#3B4A6B', lineHeight:1.6, marginBottom:24 }}>
              Book an online consultation in a few taps. Pick the speciality you're looking for, or choose a system of medicine.
            </p>
            <div className="fd-pills" style={{ marginBottom:20 }}>
              {SPECIALITIES.map(s => (
                <button key={s} className="fd-pill" onClick={() => pickSpeciality(s)}><span style={{ color: ORANGE, fontSize:18, lineHeight:0 }}>•</span>{s}</button>
              ))}
            </div>
            <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:22 }}>
              {SYSTEMS.slice(1).map(s => (
                <button key={s.id} onClick={() => pickSystem(s.id)} style={{ padding:'7px 14px', borderRadius:999, border:'none', background:`${SYSTEM_COLORS[s.id]}14`, color: SYSTEM_COLORS[s.id], fontSize:13.5, fontWeight:700, cursor:'pointer' }}>{s.label}</button>
              ))}
            </div>
            <button onClick={() => pickSystem('')} className="fd-btn" style={{ background:'linear-gradient(115deg,#7657F6,#315BEA)', color:'#fff', padding:'13px 24px' }}>View All Doctors</button>
          </div>

          <div>
            <h3 style={{ fontSize:'clamp(20px,2.2vw,28px)', fontWeight:800, lineHeight:1.35, marginBottom:22 }}>Get expert medical advice online for any health issue</h3>
            <div className="fd-concerns">
              {CONCERNS.map(c => (
                <div key={c.title} className="fd-card fd-hover" onClick={() => pickSystem(c.system)} style={{ padding:'26px 16px', textAlign:'center', background:'#FAFBFC' }}>
                  <div style={{ fontSize:42, marginBottom:10 }}>{c.emoji}</div>
                  <div style={{ fontSize:16.5, fontWeight:800 }}>{c.title}</div>
                  <div style={{ fontSize:14, color:'#64748B', marginTop:4 }}>Get expert consultation</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Why Deemona ───────── */}
      <section style={{ background:'#F3F7FE', padding:'64px 0' }}>
        <div className="fd-in">
          <div style={{ textAlign:'center', marginBottom:36 }}>
            <h2 className="fd-h2">Why Deemona Doctors?</h2>
            <p style={{ fontSize:17, color:'#3B4A6B', marginTop:8 }}>Reliable, accessible healthcare — the way it should be</p>
          </div>
          <div className="fd-why">
            {WHY.map(w => (
              <div key={w.title} className="fd-card" style={{ padding:'30px 22px', textAlign:'center' }}>
                <div style={{ width:70, height:70, borderRadius:'50%', background:'#E0F7FB', margin:'0 auto 16px', display:'flex', alignItems:'center', justifyContent:'center' }}><w.Icon size={28} color="#0891B2" /></div>
                <div style={{ fontSize:19, fontWeight:800, marginBottom:8 }}>{w.title}</div>
                <div style={{ fontSize:14.5, color:'#3B4A6B', lineHeight:1.6 }}>{w.text}</div>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="fd-card" style={{ maxWidth:820, margin:'48px auto 0', padding:'36px 24px', textAlign:'center' }}>
            <h3 style={{ fontSize:'clamp(22px,2.6vw,32px)', fontWeight:800, marginBottom:8 }}>Take charge of your health today</h3>
            <p style={{ fontSize:16, color:'#3B4A6B', marginBottom:24 }}>Quality care that is accessible, affordable and always within reach.</p>
            <div style={{ display:'flex', gap:14, justifyContent:'center', flexWrap:'wrap' }}>
              <button onClick={goToResults} className="fd-btn" style={{ background: ORANGE, color:'#fff' }}>Book a Consultation</button>
              <button onClick={() => nav('/veda')} className="fd-btn" style={{ background:'#fff', color:'#5B47D6', border:'2px solid #C9BCFF' }}><Sparkles size={17} /> Ask Veda AI</button>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Footer ───────── */}
      <footer style={{ background:'#0891B2', color:'#fff', padding:'48px 0 28px' }}>
        <div className="fd-in fd-foot">
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:14 }}>
              <div style={{ width:40, height:40, borderRadius:10, background:'#fff', color: TEAL, display:'flex', alignItems:'center', justifyContent:'center', fontSize:24, fontWeight:800 }}>+</div>
              <div>
                <div style={{ fontFamily:'var(--font-display)', fontSize:20, fontWeight:800 }}>Deemona Doctors</div>
                <div style={{ fontSize:11, letterSpacing:'.08em', opacity:.85 }}>HOLISTIC HEALTHCARE</div>
              </div>
            </div>
            <p style={{ fontSize:14, lineHeight:1.6, opacity:.9, marginBottom:18 }}>Verified doctors across six systems of medicine, available by video, audio and chat.</p>
            <button onClick={() => nav('/veda')} style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'10px 18px', borderRadius:999, border:'none', background: ORANGE, color:'#fff', fontSize:14, fontWeight:700, cursor:'pointer' }}>
              <Bot size={16} /> Chat with Veda
            </button>
          </div>
          <div>
            <div style={{ fontSize:19, fontWeight:800, marginBottom:14 }}>Quick Links</div>
            {[['Terms of Service','/terms.html'],['Privacy Policy','/privacy.html'],['Refund Policy','/refund-policy.html'],['Medical Disclaimer','/medical-disclaimer.html'],['Account Deletion','/account-deletion.html'],['Contact Us','/contact.html']].map(([l, h]) => (
              <a key={h} href={h} target="_blank" rel="noreferrer" style={{ display:'block', color:'#fff', textDecoration:'none', fontSize:14.5, opacity:.92, marginBottom:10 }}>{l}</a>
            ))}
          </div>
          <div>
            <div style={{ fontSize:19, fontWeight:800, marginBottom:14 }}>Online Booking & Appointments</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px 20px' }}>
              {[...SPECIALITIES.slice(0, 6), ...SYSTEMS.slice(1, 5).map(s => s.label)].map(s => {
                const sys = SYSTEMS.find(x => x.label === s);
                return (
                  <button key={s} onClick={() => sys ? pickSystem(sys.id) : pickSpeciality(s)} style={{ background:'none', border:'none', color:'#fff', fontSize:14.5, opacity:.92, textAlign:'left', cursor:'pointer', padding:0 }}>{s}</button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="fd-in" style={{ borderTop:'1px solid rgba(255,255,255,.25)', marginTop:32, paddingTop:18, fontSize:13, opacity:.85 }}>
          © {new Date().getFullYear()} Deemona Global Solutions, New Delhi. Deemona Doctors does not handle medical emergencies — call 112.
        </div>
      </footer>
    </div>
  );
}
