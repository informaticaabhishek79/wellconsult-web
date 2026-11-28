import { useState, useEffect } from 'react';
import { Home, Stethoscope, Bot, Gem, Calendar, Search, MessageCircle, Pill, FolderOpen, ClipboardList, User, LayoutDashboard, BadgeCheck, Users, Wallet, FileText, ShieldCheck, LogOut, Clock, Activity, HeartPulse, UsersRound, LifeBuoy, CalendarClock, Languages } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api, ActAs } from '../api';
import { useT, useLang } from '../i18n';
import { useAuth } from '../store';

const NAV_PATIENT = [
  { Icon:Home, label:'Home',           path:'/home' },
  { Icon:Stethoscope, label:'Doctors Online',  path:'/online' },
  { Icon:Bot, label:'Ask Veda AI',      path:'/veda' },
  { Icon:Gem, label:'Subscription',     path:'/subscription' },
  { Icon:Calendar, label:'Appointments',   path:'/appointments' },
  { Icon:Search, label:'Symptom search', path:'/symptom' },
  { Icon:MessageCircle, label:'Ask a Doctor',   path:'/ask' },
  { Icon:Pill, label:'Prescriptions',  path:'/prescriptions' },
  { Icon:Clock, label:'Medicines',      path:'/medicines' },
  { Icon:Activity, label:'Health Timeline', path:'/timeline' },
  { Icon:HeartPulse, label:'Health Tracker', path:'/tracker' },
  { Icon:UsersRound, label:'Family', path:'/family' },
  { Icon:FolderOpen, label:'My Records',     path:'/records' },
  { Icon:ClipboardList, label:'Medical History', path:'/history' },
  { Icon:LifeBuoy, label:'Help & complaints', path:'/help' },
  { Icon:User, label:'Profile',        path:'/profile' },
];

const NAV_DOCTOR = [
  { Icon:LayoutDashboard, label:'Dashboard',     path:'/dashboard' },
  { Icon:Calendar, label:'Appointments',  path:'/appointments' },
  { Icon:CalendarClock, label:'Schedule',  path:'/schedule' },
  { Icon:MessageCircle, label:'Patient Q&A',   path:'/questions' },
  { Icon:Pill, label:'Prescriptions', path:'/prescriptions' },
  { Icon:BadgeCheck, label:'Verification',  path:'/verification' },
  { Icon:Users, label:'Patients',      path:'/patients' },
  { Icon:Wallet, label:'Earnings',       path:'/earnings' },
  { Icon:LifeBuoy, label:'Help & complaints', path:'/help' },
  { Icon:User, label:'Profile',       path:'/profile' },
];

const NAV_AGENT = [
  { Icon:LayoutDashboard, label:'Dashboard',      path:'/agent' },
  { Icon:Users, label:'My Referrals',   path:'/agent' },
  { Icon:FileText, label:'Documents',      path:'/agent' },
  { Icon:Wallet, label:'Earnings',       path:'/agent' },
  { Icon:User, label:'Profile',        path:'/profile' },
];

const NAV_ADMIN = [
  { Icon:ShieldCheck, label:'Admin Panel', path:'/admin' },
];

