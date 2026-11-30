import { useState, useEffect, useRef, useCallback, Fragment } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../store';
import { api, socketAuth } from '../api';
import { io } from 'socket.io-client';
import AgoraRTC, { IAgoraRTCClient, ICameraVideoTrack, IMicrophoneAudioTrack, IAgoraRTCRemoteUser } from 'agora-rtc-sdk-ng';
import VideoLobby from '../components/VideoLobby';
import WritePrescriptionPage from './WritePrescriptionPage';
import {
  Lock, MessageCircle, Mic, MicOff, Video, VideoOff, PhoneOff, Send, X, RotateCcw, Camera, AlertTriangle, Hourglass,
  ClipboardList, FileText, UploadCloud, NotebookPen, Pill, HeartPulse, ShieldAlert, Clock, CalendarDays, Check,
  Stethoscope, Maximize2, Minimize2, CircleCheck, Loader2,
} from 'lucide-react';

type Props = { appointmentId: string; doctorName?: string; patientName?: string; onClose: () => void };
type Tab = 'summary' | 'chat' | 'notes' | 'meds';

/** Patients pass through the waiting room first; doctors go straight into the call. */
export default function VideoCallPage(props: Props) {
  const { user } = useAuth();
  const [inCall, setInCall] = useState(user?.role !== 'patient');
  if (!inCall) return <VideoLobby appointmentId={props.appointmentId} doctorName={props.doctorName} onJoin={() => setInCall(true)} onClose={props.onClose} />;
  return <ConsultationRoom {...props} />;
}

