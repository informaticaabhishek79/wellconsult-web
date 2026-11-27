import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search, Bell, HelpCircle, MapPin, ChevronDown, ChevronRight, ShieldCheck, Zap, Lock, HeartPulse,
  Video, MessageCircle, Phone, CalendarPlus, RefreshCw, UploadCloud, Calendar, FileText, Stethoscope,
  Bot, Users, Baby, Heart, Bone, Ear, Brain, Sparkles, Pill, FolderOpen, Clock,
} from 'lucide-react';
import { useAuth } from '../store';
import { api } from '../api';

const SYSTEMS = [
  { id:'allopathy',   label:'Allopathy',    sub:'Modern Medicine',      icon:'⚕️', tint:'#E8F0FE', color:'#2563EB' },
  { id:'homeopathy',  label:'Homeopathy',   sub:'Gentle & Holistic',    icon:'💊', tint:'#F3EBFE', color:'#7C3AED' },
  { id:'ayurveda',    label:'Ayurveda',     sub:'Natural & Preventive', icon:'🌿', tint:'#E6F4F1', color:'#0A7B6C' },
  { id:'unani',       label:'Unani',        sub:'Traditional Healing',  icon:'⚗️', tint:'#E3F2FA', color:'#0369A1' },
  { id:'naturopathy', label:'Naturopathy',  sub:'Drug-free Wellness',   icon:'🌱', tint:'#FDF1E3', color:'#16A34A' },
  { id:'yoga',        label:'Yoga Therapy', sub:'Mind, Body & Wellbeing', icon:'🧘', tint:'#FDEBEC', color:'#EA580C' },
];

const POPULAR = [
  { label:'General Physician', Icon: Stethoscope, color:'#2563EB' },
  { label:'Pediatrics',        Icon: Baby,        color:'#F59E0B' },
  { label:'Gynecology',        Icon: Heart,       color:'#DB2777' },
  { label:'Cardiology',        Icon: HeartPulse,  color:'#DC2626' },
  { label:'Dermatology',       Icon: Sparkles,    color:'#EA580C' },
  { label:'Orthopedics',       Icon: Bone,        color:'#6B6860' },
  { label:'ENT',               Icon: Ear,         color:'#D97706' },
  { label:'Psychology',        Icon: Brain,       color:'#7C3AED' },
];

const CSS = `
.ph-wrap{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:24px;align-items:start}
.ph-tiles{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
.ph-systems{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
.ph-pop{display:grid;grid-template-columns:repeat(8,1fr);gap:10px}
.ph-hero-art{display:flex}
.ph-card{background:#fff;border:1px solid var(--border);border-radius:16px;box-shadow:0 1px 3px rgba(26,25,21,.05)}
.ph-hover{transition:transform .15s ease, box-shadow .15s ease, border-color .15s ease;cursor:pointer}
.ph-hover:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(10,123,108,.12);border-color:var(--primary-mid)}
@media (max-width:1280px){.ph-wrap{grid-template-columns:minmax(0,1fr)}.ph-tiles,.ph-systems{grid-template-columns:repeat(3,1fr)}.ph-pop{grid-template-columns:repeat(4,1fr)}}
@media (max-width:820px){.ph-hero-art{display:none}.ph-city{display:none!important}}
@media (max-width:560px){.ph-tiles,.ph-systems{grid-template-columns:repeat(2,1fr)}.ph-pop{grid-template-columns:repeat(2,1fr)}.ph-banner{flex-direction:column;align-items:flex-start!important}}
`;

function Avatar({ name, size = 56 }: { name?: string; size?: number }) {
  const initials = name?.replace(/^Dr\.?\s*/i, '').split(' ').map(w => w[0]).slice(0, 2).join('') || 'D';
  return (
    <div style={{ width:size, height:size, borderRadius:'50%', background:'linear-gradient(135deg,#0A7B6C,#52B0A0)', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:size*0.34, flexShrink:0 }}>
      {initials}
    </div>
  );
}

