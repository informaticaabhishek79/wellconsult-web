import { useState } from 'react';
import {
  Home, Stethoscope, Bot, Gem, Calendar, Search, MessageCircle, Pill, FolderOpen, ClipboardList, User, LayoutDashboard, BadgeCheck,
  Users, Wallet, FileText, ShieldCheck, LogOut, Clock, Activity, HeartPulse, UsersRound, LifeBuoy, CalendarClock, Languages,
  ChevronDown, X, Menu, BriefcaseMedical, HeartHandshake, CalendarCheck, MessagesSquare, BarChart3, Sparkles, Syringe, Siren, ClipboardCheck,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api, ActAs } from '../api';
import { useT, useLang } from '../i18n';
import { useAuth } from '../store';

type Item = { Icon: any; label: string; path: string };
type Group = { title: string; items: Item[] };

/* The first item of each menu is shown as the highlighted "home" button; the rest are grouped. */
const PATIENT: { top: Item; groups: Group[] } = {
  top: { Icon: Home, label: 'Home', path: '/home' },
  groups: [
    { title: 'Care', items: [
      { Icon: Stethoscope, label: 'Doctors Online', path: '/online' },
      { Icon: Calendar, label: 'Appointments', path: '/appointments' },
      { Icon: MessageCircle, label: 'Ask a Doctor', path: '/ask' },
      { Icon: Bot, label: 'Ask Veda AI', path: '/veda' },
      { Icon: Search, label: 'Symptom search', path: '/symptom' },
      { Icon: ClipboardCheck, label: 'Check-ins', path: '/checkins' },
    ] },
    { title: 'My health', items: [
      { Icon: Sparkles, label: 'Health Insights', path: '/insights' },
      { Icon: Pill, label: 'Prescriptions', path: '/prescriptions' },
      { Icon: Clock, label: 'Medicines', path: '/medicines' },
      { Icon: Activity, label: 'Health Timeline', path: '/timeline' },
      { Icon: HeartPulse, label: 'Health Tracker', path: '/tracker' },
      { Icon: FolderOpen, label: 'My Records', path: '/records' },
      { Icon: ClipboardList, label: 'Medical History', path: '/history' },
      { Icon: Syringe, label: 'Vaccinations', path: '/vaccinations' },
      { Icon: Siren, label: 'Emergency info', path: '/emergency' },
    ] },
    { title: 'Account', items: [
      { Icon: UsersRound, label: 'Family', path: '/family' },
      { Icon: Gem, label: 'Subscription', path: '/subscription' },
      { Icon: LifeBuoy, label: 'Help & complaints', path: '/help' },
      { Icon: User, label: 'Profile', path: '/profile' },
    ] },
  ],
};

