import { useQuery } from '@tanstack/react-query';
import {
  Video, Phone, MessageCircle, CalendarPlus, FileText, ChevronRight, ChevronLeft, Bot, Pill, FolderOpen, Stethoscope,
  Users, Plus, Clock, CreditCard, ShieldCheck, Sparkles, Baby, HeartPulse, Heart, Bone, Ear, Brain, ArrowRight, Calendar, MapPin, Mic,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../store';
import { api, ActAs } from '../api';
import StockPhoto, { PEXELS } from '../components/StockPhoto';
import DoctorPhoto from '../components/DoctorPhoto';
import { payForAppointment } from '../utils/checkout';
import {
  CARE_CSS, CareTopBar, SYSTEMS, MODES, ymdOf, time12, dayLabel, nextSlotLabel, inr, initialsOf, savedCity,
} from '../components/care/CareKit';

const SPECIALTIES = [
  { label: 'General Physician', Icon: Stethoscope, color: '#2563EB' },
  { label: 'Pediatrics',        Icon: Baby,        color: '#F59E0B' },
  { label: 'Cardiology',        Icon: HeartPulse,  color: '#DC2626' },
  { label: 'Dermatology',       Icon: Sparkles,    color: '#EA580C' },
  { label: 'Gynecology',        Icon: Heart,       color: '#DB2777' },
  { label: 'Orthopedics',       Icon: Bone,        color: '#64748B' },
  { label: 'ENT',               Icon: Ear,         color: '#D97706' },
  { label: 'Psychiatry',        Icon: Brain,       color: '#7C3AED' },
];

const CSS = `
.ph-checkin{width:100%;display:flex;align-items:center;gap:12px;text-align:left;border:1px solid #DDD3FF;background:linear-gradient(120deg,#F5F1FF,#fff);border-radius:18px;padding:14px 16px;margin-bottom:14px;cursor:pointer;font-family:inherit}
.ph-checkin b{display:block;font-size:14.5px;color:var(--cx-ink)}.ph-checkin small{font-size:12.5px;color:var(--cx-muted)}.ph-checkin>span:nth-child(2){flex:1}
.ph-ci-ic{width:42px;height:42px;border-radius:14px;background:var(--cx-pri);color:#fff;display:grid;place-items:center;flex-shrink:0}
.ph-ci-go{background:var(--cx-grad);color:#fff;font-weight:800;font-size:13px;border-radius:11px;padding:9px 14px;flex-shrink:0}
.ph-voice{margin-bottom:14px}.ph-voice button{width:100%;display:flex;align-items:center;gap:12px;text-align:left;border:1.5px dashed #C9BEFF;background:#fff;border-radius:16px;padding:11px 14px;cursor:pointer;font-family:inherit;color:var(--cx-pri)}
.ph-voice b{display:block;font-size:14px;color:var(--cx-ink)}.ph-voice small{font-size:12px;color:var(--cx-muted)}

.ph-grid{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:20px;align-items:start}
.ph-main,.ph-rail{display:flex;flex-direction:column;gap:20px;min-width:0}
.ph-hero{position:relative;overflow:hidden;border-radius:22px;background:var(--cx-grad);color:#fff;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);min-height:250px;box-shadow:0 22px 44px rgba(79,70,229,.24)}
.ph-hero:before{content:'';position:absolute;width:380px;height:380px;border-radius:50%;left:-120px;bottom:-220px;background:radial-gradient(circle,rgba(255,255,255,.16),transparent 70%)}
.ph-hero-text{position:relative;padding:28px 30px;display:flex;flex-direction:column;justify-content:center;min-width:0}
.ph-tag{display:inline-flex;align-self:flex-start;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.25);font-size:12px;font-weight:750;margin-bottom:12px}
.ph-hero h1{font-size:clamp(22px,2.5vw,30px);line-height:1.18;font-weight:850;letter-spacing:-.03em;margin:0 0 8px;color:#fff}
.ph-hero p{font-size:14.5px;color:#E7E1FF;margin:0 0 18px;line-height:1.55;max-width:440px}
.ph-hero-cta{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.ph-hero .cx-btn.glass{background:rgba(255,255,255,.14);color:#fff;border-color:rgba(255,255,255,.3)}
.ph-online{display:flex;align-items:center;gap:10px;margin-top:18px;font-size:12.5px;color:#EDE9FE;font-weight:600}
.ph-online-faces{display:flex}
.ph-online-faces>*{margin-left:-8px;border:2px solid #fff;border-radius:50%}
.ph-online-faces>*:first-child{margin-left:0}
.ph-hero-photo{position:relative;min-height:100%}
.ph-hero-photo:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#5B3BEA 0%,rgba(91,59,234,0) 38%)}
.ph-appt-pill{position:absolute;z-index:2;right:16px;bottom:16px;left:16px;max-width:300px;margin-left:auto;background:#fff;color:var(--cx-ink);border-radius:16px;padding:11px 13px;display:flex;gap:11px;align-items:center;box-shadow:0 16px 34px rgba(20,14,70,.28)}
.ph-appt-pill b{display:block;font-size:13.5px}
.ph-appt-pill small{display:block;font-size:12px;color:var(--cx-muted)}
.ph-actions{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
.ph-act{display:flex;flex-direction:column;align-items:center;gap:9px;padding:16px 8px;border-radius:16px;border:1px solid var(--cx-line);background:#fff;cursor:pointer;transition:transform .15s,box-shadow .15s,border-color .15s;text-align:center}
.ph-act:hover{transform:translateY(-2px);box-shadow:0 14px 26px rgba(91,59,234,.12);border-color:#D6CCFF}
.ph-act span{width:46px;height:46px;border-radius:14px;display:grid;place-items:center}
.ph-act b{font-size:13px;font-weight:750}
.ph-act small{font-size:11.5px;color:var(--cx-muted);margin-top:-5px}
.ph-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.ph-stat{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:16px;background:var(--cx-soft);cursor:pointer;border:1px solid transparent}
.ph-stat:hover{border-color:#D6CCFF;background:#fff}
.ph-stat>span{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;flex-shrink:0}
.ph-stat b{display:block;font-size:22px;font-weight:850;line-height:1.1}
.ph-stat small{display:block;font-size:12.5px;color:var(--cx-muted)}
.ph-systems{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.ph-sys{border-radius:16px;padding:14px 8px;text-align:center;cursor:pointer;border:1px solid transparent;transition:transform .15s,border-color .15s}
.ph-sys:hover{transform:translateY(-2px);border-color:currentColor}
.ph-sys-ico{width:46px;height:46px;border-radius:14px;background:#fff;display:grid;place-items:center;margin:0 auto 8px;box-shadow:0 6px 14px rgba(20,24,70,.06)}
.ph-sys b{display:block;font-size:13px;font-weight:800}
.ph-sys small{display:block;font-size:11px;color:var(--cx-muted);margin-top:2px;line-height:1.3}
.ph-spec{display:flex;flex-wrap:wrap;gap:8px}
.ph-spec button{display:inline-flex;align-items:center;gap:8px;padding:8px 13px 8px 8px;border-radius:999px;border:1px solid var(--cx-line);background:#fff;cursor:pointer;font-size:13px;font-weight:650;color:var(--cx-ink)}
.ph-spec button:hover{border-color:#CFC4FF;background:#FBFAFF}
.ph-spec button span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center}
.ph-docs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.ph-doc{border:1px solid var(--cx-line);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px;cursor:pointer;transition:transform .15s,box-shadow .15s;background:#fff;min-width:0}
.ph-doc:hover{transform:translateY(-2px);box-shadow:0 14px 26px rgba(28,32,80,.08)}
.ph-doc-top{display:flex;gap:11px;align-items:center;min-width:0}
.ph-doc-top>div{min-width:0}
.ph-doc b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-doc small{display:block;font-size:12px;color:var(--cx-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-doc-meta{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--cx-ink2);min-width:0}
.ph-doc-meta span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-doc-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:auto;padding-top:10px;border-top:1px dashed var(--cx-line)}
.ph-month{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-radius:12px;background:var(--cx-soft);font-size:13.5px;font-weight:750;margin-bottom:10px}
.ph-month button{background:none;border:0;cursor:pointer;color:var(--cx-ink2);padding:2px;display:grid;place-items:center}
.ph-month button:disabled{opacity:.3;cursor:default}
.ph-ap{display:flex;align-items:center;gap:12px;padding:10px;border-radius:14px;border:1px solid var(--cx-line);margin-bottom:9px;cursor:pointer;background:#fff}
.ph-ap:last-child{margin-bottom:0}
.ph-ap.first{background:linear-gradient(120deg,#F3EFFF,#EEF2FF);border-color:#DCD3FF}
.ph-ap:hover{border-color:#CFC4FF}
.ph-ap-date{width:50px;flex-shrink:0;border-radius:12px;background:#fff;border:1px solid var(--cx-line);text-align:center;padding:6px 0}
.ph-ap.first .ph-ap-date{background:var(--cx-pri);border-color:var(--cx-pri);color:#fff}
.ph-ap-date small{display:block;font-size:10.5px;font-weight:700;text-transform:uppercase;opacity:.75}
.ph-ap-date b{display:block;font-size:19px;font-weight:850;line-height:1.1}
.ph-ap-text{flex:1;min-width:0}
.ph-ap-text b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-ap-text small{display:block;font-size:12px;color:var(--cx-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-veda{border-radius:18px;padding:18px;background:linear-gradient(140deg,#141B3D,#3B2A8C);color:#fff;display:flex;gap:14px;align-items:center;cursor:pointer;box-shadow:0 16px 34px rgba(20,27,61,.2)}
.ph-veda-ico{width:56px;height:56px;border-radius:17px;background:linear-gradient(135deg,#8B5CF6,#6366F1);display:grid;place-items:center;flex-shrink:0;box-shadow:0 10px 22px rgba(139,92,246,.45)}
.ph-veda b{display:block;font-size:16px}
.ph-veda small{display:block;font-size:12.5px;color:#CFC6F5;line-height:1.5;margin:3px 0 10px}
.ph-veda-prompts{display:flex;flex-wrap:wrap;gap:6px}
.ph-veda-prompts span{font-size:11.5px;padding:5px 9px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18)}
.ph-fam{display:flex;flex-direction:column;gap:8px}
.ph-fam-row{display:flex;align-items:center;gap:11px;padding:9px;border-radius:13px;border:1px solid var(--cx-line);background:#fff}
.ph-fam-row.on{border-color:#CFC4FF;background:#FBFAFF}
.ph-fam-av{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;flex-shrink:0}
.ph-fam-row div{flex:1;min-width:0}
.ph-fam-row b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-fam-row small{display:block;font-size:12px;color:var(--cx-muted)}
@media(max-width:1180px){.ph-grid{grid-template-columns:1fr}.ph-rail{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.ph-systems{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:820px){.ph-hero{grid-template-columns:1fr}.ph-hero-photo{min-height:190px;order:-1}.ph-hero-photo:after{background:linear-gradient(0deg,#5B3BEA 0%,rgba(91,59,234,0) 55%)}.ph-hero-text{padding:20px 20px 22px}.ph-actions{grid-template-columns:repeat(3,minmax(0,1fr))}.ph-docs{grid-template-columns:1fr}.ph-rail{grid-template-columns:1fr}}
@media(max-width:560px){.ph-actions{grid-template-columns:repeat(2,minmax(0,1fr))}.ph-actions>:last-child{grid-column:1/-1}.ph-stats{grid-template-columns:1fr}.ph-systems{grid-template-columns:repeat(2,minmax(0,1fr))}.ph-hero-cta .cx-btn{flex:1 1 100%}.ph-appt-pill{display:none}}
`;

const startOf = (a: any) => new Date(`${ymdOf(a.appt_date)}T${String(a.appt_time || '00:00').slice(0, 5)}:00+05:30`).getTime();

export default function PatientHome({ onNav, onVideo, onChat, onBook, onViewProfile }: {
  onNav: (path: string, state?: any) => void;
  onVideo?: (appointmentId: string, doctorName?: string) => void;
  onChat?: (appointmentId: string, doctorName?: string) => void;
  onBook?: (doctorId: string) => void;
  onViewProfile?: (doctorId: string) => void;
}) {
  const { user } = useAuth();
  const act = ActAs.get();
  const city = savedCity();
  const [monthOffset, setMonthOffset] = useState<number | null>(null);

  const { data: checkins } = useQuery({ queryKey: ['checkins-pending'], queryFn: async () => (await api.get('/patients/me/checkins')).data.data, retry: false, staleTime: 60000 });
  const pendingCheckin = (checkins?.items || []).find((c: any) => c.status === 'sent');
  const { data: appts } = useQuery({
    queryKey: ['patient-appointments-home'],
    queryFn: async () => ((await api.get('/patients/me/appointments')).data.data || []) as any[],
  });
  const { data: rxCount } = useQuery({
    queryKey: ['patient-rx-count'],
    queryFn: async () => { const { data } = await api.get('/prescriptions'); const l = data?.data ?? data ?? []; return Array.isArray(l) ? l.length : 0; },
  });
  const { data: recCount } = useQuery({
    queryKey: ['patient-records-count'],
    queryFn: async () => { const { data } = await api.get('/patients/me/records'); const l = data?.data ?? data ?? []; return Array.isArray(l) ? l.length : 0; },
  });
  const { data: online } = useQuery({
    queryKey: ['doctors-online-home'],
    queryFn: async () => ((await api.get('/doctors/online')).data.data || []) as any[],
    staleTime: 60_000, retry: false,
  });
  const { data: recommended } = useQuery({
    queryKey: ['home-recommended', city],
    queryFn: async () => {
      const get = async (params: any) => ((await api.get('/doctors', { params: { limit: 3, sort: 'rating', ...params } })).data.data || []) as any[];
      const near = city ? await get({ city }) : [];
      return { near: near.length > 0, list: near.length ? near : await get({}) };
    },
    staleTime: 120_000,
  });
  const { data: family } = useQuery({
    queryKey: ['family-home'],
    queryFn: async () => (await api.get('/family')).data.data,
    retry: false,
  });

  const now = Date.now();
  const upcoming = (appts || [])
    .filter(a => ['pending_payment', 'booked', 'confirmed', 'ongoing'].includes(a.status) && (a.status === 'ongoing' || startOf(a) > now - 60 * 60000))
    .sort((a, b) => startOf(a) - startOf(b));
  const next = upcoming[0];
  const consultations = (appts || []).filter(a => a.status === 'completed').length;

  // The one thing the patient should do next.
  const nextAction = (() => {
    if (!next) return null;
    const mins = Math.round((startOf(next) - now) / 60000);
    if (next.status === 'pending_payment') return { kind: 'pay' as const, mins };
    if (next.status === 'ongoing' || (next.status === 'confirmed' && mins <= 15)) return { kind: 'join' as const, mins };
    return { kind: next.status === 'booked' ? 'awaiting' as const : 'upcoming' as const, mins };
  })();

  const join = (a: any) => {
    if (a.consult_type === 'video' && onVideo) onVideo(a.id, a.doctor_name);
    else if (onChat) onChat(a.id, a.doctor_name);
    else onNav('/appointments');
  };
  const pay = async (a: any) => {
    const r = await payForAppointment(a.id);
    if (r.outcome === 'paid') window.location.reload();
    else if (r.outcome === 'failed') alert(r.message);
  };

  // Month strip for the upcoming list — opens on the month of the next appointment.
  const nowYm = new Date().getFullYear() * 12 + new Date().getMonth();
  const nextYm = next ? (+ymdOf(next.appt_date).slice(0, 4)) * 12 + (+ymdOf(next.appt_date).slice(5, 7) - 1) : nowYm;
  const offset = monthOffset ?? Math.max(0, nextYm - nowYm);
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + offset);
  const monthKey = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}`;
  const monthAppts = upcoming.filter(a => ymdOf(a.appt_date).startsWith(monthKey));
  const lastMonthKey = upcoming.length ? ymdOf(upcoming[upcoming.length - 1].appt_date).slice(0, 7) : monthKey;

  const first = (act?.name || user?.full_name || '').split(' ')[0];
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const ACTIONS = [
    { label: 'Video',       sub: 'Face to face', Icon: Video,         color: '#7C3AED', go: () => onNav('/doctors', { mode: 'video' }) },
    { label: 'Audio',       sub: 'Phone call',   Icon: Phone,         color: '#2563EB', go: () => onNav('/doctors', { mode: 'phone' }) },
    { label: 'Chat',        sub: 'Ask by text',  Icon: MessageCircle, color: '#0A7B6C', go: () => onNav('/ask') },
    { label: 'Appointment', sub: 'Pick a slot',  Icon: CalendarPlus,  color: '#EA580C', go: () => onNav('/doctors') },
    { label: 'Reports',     sub: 'Upload & view',Icon: FileText,      color: '#0369A1', go: () => onNav('/records') },
  ];

  const hero = (() => {
    if (next && nextAction?.kind === 'join') return {
      tag: <><Clock size={13} /> {nextAction.mins > 0 ? `Starts in ${nextAction.mins} min` : 'Happening now'}</>,
      title: `Your consultation with ${next.doctor_name} is ready`,
      text: `${MODES[next.consult_type]?.label || 'Consultation'} at ${time12(next.appt_time)}. Find a quiet spot with a good connection.`,
      cta: <button className="cx-btn white lg" onClick={() => join(next)}>{next.consult_type === 'video' ? <Video size={18} /> : <MessageCircle size={18} />} Join consultation</button>,
    };
    if (next && nextAction?.kind === 'pay') return {
      tag: <><CreditCard size={13} /> Payment pending</>,
      title: `Complete payment to confirm your slot with ${next.doctor_name}`,
      text: `${dayLabel(ymdOf(next.appt_date))} at ${time12(next.appt_time)}. Unpaid slots are released after 15 minutes.`,
      cta: <button className="cx-btn white lg" onClick={() => pay(next)}><CreditCard size={18} /> Pay {inr(next.amount_paise)}</button>,
    };
    if (next) return {
      tag: <><Calendar size={13} /> {nextAction?.kind === 'awaiting' ? 'Awaiting doctor confirmation' : 'Confirmed'}</>,
      title: `Next: ${next.doctor_name}, ${dayLabel(ymdOf(next.appt_date)).toLowerCase() === 'today' ? 'today' : dayLabel(ymdOf(next.appt_date))} at ${time12(next.appt_time)}`,
      text: next.has_assessment ? 'Your doctor has your pre-consultation details. You can add reports any time before the call.' : 'Tell your doctor about your problem before the call — it takes 2 minutes and makes the consultation better.',
      cta: <>
        <button className="cx-btn white lg" onClick={() => onNav('/appointments')}>{next.has_assessment ? 'View appointment' : 'Fill pre-consultation form'} <ArrowRight size={17} /></button>
        <button className="cx-btn glass" onClick={() => onNav('/records')}><FileText size={16} /> Add reports</button>
      </>,
    };
    return {
      tag: <><ShieldCheck size={13} /> Verified doctors · 6 systems of medicine</>,
      title: 'No need to visit a hospital. Get your consultation online.',
      text: 'Video, audio, chat or in-person — with a response in 15 minutes, or your money back.',
      cta: <>
        <button className="cx-btn white lg" onClick={() => onNav('/doctors')}><Stethoscope size={18} /> Consult a doctor</button>
        <button className="cx-btn glass" onClick={() => onNav('/symptom')}>Check symptoms</button>
      </>,
    };
  })();

  return (
    <div className="cx">
      <style>{CARE_CSS + CSS}</style>
      <CareTopBar onNav={onNav} greeting={`${greet}, ${first}`} title="Welcome back" />

      <div className="cx-wrap ph-grid">
        <div className="ph-main">
          {pendingCheckin && (
            <button className="ph-checkin" onClick={() => onNav('/checkins')}>
              <span className="ph-ci-ic"><HeartPulse size={20} /></span>
              <span><b>How are you feeling since seeing {pendingCheckin.doctor_name}?</b><small>A 30-second check-in. Your doctor is told if anything needs attention.</small></span>
              <span className="ph-ci-go">Answer</span>
            </button>
          )}
          <div className="ph-voice">
            <button onClick={() => window.dispatchEvent(new CustomEvent('open-voice-search'))}><Mic size={18} /><span><b>Find a doctor by voice</b><small>Say it in Hindi, English or your language — “2 din se bukhar, aaj video par”</small></span></button>
          </div>
          {/* Next action */}
          <section className="ph-hero">
            <div className="ph-hero-text">
              <span className="ph-tag">{hero.tag}</span>
              <h1>{hero.title}</h1>
              <p>{hero.text}</p>
              <div className="ph-hero-cta">{hero.cta}</div>
              {!next && (online?.length || 0) > 0 && (
                <div className="ph-online">
                  <div className="ph-online-faces">{online!.slice(0, 3).map(d => <DoctorPhoto key={d.id} item={{ doctor_name: d.full_name }} size={28} round />)}</div>
                  {online!.length} doctor{online!.length === 1 ? ' is' : 's are'} online now
                  <button className="cx-link" style={{ color: '#fff' }} onClick={() => onNav('/online')}>See who <ChevronRight size={14} /></button>
                </div>
              )}
            </div>
            <StockPhoto src={PEXELS.careTeam} w={900} alt="Doctors and nurses at Deemona Doctors" className="ph-hero-photo" position="center 30%">
              {next && (
                <div className="ph-appt-pill">
                  <DoctorPhoto item={next} size={40} round />
                  <div style={{ minWidth: 0 }}><b>{next.doctor_name}</b><small>{dayLabel(ymdOf(next.appt_date))} · {time12(next.appt_time)} · {MODES[next.consult_type]?.short}</small></div>
                </div>
              )}
            </StockPhoto>
          </section>

          {/* Quick actions */}
          <section className="ph-actions" aria-label="Quick actions">
            {ACTIONS.map(({ label, sub, Icon, color, go }) => (
              <div key={label} className="ph-act" role="button" tabIndex={0} onClick={go} onKeyDown={e => e.key === 'Enter' && go()}>
                <span style={{ background: `${color}14`, color }}><Icon size={22} /></span>
                <b>{label}</b><small>{sub}</small>
              </div>
            ))}
          </section>

          {/* Health dashboard */}
          <section className="cx-card cx-pad">
            <div className="cx-head">
              <div><div className="cx-kicker">Health dashboard</div><h2 className="cx-h2">Your health at a glance</h2></div>
              <button className="cx-link" onClick={() => onNav('/timeline')}>Health timeline <ChevronRight size={15} /></button>
            </div>
            <div className="ph-stats">
              {[
                { label: 'Prescriptions', value: rxCount, Icon: Pill, bg: '#EFEBFF', color: '#5B3BEA', path: '/prescriptions' },
                { label: 'Reports & records', value: recCount, Icon: FolderOpen, bg: '#E7F8F0', color: '#0E9F6E', path: '/records' },
                { label: 'Consultations', value: appts ? consultations : undefined, Icon: Stethoscope, bg: '#EAF1FF', color: '#2563EB', path: '/appointments' },
              ].map(s => (
                <div key={s.label} className="ph-stat" onClick={() => onNav(s.path)}>
                  <span style={{ background: s.bg, color: s.color }}><s.Icon size={20} /></span>
                  <div><b>{s.value ?? '—'}</b><small>{s.label}</small></div>
                </div>
              ))}
            </div>
          </section>

          {/* Medical systems */}
          <section className="cx-card cx-pad">
            <div className="cx-head">
              <div><div className="cx-kicker">Six systems of medicine</div><h2 className="cx-h2">Choose how you'd like to be treated</h2></div>
              <button className="cx-link" onClick={() => onNav('/doctors')}>All doctors <ChevronRight size={15} /></button>
            </div>
            <div className="ph-systems">
              {Object.entries(SYSTEMS).map(([id, s]) => (
                <div key={id} className="ph-sys" style={{ background: s.tint, color: s.color }} onClick={() => onNav('/doctors', { system: id })}>
                  <div className="ph-sys-ico"><s.Icon size={22} /></div><b>{s.label}</b><small>{s.sub}</small>
                </div>
              ))}
            </div>
          </section>

          {/* Popular specialities */}
          <section className="cx-card cx-pad">
            <div className="cx-head">
              <div><div className="cx-kicker">Most consulted</div><h2 className="cx-h2">Popular specialities</h2></div>
              <button className="cx-link" onClick={() => onNav('/symptom')}>Search by symptom <ChevronRight size={15} /></button>
            </div>
            <div className="ph-spec">
              {SPECIALTIES.map(({ label, Icon, color }) => (
                <button key={label} onClick={() => onNav('/doctors', { specialty: label })}>
                  <span style={{ background: `${color}14`, color }}><Icon size={15} /></span>{label}
                </button>
              ))}
            </div>
          </section>

          {/* Recommended doctors */}
          <section className="cx-card cx-pad">
            <div className="cx-head">
              <div><div className="cx-kicker">{recommended?.near ? `Near ${city}` : 'Top rated'}</div><h2 className="cx-h2">{recommended?.near ? 'Doctors near you' : 'Recommended doctors'}</h2></div>
              <button className="cx-link" onClick={() => onNav('/doctors', recommended?.near ? { city } : undefined)}>View all <ChevronRight size={15} /></button>
            </div>
            {!recommended ? <div className="ph-docs">{[0, 1, 2].map(i => <div key={i} className="cx-skel" style={{ height: 150 }} />)}</div>
              : recommended.list.length === 0 ? <div className="cx-empty">Doctors will appear here soon.</div>
              : <div className="ph-docs">
                  {recommended.list.map((d: any) => (
                    <div key={d.id} className="ph-doc" onClick={() => onViewProfile ? onViewProfile(d.id) : onNav('/doctors')}>
                      <div className="ph-doc-top">
                        <DoctorPhoto item={{ doctor_name: d.full_name, doctor_avatar: d.avatar_url }} size={48} round />
                        <div><b>{d.full_name}</b><small>{d.specialization || SYSTEMS[d.medical_system]?.label} · {d.experience_years || 0} yrs</small></div>
                      </div>
                      <div className="ph-doc-meta"><MapPin size={13} color="#8A90AB" /><span>{d.city || 'Online'}</span>{Number(d.avg_rating) > 0 && <span style={{ marginLeft: 'auto', fontWeight: 750 }}>★ {Number(d.avg_rating).toFixed(1)}</span>}</div>
                      {d.next_slot && <div className="ph-doc-meta" style={{ color: '#0E9F6E', fontWeight: 700 }}><Clock size={13} /><span>{nextSlotLabel(d.next_slot)}</span></div>}
                      <div className="ph-doc-foot">
                        <span style={{ fontWeight: 850, fontSize: 15 }}>{d.min_fee ? inr(d.min_fee) : ''}</span>
                        <button className="cx-btn pri sm" onClick={e => { e.stopPropagation(); onBook ? onBook(d.id) : onNav('/doctors'); }}>Book</button>
                      </div>
                    </div>
                  ))}
                </div>}
          </section>
        </div>

        {/* Right rail */}
        <aside className="ph-rail">
          <section className="cx-card cx-pad">
            <div className="cx-head" style={{ marginBottom: 10 }}>
              <h2 className="cx-h2">Upcoming appointments</h2>
              <button className="cx-link" onClick={() => onNav('/appointments')}>View all <ChevronRight size={15} /></button>
            </div>
            <div className="ph-month">
              <button onClick={() => setMonthOffset(offset - 1)} disabled={offset <= 0} aria-label="Previous month"><ChevronLeft size={16} /></button>
              {base.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
              <button onClick={() => setMonthOffset(offset + 1)} disabled={monthKey >= lastMonthKey} aria-label="Next month"><ChevronRight size={16} /></button>
            </div>
            {!appts ? [0, 1].map(i => <div key={i} className="cx-skel" style={{ height: 62, marginBottom: 9 }} />)
              : monthAppts.length === 0 ? (
                <div className="cx-empty" style={{ padding: '18px 8px' }}>
                  <Calendar size={26} color="#B4A6F5" style={{ marginBottom: 8 }} /><br />
                  {upcoming.length ? 'Nothing this month.' : 'No upcoming appointments.'}
                  <div style={{ marginTop: 12 }}><button className="cx-btn pri sm" onClick={() => onNav('/doctors')}><Plus size={14} /> Book a consultation</button></div>
                </div>
              ) : monthAppts.slice(0, 4).map(a => {
                const d = new Date(`${ymdOf(a.appt_date)}T00:00:00Z`);
                const isNext = a.id === next?.id;
                return (
                  <div key={a.id} className={`ph-ap ${isNext ? 'first' : ''}`} onClick={() => (isNext && nextAction?.kind === 'join') ? join(a) : onNav('/appointments')}>
                    <div className="ph-ap-date"><small>{d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })}</small><b>{d.getUTCDate()}</b></div>
                    <div className="ph-ap-text">
                      <b>{a.doctor_name}</b>
                      <small>{time12(a.appt_time)} · {MODES[a.consult_type]?.short || a.consult_type}</small>
                      <small style={{ color: a.status === 'pending_payment' ? '#D97706' : a.status === 'booked' ? '#6E7491' : '#0E9F6E', fontWeight: 700 }}>
                        {a.status === 'pending_payment' ? 'Payment pending' : a.status === 'booked' ? 'Awaiting confirmation' : a.status === 'ongoing' ? 'In progress' : 'Confirmed'}
                      </small>
                    </div>
                    {isNext && nextAction?.kind === 'join' ? <span className="cx-chip ok">Join</span> : <ChevronRight size={16} color="#A3A8C3" />}
                  </div>
                );
              })}
          </section>

          <section className="ph-veda" onClick={() => onNav('/veda')} role="button">
            <div className="ph-veda-ico"><Bot size={28} /></div>
            <div style={{ minWidth: 0 }}>
              <b>Veda AI health assistant</b>
              <small>Describe how you feel. Veda explains what may be going on, what to watch for, and finds the right doctor.</small>
              <div className="ph-veda-prompts"><span>“Fever since 2 days”</span><span>“Which doctor for acne?”</span></div>
            </div>
          </section>

          <section className="cx-card cx-pad">
            <div className="cx-head" style={{ marginBottom: 10 }}>
              <div><div className="cx-kicker">Family care</div><h2 className="cx-h2">Your family</h2></div>
              <button className="cx-link" onClick={() => onNav('/family')}>Manage <ChevronRight size={15} /></button>
            </div>
            <div className="ph-fam">
              {family?.me && (
                <div className={`ph-fam-row ${!act ? 'on' : ''}`}>
                  <span className="ph-fam-av" style={{ background: '#EFEBFF', color: '#5B3BEA' }}>{initialsOf(family.me.full_name)}</span>
                  <div><b>{family.me.full_name}</b><small>You{!act ? ' · booking for you' : ''}</small></div>
                  {act && <button className="cx-btn sm" onClick={() => { ActAs.set(null); window.location.reload(); }}>Switch</button>}
                </div>
              )}
              {(family?.members || []).map((m: any, i: number) => {
                const on = act?.id === m.user_id;
                const tones = [['#E7F8F0', '#0E9F6E'], ['#FFF4E0', '#D97706'], ['#EAF1FF', '#2563EB'], ['#FFE9EE', '#E11D48']][i % 4];
                return (
                  <div key={m.user_id} className={`ph-fam-row ${on ? 'on' : ''}`}>
                    <span className="ph-fam-av" style={{ background: tones[0], color: tones[1] }}>{initialsOf(m.full_name)}</span>
                    <div><b>{m.full_name}</b><small style={{ textTransform: 'none' }}>{m.relation ? m.relation[0].toUpperCase() + m.relation.slice(1) : 'Family'}{m.age != null ? ` · ${m.age} yrs` : ''}{on ? ' · booking for them' : ''}</small></div>
                    {!on && !m.consent_needed && <button className="cx-btn sm" onClick={() => { ActAs.set({ id: m.user_id, name: m.full_name }); window.location.reload(); }}>Switch</button>}
                  </div>
                );
              })}
              {family && (family.members || []).length < (family.max_members || 4) && (
                <button className="cx-btn soft block" onClick={() => onNav('/family')}><Users size={16} /> Add a family member</button>
              )}
              {!family && <div className="cx-empty" style={{ padding: 10 }}>Book and keep records for up to 4 family members.<div style={{ marginTop: 10 }}><button className="cx-btn soft sm" onClick={() => onNav('/family')}><Users size={14} /> Set up family</button></div></div>}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
