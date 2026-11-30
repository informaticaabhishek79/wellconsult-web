import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft, ArrowRight, Video, Phone, Building2, MessageCircle, CalendarDays, Clock, User, FileText, UploadCloud, X, Check,
  ChevronLeft, ChevronRight, Zap, ShieldCheck, CreditCard, Gift, Sun, Sunset, Moon, Copy, CalendarPlus, RefreshCw, Ban,
  ClipboardList, Lock, Star, Users, Download, CircleCheck, Hourglass, Home,
} from 'lucide-react';
import { api, ActAs } from '../api';
import { useAuth } from '../store';
import EmergencyNotice from '../components/EmergencyNotice';
import DoctorPhoto from '../components/DoctorPhoto';
import { payWithRazorpay, payForAppointment, rupees } from '../utils/checkout';
import {
  CARE_CSS, Stepper, systemOf, MODES, todayIST, addDays, pad2, time12, longDate, dayLabel, nextSlotLabel, Verified, listOf,
} from '../components/care/CareKit';

declare global { interface Window { Razorpay: any } }

const STEPS = ['Consultation type', 'Date & time', 'Patient details', 'Review & pay'];
const MODE_ICON: Record<string, any> = { video: Video, phone: Phone, clinic: Building2, chat: MessageCircle };
const MODE_DESC: Record<string, string> = {
  video: 'Secure video call from your phone or laptop',
  phone: 'Voice consultation — no camera needed',
  clinic: 'Visit the doctor at their clinic',
  chat: 'Message the doctor in the app',
};
const ORDER = ['video', 'phone', 'clinic', 'chat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DURATIONS = ['Today', '2–3 days', 'About a week', '2–4 weeks', 'More than a month'];
const DRAFT_KEY = 'dd_booking_draft';
const MAX_FILE = 10 * 1024 * 1024;

type Preset = { date?: string; time?: string; type?: string } | null | undefined;
type Upload = { id?: string; name: string; size: number; state: 'uploading' | 'done' | 'error'; error?: string };

const CSS = `
.bk-crumb{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--cx-muted);margin-bottom:8px;flex-wrap:wrap}
.bk-crumb button{background:none;border:0;padding:0;color:var(--cx-muted);cursor:pointer;font-size:12.5px;display:inline-flex;align-items:center;gap:5px}
.bk-crumb button:hover{color:var(--cx-pri)}
.bk-crumb b{color:var(--cx-ink)}
.bk-title{display:flex;align-items:center;gap:12px;margin-bottom:18px}
.bk-back{width:38px;height:38px;border-radius:50%;border:1px solid var(--cx-line);background:#fff;display:grid;place-items:center;cursor:pointer;flex-shrink:0;color:var(--cx-ink)}
.bk-grid{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:20px;align-items:start}
.bk-main{display:flex;flex-direction:column;gap:16px;min-width:0}
.bk-stepcard{padding:16px 20px}
.bk-types{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.bk-type{display:flex;gap:14px;align-items:center;padding:16px;border-radius:16px;border:1.5px solid var(--cx-line);background:#fff;cursor:pointer;text-align:left;transition:border-color .15s,box-shadow .15s}
.bk-type:hover{border-color:#CFC4FF}
.bk-type.on{border-color:var(--cx-pri);background:#FBFAFF;box-shadow:0 0 0 4px rgba(91,59,234,.1)}
.bk-type>span{width:46px;height:46px;border-radius:14px;background:var(--cx-pri-soft);color:var(--cx-pri);display:grid;place-items:center;flex-shrink:0}
.bk-type.on>span{background:var(--cx-pri);color:#fff}
.bk-type div{flex:1;min-width:0}
.bk-type b{display:block;font-size:14.5px}
.bk-type small{display:block;font-size:12.5px;color:var(--cx-muted);margin-top:2px;line-height:1.4}
.bk-type em{font-style:normal;font-weight:850;font-size:15px;color:var(--cx-ink);flex-shrink:0}
.bk-radio{width:20px;height:20px;border-radius:50%;border:2px solid #C9CCE0;flex-shrink:0;display:grid;place-items:center}
.bk-type.on .bk-radio{border-color:var(--cx-pri);background:var(--cx-pri);color:#fff}
.bk-dt{display:grid;grid-template-columns:minmax(0,330px) minmax(0,1fr);gap:0}
.bk-cal{padding:20px;border-right:1px solid var(--cx-line)}
.bk-cal-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.bk-cal-head b{font-size:15px}
.bk-nav{width:30px;height:30px;border-radius:50%;border:1px solid var(--cx-line);background:#fff;display:grid;place-items:center;cursor:pointer;color:var(--cx-ink2)}
.bk-nav:disabled{opacity:.35;cursor:default}
.bk-dow,.bk-days{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
.bk-dow span{font-size:11.5px;font-weight:700;color:var(--cx-muted);padding:4px 0}
.bk-day{aspect-ratio:1;border-radius:50%;border:0;background:none;font-size:13.5px;font-weight:650;cursor:pointer;color:var(--cx-ink);position:relative}
.bk-day:hover:not(:disabled){background:var(--cx-pri-soft)}
.bk-day:disabled{color:#C9CCE0;cursor:default}
.bk-day.today{color:var(--cx-pri);font-weight:850}
.bk-day.on{background:var(--cx-pri);color:#fff;box-shadow:0 6px 14px rgba(91,59,234,.3)}
.bk-day.next:after{content:'';position:absolute;bottom:4px;left:50%;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:var(--cx-ok)}
.bk-legend{display:flex;gap:14px;justify-content:center;margin-top:12px;font-size:11.5px;color:var(--cx-muted)}
.bk-legend i{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:5px;vertical-align:middle}
.bk-slots{padding:20px;min-width:0}
.bk-tz{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:12px;background:var(--cx-soft);font-size:12.5px;color:var(--cx-ink2);margin:10px 0 4px}
.bk-part{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:800;color:var(--cx-muted);text-transform:uppercase;letter-spacing:.06em;margin:16px 0 8px}
.bk-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:9px}
.bk-time{padding:11px 6px;border-radius:12px;border:1.5px solid var(--cx-line);background:#fff;font-size:13.5px;font-weight:700;cursor:pointer;color:var(--cx-ink);position:relative}
.bk-time:hover:not(:disabled){border-color:#B9AAFF}
.bk-time.on{border-color:var(--cx-pri);color:var(--cx-pri);background:#FBFAFF;box-shadow:0 0 0 3px rgba(91,59,234,.12)}
.bk-time.on:after{content:'';position:absolute;top:-1px;right:-1px;border-top:12px solid var(--cx-pri);border-left:12px solid transparent;border-top-right-radius:11px}
.bk-time:disabled{color:#B8BCD2;background:var(--cx-soft);text-decoration:line-through;cursor:not-allowed}
.bk-who{display:flex;align-items:center;gap:12px;padding:14px;border-radius:14px;border:1.5px solid var(--cx-line);background:#fff}
.bk-who.on{border-color:var(--cx-pri);background:#FBFAFF}
.bk-who-av{width:42px;height:42px;border-radius:50%;background:var(--cx-pri-soft);color:var(--cx-pri);display:grid;place-items:center;font-weight:850;flex-shrink:0}
.bk-field{margin-top:16px}
.bk-drop{border:2px dashed #CFC4FF;border-radius:16px;padding:22px;text-align:center;background:#FBFAFF;cursor:pointer;transition:background .15s}
.bk-drop:hover,.bk-drop.over{background:var(--cx-pri-soft)}
.bk-file{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--cx-line);margin-top:8px;font-size:13px}
.bk-file>span{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;flex-shrink:0}
.bk-file div{flex:1;min-width:0}
.bk-file b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.bk-file small{display:block;font-size:11.5px;color:var(--cx-muted)}
.bk-file button{background:none;border:0;cursor:pointer;color:var(--cx-muted);padding:4px;display:grid}
.bk-check{display:flex;gap:10px;align-items:flex-start;font-size:13px;color:var(--cx-ink2);line-height:1.55;cursor:pointer;margin-top:16px}
.bk-check input{width:18px;height:18px;margin-top:1px;accent-color:var(--cx-pri);flex-shrink:0}
.bk-review-row{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--cx-line)}
.bk-review-row:last-child{border:0}
.bk-review-row>span{width:36px;height:36px;border-radius:11px;background:var(--cx-pri-soft);color:var(--cx-pri);display:grid;place-items:center;flex-shrink:0}
.bk-review-row div{flex:1;min-width:0}
.bk-review-row small{display:block;font-size:11.5px;color:var(--cx-muted);text-transform:uppercase;letter-spacing:.05em;font-weight:700}
.bk-review-row b{display:block;font-size:14px;margin-top:2px;overflow-wrap:anywhere}
.bk-benefit{display:flex;gap:12px;align-items:center;padding:14px;border-radius:14px}
.bk-sum{position:sticky;top:20px;padding:20px}
.bk-sum-doc{display:flex;gap:12px;align-items:center;padding-bottom:16px;border-bottom:1px solid var(--cx-line)}
.bk-sum-row{display:flex;gap:11px;padding:13px 0;border-bottom:1px solid var(--cx-line)}
.bk-sum-row>svg{flex-shrink:0;margin-top:2px;color:var(--cx-muted)}
.bk-sum-row small{display:block;font-size:10.5px;font-weight:800;color:var(--cx-muted);letter-spacing:.07em;text-transform:uppercase}
.bk-sum-row b{display:block;font-size:13.5px;margin-top:2px}
.bk-sum-row span{display:block;font-size:12.5px;color:var(--cx-muted)}
.bk-sum-row .empty{color:#A3A8C3;font-weight:600}
.bk-cost{margin:14px 0;padding:14px;border-radius:14px;background:var(--cx-soft);font-size:13px}
.bk-cost>div{display:flex;justify-content:space-between;gap:8px;padding:3px 0;color:var(--cx-ink2)}
.bk-cost .tot{border-top:1px solid var(--cx-line);margin-top:6px;padding-top:9px;color:var(--cx-ink);font-weight:800}
.bk-cost .tot b{font-size:20px}
.bk-err{padding:11px 13px;border-radius:12px;background:var(--cx-bad-soft);color:#B4123A;font-size:13px;margin-top:12px;line-height:1.5}
.bk-foot{display:flex;gap:10px;justify-content:space-between;align-items:center;margin-top:4px}
.bk-mbar{display:none}
/* confirmation */
.bk-done{max-width:920px;margin:0 auto}
.bk-hero{border-radius:22px;padding:28px;color:#fff;display:flex;gap:18px;align-items:center;flex-wrap:wrap;box-shadow:0 22px 44px rgba(79,70,229,.22)}
.bk-hero.ok{background:linear-gradient(120deg,#0E9F6E,#0F766E)}
.bk-hero.pending{background:linear-gradient(120deg,#D97706,#B45309)}
.bk-hero.pri{background:var(--cx-grad)}
.bk-hero>span{width:62px;height:62px;border-radius:50%;background:rgba(255,255,255,.18);display:grid;place-items:center;flex-shrink:0;border:2px solid rgba(255,255,255,.35)}
.bk-hero h1{font-size:clamp(21px,2.4vw,27px);margin:0;font-weight:850;letter-spacing:-.03em;color:#fff}
.bk-hero p{margin:4px 0 0;font-size:14px;opacity:.9}
.bk-id{margin-left:auto;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);border-radius:14px;padding:10px 14px;text-align:right}
.bk-id small{display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;opacity:.85}
.bk-id b{font-size:17px;letter-spacing:.04em;display:flex;align-items:center;gap:8px}
.bk-id button{background:none;border:0;color:#fff;cursor:pointer;display:grid;padding:2px}
.bk-dgrid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:16px;margin-top:16px}
.bk-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.bk-fact{padding:13px;border-radius:14px;background:var(--cx-soft)}
.bk-fact small{display:block;font-size:10.5px;font-weight:800;color:var(--cx-muted);letter-spacing:.07em;text-transform:uppercase;margin-bottom:4px}
.bk-fact b{font-size:14px;display:flex;align-items:center;gap:6px}
.bk-acts{display:flex;flex-direction:column;gap:9px}
.bk-cal-menu{display:flex;gap:8px}
.bk-cal-menu>*{flex:1}
.bk-modal-bg{position:fixed;inset:0;z-index:1100;background:rgba(15,18,45,.5);display:grid;place-items:center;padding:16px}
.bk-modal{background:#fff;border-radius:20px;max-width:440px;width:100%;padding:22px;box-shadow:0 30px 70px rgba(0,0,0,.3)}
@media(max-width:1100px){.bk-grid{grid-template-columns:1fr}.bk-sum{position:static}}
@media(max-width:760px){.bk-dt{grid-template-columns:1fr}.bk-cal{border-right:0;border-bottom:1px solid var(--cx-line)}.bk-types{grid-template-columns:1fr}.bk-dgrid{grid-template-columns:1fr}.bk-id{margin-left:0;text-align:left}
  .bk-mbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:50;background:#fff;border-top:1px solid var(--cx-line);padding:10px 14px;gap:10px;align-items:center;box-shadow:0 -10px 24px rgba(20,24,70,.08)}
  .bk-pad-m{padding-bottom:90px;padding-top:66px}.bk-done{padding-top:66px}.bk-foot{display:none}.bk-crumb{display:none}}
@media(max-width:480px){.bk-facts{grid-template-columns:1fr}.bk-cal-menu{flex-direction:column}}
`;

const startUtc = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);
const calStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export default function BookingPage({ doctorId, preset, onBack, onSuccess, onForm, onNav, onVideo, onChat }: {
  doctorId: string;
  preset?: Preset;
  onBack: () => void;
  onSuccess: () => void;
  onForm?: (appointmentId: string) => void;
  onNav?: (path: string) => void;
  onVideo?: (appointmentId: string, doctorName?: string) => void;
  onChat?: (appointmentId: string, doctorName?: string) => void;
}) {
  const { user } = useAuth();
  const act = ActAs.get();

  // A draft is saved when switching to a family member (the page reloads); pick it up here.
  const draft = useMemo(() => {
    try { const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); sessionStorage.removeItem(DRAFT_KEY); return d?.doctorId === doctorId ? d : null; } catch { return null; }
  }, [doctorId]);
  const start = draft || preset || {};

  const [step, setStep] = useState<number>(draft?.step ?? (preset?.time ? 2 : preset?.type ? 1 : 0));
  const [type, setType] = useState<string>(start.type || '');
  const [date, setDate] = useState<string>(start.date || '');
  const [time, setTime] = useState<string>(start.time || '');
  const [view, setView] = useState(() => { const d = start.date || todayIST(); return { y: +d.slice(0, 4), m: +d.slice(5, 7) - 1 }; });
  const [complaint, setComplaint] = useState<string>(draft?.complaint || '');
  const [duration, setDuration] = useState<string>(draft?.duration || '');
  const [consent, setConsent] = useState(false);
  const [uploads, setUploads] = useState<Upload[]>(draft?.uploads || []);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [booked, setBooked] = useState<{ id: string; paid: boolean; pending: boolean; amount: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const { data: doctor } = useQuery({
    queryKey: ['doctor', doctorId],
    queryFn: async () => (await api.get(`/doctors/${doctorId}`)).data.data,
  });
  const { data: family } = useQuery({
    queryKey: ['family-home'],
    queryFn: async () => (await api.get('/family')).data.data,
    retry: false,
  });

  const fees = useMemo(() => (Array.isArray(doctor?.fees) ? doctor.fees.filter((f: any) => f?.type && f?.fee) : [])
    .sort((a: any, b: any) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type)), [doctor]);
  const types: string[] = fees.length ? fees.map((f: any) => f.type) : ['video', 'phone', 'clinic'].filter(t => listOf(doctor?.consult_types).includes(t));

  useEffect(() => { if (doctor && !type && types[0]) setType(types[0]); }, [doctor]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (doctor && !date) {
      const d = doctor.next_slot ? doctor.next_slot.slice(0, 10) : todayIST();
      setDate(d); setView({ y: +d.slice(0, 4), m: +d.slice(5, 7) - 1 });
    }
  }, [doctor]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: avail, isFetching: loadingSlots } = useQuery({
    queryKey: ['avail', doctorId, date, type],
    queryFn: async () => (await api.get(`/doctors/${doctorId}/availability`, { params: { date, type: type || undefined } })).data.data,
    enabled: !!date, staleTime: 0,
  });
  const { data: quote } = useQuery({
    queryKey: ['quote', doctorId, type],
    queryFn: async () => (await api.get('/billing/quote', { params: { doctor_id: doctorId, consult_type: type } })).data.data,
    enabled: !!type, retry: false,
  });

  const allSlots: { t: string; booked: boolean }[] = (avail?.available_slots || []).map((s: any) => ({ t: String(s.slot_start).slice(0, 5), booked: !!s.is_booked }));
  const freeSlots = allSlots.filter(s => !s.booked).map(s => s.t);
  useEffect(() => { if (time && avail && !freeSlots.includes(time)) setTime(''); }, [avail]); // eslint-disable-line react-hooks/exhaustive-deps

  const goStep = (n: number) => { setStep(n); setMsg(''); setTimeout(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); };
  const sys = systemOf(doctor?.medical_system);
  const fee = fees.find((f: any) => f.type === type)?.fee;
  const minutes = doctor?.slot_minutes || 30;
  const forName = act?.name || user?.full_name || '';
  const member = act ? (family?.members || []).find((m: any) => m.user_id === act.id) : null;

  const canNext = [!!type, !!(date && time), complaint.trim().length >= 3 && consent && !uploads.some(u => u.state === 'uploading'), true][step];
  const nextHint = ['Choose how you want to consult', 'Pick a date and an available time', complaint.trim().length < 3 ? 'Tell the doctor the main reason for the visit' : !consent ? 'Please confirm the consent box' : 'Wait for uploads to finish', ''][step];

  /* ── uploads go straight into the patient's records, which the doctor can open ── */
  const uploadFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files).slice(0, 5)) {
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
      const entry: Upload = { name: file.name, size: file.size, state: 'uploading' };
      if (!allowed.includes(file.type)) { setUploads(u => [...u, { ...entry, state: 'error', error: 'Only PDF, JPG, PNG or WebP' }]); continue; }
      if (file.size > MAX_FILE) { setUploads(u => [...u, { ...entry, state: 'error', error: 'Larger than 10 MB' }]); continue; }
      setUploads(u => [...u, entry]);
      const testName = `Shared for consultation · ${file.name} · ${new Date().toLocaleDateString('en-IN')}`.slice(0, 120);
      try {
        const { data: urlData } = await api.post('/patients/me/records/upload-url', { test_name: testName, category: 'diagnostic', file_name: file.name, content_type: file.type });
        const put = await fetch(urlData.data.upload_url, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
        if (!put.ok) throw new Error('Upload failed');
        const { data: rec } = await api.post('/patients/me/records', {
          test_name: testName, category: 'diagnostic', file_key: urlData.data.key, file_name: file.name, file_size: file.size,
          report_date: todayIST(), notes: `Shared when booking with ${doctor?.full_name || 'a doctor'}`,
        });
        setUploads(u => u.map(x => x === entry || (x.name === entry.name && x.state === 'uploading') ? { ...x, state: 'done', id: rec.data?.id } : x));
      } catch (e: any) {
        setUploads(u => u.map(x => (x.name === entry.name && x.state === 'uploading') ? { ...x, state: 'error', error: e?.response?.data?.error?.message || 'Upload failed — try again' } : x));
      }
    }
  };
  const removeUpload = async (u: Upload) => {
    setUploads(list => list.filter(x => x !== u));
    if (u.id) api.delete(`/patients/me/records/${u.id}`).catch(() => {});
  };

  const switchPatient = (m: { id: string; name: string } | null) => {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ doctorId, step: 2, type, date, time, complaint, duration })); } catch { /* ignore */ }
    ActAs.set(m);
    window.location.reload();
  };

  /* ── create the appointment, send the reason to the doctor, then take payment ── */
  const confirm = async () => {
    setBusy(true); setMsg('');
    try {
      const { data } = await api.post('/appointments', { doctor_id: doctorId, appt_date: date, appt_time: time, consult_type: type });
      const id: string = data.data?.appointment_id;
      const payment = data.data?.payment;
      const docs = uploads.filter(u => u.state === 'done').map(u => u.name);
      if (id && complaint.trim()) {
        await api.put(`/clinical/appointments/${id}/assessment`, {
          chief_complaint: complaint.trim(), duration: duration || undefined,
          notes: docs.length ? `Reports shared in My Records: ${docs.join(', ')}` : undefined,
        }).catch(() => { /* the patient can still fill the form later */ });
      }
      const amount = payment?.required ? (quote?.total_paise ?? 0) : 0;
      if (payment?.required) {
        if (payment.error) { setBooked({ id, paid: false, pending: true, amount }); setMsg(payment.error); return; }
        const r = await payWithRazorpay(payment);
        if (r.outcome === 'paid') setBooked({ id, paid: true, pending: false, amount });
        else { setBooked({ id, paid: false, pending: true, amount }); if (r.outcome === 'failed') setMsg(r.message); }
        return;
      }
      setBooked({ id, paid: false, pending: false, amount });
    } catch (err: any) {
      const e = err.response?.data?.error;
      if (e?.code === 'SLOT_UNAVAILABLE' || /slot|unavailable/i.test(e?.message || '')) {
        setMsg('Sorry — that time was just taken. Please pick another slot.'); setTime(''); goStep(1);
      } else setMsg(e?.message || 'Booking failed. Please try again.');
    } finally { setBusy(false); }
  };

  if (booked) return (
    <Confirmation
      booked={booked} doctor={doctor} type={type} date={date} time={time} minutes={minutes} forName={forName}
      hasReason={!!complaint.trim()} notice={msg} sys={sys}
      onPaid={() => { setBooked(b => b && { ...b, paid: true, pending: false }); setMsg(''); }}
      onReschedule={() => { setBooked(null); setTime(''); setMsg(''); goStep(1); }}
      onSuccess={onSuccess} onForm={onForm} onNav={onNav} onVideo={onVideo} onChat={onChat} onBack={onBack}
    />
  );

  /* ── calendar ── */
  const today = todayIST();
  const lastDay = addDays(today, 60);
  const daysInMonth = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const firstDow = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
  const ymd = (d: number) => `${view.y}-${pad2(view.m + 1)}-${pad2(d)}`;
  const canPrev = `${view.y}-${pad2(view.m + 1)}` > today.slice(0, 7);
  const canNextM = `${view.y}-${pad2(view.m + 1)}` < lastDay.slice(0, 7);
  const shiftMonth = (n: number) => setView(v => { const m = v.m + n; return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 }; });
  const pickEarliest = () => {
    if (!doctor?.next_slot) return;
    const d = doctor.next_slot.slice(0, 10);
    setDate(d); setTime(doctor.next_slot.slice(11, 16)); setView({ y: +d.slice(0, 4), m: +d.slice(5, 7) - 1 });
  };
  const parts = [
    { label: 'Morning', Icon: Sun, list: allSlots.filter(s => s.t < '12:00') },
    { label: 'Afternoon', Icon: Sunset, list: allSlots.filter(s => s.t >= '12:00' && s.t < '17:00') },
    { label: 'Evening', Icon: Moon, list: allSlots.filter(s => s.t >= '17:00') },
  ].filter(p => p.list.length);

  const ModeIcon = MODE_ICON[type] || Video;

  return (
    <div className="cx">
      <style>{CARE_CSS + CSS}</style>
      <div className="cx-wrap bk-pad-m" ref={topRef} style={{ scrollMarginTop: 10 }}>
        <nav className="bk-crumb" aria-label="Breadcrumb">
          <button onClick={() => onNav?.('/home')}><Home size={13} /> Home</button> ›
          <button onClick={() => onNav?.('/doctors')}>Find a doctor</button> ›
          <button onClick={onBack}>{doctor?.full_name || 'Doctor'}</button> › <b>{STEPS[step]}</b>
        </nav>
        <div className="bk-title">
          <button className="bk-back" onClick={() => (step > 0 ? goStep(step - 1) : onBack())} aria-label="Back"><ArrowLeft size={18} /></button>
          <div><h1 className="cx-h1">{['How would you like to consult?', 'Select an appointment time', 'Who is the consultation for?', 'Review and pay'][step]}</h1>
            <p className="cx-sub">Step {step + 1} of 4{doctor ? ` · with ${doctor.full_name}` : ''}</p></div>
        </div>

        <div className="bk-grid">
          <div className="bk-main">
            <div className="cx-card bk-stepcard"><Stepper steps={STEPS} current={step} onJump={goStep} /></div>
            {step === 0 && <EmergencyNotice compact />}

            {/* Step 1: type */}
            {step === 0 && (
              <section className="cx-card cx-pad">
                {!doctor ? <div className="cx-skel" style={{ height: 160 }} /> : types.length === 0 ? <div className="cx-empty">This doctor hasn't set up consultation fees yet.</div> : (
                  <div className="bk-types">
                    {types.map(t => { const I = MODE_ICON[t] || Video; const f = fees.find((x: any) => x.type === t)?.fee; return (
                      <button key={t} className={`bk-type ${type === t ? 'on' : ''}`} onClick={() => setType(t)} aria-pressed={type === t}>
                        <span><I size={22} /></span>
                        <div><b>{MODES[t]?.label || t}</b><small>{MODE_DESC[t]} · {minutes} min</small></div>
                        {f && <em>{rupees(f)}</em>}
                        <i className="bk-radio">{type === t && <Check size={12} strokeWidth={3} />}</i>
                      </button>
                    ); })}
                  </div>
                )}
                {type === 'clinic' && doctor?.city && <div className="bk-tz" style={{ marginTop: 14 }}><Building2 size={15} /> In-person visit in {doctor.city}. The clinic address is shared once the doctor confirms.</div>}
              </section>
            )}

            {/* Step 2: date & time */}
            {step === 1 && (
              <>
                <section className="cx-card cx-pad" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><ModeIcon size={18} color="#5B3BEA" /><b style={{ fontSize: 14 }}>{MODES[type]?.label}</b><button className="cx-link" onClick={() => goStep(0)}>Change</button></div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12.5, color: '#6E7491' }}>Need something sooner?</span>
                    <button className="cx-btn soft sm" onClick={pickEarliest} disabled={!doctor?.next_slot}><Zap size={14} /> {doctor?.next_slot ? `Earliest: ${nextSlotLabel(doctor.next_slot)}` : 'No open slots soon'}</button>
                  </div>
                </section>
                <section className="cx-card bk-dt">
                  <div className="bk-cal">
                    <div className="bk-cal-head">
                      <b>{MONTHS[view.m]} {view.y}</b>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="bk-nav" onClick={() => shiftMonth(-1)} disabled={!canPrev} aria-label="Previous month"><ChevronLeft size={15} /></button>
                        <button className="bk-nav" onClick={() => shiftMonth(1)} disabled={!canNextM} aria-label="Next month"><ChevronRight size={15} /></button>
                      </div>
                    </div>
                    <div className="bk-dow">{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => <span key={d}>{d}</span>)}</div>
                    <div className="bk-days">
                      {Array.from({ length: firstDow }, (_, i) => <span key={`e${i}`} />)}
                      {Array.from({ length: daysInMonth }, (_, i) => {
                        const d = ymd(i + 1);
                        const off = d < today || d > lastDay;
                        return <button key={d} className={`bk-day ${d === date ? 'on' : ''} ${d === today ? 'today' : ''} ${doctor?.next_slot?.startsWith(d) ? 'next' : ''}`} disabled={off}
                          onClick={() => { setDate(d); setTime(''); }} aria-label={longDate(d)} aria-pressed={d === date}>{i + 1}</button>;
                      })}
                    </div>
                    <div className="bk-legend"><span><i style={{ background: '#5B3BEA' }} />Selected</span><span><i style={{ background: '#0E9F6E' }} />Earliest open</span></div>
                  </div>
                  <div className="bk-slots">
                    <b style={{ fontSize: 16 }}>{date ? longDate(date).replace(/, \d{4}$/, '') : 'Pick a date'}</b>
                    <div style={{ fontSize: 12.5, color: '#6E7491', marginTop: 2 }}>{MODES[type]?.short} · {minutes} mins</div>
                    <div className="bk-tz"><Clock size={14} /> All times are India Standard Time (IST)</div>
                    {loadingSlots ? <div className="cx-skel" style={{ height: 160, marginTop: 14 }} />
                      : avail?.day_off ? <div className="cx-empty">The doctor is on leave this day. Try another date.</div>
                      : freeSlots.length === 0 ? (
                        <div className="cx-empty">
                          <CalendarDays size={26} color="#B4A6F5" /><br />No open times on this day.
                          {doctor?.next_slot && !doctor.next_slot.startsWith(date) && <div style={{ marginTop: 10 }}><button className="cx-btn soft sm" onClick={pickEarliest}>Jump to {nextSlotLabel(doctor.next_slot)}</button></div>}
                        </div>
                      ) : parts.map(p => (
                        <div key={p.label}>
                          <div className="bk-part"><p.Icon size={13} /> {p.label}</div>
                          <div className="bk-times">
                            {p.list.map(s => <button key={s.t} className={`bk-time ${time === s.t ? 'on' : ''}`} disabled={s.booked} onClick={() => setTime(time === s.t ? '' : s.t)} aria-pressed={time === s.t} title={s.booked ? 'Already booked' : undefined}>{time12(s.t)}</button>)}
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
              </>
            )}

            {/* Step 3: patient & documents */}
            {step === 2 && (
              <section className="cx-card cx-pad">
                <div className="cx-label">Booking for</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="bk-who on">
                    <span className="bk-who-av">{forName.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ fontSize: 14.5 }}>{forName}</b>
                      <div style={{ fontSize: 12.5, color: '#6E7491', textTransform: act ? 'capitalize' : 'none' }}>
                        {act ? [member?.relation, member?.age != null ? `${member.age} yrs` : '', member?.gender].filter(Boolean).join(' · ') || 'Family member' : `You${user?.email ? ` · ${user.email}` : ''}`}
                      </div>
                    </div>
                    <CircleCheck size={20} color="#5B3BEA" />
                  </div>
                  {act && <button className="cx-btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => switchPatient(null)}><User size={14} /> Book for myself instead</button>}
                  {(family?.members || []).filter((m: any) => m.user_id !== act?.id && !m.consent_needed).length > 0 && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontSize: 12.5, color: '#6E7491' }}>Or book for:</span>
                      {(family.members as any[]).filter(m => m.user_id !== act?.id && !m.consent_needed).map(m => (
                        <button key={m.user_id} className="cx-btn sm" onClick={() => switchPatient({ id: m.user_id, name: m.full_name })}><Users size={13} /> {m.full_name.split(' ')[0]} <span style={{ color: '#6E7491', fontWeight: 600, textTransform: 'capitalize' }}>({m.relation})</span></button>
                      ))}
                    </div>
                  )}
                  {family && (family.members || []).length === 0 && <button className="cx-link" style={{ alignSelf: 'flex-start' }} onClick={() => onNav?.('/family')}>+ Add a family member to book for them</button>}
                </div>

                <div className="bk-field">
                  <label className="cx-label" htmlFor="bk-reason">Main reason for the consultation *</label>
                  <textarea id="bk-reason" className="cx-input" rows={3} maxLength={500} value={complaint} onChange={e => setComplaint(e.target.value)}
                    placeholder="e.g. Fever and sore throat since Tuesday, worse at night" style={{ resize: 'vertical' }} />
                  <div style={{ fontSize: 11.5, color: '#8A90AB', marginTop: 4, textAlign: 'right' }}>{complaint.length}/500 · Sent privately to your doctor</div>
                </div>
                <div className="bk-field" style={{ marginTop: 8 }}>
                  <div className="cx-label">How long has this been going on?</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {DURATIONS.map(d => <button key={d} className={`cx-btn sm ${duration === d ? 'soft' : ''}`} style={duration === d ? { borderColor: '#5B3BEA' } : undefined} onClick={() => setDuration(duration === d ? '' : d)}>{d}</button>)}
                  </div>
                </div>

                <div className="bk-field">
                  <div className="cx-label">Reports, prescriptions or photos <span style={{ fontWeight: 500, color: '#8A90AB' }}>(optional)</span></div>
                  <div className={`bk-drop ${over ? 'over' : ''}`} role="button" tabIndex={0} onClick={() => fileRef.current?.click()} onKeyDown={e => e.key === 'Enter' && fileRef.current?.click()}
                    onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); uploadFiles(e.dataTransfer.files); }}>
                    <UploadCloud size={28} color="#5B3BEA" />
                    <div style={{ fontWeight: 750, fontSize: 14, marginTop: 6 }}>Drop files here or <span style={{ color: '#5B3BEA' }}>browse</span></div>
                    <div style={{ fontSize: 12, color: '#6E7491', marginTop: 3 }}>PDF, JPG, PNG or WebP · up to 10 MB each · saved to {act ? `${forName.split(' ')[0]}'s` : 'your'} records for the doctor to see</div>
                    <input ref={fileRef} type="file" hidden multiple accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => { uploadFiles(e.target.files); e.target.value = ''; }} />
                  </div>
                  {uploads.map((u, i) => (
                    <div key={`${u.name}-${i}`} className="bk-file">
                      <span style={{ background: u.state === 'error' ? '#FFE9EE' : u.state === 'done' ? '#E7F8F0' : '#EFEBFF', color: u.state === 'error' ? '#E11D48' : u.state === 'done' ? '#0E9F6E' : '#5B3BEA' }}>{u.state === 'done' ? <Check size={16} /> : u.state === 'error' ? <X size={16} /> : <Hourglass size={15} />}</span>
                      <div><b>{u.name}</b><small style={u.state === 'error' ? { color: '#E11D48' } : undefined}>{u.state === 'uploading' ? 'Uploading…' : u.state === 'error' ? u.error : `${(u.size / 1024 / 1024).toFixed(1)} MB · saved to records`}</small></div>
                      {u.state !== 'uploading' && <button onClick={() => removeUpload(u)} aria-label={`Remove ${u.name}`}><X size={16} /></button>}
                    </div>
                  ))}
                </div>

                <label className="bk-check">
                  <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                  <span>I confirm these details are correct and I consent to a {type === 'clinic' ? 'consultation' : 'telemedicine consultation'}{act ? ` on behalf of ${forName}` : ''}. I understand online consultations are not for emergencies.</span>
                </label>
              </section>
            )}

            {/* Step 4: review */}
            {step === 3 && (
              <>
                <section className="cx-card cx-pad">
                  <div className="cx-head"><h2 className="cx-h2">Your appointment</h2></div>
                  {[
                    [ModeIcon, 'Consultation', `${MODES[type]?.label} · ${minutes} min`, 0],
                    [CalendarDays, 'Date & time', `${longDate(date)} · ${time12(time)} IST`, 1],
                    [User, 'Patient', forName, 2],
                    [ClipboardList, 'Reason', `${complaint.trim()}${duration ? ` · ${duration}` : ''}`, 2],
                    [FileText, 'Documents', uploads.filter(u => u.state === 'done').map(u => u.name).join(', ') || 'None attached', 2],
                  ].map(([I, l, v, s]: any) => (
                    <div key={l} className="bk-review-row"><span><I size={17} /></span><div><small>{l}</small><b>{v}</b></div><button className="cx-link" onClick={() => goStep(s)}>Edit</button></div>
                  ))}
                </section>

                <section className="cx-card cx-pad">
                  <div className="cx-head"><h2 className="cx-h2">Benefits</h2></div>
                  {quote?.discount_paise > 0 ? (
                    <div className="bk-benefit" style={{ background: '#E7F8F0', color: '#0B6B4C' }}>
                      <Gift size={22} />
                      <div style={{ flex: 1 }}><b style={{ display: 'block' }}>{quote.credit_applied ? `Free consultation with your ${cap(quote.plan)} plan` : `${cap(quote.plan)} plan discount applied`}</b>
                        <span style={{ fontSize: 12.5 }}>{quote.credit_applied ? `${quote.credits_left} free consultation${quote.credits_left === 1 ? '' : 's'} left this month after this one.` : `You save ${rupees(quote.discount_paise)} (${quote.discount_pct}%).`}</span></div>
                      <b>−{rupees(quote.discount_paise)}</b>
                    </div>
                  ) : (
                    <div className="bk-benefit" style={{ background: '#F5F6FB' }}>
                      <Gift size={22} color="#5B3BEA" />
                      <div style={{ flex: 1 }}><b style={{ display: 'block', fontSize: 14 }}>No plan benefits on this booking</b><span style={{ fontSize: 12.5, color: '#6E7491' }}>Care plans include free monthly consultations and discounts for the whole family.</span></div>
                      <button className="cx-btn sm" onClick={() => onNav?.('/subscription')}>See plans</button>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 10, marginTop: 14, fontSize: 12.5, color: '#3F4766', lineHeight: 1.55 }}>
                    <ShieldCheck size={18} color="#0E9F6E" style={{ flexShrink: 0 }} />
                    <span>Full refund if the doctor cancels or doesn't confirm. You can cancel free of charge until the doctor confirms; after that, cancellations less than 2 hours before the start aren't refundable.</span>
                  </div>
                </section>
              </>
            )}

            {msg && <div className="bk-err" role="alert">{msg}</div>}

            <div className="bk-foot">
              <button className="cx-btn" onClick={() => (step > 0 ? goStep(step - 1) : onBack())}><ArrowLeft size={16} /> {step > 0 ? 'Back' : 'Cancel'}</button>
              {step < 3
                ? <button className="cx-btn pri lg" disabled={!canNext} title={!canNext ? nextHint : undefined} onClick={() => goStep(step + 1)}>Continue <ArrowRight size={17} /></button>
                : <button className="cx-btn pri lg" disabled={busy} onClick={confirm}>{busy ? 'Booking…' : quote?.payments_enabled && quote?.total_paise > 0 ? <><Lock size={16} /> Pay {rupees(quote.total_paise)} & book</> : <>Confirm booking <ArrowRight size={17} /></>}</button>}
            </div>
            {!canNext && step < 3 && <div style={{ fontSize: 12.5, color: '#6E7491', textAlign: 'right', marginTop: -6 }}>{nextHint}</div>}
          </div>

          {/* Booking summary */}
          <aside className="cx-card bk-sum">
            <h2 className="cx-h2" style={{ marginBottom: 14 }}>Booking summary</h2>
            <div className="bk-sum-doc">
              <DoctorPhoto item={{ doctor_name: doctor?.full_name, doctor_avatar: doctor?.avatar_url }} size={54} round />
              <div style={{ minWidth: 0 }}>
                <b style={{ display: 'block', fontSize: 15 }}>{doctor?.full_name || '…'}</b>
                <span style={{ fontSize: 12.5, color: sys.color, fontWeight: 700 }}>{doctor?.specialization?.split(',')[0] || sys.label}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, fontSize: 12, color: '#6E7491' }}>
                  {Number(doctor?.avg_rating) > 0 && <><Star size={12} fill="#F5A524" color="#F5A524" /> {Number(doctor.avg_rating).toFixed(1)} ({doctor.total_reviews || 0})</>}
                  {doctor?.profile_status === 'verified' && <Verified label="Verified" />}
                </div>
              </div>
            </div>
            <div className="bk-sum-row"><CalendarDays size={17} /><div><small>Date & time</small>{date && time ? <><b>{longDate(date)}</b><span>{time12(time)} – {time12(endTime(time, minutes))} IST</span></> : <b className="empty">{date ? `${dayLabel(date)} · choose a time` : 'Not chosen yet'}</b>}</div></div>
            <div className="bk-sum-row"><ModeIcon size={17} /><div><small>Visit type</small><b>{type ? MODES[type]?.label : <span className="empty">Not chosen yet</span>}</b>{type && <span>{type === 'clinic' ? 'Address shared after confirmation' : 'Secure link in the app'}</span>}</div></div>
            <div className="bk-sum-row" style={{ borderBottom: 0 }}><User size={17} /><div><small>Patient</small><b>{forName}</b><span>{act ? 'Family member' : 'Self'}</span></div></div>
            {quote ? (
              <div className="bk-cost">
                <div><span>Consultation fee</span><span>{rupees(quote.fee_paise)}</span></div>
                {quote.discount_paise > 0 && <div style={{ color: '#0E9F6E' }}><span>Plan benefit</span><span>−{rupees(quote.discount_paise)}</span></div>}
                {quote.tax_paise > 0 && <div><span>Tax ({quote.tax_pct}%)</span><span>{rupees(quote.tax_paise)}</span></div>}
                <div className="tot"><span>{quote.payments_enabled ? 'Total to pay' : 'Consultation fee'}</span><b>{rupees(quote.total_paise)}</b></div>
              </div>
            ) : fee ? <div className="bk-cost"><div className="tot" style={{ border: 0, margin: 0, padding: 0 }}><span>Estimated cost</span><b>{rupees(fee)}</b></div></div> : null}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#6E7491' }}><Lock size={13} /> Secure payment by Razorpay</div>
          </aside>
        </div>
      </div>

      <div className="bk-mbar">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11.5, color: '#6E7491', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{date && time ? `${dayLabel(date)} · ${time12(time)}` : `Step ${step + 1} of 4`}</div>
          <b style={{ fontSize: 17 }}>{quote ? rupees(quote.total_paise) : fee ? rupees(fee) : ''}</b>
        </div>
        {step > 0 && <button className="cx-btn" onClick={() => goStep(step - 1)} aria-label="Back"><ArrowLeft size={16} /></button>}
        {step < 3
          ? <button className="cx-btn pri" disabled={!canNext} onClick={() => goStep(step + 1)}>Continue <ArrowRight size={16} /></button>
          : <button className="cx-btn pri" disabled={busy} onClick={confirm}>{busy ? 'Booking…' : quote?.payments_enabled && quote?.total_paise > 0 ? `Pay ${rupees(quote.total_paise)}` : 'Confirm'}</button>}
      </div>
    </div>
  );
}

