import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays, CheckCircle2, XCircle, BarChart3, Clock, Video, MessageCircle, Phone, Building2, BadgeCheck, Star,
  CalendarPlus, CalendarClock, X, FileText, CreditCard, ClipboardList, HeartPulse, RotateCcw, Stethoscope, ShieldCheck,
  Filter, ChevronRight, Mic,
} from 'lucide-react';
import { api } from '../api';
import EmergencyNotice from '../components/EmergencyNotice';
import { Person } from '../components/Illustrations';
import { useT } from '../i18n';
import { payForAppointment, rupees, REFUND_LABEL } from '../utils/checkout';

/* Palette for this page (purple / indigo, as in the design). */
const P = { deep: '#3B1E8F', main: '#6D28D9', mid: '#7C3AED', soft: '#EDE7FF', ink: '#1B1446', grey: '#6B6890', line: '#ECE8F7' };
const GRAD = 'linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%)';

const STATUS_LABEL: Record<string, string> = { pending_payment: 'Awaiting payment', booked: 'Booked', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show', ongoing: 'Ongoing' };
const STATUS_STYLE: Record<string, { bg: string; color: string; Icon: any }> = {
  pending_payment: { bg: '#FFF4E0', color: '#B45309', Icon: CreditCard },
  booked:    { bg: '#E9EEFF', color: '#3B4FD8', Icon: CalendarDays },
  confirmed: { bg: '#E3F7EC', color: '#15803D', Icon: CheckCircle2 },
  ongoing:   { bg: '#FFF4E0', color: '#B45309', Icon: Clock },
  completed: { bg: '#E3F7EC', color: '#15803D', Icon: CheckCircle2 },
  cancelled: { bg: '#FDECEF', color: '#BE123C', Icon: XCircle },
  no_show:   { bg: '#F1F0F7', color: '#57536E', Icon: XCircle },
};
const TYPE: Record<string, { Icon: any; label: string }> = {
  video:  { Icon: Video, label: 'Video Consultation' },
  chat:   { Icon: MessageCircle, label: 'Chat Consultation' },
  phone:  { Icon: Phone, label: 'Audio Consultation' },
  clinic: { Icon: Building2, label: 'Clinic Visit' },
};
const dateOf = (a: any) => new Date(`${String(a.appt_date || '').slice(0, 10)}T${String(a.appt_time || '00:00').slice(0, 5)}:00`);
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const dayText = (d: Date) => {
  const full = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  if (sameDay(d, new Date())) return `Today, ${full}`;
  if (sameDay(d, new Date(Date.now() + 86400000))) return `Tomorrow, ${full}`;
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};
const timeText = (d: Date) => d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
const fromNow = (d: Date) => {
  const m = Math.round((d.getTime() - Date.now()) / 60000);
  if (m < -30) return null; if (m <= 5) return 'Starting now';
  if (m < 60) return `in ${m} min`; if (m < 1440) return `in ${Math.round(m / 60)} hr`;
  return null;
};
const hash = (s = '') => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const SKINS = ['#F2C9A8', '#E0AC83', '#C68B61', '#A86F4C'];
const HAIR = ['#2B1B14', '#3B2A20', '#1C1C1C', '#5A3A28'];

/** Doctor's photo, or a friendly illustrated doctor if none was uploaded. */
function DoctorPhoto({ item, size }: { item: any; size: number }) {
  const [broken, setBroken] = useState(false);
  const h = hash(item.doctor_name);
  return (
    <div style={{ width: size, height: size, borderRadius: size > 80 ? 22 : 18, overflow: 'hidden', flexShrink: 0, position: 'relative',
      background: 'linear-gradient(160deg,#EAF1FF 0%,#E9E4FF 100%)', boxShadow: 'inset 0 0 0 1px rgba(109,40,217,.06)' }}>
      {item.doctor_avatar && !broken
        ? <img src={item.doctor_avatar} alt={item.doctor_name} onError={() => setBroken(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <svg viewBox="0 0 200 200" width="100%" height="100%" aria-label={item.doctor_name}>
            <Person skin={SKINS[h % 4]} hair={HAIR[(h >> 3) % 4]} coat="#FFFFFF" shirt={['#93C5FD', '#C4B5FD', '#99F6E4'][(h >> 5) % 3]} long={(h >> 7) % 2 === 0} steth x={10} y={18} w={180} h={216} />
          </svg>}
    </div>
  );
}

export default function AppointmentsPage({ onBook, onChat, onVideo, onNav, onCare }: {
  onNav?: (path: string, state?: any) => void;
  onCare?: (id: string, tab?: string) => void;
  onBook: () => void;
  onChat?: (id: string, doctorName?: string) => void;
  onVideo?: (id: string, doctorName?: string) => void;
}) {
  const t = useT();
  const [tab, setTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
  const [type, setType] = useState('all');
  const [reviewing, setReviewing] = useState<any>(null);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: async () => (await api.get('/patients/me/appointments')).data.data as any[] || [],
  });

  const all = data || [];
  const upcoming = all.filter((a: any) => ['booked', 'confirmed', 'ongoing'].includes(a.status) || (a.status === 'pending_payment' && a.hold_expires_at && new Date(a.hold_expires_at) > new Date()))
    .sort((a: any, b: any) => dateOf(a).getTime() - dateOf(b).getTime());
  const past = all.filter((a: any) => ['completed', 'no_show'].includes(a.status)).sort((a: any, b: any) => dateOf(b).getTime() - dateOf(a).getTime());
  const cancelled = all.filter((a: any) => a.status === 'cancelled').sort((a: any, b: any) => dateOf(b).getTime() - dateOf(a).getTime());
  const base = tab === 'upcoming' ? upcoming : tab === 'past' ? past : cancelled;
  const list = base.filter((a: any) => type === 'all' || a.consult_type === type);
  const next = upcoming.find((a: any) => a.status !== 'pending_payment') || upcoming[0];
  const completedCount = all.filter((a: any) => a.status === 'completed').length;
  const total = all.filter((a: any) => a.status !== 'pending_payment').length;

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

  const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

  const b = (kind: 'primary' | 'outline' | 'danger' | 'pay' | 'teal'): any => ({
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '11px 20px', borderRadius: 14, fontSize: 14.5, fontWeight: 700,
    cursor: 'pointer', whiteSpace: 'nowrap', transition: 'transform .12s, box-shadow .12s',
    ...(kind === 'primary' ? { background: GRAD, color: '#fff', border: 'none', boxShadow: '0 10px 22px rgba(109,40,217,.28)' }
      : kind === 'pay' ? { background: 'linear-gradient(135deg,#F59E0B,#EA580C)', color: '#fff', border: 'none', boxShadow: '0 10px 22px rgba(234,88,12,.25)' }
      : kind === 'teal' ? { background: 'linear-gradient(135deg,#0A7B6C,#12A58F)', color: '#fff', border: 'none' }
      : kind === 'danger' ? { background: '#fff', color: '#E11D48', border: '1.5px solid #FBC7D2' }
      : { background: '#fff', color: P.deep, border: `1.5px solid ${P.line}` }),
  });

  const mainAction = (item: any, big = false): any => {
    if (item.status === 'pending_payment') return <button className="ap-press" onClick={() => handlePay(item)} style={b('pay')}><CreditCard size={17} /> Pay {rupees(item.amount_paise)}</button>;
    if (item.status === 'confirmed' && item.consult_type === 'video' && onVideo)
      return <button className="ap-press" onClick={() => onVideo(item.id, item.doctor_name)} style={b('primary')}><Video size={17} /> {big ? 'Join Consultation' : 'Join Consultation'}</button>;
    return null;
  };

  const InfoBar = ({ item }: { item: any }) => {
    const d = dateOf(item); const ty = TYPE[item.consult_type] || TYPE.video;
    const cell: any = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: P.ink, whiteSpace: 'nowrap' };
    return (
      <div className="ap-info" style={{ display: 'flex', alignItems: 'center', background: '#F7F5FE', borderRadius: 14, padding: '11px 16px', flexWrap: 'wrap', gap: '8px 22px' }}>
        <span style={cell}><CalendarDays size={17} color={P.main} /> {dayText(d)}</span>
        <span style={cell}><Clock size={17} color={P.main} /> {timeText(d)}</span>
        <span style={cell}><ty.Icon size={17} color={P.main} /> {ty.label}</span>
      </div>
    );
  };

  const Card = ({ item }: { item: any }) => {
    const ss = STATUS_STYLE[item.status] || STATUS_STYLE.booked;
    const isUp = tab === 'upcoming';
    const canCancel = ['pending_payment', 'booked', 'confirmed'].includes(item.status);
    const canMessage = ['booked', 'confirmed', 'ongoing'].includes(item.status) && onChat;
    const soon = isUp ? fromNow(dateOf(item)) : null;
    const rating = Number(item.avg_rating || 0);
    return (
      <div className="ap-card" style={{ background: '#fff', borderRadius: 24, padding: 20, border: `1px solid ${P.line}`, boxShadow: '0 10px 30px rgba(76,45,160,.07)', opacity: item.status === 'cancelled' ? .9 : 1 }}>
        <div className="ap-card-top" style={{ display: 'flex', gap: 20 }}>
          <DoctorPhoto item={item} size={132} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 21, fontWeight: 800, color: P.ink, fontFamily: 'var(--font-display)' }}>
                  {item.doctor_name}{item.doctor_verified !== false && <BadgeCheck size={21} fill={P.mid} color="#fff" aria-label="Verified" />}
                </div>
                <div style={{ fontSize: 14.5, color: P.grey, marginTop: 2, textTransform: 'capitalize' }}>
                  {item.specialization || item.medical_system}{item.experience_years ? <span style={{ textTransform: 'none' }}>{'  •  '}{item.experience_years} yrs experience</span> : null}
                </div>
                {rating > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <Star size={17} fill="#F5B301" color="#F5B301" />
                    <b style={{ fontSize: 15, color: P.ink }}>{rating.toFixed(1)}</b>
                    <span style={{ fontSize: 13, color: P.grey }}>({Number(item.total_reviews || 0).toLocaleString('en-IN')} reviews)</span>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 12, background: ss.bg, color: ss.color, fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' }}>
                  <ss.Icon size={16} /> {t(STATUS_LABEL[item.status] || item.status)}
                </span>
                {soon && <span style={{ fontSize: 12.5, fontWeight: 800, color: soon === 'Starting now' ? '#E11D48' : P.main }}>{soon}</span>}
              </div>
            </div>
            <div style={{ marginTop: 12 }}><InfoBar item={item} /></div>
            {(item.amount_paise > 0 || item.refund_status || item.status === 'pending_payment' || item.amount_paise === 0) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: 13, color: item.refund_status === 'failed' ? '#B45309' : P.grey }}>
                <CreditCard size={14} />
                {item.status === 'pending_payment'
                  ? <>{rupees(item.amount_paise)} to pay · slot held until {new Date(item.hold_expires_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</>
                  : item.refund_status ? <>{REFUND_LABEL[item.refund_status] || item.refund_status}{item.refund_amount ? ` · ${rupees(item.refund_amount)}` : ''}</>
                  : item.payment_status === 'paid' ? <>Paid {rupees(item.amount_paise)}</> : item.amount_paise === 0 ? <>Free with your plan</> : <>—</>}
              </div>
            )}
          </div>
        </div>

        {isUp && onCare && (
          <button onClick={() => onCare(item.id, 'form')} style={{ width: '100%', marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderRadius: 14, cursor: 'pointer', textAlign: 'left', fontSize: 13.5, fontWeight: 600,
            border: `1px solid ${item.has_assessment ? '#CDEFDD' : '#F8DDA4'}`, background: item.has_assessment ? '#F1FBF5' : '#FFF9EB', color: item.has_assessment ? '#15803D' : '#92400E' }}>
            <ClipboardList size={17} />
            <span style={{ flex: 1 }}>{item.has_assessment ? t('Pre-consultation form sent to the doctor · tap to update') : t('Fill the 2-minute pre-consultation form so your doctor is prepared →')}</span>
            <ChevronRight size={17} />
          </button>
        )}

        <div className="ap-actions" style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
          {isUp ? <>
            {mainAction(item)}
            {canMessage && <button className="ap-press" onClick={() => onChat!(item.id, item.doctor_name)} style={b('outline')}><MessageCircle size={17} color={P.main} /> Message</button>}
            {item.status === 'booked' && <button className="ap-press" onClick={() => handleReschedule(item)} style={b('outline')}><CalendarClock size={17} color={P.main} /> {t('Reschedule')}</button>}
            {canCancel && <button className="ap-press" onClick={() => handleCancel(item)} style={b('danger')}><X size={17} /> {t('Cancel')}</button>}
          </> : <>
            {onCare && item.status === 'completed' && (
              <button className="ap-press" onClick={() => onCare(item.id, item.has_care_plan ? 'plan' : 'rx')} style={item.has_care_plan ? b('teal') : b('outline')}>
                {item.has_care_plan ? <><HeartPulse size={17} /> {t('Care plan')}</> : <><FileText size={17} color={P.main} /> {t('Details')}</>}
              </button>
            )}
            {item.status === 'completed' && <button className="ap-press" onClick={() => { setReviewing(item); setRating(0); setReviewText(''); }} style={b('outline')}><Star size={17} color="#F5B301" /> {t('Rate consultation')}</button>}
            <button className="ap-press" onClick={onBook} style={b('outline')}><RotateCcw size={17} color={P.main} /> {t('Book again')}</button>
            {item.status === 'cancelled' && item.cancellation_reason && <span style={{ alignSelf: 'center', fontSize: 13, color: P.grey }}>Reason: {item.cancellation_reason}</span>}
          </>}
        </div>
      </div>
    );
  };

  const stats = [
    { label: t('Upcoming'), n: upcoming.length, Icon: CalendarDays, fg: '#5B3BEA', bg: 'linear-gradient(160deg,#F3EFFF,#ECE6FF)' },
    { label: t('Completed'), n: completedCount, Icon: CheckCircle2, fg: '#0F9F6E', bg: 'linear-gradient(160deg,#EAFBF4,#E1F6FB)' },
    { label: t('Cancelled'), n: cancelled.length, Icon: XCircle, fg: '#E11D74', bg: 'linear-gradient(160deg,#FFF0F6,#FDE7F1)' },
    { label: 'Total Consultations', n: total, Icon: BarChart3, fg: '#EA8A0C', bg: 'linear-gradient(160deg,#FFF6EA,#FFEFD9)' },
  ];
  const rescheduleTarget = upcoming.find((a: any) => a.status === 'booked');
  const cancelTarget = upcoming.find((a: any) => ['pending_payment', 'booked', 'confirmed'].includes(a.status));
  const quick = [
    { label: 'Book a Consultation', Icon: CalendarPlus, fg: '#7C3AED', bg: '#F1ECFF', on: onBook, disabled: false },
    { label: 'Reschedule Appointment', Icon: CalendarClock, fg: '#3B5BDB', bg: '#EAF0FF', on: () => rescheduleTarget && handleReschedule(rescheduleTarget), disabled: !rescheduleTarget,
      hint: rescheduleTarget ? `${rescheduleTarget.doctor_name}` : 'Only before the doctor confirms' },
    { label: 'Cancel Appointment', Icon: X, fg: '#E11D48', bg: '#FFEEF2', on: () => cancelTarget && handleCancel(cancelTarget), disabled: !cancelTarget, hint: cancelTarget ? `${cancelTarget.doctor_name}` : 'Nothing to cancel' },
    { label: 'View Prescriptions', Icon: FileText, fg: '#EA8A0C', bg: '#FFF4E6', on: () => onNav?.('/prescriptions'), disabled: !onNav },
  ];

  return (
    <>
      {reviewing && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(27,20,70,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 24, padding: 28, maxWidth: 440, width: '100%', boxShadow: '0 30px 60px rgba(27,20,70,.3)' }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, color: P.ink, marginBottom: 4 }}>Rate your consultation</h2>
            <p style={{ fontSize: 13.5, color: P.grey, marginBottom: 20 }}>with {reviewing.doctor_name}</p>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8, justifyContent: 'center' }}>
              {[1, 2, 3, 4, 5].map(star => (
                <button key={star} aria-label={`${star} stars`} onClick={() => setRating(star)} style={{ fontSize: 40, border: 'none', background: 'none', cursor: 'pointer', color: star <= rating ? '#F5B301' : '#E5E7EB' }}>★</button>
              ))}
            </div>
            {rating > 0 && <div style={{ textAlign: 'center', fontSize: 13.5, fontWeight: 700, color: '#B45309', marginBottom: 16 }}>{RATING_LABELS[rating]}</div>}
            <textarea placeholder="Share your experience (optional)..." value={reviewText} onChange={e => setReviewText(e.target.value)} rows={3}
              style={{ width: '100%', padding: '12px 14px', borderRadius: 14, border: `1.5px solid ${P.line}`, fontSize: 14, outline: 'none', resize: 'vertical' as any, fontFamily: 'var(--font-body)', boxSizing: 'border-box' as any, marginBottom: 16 }} />
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => { setReviewing(null); setRating(0); setReviewText(''); }} style={{ padding: '11px 18px', borderRadius: 12, border: `1px solid ${P.line}`, background: '#fff', fontSize: 14, cursor: 'pointer', color: P.grey }}>{t('Cancel')}</button>
              <button onClick={handleReview} disabled={!rating || submittingReview} style={{ ...b('primary'), flex: 1, opacity: !rating || submittingReview ? .5 : 1, cursor: !rating || submittingReview ? 'not-allowed' : 'pointer' }}>
                {submittingReview ? 'Submitting...' : 'Submit review ★'}</button>
            </div>
          </div>
        </div>
      )}

      <div className="ap-page" style={{ minHeight: '100%', background: 'radial-gradient(1200px 500px at 85% -10%, #EEE8FF 0%, rgba(238,232,255,0) 60%), linear-gradient(180deg,#FBFAFF 0%,#F6F4FD 100%)' }}>
        <div className="ap-wrap" style={{ maxWidth: 1240, margin: '0 auto', padding: '30px 28px 56px', display: 'grid', gridTemplateColumns: 'minmax(0,1.42fr) minmax(320px,1fr)', gap: 26 }}>

          {/* ── Left column ── */}
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 24 }}>
              <div style={{ width: 84, height: 84, borderRadius: 24, background: 'linear-gradient(160deg,#FFFFFF,#EEE9FF)', boxShadow: '0 12px 28px rgba(109,40,217,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <CalendarDays size={42} color={P.main} strokeWidth={2.2} />
              </div>
              <div>
                <h1 className="ap-title" style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 40, fontWeight: 800, letterSpacing: '-0.02em', color: P.ink, lineHeight: 1.05 }}>
                  {t('My Appointments') === 'My Appointments' ? <>My <span style={{ background: 'linear-gradient(90deg,#7C3AED,#9333EA)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Appointments</span></> : t('My Appointments')}
                </h1>
                <div style={{ fontSize: 17, color: P.grey, marginTop: 6 }}>Track, manage and join your consultations in one place.</div>
              </div>
            </div>

            <div className="ap-stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 14, marginBottom: 22 }}>
              {stats.map(s => (
                <div key={s.label} style={{ background: s.bg, borderRadius: 20, padding: '18px 18px 16px', border: '1px solid rgba(255,255,255,.8)', boxShadow: '0 8px 20px rgba(76,45,160,.06)' }}>
                  <s.Icon size={30} color={s.fg} strokeWidth={2.2} />
                  <div style={{ fontSize: 15, color: P.grey, marginTop: 14 }}>{s.label}</div>
                  <div style={{ fontSize: 32, fontWeight: 800, color: P.ink, fontFamily: 'var(--font-display)', lineHeight: 1.1 }}>{isLoading ? '–' : s.n}</div>
                </div>
              ))}
            </div>

            <div className="ap-em-main" style={{ marginBottom: 18 }}><EmergencyNotice onNav={onNav} compact /></div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
              <div className="ap-tabs" style={{ display: 'inline-flex', padding: 5, borderRadius: 18, background: '#EFEBFA', gap: 4 }}>
                {([['upcoming', t('Upcoming'), upcoming.length], ['past', t('Past'), past.length], ['cancelled', t('Cancelled'), cancelled.length]] as const).map(([k, l, n]) => (
                  <button key={k} onClick={() => setTab(k as any)} style={{ padding: '11px 22px', borderRadius: 14, border: 'none', cursor: 'pointer', fontSize: 15.5, fontWeight: 700, whiteSpace: 'nowrap',
                    background: tab === k ? GRAD : 'transparent', color: tab === k ? '#fff' : '#4B4670', boxShadow: tab === k ? '0 8px 18px rgba(109,40,217,.3)' : 'none' }}>
                    {l} ({n})
                  </button>
                ))}
              </div>
              <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                <Filter size={17} color={P.ink} style={{ position: 'absolute', left: 14, pointerEvents: 'none' }} />
                <select value={type} onChange={e => setType(e.target.value)} aria-label="Consultation type"
                  style={{ appearance: 'none', padding: '12px 40px 12px 40px', borderRadius: 16, border: `1px solid ${P.line}`, background: '#fff', fontSize: 15, fontWeight: 700, color: P.ink, cursor: 'pointer', boxShadow: '0 6px 16px rgba(76,45,160,.06)', fontFamily: 'var(--font-body)' }}>
                  <option value="all">All Consultations</option><option value="video">Video</option><option value="phone">Audio</option><option value="chat">Chat</option>
                </select>
                <ChevronRight size={16} color={P.ink} style={{ position: 'absolute', right: 14, transform: 'rotate(90deg)', pointerEvents: 'none' }} />
              </label>
            </div>

            {isLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {[0, 1].map(i => <div key={i} style={{ height: 230, borderRadius: 24, background: 'linear-gradient(90deg,#F1EEFA,#F9F8FE,#F1EEFA)', backgroundSize: '200% 100%', animation: 'apShimmer 1.2s infinite' }} />)}
              </div>
            ) : list.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '52px 24px', background: '#fff', borderRadius: 24, border: `1.5px dashed ${P.line}` }}>
                <div style={{ width: 80, height: 80, borderRadius: 24, margin: '0 auto 14px', background: P.soft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CalendarDays size={38} color={P.main} /></div>
                <div style={{ fontSize: 19, fontWeight: 800, color: P.ink, marginBottom: 6 }}>
                  {type !== 'all' ? 'No consultations of this type here' : tab === 'upcoming' ? 'No upcoming appointments' : tab === 'past' ? 'No past appointments' : 'No cancelled appointments'}
                </div>
                <div style={{ fontSize: 14.5, color: P.grey, marginBottom: 18 }}>{tab === 'upcoming' ? 'Book a consultation to get started.' : 'They will show up here.'}</div>
                {tab === 'upcoming' && <button onClick={onBook} style={b('primary')}><CalendarPlus size={17} /> Book a Consultation</button>}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {list.map((item: any) => <Card key={item.id} item={item} />)}
              </div>
            )}
          </div>

          {/* ── Right column ── */}
          <div className="ap-side" style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0, alignSelf: 'start', position: 'sticky', top: 20 }}>
            {/* Next appointment */}
            <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 28, padding: '24px 22px 22px', background: 'linear-gradient(140deg,#7C3AED 0%,#5B3BEA 45%,#4F6BF0 100%)', color: '#fff', boxShadow: '0 22px 44px rgba(91,59,234,.35)' }}>
              <div style={{ position: 'absolute', right: -70, bottom: -90, width: 260, height: 260, borderRadius: '50%', background: 'rgba(255,255,255,.08)' }} />
              <Stethoscope size={88} color="rgba(255,255,255,.85)" strokeWidth={1.6} style={{ position: 'absolute', right: 18, top: 16 }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-display)', marginBottom: 14, position: 'relative' }}>
                <CalendarDays size={24} /> Next Appointment
              </div>
              {next ? (() => { const d = dateOf(next); const ty = TYPE[next.consult_type] || TYPE.video; const act = mainAction(next, true); return (
                <>
                  <div style={{ position: 'relative', background: 'rgba(255,255,255,.93)', borderRadius: 20, padding: 16, color: P.ink }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <div style={{ borderRadius: '50%', overflow: 'hidden', width: 72, height: 72, flexShrink: 0 }}><DoctorPhoto item={next} size={72} /></div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 19, fontWeight: 800, fontFamily: 'var(--font-display)' }}>{next.doctor_name}</div>
                        <div style={{ fontSize: 14, color: P.grey, textTransform: 'capitalize' }}>{next.specialization || next.medical_system}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', marginTop: 14, fontSize: 14.5, fontWeight: 600 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><CalendarDays size={17} color={P.main} /> {dayText(d)}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><Clock size={17} color={P.main} /> {timeText(d)}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, width: '100%' }}><ty.Icon size={17} color={P.main} /> {ty.label}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16, position: 'relative' }}>
                    {act && next.status === 'confirmed' && next.consult_type === 'video'
                      ? <button className="ap-press" onClick={() => onVideo!(next.id, next.doctor_name)} style={{ ...b('outline'), background: '#fff', color: P.main, border: 'none', padding: '13px 34px', fontSize: 16.5, boxShadow: '0 10px 24px rgba(27,20,70,.18)' }}><Video size={20} /> Join Consultation</button>
                      : next.status === 'pending_payment' ? <button className="ap-press" onClick={() => handlePay(next)} style={{ ...b('outline'), background: '#fff', color: '#B45309', border: 'none', padding: '13px 30px', fontSize: 16 }}><CreditCard size={19} /> Pay {rupees(next.amount_paise)} to confirm</button>
                      : onChat ? <button className="ap-press" onClick={() => onChat(next.id, next.doctor_name)} style={{ ...b('outline'), background: '#fff', color: P.main, border: 'none', padding: '13px 30px', fontSize: 16 }}><MessageCircle size={19} /> {next.status === 'booked' ? 'Message (awaiting confirmation)' : 'Open Consultation'}</button> : null}
                  </div>
                </>); })() : (
                <div style={{ position: 'relative', background: 'rgba(255,255,255,.12)', borderRadius: 20, padding: 18 }}>
                  <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>No upcoming appointment</div>
                  <div style={{ fontSize: 14, opacity: .85, marginBottom: 14 }}>Talk to a verified doctor by video, audio or chat.</div>
                  <button onClick={onBook} style={{ ...b('outline'), background: '#fff', color: P.main, border: 'none' }}><CalendarPlus size={18} /> Book a Consultation</button>
                </div>
              )}
            </div>

            {/* Quick actions */}
            <div style={{ background: 'rgba(255,255,255,.75)', borderRadius: 24, padding: 20, border: `1px solid ${P.line}`, boxShadow: '0 10px 26px rgba(76,45,160,.06)' }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: P.ink, fontFamily: 'var(--font-display)', marginBottom: 14 }}>Quick Actions</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>
                {quick.map(q => (
                  <button key={q.label} className="ap-press" disabled={q.disabled} onClick={q.on} title={(q as any).hint}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 12px', borderRadius: 18, border: `1px solid ${P.line}`, background: '#fff', cursor: q.disabled ? 'not-allowed' : 'pointer', opacity: q.disabled ? .55 : 1, textAlign: 'left' }}>
                    <span style={{ width: 52, height: 52, borderRadius: '50%', background: q.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><q.Icon size={24} color={q.fg} /></span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: P.ink, lineHeight: 1.25 }}>{q.label}</span>
                      {(q as any).hint && <span style={{ display: 'block', fontSize: 12, color: P.grey, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(q as any).hint}</span>}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="ap-em-side"><EmergencyNotice onNav={onNav} compact /></div>

            {/* Promo */}
            <div className="ap-promo" onClick={onBook} style={{ position: 'relative', overflow: 'hidden', borderRadius: 26, padding: '24px 22px', cursor: 'pointer', color: '#fff', background: 'linear-gradient(135deg,#2B2FA8 0%,#4338CA 50%,#6D28D9 100%)', boxShadow: '0 18px 40px rgba(67,56,202,.3)', minHeight: 196 }}>
              <div style={{ position: 'absolute', right: -6, bottom: -18, width: 150, height: 210, borderRadius: 28, background: 'linear-gradient(160deg,#5B6CFF,#3B2FC9)', border: '6px solid #1E1B6B', transform: 'rotate(10deg)', boxShadow: '0 20px 40px rgba(0,0,0,.25)', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: 10, borderRadius: 16, background: 'linear-gradient(180deg,#E9E4FF,#C9D6FF)' }}>
                  <svg viewBox="0 0 200 200" width="100%" height="78%"><Person skin="#F2C9A8" hair="#2B1B14" coat="#fff" shirt="#93C5FD" long steth x={20} y={22} w={160} h={192} /></svg>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
                    {['#3B82F6', '#EF4444', '#7C3AED'].map(c => <span key={c} style={{ width: 18, height: 18, borderRadius: '50%', background: c }} />)}
                  </div>
                </div>
              </div>
              <div style={{ position: 'relative', maxWidth: '64%' }}>
                <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, fontFamily: 'var(--font-display)' }}>Consult a Doctor Anytime, Anywhere</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 14px', marginTop: 16, fontSize: 14.5, fontWeight: 600 }}>
                  {[[Video, 'Video', '#22D3EE'], [Mic, 'Audio', '#A78BFA'], [MessageCircle, 'Chat', '#F59E0B']].map(([I, l, c]: any) => (
                    <span key={l} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 26, height: 26, borderRadius: 8, background: c, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><I size={15} color="#fff" /></span>{l}</span>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 14px', marginTop: 14, fontSize: 13.5, opacity: .95 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><BadgeCheck size={17} color="#5EEAD4" /> Verified Doctors</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><ShieldCheck size={17} color="#5EEAD4" /> Secure &amp; Private</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes apShimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }
        .ap-em-main { display: none; }
        .ap-press:not(:disabled):hover { transform: translateY(-1px); }
        .ap-card { transition: box-shadow .15s; }
        .ap-card:hover { box-shadow: 0 16px 36px rgba(76,45,160,.12) !important; }
        @media (max-width: 1100px) { .ap-wrap { grid-template-columns: 1fr !important; } .ap-side { position: static !important; } .ap-promo { display: none; } .ap-em-main { display: block; } .ap-em-side { display: none; } }
        @media (max-width: 680px) {
          .ap-wrap { padding: 20px 14px 40px !important; }
          .ap-stats { grid-template-columns: repeat(2, minmax(0,1fr)) !important; }
          .ap-card-top { flex-direction: column; }
          .ap-title { font-size: 30px !important; }
          .ap-quick-sub { display: none; }
          .ap-actions > button { flex: 1 1 calc(50% - 6px); }
          .ap-tabs button { padding: 10px 14px !important; font-size: 14px !important; }
        }
      `}</style>
    </>
  );
}
