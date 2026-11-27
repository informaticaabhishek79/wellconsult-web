import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search, Bell, HelpCircle, MapPin, ChevronDown, ChevronRight, ShieldCheck, Zap, Lock, HeartPulse,
  Video, MessageCircle, Phone, CalendarPlus, RefreshCw, UploadCloud, Calendar, Stethoscope,
  Bot, Baby, Heart, Bone, Ear, Brain, Sparkles, Pill, FolderOpen, Clock, CheckCircle2,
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
.ph-bg{background:radial-gradient(circle at 1px 1px,rgba(37,99,235,.10) 1.2px,transparent 1.5px) 0 0/26px 26px, linear-gradient(180deg,#F1F6FF 0%,#FFFFFF 70%)}
.ph-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:28px;align-items:center}
.ph-collage{display:grid;grid-template-columns:1.15fr 1fr;grid-template-rows:1fr 1fr;gap:14px;height:440px}
.ph-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.ph-two{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:20px;align-items:start}
.ph-systems{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.ph-pop{display:grid;grid-template-columns:repeat(8,1fr);gap:10px}
.ph-tiles{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
.ph-card{background:#fff;border:1px solid #E6ECF5;border-radius:20px;box-shadow:0 2px 10px rgba(30,64,120,.06)}
.ph-hover{transition:transform .15s ease, box-shadow .15s ease, border-color .15s ease;cursor:pointer}
.ph-hover:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(10,123,108,.14);border-color:var(--primary-mid)}
.ph-btn{display:inline-flex;align-items:center;gap:8px;padding:13px 20px;border-radius:14px;font-size:14.5px;font-weight:700;cursor:pointer;border:1px solid #E1E8F3;background:#fff;color:#0F1F4B;transition:transform .15s ease, box-shadow .15s ease}
.ph-btn:hover{transform:translateY(-1px);box-shadow:0 8px 18px rgba(30,64,120,.12)}
.ph-btn.pri{background:linear-gradient(135deg,#0A7B6C,#12A58F);color:#fff;border:none;box-shadow:0 10px 22px rgba(10,123,108,.3)}
@media (max-width:1100px){.ph-hero{grid-template-columns:1fr}.ph-two{grid-template-columns:1fr}.ph-stats{grid-template-columns:repeat(2,1fr)}.ph-tiles{grid-template-columns:repeat(3,1fr)}.ph-pop{grid-template-columns:repeat(4,1fr)}}
@media (max-width:820px){.ph-float{display:none!important}.ph-city{display:none!important}.ph-collage{height:340px}}
@media (max-width:560px){.ph-collage{height:280px;gap:8px}.ph-systems{grid-template-columns:repeat(2,1fr)}.ph-tiles{grid-template-columns:repeat(2,1fr)}.ph-pop{grid-template-columns:repeat(2,1fr)}.ph-stats{gap:8px}}
`;

function Avatar({ name, size = 56 }: { name?: string; size?: number }) {
  const initials = name?.replace(/^Dr\.?\s*/i, '').split(' ').map(w => w[0]).slice(0, 2).join('') || 'D';
  return (
    <div style={{ width:size, height:size, borderRadius:'50%', background:'linear-gradient(135deg,#0A7B6C,#52B0A0)', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:size*0.34, flexShrink:0 }}>
      {initials}
    </div>
  );
}

/* Illustrated people (no photos needed) */
type PersonProps = { skin:string; hair:string; coat:string; shirt?:string; long?:boolean; steth?:boolean; bg?:string; x?:number; y?:number; w?:number; h?:number };
function Person({ skin, hair, coat, shirt = '#fff', long, steth, x, y, w, h }: PersonProps) {
  return (
    <svg viewBox="0 0 200 240" x={x} y={y} width={w} height={h} overflow="visible">
      {long && <path d="M58 98C48 150 56 176 78 180L84 110Z M142 98C152 150 144 176 122 180L116 110Z" fill={hair} />}
      <path d="M8 240C8 172 56 152 100 152S192 172 192 240Z" fill={coat} />
      <path d="M78 152L100 196L122 152Z" fill={shirt} />
      <rect x="87" y="120" width="26" height="40" rx="10" fill={skin} />
      <ellipse cx="100" cy="92" rx="36" ry="42" fill={skin} />
      {long
        ? <path d="M62 92C54 36 146 36 138 92C134 68 120 56 100 56S66 68 62 92Z" fill={hair} />
        : <path d="M64 88C60 44 140 44 136 88C130 66 118 60 100 60S70 66 64 88Z" fill={hair} />}
      <circle cx="86" cy="96" r="3.2" fill="#2B2623" /><circle cx="114" cy="96" r="3.2" fill="#2B2623" />
      <path d="M88 112C95 120 105 120 112 112" fill="none" stroke="#9B4A3A" strokeWidth="3" strokeLinecap="round" />
      {steth && <><path d="M76 154C66 196 134 196 124 154" fill="none" stroke="#33433F" strokeWidth="4" strokeLinecap="round" /><circle cx="100" cy="198" r="8" fill="#C9D3D8" stroke="#33433F" strokeWidth="3" /></>}
    </svg>
  );
}

function Tile({ children, bg, label, style }: { children: any; bg: string; label: string; style?: any }) {
  return (
    <div style={{ position:'relative', borderRadius:22, overflow:'hidden', background:bg, boxShadow:'0 10px 28px rgba(30,64,120,.14)', minHeight:150, ...style }}>
      {children}
      <div style={{ position:'absolute', left:12, top:12, display:'flex', alignItems:'center', gap:6, fontSize:12, fontWeight:700, color:'#fff', background:'rgba(15,31,75,.55)', backdropFilter:'blur(4px)', padding:'5px 10px', borderRadius:999 }}>
        <Heart size={13} fill="#fff" /> {label}
      </div>
    </div>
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

  return (
    <div className="ph-bg" style={{ minHeight:'100vh', fontFamily:'var(--font-body)' }}>
      <style>{CSS}</style>

      {/* Top bar */}
      <header style={{ position:'sticky', top:0, zIndex:20, background:'rgba(255,255,255,.85)', backdropFilter:'blur(10px)', borderBottom:'1px solid #E6ECF5', padding:'12px 28px', display:'flex', alignItems:'center', gap:14 }}>
        <div style={{ position:'relative', flex:1, maxWidth:620 }}>
          <Search size={17} color="var(--text-muted)" style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)' }} />
          <input
            placeholder="Search doctors, specialities, symptoms, or health topics..."
            value={search}
            onChange={e => { setSearch(e.target.value); if (e.target.value) onNav('/doctors'); }}
            onFocus={() => onNav('/doctors')}
            style={{ width:'100%', padding:'11px 16px 11px 42px', borderRadius:14, border:'1px solid #E1E8F3', fontSize:14, outline:'none', background:'#fff' }}
          />
        </div>
        <div style={{ flex:1 }} />
        <div className="ph-city ph-card" style={{ display:'flex', alignItems:'center', gap:6, padding:'9px 14px', fontSize:13, fontWeight:500, color:'var(--text-primary)', borderRadius:14 }}>
          <MapPin size={15} color="var(--primary)" /> New Delhi <ChevronDown size={14} color="var(--text-muted)" />
        </div>
        <button aria-label="Notifications" style={{ width:40, height:40, borderRadius:14, border:'1px solid #E1E8F3', background:'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
          <Bell size={18} color="var(--text-secondary)" />
        </button>
        <button aria-label="Help" onClick={() => onNav('/ask')} style={{ width:40, height:40, borderRadius:14, border:'1px solid #E1E8F3', background:'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
          <HelpCircle size={18} color="var(--text-secondary)" />
        </button>
        <div onClick={() => onNav('/profile')} style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer', paddingLeft:6 }}>
          <div style={{ width:36, height:36, borderRadius:'50%', background:'var(--primary)', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:13 }}>{initials}</div>
          <span className="ph-city" style={{ fontSize:14, fontWeight:600, color:'var(--text-primary)' }}>{firstName}</span>
          <ChevronDown size={14} color="var(--text-muted)" />
        </div>
      </header>

      <div style={{ maxWidth:1240, margin:'0 auto', padding:'28px 28px 48px' }}>

        {/* ───────── Hero ───────── */}
        <section className="ph-hero" style={{ marginBottom:28 }}>
          <div style={{ minWidth:0 }}>
            <div style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'8px 14px', borderRadius:999, background:'#fff', border:'1px solid #E1E8F3', fontSize:13, fontWeight:700, color:'#1D4ED8', marginBottom:22 }}>
              <HeartPulse size={15} color="#DC2626" /> Your health &amp; care
            </div>
            <h1 style={{ fontFamily:'var(--font-display)', fontSize:'clamp(34px,4.6vw,56px)', lineHeight:1.05, fontWeight:800, color:'#0F1F4B', letterSpacing:'-0.02em', marginBottom:16 }}>
              {greeting},<br/>{firstName}.<br/>
              <span style={{ background:'linear-gradient(90deg,#0A7B6C,#12A58F)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Care is a tap away.</span>
            </h1>
            <p style={{ fontSize:16, lineHeight:1.6, color:'var(--text-secondary)', maxWidth:470, marginBottom:24 }}>
              Talk to verified doctors across six systems of medicine by chat, voice or video — and get a response in 15 minutes, or a full refund.
            </p>
            <div style={{ display:'flex', flexWrap:'wrap', gap:12, marginBottom:22 }}>
              <button className="ph-btn pri" onClick={() => onNav('/ask')}><Video size={18} /> Consult a doctor</button>
              <button className="ph-btn" onClick={() => onNav('/doctors')}><CalendarPlus size={18} color="#2563EB" /> Book appointment</button>
              <button className="ph-btn" onClick={() => onNav('/records')}><UploadCloud size={18} color="#7C3AED" /> Upload reports</button>
            </div>
            <div style={{ display:'flex', flexWrap:'wrap', gap:'10px 22px' }}>
              {[
                { Icon: ShieldCheck, label:'Verified Doctors', color:'#16A34A' },
                { Icon: Zap,         label:'Consult in 15 mins', color:'#F59E0B' },
                { Icon: Lock,        label:'Secure & Private', color:'#2563EB' },
              ].map(({ Icon, label, color }) => (
                <div key={label} style={{ display:'flex', alignItems:'center', gap:7, fontSize:13, fontWeight:600, color:'var(--text-secondary)' }}>
                  <Icon size={17} color={color} /> {label}
                </div>
              ))}
            </div>
          </div>

          {/* Collage of people */}
          <div style={{ position:'relative' }}>
            <div className="ph-collage">
              <Tile bg="linear-gradient(160deg,#F7B267 0%,#F4845F 55%,#C65D7B 100%)" label="Care that listens" style={{ gridRow:'1 / span 2' }}>
                <svg viewBox="0 0 300 440" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
                  <circle cx="220" cy="90" r="70" fill="rgba(255,255,255,.22)" /><circle cx="60" cy="200" r="50" fill="rgba(255,255,255,.14)" />
                  <Person x={20} y={120} w={260} h={312} skin="#E8B48C" hair="#2B1B17" coat="#FFFFFF" shirt="#0A7B6C" long steth />
                </svg>
              </Tile>
              <Tile bg="linear-gradient(160deg,#7BD389 0%,#2FA66A 100%)" label="Healthy together">
                <svg viewBox="0 0 300 200" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
                  <circle cx="240" cy="40" r="46" fill="rgba(255,255,255,.2)" />
                  <Person x={10} y={50} w={120} h={144} skin="#C98E65" hair="#1E1E1E" coat="#2563EB" shirt="#DBEAFE" />
                  <Person x={86} y={34} w={130} h={156} skin="#F0C3A0" hair="#6B3F2A" coat="#F59E0B" shirt="#FEF3C7" long />
                  <Person x={178} y={96} w={84} h={100} skin="#E3AC82" hair="#2B1B17" coat="#EA580C" shirt="#FFEDD5" />
                </svg>
              </Tile>
              <Tile bg="linear-gradient(160deg,#8EC5FC 0%,#4F8EF7 100%)" label="Trusted doctors">
                <svg viewBox="0 0 300 200" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
                  <circle cx="70" cy="50" r="46" fill="rgba(255,255,255,.22)" />
                  <Person x={60} y={20} w={190} h={228} skin="#D9A57E" hair="#8A8F94" coat="#FFFFFF" shirt="#2563EB" steth />
                </svg>
              </Tile>
            </div>

            {/* floating status badge */}
            <div style={{ position:'absolute', top:-14, right:8, display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:999, background:'#fff', boxShadow:'0 8px 20px rgba(30,64,120,.15)', fontSize:13, fontWeight:700, color: next ? '#0A7B6C' : '#DC2626' }}>
              <CheckCircle2 size={15} /> {next ? `${upcoming.length} upcoming` : 'All caught up'}
            </div>
            {/* floating next-appointment card */}
            <div onClick={() => onNav('/appointments')} className="ph-hover ph-float" style={{ position:'absolute', left:-18, bottom:30, maxWidth:260, display:'flex', alignItems:'center', gap:12, padding:'12px 16px', borderRadius:18, background:'#fff', boxShadow:'0 14px 34px rgba(30,64,120,.18)' }}>
              <div style={{ width:44, height:44, borderRadius:12, background:'#E6F4F1', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <Calendar size={22} color="#0A7B6C" />
              </div>
              <div style={{ minWidth:0 }}>
                <div style={{ fontSize:14, fontWeight:800, color:'#0F1F4B' }}>{next ? 'Next appointment' : 'No appointments yet'}</div>
                <div className="truncate" style={{ fontSize:12, color:'var(--text-secondary)' }}>
                  {next ? `${next.doctor_name} · ${dateLabel(next.appt_date, next.appt_time)}` : 'Book a consultation in minutes'}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── Stats ───────── */}
        <section className="ph-stats" style={{ marginBottom:24 }}>
          {[
            { label:'Upcoming', value: appts ? upcoming.length : undefined, Icon: Calendar,    bg:'#E6F4F1', color:'#0A7B6C', path:'/appointments' },
            { label:'Prescriptions', value: rxCount,  Icon: Pill,        bg:'#E8F0FE', color:'#2563EB', path:'/prescriptions' },
            { label:'Medical records', value: recCount, Icon: FolderOpen,  bg:'#F3EBFE', color:'#7C3AED', path:'/records' },
            { label:'Consultations', value: total,    Icon: Stethoscope, bg:'#FDEBEC', color:'#DC2626', path:'/appointments' },
          ].map(({ label, value, Icon, bg, color, path }) => (
            <div key={label} className="ph-card ph-hover" onClick={() => onNav(path)} style={{ padding:'16px 18px', display:'flex', alignItems:'center', gap:14 }}>
              <div style={{ width:48, height:48, borderRadius:14, background:bg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <Icon size={22} color={color} />
              </div>
              <div>
                <div style={{ fontSize:24, fontWeight:800, color:'#0F1F4B', fontFamily:'var(--font-display)', lineHeight:1.1 }}>{value ?? '—'}</div>
                <div style={{ fontSize:13, color:'var(--text-secondary)', fontWeight:500 }}>{label}</div>
              </div>
            </div>
          ))}
        </section>

        {/* ───────── Quick actions ───────── */}
        <section className="ph-tiles" style={{ marginBottom:24 }}>
          {ACTIONS.map(({ label, Icon, color, path }) => (
            <div key={label} className="ph-card ph-hover" onClick={() => onNav(path)} style={{ padding:'16px 8px', textAlign:'center' }}>
              <div style={{ width:42, height:42, margin:'0 auto 8px', borderRadius:13, background:`${color}14`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                <Icon size={21} color={color} />
              </div>
              <div style={{ fontSize:12.5, fontWeight:700, color:'#0F1F4B' }}>{label}</div>
            </div>
          ))}
        </section>

        {/* ───────── Systems + reminders ───────── */}
        <section className="ph-two" style={{ marginBottom:24 }}>
          <div className="ph-card" style={{ padding:22 }}>
            <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', marginBottom:14 }}>
              <div>
                <h2 style={{ fontSize:18, fontWeight:800, color:'#0F1F4B' }}>Choose by medical system</h2>
                <p style={{ fontSize:12.5, color:'var(--text-secondary)', marginTop:2 }}>Modern and traditional care, all in one place.</p>
              </div>
              <button onClick={() => onNav('/doctors')} style={{ background:'none', border:'none', color:'var(--primary)', fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:4 }}>
                View all <ChevronRight size={15} />
              </button>
            </div>
            <div className="ph-systems">
              {SYSTEMS.map(s => (
                <div key={s.id} className="ph-hover" onClick={() => onNav('/doctors')} style={{ background:s.tint, borderRadius:16, padding:'16px 10px', textAlign:'center', border:'1px solid transparent' }}>
                  <div style={{ fontSize:30, marginBottom:6 }}>{s.icon}</div>
                  <div style={{ fontSize:13.5, fontWeight:800, color:s.color }}>{s.label}</div>
                  <div style={{ fontSize:11, color:'var(--text-secondary)', marginTop:2, lineHeight:1.3 }}>{s.sub}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display:'flex', flexDirection:'column', gap:20, minWidth:0 }}>
            <div className="ph-card" style={{ padding:22 }}>
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:14 }}>
                <div style={{ width:34, height:34, borderRadius:10, background:'#E8F0FE', display:'flex', alignItems:'center', justifyContent:'center' }}><Calendar size={18} color="#2563EB" /></div>
                <h2 style={{ fontSize:18, fontWeight:800, color:'#0F1F4B' }}>Your care reminders</h2>
              </div>
              {upcoming.length === 0 ? (
                <div style={{ textAlign:'center', padding:'8px 0 2px' }}>
                  <div style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:12 }}>You have no upcoming appointments.</div>
                  <button className="ph-btn pri" onClick={() => onNav('/doctors')} style={{ padding:'10px 18px', fontSize:13 }}>Book an appointment</button>
                </div>
              ) : upcoming.slice(0, 3).map(a => (
                <div key={a.id} onClick={() => onNav('/appointments')} className="ph-hover" style={{ display:'flex', alignItems:'center', gap:12, padding:12, borderRadius:14, border:'1px solid #E6ECF5', background:'#FAFCFF', marginBottom:10 }}>
                  <Avatar name={a.doctor_name} size={42} />
                  <div style={{ flex:1, minWidth:0 }}>
                    <div className="truncate" style={{ fontSize:14, fontWeight:700, color:'#0F1F4B' }}>{a.doctor_name}</div>
                    <div className="truncate" style={{ fontSize:12, color:'var(--text-secondary)', textTransform:'capitalize' }}>{dateLabel(a.appt_date, a.appt_time)} · {a.consult_type}</div>
                  </div>
                  <span style={{ padding:'4px 10px', borderRadius:999, background:'#DBEAFE', color:'#1D4ED8', fontSize:11, fontWeight:700, textTransform:'capitalize' }}>{a.status}</span>
                </div>
              ))}
            </div>

            <div className="ph-hover" onClick={() => onNav('/veda')} style={{ borderRadius:20, padding:20, background:'linear-gradient(135deg,#EFE9FE,#E4ECFE)', border:'1px solid #DCD3F8', display:'flex', alignItems:'center', gap:14 }}>
              <div style={{ flex:1 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:17, fontWeight:800, color:'#4C1D95', marginBottom:4 }}><Bot size={20} /> Ask Veda AI</div>
                <div style={{ fontSize:12.5, color:'#5B5675', marginBottom:12 }}>Your 24×7 health assistant — symptom guidance and doctor recommendations.</div>
                <span style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:12, background:'#fff', border:'1px solid #CFC3F5', color:'#5B21B6', fontSize:13, fontWeight:700 }}>Ask Veda AI <ChevronRight size={14} /></span>
              </div>
              <div style={{ width:64, height:64, borderRadius:18, background:'#fff', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 6px 16px rgba(124,58,237,.2)', flexShrink:0 }}><Bot size={34} color="#7C3AED" /></div>
            </div>
          </div>
        </section>

        {/* ───────── Popular specialities ───────── */}
        <section>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
            <h2 style={{ fontSize:18, fontWeight:800, color:'#0F1F4B' }}>Popular specialties</h2>
            <button onClick={() => onNav('/symptom')} style={{ background:'none', border:'none', color:'var(--primary)', fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:4 }}>
              Find by symptom <ChevronRight size={15} />
            </button>
          </div>
          <div className="ph-pop">
            {POPULAR.map(({ label, Icon, color }) => (
              <div key={label} className="ph-card ph-hover" onClick={() => onNav('/doctors')} style={{ padding:'14px 6px', textAlign:'center' }}>
                <div style={{ width:40, height:40, margin:'0 auto 8px', borderRadius:'50%', background:`${color}14`, display:'flex', alignItems:'center', justifyContent:'center' }}><Icon size={19} color={color} /></div>
                <div style={{ fontSize:12, fontWeight:700, color:'#0F1F4B', lineHeight:1.25 }}>{label}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