const cap = (s?: string) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const endTime = (t: string, mins: number) => { const [h, m] = t.split(':').map(Number); const x = h * 60 + m + mins; return `${pad2(Math.floor(x / 60) % 24)}:${pad2(x % 60)}`; };

/* ─────────────────────────── Confirmation ─────────────────────────── */
function Confirmation({ booked, doctor, type, date, time, minutes, forName, hasReason, notice, sys, onPaid, onReschedule, onSuccess, onForm, onNav, onVideo, onChat, onBack }: {
  booked: { id: string; paid: boolean; pending: boolean; amount: number }; doctor: any; type: string; date: string; time: string; minutes: number;
  forName: string; hasReason: boolean; notice: string; sys: ReturnType<typeof systemOf>;
  onPaid: () => void; onReschedule: () => void; onSuccess: () => void; onForm?: (id: string) => void; onNav?: (p: string) => void;
  onVideo?: (id: string, n?: string) => void; onChat?: (id: string, n?: string) => void; onBack: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [err, setErr] = useState(notice);
  const [cancelled, setCancelled] = useState<string | null>(null);

  // Live status: the doctor may confirm while the patient is still on this page.
  const { data: appt, refetch } = useQuery({
    queryKey: ['booked-appt', booked.id],
    queryFn: async () => ((await api.get('/patients/me/appointments')).data.data || []).find((a: any) => a.id === booked.id) || null,
    refetchInterval: 30_000,
  });
  const status: string = appt?.status || (booked.pending ? 'pending_payment' : 'booked');
  const startAt = startUtc(date, time);
  const minsToStart = Math.round((startAt.getTime() - Date.now()) / 60000);
  const canJoin = (status === 'confirmed' && minsToStart <= 15) || status === 'ongoing';
  const ref = `DD-${booked.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
  const ModeIcon = MODE_ICON[type] || Video;

  const payState = status === 'pending_payment' ? { label: 'Payment pending', tone: 'warn' }
    : booked.paid || appt?.payment_status === 'paid' ? { label: `Paid · ${rupees(appt?.amount_paise ?? booked.amount)}`, tone: 'ok' }
    : booked.amount === 0 ? { label: 'Free — no payment needed', tone: 'ok' }
    : { label: 'Pay at consultation', tone: 'pri' };

  const title = `Consultation with ${doctor?.full_name || 'your doctor'} — Deemona Doctors`;
  const details = `${MODES[type]?.label} with ${doctor?.full_name}. Booking ${ref}. Open the Deemona Doctors app to join: ${window.location.origin}`;
  const endAt = new Date(startAt.getTime() + minutes * 60000);
  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${calStamp(startAt)}/${calStamp(endAt)}&details=${encodeURIComponent(details)}${type === 'clinic' && doctor?.city ? `&location=${encodeURIComponent(doctor.city)}` : ''}`;
  const ics = () => {
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Deemona Doctors//Booking//EN', 'BEGIN:VEVENT', `UID:${booked.id}@doctors.deemona.com`, `DTSTAMP:${calStamp(new Date())}`,
      `DTSTART:${calStamp(startAt)}`, `DTEND:${calStamp(endAt)}`, `SUMMARY:${title}`, `DESCRIPTION:${details}`,
      'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', 'DESCRIPTION:Consultation in 15 minutes', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' })); a.download = `deemona-${ref}.ics`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const pay = async () => {
    setWorking(true); setErr('');
    const r = await payForAppointment(booked.id);
    setWorking(false);
    if (r.outcome === 'paid') { onPaid(); refetch(); }
    else if (r.outcome === 'failed') setErr(r.message);
  };
  const join = () => { if (type === 'video' && onVideo) onVideo(booked.id, doctor?.full_name); else if (onChat) onChat(booked.id, doctor?.full_name); };
  const cancel = async (reason: string, after?: () => void) => {
    setWorking(true); setErr('');
    try {
      const { data } = await api.patch(`/appointments/${booked.id}/cancel`, { reason });
      const r = data.data?.refund;
      setCancelOpen(false);
      if (after) { after(); return; }
      setCancelled(r?.status === 'pending' || r?.status === 'processed' ? `A refund of ${rupees(r.amount_paise)} has been started; it usually takes ${data.data.refund_eta}.`
        : r?.status === 'failed' ? 'The refund could not be started yet; we will retry automatically.' : data.data?.policy ? `${data.data.policy}.` : 'You have not been charged.');
    } catch (e: any) { setErr(e?.response?.data?.error?.message || 'Could not cancel. Please try again.'); }
    finally { setWorking(false); }
  };
  const policy = status === 'pending_payment' ? 'You have not been charged.'
    : status === 'booked' ? 'The doctor has not confirmed yet, so any payment is refunded in full.'
    : 'Cancelling a confirmed consultation less than 2 hours before it starts is not refundable; earlier than that, you get a full refund.';
  const canChange = ['pending_payment', 'booked'].includes(status);

  if (cancelled != null) return (
    <div className="cx"><style>{CARE_CSS + CSS}</style><div className="cx-wrap bk-done">
      <div className="bk-hero pri"><span><Ban size={28} /></span><div><h1>Appointment cancelled</h1><p>{cancelled}</p></div></div>
      <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
        <button className="cx-btn pri" onClick={onReschedule}><RefreshCw size={16} /> Book another time</button>
        <button className="cx-btn" onClick={() => onNav?.('/doctors')}>Find another doctor</button>
      </div>
    </div></div>
  );

  const hero = status === 'pending_payment'
    ? { cls: 'pending', Icon: CreditCard, h: 'Almost done — complete your payment', p: `Your slot is held for 15 minutes. Pay to confirm your booking with ${doctor?.full_name}.` }
    : status === 'confirmed' || status === 'ongoing'
      ? { cls: 'ok', Icon: CircleCheck, h: 'Your appointment is confirmed', p: `${doctor?.full_name} has confirmed. We'll remind you before it starts.` }
      : { cls: 'ok', Icon: CircleCheck, h: booked.paid ? 'Payment received — appointment booked' : 'Appointment booked', p: `${doctor?.full_name} will confirm shortly. You'll get an email and a notification.` };

  return (
    <div className="cx">
      <style>{CARE_CSS + CSS}</style>
      <div className="cx-wrap bk-done">
        <div className={`bk-hero ${hero.cls}`}>
          <span><hero.Icon size={30} /></span>
          <div style={{ flex: 1, minWidth: 220 }}><h1>{hero.h}</h1><p>{hero.p}</p></div>
          <div className="bk-id">
            <small>Appointment ID</small>
            <b>{ref}<button onClick={() => { navigator.clipboard?.writeText(ref); setCopied(true); setTimeout(() => setCopied(false), 1500); }} aria-label="Copy appointment ID">{copied ? <Check size={15} /> : <Copy size={15} />}</button></b>
          </div>
        </div>

        {err && <div className="bk-err" role="alert">{err}</div>}

        <div className="bk-dgrid">
          <section className="cx-card cx-pad">
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', paddingBottom: 16, marginBottom: 16, borderBottom: '1px solid var(--cx-line)' }}>
              <DoctorPhoto item={{ doctor_name: doctor?.full_name, doctor_avatar: doctor?.avatar_url }} size={62} round />
              <div style={{ minWidth: 0, flex: 1 }}>
                <b style={{ fontSize: 16.5, display: 'block' }}>{doctor?.full_name}</b>
                <div style={{ fontSize: 13, color: '#6E7491' }}>{[doctor?.degree, doctor?.specialization?.split(',')[0]].filter(Boolean).join(' · ')}</div>
                <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}><span className="cx-chip" style={{ background: sys.tint, color: sys.color }}><sys.Icon size={12} /> {sys.label}</span>{doctor?.profile_status === 'verified' && <Verified label="Verified" />}</div>
              </div>
            </div>
            <div className="bk-facts">
              <div className="bk-fact"><small>Date</small><b><CalendarDays size={15} color="#5B3BEA" /> {longDate(date).replace(/, \d{4}$/, '')}</b></div>
              <div className="bk-fact"><small>Time (IST)</small><b><Clock size={15} color="#5B3BEA" /> {time12(time)} – {time12(endTime(time, minutes))}</b></div>
              <div className="bk-fact"><small>Consultation</small><b><ModeIcon size={15} color="#5B3BEA" /> {MODES[type]?.label}</b></div>
              <div className="bk-fact"><small>Patient</small><b><User size={15} color="#5B3BEA" /> {forName}</b></div>
              <div className="bk-fact"><small>Payment</small><b><span className={`cx-chip ${payState.tone}`}>{payState.label}</span></b></div>
              <div className="bk-fact"><small>Status</small><b><span className={`cx-chip ${status === 'confirmed' || status === 'ongoing' ? 'ok' : status === 'pending_payment' ? 'warn' : 'pri'}`}>{status === 'confirmed' ? 'Confirmed by doctor' : status === 'ongoing' ? 'In progress' : status === 'pending_payment' ? 'Held for payment' : status === 'cancelled' ? 'Cancelled' : 'Awaiting doctor'}</span></b></div>
            </div>
          </section>

          <section className="cx-card cx-pad bk-acts">
            {status === 'pending_payment' && <button className="cx-btn pri lg block" disabled={working} onClick={pay}><CreditCard size={17} /> {working ? 'Opening payment…' : `Pay ${rupees(appt?.amount_paise ?? booked.amount)} now`}</button>}
            {status !== 'pending_payment' && (
              <button className="cx-btn pri lg block" disabled={!canJoin} onClick={join}>
                {type === 'video' ? <Video size={17} /> : <MessageCircle size={17} />} Join consultation
              </button>
            )}
            {status !== 'pending_payment' && !canJoin && <div style={{ fontSize: 12, color: '#6E7491', textAlign: 'center', marginTop: -3 }}>{status === 'confirmed' ? `Opens 15 minutes before — ${dayLabel(date)} at ${time12(time)}` : 'Available once the doctor confirms, 15 minutes before the start'}</div>}
            <div className="cx-label" style={{ marginTop: 8, marginBottom: 0 }}>Add to calendar</div>
            <div className="bk-cal-menu">
              <a className="cx-btn" href={google} target="_blank" rel="noreferrer"><CalendarPlus size={16} /> Google</a>
              <button className="cx-btn" onClick={ics}><Download size={16} /> Apple / Outlook</button>
            </div>
            {!hasReason && onForm && <button className="cx-btn soft block" onClick={() => onForm(booked.id)}><ClipboardList size={16} /> Tell the doctor about your problem (2 min)</button>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="cx-btn" style={{ flex: 1 }} disabled={!canChange || working} title={!canChange ? 'Only before the doctor confirms' : undefined}
                onClick={() => { if (window.confirm(`Reschedule? This cancels the current slot (${policy.toLowerCase()}) and lets you pick a new time.`)) cancel('Rescheduled by patient', onReschedule); }}>
                <RefreshCw size={15} /> Reschedule
              </button>
              <button className="cx-btn danger" style={{ flex: 1 }} disabled={working || !['pending_payment', 'booked', 'confirmed'].includes(status)} onClick={() => setCancelOpen(true)}><Ban size={15} /> Cancel</button>
            </div>
            {!canChange && status === 'confirmed' && <div style={{ fontSize: 12, color: '#6E7491' }}>To change a confirmed appointment, cancel it and book a new time.</div>}
            <button className="cx-btn block" onClick={onSuccess} style={{ marginTop: 4 }}>View my appointments <ArrowRight size={15} /></button>
            <button className="cx-link" style={{ alignSelf: 'center' }} onClick={onBack}>Back to doctor</button>
          </section>
        </div>
      </div>

      {cancelOpen && (
        <div className="bk-modal-bg" onClick={() => setCancelOpen(false)}>
          <div className="bk-modal" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Cancel appointment">
            <h2 className="cx-h2">Cancel this appointment?</h2>
            <p style={{ fontSize: 13.5, color: '#3F4766', lineHeight: 1.6 }}>{MODES[type]?.label} with {doctor?.full_name} on {longDate(date)} at {time12(time)}.<br /><br /><b>{policy}</b></p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="cx-btn" onClick={() => setCancelOpen(false)}>Keep it</button>
              <button className="cx-btn danger" disabled={working} onClick={() => cancel('Cancelled by patient')}>{working ? 'Cancelling…' : 'Yes, cancel'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
