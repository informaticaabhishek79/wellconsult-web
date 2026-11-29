import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard, Users, Stethoscope, CalendarCheck, CreditCard, Wallet, Gem, Bot, HeartPulse, LifeBuoy, Megaphone, FileText, Bell,
  ShieldCheck, Server, UserCog, Search, MessageSquare, ChevronDown, LogOut, Languages, Menu, X, Building2, AlertTriangle,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../store';
import { useLang } from '../i18n';
import Dashboard from './admin/Dashboard';
import SupportCentre from './admin/SupportCentre';
import Patients from './admin/Patients';
import { Doctors, Appointments, Payments, Settlements, Subscriptions } from './admin/Operations';
import { Veda, ClinicalQuality, Compliance, System } from './admin/Insights';
import { Marketing, Content, Notifications, Staff } from './admin/Growth';
import { Avatar, Pill } from './admin/ui';
import type { ModuleId, StaffMe, Nav } from './admin/types';

type Item = { id: ModuleId; label: string; Icon: any; title?: string };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: 'People', items: [
    { id: 'patients', label: 'Patients', Icon: Users, title: 'Patient Management' },
    { id: 'doctors', label: 'Doctors', Icon: Stethoscope, title: 'Doctor Management' },
    { id: 'staff', label: 'Staff & roles', Icon: UserCog, title: 'Staff & Roles' },
  ] },
  { title: 'Operations', items: [
    { id: 'appointments', label: 'Appointments', Icon: CalendarCheck, title: 'Appointment Operations' },
    { id: 'support', label: 'Support centre', Icon: LifeBuoy, title: 'Support Centre' },
    { id: 'clinical', label: 'Clinical quality', Icon: HeartPulse, title: 'Clinical Quality' },
    { id: 'veda', label: 'Veda AI', Icon: Bot, title: 'Veda AI Monitoring' },
  ] },
  { title: 'Finance', items: [
    { id: 'payments', label: 'Payments', Icon: CreditCard, title: 'Payment Management' },
    { id: 'settlements', label: 'Doctor settlements', Icon: Wallet, title: 'Doctor Settlements' },
    { id: 'subscriptions', label: 'Subscriptions', Icon: Gem, title: 'Subscription Management' },
  ] },
  { title: 'Growth', items: [
    { id: 'marketing', label: 'Marketing & referrals', Icon: Megaphone, title: 'Marketing & Referrals' },
    { id: 'content', label: 'Content', Icon: FileText, title: 'Content Management' },
    { id: 'notifications', label: 'Notifications', Icon: Bell, title: 'Notification Centre' },
  ] },
  { title: 'Governance', items: [
    { id: 'compliance', label: 'Compliance', Icon: ShieldCheck, title: 'Compliance Centre' },
    { id: 'system', label: 'System monitoring', Icon: Server, title: 'System Monitoring' },
  ] },
];
const TITLE: Record<string, string> = { dashboard: 'Executive Dashboard', ...Object.fromEntries(GROUPS.flatMap(g => g.items.map(i => [i.id, i.title || i.label]))) };

