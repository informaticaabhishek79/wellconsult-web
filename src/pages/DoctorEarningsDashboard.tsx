import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useState } from 'react';
import { rupees } from '../utils/checkout';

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

  if (isLoading) return <div style={{ padding:40, textAlign:'center', color:'var(--text-muted)' }}>Loading earnings...</div>;

  // All amounts from the server are in paise; net figures already have the accepted commission removed.
  const netEarnings = Number(stats?.total_earnings || 0);
  const grossEarnings = Number(stats?.gross_earnings || 0);
  const commission = Number(stats?.platform_commission || 0);
  const pendingEarnings = Number(stats?.pending_earnings || 0);
  const totalConsultations = parseInt(stats?.total_consultations || 0);
  const completedConsultations = parseInt(stats?.completed_consultations || 0);
  const avgRating = stats?.avg_rating || 0;

  return (
    <div className="dd-redesign" style={{ fontFamily:'var(--font-body)', maxWidth:900, margin:'0 auto', padding:'0 16px' }}>
<style>{`
.dd-redesign{--dd-ink:#151d40;--dd-muted:#7b83a1;--dd-line:#e7e9f5;--dd-violet:#7057e8;--dd-blue:#4569e9;color:var(--dd-ink)!important;font-family:Inter,ui-sans-serif,system-ui,sans-serif!important}
.dd-redesign h1,.dd-redesign h2,.dd-redesign h3{color:#171f43!important;letter-spacing:-.35px}
.dd-redesign input:not([type=checkbox]):not([type=radio]),.dd-redesign textarea,.dd-redesign select{border-radius:11px!important;border-color:#e2e5f2!important;padding:11px 13px!important}
.dd-redesign button{transition:all .18s ease}
.dd-redesign button:not(:disabled):hover{filter:brightness(1.04);transform:translateY(-1px)}
.dd-redesign .dd-search{padding-left:38px!important}.dd-photo-hero{position:relative;overflow:hidden;min-height:176px;border-radius:22px;margin:0 0 24px;padding:26px 30px;display:flex;align-items:center;color:white;background-position:center;background-size:cover}
.dd-photo-hero h1{color:#fff!important;font-size:26px!important;margin:0 0 8px!important}
.dd-photo-hero p{color:#e0e2ff!important;font-size:13px;max-width:560px;line-height:1.6;margin:0}
.dd-photo-hero .dd-eyebrow{font-size:10px;letter-spacing:1.7px;text-transform:uppercase;color:#c9c5ff;font-weight:800;margin-bottom:9px}
.dd-photo-hero-content{position:relative;z-index:1;max-width:650px}
@media(max-width:650px){.de-stats{grid-template-columns:repeat(2,1fr)!important}.de-row{grid-template-columns:1fr 58px 84px 64px!important;gap:8px!important}.dd-redesign .dd-search{padding-left:38px!important}.dd-photo-hero{padding:22px 19px;min-height:150px}.dd-photo-hero h1{font-size:22px!important}}
`}</style>
      <div className="dd-photo-hero" style={{backgroundImage:"linear-gradient(100deg,rgba(15,23,56,.97),rgba(40,39,103,.88) 54%,rgba(76,64,165,.45)),url('https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1100&q=85')"}}><div className="dd-photo-hero-content"><div className="dd-eyebrow">Practitioner workspace · Finance</div><h1>Practice earnings</h1><p>Track consultation revenue, pending payouts and your practice performance in one place.</p></div></div>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:24, flexWrap:'wrap', gap:12 }}>
        <h1 style={{ fontFamily:'var(--font-display)', fontSize:24, fontWeight:800, color:'var(--text-primary)', margin:0 }}>
          💰 Earnings Dashboard
        </h1>
        <div style={{ display:'flex', gap:6 }}>
          {(['week','month','year'] as const).map(p => (
            <button key={p} onClick={() => setPeriod(p)} style={{
              padding:'7px 16px', borderRadius:20, border:'none', fontSize:13, fontWeight:600, cursor:'pointer',
              background: period === p ? 'var(--primary)' : 'var(--bg)',
              color: period === p ? '#fff' : 'var(--text-secondary)',
            }}>
              {p === 'week' ? 'This Week' : p === 'month' ? 'This Month' : 'This Year'}
            </button>
          ))}
        </div>
      </div>

      {/* Main earnings card */}
      <div style={{ background:'linear-gradient(135deg, var(--primary) 0%, #0E9E8A 100%)', borderRadius:'var(--r-xl)', padding:'28px 32px', marginBottom:20, color:'#fff' }}>
        <div style={{ fontSize:13, opacity:0.8, marginBottom:8 }}>Net Earnings ({period === 'week' ? 'This Week' : period === 'month' ? 'This Month' : 'This Year'})</div>
        <div style={{ fontSize:48, fontWeight:800, marginBottom:4 }}>{rupees(netEarnings)}</div>
        <div style={{ display:'flex', gap:20, flexWrap:'wrap' }}>
          <div style={{ fontSize:13, opacity:0.8 }}>Gross fees: {rupees(grossEarnings)}</div>
          <div style={{ fontSize:13, opacity:0.8 }}>Platform commission: −{rupees(commission)}</div>
          {pendingEarnings > 0 && <div style={{ fontSize:13, opacity:0.8 }}>Confirmed, not yet completed: {rupees(pendingEarnings)}</div>}
        </div>
      </div>

      {/* Stats grid */}
      <div className="de-stats" style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:20 }}>
        {[
          { label:'Total Consultations', value:totalConsultations, icon:'📅', color:'#2563EB' },
          { label:'Completed', value:completedConsultations, icon:'✅', color:'#16A34A' },
          { label:'Avg Rating', value:avgRating ? `⭐ ${parseFloat(avgRating).toFixed(1)}` : 'N/A', icon:'⭐', color:'#D97706' },
          { label:'Avg per Session', value:completedConsultations > 0 ? rupees(Math.round(netEarnings/completedConsultations)) : '₹0', icon:'💵', color:'#7C3AED' },
        ].map(s => (
          <div key={s.label} style={{ background:'#fff', borderRadius:'var(--r-lg)', border:'1px solid var(--border)', padding:'16px' }}>
            <div style={{ fontSize:22, marginBottom:4 }}>{s.icon}</div>
            <div style={{ fontSize:20, fontWeight:800, color:s.color }}>{s.value}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Payout info */}
      <div style={{ background:'#fff', borderRadius:'var(--r-lg)', border:'1px solid var(--border)', padding:'16px 18px', marginBottom:20 }}>
        <div style={{ fontSize:14, fontWeight:700, marginBottom:12 }}>💳 Payout Information</div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          <div style={{ padding:'12px', background:'#ECFDF5', borderRadius:'var(--r-md)' }}>
            <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:4 }}>Total earned on Deemona</div>
            <div style={{ fontSize:15, fontWeight:700, color:'#065F46' }}>{rupees(balance?.earned_paise || 0)}</div>
          </div>
          <div style={{ padding:'12px', background:'#EFF6FF', borderRadius:'var(--r-md)' }}>
            <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:4 }}>Balance due to you</div>
            <div style={{ fontSize:15, fontWeight:700, color:'#1D4ED8' }}>{rupees(balance?.balance_paise || 0)}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)' }}>Paid out so far: {rupees(balance?.paid_out_paise || 0)}</div>
          </div>
        </div>
        <div style={{ marginTop:12, padding:'10px 12px', background:'#FFFBEB', borderRadius:'var(--r-md)', fontSize:12, color:'#92400E' }}>
          ℹ️ Earnings are credited when you mark a paid consultation complete. Your accepted platform commission is deducted; payouts are recorded by Deemona and shown here.
        </div>
      </div>

      {/* Consultation history */}
      <div style={{ background:'#fff', borderRadius:'var(--r-lg)', border:'1px solid var(--border)', padding:'16px 18px', marginBottom:32 }}>
        <div style={{ fontSize:14, fontWeight:700, marginBottom:12 }}>📋 Consultation History</div>
        {(!history || history.length === 0) ? (
          <div style={{ textAlign:'center', padding:40 }}>
            <div style={{ fontSize:36, marginBottom:8 }}>📅</div>
            <div style={{ fontSize:13, color:'var(--text-muted)' }}>No consultations in this period</div>
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {/* Header */}
            <div className="de-row" style={{ display:'grid', gridTemplateColumns:'1fr 100px 100px 100px', gap:12, padding:'8px 12px', background:'var(--bg)', borderRadius:'var(--r-md)', fontSize:11, fontWeight:600, color:'var(--text-muted)' }}>
              <span>Patient</span>
              <span>Date</span>
              <span>Type</span>
              <span style={{ textAlign:'right' }}>Fee</span>
            </div>
            {history.map((item: any) => (
              <div key={item.id} className="de-row" style={{ display:'grid', gridTemplateColumns:'1fr 100px 100px 100px', gap:12, padding:'10px 12px', borderRadius:'var(--r-md)', border:'1px solid var(--border)', alignItems:'center' }}>
                <div>
                  <div style={{ fontSize:13, fontWeight:500 }}>{item.patient_name}</div>
                  <div style={{ fontSize:11, color:'var(--text-muted)' }}>{item.consult_type}</div>
                </div>
                <div style={{ fontSize:12, color:'var(--text-secondary)' }}>
                  {new Date(item.appt_date).toLocaleDateString('en-IN', { day:'numeric', month:'short' })}
                </div>
                <div>
                  <span style={{ padding:'2px 8px', borderRadius:20, fontSize:11, fontWeight:600,
                    background: item.status === 'completed' ? '#ECFDF5' : item.status === 'confirmed' ? '#EFF6FF' : '#F3F4F6',
                    color: item.status === 'completed' ? '#065F46' : item.status === 'confirmed' ? '#1D4ED8' : '#374151',
                  }}>
                    {item.status}
                  </span>
                </div>
                <div style={{ fontSize:13, fontWeight:700, color:'var(--primary)', textAlign:'right' }}>
                  {rupees(item.fee || 0)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
