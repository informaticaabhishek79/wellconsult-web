import EmergencyNotice from '../components/EmergencyNotice';
import { useT } from '../i18n';
import { payForAppointment, rupees, REFUND_LABEL } from '../utils/checkout';
import { useState } from 'react';
import { Video, MessageCircle, Phone, Building2, CalendarDays, Clock, CreditCard, ClipboardList, HeartPulse, RotateCcw, Star, X, CalendarClock, ChevronRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';

const STATUS_LABEL: Record<string, string> = { pending_payment: 'Awaiting payment', booked: 'Awaiting doctor', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show', ongoing: 'Ongoing' };
const STATUS_STYLE: Record<string, {bg:string;color:string;dot:string}> = {
  pending_payment: {bg:'#FFF7E6',color:'#92400E',dot:'#F59E0B'},
  booked:    {bg:'#EEF4FF',color:'#1D4ED8',dot:'#3B82F6'},
  confirmed: {bg:'#E8F8F3',color:'#065F46',dot:'#10B981'},
  ongoing:   {bg:'#FFF7E6',color:'#92400E',dot:'#F59E0B'},
  completed: {bg:'#EEF7EE',color:'#166534',dot:'#22C55E'},
  cancelled: {bg:'#FDEEEE',color:'#991B1B',dot:'#EF4444'},
  no_show:   {bg:'#F1F5F9',color:'#475569',dot:'#94A3B8'},
};
const TYPE: Record<string, { Icon: any; label: string; color: string; bg: string }> = {
  video: { Icon: Video, label: 'Video', color: '#7C3AED', bg: '#F3EEFF' },
  chat:  { Icon: MessageCircle, label: 'Chat', color: '#2563EB', bg: '#EAF2FF' },
  phone: { Icon: Phone, label: 'Phone', color: '#0A7B6C', bg: '#E6F6F3' },
  clinic:{ Icon: Building2, label: 'Clinic', color: '#B45309', bg: '#FFF4E5' },
};
const dateOf = (a: any) => { const d = String(a.appt_date || '').slice(0, 10); return new Date(`${d}T${String(a.appt_time || '00:00').slice(0, 5)}:00`); };
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const dayLabel = (d: Date) => {
  const today = new Date(); const tm = new Date(Date.now() + 86400000); const ym = new Date(Date.now() - 86400000);
  if (dayKey(d) === dayKey(today)) return 'Today';
  if (dayKey(d) === dayKey(tm)) return 'Tomorrow';
  if (dayKey(d) === dayKey(ym)) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined });
};
const timeLabel = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const fromNow = (d: Date) => {
  const m = Math.round((d.getTime() - Date.now()) / 60000);
  if (m < -30) return null; if (m <= 5) return 'Starting now';
  if (m < 60) return `In ${m} min`; if (m < 24 * 60) return `In ${Math.round(m / 60)} hr`;
  const days = Math.round(m / 1440); return `In ${days} day${days > 1 ? 's' : ''}`;
};
const initials = (n?: string) => (n || 'D').replace(/^Dr\.?\s*/i, '').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