const DOCTOR: { top: Item; groups: Group[] } = {
  top: { Icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
  groups: [
    { title: 'Practice', items: [
      { Icon: Calendar, label: 'Appointments', path: '/appointments' },
      { Icon: CalendarClock, label: 'Calendar', path: '/schedule' },
      { Icon: Users, label: 'Patients', path: '/patients' },
      { Icon: CalendarCheck, label: 'Follow-ups', path: '/follow-ups' },
      { Icon: Pill, label: 'Prescriptions', path: '/prescriptions' },
    ] },
    { title: 'Communication', items: [
      { Icon: MessagesSquare, label: 'Messages', path: '/messages' },
      { Icon: MessageCircle, label: 'Patient Q&A', path: '/questions' },
    ] },
    { title: 'Account', items: [
      { Icon: Wallet, label: 'Earnings', path: '/earnings' },
      { Icon: BarChart3, label: 'Performance', path: '/performance' },
      { Icon: BadgeCheck, label: 'Credentials', path: '/credentials' },
      { Icon: LifeBuoy, label: 'Help & complaints', path: '/help' },
      { Icon: User, label: 'Profile', path: '/profile' },
    ] },
  ],
};

const AGENT: { top: Item; groups: Group[] } = {
  top: { Icon: LayoutDashboard, label: 'Dashboard', path: '/agent' },
  groups: [{ title: 'Account', items: [
    { Icon: Users, label: 'My Referrals', path: '/agent' },
    { Icon: FileText, label: 'Documents', path: '/agent' },
    { Icon: Wallet, label: 'Earnings', path: '/agent' },
    { Icon: User, label: 'Profile', path: '/profile' },
  ] }],
};

const ADMIN: { top: Item; groups: Group[] } = { top: { Icon: ShieldCheck, label: 'Admin Panel', path: '/admin' }, groups: [] };

const CSS = `
.sb2{width:252px;flex-shrink:0;height:100vh;position:sticky;top:0;display:flex;flex-direction:column;background:linear-gradient(180deg,#0B1437 0%,#101C4E 55%,#14226A 100%);color:#C9D2F0;padding:18px 14px 14px;font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;box-sizing:border-box}
.sb2 *{box-sizing:border-box}
.sb2-brand{display:flex;align-items:center;gap:10px;padding:2px 6px 16px}
.sb2-logo{width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#3B82F6,#2F6FED);position:relative;flex-shrink:0;box-shadow:0 6px 16px rgba(47,111,237,.45)}
.sb2-logo i{position:absolute;background:#fff;border-radius:2px;left:50%;top:50%;transform:translate(-50%,-50%)}
.sb2-logo i:first-child{width:14px;height:3px}.sb2-logo i:nth-child(2){width:3px;height:14px}
.sb2-logo b{position:absolute;width:6px;height:6px;border-radius:50%;background:#F59E0B;right:5px;bottom:5px}
.sb2-brand>span{flex:1;font-size:17px;font-weight:800;color:#fff;letter-spacing:-.2px;line-height:1.05}
.sb2-brand small{display:block;font-size:10.5px;font-weight:700;color:#8D9BD0;letter-spacing:.9px;text-transform:uppercase;margin-top:2px}
.sb2-x{display:none;border:0;background:rgba(255,255,255,.08);color:#fff;width:32px;height:32px;border-radius:9px;place-items:center;cursor:pointer}
.sb2-ctx{position:relative;display:flex;align-items:center;gap:10px;padding:10px 11px;border-radius:14px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.09);margin-bottom:14px;color:#AEB9E2}
.sb2-ctx.acting{background:rgba(245,158,11,.14);border-color:rgba(245,158,11,.4)}
.sb2-ctx>span{width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#6D5BFF,#4F46E5);color:#fff;display:grid;place-items:center;flex-shrink:0}
.sb2-ctx.acting>span{background:linear-gradient(135deg,#F59E0B,#EA580C)}
.sb2-ctx>div{flex:1;min-width:0}
.sb2-ctx b{display:block;font-size:13.5px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb2-ctx small{display:block;font-size:11px;color:#8D9BD0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb2-ctx select{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
.sb2-ctx.click{cursor:pointer}
.sb2-ctx.click:hover{background:rgba(255,255,255,.1)}
.sb2-nav{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:2px;margin:0 -4px;padding:0 4px}
.sb2-nav::-webkit-scrollbar{width:0}
.sb2-nav button{width:100%;display:flex;align-items:center;gap:12px;padding:9px 12px;border:0;border-radius:11px;background:transparent;color:#C9D2F0;font:500 14px Inter,ui-sans-serif,system-ui,sans-serif;cursor:pointer;text-align:left;transition:background .15s,color .15s}
.sb2-nav button:hover{background:rgba(255,255,255,.07);color:#fff}
.sb2-nav button.on{background:rgba(255,255,255,.13);color:#fff;font-weight:700}
.sb2-nav button.top.on{background:#fff;color:#0B1437;box-shadow:0 6px 18px rgba(0,0,0,.25)}
.sb2-group{font-size:10.5px;letter-spacing:1.1px;text-transform:uppercase;font-weight:700;color:#7381B8;padding:14px 12px 6px}
.sb2-me{display:flex;align-items:center;gap:10px;padding:10px;border-radius:14px;background:rgba(255,255,255,.07);margin-top:10px;border:0;width:100%;cursor:pointer;text-align:left}
.sb2-me:hover{background:rgba(255,255,255,.1)}
.sb2-me>span{width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#F97316,#FB923C);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px;flex-shrink:0}
.sb2-me>div{min-width:0}
.sb2-me b{display:block;font-size:13.5px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb2-me small{display:block;font-size:11px;color:#8D9BD0}
.sb2-burger{position:fixed;top:12px;left:12px;z-index:1001;width:40px;height:40px;border-radius:11px;background:linear-gradient(135deg,#14226A,#0B1437);border:0;color:#fff;cursor:pointer;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(11,20,55,.35)}
@media(max-width:768px){.sb2{width:262px!important;padding-top:16px}.sb2-x{display:grid}}
`;

export default function Sidebar({ current, onNav }: { current: string; onNav: (path: string) => void }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const t = useT();
  const { lang, setLang } = useLang();
  const act = ActAs.get();
  const role = user?.role as string | undefined;
  const menu = role === 'doctor' ? DOCTOR : role === 'admin' ? ADMIN : role === 'agent' ? AGENT : PATIENT;
  const initials = user?.full_name?.replace(/^Dr\.?\s*/i, '').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';

  const { data: fam } = useQuery({
    queryKey: ['family'], enabled: role === 'patient',
    queryFn: async () => (await api.get('/family')).data.data, staleTime: 60000,
  });
  const { data: docProfile } = useQuery({
    queryKey: ['sidebar-doctor-profile'], enabled: role === 'doctor',
    queryFn: async () => (await api.get('/doctors/me/profile')).data.data, staleTime: 300000, retry: false,
  });

  const go = (path: string) => { onNav(path); setMobileOpen(false); };
  const switchTo = (m: { id: string; name: string } | null) => { ActAs.set(m); window.location.reload(); };
  const signOut = () => { if (window.confirm('Sign out of Deemona Doctors?')) { ActAs.set(null); logout(); } };

  const roleLabel = role === 'doctor' ? 'Doctor' : role === 'agent' ? 'Field agent' : role === 'admin' ? 'Admin' : 'Patient';
  const members: any[] = fam?.members || [];

  /* The card under the logo: who you're booking for (patients) or your practice (doctors). */
  const context = (() => {
    if (role === 'patient') {
      const who = act ? act.name : `${t('Myself')} (${user?.full_name?.split(' ')[0] || ''})`;
      if (!members.length) return (
        <div className="sb2-ctx click" role="button" tabIndex={0} onClick={() => go('/family')} onKeyDown={e => e.key === 'Enter' && go('/family')}>
          <span><HeartHandshake size={16} /></span>
          <div><b>{t('Booking for')}: {who}</b><small>Add family members</small></div>
          <ChevronDown size={15} />
        </div>
      );
      return (
        <div className={`sb2-ctx click ${act ? 'acting' : ''}`} title={t('Booking for')}>
          <span><UsersRound size={16} /></span>
          <div><b>{who}</b><small>{t('Booking for')}{act ? ` · ${members.find(m => m.user_id === act.id)?.relation || 'family'}` : ''}</small></div>
          <ChevronDown size={15} />
          <select aria-label={t('Booking for')} value={act?.id || ''}
            onChange={e => { const m = members.find(x => x.user_id === e.target.value); switchTo(m ? { id: m.user_id, name: m.full_name } : null); }}>
            <option value="">{t('Myself')} ({user?.full_name?.split(' ')[0]})</option>
            {members.map(m => <option key={m.user_id} value={m.user_id} disabled={m.consent_needed}>{m.full_name} · {m.relation}{m.consent_needed ? ' (consent needed)' : ''}</option>)}
          </select>
        </div>
      );
    }
    if (role === 'doctor') {
      const verified = docProfile?.profile_status === 'verified';
      return (
        <div className="sb2-ctx click" role="button" tabIndex={0} onClick={() => go('/verification')} onKeyDown={e => e.key === 'Enter' && go('/verification')}>
          <span><BriefcaseMedical size={16} /></span>
          <div><b>Doctor workspace</b><small>{docProfile ? (verified ? 'Verified practitioner' : 'Verification pending') : 'Your practice'}</small></div>
          <ChevronDown size={15} />
        </div>
      );
    }
    return null;
  })();

  const btn = (it: Item, top = false) => (
    <button key={`${it.path}-${it.label}`} className={`${top ? 'top ' : ''}${current === it.path ? 'on' : ''}`} onClick={() => go(it.path)} aria-current={current === it.path ? 'page' : undefined}>
      <it.Icon size={18} strokeWidth={current === it.path ? 2.3 : 1.9} /> {t(it.label)}
    </button>
  );

  return (
    <>
      <style>{CSS}</style>
      {/* Mobile menu button (shown by the global CSS on small screens) */}
      <button onClick={() => setMobileOpen(o => !o)} className="mobile-menu-btn sb2-burger" style={{ display: 'none', visibility: mobileOpen ? 'hidden' : 'visible' }} aria-label={mobileOpen ? 'Close menu' : 'Open menu'}>
        {mobileOpen ? <X size={19} /> : <Menu size={19} />}
      </button>
      {mobileOpen && <div onClick={() => setMobileOpen(false)} className="mobile-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(8,12,35,.55)', zIndex: 999, display: 'none' }} />}

      <aside className={`sb2 sidebar-container${mobileOpen ? ' open' : ''}`}>
        <div className="sb2-brand">
          <div className="sb2-logo"><i /><i /><b /></div>
          <span>Deemona<small>Doctors</small></span>
          <button className="sb2-x" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>

        {context}

        <nav className="sb2-nav">
          {btn(menu.top, true)}
          {menu.groups.map(g => (
            <div key={g.title}>
              <div className="sb2-group">{g.title}</div>
              {g.items.map(it => btn(it))}
            </div>
          ))}
          <div className="sb2-group">Other</div>
          <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}><Languages size={18} /> {lang === 'hi' ? 'English' : 'हिंदी'}</button>
          <button onClick={signOut}><LogOut size={18} /> {t('Sign out')}</button>
        </nav>

        <button className="sb2-me" onClick={() => go('/profile')}>
          <span>{initials}</span>
          <div><b>{user?.full_name}</b><small>{act ? `Acting for ${act.name.split(' ')[0]}` : roleLabel}</small></div>
        </button>
      </aside>
    </>
  );
}
