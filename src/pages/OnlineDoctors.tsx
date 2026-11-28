import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../store';
import { api, socketAuth } from '../api';
import { io } from 'socket.io-client';
import { TokenStorage } from '../api';
import { payWithRazorpay, rupees } from '../utils/checkout';
import { Zap, CalendarPlus, Video, MessageCircle, Phone, Star, MapPin, ShieldCheck, Clock, AlertTriangle, CheckCircle2, X, Stethoscope, RotateCcw, Hourglass } from 'lucide-react';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';
import DoctorPhoto from '../components/DoctorPhoto';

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
    <div className="od-page"><style>{CSS}</style><div className="od-loading"><span className="od-pulse" /> Loading online doctors...</div></div>
  );

  const docs = onlineDoctors || [];
  const TYPES = [
    { id: 'video' as const, label: 'Video', Icon: Video },
    { id: 'chat' as const, label: 'Chat', Icon: MessageCircle },
    { id: 'phone' as const, label: 'Phone', Icon: Phone },
  ];

  return (
    <div className="od-page">
      <style>{CSS}</style>

      {/* Instant consult: choose type, see price, pay */}
      {picked && (
        <div className="od-overlay">
          <div className="od-modal">
            <button className="od-x" onClick={() => { setPicked(null); setErr(''); }} aria-label="Close"><X size={17} /></button>
            <div className="od-modal-doc">
              <DoctorPhoto item={{ doctor_name: picked.full_name, doctor_avatar: picked.avatar_url || picked.doctor_avatar }} size={56} round />
              <div><div className="od-kicker"><Zap size={12} /> Instant consult</div><h3>Consult {picked.full_name} now</h3></div>
            </div>
            <p className="od-modal-sub">A doctor responds within 15 minutes of payment, or you get a full refund automatically.</p>
            <div className="od-types">
              {TYPES.map(({ id, label, Icon }) => (
                <button key={id} className={ctype === id ? 'on' : ''} onClick={() => setCtype(id)}><Icon size={18} />{label}</button>
              ))}
            </div>
            {quote ? (
              <div className="od-bill">
                <div><span>Consultation fee</span><span>{rupees(quote.fee_paise)}</span></div>
                {quote.discount_paise > 0 && <div className="disc"><span style={{ textTransform:'capitalize' }}>{quote.credit_applied ? `Free with ${quote.plan} plan` : `${quote.plan} plan −${quote.discount_pct}%`}</span><span>−{rupees(quote.discount_paise)}</span></div>}
                {quote.tax_paise > 0 && <div><span>Tax</span><span>{rupees(quote.tax_paise)}</span></div>}
                <div className="tot"><span>Total</span><span>{rupees(quote.total_paise)}</span></div>
              </div>
            ) : <div className="od-checking">{err ? '' : 'Checking the fee…'}</div>}
            <div className="od-warn"><AlertTriangle size={15} /><span>Not for emergencies. For chest pain, breathing trouble or severe injury call <a href="tel:112">112</a>.</span></div>
            {err && <div className="od-err">{err}</div>}
            <div className="od-modal-actions">
              <button className="od-btn-ghost" onClick={() => { setPicked(null); setErr(''); }}>Cancel</button>
              <button className="od-btn-go" disabled={busy || !quote} onClick={startInstant}>
                {busy ? 'Please wait…' : quote?.payments_enabled && quote.total_paise > 0 ? `Pay ${rupees(quote.total_paise)} & request` : 'Request now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Waiting room */}
      {requestId && (
        <div className="od-overlay">
          <div className="od-modal center">
            {!status || status.stage === 'waiting_for_doctor' || status.stage === 'awaiting_payment' ? (
              <>
                <div className="od-ring"><Hourglass size={26} /></div>
                <div className="od-kicker center">Waiting room</div>
                <div className="od-timer">{status?.seconds_left != null ? mmss(status.seconds_left) : '15:00'}</div>
                <p className="od-modal-sub">Waiting for {status?.doctor_name || 'the doctor'} to accept.</p>
                {status?.escalation_level > 0 && <p className="od-info">The first doctor didn't respond, so we passed your request to another available doctor.</p>}
                <p className="od-fine">If no doctor accepts within 15 minutes, you get a full refund automatically. You can close this window; your request stays active.</p>
                <button className="od-btn-ghost" style={{ marginTop:16 }} onClick={closeWaiting}>Close</button>
              </>
            ) : status.stage === 'accepted' ? (
              <>
                <div className="od-big-ico ok"><CheckCircle2 size={34} /></div>
                <h3 className="ok">{status.doctor_name} accepted</h3>
                <p className="od-modal-sub">Your {status.consult_type} consultation can start now.</p>
                <div className="od-modal-actions">
                  {onChat && <button className="od-btn-blue" onClick={() => { onChat(status.id, status.doctor_name); closeWaiting(); }}><MessageCircle size={16} /> Open chat</button>}
                  {onVideo && status.consult_type === 'video' && <button className="od-btn-purple" onClick={() => { onVideo(status.id, status.doctor_name); closeWaiting(); }}><Video size={16} /> Join video</button>}
                </div>
              </>
            ) : (
              <>
                <div className="od-big-ico sorry"><RotateCcw size={30} /></div>
                <h3>Sorry — no doctor responded in time</h3>
                <p className="od-modal-sub">
                  {status.refund ? `A full refund of ${rupees(status.refund.amount_paise)} has been started. It usually reaches you in ${status.refund.eta}.` : 'You were not charged.'}
                </p>
                <p className="od-fine red">If you feel worse, call 112 or go to the nearest hospital.</p>
                <div className="od-modal-actions">
                  <button className="od-btn-ghost" onClick={closeWaiting}>Close</button>
                  <button className="od-btn-purple" onClick={() => { closeWaiting(); onBook(''); }}><CalendarPlus size={16} /> Schedule instead</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="od-hero">
        <div className="od-hero-text">
          <span className="od-live"><i /> Live now · {docs.length} available</span>
          <h1>Doctors Online Now</h1>
          <p>Skip the wait. Connect with a verified doctor by video, chat or phone in minutes — a response within 15 minutes, or a full refund.</p>
          <div className="od-trust">
            <span><ShieldCheck size={15} /> Verified doctors</span>
            <span><Clock size={15} /> 15-min response</span>
            <span><RotateCcw size={15} /> Auto refund</span>
          </div>
        </div>
        <StockPhoto src={PHOTOS.onboarding} w={900} alt="Doctor on a video consultation" className="od-hero-photo" position="center 25%">
          <div className="od-photo-chip"><Video size={15} /> Video · Chat · Phone</div>
        </StockPhoto>
      </section>

      {/* Online doctors header */}
      <div className="od-head">
        <div><div className="od-kicker">Available right now</div><h2>Pick a doctor to consult</h2></div>
        <span className="od-count"><i /> {docs.length} online</span>
      </div>

      {onlineDoctors?.length === 0 ? (
        <div className="od-empty">
          <span><Stethoscope size={28} /></span>
          <b>No doctors online right now</b>
          <small>Doctors come online through the day. You can book a time that suits you instead.</small>
          <button className="od-btn-purple" onClick={() => onBook('')}><CalendarPlus size={16} /> Schedule an appointment</button>
        </div>
      ) : (
        <div className="od-grid">
          {docs.map((doc: any) => {
            const color = SPECIALTY_COLORS[doc.medical_system] || '#7C3AED';
            const minFee = doc.min_fee ? `₹${(doc.min_fee/100).toFixed(0)}` : null;
            return (
              <div key={doc.id} className="od-card">
                <div className="od-card-top">
                  <div className="od-ava">
                    <DoctorPhoto item={{ doctor_name: doc.full_name, doctor_avatar: doc.avatar_url || doc.doctor_avatar }} size={60} round />
                    <i />
                  </div>
                  <div className="od-card-text">
                    <b>{doc.full_name}</b>
                    <span className="od-sys" style={{ color, background: `${color}14` }}>{doc.medical_system}</span>
                    <div className="od-meta">
                      {doc.city && <span><MapPin size={12} /> {doc.city}</span>}
                      {doc.avg_rating && <span className="star"><Star size={12} /> {parseFloat(doc.avg_rating).toFixed(1)}</span>}
                    </div>
                  </div>
                </div>
                <div className="od-card-actions">
                  <button className="od-btn-go" onClick={() => { setErr(''); setPicked(doc); }}><Zap size={15} /> Consult Now</button>
                  <button className="od-btn-ghost" onClick={() => onBook(doc.id)}><CalendarPlus size={15} /> Schedule</button>
                </div>
                {minFee && <div className="od-fee">From <b>{minFee}</b>/consultation</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const CSS = `
.od-page{max-width:1160px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.od-page *{box-sizing:border-box}
.od-loading{display:flex;align-items:center;justify-content:center;gap:10px;padding:60px;color:#8A87A8;font-size:14px}
.od-pulse{width:10px;height:10px;border-radius:50%;background:#22C55E;animation:odp 1.4s infinite}
@keyframes odp{0%{box-shadow:0 0 0 0 rgba(34,197,94,.55)}70%{box-shadow:0 0 0 10px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}
.od-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(260px,.8fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:24px}
.od-hero-text{padding:32px}
.od-live{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:800;color:#DCFCE7;background:rgba(34,197,94,.2);border:1px solid rgba(134,239,172,.4);padding:7px 13px;border-radius:999px}
.od-live i,.od-count i{width:8px;height:8px;border-radius:50%;background:#22C55E;animation:odp 1.6s infinite}
.od-hero h1{font-size:36px;letter-spacing:-1px;margin:14px 0 8px;color:#fff;font-weight:850;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.od-hero p{font-size:15px;line-height:1.6;color:#E4DDFF;margin:0 0 18px;max-width:480px}
.od-trust{display:flex;flex-wrap:wrap;gap:8px 18px}
.od-trust span{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:#EDE9FE}
.od-hero-photo{min-height:270px}
.od-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.od-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.od-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:14px}
.od-kicker{display:flex;align-items:center;gap:5px;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.od-kicker.center{justify-content:center}
.od-page h2{font-size:20px;margin:3px 0 0;font-weight:850;letter-spacing:-.3px;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.od-count{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:800;color:#15803D;background:#F0FDF4;border:1px solid #BBF7D0;padding:6px 12px;border-radius:999px;white-space:nowrap}
.od-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:14px}
.od-card{background:#fff;border:1px solid #ECE8F7;border-radius:22px;padding:18px;box-shadow:0 8px 24px rgba(40,30,110,.05);transition:transform .15s,box-shadow .15s,border-color .15s}
.od-card:hover{transform:translateY(-2px);box-shadow:0 16px 32px rgba(91,59,234,.13);border-color:#D6CBFA}
.od-card-top{display:flex;gap:13px;margin-bottom:15px}
.od-ava{position:relative;flex-shrink:0}
.od-ava i{position:absolute;bottom:2px;right:2px;width:14px;height:14px;border-radius:50%;background:#22C55E;border:2.5px solid #fff}
.od-card-text{flex:1;min-width:0}
.od-card-text b{display:block;font-size:15px;margin-bottom:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.od-sys{display:inline-block;font-size:11.5px;font-weight:800;text-transform:capitalize;padding:3px 9px;border-radius:999px}
.od-meta{display:flex;gap:10px;margin-top:6px;font-size:12px;color:#8A87A8}
.od-meta span{display:flex;align-items:center;gap:3px}
.od-meta .star{color:#D97706;font-weight:700}
.od-card-actions{display:flex;gap:8px}
.od-card-actions button{flex:1}
.od-btn-go{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;background:linear-gradient(120deg,#16A34A,#22C55E);color:#fff;font:800 13.5px Inter,ui-sans-serif,system-ui;padding:11px 14px;border-radius:12px;cursor:pointer;box-shadow:0 8px 18px rgba(22,163,74,.25)}
.od-btn-go:disabled{background:#E7E3F2;color:#A29FBD;box-shadow:none;cursor:not-allowed}
.od-btn-ghost{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1.5px solid #E4DFF3;background:#fff;color:#4A4870;font:700 13.5px Inter,ui-sans-serif,system-ui;padding:10px 14px;border-radius:12px;cursor:pointer}
.od-btn-ghost:hover{border-color:#B9A6F5;color:#5B21B6}
.od-btn-purple,.od-btn-blue{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;color:#fff;font:800 13.5px Inter,ui-sans-serif,system-ui;padding:11px 16px;border-radius:12px;cursor:pointer}
.od-btn-purple{background:linear-gradient(120deg,#7C3AED,#4F46E5);box-shadow:0 8px 18px rgba(91,59,234,.25)}
.od-btn-blue{background:#2563EB}
.od-fee{font-size:12px;color:#8A87A8;text-align:center;margin-top:10px}.od-fee b{color:#1B1446}
.od-empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:46px 18px;background:#fff;border:1px dashed #DCD5F0;border-radius:24px}
.od-empty>span{width:60px;height:60px;border-radius:19px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:4px}
.od-empty b{font-size:17px}.od-empty small{font-size:13.5px;color:#8A87A8;max-width:400px;margin-bottom:8px}
.od-overlay{position:fixed;inset:0;background:rgba(27,20,70,.5);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:1100;padding:16px}
.od-modal{position:relative;background:#fff;border-radius:26px;padding:26px;max-width:460px;width:100%;box-shadow:0 30px 70px rgba(20,14,70,.35);max-height:calc(100vh - 32px);overflow:auto}
.od-modal.center{text-align:center}
.od-modal h3{font-size:20px;font-weight:850;margin:3px 0 0;color:#1B1446;letter-spacing:-.3px;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.od-modal h3.ok{color:#16A34A}
.od-x{position:absolute;top:14px;right:14px;width:34px;height:34px;border-radius:11px;border:1px solid #ECE8F7;background:#fff;color:#6B6890;display:grid;place-items:center;cursor:pointer}
.od-modal-doc{display:flex;align-items:center;gap:13px;margin-bottom:10px;padding-right:36px}
.od-modal-sub{font-size:13.5px;color:#5B5880;line-height:1.55;margin:6px 0 14px}
.od-types{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}
.od-types button{display:flex;flex-direction:column;align-items:center;gap:5px;padding:12px 6px;border-radius:14px;border:1.5px solid #E6E1F4;background:#fff;color:#5B5880;font:700 13px Inter,ui-sans-serif,system-ui;cursor:pointer}
.od-types button.on{border-color:#7C3AED;background:#F5F1FF;color:#5B21B6;box-shadow:0 0 0 3px rgba(124,58,237,.12)}
.od-bill{background:#FAF8FF;border:1px solid #EEE9FF;border-radius:14px;padding:12px 14px;margin-bottom:12px;font-size:13.5px;color:#5B5880}
.od-bill>div{display:flex;justify-content:space-between;padding:3px 0}
.od-bill .disc{color:#15803D}
.od-bill .tot{font-weight:850;color:#1B1446;border-top:1px dashed #DDD5F3;margin-top:5px;padding-top:8px;font-size:15px}
.od-checking{font-size:13px;color:#8A87A8;margin-bottom:12px}
.od-warn{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;color:#991B1B;background:#FEF2F2;border:1px solid #FECACA;border-radius:12px;padding:9px 11px;margin-bottom:12px;line-height:1.45}
.od-warn svg{flex-shrink:0;margin-top:1px}.od-warn a{color:#991B1B;font-weight:800}
.od-err{font-size:13px;color:#DC2626;margin-bottom:10px}
.od-modal-actions{display:flex;gap:8px}
.od-modal-actions>button{flex:1}
.od-modal-actions .od-btn-go{flex:2}
.od-ring{width:66px;height:66px;margin:0 auto 10px;border-radius:50%;display:grid;place-items:center;color:#7C3AED;background:#F3EEFF;box-shadow:0 0 0 8px #FAF7FF;animation:odr 2s infinite}
@keyframes odr{50%{box-shadow:0 0 0 14px #FAF7FF}}
.od-timer{font-size:48px;font-weight:850;letter-spacing:-1.5px;color:#1B1446;margin:4px 0;font-variant-numeric:tabular-nums}
.od-info{font-size:13px;color:#1D4ED8;background:#EFF6FF;border-radius:10px;padding:8px 10px;margin:0 0 8px}
.od-fine{font-size:12.5px;color:#8A87A8;line-height:1.5;margin:0}
.od-fine.red{color:#991B1B;margin-bottom:14px}
.od-big-ico{width:70px;height:70px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center}
.od-big-ico.ok{background:#F0FDF4;color:#16A34A}
.od-big-ico.sorry{background:#FFF7E6;color:#D97706}
@media(max-width:860px){.od-hero{grid-template-columns:1fr}.od-hero-photo{min-height:180px;order:-1}.od-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}}
@media(max-width:600px){.od-hero-text{padding:22px 18px}.od-hero h1{font-size:28px}.od-grid{grid-template-columns:1fr}.od-modal{padding:22px 18px;border-radius:22px}.od-head{align-items:flex-start;flex-direction:column}}
`;