export default function AdminPage() {
  const { user, logout } = useAuth();
  const { lang, setLang } = useLang();
  const [mod, setMod] = useState<ModuleId>('dashboard');
  const [arg, setArg] = useState<any>(undefined);
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState('');
  const [qd, setQd] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const { data: me, error: meErr, isLoading } = useQuery<StaffMe>({ queryKey: ['adm-me'], retry: 1, queryFn: async () => (await api.get('/admin/console/me')).data.data });
  const can = (m: ModuleId) => !!me?.modules?.includes(m);
  const go = (m: ModuleId, a?: any) => { if (!can(m)) return; setMod(m); setArg(a); setMenuOpen(false); window.scrollTo?.(0, 0); };

  // Badges
  const { data: o } = useQuery({ queryKey: ['admin-overview'], enabled: can('doctors'), refetchInterval: 60_000, retry: false, queryFn: async () => (await api.get('/admin/overview')).data.data });
  const { data: tk } = useQuery({ queryKey: ['adm-tk-sum'], enabled: can('support'), refetchInterval: 60_000, retry: false, queryFn: async () => (await api.get('/support/admin/complaints', { params: { status: 'active' } })).data.data });
  const { data: bill } = useQuery({ queryKey: ['bill-summary'], enabled: can('payments'), refetchInterval: 60_000, retry: false, queryFn: async () => (await api.get('/billing/admin/summary')).data.data });
  const badge: Partial<Record<ModuleId, number>> = {
    doctors: o?.awaiting_review || 0, support: tk?.summary?.active || 0, payments: bill?.refunds_failed || 0,
  };
  const overdue = (tk?.summary?.ack_overdue || 0) + (tk?.summary?.resolve_overdue || 0);

  // Search: patients and/or doctors, depending on access
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const { data: pRes } = useQuery({ queryKey: ['adm-s-p', qd], enabled: !!qd && can('patients'), retry: false, queryFn: async () => (await api.get('/admin/console/patients', { params: { q: qd } })).data.data.patients as any[] });
  const { data: docs } = useQuery({ queryKey: ['admin-dash-doctors'], enabled: !!qd && can('doctors'), retry: false, staleTime: 120_000, queryFn: async () => (await api.get('/admin/doctors')).data.data as any[] });
  const dRes = useMemo(() => (docs || []).filter(d => `${d.full_name} ${d.email} ${d.city} ${d.specialization}`.toLowerCase().includes(qd.toLowerCase())).slice(0, 4), [docs, qd]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);
  const canSearch = can('patients') || can('doctors');

  const meNav: StaffMe = { ...(me as StaffMe), name: me?.name || user?.full_name };
  const nav: Nav = { can, go, me: meNav, arg };
  const groups = GROUPS.map(g => ({ ...g, items: g.items.filter(i => can(i.id)) })).filter(g => g.items.length);

  const page = () => {
    switch (mod) {
      case 'patients': return <Patients {...nav} />;
      case 'doctors': return <Doctors {...nav} />;
      case 'staff': return <Staff {...nav} />;
      case 'appointments': return <Appointments {...nav} />;
      case 'support': return <SupportCentre {...nav} />;
      case 'clinical': return <ClinicalQuality {...nav} />;
      case 'veda': return <Veda />;
      case 'payments': return <Payments />;
      case 'settlements': return <Settlements />;
      case 'subscriptions': return <Subscriptions />;
      case 'marketing': return <Marketing />;
      case 'content': return <Content {...nav} />;
      case 'notifications': return <Notifications />;
      case 'compliance': return <Compliance />;
      case 'system': return <System />;
      default: return <Dashboard {...nav} />;
    }
  };

  return (
    <div className="ad-shell">
      <style>{CSS}</style>
      {menuOpen && <div className="ad-scrim" onClick={() => setMenuOpen(false)} />}
      <aside className={`ad-side ${menuOpen ? 'open' : ''}`}>
        <div className="ad-brand">
          <div className="ad-logo"><i /><i /><b /></div>
          <span>Deemona<small>Doctors</small></span>
          <button className="ad-side-x" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="ad-work">
          <span><Building2 size={16} /></span>
          <div><b>Admin console</b><small>{me?.label || 'Staff'}</small></div>
          <ChevronDown size={15} />
        </div>
        <nav className="ad-nav">
          <button className={`ad-dash ${mod === 'dashboard' ? 'on' : ''}`} onClick={() => go('dashboard')}><LayoutDashboard size={17} /> Dashboard</button>
          {groups.map(g => (
            <div key={g.title}>
              <div className="ad-group">{g.title}</div>
              {g.items.map(it => (
                <button key={it.id} className={mod === it.id ? 'on' : ''} onClick={() => go(it.id)}>
                  <it.Icon size={17} /> {it.label}{!!badge[it.id] && <em>{badge[it.id]}</em>}
                </button>
              ))}
            </div>
          ))}
          <div className="ad-group">Other</div>
          <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}><Languages size={17} /> {lang === 'hi' ? 'English' : 'हिंदी'}</button>
          <button onClick={() => { if (window.confirm('Sign out of Deemona Doctors?')) logout(); }}><LogOut size={17} /> Sign out</button>
        </nav>
        <div className="ad-me">
          <span>{(user?.full_name || 'A').split(' ').map(w => w[0]).slice(0, 2).join('')}</span>
          <div><b>{user?.full_name || 'Admin'}</b><small>{me?.label || 'Staff'}</small></div>
        </div>
      </aside>

      <div className="ad-main">
        <header className="ad-top">
          <button className="ad-burger" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          {canSearch ? (
            <div className="ad-search">
              <Search size={16} />
              <input ref={searchRef} placeholder={can('patients') && can('doctors') ? 'Search patients or doctors…' : can('patients') ? 'Search patients…' : 'Search doctors…'} value={q}
                onChange={e => { setQ(e.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} onBlur={() => setTimeout(() => setSearchOpen(false), 150)} />
              <kbd>⌘</kbd><kbd>K</kbd>
              {searchOpen && qd && (
                <div className="ad-results">
                  {!(pRes?.length) && !dRes.length && <div className="ad-noresult">No matches for “{qd}”</div>}
                  {(pRes || []).slice(0, 4).map((p: any) => (
                    <button key={p.id} onMouseDown={() => { go('patients', p.id); setQ(''); }}>
                      <Avatar name={p.full_name} size={32} tone="#14B8A6" /><div><b>{p.full_name}</b><small>Patient · {p.email}</small></div><Pill v={p.is_active === false ? 'suspended' : 'active'} />
                    </button>
                  ))}
                  {dRes.map((d: any) => (
                    <button key={d.id} onMouseDown={() => { go('doctors', 'manage'); setQ(''); }}>
                      <Avatar name={d.full_name} size={32} tone="#F97316" /><div><b>{d.full_name}</b><small>Doctor · {[d.specialization || d.medical_system, d.city].filter(Boolean).join(' · ')}</small></div><Pill v={d.profile_status} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : <div className="ad-top-title">{TITLE[mod]}</div>}
          <div className="ad-top-r">
            {can('support') && <button className="ad-ico" onClick={() => go('support')} aria-label="Support tickets" title="Open tickets"><MessageSquare size={18} />{!!badge.support && <i>{badge.support}</i>}</button>}
            {(can('doctors') || can('support')) && <button className="ad-ico" onClick={() => go(overdue ? 'support' : 'doctors')} aria-label="Alerts" title={`${overdue} tickets past SLA · ${badge.doctors || 0} doctors to review`}><Bell size={18} />{!!(overdue + (badge.doctors || 0)) && <i>{overdue + (badge.doctors || 0)}</i>}</button>}
            <span className="ad-ava" title={`${user?.full_name} · ${me?.label || ''}`}>{(user?.full_name || 'A').split(' ').map(w => w[0]).slice(0, 2).join('')}</span>
          </div>
        </header>

        <div className="ad-content">
          {isLoading ? <div className="ad-skel" style={{ height: 400 }} /> : meErr ? (
            <div className="ad-notice red"><AlertTriangle size={15} /> Couldn't load your staff access. {(meErr as any)?.response?.status === 404 ? 'The server needs the latest update — restart the app from mPanel after deploying.' : (meErr as any)?.response?.data?.error?.message || 'Please sign in again.'}</div>
          ) : <>
            {mod !== 'dashboard' && <div className="ad-hello sub"><div><div className="ad-crumb">Dashboard / {TITLE[mod]}</div><h1>{TITLE[mod]}</h1></div><button className="ad-back" onClick={() => go('dashboard')}><LayoutDashboard size={15} /> Back to dashboard</button></div>}
            {page()}
          </>}
        </div>
      </div>
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,-apple-system,sans-serif';
const CSS = `
.ad-shell{display:flex;min-height:100vh;background:#F4F6FA;font-family:${F};color:#111A35}
.ad-shell *{box-sizing:border-box}
.ad-side{width:252px;flex-shrink:0;height:100vh;position:sticky;top:0;display:flex;flex-direction:column;background:linear-gradient(180deg,#0B1437 0%,#101C4E 55%,#14226A 100%);color:#C9D2F0;padding:18px 14px 14px;z-index:1200}
.ad-brand{display:flex;align-items:center;gap:10px;padding:2px 6px 16px}
.ad-logo{width:32px;height:32px;border-radius:9px;background:linear-gradient(135deg,#3B82F6,#2F6FED);position:relative;flex-shrink:0;box-shadow:0 6px 16px rgba(47,111,237,.45)}
.ad-logo i{position:absolute;background:#fff;border-radius:2px;left:50%;top:50%;transform:translate(-50%,-50%)}
.ad-logo i:first-child{width:14px;height:3px}.ad-logo i:nth-child(2){width:3px;height:14px}
.ad-logo b{position:absolute;width:5px;height:5px;border-radius:50%;background:#F59E0B;right:5px;bottom:5px}
.ad-brand>span{flex:1;font-size:16px;font-weight:800;color:#fff;letter-spacing:-.2px;line-height:1.05}
.ad-brand small{display:block;font-size:10.5px;font-weight:600;color:#8D9BD0;letter-spacing:.8px;text-transform:uppercase}
.ad-side-x{display:none;border:0;background:rgba(255,255,255,.08);color:#fff;width:32px;height:32px;border-radius:9px;place-items:center;cursor:pointer}
.ad-work{display:flex;align-items:center;gap:10px;padding:10px 11px;border-radius:13px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08);margin-bottom:16px;color:#AEB9E2}
.ad-work>span{width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,#6D5BFF,#4F46E5);color:#fff;display:grid;place-items:center;flex-shrink:0}
.ad-work>div{flex:1;min-width:0}
.ad-work b{display:block;font-size:13px;color:#fff}
.ad-work small{display:block;font-size:11px;color:#8D9BD0}
.ad-nav{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:2px;margin:0 -4px;padding:0 4px}
.ad-nav::-webkit-scrollbar{width:0}
.ad-nav button{width:100%;display:flex;align-items:center;gap:11px;padding:9px 11px;border:0;border-radius:10px;background:transparent;color:#C9D2F0;font:500 13.5px ${F};cursor:pointer;text-align:left;transition:background .15s,color .15s}
.ad-nav button:hover{background:rgba(255,255,255,.07);color:#fff}
.ad-nav button.on{background:rgba(255,255,255,.12);color:#fff;font-weight:700}
.ad-nav button.ad-dash.on{background:#fff;color:#0B1437;box-shadow:0 6px 18px rgba(0,0,0,.25)}
.ad-nav em{margin-left:auto;font-style:normal;font-size:11px;font-weight:800;color:#fff;background:#F97316;padding:1px 7px;border-radius:999px}
.ad-group{font-size:10.5px;letter-spacing:1px;text-transform:uppercase;font-weight:700;color:#7381B8;padding:14px 11px 6px}
.ad-me{display:flex;align-items:center;gap:10px;padding:10px;border-radius:13px;background:rgba(255,255,255,.06);margin-top:10px}
.ad-me>span{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#F97316,#FB923C);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px;flex-shrink:0}
.ad-me>div{min-width:0}
.ad-me b{display:block;font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-me small{font-size:11px;color:#8D9BD0}
.ad-main{flex:1;min-width:0;display:flex;flex-direction:column;overflow-x:clip}
.ad-top{position:sticky;top:0;z-index:50;display:flex;align-items:center;gap:12px;padding:12px 26px;background:rgba(255,255,255,.92);backdrop-filter:blur(10px);border-bottom:1px solid #E8ECF3}
.ad-burger{display:none;border:1px solid #E3E8F0;background:#fff;width:38px;height:38px;border-radius:10px;place-items:center;cursor:pointer;color:#111A35;flex-shrink:0}
.ad-search{position:relative;display:flex;align-items:center;gap:8px;width:min(380px,100%);border:1px solid #E3E8F0;background:#fff;border-radius:11px;padding:0 8px 0 12px;color:#8A94AD}
.ad-search:focus-within{border-color:#2F6FED;box-shadow:0 0 0 4px rgba(47,111,237,.1)}
.ad-search input{flex:1;min-width:0;border:0;outline:none;background:transparent;font:13.5px ${F};color:#111A35;padding:9px 0}
.ad-search kbd{font:600 11px ${F};color:#5B6582;background:#F2F4F8;border:1px solid #E3E8F0;border-radius:6px;padding:2px 6px}
.ad-results{position:absolute;left:0;right:0;top:calc(100% + 6px);background:#fff;border:1px solid #E3E8F0;border-radius:14px;box-shadow:0 18px 40px rgba(17,26,53,.14);padding:6px;z-index:60}
.ad-results button{width:100%;display:flex;align-items:center;gap:10px;padding:8px;border:0;border-radius:10px;background:#fff;cursor:pointer;text-align:left;font-family:${F}}
.ad-results button:hover{background:#F4F7FD}
.ad-results button>div{flex:1;min-width:0}
.ad-results b{display:block;font-size:13px;color:#111A35}
.ad-results small{display:block;font-size:11.5px;color:#7A849E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-noresult{padding:12px;font-size:13px;color:#7A849E}
.ad-top-r{margin-left:auto;display:flex;align-items:center;gap:10px}
.ad-ico{position:relative;width:38px;height:38px;border-radius:50%;border:0;background:transparent;color:#2B3555;display:grid;place-items:center;cursor:pointer}
.ad-ico:hover{background:#F2F4F8}
.ad-ico i{position:absolute;top:1px;right:0;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#EF4444;color:#fff;font:800 9.5px/14px ${F};font-style:normal;border:1.5px solid #fff;text-align:center}
.ad-ava{width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#F97316,#FB923C);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px;box-shadow:0 0 0 3px #FFEDD5}
.ad-content{padding:22px 26px 40px;max-width:1320px;width:100%;margin:0 auto}
.ad-hello{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:18px;flex-wrap:wrap}
.ad-hello p{margin:0;font-size:15px;color:#5B6582}
.ad-hello p b{color:#111A35;font-weight:800}
.ad-hello-r{display:flex;gap:10px}
.ad-hello.sub h1{font-size:24px;font-weight:800;margin:2px 0 0;color:#111A35;letter-spacing:-.4px;font-family:${F}}
.ad-crumb{font-size:12.5px;color:#7A849E}
.ad-back{display:inline-flex;align-items:center;gap:7px;border:1px solid #E3E8F0;background:#fff;color:#2B3555;font:600 13px ${F};padding:9px 14px;border-radius:10px;cursor:pointer}
.ad-select{position:relative;display:inline-flex;align-items:center;color:#5B6582}
.ad-select select{appearance:none;-webkit-appearance:none;border:1px solid #E3E8F0;background:#fff;border-radius:10px;padding:8px 32px 8px 12px;font:600 13px ${F};color:#2B3555;cursor:pointer;outline:none}
.ad-select svg{position:absolute;right:10px;pointer-events:none}
.ad-export{display:inline-flex;align-items:center;gap:7px;border:0;background:#2F6FED;color:#fff;font:700 13px ${F};padding:9px 15px;border-radius:10px;cursor:pointer;box-shadow:0 6px 16px rgba(47,111,237,.3)}
.ad-export:hover{background:#2560D6}
.ad-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:#fff;border:1px solid #E8ECF3;border-radius:16px;margin-bottom:18px;box-shadow:0 1px 2px rgba(17,26,53,.04)}
.ad-kpis>div{padding:18px 20px;position:relative;min-width:0}
.ad-kpis>div+div:before{content:"";position:absolute;left:0;top:18px;bottom:18px;width:1px;background:#EDF0F5}
.ad-kpis>div.click{cursor:pointer}
.ad-kpis>div.click:hover{background:#FAFBFE}
.ad-kpi-h{display:flex;align-items:center;gap:9px;font-size:13.5px;font-weight:600;color:#2B3555}
.ad-kpi-h span{width:28px;height:28px;border-radius:8px;color:#fff;display:grid;place-items:center;flex-shrink:0}
.ad-kpi-v{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:18px;flex-wrap:wrap}
.ad-kpi-v b{font-size:26px;font-weight:800;letter-spacing:-.6px;color:#111A35}
.ad-chip{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;padding:3px 8px;border-radius:7px;white-space:nowrap}
.ad-chip.up{background:#E9F8EF;color:#15803D}
.ad-chip.down{background:#FDECEE;color:#D92D20}
.ad-chip.n{background:#EEF3FE;color:#2F6FED}
.ad-row2{display:grid;grid-template-columns:minmax(0,2.05fr) minmax(280px,1fr);gap:18px;margin-bottom:18px}
.ad-row3{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-bottom:18px}
.ad-row4{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.ad-card{background:#fff;border:1px solid #E8ECF3;border-radius:16px;padding:18px 20px;box-shadow:0 1px 2px rgba(17,26,53,.04);min-width:0}
.ad-card-h{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:12px}
.ad-card h3{margin:0;font-size:15px;font-weight:800;color:#111A35;font-family:${F}}
.ad-big{display:flex;align-items:center;gap:10px;margin-top:6px;flex-wrap:wrap}
.ad-big b{font-size:24px;font-weight:800;letter-spacing:-.5px}
.ad-big small{font-size:12.5px;color:#7A849E}
.ad-pill{font-size:12px;font-weight:600;color:#5B6582;border:1px solid #E3E8F0;padding:5px 11px;border-radius:9px;white-space:nowrap}
.ad-pill.live{display:inline-flex;align-items:center;gap:6px;color:#15803D;border-color:#BBF7D0;background:#F0FDF4}
.ad-pill.live i{width:7px;height:7px;border-radius:50%;background:#22C55E;animation:adl 1.6s infinite}
@keyframes adl{50%{opacity:.35}}
.ad-chart{position:relative}
.ad-chart svg{width:100%;height:260px;display:block;overflow:visible}
.ad-axis{font:500 11px ${F};fill:#8A94AD}
.ad-tip{position:absolute;pointer-events:none;background:#fff;border:1px solid #E3E8F0;border-radius:11px;box-shadow:0 12px 30px rgba(17,26,53,.14);padding:9px 12px;min-width:160px;z-index:3}
.ad-tip small{display:block;font-size:11.5px;color:#7A849E;margin-bottom:5px}
.ad-tip div{display:flex;justify-content:space-between;gap:14px;font-size:12.5px;color:#5B6582;margin-top:2px}
.ad-tip b{color:#111A35}.ad-tip b.g{color:#15803D}
.ad-donut{position:relative;width:200px;max-width:100%;margin:6px auto 10px}
.ad-donut svg{width:100%;display:block}
.ad-donut-c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.ad-donut-c small{font-size:13px;color:#7A849E}
.ad-donut-c b{font-size:30px;font-weight:800;letter-spacing:-.8px}
.ad-legend{border-top:1px solid #EDF0F5;padding-top:12px;display:flex;flex-direction:column;gap:10px}
.ad-legend div{display:flex;align-items:center;gap:9px;font-size:13.5px;color:#2B3555}
.ad-legend i{width:3px;height:14px;border-radius:2px}
.ad-legend b{margin-left:auto;font-weight:800}
.ad-table{display:flex;flex-direction:column}
.ad-tr{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(0,1fr) 64px minmax(0,1.2fr);gap:10px;align-items:center;padding:10px 0;border-top:1px solid #F0F2F6;font-size:13px;color:#2B3555}
.ad-th{border-top:0;padding-top:0;font-size:11.5px;font-weight:700;color:#8A94AD;text-transform:uppercase;letter-spacing:.5px}
.ad-doc{display:flex;align-items:center;gap:9px;min-width:0}
.ad-doc>em{font-style:normal;font-size:11.5px;font-weight:800;color:#8A94AD;width:14px;flex-shrink:0}
.ad-doc>span{min-width:0}
.ad-doc b{display:block;font-size:13.5px;color:#111A35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-doc small{display:block;font-size:11.5px;color:#7A849E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-sys{font-style:normal;font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:999px;text-transform:capitalize;white-space:nowrap}
.ad-rate{display:inline-flex;align-items:center;gap:4px;font-weight:700;color:#B45309}
.ad-rate svg{fill:#F59E0B;color:#F59E0B}
.ad-earn b{display:block;font-size:13px;color:#111A35}
.ad-earn i{display:block;height:5px;border-radius:9px;background:#EEF1F6;margin-top:5px;overflow:hidden}
.ad-earn em{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#2F6FED,#60A5FA)}
.ad-seeall{display:inline-flex;align-items:center;gap:5px;border:1px solid #E3E8F0;background:#fff;color:#2F6FED;font:700 12.5px ${F};padding:6px 11px;border-radius:9px;cursor:pointer;white-space:nowrap}
.ad-recent{display:flex;flex-direction:column}
.ad-recent>div{display:flex;align-items:center;gap:11px;padding:10px 0;border-top:1px solid #F0F2F6}
.ad-recent>div:first-child{border-top:0;padding-top:2px}
.ad-recent>div>div:nth-child(2){flex:1;min-width:0}
.ad-recent b{display:block;font-size:13.5px;color:#111A35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-recent small{display:block;font-size:11.5px;color:#7A849E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-recent-r{text-align:right;flex-shrink:0}
.ad-st{display:inline-block;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;text-transform:capitalize;white-space:nowrap}
.ad-empty{padding:20px 0;text-align:center;font-size:13px;color:#8A94AD}
.ad-attn{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ad-attn button{display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:11px;border-radius:12px;border:1px solid #EDF0F5;background:#FAFBFD;cursor:pointer;text-align:left;font-family:${F};transition:border-color .15s,transform .15s}
.ad-attn button:hover{border-color:#C9D6F5;transform:translateY(-1px)}
.ad-attn button.zero{opacity:.6}
.ad-attn span{width:30px;height:30px;border-radius:9px;display:grid;place-items:center}
.ad-attn small{font-size:11.5px;color:#5B6582;line-height:1.3}
.ad-attn b{font-size:19px;font-weight:800;color:#111A35}
.ad-money{display:flex;flex-direction:column;gap:11px}
.ad-money-l{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#2B3555;margin-bottom:5px}
.ad-money-l span{display:flex;align-items:center;gap:7px}
.ad-money-l i{width:8px;height:8px;border-radius:50%}
.ad-money-l b{font-weight:800}
.ad-bar{height:7px;border-radius:9px;background:#EEF1F6;overflow:hidden}
.ad-bar em{display:block;height:100%;border-radius:9px}
.ad-pay{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:7px 10px;border-radius:9px;margin-top:2px}
.ad-pay.ok{background:#F0FDF4;color:#15803D}.ad-pay.off{background:#FFF7ED;color:#C2410C}
.ad-sysbars{display:flex;flex-direction:column;gap:11px}
.ad-sysbars>div{display:grid;grid-template-columns:96px minmax(0,1fr) 30px;align-items:center;gap:10px;font-size:13px}
.ad-sysbars span{text-transform:capitalize;color:#2B3555}
.ad-sysbars b{text-align:right}
.ad-sys-foot{display:flex !important;align-items:center;gap:6px;font-size:12px;color:#7A849E;border-top:1px solid #EDF0F5;padding-top:10px;margin-top:2px}
.ad-skel{border-radius:12px;background:linear-gradient(90deg,#F2F4F8,#FAFBFD,#F2F4F8);background-size:200% 100%;animation:adsk 1.4s infinite}
@keyframes adsk{to{background-position:-200% 0}}
.ad-tabpage{min-height:300px}
.ad-scrim{display:none}
@media(max-width:1180px){.ad-row4{grid-template-columns:1fr 1fr}.ad-row4>div:last-child{grid-column:1/-1}}
@media(max-width:1060px){.ad-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.ad-kpis>div:nth-child(3):before{display:none}.ad-kpis>div:nth-child(n+3){border-top:1px solid #EDF0F5}.ad-row2,.ad-row3{grid-template-columns:1fr}}
@media(max-width:900px){
 .ad-side{position:fixed;left:0;top:0;bottom:0;transform:translateX(-102%);transition:transform .25s ease;box-shadow:12px 0 40px rgba(0,0,0,.3)}
 .ad-side.open{transform:none}
 .ad-side-x{display:grid}
 .ad-scrim{display:block;position:fixed;inset:0;background:rgba(11,20,55,.45);z-index:1150}
 .ad-burger{display:grid}
 .ad-top{padding:10px 14px}
 .ad-content{padding:16px 14px 32px}
}
@media(max-width:640px){
 .ad-search kbd{display:none}
 .ad-search{flex:1;width:auto;min-width:0}
 .ad-top{gap:8px}
 .ad-top-r{gap:2px}
 .ad-top-r .ad-ava{display:none}
 .ad-hello{align-items:flex-start}
 .ad-hello-r{width:100%}.ad-hello-r .ad-select{flex:1}.ad-hello-r select{width:100%}
 .ad-kpis{grid-template-columns:1fr 1fr}
 .ad-kpis>div{padding:14px}
 .ad-kpi-v{margin-top:12px}.ad-kpi-v b{font-size:21px}
 .ad-row4{grid-template-columns:1fr}
 .ad-card{padding:15px 14px}
 .ad-chart svg{height:210px}
 .ad-tip{min-width:128px;padding:7px 9px}
 .ad-tr{grid-template-columns:minmax(0,1fr) auto;row-gap:4px}
 .ad-tr>span:nth-child(2){display:none}
 .ad-tr>span:nth-child(3){display:none}
 .ad-th>span:nth-child(4){text-align:right}
 .ad-earn{text-align:right;min-width:90px}
}

.ad-top-title{font-size:15px;font-weight:800;color:#111A35}
.ad-kpi-sub{font-size:12px;color:#7A849E;margin-top:6px;display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.ad-mini-note{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:#7A849E;margin-top:12px;line-height:1.5}
.ad-sec{font-size:15px;font-weight:800;color:#111A35;margin:24px 0 12px;font-family:${F}}
.ad-h4{font-size:13px;font-weight:800;color:#2B3555;margin:0 0 8px;font-family:${F}}
.ad-p{font-size:13.5px;color:#5B6582;line-height:1.6;margin:0 0 10px}
.ad-muted{color:#9AA3B8;font-size:12.5px}
.ad-sub{display:block;font-size:11.5px;color:#7A849E;font-weight:500;margin-top:1px}
.ad-err{color:#B42318;font-size:12px;word-break:break-word}
.ad-code{font:600 12px ui-monospace,SFMono-Regular,Menlo,monospace;background:#F2F4F8;border:1px solid #E3E8F0;border-radius:6px;padding:2px 6px;color:#2B3555}
.ad-notice{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;line-height:1.5;padding:10px 13px;border-radius:12px;margin-bottom:14px}
.ad-notice.blue{background:#EEF3FE;color:#1E3A8A;border:1px solid #D6E2FC}.ad-notice.amber{background:#FFF7ED;color:#9A3412;border:1px solid #FED7AA}
.ad-notice.red{background:#FEF2F2;color:#991B1B;border:1px solid #FECACA}.ad-notice.green{background:#F0FDF4;color:#166534;border:1px solid #BBF7D0}
.ad-tabs{display:flex;gap:4px;padding:4px;background:#EEF1F6;border-radius:12px;overflow-x:auto;width:fit-content;max-width:100%}
.ad-tabs::-webkit-scrollbar{height:0}
.ad-tabs button{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border:0;background:transparent;color:#5B6582;font:600 13px ${F};padding:8px 13px;border-radius:9px;cursor:pointer}
.ad-tabs button.on{background:#fff;color:#111A35;box-shadow:0 2px 6px rgba(17,26,53,.08)}
.ad-tabs em{font-style:normal;font-size:11px;font-weight:800;background:#E3E8F0;color:#2B3555;padding:1px 7px;border-radius:999px}
.ad-tabs button.on em{background:#2F6FED;color:#fff}
.ad-filter{padding:14px 18px;border-bottom:1px solid #EDF0F5;display:flex;flex-direction:column;gap:12px}
.ad-filter-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ad-search.sm{width:min(300px,100%)}
.ad-in{border:1px solid #E3E8F0;background:#fff;border-radius:10px;padding:8px 11px;font:13.5px ${F};color:#111A35;outline:none;width:100%}
select.ad-in{width:auto;cursor:pointer;font-weight:600;color:#2B3555}
.ad-field select.ad-in,.ad-field input.ad-in{width:100%}
.ad-in:focus{border-color:#2F6FED;box-shadow:0 0 0 3px rgba(47,111,237,.1)}
.ad-in.sm{padding:5px 8px;font-size:12.5px;border-radius:8px}
textarea.ad-in{resize:vertical;line-height:1.5}
.ad-field{display:flex;flex-direction:column;gap:5px;margin-bottom:12px;font-size:12.5px;font-weight:700;color:#2B3555}
.ad-field>span{display:flex;align-items:center;gap:5px}
.ad-field small{font-weight:500;color:#7A849E;font-size:11.5px}
.ad-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid #E3E8F0;background:#fff;color:#2B3555;font:700 13px ${F};padding:9px 14px;border-radius:10px;cursor:pointer;white-space:nowrap}
.ad-btn:hover{border-color:#C9D6F5}
.ad-btn:disabled{opacity:.5;cursor:not-allowed}
.ad-btn.primary{background:#2F6FED;border-color:#2F6FED;color:#fff;box-shadow:0 6px 14px rgba(47,111,237,.25)}
.ad-btn.danger{color:#D92D20;border-color:#FECACA;background:#FEF2F2}
.ad-btn.clinical{color:#fff;background:#BE185D;border-color:#BE185D}
.ad-btn.sm{padding:5px 10px;font-size:12px;border-radius:8px}
.ad-btn.full{width:100%}
.ad-link{border:0;background:none;color:#2F6FED;font:700 12.5px ${F};cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:4px;margin:-4px 0 10px}
td .ad-link{margin:0}
.ad-row-btns{display:flex;gap:8px;justify-content:flex-end;margin-top:6px;flex-wrap:wrap}
.ad-inline{display:flex;gap:6px;align-items:center}
.ad-tbl-wrap{overflow-x:auto}
.ad-tbl{width:100%;border-collapse:collapse;font-size:13px;color:#2B3555}
.ad-tbl th{text-align:left;font-size:11.5px;font-weight:700;color:#8A94AD;text-transform:uppercase;letter-spacing:.5px;padding:11px 14px;border-bottom:1px solid #EDF0F5;white-space:nowrap;background:#FAFBFD}
.ad-tbl td{padding:11px 14px;border-bottom:1px solid #F2F4F8;vertical-align:middle}
.ad-card .ad-tbl th:first-child,.ad-card .ad-tbl td:first-child{padding-left:0}.ad-card .ad-tbl th:last-child,.ad-card .ad-tbl td:last-child{padding-right:0}
.ad-card[style*="padding: 0"] .ad-tbl th:first-child,.ad-card[style*="padding: 0"] .ad-tbl td:first-child{padding-left:18px}
.ad-card[style*="padding: 0"] .ad-tbl th:last-child,.ad-card[style*="padding: 0"] .ad-tbl td:last-child{padding-right:18px}
.ad-card .ad-tbl th{background:transparent}
.ad-card[style*="padding: 0"] .ad-tbl th{background:#FAFBFD}
.ad-tbl tr:last-child td{border-bottom:0}
.ad-tbl tr.click{cursor:pointer}.ad-tbl tr.click:hover td{background:#F7F9FD}
.ad-tbl .r{text-align:right}
.ad-tbl td b{color:#111A35}
.ad-person{display:flex;align-items:center;gap:10px;min-width:0}
.ad-person>span{min-width:0;display:flex;flex-direction:column}
.ad-person b{font-size:13.5px;color:#111A35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-person small{font-size:11.5px;color:#7A849E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-person.lg b{font-size:17px}
.ad-av{border-radius:50%;display:inline-grid;place-items:center;font-weight:800;flex-shrink:0;font-family:${F}}
.ad-svc{display:flex;align-items:center;gap:9px}.ad-svc>i{width:9px;height:9px;border-radius:3px;flex-shrink:0}.ad-svc>span{display:flex;flex-direction:column}.ad-svc small{font-size:11.5px;color:#7A849E}
.ad-tk{display:flex;flex-direction:column;min-width:0;max-width:340px}
.ad-tk b{font-size:13.5px;color:#111A35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-tk small{font-size:11.5px;color:#7A849E}
.ad-owner{display:inline-flex;align-items:center;gap:6px;font-weight:600}
.ad-due{font-size:12px;font-weight:700;color:#5B6582;white-space:nowrap}.ad-due.late{color:#D92D20}
.ad-issue{display:flex;gap:4px;flex-wrap:wrap;align-items:center}
.ad-actions{display:inline-flex;gap:4px}
.ad-actions button{width:30px;height:30px;border-radius:8px;border:1px solid #E3E8F0;background:#fff;color:#2B3555;display:grid;place-items:center;cursor:pointer}
.ad-actions button.danger{color:#D92D20}
.ad-pager{display:flex;align-items:center;justify-content:center;gap:12px;padding:14px;font-size:13px;color:#5B6582}
.ad-modal-bg{position:fixed;inset:0;background:rgba(11,20,55,.45);backdrop-filter:blur(3px);z-index:1300;display:flex;align-items:flex-start;justify-content:center;padding:40px 16px;overflow-y:auto}
.ad-modal{background:#fff;border-radius:18px;width:min(560px,100%);box-shadow:0 30px 70px rgba(11,20,55,.3);font-family:${F};color:#111A35}
.ad-modal.wide{width:min(1080px,100%)}
.ad-modal-h{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid #EDF0F5;position:sticky;top:0;background:#fff;border-radius:18px 18px 0 0;z-index:2}
.ad-modal-h h3{margin:0;font-size:16px;font-weight:800;font-family:${F};min-width:0}
.ad-modal-h button{width:34px;height:34px;border-radius:10px;border:1px solid #E3E8F0;background:#fff;display:grid;place-items:center;cursor:pointer;flex-shrink:0;color:#2B3555}
.ad-modal-b{padding:18px 20px 20px}
.ad-tk-title{display:flex;flex-direction:column;min-width:0}
.ad-tk-title small{font-size:12px;font-weight:500;color:#7A849E;margin-top:2px}
.ad-tk-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;align-items:start}
.ad-tk-pills{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.ad-msg{border-radius:14px;padding:11px 13px;margin-bottom:10px;border:1px solid #EDF0F5;background:#FAFBFD}
.ad-msg.staff{background:#EEF3FE;border-color:#D6E2FC;margin-left:24px}
.ad-msg.note{background:#FFFBEB;border-color:#FDE68A;margin-left:24px}
.ad-msg-h{display:flex;justify-content:space-between;gap:10px;margin-bottom:5px}
.ad-msg-h b{display:inline-flex;align-items:center;gap:5px;font-size:12.5px}
.ad-msg-h small{font-size:11.5px;color:#7A849E;white-space:nowrap}
.ad-msg p{margin:0;font-size:13.5px;line-height:1.55;white-space:pre-wrap;color:#2B3555}
.ad-compose{border:1px solid #D6E2FC;border-radius:14px;padding:10px;margin:6px 0 18px;background:#fff}
.ad-compose.note{border-color:#FDE68A;background:#FFFDF5}
.ad-compose textarea{width:100%;border:0;outline:none;resize:vertical;font:13.5px ${F};color:#111A35;background:transparent}
.ad-compose-b{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px}
.ad-switch{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#5B6582;cursor:pointer}
.ad-switch input{display:none}
.ad-switch i{width:32px;height:18px;border-radius:999px;background:#D7DCE6;position:relative;transition:.15s}
.ad-switch i:after{content:"";position:absolute;width:14px;height:14px;border-radius:50%;background:#fff;left:2px;top:2px;transition:.15s}
.ad-switch input:checked+i{background:#F59E0B}.ad-switch input:checked+i:after{left:16px}
.ad-hist h4{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:800;margin:0 0 10px;font-family:${F}}
.ad-hist>div{display:flex;gap:10px;position:relative;padding-bottom:12px}
.ad-hist>div:before{content:"";position:absolute;left:4px;top:12px;bottom:0;width:2px;background:#EDF0F5}
.ad-hist>div:last-child:before{display:none}
.ad-hist>div>i{width:10px;height:10px;border-radius:50%;background:#2F6FED;border:2px solid #DCE6FD;flex-shrink:0;margin-top:3px;box-sizing:content-box}
.ad-hist>div>div{font-size:12.5px;color:#2B3555;line-height:1.45}
.ad-hist span{color:#5B6582;text-transform:capitalize}
.ad-hist em{display:block;font-style:normal;color:#5B6582;margin-top:2px}
.ad-hist small{display:block;color:#8A94AD;font-size:11.5px}
.ad-tk-side{display:flex;flex-direction:column;gap:12px;position:sticky;top:70px}
.ad-box{border:1px solid #EDF0F5;border-radius:14px;padding:14px;background:#FAFBFD}
.ad-box h4{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:800;margin:0 0 10px;color:#2B3555;font-family:${F}}
.ad-kv{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12.5px;padding:4px 0}
.ad-kv span{color:#7A849E;display:inline-flex;align-items:center;gap:4px}
.ad-kv b{color:#111A35;text-align:right;word-break:break-word}
.ad-kv b.late{color:#D92D20}
.ad-kvs{display:flex;flex-direction:column}
.ad-kv-row{display:flex;gap:22px;flex-wrap:wrap}
.ad-kv-row>div{display:flex;flex-direction:column;gap:4px}
.ad-kv-row small{font-size:11.5px;color:#7A849E}
.ad-kv-row b{font-size:14px}
.ad-pd-top{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;margin-bottom:14px}
.ad-pd-actions{display:flex;gap:8px;flex-wrap:wrap}
.ad-g2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.ad-med .ad-card{margin-bottom:14px}
.ad-gate{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;max-width:440px;margin:10px auto}
.ad-gate>span{width:52px;height:52px;border-radius:16px;background:#FDF2F8;color:#BE185D;display:grid;place-items:center}
.ad-gate b{font-size:16px}.ad-gate p{font-size:13px;color:#5B6582;margin:0 0 6px}
.ad-catgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.ad-catgrid button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:11px;border-radius:12px;border:1px solid #EDF0F5;background:#FAFBFD;cursor:pointer;font-family:${F};text-align:left}
.ad-catgrid b{font-size:19px;color:#111A35}.ad-catgrid small{font-size:12px;color:#5B6582}
.ad-feedback{display:flex;flex-direction:column;gap:8px}
.ad-feedback>div{display:flex;gap:8px;align-items:flex-start}
.ad-feedback p{margin:0;font-size:13px;color:#2B3555;line-height:1.5}
.ad-barlist{display:flex;flex-direction:column;gap:11px}
.ad-barlist-l{display:flex;justify-content:space-between;font-size:13px;color:#2B3555;margin-bottom:5px;text-transform:none}
.ad-barlist-l b{font-weight:800}
.ad-bars{display:flex;align-items:flex-end;gap:3px;padding-top:8px}
.ad-bar-col{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;min-width:0}
.ad-bar-fill{width:100%;max-width:22px;border-radius:5px 5px 2px 2px;min-height:2px;opacity:.85}
.ad-bar-col span{font-size:9.5px;color:#8A94AD;height:12px;white-space:nowrap}
.ad-tip div span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.ad-tip{min-width:190px}
.ad-tip div span i{width:8px;height:8px;border-radius:50%;display:inline-block}
.ad-integ{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ad-integ>div{display:flex;gap:9px;align-items:flex-start;padding:10px;border-radius:12px;border:1px solid #EDF0F5}
.ad-integ>div.ok svg{color:#16A34A;flex-shrink:0;margin-top:1px}.ad-integ>div.bad{background:#FFF8F8}.ad-integ>div.bad svg{color:#D92D20;flex-shrink:0;margin-top:1px}
.ad-integ b{display:block;font-size:12.5px}.ad-integ small{display:block;font-size:11.5px;color:#7A849E;word-break:break-word}
.ad-channels{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:18px}
.ad-channels>div{display:flex;align-items:center;gap:9px;background:#fff;border:1px solid #E8ECF3;border-radius:14px;padding:12px}
.ad-channels>div>span{width:32px;height:32px;border-radius:9px;display:grid;place-items:center;background:#EEF3FE;color:#2F6FED;flex-shrink:0}
.ad-channels>div.off>span{background:#F1F5F9;color:#94A3B8}
.ad-channels>div>div{flex:1;min-width:0}
.ad-channels b{display:block;font-size:12.5px}.ad-channels small{display:block;font-size:11px;color:#7A849E;line-height:1.3}
.ad-channels>div.ok>svg{color:#16A34A;flex-shrink:0}.ad-channels>div.off>svg{color:#CBD2DF;flex-shrink:0}
.ad-checks{display:flex;gap:12px;flex-wrap:wrap;font-weight:600}
.ad-checks label{display:inline-flex;gap:6px;align-items:center;font-size:13px;cursor:pointer}
.ad-checks label.off{color:#A3ABBE;cursor:not-allowed}
.ad-phone{background:linear-gradient(160deg,#0B1437,#14226A);border-radius:22px;padding:28px 16px;min-height:200px}
.ad-notif{display:flex;gap:10px;background:rgba(255,255,255,.95);border-radius:14px;padding:12px;color:#111A35}
.ad-notif>svg{color:#2F6FED;flex-shrink:0;margin-top:2px}
.ad-notif b{display:block;font-size:13.5px}.ad-notif p{margin:3px 0;font-size:12.5px;color:#2B3555;white-space:pre-wrap;line-height:1.45}.ad-notif small{font-size:11px;color:#7A849E}
.ad-roles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.ad-roles .ad-card h3{display:flex;align-items:center;gap:7px}
.ad-preview-img{max-width:100%;max-height:180px;border-radius:12px;margin-bottom:10px;object-fit:cover}
@media(max-width:1100px){.ad-channels{grid-template-columns:repeat(3,minmax(0,1fr))}.ad-tk-grid{grid-template-columns:1fr}.ad-tk-side{position:static}}
@media(max-width:760px){.ad-g2,.ad-roles,.ad-integ{grid-template-columns:1fr}.ad-channels{grid-template-columns:1fr 1fr}.ad-modal-bg{padding:0}.ad-modal{border-radius:0;min-height:100vh}.ad-modal-h{border-radius:0}.ad-msg.staff,.ad-msg.note{margin-left:10px}.ad-kpis[style]{grid-template-columns:1fr 1fr!important}}
`;