export default function AppointmentsPage({ onBook, onChat, onVideo, onNav, onCare }: {
  onNav?: (path: string, state?: any) => void;
  onCare?: (id: string, tab?: string) => void;
  onBook: () => void;
  onChat?: (id: string, doctorName?: string) => void;
  onVideo?: (id: string, doctorName?: string) => void;
}) {
  const [tab, setTab] = useState<'upcoming'|'past'>('upcoming');
  const [type, setType] = useState<string>('all');
  const t = useT();
  const [reviewing, setReviewing] = useState<any>(null);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: async () => {
      const { data } = await api.get('/patients/me/appointments');
      return data.data as any[] || [];
    },
  });

  const all      = data || [];
  const upcoming = all.filter((a: any) => ['booked','confirmed','ongoing'].includes(a.status) || (a.status === 'pending_payment' && a.hold_expires_at && new Date(a.hold_expires_at) > new Date()));
  const past     = all.filter((a: any) => ['completed','cancelled','no_show'].includes(a.status));
  upcoming.sort((a: any, b: any) => dateOf(a).getTime() - dateOf(b).getTime());
  past.sort((a: any, b: any) => dateOf(b).getTime() - dateOf(a).getTime());
  const list     = (tab === 'upcoming' ? upcoming : past).filter((a: any) => type === 'all' || a.consult_type === type);
  const next     = upcoming.find((a: any) => a.status !== 'pending_payment') || upcoming[0];
  const awaitingPay = upcoming.filter((a: any) => a.status === 'pending_payment').length;
  const completed = past.filter((a: any) => a.status === 'completed').length;
  const groups: { label: string; items: any[] }[] = [];
  for (const a of list) { const l = dayLabel(dateOf(a)); const g = groups[groups.length - 1]; if (g && g.label === l) g.items.push(a); else groups.push({ label: l, items: [a] }); }

  const handleCancel = async (appt: any) => {
    const policy = appt.status === 'pending_payment' ? 'You have not been charged.'
      : appt.status === 'booked' ? 'The doctor has not confirmed yet, so any payment is refunded in full.'
      : 'Cancelling a confirmed consultation less than 2 hours before it starts is not refundable; earlier than that, you get a full refund.';
    if (!window.confirm(`Cancel your ${appt.consult_type} consultation with ${appt.doctor_name} on ${appt.appt_date?.slice(0,10)}?\n\n${policy}`)) return;
    try {
      const { data } = await api.patch(`/appointments/${appt.id}/cancel`, { reason: 'Cancelled by patient' });
      const r = data.data?.refund;
      alert(r?.status === 'pending' || r?.status === 'processed' ? `Cancelled. A refund of ${rupees(r.amount_paise)} has been started; it usually takes ${data.data.refund_eta}.`
        : r?.status === 'failed' ? 'Cancelled. The refund could not be started yet; we will retry automatically.'
        : data.data?.policy && r?.status === 'none' ? `Cancelled. ${data.data.policy}.` : 'Cancelled.');
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Could not cancel. Please try again.'); return;
    }
    window.location.reload();
  };

  const handlePay = async (appt: any) => {
    const r = await payForAppointment(appt.id);
    if (r.outcome === 'paid') { alert('Payment received. Your appointment is booked.'); window.location.reload(); }
    else if (r.outcome === 'failed') alert(r.message);
  };

  const handleReschedule = async (appt: any) => {
    if (!window.confirm(`This will cancel your appointment with ${appt.doctor_name} on ${appt.appt_date?.slice(0,10)} and let you book a new slot.\n\nContinue?`)) return;
    try {
      await api.patch(`/appointments/${appt.id}/cancel`, { reason: 'Rescheduled by patient' });
    } catch (err: any) {
      const e = err.response?.data?.error?.message || '';
      if (e) { alert(e); return; }
    }
    sessionStorage.setItem('reschedule_doctor_id', appt.doctor_id);
    window.location.href = window.location.origin + '?page=doctors&reschedule=1';
  };

  const handleReview = async () => {
    if (!rating) { alert('Please select a rating.'); return; }
    setSubmittingReview(true);
    try {
      await api.post('/reviews', { appointment_id: reviewing.id, rating, review_text: reviewText.trim() || undefined });
      setReviewing(null); setRating(0); setReviewText('');
      window.location.reload();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to submit review.');
    } finally { setSubmittingReview(false); }
  };

  const RATING_LABELS = ['','Poor','Fair','Good','Very good','Excellent'];

  const btn = (kind: 'primary' | 'soft' | 'ghost' | 'danger', color = '#0A7B6C'): any => ({
    display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 11, fontSize: 13, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
    ...(kind === 'primary' ? { background: color, color: '#fff', border: 'none', boxShadow: `0 6px 14px ${color}40` }
      : kind === 'soft' ? { background: '#F3F6FB', color: '#1E293B', border: '1px solid #E6ECF5' }
      : kind === 'danger' ? { background: 'transparent', color: '#DC2626', border: 'none', padding: '8px 6px' }
      : { background: '#fff', color, border: `1.5px solid ${color}33` }),
  });

  /** The single most useful thing to do for an appointment right now. */
  const primaryAction = (item: any) => {
    if (item.status === 'pending_payment') return <button onClick={() => handlePay(item)} style={btn('primary', '#D97706')}><CreditCard size={15} /> Pay {rupees(item.amount_paise)}</button>;
    if (item.status === 'confirmed' && item.consult_type === 'video' && onVideo) return <button onClick={() => onVideo(item.id, item.doctor_name)} style={btn('primary', '#7C3AED')}><Video size={15} /> {t('Join video')}</button>;
    if (['confirmed', 'booked', 'ongoing'].includes(item.status) && onChat) return <button onClick={() => onChat(item.id, item.doctor_name)} style={btn('primary', '#2563EB')}><MessageCircle size={15} /> {t('Chat')}</button>;
    return null;
  };

  const Card = ({ item }: { item: any }) => {
    const d = dateOf(item);
    const ss = STATUS_STYLE[item.status] || STATUS_STYLE.booked;
    const ty = TYPE[item.consult_type] || TYPE.video;
    const isUpcoming = tab === 'upcoming';
    const canCancel = ['pending_payment', 'booked', 'confirmed'].includes(item.status);
    const canReschedule = item.status === 'booked';
    const soon = isUpcoming ? fromNow(d) : null;
    return (
      <div className="appt-card" style={{ background: '#fff', borderRadius: 20, border: '1px solid #E6ECF5', boxShadow: '0 4px 18px rgba(30,64,120,.06)', overflow: 'hidden', opacity: item.status === 'cancelled' ? .78 : 1 }}>
        <div className="appt-row" style={{ display: 'flex', gap: 16, padding: '16px 18px', alignItems: 'center' }}>
          {/* Time block */}
          <div style={{ width: 74, flexShrink: 0, textAlign: 'center', padding: '10px 0', borderRadius: 16, background: ty.bg, color: ty.color }}>
            <ty.Icon size={18} style={{ marginBottom: 2 }} />
            <div style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.1 }}>{timeLabel(d).replace(' ', ' ')}</div>
            <div style={{ fontSize: 11, fontWeight: 700, opacity: .8, textTransform: 'uppercase', letterSpacing: '.04em' }}>{t(ty.label)}</div>
          </div>
          {/* Doctor + status */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div className="appt-avatar" style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg,#DDEBFF,#E8F8F3)', color: '#0F1F4B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, flexShrink: 0 }}>{initials(item.doctor_name)}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#0F1F4B' }}>{item.doctor_name}</div>
                <div style={{ fontSize: 12.5, color: '#64748B', textTransform: 'capitalize' }}>{item.medical_system}{item.specialization ? ` · ${item.specialization}` : ''}</div>
              </div>
              <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: ss.bg, color: ss.color, fontSize: 12, fontWeight: 700 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: ss.dot }} />{t(STATUS_LABEL[item.status] || item.status)}
              </span>
            </div>
            {/* Money line */}
            {(item.amount_paise > 0 || item.refund_status || item.status === 'pending_payment') && (
              <div style={{ marginTop: 8, fontSize: 12.5, color: item.refund_status === 'failed' ? '#B45309' : '#64748B', display: 'flex', alignItems: 'center', gap: 6 }}>
                <CreditCard size={13} />
                {item.status === 'pending_payment'
                  ? <>{rupees(item.amount_paise)} to pay · slot held until {new Date(item.hold_expires_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</>
                  : item.refund_status ? <>{REFUND_LABEL[item.refund_status] || item.refund_status}{item.refund_amount ? ` · ${rupees(item.refund_amount)}` : ''}</>
                  : item.payment_status === 'paid' ? <>Paid {rupees(item.amount_paise)}</> : item.amount_paise === 0 ? <>Free with your plan</> : null}
              </div>
            )}
          </div>
          {/* Main action */}
          <div className="appt-main-action" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            {soon && <span style={{ fontSize: 12, fontWeight: 800, color: soon === 'Starting now' ? '#DC2626' : '#0A7B6C' }}>{soon}</span>}
            {isUpcoming ? primaryAction(item) : item.status === 'completed' ? (
              <button onClick={() => { setReviewing(item); setRating(0); setReviewText(''); }} style={btn('ghost', '#B45309')}><Star size={15} /> {t('Rate consultation')}</button>
            ) : null}
          </div>
        </div>

        {/* Pre-consultation nudge */}
        {isUpcoming && onCare && (
          <div onClick={() => onCare(item.id, 'form')} style={{ cursor: 'pointer', margin: '0 18px 12px', padding: '10px 14px', borderRadius: 14, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8,
            background: item.has_assessment ? '#F0FBF6' : 'linear-gradient(90deg,#FFF8E6,#FFFDF6)', color: item.has_assessment ? '#166534' : '#92400E', border: `1px solid ${item.has_assessment ? '#CDEFDD' : '#FBE3A8'}` }}>
            <ClipboardList size={16} />
            <span style={{ flex: 1 }}>{item.has_assessment ? t('Pre-consultation form sent to the doctor · tap to update') : t('Fill the 2-minute pre-consultation form so your doctor is prepared →')}</span>
            <ChevronRight size={16} />
          </div>
        )}

        {/* Secondary actions */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', padding: '10px 18px', borderTop: '1px solid #F1F5F9', background: '#FAFCFF' }}>
          {isUpcoming && item.status === 'confirmed' && item.consult_type === 'video' && onChat && <button onClick={() => onChat(item.id, item.doctor_name)} style={btn('soft')}><MessageCircle size={14} /> {t('Chat')}</button>}
          {canReschedule && <button onClick={() => handleReschedule(item)} style={btn('soft')}><CalendarClock size={14} /> {t('Reschedule')}</button>}
          {onCare && item.status !== 'cancelled' && !isUpcoming && (
            <button onClick={() => onCare(item.id, item.has_care_plan ? 'plan' : 'rx')} style={item.has_care_plan ? btn('primary') : btn('soft')}>
              {item.has_care_plan ? <><HeartPulse size={14} /> {t('Care plan')}</> : <><ClipboardList size={14} /> {t('Details')}</>}
            </button>
          )}
          {item.status === 'completed' && <button onClick={onBook} style={btn('soft')}><RotateCcw size={14} /> {t('Book again')}</button>}
          <span style={{ flex: 1 }} />
          {isUpcoming && canCancel && <button onClick={() => handleCancel(item)} style={btn('danger')}><X size={14} /> {t('Cancel')}</button>}
          {!isUpcoming && <span style={{ fontSize: 12, color: '#94A3B8' }}>{d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Review modal */}
      {reviewing && (
        <div style={{ position:'fixed', inset:0, background:'rgba(15,31,75,0.45)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:16 }}>
          <div style={{ background:'#fff', borderRadius:24, padding:28, maxWidth:440, width:'100%', boxShadow:'0 30px 60px rgba(15,31,75,.25)' }}>
            <h2 style={{ fontFamily:'var(--font-display)', fontSize:22, fontWeight:800, color:'#0F1F4B', marginBottom:4 }}>Rate your consultation</h2>
            <p style={{ fontSize:13.5, color:'#64748B', marginBottom:20 }}>with {reviewing.doctor_name}</p>
            <div style={{ display:'flex', gap:8, marginBottom:8, justifyContent:'center' }}>
              {[1,2,3,4,5].map(star => (
                <button key={star} aria-label={`${star} stars`} onClick={() => setRating(star)} style={{ fontSize:40, border:'none', background:'none', cursor:'pointer', color: star <= rating ? '#F59E0B' : '#E5E7EB', transition:'transform .1s', transform: star <= rating ? 'scale(1.06)' : 'none' }}>★</button>
              ))}
            </div>
            {rating > 0 && <div style={{ textAlign:'center', fontSize:13.5, fontWeight:700, color:'#B45309', marginBottom:16 }}>{RATING_LABELS[rating]}</div>}
            <textarea placeholder="Share your experience (optional)..." value={reviewText} onChange={e => setReviewText(e.target.value)} rows={3}
              style={{ width:'100%', padding:'12px 14px', borderRadius:14, border:'1.5px solid #E2E8F0', fontSize:14, outline:'none', resize:'vertical' as any, fontFamily:'var(--font-body)', boxSizing:'border-box' as any, marginBottom:16 }}/>
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={() => { setReviewing(null); setRating(0); setReviewText(''); }} style={{ padding:'11px 18px', borderRadius:12, border:'1px solid #E2E8F0', background:'#fff', fontSize:14, cursor:'pointer', color:'#64748B' }}>{t('Cancel')}</button>
              <button onClick={handleReview} disabled={!rating || submittingReview} style={{
                flex:1, padding:'11px', borderRadius:12, border:'none',
                background: !rating || submittingReview ? '#E2E8F0' : 'linear-gradient(135deg,#0A7B6C,#12A58F)',
                color: !rating || submittingReview ? '#94A3B8' : '#fff',
                fontSize:14, fontWeight:700, cursor: !rating || submittingReview ? 'not-allowed' : 'pointer',
              }}>{submittingReview ? 'Submitting...' : 'Submit review ★'}</button>
            </div>
          </div>
        </div>
      )}

      <div className="page-bg"><div style={{ maxWidth: 940, margin: '0 auto', padding: '32px 28px 56px' }}>
        {/* Header */}
        <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'space-between', gap:16, marginBottom:22, flexWrap:'wrap' }}>
          <div>
            <h1 style={{ fontFamily:'var(--font-display)', fontSize:34, fontWeight:800, color:'#0F1F4B', letterSpacing:'-0.02em', margin:0 }}>{t('My Appointments')}</h1>
            <div style={{ fontSize:14.5, color:'#64748B', marginTop:4 }}>Your consultations, payments and care plans in one place.</div>
          </div>
          <button onClick={onBook} style={{ padding:'12px 20px', borderRadius:14, background:'linear-gradient(135deg,#0A7B6C,#12A58F)', color:'#fff', border:'none', fontSize:14, fontWeight:700, cursor:'pointer', boxShadow:'0 10px 22px rgba(10,123,108,.3)' }}>
            {t('+ Book appointment')}
          </button>
        </div>

        {/* Next appointment + stats */}
        <div className="appt-top" style={{ display:'grid', gridTemplateColumns:'minmax(0,1.6fr) minmax(0,1fr)', gap:16, marginBottom:18 }}>
          <div style={{ position:'relative', overflow:'hidden', borderRadius:24, padding:'22px 24px', color:'#fff', background:'linear-gradient(135deg,#0F1F4B 0%,#1B3A7A 55%,#0A7B6C 130%)', boxShadow:'0 18px 40px rgba(15,31,75,.25)' }}>
            <div style={{ position:'absolute', right:-40, top:-40, width:180, height:180, borderRadius:'50%', background:'rgba(255,255,255,.06)' }} />
            <div style={{ position:'absolute', right:40, bottom:-60, width:140, height:140, borderRadius:'50%', background:'rgba(18,165,143,.25)' }} />
            <div style={{ fontSize:12, fontWeight:800, letterSpacing:'.08em', textTransform:'uppercase', color:'#7DD3C7' }}>{next ? 'Next appointment' : 'Nothing booked'}</div>
            {next ? (() => { const d = dateOf(next); const ty = TYPE[next.consult_type] || TYPE.video; return (
              <div style={{ position:'relative' }}>
                <div style={{ fontSize:24, fontWeight:800, fontFamily:'var(--font-display)', margin:'6px 0 2px' }}>{next.doctor_name}</div>
                <div style={{ display:'flex', gap:14, flexWrap:'wrap', fontSize:14, color:'#CBD5E1', marginBottom:16 }}>
                  <span style={{ display:'inline-flex', alignItems:'center', gap:6 }}><CalendarDays size={15} /> {dayLabel(d)}</span>
                  <span style={{ display:'inline-flex', alignItems:'center', gap:6 }}><Clock size={15} /> {timeLabel(d)}</span>
                  <span style={{ display:'inline-flex', alignItems:'center', gap:6 }}><ty.Icon size={15} /> {t(ty.label)}</span>
                  {fromNow(d) && <span style={{ padding:'1px 9px', borderRadius:999, background:'rgba(125,211,199,.18)', color:'#7DD3C7', fontWeight:700 }}>{fromNow(d)}</span>}
                </div>
                <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                  {primaryAction(next)}
                  {onCare && <button onClick={() => onCare(next.id, next.has_assessment ? 'form' : 'form')} style={{ ...btn('soft'), background:'rgba(255,255,255,.1)', color:'#fff', border:'1px solid rgba(255,255,255,.2)' }}><ClipboardList size={15} /> {next.has_assessment ? 'View my form' : 'Fill pre-consultation form'}</button>}
                </div>
              </div>); })() : (
              <div style={{ position:'relative' }}>
                <div style={{ fontSize:22, fontWeight:800, fontFamily:'var(--font-display)', margin:'6px 0 6px' }}>Feeling unwell? Talk to a doctor today.</div>
                <div style={{ fontSize:14, color:'#CBD5E1', marginBottom:14 }}>Video, chat or phone consultations with verified allopathy, ayurveda and homeopathy doctors.</div>
                <button onClick={onBook} style={btn('primary', '#12A58F')}>{t('Find a doctor')} <ChevronRight size={15} /></button>
              </div>
            )}
          </div>
          <div className="appt-stats" style={{ display:'grid', gridTemplateRows:'repeat(3,1fr)', gap:10 }}>
            {[
              { n: upcoming.length, l: t('Upcoming'), c: '#2563EB', bg: '#EAF2FF', I: CalendarDays },
              { n: awaitingPay, l: t('Awaiting payment'), c: '#D97706', bg: '#FFF4E5', I: CreditCard },
              { n: completed, l: t('Completed'), c: '#0A7B6C', bg: '#E6F6F3', I: HeartPulse },
            ].map(x => (
              <div key={x.l} className="appt-stat" style={{ display:'flex', alignItems:'center', gap:12, background:'#fff', border:'1px solid #E6ECF5', borderRadius:18, padding:'10px 14px', boxShadow:'0 4px 14px rgba(30,64,120,.05)' }}>
                <div style={{ width:38, height:38, borderRadius:12, background:x.bg, color:x.c, display:'flex', alignItems:'center', justifyContent:'center' }}><x.I size={18} /></div>
                <div style={{ fontSize:22, fontWeight:800, color:'#0F1F4B', fontFamily:'var(--font-display)' }}>{x.n}</div>
                <div style={{ fontSize:13, color:'#64748B' }}>{x.l}</div>
              </div>
            ))}
          </div>
        </div>

        <EmergencyNotice onNav={onNav} compact />

        {/* Tabs + filters */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:12, flexWrap:'wrap', margin:'18px 0 14px' }}>
          <div style={{ display:'inline-flex', padding:4, borderRadius:14, background:'#EEF2F8' }}>
            {(['upcoming','past'] as const).map(tb => (
              <button key={tb} onClick={() => setTab(tb)} style={{ padding:'9px 18px', borderRadius:11, border:'none', fontSize:14, fontWeight:700, cursor:'pointer',
                background: tab===tb ? '#fff' : 'transparent', color: tab===tb ? '#0F1F4B' : '#64748B', boxShadow: tab===tb ? '0 2px 8px rgba(15,31,75,.1)' : 'none' }}>
                {tb === 'upcoming' ? t('Upcoming') : t('Past')} <span style={{ marginLeft:4, padding:'1px 8px', borderRadius:999, fontSize:12, background: tab===tb ? '#E6F6F3' : '#E2E8F0', color: tab===tb ? '#0A7B6C' : '#64748B' }}>{tb === 'upcoming' ? upcoming.length : past.length}</span>
              </button>
            ))}
          </div>
          <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
            {['all', 'video', 'chat', 'phone'].map(k => {
              const on = type === k; const ty = TYPE[k];
              return <button key={k} onClick={() => setType(k)} style={{ display:'inline-flex', alignItems:'center', gap:5, padding:'7px 12px', borderRadius:999, fontSize:12.5, fontWeight:700, cursor:'pointer',
                border:`1.5px solid ${on ? (ty?.color || '#0A7B6C') : '#E2E8F0'}`, background: on ? (ty?.bg || '#E6F6F3') : '#fff', color: on ? (ty?.color || '#0A7B6C') : '#64748B' }}>
                {ty && <ty.Icon size={13} />}{k === 'all' ? 'All' : t(ty.label)}</button>;
            })}
          </div>
        </div>

        {/* List */}
        {isLoading ? (
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {[0,1,2].map(i => <div key={i} style={{ height:120, borderRadius:20, background:'linear-gradient(90deg,#F1F5F9,#F8FAFC,#F1F5F9)', backgroundSize:'200% 100%', animation:'apptShimmer 1.2s infinite' }} />)}
          </div>
        ) : list.length === 0 ? (
          <div style={{ textAlign:'center', padding:'48px 24px', background:'#fff', borderRadius:24, border:'1px dashed #D6DEEA' }}>
            <div style={{ width:72, height:72, borderRadius:22, margin:'0 auto 14px', background:'#E6F6F3', color:'#0A7B6C', display:'flex', alignItems:'center', justifyContent:'center' }}><CalendarDays size={34} /></div>
            <div style={{ fontSize:18, fontWeight:800, color:'#0F1F4B', marginBottom:6 }}>
              {type !== 'all' ? `No ${type} consultations here` : tab === 'upcoming' ? 'No upcoming appointments' : 'No past appointments'}
            </div>
            <div style={{ fontSize:14, color:'#64748B', marginBottom:18 }}>
              {tab === 'upcoming' ? 'Book a consultation to get started.' : 'Your completed consultations will appear here.'}
            </div>
            {tab === 'upcoming' && <button onClick={onBook} style={btn('primary')}>{t('Find a doctor')}</button>}
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
            {groups.map(g => (
              <div key={g.label}>
                <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
                  <span style={{ fontSize:13, fontWeight:800, color: g.label === 'Today' ? '#0A7B6C' : '#0F1F4B', textTransform:'uppercase', letterSpacing:'.06em' }}>{g.label}</span>
                  <span style={{ flex:1, height:1, background:'#E6ECF5' }} />
                  <span style={{ fontSize:12, color:'#94A3B8' }}>{g.items.length}</span>
                </div>
                <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                  {g.items.map((item: any) => <Card key={item.id} item={item} />)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div></div>
      <style>{`
        @keyframes apptShimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }
        .appt-card { transition: box-shadow .15s, transform .15s; }
        .appt-card:hover { box-shadow: 0 10px 28px rgba(30,64,120,.10) !important; transform: translateY(-1px); }
        @media (max-width: 760px) {
          .appt-top { grid-template-columns: 1fr !important; }
          .appt-stats { grid-template-rows: none !important; grid-template-columns: repeat(3, 1fr); }
          .appt-stat { flex-direction: column; gap: 4px !important; padding: 10px 6px !important; text-align: center; }
          .appt-avatar { display: none !important; }
          .appt-row { flex-wrap: wrap; }
          .appt-main-action { width: 100%; flex-direction: row !important; justify-content: space-between; align-items: center !important; }
        }
      `}</style>
    </>
  );
}
