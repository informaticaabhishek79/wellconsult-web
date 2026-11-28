import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useState } from 'react';
import { rupees } from '../utils/checkout';
import { CalendarCheck, CheckCircle2, Star, IndianRupee, Wallet, Landmark, Info, TrendingUp, Clock, Video, MessageSquare, Phone, Sparkles } from 'lucide-react';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

const PERIODS = [
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'year', label: 'This year' },
] as const;

const STATUS: Record<string, { bg: string; fg: string }> = {
  completed: { bg: '#ECFDF5', fg: '#047857' },
  confirmed: { bg: '#EEF2FF', fg: '#4338CA' },
  booked:    { bg: '#F5F3FF', fg: '#6D28D9' },
  cancelled: { bg: '#FEF2F2', fg: '#B91C1C' },
};

const typeIcon = (t: string) => t === 'video' ? <Video size={14} /> : t === 'phone' ? <Phone size={14} /> : <MessageSquare size={14} />;

export default function DoctorEarningsDashboard() {
  const [period, setPeriod] = useState<'week'|'month'|'year'>('month');

  const { data: stats, isLoading } = useQuery({
    queryKey: ['doctor-earnings', period],
    queryFn: async () => {
      const { data } = await api.get(`/doctors/me/earnings?period=${period}`);
      return data.data;
    },
  });

  const { data: history } = useQuery({
    queryKey: ['doctor-earnings-history', period],
    queryFn: async () => {
      const { data } = await api.get(`/doctors/me/earnings/history?period=${period}`);
      return data.data as any[] || [];
    },
  });

  const { data: balance } = useQuery({
    queryKey: ['doctor-balance'],
    queryFn: async () => (await api.get('/billing/doctor/balance')).data.data,
  });

  // All amounts from the server are in paise; net figures already have the accepted commission removed.
  const netEarnings = Number(stats?.total_earnings || 0);
  const grossEarnings = Number(stats?.gross_earnings || 0);
  const commission = Number(stats?.platform_commission || 0);
  const pendingEarnings = Number(stats?.pending_earnings || 0);
  const totalConsultations = parseInt(stats?.total_consultations || 0);
  const completedConsultations = parseInt(stats?.completed_consultations || 0);
  const avgRating = stats?.avg_rating || 0;

  const earned = Number(balance?.earned_paise || 0);
  const due = Number(balance?.balance_paise || 0);
  const paid = Number(balance?.paid_out_paise || 0);
  const paidPct = earned > 0 ? Math.min(100, Math.round((paid / earned) * 100)) : 0;
  const periodLabel = PERIODS.find(p => p.id === period)!.label.toLowerCase();

  const STATS = [
    { Icon: CalendarCheck, bg: '#EEF2FF', fg: '#4F46E5', label: 'Total consultations', value: totalConsultations },
    { Icon: CheckCircle2,  bg: '#ECFDF5', fg: '#059669', label: 'Completed', value: completedConsultations },
    { Icon: Star,          bg: '#FFF7E6', fg: '#D97706', label: 'Average rating', value: avgRating ? parseFloat(avgRating).toFixed(1) : '—' },
    { Icon: IndianRupee,   bg: '#F5F3FF', fg: '#7C3AED', label: 'Avg per session', value: completedConsultations > 0 ? rupees(Math.round(netEarnings/completedConsultations)) : '₹0' },
  ];

  return (
    <div className="de-page">
      <style>{CSS}</style>

      {/* Hero */}
      <section className="de-hero">
        <div className="de-hero-main">
          <div className="de-eyebrow"><Sparkles size={13} /> Practice finance</div>
          <h1>Your earnings</h1>
          <p className="de-hero-sub">Revenue from consultations, your platform commission and payouts — all in one place.</p>
          <div className="de-periods" role="tablist">
            {PERIODS.map(p => (
              <button key={p.id} role="tab" aria-selected={period === p.id} className={period === p.id ? 'on' : ''} onClick={() => setPeriod(p.id)}>{p.label}</button>
            ))}
          </div>
          <div className="de-net-label">Net earnings · {periodLabel}</div>
          <div className="de-net">{isLoading ? <span className="de-skel" style={{ width: 200, height: 46 }} /> : rupees(netEarnings)}</div>
          <div className="de-chips">
            <span>Gross fees <b>{rupees(grossEarnings)}</b></span>
            <span>Platform commission <b>−{rupees(commission)}</b></span>
            {pendingEarnings > 0 && <span><Clock size={12} /> Confirmed, not yet completed <b>{rupees(pendingEarnings)}</b></span>}
          </div>
        </div>
        <StockPhoto src={PHOTOS.earnings} w={800} alt="Doctor reviewing a patient's records" className="de-hero-photo" position="center 30%">
          <div className="de-photo-chip">
            <span className="de-chip-icon"><Wallet size={16} /></span>
            <div><small>Balance due to you</small><b>{rupees(due)}</b></div>
          </div>
        </StockPhoto>
      </section>

      {/* Stats */}
      <section className="de-stats">
        {STATS.map(s => (
          <div key={s.label} className="de-stat">
            <span className="de-stat-icon" style={{ background: s.bg, color: s.fg }}><s.Icon size={20} /></span>
            <div>
              <strong>{isLoading ? '…' : s.value}</strong>
              <small>{s.label}</small>
            </div>
          </div>
        ))}
      </section>

      <div className="de-grid">
        {/* History */}
        <section className="de-card">
          <div className="de-card-head">
            <div><div className="de-kicker">Consultation history</div><h2>Fees {periodLabel}</h2></div>
            <span className="de-count">{(history || []).length} records</span>
          </div>
          {(!history || history.length === 0) ? (
            <div className="de-empty">
              <span><CalendarCheck size={24} /></span>
              <b>No consultations in this period</b>
              <small>Completed paid consultations will appear here.</small>
            </div>
          ) : (
            <div className="de-table">
              <div className="de-row de-row-head"><span>Patient</span><span>Date</span><span>Status</span><span>Fee</span></div>
              {history.map((item: any) => {
                const st = STATUS[item.status] || { bg: '#F3F4F6', fg: '#374151' };
                const initials = item.patient_name?.split(' ').map((w: string) => w[0]).slice(0, 2).join('') || 'P';
                return (
                  <div key={item.id} className="de-row">
                    <div className="de-patient">
                      <span className="de-avatar">{initials}</span>
                      <div><b>{item.patient_name}</b><small>{typeIcon(item.consult_type)} {item.consult_type}</small></div>
                    </div>
                    <span className="de-date">{new Date(item.appt_date).toLocaleDateString('en-IN', { day:'numeric', month:'short' })}</span>
                    <span><i className="de-status" style={{ background: st.bg, color: st.fg }}>{item.status}</i></span>
                    <span className="de-fee">{rupees(item.fee || 0)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Side */}
        <aside className="de-side">
          <section className="de-card">
            <div className="de-card-head"><div><div className="de-kicker">Payouts</div><h2>Your balance</h2></div><span className="de-bank"><Landmark size={18} /></span></div>
            <div className="de-balance">
              <div><small>Total earned on Deemona</small><b>{rupees(earned)}</b></div>
              <div className="due"><small>Balance due to you</small><b>{rupees(due)}</b></div>
            </div>
            <div className="de-progress-label"><span>Paid out so far</span><b>{rupees(paid)}</b></div>
            <div className="de-progress"><i style={{ width: `${paidPct}%` }} /></div>
            <div className="de-note"><Info size={15} /><span>Earnings are credited when you mark a paid consultation complete. Your accepted platform commission is deducted; payouts are recorded by Deemona and shown here.</span></div>
          </section>

          <StockPhoto src={PHOTOS.doctor} w={600} alt="Smiling doctor" className="de-grow" position="center 20%">
            <div className="de-grow-overlay">
              <span className="de-grow-icon"><TrendingUp size={17} /></span>
              <h3>Grow your practice</h3>
              <ul>
                <li>Keep your weekly hours up to date</li>
                <li>Reply to patient questions quickly</li>
                <li>Send a care plan after every visit</li>
              </ul>
            </div>
          </StockPhoto>
        </aside>
      </div>
    </div>
  );
}

const CSS = `
.de-page{max-width:1180px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.de-page *{box-sizing:border-box}
.de-hero{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(260px,.75fr);gap:0;border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:20px;color:#fff}
.de-hero-main{padding:30px 32px 28px}
.de-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.de-hero h1{font-size:32px;letter-spacing:-.8px;margin:14px 0 6px;color:#fff;font-weight:800}
.de-hero-sub{font-size:14px;line-height:1.6;color:#E4DDFF;margin:0 0 18px;max-width:440px}
.de-periods{display:inline-flex;gap:4px;padding:4px;border-radius:14px;background:rgba(255,255,255,.14);margin-bottom:22px}
.de-periods button{border:0;background:transparent;color:#EDE9FE;font-size:13px;font-weight:700;padding:8px 14px;border-radius:10px;cursor:pointer;font-family:inherit}
.de-periods button.on{background:#fff;color:#5B21B6;box-shadow:0 4px 12px rgba(30,20,90,.2)}
.de-net-label{font-size:13px;color:#DDD6FE;font-weight:600}
.de-net{font-size:50px;font-weight:850;letter-spacing:-1.5px;line-height:1.1;margin:4px 0 14px}
.de-chips{display:flex;flex-wrap:wrap;gap:8px}
.de-chips span{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:#EDE9FE;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);padding:7px 11px;border-radius:10px}
.de-chips b{color:#fff}
.de-hero-photo{min-height:300px}
.de-hero-photo:before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(91,59,234,.55) 0%,rgba(91,59,234,0) 40%);z-index:1}
.de-photo-chip{position:absolute;z-index:2;left:18px;bottom:18px;display:flex;align-items:center;gap:10px;background:#fff;color:#1B1446;padding:11px 15px 11px 11px;border-radius:16px;box-shadow:0 14px 30px rgba(20,14,70,.25)}
.de-chip-icon{width:36px;height:36px;border-radius:11px;background:#F1ECFF;color:#6D28D9;display:grid;place-items:center}
.de-photo-chip small{display:block;font-size:11.5px;color:#6B6890}
.de-photo-chip b{font-size:17px}
.de-skel{display:inline-block;border-radius:10px;background:rgba(255,255,255,.2)}
.de-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:20px}
.de-stat{display:flex;align-items:center;gap:13px;background:#fff;border:1px solid #ECE8F7;border-radius:18px;padding:16px 18px;box-shadow:0 6px 18px rgba(40,30,110,.05)}
.de-stat-icon{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;flex-shrink:0}
.de-stat strong{display:block;font-size:23px;font-weight:800;letter-spacing:-.5px;color:#1B1446}
.de-stat small{display:block;font-size:12.5px;color:#6B6890;margin-top:2px}
.de-grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(280px,.9fr);gap:18px;align-items:start}
.de-side{display:flex;flex-direction:column;gap:18px}
.de-card{background:#fff;border:1px solid #ECE8F7;border-radius:22px;padding:20px 22px;box-shadow:0 6px 20px rgba(40,30,110,.05)}
.de-card-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:16px}
.de-kicker{font-size:11px;letter-spacing:1.3px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.de-card h2{font-size:18px;margin:4px 0 0;color:#1B1446;letter-spacing:-.3px}
.de-count{font-size:12px;font-weight:700;color:#6D28D9;background:#F3EEFF;padding:6px 11px;border-radius:999px;white-space:nowrap}
.de-bank{width:40px;height:40px;border-radius:13px;background:#F3EEFF;color:#6D28D9;display:grid;place-items:center}
.de-table{display:flex;flex-direction:column}
.de-row{display:grid;grid-template-columns:minmax(0,1fr) 80px 110px 90px;gap:12px;align-items:center;padding:12px 4px;border-top:1px solid #F1EEF9}
.de-row-head{border-top:0;padding-top:0;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#9A97B5}
.de-row-head span:last-child,.de-fee{text-align:right}
.de-patient{display:flex;align-items:center;gap:11px;min-width:0}
.de-avatar{width:38px;height:38px;border-radius:12px;background:linear-gradient(135deg,#EDE7FF,#E0E7FF);color:#5B21B6;display:grid;place-items:center;font-size:12.5px;font-weight:800;flex-shrink:0}
.de-patient b{display:block;font-size:14px;color:#1B1446;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.de-patient small{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#8A87A8;text-transform:capitalize;margin-top:2px}
.de-date{font-size:13px;color:#4A4870}
.de-status{font-style:normal;display:inline-block;font-size:11.5px;font-weight:700;padding:5px 10px;border-radius:999px;text-transform:capitalize}
.de-fee{font-size:14.5px;font-weight:800;color:#5B21B6}
.de-empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:36px 10px;text-align:center}
.de-empty span{width:54px;height:54px;border-radius:17px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:6px}
.de-empty b{font-size:15px;color:#1B1446}
.de-empty small{font-size:13px;color:#8A87A8}
.de-balance{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px}
.de-balance>div{border-radius:15px;padding:13px 14px;background:#F7F5FF;border:1px solid #EEE9FF}
.de-balance>div.due{background:linear-gradient(135deg,#7C3AED,#5B3BEA);border:0}
.de-balance small{display:block;font-size:12px;color:#6B6890;margin-bottom:5px}
.de-balance b{font-size:19px;color:#1B1446}
.de-balance .due small{color:#E4DDFF}.de-balance .due b{color:#fff}
.de-progress-label{display:flex;justify-content:space-between;font-size:13px;color:#4A4870;margin-bottom:7px}
.de-progress{height:8px;border-radius:99px;background:#F1EEF9;overflow:hidden;margin-bottom:16px}
.de-progress i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#7C3AED,#4F46E5)}
.de-note{display:flex;gap:9px;font-size:12.5px;line-height:1.55;color:#5B5880;background:#FAF8FF;border:1px solid #EEE9FF;border-radius:13px;padding:11px 12px}
.de-note svg{flex-shrink:0;color:#7C3AED;margin-top:2px}
.de-grow{border-radius:22px;min-height:300px;box-shadow:0 12px 28px rgba(40,30,110,.12)}
.de-grow-overlay{position:absolute;inset:0;padding:20px;display:flex;flex-direction:column;justify-content:flex-end;background:linear-gradient(180deg,rgba(27,20,70,0) 20%,rgba(27,20,70,.92) 78%);color:#fff}
.de-grow-icon{width:36px;height:36px;border-radius:11px;background:rgba(255,255,255,.18);display:grid;place-items:center;margin-bottom:10px;backdrop-filter:blur(6px)}
.de-grow h3{margin:0 0 8px;font-size:18px;color:#fff}
.de-grow ul{margin:0;padding-left:18px;font-size:13px;line-height:1.75;color:#E4DDFF}
@media(max-width:980px){.de-hero{grid-template-columns:1fr}.de-hero-photo{min-height:220px}.de-hero-photo:before{background:linear-gradient(180deg,rgba(91,59,234,.5),rgba(91,59,234,0) 45%)}.de-grid{grid-template-columns:1fr}.de-side{display:grid;grid-template-columns:1fr 1fr}}
@media(max-width:700px){.de-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.de-stat{padding:13px;gap:10px}.de-stat-icon{width:38px;height:38px}.de-stat strong{font-size:19px}.de-side{display:flex}.de-hero-main{padding:24px 20px}.de-hero h1{font-size:27px}.de-net{font-size:40px}.de-card{padding:17px 15px}
.de-row{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px}.de-row-head{display:none}.de-date{grid-column:1;font-size:12px;padding-left:49px;margin-top:-4px}.de-fee{grid-row:1;grid-column:2}.de-row>span:nth-child(3){grid-column:2;grid-row:2;text-align:right}}
`;