export default function Sidebar({ current, onNav }: { current: string; onNav: (path: string) => void }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile menu on nav
  const handleNav = (path: string) => {
    onNav(path);
    setMobileOpen(false);
  };
  const { user, logout } = useAuth();
  const nav = user?.role === 'doctor' ? NAV_DOCTOR : user?.role === 'admin' ? NAV_ADMIN : user?.role === 'agent' ? NAV_AGENT : NAV_PATIENT;
  const initials = user?.full_name?.split(' ').map(w => w[0]).slice(0,2).join('') || '?';
  const t = useT();
  const { lang, setLang } = useLang();
  const act = ActAs.get();
  const { data: fam } = useQuery({
    queryKey: ['family'], enabled: user?.role === 'patient',
    queryFn: async () => (await api.get('/family')).data.data, staleTime: 60000,
  });
  const switchTo = (m: { id: string; name: string } | null) => { ActAs.set(m); window.location.reload(); };

  return (
    <>
      {/* Mobile hamburger button - always rendered, hidden on desktop via CSS */}
      <button onClick={() => setMobileOpen(!mobileOpen)} className="mobile-menu-btn" style={{
        position: 'fixed', top: 12, left: 12, zIndex: 1001,
        width: 40, height: 40, borderRadius: 10,
        background: 'var(--primary)', border: 'none',
        color: '#fff', fontSize: 18, cursor: 'pointer',
        alignItems: 'center', justifyContent: 'center',
        boxShadow: 'var(--shadow-md)',
        display: 'none',  // hidden by default, shown by CSS on mobile
      }}>
        {mobileOpen ? '✕' : '☰'}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div onClick={() => setMobileOpen(false)} className="mobile-overlay" style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 999,
          display: 'none', // shown by CSS on mobile
        }}/>
      )}

      <div className={`sidebar-container${mobileOpen ? ' open' : ''}`} style={{
      width: 248, flexShrink: 0, height: '100vh', position: 'sticky', top: 0,
      background: '#fff', borderRight: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Logo */}
      <div style={{ padding: '20px 16px 16px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 34, height: 34, borderRadius: 8,
            background: 'var(--primary)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', position: 'relative', flexShrink: 0,
          }}>
            <div style={{ position: 'absolute', width: 14, height: 3, background: '#fff', borderRadius: 2 }}/>
            <div style={{ position: 'absolute', width: 3, height: 14, background: '#fff', borderRadius: 2 }}/>
            <div style={{ position: 'absolute', width: 5, height: 5, borderRadius: '50%', background: '#F59E0B', bottom: 5, right: 5 }}/>
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>Deemona Doctors</div>
            <div style={{ fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.06em' }}>HEALTHCARE</div>
          </div>
        </div>
      </div>

      {/* Who we're booking for (family) */}
      {user?.role === 'patient' && fam?.members?.length > 0 && (
        <div style={{ padding: '10px 12px 0' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>{t('Booking for')}</div>
          <select value={act?.id || ''} onChange={e => { const m = fam.members.find((x: any) => x.user_id === e.target.value); switchTo(m ? { id: m.user_id, name: m.full_name } : null); }}
            style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: `1.5px solid ${act ? '#F59E0B' : 'var(--border)'}`, background: act ? '#FFFBEB' : '#fff', fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
            <option value="">{t('Myself')} ({user.full_name?.split(' ')[0]})</option>
            {fam.members.map((m: any) => <option key={m.user_id} value={m.user_id} disabled={m.consent_needed}>{m.full_name} · {m.relation}{m.consent_needed ? ' (consent needed)' : ''}</option>)}
          </select>
        </div>
      )}

      {/* Nav */}
      <nav style={{ flex: 1, padding: '14px 10px', overflowY: 'auto' }}>
        {nav.map(item => {
          const active = current === item.path;
          return (
            <button key={item.path} onClick={() => handleNav(item.path)} style={{
              width: '100%', padding: '11px 12px', borderRadius: 12,
              border: 'none', background: active ? 'var(--primary-light)' : 'transparent',
              display: 'flex', alignItems: 'center', gap: 12,
              fontSize: 14, fontWeight: active ? 600 : 500,
              color: active ? 'var(--primary)' : 'var(--text-secondary)',
              cursor: 'pointer', marginBottom: 2, textAlign: 'left',
              transition: 'all 0.15s',
            }}>
              <item.Icon size={19} strokeWidth={active ? 2.3 : 1.9} />
              {t(item.label)}
              {active && <div style={{ marginLeft: 'auto', width: 5, height: 5, borderRadius: '50%', background: 'var(--primary)' }}/>}
            </button>
          );
        })}
      </nav>

      {/* User + logout */}
      <div style={{ padding: '12px 8px', borderTop: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 'var(--r-md)', background: 'var(--bg)', marginBottom: 6 }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
            {initials}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.full_name}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{user?.role}</div>
          </div>
        </div>
        <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} style={{
          width: '100%', padding: '7px', borderRadius: 'var(--r-md)', border: '1px solid var(--border)', marginBottom: 6,
          background: 'transparent', fontSize: 13, color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}><Languages size={14} /> {lang === 'hi' ? 'English' : 'हिंदी'}</button>
        <button onClick={() => { if (window.confirm('Sign out of Deemona Doctors?')) { ActAs.set(null); logout(); } }} style={{
          width: '100%', padding: '8px', borderRadius: 'var(--r-md)', border: '1px solid var(--border)',
          background: 'transparent', fontSize: 13, color: 'var(--text-secondary)',
          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}>
          <LogOut size={15} /> {t('Sign out')}
        </button>
      </div>
    </div>
    </>
  );
}