/* Friendly illustration used in the hero (no external image needed) */
function HeroArt() {
  return (
    <svg viewBox="0 0 220 150" width="220" height="150" aria-hidden="true">
      <defs>
        <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#CDEEE8"/><stop offset="1" stopColor="#E8F0FE"/></linearGradient>
      </defs>
      <circle cx="120" cy="70" r="68" fill="url(#g1)"/>
      <g>
        <circle cx="85" cy="62" r="20" fill="#F2C9A5"/><path d="M62 60c2-22 42-22 46 0-10-9-34-9-46 0z" fill="#2B2623"/>
        <path d="M48 150c0-30 16-52 37-52s37 22 37 52z" fill="#fff" stroke="#D6E4E1"/><path d="M73 100l12 22 12-22" fill="none" stroke="#0A7B6C" strokeWidth="3"/>
      </g>
      <g>
        <circle cx="150" cy="52" r="22" fill="#E3B58E"/><path d="M128 50c2-24 44-24 44 0-10-10-34-10-44 0z" fill="#9AA3A8"/>
        <path d="M108 150c0-32 18-56 42-56s42 24 42 56z" fill="#fff" stroke="#D6E4E1"/><path d="M137 96l13 24 13-24" fill="none" stroke="#2563EB" strokeWidth="3"/>
      </g>
      <g fill="#0A7B6C"><rect x="186" y="14" width="22" height="6" rx="3"/><rect x="194" y="6" width="6" height="22" rx="3"/></g>
    </svg>
  );
}

