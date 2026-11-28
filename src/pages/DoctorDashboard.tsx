import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../store';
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
    { icon:'📅', label:"Today's appointments", value: dashboard?.today_count ?? 0,        color:'#2563EB' },
    { icon:'🗓️', label:'Upcoming',             value: dashboard?.upcoming_count ?? 0,      color:'var(--primary)' },
    { icon:'👥', label:'Total consultations',  value: dashboard?.total_consultations ?? 0, color:'#7C3AED' },
    { icon:'⭐', label:'Avg rating',           value: dashboard?.avg_rating ? parseFloat(String(dashboard.avg_rating)).toFixed(1) : '—', color:'#F59E0B' },
  ];

  const ACTIONS = [
    { icon:'📅', label:'Appointments', sub:'View & manage',     path:'/appointments' },
    { icon:'👥', label:'Patients',     sub:'Patient records',   path:'/patients' },
    { icon:'👤', label:'Profile',      sub:'Update details',    path:'/profile' },
    { icon:'⏰', label:'Availability', sub:'Set your schedule', path:'/schedule' },
  ];

  return (
    <div className="ddb-page">
      <div className="ddb-topline"><div><div className="ddb-eyebrow">DEEMONA DOCTORS · PRACTITIONER WORKSPACE</div><p className="ddb-greeting">{greeting},</p><h1>{user?.full_name || 'Doctor'} <span>✦</span></h1><p className="ddb-subtitle">Here’s your practice overview for today.</p></div><div className="ddb-date"><span>YOUR WORKSPACE</span><b>{new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'})}</b></div></div>

      <section className="ddb-hero">
        <div className="ddb-hero-content"><span className="ddb-hero-tag"><i/> YOUR PRACTICE AT A GLANCE</span><h2>Thoughtful care.<br/><em>Better connections.</em></h2><p>Manage consultations, stay connected with patients and keep your practice moving.</p><button onClick={() => onNav('/appointments')}>View appointments <b>→</b></button></div>
        <div className="ddb-hero-art"><div className="ddb-orbit orbit-one"/><div className="ddb-orbit orbit-two"/><div className="ddb-hero-cross">✚</div><div className="ddb-hero-glow"/></div>
      </section>

      <div className="ddb-instant"><InstantRequestsPanel onAccepted={() => onNav('/appointments')} /></div>

      <section className="ddb-stats">
        {STATS.map((s, i) => <div className={`ddb-stat stat-${i}`} key={s.label}><div className="ddb-stat-top"><span className="ddb-stat-icon">{s.icon}</span><span className="ddb-stat-label">{s.label}</span></div><strong>{s.value}</strong><small>{i===0?'Scheduled for today':i===1?'Ready on your calendar':i===2?'Across your practice':'Patient experience'}</small></div>)}
      </section>

      <div className="ddb-content-grid">
        <div className="ddb-main-column">
          <section className="ddb-panel">
            <div className="ddb-panel-heading"><div><span className="ddb-eyebrow">YOUR SCHEDULE</span><h2>Upcoming appointments</h2><p>Stay prepared for your next patient conversations.</p></div><button onClick={() => onNav('/appointments')}>View all <b>→</b></button></div>
            {!dashboard?.upcoming_appointments?.length ? <div className="ddb-empty"><div>▦</div><b>Your schedule is clear</b><span>No upcoming appointments at the moment.</span></div> : <div className="ddb-appointments">{dashboard.upcoming_appointments.slice(0,5).map((a: any) => <div className="ddb-appointment" key={a.id}><div className="ddb-patient-avatar">{a.patient_name?.split(' ').map((w: string) => w[0]).slice(0,2).join('') || 'P'}</div><div className="ddb-patient-info"><b>{a.patient_name || 'Patient'}</b><span>{a.consult_type || 'Consultation'} <i>·</i> {a.appt_date?.slice(0,10)}</span></div><div className="ddb-appt-time">{a.appt_time?.slice(0,5)}</div><span className={`ddb-status status-${String(a.status || '').toLowerCase().replace(/[^a-z]/g,'')}`}>{a.status}</span></div>)}</div>}
          </section>

          {reviews && reviews.length > 0 && <section className="ddb-panel ddb-reviews"><div className="ddb-panel-heading"><div><span className="ddb-eyebrow">PATIENT VOICES</span><h2>Recent reviews</h2><p>Feedback shared by people you've cared for.</p></div><span className="ddb-review-count">★ {reviews.length} review{reviews.length === 1 ? '' : 's'}</span></div><div className="ddb-review-list">{reviews.slice(0,3).map((r: any) => <article className="ddb-review" key={r.id}><div className="ddb-review-avatar">{r.patient_name?.split(' ').map((w: string) => w[0]).slice(0,2).join('') || 'P'}</div><div className="ddb-review-body"><div className="ddb-review-head"><b>{r.patient_name}</b><span>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</span></div>{r.review_text && <p>{r.review_text}</p>}<small>{new Date(r.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</small></div></article>)}</div></section>}
        </div>

        <aside className="ddb-side-column">
          <section className="ddb-panel ddb-actions-panel"><div className="ddb-panel-heading compact"><div><span className="ddb-eyebrow">WORKSPACE TOOLS</span><h2>Quick actions</h2></div></div><div className="ddb-action-list">{ACTIONS.map((a, i) => <button key={a.label} onClick={() => onNav(a.path)}><span className={`ddb-action-icon action-${i}`}>{a.icon}</span><span><b>{a.label}</b><small>{a.sub}</small></span><i>→</i></button>)}</div></section>
          <section className="ddb-care-card"><div className="ddb-care-symbol">✦</div><span>CARE, CONNECT, GROW</span><h3>Your practice makes<br/>a difference.</h3><p>Every thoughtful interaction helps build a healthier, more connected community.</p><div className="ddb-care-line"/></section>
        </aside>
      </div>
      <style>{`
        .ddb-page{max-width:1320px;margin:0 auto;padding:30px clamp(16px,3vw,38px) 50px;color:#171d49;font-family:Inter,ui-sans-serif,system-ui,sans-serif}.ddb-topline{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:22px}.ddb-eyebrow{font-size:11px;letter-spacing:1.65px;font-weight:850;color:#8262c7}.ddb-greeting{font-size:12px;color:#8988a6;margin:13px 0 2px}.ddb-topline h1{font-size:30px;letter-spacing:-1px;margin:0;color:#171d49}.ddb-topline h1 span{color:#8a54e7;font-size:19px}.ddb-subtitle{font-size:12.5px;color:#8585a5;margin:7px 0 0}.ddb-date{text-align:right;padding:12px 15px;background:#fff;border:1px solid #e9e5f4;border-radius:13px}.ddb-date span{display:block;font-size:10px;letter-spacing:1.3px;color:#9a96b4;margin-bottom:5px}.ddb-date b{font-size:12.5px;color:#44496e}
        .ddb-hero{position:relative;overflow:hidden;min-height:220px;border-radius:23px;background:radial-gradient(circle at 78% 20%,#5143b8 0,transparent 32%),linear-gradient(112deg,#111943 0%,#20245f 60%,#342477 100%);color:#fff;padding:28px 34px;display:flex;align-items:center;box-shadow:0 17px 40px #1c205d24}.ddb-hero-content{position:relative;z-index:2;max-width:490px}.ddb-hero-tag{font-size:10px;letter-spacing:1.5px;color:#c4c8ef;font-weight:800}.ddb-hero-tag i{display:inline-block;width:6px;height:6px;border-radius:50%;background:#54ddb6;margin-right:7px;box-shadow:0 0 0 4px #54ddb622}.ddb-hero h2{font-size:29px;line-height:1.1;letter-spacing:-1px;margin:13px 0 9px}.ddb-hero h2 em{font-style:normal;color:#bda0ff}.ddb-hero p{font-size:12.5px;color:#c6cbed;line-height:1.65;max-width:350px;margin:0 0 16px}.ddb-hero button{border:0;background:#fff;color:#322b73;border-radius:10px;padding:10px 13px;font-size:12px;font-weight:800;cursor:pointer}.ddb-hero button b{padding-left:13px;color:#7443d4}.ddb-hero-art{position:absolute;right:6%;top:0;width:290px;height:100%;display:grid;place-items:center}.ddb-orbit{position:absolute;width:180px;height:180px;border:1px solid #c5b4ff42;border-radius:50%;box-shadow:0 0 0 25px #bca9ff0c,0 0 0 52px #bca9ff08}.orbit-two{width:115px;height:115px;border-color:#c7baff65}.ddb-hero-cross{position:relative;width:70px;height:70px;border-radius:23px;background:linear-gradient(135deg,#a34cf4,#3970fa);display:grid;place-items:center;font-size:31px;box-shadow:0 15px 40px #0b123d80,0 0 45px #9e62ff55}.ddb-hero-glow{position:absolute;width:180px;height:40px;background:#8c5cf4;filter:blur(35px);bottom:28px;opacity:.35}
        .ddb-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0 20px}.ddb-stat{background:#fff;border:1px solid #e9e5f4;border-radius:16px;padding:15px 16px;box-shadow:0 5px 18px #211b5207}.ddb-stat-top{display:flex;align-items:center;gap:8px}.ddb-stat-icon{width:30px;height:30px;border-radius:10px;background:#f0ebff;display:grid;place-items:center;font-size:15px}.ddb-stat-label{font-size:12px;color:#777b9e;font-weight:650}.ddb-stat strong{display:block;font-size:27px;letter-spacing:-.8px;color:#202452;margin:9px 0 1px}.ddb-stat small{font-size:11px;color:#a09db7}.ddb-stat.stat-0 .ddb-stat-icon{background:#eaf0ff}.ddb-stat.stat-1 .ddb-stat-icon{background:#f0eaff}.ddb-stat.stat-2 .ddb-stat-icon{background:#e9f6ff}.ddb-stat.stat-3 .ddb-stat-icon{background:#fff4e5}
        .ddb-instant:empty{display:none}.ddb-instant{margin-top:16px}.ddb-content-grid{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(260px,.85fr);gap:16px;align-items:start}.ddb-main-column,.ddb-side-column{display:flex;flex-direction:column;gap:16px}.ddb-panel{background:#fff;border:1px solid #e9e5f4;border-radius:17px;padding:19px;box-shadow:0 5px 20px #211b5207}.ddb-panel-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px}.ddb-panel-heading h2{font-size:15px;margin:5px 0 3px;letter-spacing:-.25px}.ddb-panel-heading p{font-size:12px;color:#9290ac;margin:0}.ddb-panel-heading>button{border:0;background:#f1edff;color:#6845bc;border-radius:9px;padding:8px 10px;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap}.ddb-panel-heading>button b{padding-left:7px}.ddb-appointments{display:flex;flex-direction:column}.ddb-appointment{display:flex;align-items:center;gap:11px;padding:12px 0;border-top:1px solid #f0edf7}.ddb-appointment:first-child{border-top:0;padding-top:0}.ddb-patient-avatar,.ddb-review-avatar{width:37px;height:37px;border-radius:13px;background:linear-gradient(135deg,#eee8ff,#e5edff);color:#6849b7;display:grid;place-items:center;font-size:12px;font-weight:850;flex-shrink:0}.ddb-patient-info{flex:1;min-width:0}.ddb-patient-info b{display:block;font-size:12.5px;color:#34385e}.ddb-patient-info span{display:block;font-size:11px;color:#9391ac;margin-top:4px}.ddb-patient-info i{font-style:normal;padding:0 4px}.ddb-appt-time{font-size:12.5px;font-weight:800;color:#4c4d78;background:#f5f3fb;border-radius:8px;padding:7px 8px}.ddb-status{font-size:10px;font-weight:800;text-transform:capitalize;padding:6px 8px;border-radius:20px;background:#f1edff;color:#7250bd}.ddb-empty{display:flex;flex-direction:column;align-items:center;padding:28px 10px;color:#9693ad;gap:7px}.ddb-empty div{width:42px;height:42px;border-radius:14px;background:#f0edff;color:#7852c5;display:grid;place-items:center;font-size:19px}.ddb-empty b{font-size:12.5px;color:#45496c}.ddb-empty span{font-size:12px}
        .ddb-action-list{display:flex;flex-direction:column}.ddb-action-list button{display:flex;align-items:center;gap:11px;padding:12px 0;border:0;border-top:1px solid #f0edf7;background:transparent;text-align:left;cursor:pointer}.ddb-action-list button:first-child{border-top:0;padding-top:0}.ddb-action-icon{width:37px;height:37px;border-radius:12px;display:grid;place-items:center;background:#f0eaff;font-size:16px}.action-1{background:#eaf1ff}.action-2{background:#f2eaff}.action-3{background:#fff3e5}.ddb-action-list button>span:nth-child(2){flex:1}.ddb-action-list b{display:block;font-size:12.5px;color:#34385e}.ddb-action-list small{display:block;font-size:11px;color:#9996b0;margin-top:4px}.ddb-action-list button>i{font-style:normal;color:#9b91bd;font-size:17px}.ddb-care-card{position:relative;overflow:hidden;padding:20px;border-radius:17px;background:linear-gradient(145deg,#282264,#49318c);color:#fff}.ddb-care-symbol{width:35px;height:35px;border-radius:12px;background:#ffffff18;display:grid;place-items:center;font-size:19px;color:#d4baff;margin-bottom:15px}.ddb-care-card>span{font-size:10px;letter-spacing:1.5px;color:#c9baff;font-weight:800}.ddb-care-card h3{font-size:19px;line-height:1.2;letter-spacing:-.5px;margin:9px 0}.ddb-care-card p{font-size:12px;line-height:1.7;color:#d4d0f0;margin:0;max-width:230px}.ddb-care-line{position:absolute;width:120px;height:120px;border:1px solid #c3a9ff30;border-radius:50%;right:-55px;bottom:-60px;box-shadow:0 0 0 18px #c3a9ff0b}
        .ddb-review-count{white-space:nowrap;font-size:12px;color:#a06b20;background:#fff5e5;border-radius:20px;padding:7px 10px}.ddb-review-list{display:flex;flex-direction:column;gap:12px}.ddb-review{display:flex;gap:10px;padding-top:12px;border-top:1px solid #f0edf7}.ddb-review:first-child{border-top:0;padding-top:0}.ddb-review-avatar{width:33px;height:33px}.ddb-review-body{flex:1;min-width:0}.ddb-review-head{display:flex;justify-content:space-between;gap:10px}.ddb-review-head b{font-size:12.5px;color:#393d62}.ddb-review-head span{font-size:12.5px;color:#f0a72d;letter-spacing:1px}.ddb-review-body p{font-size:12px;color:#737796;line-height:1.6;margin:6px 0}.ddb-review-body small{font-size:11px;color:#a19eb7}
        @media(max-width:850px){.ddb-instant:empty{display:none}.ddb-instant{margin-top:16px}.ddb-content-grid{grid-template-columns:1fr}.ddb-side-column{display:grid;grid-template-columns:1fr 1fr}.ddb-hero-art{right:0;opacity:.7}}@media(max-width:600px){.ddb-page{padding:22px 14px 35px}.ddb-topline{align-items:flex-start}.ddb-date{display:none}.ddb-topline h1{font-size:25px}.ddb-hero{padding:24px 20px;min-height:205px}.ddb-hero h2{font-size:25px}.ddb-hero-art{right:-95px;opacity:.35}.ddb-stats{grid-template-columns:repeat(2,1fr);gap:8px}.ddb-stat{padding:12px}.ddb-stat strong{font-size:23px}.ddb-instant:empty{display:none}.ddb-instant{margin-top:16px}.ddb-content-grid{grid-template-columns:1fr}.ddb-side-column{display:flex}.ddb-panel{padding:15px}.ddb-appointment{gap:8px;flex-wrap:wrap}.ddb-status{margin-left:auto}}
      `}</style>
    </div>
  );
}