const QUALITY = [
  { label: 'Checking…', bars: 0, tone: '#94A3B8' },
  { label: 'Excellent', bars: 4, tone: '#22C55E' },
  { label: 'Good', bars: 4, tone: '#22C55E' },
  { label: 'Fair', bars: 3, tone: '#EAB308' },
  { label: 'Poor', bars: 2, tone: '#F97316' },
  { label: 'Very poor', bars: 1, tone: '#EF4444' },
  { label: 'Disconnected', bars: 0, tone: '#EF4444' },
];
const mmss = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
const t12 = (t?: string) => { if (!t) return ''; const [h, m] = t.slice(0, 5).split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const dateIST = (d?: string) => {
  if (!d) return '';
  const s = String(d); const ymd = s.includes('T') ? new Date(new Date(s).getTime() + 330 * 60000).toISOString().slice(0, 10) : s.slice(0, 10);
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
};
const listText = (v: any): string => Array.isArray(v) ? v.map(x => typeof x === 'string' ? x : x?.name || x?.condition || x?.medicine || JSON.stringify(x)).join(', ') : typeof v === 'string' ? v : v ? JSON.stringify(v) : '';

function ConsultationRoom({ appointmentId, doctorName, patientName, onClose }: Props) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isDoctor = user?.role === 'doctor';

  const [status, setStatus] = useState<'connecting' | 'waiting' | 'connected' | 'error'>('connecting');
  const [error, setError] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [tab, setTab] = useState<Tab>(isDoctor ? 'summary' : 'meds');
  const [sheet, setSheet] = useState(false); // mobile: side card shown as a sheet
  const [messages, setMessages] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [remoteUsers, setRemoteUsers] = useState<IAgoraRTCRemoteUser[]>([]);
  const [remoteMuted, setRemoteMuted] = useState(false);
  const [quality, setQuality] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [endOpen, setEndOpen] = useState(false);
  const [rxOpen, setRxOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [focus, setFocus] = useState(false);
  const [uploading, setUploading] = useState('');

  const localVideoRef = useRef<HTMLDivElement>(null);
  const remoteVideoRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const localAudioRef = useRef<IMicrophoneAudioTrack | null>(null);
  const localVideoTrackRef = useRef<ICameraVideoTrack | null>(null);
  const socketRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const tabRef = useRef<Tab>(tab);
  tabRef.current = sheet || window.innerWidth > 900 ? tab : null as any;

  const channelName = `deemona_${appointmentId.replace(/-/g, '').slice(0, 20)}`;

  const { data: ctx } = useQuery({
    queryKey: ['room-ctx', appointmentId],
    queryFn: async () => (await api.get(`/clinical/appointments/${appointmentId}`)).data.data,
    refetchInterval: 30_000, retry: false,
  });
  const appt = ctx?.appointment;
  const { data: records } = useQuery({
    queryKey: ['room-records', isDoctor ? appt?.patient_id : 'me'],
    queryFn: async () => ((await api.get(isDoctor ? `/patients/me/records/patient/${appt.patient_id}` : '/patients/me/records')).data.data || []) as any[],
    enabled: !isDoctor || !!appt?.patient_id, retry: false,
  });
  const reports = [...(records || [])].sort((a, b) => String(b.created_at || b.report_date || '').localeCompare(String(a.created_at || a.report_date || '')));

  const otherName = isDoctor ? (appt?.patient_name || patientName || 'Patient') : (appt?.doctor_name || doctorName || 'Doctor');
  const myName = user?.full_name || 'You';
  const initials = (n: string) => n.replace(/^Dr\.?\s*/i, '').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600); };

  /* ── chat socket ── */
  useEffect(() => {
    const s = io('https://doctors.deemona.com', { auth: socketAuth(), path: '/api/socket.io', transports: ['polling'] });
    socketRef.current = s;
    s.on('message_history', (msgs: any[]) => setMessages(msgs));
    s.on('new_message', (msg: any) => {
      setMessages(prev => [...prev, msg]);
      if (msg.sender_id !== user?.id) {
        if (tabRef.current !== 'chat') setUnread(n => n + 1);
        if (/^Shared a report/i.test(msg.message || '')) qc.invalidateQueries({ queryKey: ['room-records'] });
      }
    });
    s.on('connect', () => {
      s.emit('join_room', { appointmentId });
      if (user?.role === 'doctor') s.emit('join_video_room', { roomId: appointmentId, sessionId: 'agora', userId: user.id });
    });
    startCall();
    return () => { cleanup(); s.disconnect(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (tab === 'chat') { setUnread(0); setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50); } }, [tab, sheet, messages.length]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (status === 'connected' && !startedAt) setStartedAt(Date.now()); }, [status, startedAt]);

  /* ── Agora ── */
  const cleanup = async () => {
    localAudioRef.current?.close();
    localVideoTrackRef.current?.close();
    if (clientRef.current) { await clientRef.current.leave().catch(() => {}); clientRef.current.removeAllListeners(); }
    localAudioRef.current = null; localVideoTrackRef.current = null; clientRef.current = null;
  };

  const startCall = async () => {
    setStatus('connecting'); setError('');
    await cleanup();
    try {
      const { data } = await api.post('/agora/token', { channel_name: channelName });
      const { token, app_id, uid } = data.data;
      const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      clientRef.current = client;

      client.on('user-published', async (remoteUser, mediaType) => {
        await client.subscribe(remoteUser, mediaType);
        if (mediaType === 'video') {
          setRemoteUsers(prev => prev.find(u => u.uid === remoteUser.uid) ? prev.map(u => u.uid === remoteUser.uid ? remoteUser : u) : [...prev, remoteUser]);
          setTimeout(() => { if (remoteVideoRef.current && remoteUser.videoTrack) { remoteUser.videoTrack.play(remoteVideoRef.current); setStatus('connected'); } }, 100);
        }
        if (mediaType === 'audio') { remoteUser.audioTrack?.play(); setRemoteMuted(false); setStatus('connected'); }
      });
      client.on('user-unpublished', (remoteUser, mediaType) => {
        if (mediaType === 'video') setRemoteUsers(prev => prev.filter(u => u.uid !== remoteUser.uid));
        if (mediaType === 'audio') setRemoteMuted(true);
      });
      client.on('user-left', (remoteUser) => { setRemoteUsers(prev => prev.filter(u => u.uid !== remoteUser.uid)); setStatus('waiting'); });
      client.on('network-quality', (q) => setQuality(Math.max(q.uplinkNetworkQuality, q.downlinkNetworkQuality)));
      client.on('connection-state-change', (cur) => { if (cur === 'RECONNECTING') setQuality(6); });

      await client.join(app_id, channelName, token, uid);
      const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
      localAudioRef.current = audioTrack; localVideoTrackRef.current = videoTrack;
      if (localVideoRef.current) videoTrack.play(localVideoRef.current);
      await client.publish([audioTrack, videoTrack]);
      setStatus(client.remoteUsers.length > 0 ? 'connected' : 'waiting');
    } catch (err: any) {
      console.error('[Agora] Error:', err);
      setError(err.message?.includes('PERMISSION') || err.name === 'NotAllowedError' ? 'PERMISSION_DENIED' : (err.message || 'Failed to start video call'));
      setStatus('error');
    }
  };

  const sendChat = (text?: string) => {
    const m = (text ?? chatInput).trim();
    if (!m || !socketRef.current) return;
    socketRef.current.emit('send_message', { appointmentId, message: m });
    if (text === undefined) setChatInput('');
  };
  const toggleMute = async () => { if (localAudioRef.current) { await localAudioRef.current.setEnabled(isMuted); setIsMuted(!isMuted); } };
  const toggleVideo = async () => { if (localVideoTrackRef.current) { await localVideoTrackRef.current.setEnabled(isVideoOff); setIsVideoOff(!isVideoOff); } };
  const leave = async () => { await cleanup(); setTimeout(onClose, 100); };
  const openTab = (t: Tab) => { setTab(t); setSheet(true); setFocus(false); };

  /* Patients add files during the call; they go to their records and the doctor is told in chat. */
  const upload = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) { say('Only PDF, JPG, PNG or WebP files'); return; }
    if (file.size > 10 * 1024 * 1024) { say('Files must be under 10 MB'); return; }
    setUploading(file.name);
    const testName = `Shared during consultation · ${file.name} · ${new Date().toLocaleDateString('en-IN')}`.slice(0, 120);
    try {
      const { data: u } = await api.post('/patients/me/records/upload-url', { test_name: testName, category: 'diagnostic', file_name: file.name, content_type: file.type });
      const put = await fetch(u.data.upload_url, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      if (!put.ok) throw new Error();
      await api.post('/patients/me/records', { test_name: testName, category: 'diagnostic', file_key: u.data.key, file_name: file.name, file_size: file.size, report_date: new Date().toISOString().slice(0, 10), notes: `Shared with ${otherName} during the consultation` });
      qc.invalidateQueries({ queryKey: ['room-records'] });
      sendChat(`Shared a report: ${file.name}`);
      say('Shared with your doctor');
    } catch (e: any) { say(e?.response?.data?.error?.message || 'Upload failed — please try again'); }
    finally { setUploading(''); }
  };
  const openReport = async (r: any) => {
    try { const { data } = await api.get(`/patients/me/records/${r.id}/view`); const url = data.data?.url || data.data?.view_url; if (url) window.open(url, '_blank', 'noopener'); }
    catch { say('Could not open this file'); }
  };

  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  const q = status === 'error' ? QUALITY[6] : QUALITY[status === 'connecting' ? 0 : quality] || QUALITY[0];
  const statusText = status === 'connecting' ? 'Connecting…' : status === 'waiting' ? `Waiting for ${otherName}` : status === 'connected' ? 'Live' : 'Not connected';

  const tabs: { id: Tab; label: string; Icon: any; badge?: number }[] = isDoctor
    ? [{ id: 'summary', label: 'Patient', Icon: ClipboardList }, { id: 'chat', label: 'Chat', Icon: MessageCircle, badge: unread }, { id: 'notes', label: 'Notes & Rx', Icon: NotebookPen }]
    : [{ id: 'meds', label: 'Meds', Icon: Pill }, { id: 'summary', label: 'Visit', Icon: ClipboardList }, { id: 'chat', label: 'Chat', Icon: MessageCircle, badge: unread }];

  // Patient's doses for today (from their medicine reminders, marked taken for real) plus anything prescribed in this consultation.
  const { data: myMeds, refetch: refetchMeds } = useQuery({
    queryKey: ['room-meds'],
    queryFn: async () => (await api.get('/clinical/me/medicines')).data.data,
    enabled: !isDoctor, retry: false,
  });
  const doses: any[] = myMeds?.today || [];
  const newRx: { key: string; name: string; sub: string }[] = ((ctx?.prescriptions || []) as any[]).flatMap((p: any) => (p.items || []).map((i: any, n: number) => ({ key: `rx-${p.id}-${n}`, name: i.medicine_name || i.name || 'Medicine', sub: [i.dosage, i.frequency].filter(Boolean).join(' · ') || 'Prescribed today' })));
  const markDose = async (d: any) => {
    if (d.status === 'taken') return;
    try { await api.post('/clinical/me/doses', { schedule_id: d.schedule_id, due_at: d.due_at, status: 'taken' }); refetchMeds(); say(`${d.medicine_name} marked as taken`); }
    catch { say("Couldn't update — try again"); }
  };
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  const sideCard = (
    <aside className={`cr-side ${sheet ? 'open' : ''}`} aria-label="Consultation tools">
      <div className="cr-tabs" role="tablist">
        {tabs.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <t.Icon size={15} /><span>{t.label}</span>{!!t.badge && tab !== t.id && <em>{t.badge}</em>}
          </button>
        ))}
        <button className="cr-sheet-x" onClick={() => setSheet(false)} aria-label="Close"><X size={16} /></button>
      </div>
      <div className="cr-side-body">
        {tab === 'meds' && !isDoctor && (
          <div className="cr-pad">
            <div className="cr-meds-head"><span><Pill size={18} /></span><div><b>Today's meds</b><small>{today}</small></div></div>
            {!myMeds && !ctx ? <div className="cr-skel" style={{ height: 160 }} />
              : doses.length === 0 && newRx.length === 0 ? <div className="cr-empty">No doses scheduled today. Medicines your doctor prescribes show up here.</div>
              : <>
                  {doses.map(d => (
                    <button key={d.schedule_id + d.due_at} className={`cr-med ${d.status === 'taken' ? 'done' : ''}`} onClick={() => markDose(d)} aria-pressed={d.status === 'taken'} title={d.status === 'taken' ? 'Taken' : 'Mark as taken'}>
                      <div><b>{d.medicine_name}</b><small>{[d.dosage, d.time ? t12(d.time) : ''].filter(Boolean).join(' · ')}</small></div>
                      <i>{d.status === 'taken' && <Check size={13} strokeWidth={3} />}</i>
                    </button>
                  ))}
                  {newRx.length > 0 && <div className="cr-h4" style={{ marginTop: 14 }}>Prescribed in this consultation</div>}
                  {newRx.map(m => <div key={m.key} className="cr-med"><div><b>{m.name}</b><small>{m.sub}</small></div><span className="cr-new">New</span></div>)}
                </>}
          </div>
        )}
        {tab === 'summary' && (isDoctor ? <PatientSummary ctx={ctx} /> : <VisitDetails ctx={ctx} doctorName={otherName} />)}
        {tab === 'chat' && (
          <div className="cr-chat">
            <div className="cr-msgs">
              {messages.length === 0 && <div className="cr-empty">No messages yet. Use chat to share spellings, numbers or links.</div>}
              {messages.map((m: any) => {
                const own = m.sender_id === user?.id;
                return <div key={m.id} className={`cr-msg ${own ? 'own' : ''}`}><small>{own ? 'You' : m.sender_name}</small><div>{m.message}</div></div>;
              })}
              <div ref={chatEndRef} />
            </div>
            <form className="cr-send" onSubmit={e => { e.preventDefault(); sendChat(); }}>
              <input value={chatInput} onChange={e => setChatInput(e.target.value)} placeholder="Type a message…" aria-label="Message" />
              <button type="submit" aria-label="Send" disabled={!chatInput.trim()}><Send size={16} /></button>
            </form>
          </div>
        )}
        {tab === 'notes' && isDoctor && <NotesAndRx appointmentId={appointmentId} ctx={ctx} onWriteRx={() => setRxOpen(true)} say={say} />}
      </div>
    </aside>
  );

  return (
    <div className={`cr ${focus ? 'focus' : ''}`}>
      <style>{CSS}</style>

      {/* Header */}
      <header className="cr-top">
        <div className="cr-logo"><Stethoscope size={17} /> Deemona</div>
        <span className={`cr-live ${status}`}><i />{status === 'connected' ? `LIVE · ${mmss(elapsed)}` : statusText}</span>
        <h1 className="cr-title">Consultation with {isDoctor ? 'Patient' : 'Doctor'}</h1>
        <div className="cr-top-icons">
          <span className="cr-signal" title={`Connection: ${q.label}`} aria-label={`Connection ${q.label}`}>
            {[1, 2, 3, 4].map(b => <i key={b} style={{ height: 4 + b * 3, background: b <= q.bars ? '#fff' : 'rgba(255,255,255,.3)' }} />)}
          </span>
          <button onClick={() => openTab('chat')} aria-label="Chat" title="Chat"><MessageCircle size={17} />{unread > 0 && <em>{unread}</em>}</button>
          <button onClick={() => setFocus(f => !f)} aria-label={focus ? 'Show side panels' : 'Focus on video'} title={focus ? 'Show side panels' : 'Focus on video'} className="cr-hide-m">{focus ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
          <span className="cr-secure cr-hide-m" title="Encrypted"><Lock size={14} /></span>
        </div>
      </header>

      <div className="cr-grid">
        {/* Main video: the other person */}
        <section className="cr-main" aria-label={`${otherName}'s video`}>
          <div ref={remoteVideoRef} className="cr-remote" />
          {status === 'connected' && remoteUsers.length === 0 && (
            <div className="cr-novideo"><span>{initials(otherName)}</span><small>{appt?.consult_type === 'phone' ? 'Audio consultation' : 'Camera is off'}</small></div>
          )}
          <span className="cr-name">{otherName}{remoteMuted && <MicOff size={12} />}</span>
          {(status === 'connecting' || status === 'waiting') && (
            <div className="cr-overlay"><div className="cr-overlay-in">
              <div className="cr-pulse"><span>{status === 'waiting' ? <Hourglass size={26} /> : <Video size={26} />}</span></div>
              <b>{status === 'waiting' ? `Waiting for ${otherName}` : 'Connecting securely…'}</b>
              <small>{status === 'waiting' ? (isDoctor ? 'Review the patient summary while you wait.' : 'Stay on this screen — your doctor will join shortly.') : 'Setting up your camera and microphone.'}</small>
            </div></div>
          )}
          {status === 'error' && (
            <div className="cr-overlay"><div className="cr-overlay-in">
              <div className="cr-err-ico">{error === 'PERMISSION_DENIED' ? <Camera size={26} /> : <AlertTriangle size={26} />}</div>
              <b>{error === 'PERMISSION_DENIED' ? 'Allow camera and microphone' : 'Could not connect'}</b>
              {error === 'PERMISSION_DENIED'
                ? <ol className="cr-steps"><li>Click <Lock size={12} /> in the address bar</li><li>Allow Camera and Microphone</li><li>Click Retry</li></ol>
                : <small>{error}</small>}
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button className="cr-btn white" onClick={startCall}><RotateCcw size={16} /> Retry</button>
                <button className="cr-btn ghost" onClick={leave}>Leave</button>
              </div>
            </div></div>
          )}
        </section>

        {/* Middle column: who you're with + your own video */}
        <div className="cr-mid">
          <section className="cr-info">
            <div className="cr-info-top">
              <span className="cr-av">{initials(otherName)}</span>
              <span className={`cr-q`} style={{ color: q.tone }} title="Connection quality"><i style={{ background: q.tone }} />{q.label}</span>
            </div>
            <b className="cr-info-name">{otherName}</b>
            <small className="cr-info-sub">{isDoctor ? [ctx?.assessment?.chief_complaint ? 'Pre-consultation form filled' : 'Patient', appt?.consult_type === 'phone' ? 'Audio' : 'Video'].join(' · ') : (appt?.medical_system ? `${appt.medical_system[0].toUpperCase()}${appt.medical_system.slice(1)} consultation` : 'Consultation')}</small>
            <div className="cr-info-row"><CalendarDays size={14} /> {t12(appt?.appt_time)}{appt ? `, ${dateIST(appt.appt_date)}` : ''}</div>
            <div className="cr-info-row"><Clock size={14} /> {startedAt ? `${mmss(elapsed)} in consultation` : 'Timer starts when you are both in'}</div>
          </section>
          <section className="cr-self" aria-label="Your video">
            <div ref={localVideoRef} className="cr-local" />
            {isVideoOff && <div className="cr-self-off"><span>{initials(myName)}</span></div>}
            <span className="cr-name sm">{isDoctor ? 'You' : <><span className="cr-long">Patient: {myName.split(' ')[0]}</span><span className="cr-short">You</span></>}{isMuted && <MicOff size={11} />}</span>
          </section>
        </div>

        {sideCard}

        {/* Bottom row */}
        <div className="cr-files">
          <div className="cr-files-h">{isDoctor ? 'Reports shared by patient' : 'Reports shared'}</div>
          <div className="cr-thumbs">
            {!isDoctor && <button className="cr-thumb cr-add-m" onClick={() => fileRef.current?.click()} disabled={!!uploading}>{uploading ? <Loader2 size={18} className="cr-spin" /> : <UploadCloud size={18} />}<span>{uploading ? 'Uploading…' : 'Add file'}</span></button>}
            {reports.length === 0 && <span className="cr-thumbs-empty">{isDoctor ? 'Nothing shared yet' : 'Add reports for your doctor'}</span>}
            {reports.slice(0, 6).map(r => (
              <button key={r.id} className="cr-thumb" onClick={() => r.file_key ? openReport(r) : undefined} title={r.test_name}>
                <FileText size={18} /><span>{String(r.test_name || r.file_name).replace(/^Shared (during|for) consultation · /, '').replace(/ · \d{1,2}\/\d{1,2}\/\d{4}$/, '')}</span>
              </button>
            ))}
          </div>
        </div>

        <nav className="cr-controls" aria-label="Call controls">
          <button onClick={toggleMute} className={`cr-ctl ${isMuted ? 'off' : ''}`} aria-label={isMuted ? 'Unmute' : 'Mute'} title={isMuted ? 'Unmute' : 'Mute'}>{isMuted ? <MicOff size={20} /> : <Mic size={20} />}</button>
          <button onClick={toggleVideo} className={`cr-ctl ${isVideoOff ? 'off' : ''}`} aria-label={isVideoOff ? 'Start video' : 'Stop video'} title={isVideoOff ? 'Start video' : 'Stop video'}>{isVideoOff ? <VideoOff size={20} /> : <Video size={20} />}</button>
          <button onClick={() => setEndOpen(true)} className="cr-ctl end" aria-label={isDoctor ? 'End consultation' : 'Leave consultation'} title={isDoctor ? 'End consultation' : 'Leave'}><PhoneOff size={22} /></button>
          <button onClick={() => openTab('chat')} className="cr-ctl" aria-label="Chat" title="Chat"><MessageCircle size={20} />{unread > 0 && <em>{unread}</em>}</button>
          <button onClick={() => openTab(isDoctor ? 'notes' : 'meds')} className="cr-ctl" aria-label={isDoctor ? 'Notes and prescription' : 'Medicines'} title={isDoctor ? 'Notes & prescription' : 'Medicines'}>{isDoctor ? <NotebookPen size={20} /> : <Pill size={20} />}</button>
          <button onClick={() => openTab('summary')} className="cr-ctl cr-only-m" aria-label={isDoctor ? 'Patient summary' : 'Visit details'}><ClipboardList size={20} /></button>
        </nav>

        <div className="cr-add">
          <div className="cr-files-h">{isDoctor ? 'Prescription' : 'Add files'}</div>
          {isDoctor ? (
            <button className="cr-add-btn" onClick={() => setRxOpen(true)}><Pill size={18} /> {(ctx?.prescriptions || []).length ? 'Add another prescription' : 'Write prescription'}</button>
          ) : (
            <>
              <button className="cr-add-btn" onClick={() => fileRef.current?.click()} disabled={!!uploading}>
                {uploading ? <><Loader2 size={18} className="cr-spin" /> Uploading…</> : <><UploadCloud size={18} /> Upload report or photo</>}
              </button>
              <input ref={fileRef} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} />
            </>
          )}
        </div>
      </div>

      {toast && <div className="cr-toast" role="status"><Check size={15} /> {toast}</div>}

      {endOpen && <EndDialog isDoctor={isDoctor} appointmentId={appointmentId} ctx={ctx} elapsed={elapsed} otherName={otherName}
        onCancel={() => setEndOpen(false)} onWriteRx={() => { setEndOpen(false); setRxOpen(true); }} onLeave={leave} />}

      {rxOpen && (
        <div className="cr-rx" role="dialog" aria-modal="true" aria-label="Write prescription">
          <div className="cr-rx-head">
            <b><Pill size={17} /> Prescription for {otherName}</b>
            <span>The call continues in the background</span>
            <button onClick={() => setRxOpen(false)} aria-label="Back to call"><X size={18} /> Back to call</button>
          </div>
          <div className="cr-rx-body">
            <WritePrescriptionPage appointmentId={appointmentId} patientName={otherName} onDone={() => { setRxOpen(false); qc.invalidateQueries({ queryKey: ['room-ctx', appointmentId] }); say('Prescription saved'); }} />
          </div>
        </div>
      )}
    </div>
  );
}

