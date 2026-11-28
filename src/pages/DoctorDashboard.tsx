import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../store';
import { Calendar, CalendarClock, Users, Star, UserCog, Clock, ChevronRight, Stethoscope } from 'lucide-react';
import { Person } from '../components/Illustrations';
import InstantRequestsPanel from '../components/InstantRequestsPanel';

export default function DoctorDashboard({ onNav }: { onNav: (path: string) => void }) {
  const { user } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const { data: dashboard } = useQuery({
    queryKey: ['doctor-dashboard'],
    queryFn: async () => { const { data } = await api.get('/doctors/me/dashboard'); return data.data; },
  });

  const { data: reviews } = useQuery({
    queryKey: ['doctor-my-reviews'],
    queryFn: async () => {
      try {
        const profile = await api.get('/doctors/me/profile');
        const doctorId = profile.data?.data?.id;
        if (!doctorId) return [];
        const { data } = await api.get(`/reviews/doctor/${doctorId}`);
        return data.data as any[] || [];
      } catch { return []; }
    },
  });

  const STATS = [
    { Icon:Calendar, bg:'#E8F0FE', label:"Today's appointments", value: dashboard?.today_count ?? 0, color:'#2563EB' },
    { Icon:CalendarClock, bg:'#E6F4F1', label:'Upcoming', value: dashboard?.upcoming_count ?? 0, color:'#0A7B6C' },
    { Icon:Users, bg:'#F3EBFE', label:'Total consultations', value: dashboard?.total_consultations ?? 0, color:'#7C3AED' },
    { Icon:Star, bg:'#FEF3C7', label:'Avg rating', value: dashboard?.avg_rating ? parseFloat(String(dashboard.avg_rating)).toFixed(1) : '—', color:'#F59E0B' },
  ];

  const ACTIONS = [
    { Icon:Calendar, color:'#2563EB', label:'Appointments', sub:'View & manage', path:'/appointments' },
    { Icon:Users, color:'#7C3AED', label:'Patients', sub:'Patient records', path:'/patients' },
    { Icon:UserCog, color:'#0A7B6C', label:'Profile', sub:'Update details', path:'/profile' },
    { Icon:Clock, color:'#EA580C', label:'Availability', sub:'Set your schedule', path:'/schedule' },
  ];

  return (
    <div className="page-bg">
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 28px 48px' }}>
      {/* Hero */}
      <section className="dd-hero" style={{ marginBottom: 24 }}>
        <div>
          <div style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'8px 14px', borderRadius:999, background:'#fff', border:'1px solid #E1E8F3', fontSize:13, fontWeight:700, color:'#1D4ED8', marginBottom:18 }}>
            <Stethoscope size={15} color="#0A7B6C" /> Doctor dashboard
          </div>
          <h1 style={{ fontFamily:'var(--font-display)', fontSize:'clamp(30px,4vw,46px)', lineHeight:1.08, fontWeight:800, color:'#0F1F4B', letterSpacing:'-0.02em', marginBottom:12 }}>
            {greeting},<br/>
            <span style={{ background:'linear-gradient(90deg,#0A7B6C,#12A58F)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>{user?.full_name}</span>
          </h1>
          <p style={{ fontSize:15, lineHeight:1.6, color:'var(--text-secondary)', maxWidth:460, marginBottom:20 }}>
            {dashboard?.today_count ? `You have ${dashboard.today_count} appointment${dashboard.today_count > 1 ? 's' : ''} today.` : 'No appointments today.'} Keep your schedule and patients in one place.
          </p>
          <div style={{ display:'flex', flexWrap:'wrap', gap:12 }}>
            <button onClick={() => onNav('/appointments')} style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'12px 20px', borderRadius:14, border:'none', background:'linear-gradient(135deg,#0A7B6C,#12A58F)', color:'#fff', fontSize:14, fontWeight:700, cursor:'pointer', boxShadow:'0 10px 22px rgba(10,123,108,.3)' }}>
              <Calendar size={17} /> View appointments
            </button>
            <button onClick={() => onNav('/patients')} style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'12px 20px', borderRadius:14, border:'1px solid #E1E8F3', background:'#fff', color:'#0F1F4B', fontSize:14, fontWeight:700, cursor:'pointer' }}>
              <Users size={17} color="#7C3AED" /> My patients
            </button>
          </div>
        </div>
        <div className="dd-art" style={{ position:'relative', height:260, borderRadius:22, overflow:'hidden', background:'linear-gradient(160deg,#8EC5FC 0%,#4F8EF7 100%)', boxShadow:'0 10px 28px rgba(30,64,120,.14)' }}>
          <svg viewBox="0 0 340 260" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <circle cx="90" cy="60" r="54" fill="rgba(255,255,255,.22)" /><circle cx="290" cy="150" r="40" fill="rgba(255,255,255,.14)" />
            <Person x={80} y={20} w={200} h={240} skin="#D9A57E" hair="#2B1B17" coat="#FFFFFF" shirt="#2563EB" steth />
          </svg>
          <div style={{ position:'absolute', top:14, right:14, padding:'6px 12px', borderRadius:999, background:'#fff', fontSize:12.5, fontWeight:700, color:'#0A7B6C', boxShadow:'0 6px 16px rgba(30,64,120,.15)' }}>
            {dashboard?.today_count ?? 0} today
          </div>
        </div>
      </section>

      <InstantRequestsPanel onAccepted={() => onNav('/appointments')} />

      {/* Stats */}
      <div className="dd-stats" style={{ marginBottom: 28 }}>
        {STATS.map(s => (
          <div key={s.label} className="soft-card" style={{ padding:'16px 18px', display:'flex', alignItems:'center', gap:14 }}>
            <div style={{ width:48, height:48, borderRadius:14, background:s.bg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              <s.Icon size={22} color={s.color} />
            </div>
            <div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#0F1F4B', fontFamily: 'var(--font-display)', lineHeight:1.1 }}>{s.value}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* My ratings */}
      {reviews && reviews.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0F1F4B', marginBottom: 14 }}>
            Patient reviews ({reviews.length})
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {reviews.slice(0, 3).map((r: any) => (
              <div key={r.id} className="soft-card" style={{ padding: '14px 16px', display: 'flex', gap: 12 }}>
                <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: 'var(--primary)', flexShrink: 0 }}>
                  {r.patient_name?.split(' ').map((w: string) => w[0]).slice(0,2).join('') || 'P'}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#0F1F4B' }}>{r.patient_name}</span>
                    <span style={{ color: '#F59E0B', fontSize: 13 }}>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</span>
                  </div>
                  {r.review_text && <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>{r.review_text}</p>}
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    {new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick actions */}
      <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0F1F4B', marginBottom: 14 }}>Quick actions</h2>
      <div className="dd-actions" style={{ marginBottom: 28 }}>
        {ACTIONS.map(a => (
          <button key={a.label} onClick={() => onNav(a.path)} className="soft-card soft-hover" style={{ padding: '16px 12px', textAlign: 'center', fontFamily:'inherit' }}>
            <div style={{ width:42, height:42, margin:'0 auto 8px', borderRadius:13, background:`${a.color}14`, display:'flex', alignItems:'center', justifyContent:'center' }}>
              <a.Icon size={21} color={a.color} />
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0F1F4B' }}>{a.label}</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{a.sub}</div>
          </button>
        ))}
      </div>

      {/* Upcoming */}
      <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0F1F4B', marginBottom: 14 }}>Upcoming appointments</h2>
      {!dashboard?.upcoming_appointments?.length ? (
        <div className="soft-card" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
          No upcoming appointments
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {dashboard.upcoming_appointments.slice(0,5).map((a: any) => (
            <div key={a.id} className="soft-card" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: 'var(--primary)', flexShrink: 0 }}>
                {a.patient_name?.split(' ').map((w: string) => w[0]).slice(0,2).join('') || 'P'}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#0F1F4B' }}>{a.patient_name || 'Patient'}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {a.appt_date?.slice(0,10)} · {a.appt_time?.slice(0,5)} · {a.consult_type}
                </div>
              </div>
              <div style={{ padding: '4px 10px', borderRadius: 999, background: '#ECFDF5', color: '#065F46', fontSize: 11, fontWeight: 700, textTransform: 'capitalize' }}>
                {a.status}
              </div>
              <ChevronRight size={16} color="var(--text-muted)" />
            </div>
          ))}
        </div>
      )}
    </div>
    </div>
  );
}
