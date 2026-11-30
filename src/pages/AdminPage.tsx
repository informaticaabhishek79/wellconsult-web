import { CONSOLE_CSS as CSS } from './admin/consoleCss';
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


