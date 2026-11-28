import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../store';
import { api, socketAuth } from '../api';
import { io } from 'socket.io-client';
import { TokenStorage } from '../api';
import { payWithRazorpay, rupees } from '../utils/checkout';

const SPECIALTY_COLORS: Record<string, string> = {
  allopathy:'#2563EB', homeopathy:'#7C3AED', ayurveda:'#0A7B6C',
  yoga:'#EA580C', naturopathy:'#16A34A', unani:'#0369A1',
};

export default function OnlineDoctors({ onBook, onChat, onVideo }: { onBook: (doctorId: string) => void; onChat?: (id: string, name?: string) => void; onVideo?: (id: string, name?: string) => void }) {
  const { user } = useAuth();
  const [onlineStatus, setOnlineStatus] = useState<Record<string, boolean>>({});
  const [picked, setPicked] = useState<any>(null);                 // doctor chosen for an instant consult
  const [ctype, setCtype] = useState<'video' | 'chat' | 'phone'>('video');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [requestId, setRequestId] = useState<string | null>(null);  // waiting room
  const [socket, setSocket] = useState<any>(null);

  const { data: onlineDoctors, isLoading } = useQuery({
    queryKey: ['online-doctors'],
    queryFn: async () => {
      const { data } = await api.get('/doctors/online');
      return data.data as any[] || [];
    },
    refetchInterval: 30000, // refresh every 30s
  });

  useEffect(() => {
    const token = TokenStorage.get('access_token');
    const s = io('https://doctors.deemona.com', {
      auth: socketAuth(), path: '/api/socket.io', transports: ['polling'],
    });
    setSocket(s);

    s.on('doctor_status', ({ doctorId, status }: { doctorId: string; status: string }) => {
      setOnlineStatus(prev => ({ ...prev, [doctorId]: status === 'online' }));
    });

    return () => s.disconnect();
  }, []);

  const { data: quote } = useQuery({
    queryKey: ['instant-quote', picked?.id, ctype],
    enabled: !!picked,
    retry: false,
    queryFn: async () => (await api.get('/billing/quote', { params: { doctor_id: picked.id, consult_type: ctype } })).data.data,
  });

  const { data: status } = useQuery({
    queryKey: ['instant-status', requestId],
    enabled: !!requestId,
    refetchInterval: q => (q.state.data?.stage === 'accepted' || q.state.data?.stage === 'cancelled' ? false : 4000),
    queryFn: async () => (await api.get(`/instant/requests/${requestId}`)).data.data,
  });

  const startInstant = async () => {
    setBusy(true); setErr('');
    try {
      const { data } = await api.post('/instant/requests', { doctor_id: picked.id, consult_type: ctype });
      const r = data.data;
      if (r.payment?.required) {
        if (r.payment.error) { setErr(r.payment.error); return; }
        const pay = await payWithRazorpay(r.payment);
        if (pay.outcome !== 'paid') { setErr(pay.outcome === 'dismissed' ? 'Payment not completed, so the doctor was not notified. You can try again.' : pay.message); return; }
      }
      setRequestId(r.appointment_id); setPicked(null);
    } catch (e: any) {
      setErr(e?.response?.data?.error?.message || 'Could not start the consultation.');
    } finally { setBusy(false); }
  };

  const closeWaiting = () => { setRequestId(null); };
  const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  if (isLoading) return (
    <div style={{ textAlign:'center', padding:40, color:'var(--text-muted)', fontFamily:'var(--font-body)' }}>
      Loading online doctors...
    </div>
  );

  return (
    <div style={{ fontFamily:'var(--font-body)' }}>
      {/* Instant consult: choose type, see price, pay */}
      {picked && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:16 }}>
          <div style={{ background:'#fff', borderRadius:'var(--r-xl)', padding:24, maxWidth:440, width:'100%', boxShadow:'var(--shadow-xl)' }}>
            <h3 style={{ fontFamily:'var(--font-display)', fontSize:20, fontWeight:700, marginBottom:4 }}>Consult {picked.full_name} now</h3>
            <p style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:14 }}>A doctor responds within 15 minutes of payment, or you get a full refund automatically.</p>
            <div style={{ display:'flex', gap:8, marginBottom:14 }}>
              {(['video','chat','phone'] as const).map(t => (
                <button key={t} onClick={() => setCtype(t)} style={{ flex:1, padding:'9px', borderRadius:10, border:`1.5px solid ${ctype===t ? 'var(--primary)' : 'var(--border)'}`, background: ctype===t ? 'var(--primary-light)' : '#fff', color: ctype===t ? 'var(--primary)' : 'var(--text-secondary)', fontWeight:600, fontSize:13, cursor:'pointer', textTransform:'capitalize' }}>{t}</button>
              ))}
            </div>
            {quote ? (
              <div style={{ fontSize:13, color:'var(--text-secondary)', background:'var(--bg)', borderRadius:10, padding:12, marginBottom:12 }}>
                <div style={{ display:'flex', justifyContent:'space-between' }}><span>Consultation fee</span><span>{rupees(quote.fee_paise)}</span></div>
                {quote.discount_paise > 0 && <div style={{ display:'flex', justifyContent:'space-between', color:'#15803D' }}><span style={{ textTransform:'capitalize' }}>{quote.credit_applied ? `Free with ${quote.plan} plan` : `${quote.plan} plan −${quote.discount_pct}%`}</span><span>−{rupees(quote.discount_paise)}</span></div>}
                {quote.tax_paise > 0 && <div style={{ display:'flex', justifyContent:'space-between' }}><span>Tax</span><span>{rupees(quote.tax_paise)}</span></div>}
                <div style={{ display:'flex', justifyContent:'space-between', fontWeight:800, color:'var(--text-primary)', marginTop:4 }}><span>Total</span><span>{rupees(quote.total_paise)}</span></div>
              </div>
            ) : <div style={{ fontSize:13, color:'var(--text-muted)', marginBottom:12 }}>{err ? '' : 'Checking the fee…'}</div>}
            <div style={{ fontSize:12, color:'#991B1B', background:'#FEF2F2', borderRadius:8, padding:'8px 10px', marginBottom:12 }}>Not for emergencies. For chest pain, breathing trouble or severe injury call <a href="tel:112" style={{ color:'#991B1B', fontWeight:700 }}>112</a>.</div>
            {err && <div style={{ fontSize:13, color:'var(--error)', marginBottom:10 }}>{err}</div>}
            <div style={{ display:'flex', gap:8 }}>
              <button onClick={() => { setPicked(null); setErr(''); }} style={{ flex:1, padding:'11px', borderRadius:10, border:'1px solid var(--border)', background:'#fff', fontSize:14, cursor:'pointer' }}>Cancel</button>
              <button disabled={busy || !quote} onClick={startInstant} style={{ flex:2, padding:'11px', borderRadius:10, border:'none', background: busy || !quote ? 'var(--border)' : '#16A34A', color:'#fff', fontSize:14, fontWeight:700, cursor: busy ? 'wait' : 'pointer' }}>
                {busy ? 'Please wait…' : quote?.payments_enabled && quote.total_paise > 0 ? `Pay ${rupees(quote.total_paise)} & request` : 'Request now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Waiting room */}
      {requestId && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:16 }}>
          <div style={{ background:'#fff', borderRadius:'var(--r-xl)', padding:28, maxWidth:440, width:'100%', boxShadow:'var(--shadow-xl)', textAlign:'center' }}>
            {!status || status.stage === 'waiting_for_doctor' || status.stage === 'awaiting_payment' ? (
              <>
                <div style={{ fontSize:13, fontWeight:700, color:'var(--primary)', textTransform:'uppercase', letterSpacing:'.05em' }}>Waiting room</div>
                <div style={{ fontSize:44, fontWeight:800, fontFamily:'var(--font-display)', color:'var(--text-primary)', margin:'8px 0' }}>{status?.seconds_left != null ? mmss(status.seconds_left) : '15:00'}</div>
                <p style={{ fontSize:14, color:'var(--text-secondary)', marginBottom:8 }}>Waiting for {status?.doctor_name || 'the doctor'} to accept.</p>
                {status?.escalation_level > 0 && <p style={{ fontSize:13, color:'#1D4ED8', marginBottom:8 }}>The first doctor didn't respond, so we passed your request to another available doctor.</p>}
                <p style={{ fontSize:12.5, color:'var(--text-muted)' }}>If no doctor accepts within 15 minutes, you get a full refund automatically. You can close this window; your request stays active.</p>
                <button onClick={closeWaiting} style={{ marginTop:16, padding:'9px 20px', borderRadius:10, border:'1px solid var(--border)', background:'#fff', fontSize:13, cursor:'pointer' }}>Close</button>
              </>
            ) : status.stage === 'accepted' ? (
              <>
                <div style={{ fontSize:48, marginBottom:8 }}>✅</div>
                <h3 style={{ fontFamily:'var(--font-display)', fontSize:20, fontWeight:700, color:'#16A34A', marginBottom:8 }}>{status.doctor_name} accepted</h3>
                <p style={{ fontSize:14, color:'var(--text-secondary)', marginBottom:16 }}>Your {status.consult_type} consultation can start now.</p>
                <div style={{ display:'flex', gap:8 }}>
                  {onChat && <button onClick={() => { onChat(status.id, status.doctor_name); closeWaiting(); }} style={{ flex:1, padding:'11px', borderRadius:10, border:'none', background:'#2563EB', color:'#fff', fontWeight:700, cursor:'pointer' }}>💬 Open chat</button>}
                  {onVideo && status.consult_type === 'video' && <button onClick={() => { onVideo(status.id, status.doctor_name); closeWaiting(); }} style={{ flex:1, padding:'11px', borderRadius:10, border:'none', background:'#7C3AED', color:'#fff', fontWeight:700, cursor:'pointer' }}>📹 Join video</button>}
                </div>
              </>
            ) : (
              <>
                <div style={{ fontSize:44, marginBottom:8 }}>🙏</div>
                <h3 style={{ fontFamily:'var(--font-display)', fontSize:20, fontWeight:700, marginBottom:8 }}>Sorry — no doctor responded in time</h3>
                <p style={{ fontSize:14, color:'var(--text-secondary)', marginBottom:8 }}>
                  {status.refund ? `A full refund of ${rupees(status.refund.amount_paise)} has been started. It usually reaches you in ${status.refund.eta}.` : 'You were not charged.'}
                </p>
                <p style={{ fontSize:12.5, color:'#991B1B', marginBottom:14 }}>If you feel worse, call 112 or go to the nearest hospital.</p>
                <div style={{ display:'flex', gap:8 }}>
                  <button onClick={closeWaiting} style={{ flex:1, padding:'10px', borderRadius:10, border:'1px solid var(--border)', background:'#fff', cursor:'pointer' }}>Close</button>
                  <button onClick={() => { closeWaiting(); onBook(''); }} style={{ flex:1, padding:'10px', borderRadius:10, border:'none', background:'var(--primary)', color:'#fff', fontWeight:700, cursor:'pointer' }}>Schedule instead</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Online doctors header */}
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
        <div style={{ width:10, height:10, borderRadius:'50%', background:'#22C55E', boxShadow:'0 0 6px #22C55E' }}/>
        <h2 style={{ fontFamily:'var(--font-display)', fontSize:18, fontWeight:700, color:'var(--text-primary)', margin:0 }}>
          Doctors Online Now
        </h2>
        <span style={{ fontSize:13, color:'var(--text-muted)' }}>({(onlineDoctors || []).length} available)</span>
      </div>

      {onlineDoctors?.length === 0 ? (
        <div style={{ padding:'24px', background:'#fff', borderRadius:'var(--r-lg)', border:'1px solid var(--border)', textAlign:'center' }}>
          <div style={{ fontSize:36, marginBottom:8 }}>👨‍⚕️</div>
          <div style={{ fontSize:14, color:'var(--text-muted)' }}>No doctors online right now. <a href="#" onClick={() => onBook('')} style={{ color:'var(--primary)' }}>Schedule an appointment</a></div>
        </div>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(280px, 1fr))', gap:12 }}>
          {(onlineDoctors || []).map((doc: any) => {
            const color = SPECIALTY_COLORS[doc.medical_system] || 'var(--primary)';
            const minFee = doc.min_fee ? `₹${(doc.min_fee/100).toFixed(0)}` : null;
            return (
              <div key={doc.id} style={{ background:'#fff', borderRadius:'var(--r-lg)', border:'1px solid var(--border)', padding:'16px', boxShadow:'var(--shadow-sm)' }}>
                <div style={{ display:'flex', gap:10, marginBottom:12 }}>
                  <div style={{ position:'relative', flexShrink:0 }}>
                    <div style={{ width:44, height:44, borderRadius:'50%', background:`${color}18`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, fontWeight:700, color }}>
                      {doc.full_name?.split(' ').map((w: string) => w[0]).slice(0,2).join('')}
                    </div>
                    <div style={{ position:'absolute', bottom:0, right:0, width:12, height:12, borderRadius:'50%', background:'#22C55E', border:'2px solid #fff', boxShadow:'0 0 4px #22C55E' }}/>
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:14, fontWeight:700, color:'var(--text-primary)', marginBottom:2 }}>{doc.full_name}</div>
                    <div style={{ fontSize:12, color:'var(--text-muted)' }}>
                      {doc.medical_system} {doc.city ? `· ${doc.city}` : ''}
                    </div>
                    {doc.avg_rating && (
                      <div style={{ fontSize:11, color:'#F59E0B' }}>⭐ {parseFloat(doc.avg_rating).toFixed(1)}</div>
                    )}
                  </div>
                </div>
                <div style={{ display:'flex', gap:6 }}>
                  <button onClick={() => { setErr(''); setPicked(doc); }} style={{ flex:1, padding:'8px', borderRadius:'var(--r-md)', border:'none', background:'#22C55E', color:'#fff', fontSize:12, fontWeight:700, cursor:'pointer' }}>
                    ⚡ Consult Now
                  </button>
                  <button onClick={() => onBook(doc.id)} style={{ flex:1, padding:'8px', borderRadius:'var(--r-md)', border:`1.5px solid ${color}`, background:'#fff', color, fontSize:12, fontWeight:600, cursor:'pointer' }}>
                    📅 Schedule
                  </button>
                </div>
                {minFee && <div style={{ fontSize:11, color:'var(--text-muted)', textAlign:'center', marginTop:6 }}>From {minFee}/consultation</div>}
              </div>
            );
          })}
        </div>
      )}
      <style>{"@keyframes pulse { 0%,60%,100% { opacity:0.3; } 30% { opacity:1; } }"}</style>
    </div>
  );
}