export default function PatientHome({ onNav }: { onNav: (path: string) => void }) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');

  const { data: appts } = useQuery({
    queryKey: ['patient-appointments-home'],
    queryFn: async () => {
      const { data } = await api.get('/patients/me/appointments');
      return (data.data || []) as any[];
    },
  });
  const { data: rxCount } = useQuery({
    queryKey: ['patient-rx-count'],
    queryFn: async () => {
      const { data } = await api.get('/prescriptions');
      const list = data?.data ?? data ?? [];
      return Array.isArray(list) ? list.length : 0;
    },
  });
  const { data: recCount } = useQuery({
    queryKey: ['patient-records-count'],
    queryFn: async () => {
      const { data } = await api.get('/patients/me/records');
      const list = data?.data ?? data ?? [];
      return Array.isArray(list) ? list.length : 0;
    },
  });

  const upcoming = (appts || [])
    .filter(a => ['booked', 'confirmed'].includes(a.status))
    .sort((a, b) => `${a.appt_date?.slice(0, 10)} ${a.appt_time || ''}`.localeCompare(`${b.appt_date?.slice(0, 10)} ${b.appt_time || ''}`));
  const next = upcoming[0];
  const total = appts?.length;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const firstName = user?.full_name?.split(' ')[0] || '';
  const initials = user?.full_name?.split(' ').map(w => w[0]).slice(0, 2).join('') || '?';

  const dateLabel = (d?: string, t?: string) => {
    if (!d) return '';
    const day = d.slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    return `${day === today ? 'Today' : day}${t ? `, ${t.slice(0, 5)}` : ''}`;
  };

  const ACTIONS = [
    { label:'Video Consult',    Icon: Video,         color:'#7C3AED', path:'/online' },
    { label:'Chat Consult',     Icon: MessageCircle, color:'#0A7B6C', path:'/ask' },
    { label:'Audio Consult',    Icon: Phone,         color:'#2563EB', path:'/online' },
    { label:'Book Appointment', Icon: CalendarPlus,  color:'#2563EB', path:'/doctors' },
    { label:'Follow-up',        Icon: RefreshCw,     color:'#7C3AED', path:'/appointments' },
    { label:'Upload Reports',   Icon: UploadCloud,   color:'#0369A1', path:'/records' },
  ];

  const GLANCE = [
    { label:'Prescriptions', value: rxCount,  Icon: Pill,        bg:'#E8F0FE', color:'#2563EB', path:'/prescriptions' },
    { label:'Reports',       value: recCount, Icon: FolderOpen,  bg:'#F3EBFE', color:'#7C3AED', path:'/records' },
    { label:'Consultations', value: total,    Icon: Stethoscope, bg:'#E6F4F1', color:'#0A7B6C', path:'/appointments' },
  ];

  return (
    <div style={{ background:'var(--bg)', minHeight:'100vh', fontFamily:'var(--font-body)' }}>
      <style>{CSS}</style>

      {/* Top bar */}
      <header style={{ position:'sticky', top:0, zIndex:20, background:'rgba(248,247,244,.92)', backdropFilter:'blur(8px)', borderBottom:'1px solid var(--border)', padding:'12px 28px', display:'flex', alignItems:'center', gap:14 }}>
        <div style={{ position:'relative', flex:1, maxWidth:620 }}>
          <Search size={17} color="var(--text-muted)" style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)' }} />
          <input
            placeholder="Search doctors, specialities, symptoms, or health topics..."
            value={search}
            onChange={e => { setSearch(e.target.value); if (e.target.value) onNav('/doctors'); }}
            onFocus={() => onNav('/doctors')}
            style={{ width:'100%', padding:'11px 16px 11px 42px', borderRadius:12, border:'1px solid var(--border)', fontSize:14, outline:'none', background:'#fff' }}
          />
        </div>
        <div style={{ flex:1 }} />
        <div className="ph-city ph-card" style={{ display:'flex', alignItems:'center', gap:6, padding:'9px 14px', fontSize:13, fontWeight:500, color:'var(--text-primary)' }}>
          <MapPin size={15} color="var(--primary)" /> New Delhi <ChevronDown size={14} color="var(--text-muted)" />
        </div>
        <button aria-label="Notifications" style={{ position:'relative', width:40, height:40, borderRadius:12, border:'1px solid var(--border)', background:'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
          <Bell size={18} color="var(--text-secondary)" />
        </button>
        <button aria-label="Help" onClick={() => onNav('/ask')} style={{ width:40, height:40, borderRadius:12, border:'1px solid var(--border)', background:'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
          <HelpCircle size={18} color="var(--text-secondary)" />
        </button>
        <div onClick={() => onNav('/profile')} style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer', paddingLeft:6 }}>
          <div style={{ width:36, height:36, borderRadius:'50%', background:'var(--primary)', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:13 }}>{initials}</div>
          <span className="ph-city" style={{ fontSize:14, fontWeight:600, color:'var(--text-primary)' }}>{firstName}</span>
          <ChevronDown size={14} color="var(--text-muted)" />
        </div>
      </header>

      <div style={{ maxWidth:1320, margin:'0 auto', padding:'24px 28px 40px' }}>
        <div className="ph-wrap">
          {/* ───────── Main column ───────── */}
          <div style={{ minWidth:0 }}>
            {/* Hero */}
            <section className="ph-card" style={{ padding:'24px 28px', marginBottom:16, display:'flex', alignItems:'center', justifyContent:'space-between', gap:16, background:'linear-gradient(120deg,#fff 55%,#E6F4F1)', overflow:'hidden' }}>
              <div style={{ minWidth:0 }}>
                <h1 style={{ fontFamily:'var(--font-display)', fontSize:30, fontWeight:700, color:'var(--text-primary)', marginBottom:4 }}>
                  {greeting}, {firstName} 👋
                </h1>
                <p style={{ fontSize:14, color:'var(--text-secondary)', marginBottom:18 }}>Your health, our priority. Consult, care and manage — all in one place.</p>
                <div style={{ display:'flex', flexWrap:'wrap', gap:'10px 22px' }}>
                  {[
                    { Icon: ShieldCheck, label:'Verified Doctors', color:'#16A34A' },
                    { Icon: Zap,         label:'Consult in 15 mins', color:'#F59E0B' },
                    { Icon: Lock,        label:'Secure & Private', color:'#2563EB' },
                    { Icon: HeartPulse,  label:'Multi-system Care', color:'#DC2626' },
                  ].map(({ Icon, label, color }) => (
                    <div key={label} style={{ display:'flex', alignItems:'center', gap:7, fontSize:12.5, fontWeight:500, color:'var(--text-secondary)' }}>
                      <Icon size={17} color={color} /> {label}
                    </div>
                  ))}
                </div>
              </div>
              <div className="ph-hero-art"><HeroArt /></div>
            </section>

            {/* Consult banner */}
            <section className="ph-banner" style={{ background:'linear-gradient(120deg,#0A7B6C,#12A58F)', borderRadius:16, padding:'18px 24px', marginBottom:16, display:'flex', alignItems:'center', gap:18, boxShadow:'0 10px 26px rgba(10,123,108,.25)' }}>
              <div style={{ width:54, height:54, borderRadius:14, background:'rgba(255,255,255,.2)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <Video size={26} color="#fff" />
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:19, fontWeight:700, color:'#fff', marginBottom:2 }}>Consult a Doctor Online</div>
                <div style={{ fontSize:13, color:'rgba(255,255,255,.85)' }}>Talk to a verified doctor via video, audio or chat. Full refund if no response in 15 minutes.</div>
              </div>
              <button onClick={() => onNav('/ask')} style={{ padding:'11px 22px', borderRadius:12, background:'#fff', color:'#0A7B6C', border:'none', fontSize:14, fontWeight:700, cursor:'pointer', whiteSpace:'nowrap', display:'flex', alignItems:'center', gap:6 }}>
                Consult Now <ChevronRight size={16} />
              </button>
            </section>

            {/* Quick action tiles */}
            <section className="ph-tiles" style={{ marginBottom:24 }}>
              {ACTIONS.map(({ label, Icon, color, path }) => (
                <div key={label} className="ph-card ph-hover" onClick={() => onNav(path)} style={{ padding:'16px 8px', textAlign:'center' }}>
                  <div style={{ width:40, height:40, margin:'0 auto 8px', borderRadius:12, background:`${color}14`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <Icon size={21} color={color} />
                  </div>
                  <div style={{ fontSize:12.5, fontWeight:600, color:'var(--text-primary)' }}>{label}</div>
                </div>
              ))}
            </section>

            {/* Medical systems */}
            <section style={{ marginBottom:24 }}>
              <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', marginBottom:12 }}>
                <div>
                  <h2 style={{ fontSize:17, fontWeight:700, color:'var(--text-primary)' }}>Choose by Medical System</h2>
                  <p style={{ fontSize:12.5, color:'var(--text-secondary)', marginTop:2 }}>Explore care across modern and traditional systems of medicine.</p>
                </div>
                <button onClick={() => onNav('/doctors')} style={{ background:'none', border:'none', color:'var(--primary)', fontSize:13, fontWeight:600, cursor:'pointer', display:'flex', alignItems:'center', gap:4 }}>
                  View All Specialties <ChevronRight size={15} />
                </button>
              </div>
              <div className="ph-systems">
                {SYSTEMS.map(s => (
                  <div key={s.id} className="ph-hover" onClick={() => onNav('/doctors')} style={{ background:s.tint, border:'1px solid transparent', borderRadius:16, padding:'16px 10px', textAlign:'center' }}>
                    <div style={{ fontSize:30, marginBottom:6 }}>{s.icon}</div>
                    <div style={{ fontSize:13.5, fontWeight:700, color:s.color }}>{s.label}</div>
                    <div style={{ fontSize:11, color:'var(--text-secondary)', marginTop:2, lineHeight:1.3 }}>{s.sub}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* Popular specialities */}
            <section>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
                <h2 style={{ fontSize:17, fontWeight:700, color:'var(--text-primary)' }}>Popular Specialties</h2>
                <button onClick={() => onNav('/symptom')} style={{ background:'none', border:'none', color:'var(--primary)', fontSize:13, fontWeight:600, cursor:'pointer', display:'flex', alignItems:'center', gap:4 }}>
                  Find by symptom <ChevronRight size={15} />
                </button>
              </div>
              <div className="ph-pop">
                {POPULAR.map(({ label, Icon, color }) => (
                  <div key={label} className="ph-card ph-hover" onClick={() => onNav('/doctors')} style={{ padding:'14px 6px', textAlign:'center' }}>
                    <div style={{ width:38, height:38, margin:'0 auto 8px', borderRadius:'50%', background:`${color}14`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <Icon size={19} color={color} />
                    </div>
                    <div style={{ fontSize:12, fontWeight:600, color:'var(--text-primary)', lineHeight:1.25 }}>{label}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* ───────── Right rail ───────── */}
          <aside style={{ display:'flex', flexDirection:'column', gap:16, minWidth:0 }}>
            {/* Next appointment */}
            <div className="ph-card" style={{ padding:18 }}>
              <div onClick={() => onNav('/appointments')} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', cursor:'pointer', marginBottom:14 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:15, fontWeight:700, color:'var(--text-primary)' }}>
                  <Calendar size={18} color="var(--primary)" /> Your Next Appointment
                </div>
                <ChevronRight size={16} color="var(--text-muted)" />
              </div>
              {next ? (
                <>
                  <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:12 }}>
                    <Avatar name={next.doctor_name} />
                    <div style={{ minWidth:0 }}>
                      <div className="truncate" style={{ fontSize:15, fontWeight:700, color:'var(--text-primary)' }}>{next.doctor_name}</div>
                      <div className="truncate" style={{ fontSize:12.5, color:'var(--text-secondary)', textTransform:'capitalize' }}>{next.specialization || next.medical_system}</div>
                    </div>
                  </div>
                  <div style={{ display:'flex', justifyContent:'space-between', fontSize:12.5, color:'var(--text-secondary)', marginBottom:14 }}>
                    <span style={{ display:'flex', alignItems:'center', gap:5 }}><Clock size={14} /> {dateLabel(next.appt_date, next.appt_time)}</span>
                    <span style={{ display:'flex', alignItems:'center', gap:5, textTransform:'capitalize' }}>
                      {next.consult_type === 'video' ? <Video size={14} /> : <Phone size={14} />} {next.consult_type} Consult
                    </span>
                  </div>
                  <div style={{ display:'flex', gap:8 }}>
                    <button onClick={() => onNav('/appointments')} style={{ flex:1, padding:'10px', borderRadius:10, background:'var(--primary)', color:'#fff', border:'none', fontSize:13, fontWeight:700, cursor:'pointer' }}>Join Consultation</button>
                    <button onClick={() => onNav('/appointments')} style={{ padding:'10px 14px', borderRadius:10, background:'#fff', color:'var(--primary)', border:'1px solid var(--primary-mid)', fontSize:13, fontWeight:600, cursor:'pointer' }}>Reschedule</button>
                  </div>
                </>
              ) : (
                <div style={{ textAlign:'center', padding:'10px 0 4px' }}>
                  <div style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:12 }}>You have no upcoming appointments.</div>
                  <button onClick={() => onNav('/doctors')} style={{ padding:'10px 18px', borderRadius:10, background:'var(--primary)', color:'#fff', border:'none', fontSize:13, fontWeight:700, cursor:'pointer' }}>Book an appointment</button>
                </div>
              )}
            </div>

            {/* Health at a glance */}
            <div className="ph-card" style={{ padding:18 }}>
              <div style={{ fontSize:15, fontWeight:700, color:'var(--text-primary)', marginBottom:12 }}>Health at a Glance</div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8 }}>
                {GLANCE.map(({ label, value, Icon, bg, color, path }) => (
                  <div key={label} className="ph-hover" onClick={() => onNav(path)} style={{ background:bg, borderRadius:12, padding:'12px 4px', textAlign:'center' }}>
                    <Icon size={18} color={color} />
                    <div style={{ fontSize:11, color:'var(--text-secondary)', margin:'4px 0 2px' }}>{label}</div>
                    <div style={{ fontSize:22, fontWeight:800, color, fontFamily:'var(--font-display)' }}>{value ?? '—'}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Veda AI */}
            <div className="ph-hover" onClick={() => onNav('/veda')} style={{ borderRadius:16, padding:18, background:'linear-gradient(135deg,#EFE9FE,#E4ECFE)', border:'1px solid #DCD3F8', display:'flex', alignItems:'center', gap:12 }}>
              <div style={{ flex:1 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:17, fontWeight:800, color:'#4C1D95', marginBottom:4 }}>
                  <Bot size={20} /> Ask Veda AI
                </div>
                <div style={{ fontSize:12.5, fontWeight:600, color:'#4C1D95', marginBottom:2 }}>Your 24×7 health assistant</div>
                <div style={{ fontSize:12, color:'#5B5675', marginBottom:12 }}>Get symptom guidance, doctor recommendations and more.</div>
                <span style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10, background:'#fff', border:'1px solid #CFC3F5', color:'#5B21B6', fontSize:13, fontWeight:700 }}>
                  Ask Veda AI <ChevronRight size={14} />
                </span>
              </div>
              <div style={{ width:70, height:70, borderRadius:20, background:'#fff', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 6px 16px rgba(124,58,237,.2)', flexShrink:0 }}>
                <Bot size={38} color="#7C3AED" />
              </div>
            </div>

            {/* Family / records */}
            <div className="ph-card ph-hover" onClick={() => onNav('/history')} style={{ padding:18, display:'flex', alignItems:'center', gap:12, background:'linear-gradient(135deg,#fff,#E9F6EE)' }}>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:15, fontWeight:700, color:'var(--text-primary)', marginBottom:4 }}>Your Health Story</div>
                <div style={{ fontSize:12.5, color:'var(--text-secondary)', marginBottom:12 }}>View your medical history, past consultations and records in one place.</div>
                <span style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10, background:'#fff', border:'1px solid #BFE3CB', color:'#15803D', fontSize:13, fontWeight:700 }}>
                  <FileText size={14} /> Medical History
                </span>
              </div>
              <Users size={44} color="#16A34A" style={{ flexShrink:0, opacity:.85 }} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
