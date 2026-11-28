import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search, Bell, HelpCircle, MapPin, ChevronDown, ChevronRight, ShieldCheck, Zap, Lock, HeartPulse,
  Video, MessageCircle, Phone, CalendarPlus, RefreshCw, UploadCloud, Calendar, Stethoscope,
  Bot, Baby, Heart, Bone, Ear, Brain, Sparkles, Pill, FolderOpen, CheckCircle2, ArrowRight, Star,
} from 'lucide-react';
import { useAuth } from '../store';
import { api } from '../api';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';
import DoctorPhoto from '../components/DoctorPhoto';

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
.ph-page{min-height:100vh;background:linear-gradient(180deg,#F6F3FF 0%,#FBFAFF 340px,#fff 100%);font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#1B1446}
.ph-page *{box-sizing:border-box}
.ph-top{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.86);backdrop-filter:blur(12px);border-bottom:1px solid #ECE8F7;padding:12px 28px;display:flex;align-items:center;gap:12px}
.ph-search{position:relative;flex:1;min-width:0;max-width:620px;display:flex;align-items:center;gap:9px;border:1.5px solid #E6E1F4;background:#fff;border-radius:14px;padding:0 14px;color:#8A87A8}
.ph-search:focus-within{border-color:#8B5CF6;box-shadow:0 0 0 4px rgba(139,92,246,.12)}
.ph-search input{flex:1;min-width:0;border:0;outline:none;background:transparent;font:14px Inter,ui-sans-serif,system-ui;color:#1B1446;padding:11px 0}
.ph-spacer{flex:1}
.ph-city{display:flex;align-items:center;gap:6px;padding:9px 14px;font-size:13px;font-weight:600;border:1px solid #ECE8F7;background:#fff;border-radius:14px;color:#1B1446}
.ph-city svg:first-child{color:#7C3AED}
.ph-icon{width:40px;height:40px;border-radius:13px;border:1px solid #ECE8F7;background:#fff;cursor:pointer;display:grid;place-items:center;color:#5B5880;flex-shrink:0}
.ph-icon:hover{color:#5B21B6;border-color:#CDBDF8}
.ph-me{display:flex;align-items:center;gap:9px;cursor:pointer;padding-left:4px;color:#8A87A8}
.ph-me span{width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#7C3AED,#4F46E5);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px}
.ph-me b{font-size:14px;color:#1B1446}
.ph-wrap{max-width:1240px;margin:0 auto;padding:24px 28px 48px;display:flex;flex-direction:column;gap:20px}
.ph-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;align-items:center;border-radius:30px;padding:34px;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 24px 50px rgba(79,70,229,.25);position:relative;overflow:hidden}
.ph-hero:before{content:"";position:absolute;width:420px;height:420px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.14),transparent 70%);left:-140px;bottom:-200px}
.ph-hero-text{position:relative;min-width:0}
.ph-eyebrow{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.22);font-size:12.5px;font-weight:700;color:#F1EDFF;margin-bottom:18px}
.ph-hero h1{font-size:clamp(32px,4.2vw,52px);line-height:1.06;font-weight:850;letter-spacing:-.03em;margin:0 0 14px;color:#fff;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.ph-hero h1 em{font-style:normal;background:linear-gradient(90deg,#FDE68A,#FBCFE8);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.ph-hero p{font-size:15.5px;line-height:1.6;color:#E4DDFF;max-width:470px;margin:0 0 22px}
.ph-cta{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:20px}
.ph-btn{display:inline-flex;align-items:center;gap:8px;padding:12px 18px;border-radius:14px;font:800 14px Inter,ui-sans-serif,system-ui;cursor:pointer;border:1px solid #E4DFF3;background:#fff;color:#1B1446;transition:transform .15s,box-shadow .15s}
.ph-btn:hover{transform:translateY(-1px)}
.ph-btn.white{background:#fff;color:#5B21B6;border:0;box-shadow:0 10px 24px rgba(20,14,70,.22)}
.ph-btn.glass{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.3)}
.ph-btn.glass:hover{background:rgba(255,255,255,.22)}
.ph-btn.pri{background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;border:0;box-shadow:0 8px 18px rgba(91,59,234,.28)}
.ph-btn.sm{padding:10px 16px;font-size:13px}
.ph-trust{display:flex;flex-wrap:wrap;gap:10px 20px}
.ph-trust span{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:#EDE9FE}
.ph-art{position:relative;min-width:0}
.ph-collage{display:grid;grid-template-columns:1.15fr 1fr;grid-template-rows:1fr 1fr;gap:12px;height:420px}
.ph-ph{border-radius:22px;overflow:hidden;box-shadow:0 14px 30px rgba(20,14,70,.25);border:3px solid rgba(255,255,255,.25)}
.ph-ph.big{grid-row:1 / span 2}
.ph-ph:after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(0deg,rgba(27,20,70,.55),rgba(27,20,70,0) 50%)}
.ph-ph-label{position:absolute;z-index:2;left:14px;bottom:12px;font-size:13px;font-weight:800;color:#fff;letter-spacing:-.1px}
.ph-ph.big .ph-ph-label{top:14px;bottom:auto}
.ph-ph.big:after{background:linear-gradient(180deg,rgba(27,20,70,.5),rgba(27,20,70,0) 40%)}
.ph-badge{position:absolute;z-index:3;top:-12px;right:10px;display:flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;background:#fff;box-shadow:0 10px 22px rgba(20,14,70,.22);font-size:13px;font-weight:800;color:#DC2626}
.ph-badge.ok{color:#16A34A}
.ph-float{position:absolute;z-index:3;left:-14px;bottom:26px;max-width:270px;display:flex;align-items:center;gap:12px;padding:12px 15px;border-radius:18px;background:#fff;box-shadow:0 16px 36px rgba(20,14,70,.28);cursor:pointer;color:#1B1446;transition:transform .15s}
.ph-float:hover{transform:translateY(-2px)}
.ph-float>span{width:44px;height:44px;border-radius:13px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;flex-shrink:0}
.ph-float>div{min-width:0}
.ph-float b{display:block;font-size:14px}
.ph-float small{display:block;font-size:12px;color:#6B6890;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-card{background:#fff;border:1px solid #ECE8F7;border-radius:22px;box-shadow:0 8px 24px rgba(40,30,110,.05)}
.ph-pad{padding:22px}
.ph-hover{transition:transform .15s,box-shadow .15s,border-color .15s;cursor:pointer}
.ph-hover:hover{transform:translateY(-2px);box-shadow:0 14px 28px rgba(91,59,234,.13);border-color:#D6CBFA}
.ph-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.ph-stat{padding:16px 18px;display:flex;align-items:center;gap:14px}
.ph-stat>span{width:48px;height:48px;border-radius:15px;display:grid;place-items:center;flex-shrink:0}
.ph-stat>div{flex:1;min-width:0}
.ph-stat b{display:block;font-size:25px;font-weight:850;letter-spacing:-.5px;line-height:1.1}
.ph-stat small{display:block;font-size:13px;color:#6B6890;font-weight:500}
.ph-stat-go{color:#C4BCE0;flex-shrink:0}
.ph-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}
.ph-kicker{display:flex;align-items:center;gap:5px;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.ph-kicker.light{color:#FDE68A}
.ph-page h2{font-size:19px;font-weight:850;margin:3px 0 0;letter-spacing:-.3px;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.ph-head p{font-size:12.5px;color:#6B6890;margin:3px 0 0}
.ph-link{background:none;border:0;color:#6D28D9;font:700 13px Inter,ui-sans-serif,system-ui;cursor:pointer;display:flex;align-items:center;gap:3px;white-space:nowrap;padding:4px 0}
.ph-actions{padding:20px 22px}
.ph-actions .ph-head{margin-bottom:14px}
.ph-tiles{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.ph-tile{padding:16px 8px;text-align:center;border:1px solid #F0ECFA;border-radius:18px;background:#FCFBFF}
.ph-tile span{width:46px;height:46px;margin:0 auto 9px;border-radius:15px;display:grid;place-items:center}
.ph-tile b{display:block;font-size:12.5px;font-weight:700}
.ph-two{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:20px;align-items:start}
.ph-systems{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.ph-sys{border-radius:18px;padding:16px 10px;text-align:center;border:1px solid transparent}
.ph-sys-ico{font-size:30px;margin-bottom:6px}
.ph-sys b{display:block;font-size:13.5px;font-weight:800}
.ph-sys small{display:block;font-size:11px;color:#6B6890;margin-top:2px;line-height:1.3}
.ph-side{display:flex;flex-direction:column;gap:20px;min-width:0}
.ph-empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:4px 0}
.ph-empty>span{width:46px;height:46px;border-radius:15px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center}
.ph-empty small{font-size:13px;color:#6B6890;margin-bottom:4px}
.ph-rem{display:flex;align-items:center;gap:12px;padding:11px;border-radius:16px;border:1px solid #F0ECFA;background:#FCFBFF;margin-bottom:10px}
.ph-rem:last-child{margin-bottom:0}
.ph-rem-text{flex:1;min-width:0}
.ph-rem b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-rem small{display:block;font-size:12px;color:#6B6890;text-transform:capitalize;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-rem em{font-style:normal;padding:4px 10px;border-radius:999px;background:#F3EEFF;color:#6D28D9;font-size:11px;font-weight:800;text-transform:capitalize;flex-shrink:0}
.ph-veda{border-radius:22px;padding:20px;background:linear-gradient(135deg,#1B1446,#3B2A8C);color:#fff;display:flex;align-items:center;gap:14px;border:1px solid transparent}
.ph-veda-text{flex:1;min-width:0}
.ph-veda-text b{display:flex;align-items:center;gap:8px;font-size:17px;margin-bottom:4px}
.ph-veda-text small{display:block;font-size:12.5px;color:#CFC6F5;margin-bottom:12px;line-height:1.5}
.ph-veda-text span{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:12px;background:#fff;color:#5B21B6;font-size:13px;font-weight:800}
.ph-veda-ico{width:64px;height:64px;border-radius:20px;background:linear-gradient(135deg,#8B5CF6,#6366F1);display:grid;place-items:center;box-shadow:0 10px 22px rgba(139,92,246,.4);flex-shrink:0}
.ph-pop{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:10px}
.ph-popi{padding:15px 6px;text-align:center;border:1px solid #F0ECFA;border-radius:18px;background:#FCFBFF}
.ph-popi span{width:44px;height:44px;margin:0 auto 8px;border-radius:50%;display:grid;place-items:center}
.ph-popi b{display:block;font-size:12px;font-weight:700;line-height:1.25}
.ph-promise{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#1B1446,#3B2A8C);color:#fff;box-shadow:0 18px 40px rgba(27,20,70,.22)}
.ph-promise-photo{min-height:240px}
.ph-promise-text{padding:30px 32px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
.ph-promise-text h2{color:#fff!important;font-size:24px!important;line-height:1.25;margin:8px 0 8px!important}
.ph-promise-text p{font-size:14px;color:#CFC6F5;margin:0 0 18px;line-height:1.6}
@media (max-width:1100px){.ph-hero{grid-template-columns:1fr}.ph-two{grid-template-columns:1fr}.ph-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.ph-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}.ph-pop{grid-template-columns:repeat(4,minmax(0,1fr))}.ph-collage{height:360px}.ph-float{left:10px}}
@media (max-width:820px){.ph-city,.ph-hide-sm,.ph-spacer{display:none!important}.ph-top{gap:8px}.ph-top{padding:10px 14px}.ph-wrap{padding:16px 14px 40px;gap:16px}.ph-promise{grid-template-columns:1fr}.ph-promise-photo{min-height:180px}}
@media (max-width:560px){.ph-hero{padding:22px 18px;border-radius:24px}.ph-collage{height:260px;gap:8px}.ph-ph{border-radius:16px}.ph-float{position:relative;left:auto;bottom:auto;margin-top:-30px;margin-left:10px;max-width:calc(100% - 20px)}.ph-cta .ph-btn{flex:1 1 100%;justify-content:center}.ph-systems{grid-template-columns:repeat(2,minmax(0,1fr))}.ph-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.ph-pop{grid-template-columns:repeat(2,minmax(0,1fr))}.ph-stats{gap:10px}.ph-stat{padding:13px;gap:10px}.ph-stat>span{width:40px;height:40px}.ph-stat b{font-size:20px}.ph-stat-go{display:none}.ph-pad,.ph-actions{padding:17px 15px}.ph-promise-text{padding:22px 18px}.ph-icon{width:36px;height:36px}}
`;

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
    <div className="ph-page">
      <style>{CSS}</style>

      {/* Top bar */}
      <header className="ph-top">
        <div className="ph-search">
          <Search size={17} />
          <input
            placeholder="Search doctors, specialities, symptoms, or health topics..."
            value={search}
            onChange={e => { setSearch(e.target.value); if (e.target.value) onNav('/doctors'); }}
            onFocus={() => onNav('/doctors')}
          />
        </div>
        <div className="ph-spacer" />
        <div className="ph-city"><MapPin size={15} /> New Delhi <ChevronDown size={14} /></div>
        <button className="ph-icon" aria-label="Notifications"><Bell size={18} /></button>
        <button className="ph-icon" aria-label="Help" onClick={() => onNav('/ask')}><HelpCircle size={18} /></button>
        <div className="ph-me" onClick={() => onNav('/profile')}>
          <span>{initials}</span>
          <b className="ph-hide-sm">{firstName}</b>
          <ChevronDown size={14} />
        </div>
      </header>

      <div className="ph-wrap">

        {/* ───────── Hero ───────── */}
        <section className="ph-hero">
          <div className="ph-hero-text">
            <span className="ph-eyebrow"><HeartPulse size={14} /> Your health &amp; care</span>
            <h1>{greeting}, {firstName}.<br/><em>Care is a tap away.</em></h1>
            <p>Talk to verified doctors across six systems of medicine by chat, voice or video — and get a response in 15 minutes, or a full refund.</p>
            <div className="ph-cta">
              <button className="ph-btn white" onClick={() => onNav('/ask')}><Video size={18} /> Consult a doctor</button>
              <button className="ph-btn glass" onClick={() => onNav('/doctors')}><CalendarPlus size={18} /> Book appointment</button>
              <button className="ph-btn glass" onClick={() => onNav('/records')}><UploadCloud size={18} /> Upload reports</button>
            </div>
            <div className="ph-trust">
              <span><ShieldCheck size={16} /> Verified Doctors</span>
              <span><Zap size={16} /> Consult in 15 mins</span>
              <span><Lock size={16} /> Secure &amp; Private</span>
            </div>
          </div>

          {/* Photo collage */}
          <div className="ph-art">
            <div className="ph-collage">
              <StockPhoto src={PHOTOS.doctor} w={700} alt="Friendly doctor" className="ph-ph big" position="center 20%">
                <span className="ph-ph-label">Care that listens</span>
              </StockPhoto>
              <StockPhoto src={PHOTOS.family} w={600} alt="Healthy family" className="ph-ph" position="center 35%">
                <span className="ph-ph-label">Healthy together</span>
              </StockPhoto>
              <StockPhoto src={PHOTOS.clinic} w={600} alt="Doctor with patient" className="ph-ph" position="center 30%">
                <span className="ph-ph-label">Trusted doctors</span>
              </StockPhoto>
            </div>

            {/* floating status badge */}
            <div className={`ph-badge ${next ? 'ok' : ''}`}><CheckCircle2 size={15} /> {next ? `${upcoming.length} upcoming` : 'All caught up'}</div>
            {/* floating next-appointment card */}
            <div onClick={() => onNav('/appointments')} className="ph-float">
              <span><Calendar size={21} /></span>
              <div>
                <b>{next ? 'Next appointment' : 'No appointments yet'}</b>
                <small>{next ? `${next.doctor_name} · ${dateLabel(next.appt_date, next.appt_time)}` : 'Book a consultation in minutes'}</small>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── Stats ───────── */}
        <section className="ph-stats">
          {[
            { label:'Upcoming', value: appts ? upcoming.length : undefined, Icon: Calendar,    bg:'#F3EEFF', color:'#7C3AED', path:'/appointments' },
            { label:'Prescriptions', value: rxCount,  Icon: Pill,        bg:'#EEF2FF', color:'#4F46E5', path:'/prescriptions' },
            { label:'Medical records', value: recCount, Icon: FolderOpen,  bg:'#ECFDF5', color:'#059669', path:'/records' },
            { label:'Consultations', value: total,    Icon: Stethoscope, bg:'#FEF2F2', color:'#DC2626', path:'/appointments' },
          ].map(({ label, value, Icon, bg, color, path }) => (
            <div key={label} className="ph-card ph-hover ph-stat" onClick={() => onNav(path)}>
              <span style={{ background:bg, color }}><Icon size={22} /></span>
              <div><b>{value ?? '—'}</b><small>{label}</small></div>
              <ArrowRight size={16} className="ph-stat-go" />
            </div>
          ))}
        </section>

        {/* ───────── Quick actions ───────── */}
        <section className="ph-card ph-actions">
          <div className="ph-head"><div><div className="ph-kicker">Quick actions</div><h2>How can we help today?</h2></div></div>
          <div className="ph-tiles">
            {ACTIONS.map(({ label, Icon, color, path }) => (
              <div key={label} className="ph-tile ph-hover" onClick={() => onNav(path)}>
                <span style={{ background:`${color}14`, color }}><Icon size={22} /></span>
                <b>{label}</b>
              </div>
            ))}
          </div>
        </section>

        {/* ───────── Systems + reminders ───────── */}
        <section className="ph-two">
          <div className="ph-card ph-pad">
            <div className="ph-head">
              <div><div className="ph-kicker">Six systems of medicine</div><h2>Choose by medical system</h2><p>Modern and traditional care, all in one place.</p></div>
              <button className="ph-link" onClick={() => onNav('/doctors')}>View all <ChevronRight size={15} /></button>
            </div>
            <div className="ph-systems">
              {SYSTEMS.map(s => (
                <div key={s.id} className="ph-sys ph-hover" onClick={() => onNav('/doctors')} style={{ background:s.tint }}>
                  <div className="ph-sys-ico">{s.icon}</div>
                  <b style={{ color:s.color }}>{s.label}</b>
                  <small>{s.sub}</small>
                </div>
              ))}
            </div>
          </div>

          <div className="ph-side">
            <div className="ph-card ph-pad">
              <div className="ph-head"><div><div className="ph-kicker">Coming up</div><h2>Your care reminders</h2></div></div>
              {upcoming.length === 0 ? (
                <div className="ph-empty">
                  <span><Calendar size={22} /></span>
                  <small>You have no upcoming appointments.</small>
                  <button className="ph-btn pri sm" onClick={() => onNav('/doctors')}>Book an appointment</button>
                </div>
              ) : upcoming.slice(0, 3).map(a => (
                <div key={a.id} onClick={() => onNav('/appointments')} className="ph-rem ph-hover">
                  <DoctorPhoto item={{ doctor_name: a.doctor_name, doctor_avatar: a.doctor_avatar }} size={44} round />
                  <div className="ph-rem-text">
                    <b>{a.doctor_name}</b>
                    <small>{dateLabel(a.appt_date, a.appt_time)} · {a.consult_type}</small>
                  </div>
                  <em>{a.status}</em>
                </div>
              ))}
            </div>

            <div className="ph-veda ph-hover" onClick={() => onNav('/veda')}>
              <div className="ph-veda-text">
                <b><Bot size={19} /> Ask Veda AI</b>
                <small>Your 24×7 health assistant — symptom guidance and doctor recommendations.</small>
                <span>Ask Veda AI <ChevronRight size={14} /></span>
              </div>
              <div className="ph-veda-ico"><Bot size={32} /></div>
            </div>
          </div>
        </section>

        {/* ───────── Popular specialities ───────── */}
        <section className="ph-card ph-pad">
          <div className="ph-head">
            <div><div className="ph-kicker">Most consulted</div><h2>Popular specialties</h2></div>
            <button className="ph-link" onClick={() => onNav('/symptom')}>Find by symptom <ChevronRight size={15} /></button>
          </div>
          <div className="ph-pop">
            {POPULAR.map(({ label, Icon, color }) => (
              <div key={label} className="ph-popi ph-hover" onClick={() => onNav('/doctors')}>
                <span style={{ background:`${color}14`, color }}><Icon size={20} /></span>
                <b>{label}</b>
              </div>
            ))}
          </div>
        </section>

        {/* ───────── Promise banner ───────── */}
        <section className="ph-promise">
          <StockPhoto src={PHOTOS.onboarding} w={800} alt="Doctor on a video consultation" className="ph-promise-photo" position="center 30%" />
          <div className="ph-promise-text">
            <div className="ph-kicker light"><Star size={12} /> The Deemona promise</div>
            <h2>A doctor responds in 15 minutes — or your money back.</h2>
            <p>Every doctor is verified. Every consultation is private. Your records stay with you.</p>
            <button className="ph-btn white" onClick={() => onNav('/online')}><Video size={17} /> See doctors online now</button>
          </div>
        </section>
      </div>
    </div>
  );
}