function PatientSummary({ ctx }: { ctx: any }) {
  if (!ctx) return <div className="cr-skel" style={{ height: 220 }} />;
  const a = ctx.assessment; const h = ctx.history || {};
  const allergies = (ctx.allergies || []).map((x: any) => String(x.allergen || x.name || x)).filter(Boolean).map((x: string) => x[0].toUpperCase() + x.slice(1));
  const rows: [string, string][] = ([
    ['Chronic conditions', listText(h.chronic_conditions)], ['Current medicines', listText(h.current_medications)],
    ['Past surgeries', listText(h.past_surgeries)], ['Blood group', h.blood_group || ''],
  ] as [string, string][]).filter(r => r[1]);
  return (
    <div className="cr-sec-wrap">
      <div className={`cr-alert ${allergies.length ? 'bad' : 'ok'}`}>
        <ShieldAlert size={17} />
        <div><b>{allergies.length ? 'Allergies' : 'No known allergies'}</b>{allergies.length > 0 && <span>{allergies.join(', ')}</span>}</div>
      </div>
      <div className="cr-sec">
        <h4><ClipboardList size={14} /> Reason for visit</h4>
        {a ? (
          <>
            <p className="cr-quote">{a.chief_complaint}</p>
            <dl className="cr-dl">
              {a.duration && <><dt>Duration</dt><dd>{a.duration}</dd></>}
              {a.severity && <><dt>Severity</dt><dd>{a.severity}/10</dd></>}
              {listText(a.symptoms) && <><dt>Symptoms</dt><dd>{listText(a.symptoms)}</dd></>}
              {a.notes && <><dt>Notes</dt><dd>{a.notes}</dd></>}
            </dl>
          </>
        ) : <p className="cr-muted">The patient hasn't filled the pre-consultation form.</p>}
      </div>
      <div className="cr-sec">
        <h4><HeartPulse size={14} /> Medical history</h4>
        {rows.length ? <dl className="cr-dl">{rows.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl> : <p className="cr-muted">No medical history recorded.</p>}
      </div>
      {(ctx.prescriptions || []).length > 0 && (
        <div className="cr-sec">
          <h4><Pill size={14} /> Prescribed in this consultation</h4>
          {ctx.prescriptions.map((p: any) => <p key={p.id} className="cr-muted" style={{ color: '#0F172A' }}>{(p.items || []).map((i: any) => i.medicine_name || i.name).filter(Boolean).join(', ') || 'Prescription issued'}</p>)}
        </div>
      )}
    </div>
  );
}

/* ───────────── Patient: visit details ───────────── */
function VisitDetails({ ctx, doctorName }: { ctx: any; doctorName: string }) {
  if (!ctx) return <div className="cr-skel" style={{ height: 200 }} />;
  const a = ctx.appointment || {};
  const rx = ctx.prescriptions || [];
  return (
    <div className="cr-sec-wrap">
      <div className="cr-doc">
        <span>{doctorName.replace(/^Dr\.?\s*/i, '').split(' ').map((w: string) => w[0]).slice(0, 2).join('')}</span>
        <div><b>{doctorName}</b><small>{a.medical_system ? `${a.medical_system[0].toUpperCase()}${a.medical_system.slice(1)}` : 'Consultation'}</small></div>
      </div>
      <dl className="cr-dl" style={{ marginTop: 14 }}>
        <dt><CalendarDays size={13} /> Date</dt><dd>{dateIST(a.appt_date)}</dd>
        <dt><Clock size={13} /> Time</dt><dd>{t12(a.appt_time)} IST</dd>
        <dt><Video size={13} /> Type</dt><dd>{a.consult_type === 'phone' ? 'Audio consultation' : 'Video consultation'}</dd>
      </dl>
      <div className="cr-sec">
        <h4><ClipboardList size={14} /> What you told the doctor</h4>
        {ctx.assessment ? <p className="cr-quote">{ctx.assessment.chief_complaint}</p> : <p className="cr-muted">You didn't fill the pre-consultation form. You can tell the doctor now.</p>}
      </div>
      <div className="cr-sec">
        <h4><Pill size={14} /> Prescription</h4>
        {rx.length ? <div className="cr-alert ok"><CircleCheck size={17} /><div><b>Prescription ready</b><span>You'll find it under Prescriptions after the call.</span></div></div>
          : <p className="cr-muted">Your doctor's prescription will appear here as soon as it's written.</p>}
      </div>
    </div>
  );
}

/* ───────────── Reports: patient uploads, doctor views ───────────── */

function NotesAndRx({ appointmentId, ctx, onWriteRx, say }: { appointmentId: string; ctx: any; onWriteRx: () => void; say: (m: string) => void }) {
  const [form, setForm] = useState({ clinical_notes: '', diagnosis: '', follow_up_notes: '', follow_up_days: '' });
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const dirty = useRef(false);

  useEffect(() => {
    api.get(`/consultations/${appointmentId}`).then(({ data }) => {
      const c = data.data || {};
      setForm({ clinical_notes: c.clinical_notes || '', diagnosis: c.diagnosis || '', follow_up_notes: c.follow_up_notes || '', follow_up_days: c.follow_up_days ? String(c.follow_up_days) : '' });
    }).catch(() => {}).finally(() => setLoaded(true));
  }, [appointmentId]);

  const save = useCallback(async (f = form) => {
    setState('saving');
    try {
      await api.put(`/consultations/${appointmentId}/notes`, { ...f, follow_up_days: f.follow_up_days ? Number(f.follow_up_days) : null });
      dirty.current = false; setState('saved');
    } catch { setState('error'); }
  }, [appointmentId, form]);

  // Autosave a moment after the doctor stops typing.
  useEffect(() => {
    if (!loaded || !dirty.current) return;
    const t = setTimeout(() => save(form), 1500);
    return () => clearTimeout(t);
  }, [form, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof typeof form, v: string) => { dirty.current = true; setState('idle'); setForm(f => ({ ...f, [k]: v })); };
  const rx = ctx?.prescriptions || [];

  return (
    <div className="cr-sec-wrap">
      <div className="cr-steps2">
        <div className={form.clinical_notes || form.diagnosis ? 'done' : ''}><i>{form.clinical_notes || form.diagnosis ? <Check size={12} /> : 1}</i>Notes</div>
        <div className={rx.length ? 'done' : ''}><i>{rx.length ? <Check size={12} /> : 2}</i>Prescription</div>
        <div><i>3</i>End & complete</div>
      </div>
      {!loaded ? <div className="cr-skel" style={{ height: 200 }} /> : (
        <>
          <label className="cr-label" htmlFor="cr-dx">Diagnosis</label>
          <input id="cr-dx" className="cr-input" value={form.diagnosis} onChange={e => set('diagnosis', e.target.value)} placeholder="e.g. Acute pharyngitis" />
          <label className="cr-label" htmlFor="cr-notes">Clinical notes</label>
          <textarea id="cr-notes" className="cr-input" rows={6} value={form.clinical_notes} onChange={e => set('clinical_notes', e.target.value)} placeholder="History, examination findings, advice…" />
          <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: 8 }}>
            <div><label className="cr-label" htmlFor="cr-fud">Follow-up</label>
              <select id="cr-fud" className="cr-input" value={form.follow_up_days} onChange={e => set('follow_up_days', e.target.value)}>
                <option value="">None</option>{[3, 7, 14, 30, 90].map(d => <option key={d} value={d}>{d} days</option>)}
              </select></div>
            <div><label className="cr-label" htmlFor="cr-fun">Follow-up note</label><input id="cr-fun" className="cr-input" value={form.follow_up_notes} onChange={e => set('follow_up_notes', e.target.value)} placeholder="What to review" /></div>
          </div>
          <div className="cr-save">
            <span className={state}>{state === 'saving' ? 'Saving…' : state === 'saved' ? 'All changes saved' : state === 'error' ? "Couldn't save — retry" : dirty.current ? 'Unsaved changes' : 'Notes save automatically'}</span>
            <button className="cr-btn line sm" onClick={() => save()} disabled={state === 'saving'}>Save now</button>
          </div>
        </>
      )}
      <div className="cr-rxbox">
        <div><b><Pill size={15} /> Prescription</b><span>{rx.length ? `${rx.length} issued for this consultation` : 'Not written yet'}</span></div>
        <button className="cr-btn pri sm" onClick={async () => { if (dirty.current) { await save(); say('Notes saved'); } onWriteRx(); }}>{rx.length ? 'Add another' : 'Write prescription'}</button>
      </div>
    </div>
  );
}

/* ───────────── End of consultation ───────────── */
function EndDialog({ isDoctor, appointmentId, ctx, elapsed, otherName, onCancel, onWriteRx, onLeave }: {
  isDoctor: boolean; appointmentId: string; ctx: any; elapsed: number; otherName: string;
  onCancel: () => void; onWriteRx: () => void; onLeave: () => void;
}) {
  const [complete, setComplete] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const hasRx = (ctx?.prescriptions || []).length > 0;
  const finish = async () => {
    setBusy(true); setErr('');
    if (isDoctor && complete) {
      try { await api.patch(`/doctors/me/appointments/${appointmentId}/complete`); }
      catch (e: any) { setErr(e?.response?.data?.error?.message || 'Could not mark the consultation complete.'); setBusy(false); return; }
    }
    onLeave();
  };
  return (
    <div className="cr-modal-bg" onClick={onCancel}>
      <div className="cr-modal" role="dialog" aria-modal="true" aria-label="End consultation" onClick={e => e.stopPropagation()}>
        <span className="cr-modal-ico"><PhoneOff size={22} /></span>
        <h3>{isDoctor ? 'End this consultation?' : 'Leave the consultation?'}</h3>
        <p>{isDoctor ? (elapsed > 0 ? `You've been with ${otherName} for ${mmss(elapsed)}.` : `The call with ${otherName} hasn't connected.`) : `You can rejoin from Appointments while the doctor is still in the room.`}</p>
        {isDoctor && (
          <>
            {!hasRx && (
              <div className="cr-alert warn"><AlertTriangle size={16} /><div><b>No prescription written</b><span>Write one now, or end without a prescription.</span></div>
                <button className="cr-btn line sm" onClick={onWriteRx}>Write</button></div>
            )}
            <label className="cr-check"><input type="checkbox" checked={complete} onChange={e => setComplete(e.target.checked)} /> Mark the consultation as completed (releases your payout)</label>
          </>
        )}
        {err && <div className="cr-alert bad"><AlertTriangle size={16} /><div><span>{err}</span></div></div>}
        <div className="cr-modal-actions">
          <button className="cr-btn line" onClick={onCancel}>Stay</button>
          <button className="cr-btn danger" onClick={finish} disabled={busy}>{busy ? 'Ending…' : isDoctor ? 'End consultation' : 'Leave'}</button>
        </div>
      </div>
    </div>
  );
}

/* Healthcare teal (primary), deep blue (secondary), soft white surfaces, subtle green accent. */

/* Indigo consultation room — matches the reference: deep indigo canvas, violet info card, white side card. */
const CSS = `
.cr{--bg:#3B39B8;--bg2:#2F2D9E;--violet:#5652F0;--violet2:#6C68FF;--ink:#14143A;--muted:#6B6E8F;--line:#E8E8F3;--soft:#F4F4FB;--teal:#4B47E6;--teal2:#3B37D1;--teal-soft:#EEEEFF;--green:#16A34A;
  position:fixed;inset:0;z-index:1050;display:flex;flex-direction:column;background:radial-gradient(1200px 600px at 80% -10%,#4A47D6 0%,transparent 60%),linear-gradient(160deg,#3D3BC0 0%,#3533AE 55%,#2C2A99 100%);
  color:#fff;font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;overflow:hidden}
.cr *{box-sizing:border-box}
.cr button{font-family:inherit}
.cr-top{display:grid;grid-template-columns:auto auto 1fr auto;align-items:center;gap:12px;padding:18px clamp(14px,2.2vw,32px) 14px;flex-shrink:0}
.cr-logo{display:inline-flex;align-items:center;gap:7px;padding:9px 14px;border-radius:10px;background:#fff;color:var(--bg);font-weight:800;font-size:16px;letter-spacing:-.01em}
.cr-live{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:6px;background:rgba(255,255,255,.16);font-size:11px;font-weight:800;letter-spacing:.04em;white-space:nowrap;font-variant-numeric:tabular-nums}
.cr-live i{width:7px;height:7px;border-radius:50%;background:#FBBF24}
.cr-live.connected{background:#E5343B}.cr-live.connected i{background:#fff;animation:crblink 1.4s infinite}
.cr-live.error{background:rgba(229,52,59,.25)}.cr-live.error i{background:#FF8A8F}
@keyframes crblink{50%{opacity:.25}}
.cr-title{margin:0;text-align:center;font-size:clamp(17px,1.6vw,22px);font-weight:700;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-top-icons{display:flex;align-items:center;gap:6px}
.cr-top-icons button,.cr-secure{position:relative;width:36px;height:36px;border-radius:10px;border:0;background:transparent;color:#fff;display:grid;place-items:center;cursor:pointer}
.cr-top-icons button:hover{background:rgba(255,255,255,.12)}
.cr-top-icons em,.cr-ctl em{position:absolute;top:2px;right:2px;font-style:normal;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#E5343B;color:#fff;font-size:10px;display:grid;place-items:center}
.cr-signal{display:inline-flex;align-items:flex-end;gap:2px;height:18px;padding:0 8px;border-right:1px solid rgba(255,255,255,.25);margin-right:4px}
.cr-signal i{width:3px;border-radius:2px;display:block}
.cr-grid{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) 330px;grid-template-rows:minmax(0,1fr) auto;gap:18px 20px;padding:0 clamp(14px,2.2vw,32px) 16px}
.cr.focus .cr-grid{grid-template-columns:minmax(0,1fr) 0 0}
.cr.focus .cr-mid,.cr.focus .cr-side,.cr.focus .cr-add{display:none}
.cr-main{position:relative;border-radius:20px;overflow:hidden;background:#24228A;box-shadow:0 22px 50px rgba(15,12,80,.4)}
.cr-remote{position:absolute;inset:0}
.cr-novideo{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:radial-gradient(circle at 50% 40%,#4F4BE0,#26248F 70%)}
.cr-novideo span{width:110px;height:110px;border-radius:50%;background:#fff;color:var(--bg);display:grid;place-items:center;font-size:36px;font-weight:800;box-shadow:0 0 0 12px rgba(255,255,255,.12)}
.cr-novideo small{color:#D9D8FF;font-size:13px}
.cr-name{position:absolute;left:16px;bottom:16px;z-index:5;display:inline-flex;align-items:center;gap:6px;padding:8px 16px;border-radius:999px;background:rgba(238,238,250,.88);backdrop-filter:blur(6px);color:var(--ink);font-size:13px;font-weight:600}
.cr-name.sm{left:12px;bottom:12px;padding:6px 12px;font-size:12px}
.cr-mid{display:flex;flex-direction:column;gap:18px;min-height:0;min-width:0}
.cr-info{border-radius:20px;padding:18px 20px;background:linear-gradient(145deg,#5E5AF7,#4E4AE8);box-shadow:0 18px 40px rgba(20,16,110,.35);flex-shrink:0}
.cr-info-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:12px}
.cr-av{width:54px;height:54px;border-radius:50%;background:#fff;color:var(--bg);display:grid;place-items:center;font-weight:800;font-size:18px;border:3px solid rgba(255,255,255,.55);box-shadow:0 0 0 3px rgba(255,255,255,.18)}
.cr-q{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:#fff;font-size:11.5px;font-weight:700}
.cr-q i{width:7px;height:7px;border-radius:50%}
.cr-info-name{display:block;font-size:19px;font-weight:700;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-info-sub{display:block;font-size:11.5px;color:#DCDBFF;margin:2px 0 12px}
.cr-info-row{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#EFEEFF;margin-top:6px}
.cr-self{position:relative;flex:1;min-height:150px;border-radius:20px;overflow:hidden;background:#26248F;box-shadow:0 18px 40px rgba(20,16,110,.35)}
.cr-local{position:absolute;inset:0}
.cr-self-off{position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(circle at 50% 40%,#4F4BE0,#26248F 70%)}
.cr-self-off span{width:70px;height:70px;border-radius:50%;background:#fff;color:var(--bg);display:grid;place-items:center;font-weight:800;font-size:22px}
.cr-side{grid-row:1;grid-column:3;display:flex;flex-direction:column;background:#fff;color:var(--ink);border-radius:20px;overflow:hidden;box-shadow:0 22px 50px rgba(15,12,80,.35);min-height:0}
.cr-tabs{display:flex;align-items:center;gap:4px;padding:10px 10px 0}
.cr-tabs button{position:relative;flex:1;display:flex;align-items:center;justify-content:center;gap:6px;padding:9px 6px;border:0;border-radius:10px;background:var(--soft);color:var(--muted);font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap}
.cr-tabs button.on{background:var(--bg);color:#fff}
.cr-tabs em{font-style:normal;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#E5343B;color:#fff;font-size:10px;display:grid;place-items:center}
.cr-tabs .cr-sheet-x{display:none;flex:0 0 34px;background:none}
.cr-side-body{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column}
.cr-pad{padding:16px 18px}
.cr-meds-head{display:flex;flex-direction:column;gap:12px;margin-bottom:6px}
.cr-meds-head span{width:44px;height:44px;border-radius:50%;background:var(--soft);color:var(--ink);display:grid;place-items:center}
.cr-meds-head b{display:block;font-size:16px}.cr-meds-head small{font-size:12px;color:var(--muted)}
.cr-med{width:100%;display:flex;align-items:center;gap:12px;padding:14px 2px;border:0;border-bottom:1px solid var(--line);background:none;cursor:pointer;text-align:left;color:var(--ink)}
.cr-med:last-child{border-bottom:0}
.cr-med div{flex:1;min-width:0}
.cr-med b{display:block;font-size:14px;font-weight:600}
.cr-med small{display:block;font-size:11.5px;color:var(--muted);margin-top:2px}
.cr-med i{width:22px;height:22px;border-radius:50%;border:2px solid #23234A;display:grid;place-items:center;flex-shrink:0}
.cr-med.done i{background:var(--green);border-color:var(--green);color:#fff}
.cr-med.done b{text-decoration:line-through;color:var(--muted)}
.cr-new{font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:999px;background:#EEEEFF;color:var(--bg)}
.cr-files,.cr-add{min-width:0}
.cr-files-h{font-size:13px;font-weight:600;color:#D9D8FF;margin-bottom:8px}
.cr-thumbs{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none}
.cr-thumbs::-webkit-scrollbar{display:none}
.cr-thumb{flex:0 0 124px;height:62px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.1);color:#fff;display:flex;align-items:center;gap:8px;padding:0 10px;cursor:pointer;text-align:left}
.cr-thumb:hover{background:rgba(255,255,255,.18)}
.cr-thumb span{font-size:11.5px;font-weight:600;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.cr-thumbs-empty{display:flex;align-items:center;height:62px;padding:0 14px;border-radius:12px;border:1px dashed rgba(255,255,255,.3);font-size:12.5px;color:#D9D8FF}
.cr-controls{align-self:end;display:flex;align-items:center;justify-content:center;gap:12px;padding-bottom:4px}
.cr-ctl{position:relative;width:52px;height:52px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;display:grid;place-items:center;cursor:pointer;transition:background .15s,transform .15s}
.cr-ctl:hover{background:rgba(255,255,255,.24);transform:translateY(-1px)}
.cr-ctl.off{background:#fff;color:#E5343B}
.cr-ctl.end{width:76px;height:52px;border-radius:16px;background:#E5343B;box-shadow:0 12px 26px rgba(229,52,59,.4)}
.cr-ctl.end:hover{background:#CC2229}
.cr-only-m{display:none!important}
.cr-add-m,.cr-short{display:none}
.cr-add{align-self:end}
.cr-add-btn{width:100%;height:62px;border-radius:14px;border:1.5px dashed rgba(255,255,255,.45);background:rgba(255,255,255,.08);color:#fff;font-size:13.5px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}
.cr-add-btn:hover{background:rgba(255,255,255,.16)}
.cr-add-btn:disabled{opacity:.7;cursor:wait}
.cr-overlay{position:absolute;inset:0;z-index:4;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 50% 40%,rgba(78,74,232,.92),rgba(38,36,143,.97))}
.cr-overlay-in{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;max-width:420px}
.cr-overlay-in b{font-size:19px;font-weight:700}
.cr-overlay-in small{font-size:13.5px;color:#E0DFFF;line-height:1.55}
.cr-pulse{width:88px;height:88px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.12);animation:crp 2s infinite;margin-bottom:6px}
.cr-pulse span{width:62px;height:62px;border-radius:50%;background:#fff;color:var(--bg);display:grid;place-items:center}
@keyframes crp{0%{box-shadow:0 0 0 0 rgba(255,255,255,.35)}70%{box-shadow:0 0 0 22px rgba(255,255,255,0)}100%{box-shadow:0 0 0 0 rgba(255,255,255,0)}}
.cr-err-ico{width:62px;height:62px;border-radius:18px;background:rgba(255,255,255,.14);color:#fff;display:grid;place-items:center}
.cr-steps{margin:4px 0 0;padding:12px 16px 12px 34px;background:rgba(255,255,255,.1);border-radius:14px;text-align:left;font-size:13.5px;line-height:2}
/* side-card content (shared with the summary / notes panels) */
.cr-sec-wrap{padding:16px 18px}
.cr-sec{margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}
.cr-sec h4,.cr-h4{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:0 0 8px}
.cr-quote{margin:0 0 8px;padding:10px 12px;border-left:3px solid var(--bg);background:var(--teal-soft);border-radius:0 10px 10px 0;font-size:14px;line-height:1.55}
.cr-muted{margin:0;font-size:13px;color:var(--muted);line-height:1.55}
.cr-dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:0;font-size:13px}
.cr-dl dt{color:var(--muted);display:flex;align-items:center;gap:5px;white-space:nowrap}
.cr-dl dd{margin:0;font-weight:600;line-height:1.45;overflow-wrap:anywhere}
.cr-alert{display:flex;align-items:flex-start;gap:10px;padding:11px 12px;border-radius:12px;font-size:13px}
.cr-alert>div{flex:1;min-width:0}
.cr-alert b{display:block}.cr-alert span{display:block;line-height:1.45}
.cr-alert.bad{background:#FEF2F2;color:#B91C1C}
.cr-alert.ok{background:#F0FDF4;color:#15803D}
.cr-alert.warn{background:#FFFBEB;color:#B45309;margin-bottom:12px;align-items:center}
.cr-doc{display:flex;align-items:center;gap:12px}
.cr-doc>span{width:46px;height:46px;border-radius:50%;background:var(--teal-soft);color:var(--bg);display:grid;place-items:center;font-weight:700}
.cr-doc b{display:block;font-size:15px}.cr-doc small{font-size:12.5px;color:var(--muted)}
.cr-chat{flex:1;display:flex;flex-direction:column;min-height:0}
.cr-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.cr-msg{display:flex;flex-direction:column;align-items:flex-start}
.cr-msg.own{align-items:flex-end}
.cr-msg small{font-size:10.5px;color:var(--muted);margin-bottom:3px}
.cr-msg div{padding:9px 12px;border-radius:14px 14px 14px 4px;background:var(--soft);font-size:13.5px;max-width:250px;word-break:break-word;line-height:1.45}
.cr-msg.own div{border-radius:14px 14px 4px 14px;background:var(--bg);color:#fff}
.cr-send{display:flex;gap:8px;padding:12px;border-top:1px solid var(--line)}
.cr-send input{flex:1;min-width:0;padding:11px 13px;border-radius:12px;border:1.5px solid var(--line);font-size:13.5px;outline:none}
.cr-send input:focus,.cr-input:focus{border-color:var(--bg);box-shadow:0 0 0 3px rgba(59,57,184,.12)}
.cr-send button{width:42px;border-radius:12px;border:0;background:var(--bg);color:#fff;display:grid;place-items:center;cursor:pointer}
.cr-send button:disabled{opacity:.45}
.cr-empty{text-align:center;color:var(--muted);font-size:13px;padding:22px 10px;line-height:1.55}
.cr-steps2{display:flex;gap:6px;margin-bottom:14px}
.cr-steps2 div{flex:1;display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:var(--muted);padding:8px;border-radius:10px;background:var(--soft)}
.cr-steps2 i{font-style:normal;width:20px;height:20px;border-radius:50%;background:#E2E2EE;display:grid;place-items:center;font-size:11px;flex-shrink:0}
.cr-steps2 .done{color:var(--green);background:#F0FDF4}.cr-steps2 .done i{background:var(--green);color:#fff}
.cr-label{display:block;font-size:12px;font-weight:600;color:#33355A;margin:12px 0 6px}
.cr-input{width:100%;padding:10px 12px;border-radius:11px;border:1.5px solid var(--line);font-size:13.5px;color:var(--ink);outline:none;font-family:inherit;background:#fff;resize:vertical}
.cr-save{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;font-size:12px;color:var(--muted)}
.cr-save .saved{color:var(--green)}.cr-save .error{color:#DC2626}
.cr-rxbox{display:flex;align-items:center;gap:10px;margin-top:16px;padding:14px;border-radius:14px;background:var(--teal-soft)}
.cr-rxbox>div{flex:1;min-width:0}
.cr-rxbox b{display:flex;align-items:center;gap:6px;font-size:14px}.cr-rxbox span{font-size:12px;color:var(--muted)}
.cr-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:11px 18px;border-radius:12px;font-size:14px;font-weight:600;cursor:pointer;border:1.5px solid transparent;white-space:nowrap}
.cr-btn.sm{padding:8px 12px;font-size:12.5px;border-radius:10px}
.cr-btn.pri{background:var(--bg);color:#fff}
.cr-btn.pri:hover{background:var(--bg2)}
.cr-btn.white{background:#fff;color:var(--bg)}
.cr-btn.line{background:#fff;color:var(--ink);border-color:var(--line)}
.cr-btn.ghost{background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.3)}
.cr-btn.danger{background:#E5343B;color:#fff}
.cr-btn:disabled{opacity:.55;cursor:not-allowed}
.cr-toast{position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:1300;display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:12px;background:#14143A;color:#fff;font-size:13px;box-shadow:0 12px 30px rgba(0,0,0,.3)}
.cr-modal-bg{position:fixed;inset:0;z-index:1300;background:rgba(15,12,60,.6);display:grid;place-items:center;padding:16px}
.cr-modal{width:100%;max-width:440px;background:#fff;color:var(--ink);border-radius:20px;padding:24px;box-shadow:0 30px 70px rgba(0,0,0,.4)}
.cr-modal-ico{width:48px;height:48px;border-radius:14px;background:#FEF2F2;color:#E5343B;display:grid;place-items:center;margin-bottom:12px}
.cr-modal h3{margin:0 0 6px;font-size:18px}
.cr-modal p{margin:0 0 14px;font-size:13.5px;color:var(--muted);line-height:1.55}
.cr-check{display:flex;gap:9px;align-items:flex-start;font-size:13px;color:#33355A;line-height:1.5;margin:4px 0 12px;cursor:pointer}
.cr-check input{width:17px;height:17px;accent-color:var(--bg);margin-top:1px}
.cr-modal-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:8px}
.cr-rx{position:fixed;inset:0;z-index:1250;display:flex;flex-direction:column;background:#F7F7FC;color:var(--ink)}
.cr-rx-head{display:flex;align-items:center;gap:12px;padding:12px clamp(12px,2vw,24px);background:var(--bg);color:#fff;flex-shrink:0}
.cr-rx-head b{display:flex;align-items:center;gap:7px;font-size:15px}
.cr-rx-head span{flex:1;font-size:12px;color:#D9D8FF}
.cr-rx-head button{display:flex;align-items:center;gap:6px;padding:8px 14px;border-radius:10px;border:0;background:#fff;color:var(--bg);font-weight:700;cursor:pointer}
.cr-rx-body{flex:1;overflow-y:auto}
.cr-skel{background:linear-gradient(90deg,#EEEEF6 25%,#F7F7FC 37%,#EEEEF6 63%);background-size:400% 100%;animation:crsk 1.3s ease infinite;border-radius:12px}
@keyframes crsk{0%{background-position:100% 50%}100%{background-position:0 50%}}
.cr-spin{animation:crspin 1s linear infinite}@keyframes crspin{to{transform:rotate(360deg)}}
@media(max-width:1280px){.cr-grid{grid-template-columns:minmax(0,1.5fr) minmax(0,.9fr) 300px}}
@media(max-width:1100px){
  .cr-grid{grid-template-columns:minmax(0,1fr) 300px;grid-template-rows:minmax(0,1fr) auto auto}
  .cr-mid{display:none}
  .cr-side{grid-column:2;grid-row:1}
  .cr-files{grid-column:1;grid-row:2}.cr-add{grid-column:2;grid-row:2}
  .cr-controls{grid-column:1/-1;grid-row:3}
}
@media(max-width:900px){
  .cr-top{grid-template-columns:auto 1fr auto;padding:12px 12px 10px;gap:8px}
  .cr-title{display:none}
  .cr-logo{padding:7px 11px;font-size:14px}
  .cr-live{justify-self:start}
  .cr-hide-m{display:none!important}
  .cr-grid{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto auto;gap:10px;padding:0 10px 10px;position:relative}
  .cr-main{grid-row:1}
  .cr-mid{display:flex;position:absolute;top:10px;right:20px;width:104px;height:140px;z-index:6}
  .cr-info{display:none}
  .cr-self{min-height:0;border-radius:14px;border:2px solid rgba(255,255,255,.8)}
  .cr-files{grid-row:2}.cr-files-h{display:none}
  .cr-thumb{flex-basis:110px;height:48px}.cr-thumbs-empty{height:48px}
  .cr-add{display:none}
  .cr-controls{grid-row:3;gap:8px}
  .cr-ctl{width:46px;height:46px}.cr-ctl.end{width:64px;height:46px}
  .cr-only-m{display:grid!important}
  .cr-add-m{display:flex;border-style:dashed}
  .cr-long{display:none}.cr-short{display:inline}
  .cr-side{display:none;position:fixed;left:8px;right:8px;bottom:8px;height:66%;z-index:20;grid-row:auto;grid-column:auto;box-shadow:0 -10px 40px rgba(0,0,0,.35)}
  .cr-side.open{display:flex}
  .cr-tabs .cr-sheet-x{display:grid;place-items:center}
  .cr.focus .cr-mid{display:flex}
}
`;
