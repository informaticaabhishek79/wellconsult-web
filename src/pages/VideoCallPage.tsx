import { useState, useEffect, useRef, useCallback, Fragment } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../store';
import { api, socketAuth } from '../api';
import { io } from 'socket.io-client';
import AgoraRTC, { IAgoraRTCClient, ICameraVideoTrack, IMicrophoneAudioTrack, IAgoraRTCRemoteUser } from 'agora-rtc-sdk-ng';
import VideoLobby from '../components/VideoLobby';
import WritePrescriptionPage from './WritePrescriptionPage';
import {
  Lock, MessageCircle, Mic, MicOff, Video, VideoOff, PhoneOff, Send, X, RotateCcw, Camera, AlertTriangle, User, Hourglass,
  ClipboardList, FileText, UploadCloud, NotebookPen, Pill, HeartPulse, ShieldAlert, Clock, CalendarDays, Check, FileUp,
  ExternalLink, Stethoscope, Maximize2, Minimize2, CircleCheck, Loader2,
} from 'lucide-react';

type Props = { appointmentId: string; doctorName?: string; patientName?: string; onClose: () => void };
type Panel = 'summary' | 'chat' | 'reports' | 'notes' | null;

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
  const wide = typeof window !== 'undefined' && window.innerWidth > 1100;

  const [status, setStatus] = useState<'connecting' | 'waiting' | 'connected' | 'error'>('connecting');
  const [error, setError] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [panel, setPanel] = useState<Panel>(isDoctor && wide ? 'summary' : null);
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

  const localVideoRef = useRef<HTMLDivElement>(null);
  const remoteVideoRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const localAudioRef = useRef<IMicrophoneAudioTrack | null>(null);
  const localVideoTrackRef = useRef<ICameraVideoTrack | null>(null);
  const socketRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<Panel>(panel);
  panelRef.current = panel;

  const channelName = `deemona_${appointmentId.replace(/-/g, '').slice(0, 20)}`;

  /* Everything about this appointment: patient summary for the doctor, visit details for the patient. */
  const { data: ctx } = useQuery({
    queryKey: ['room-ctx', appointmentId],
    queryFn: async () => (await api.get(`/clinical/appointments/${appointmentId}`)).data.data,
    refetchInterval: 30_000, retry: false,
  });
  const appt = ctx?.appointment;
  const otherName = isDoctor ? (appt?.patient_name || patientName || 'Patient') : (appt?.doctor_name || doctorName || 'Doctor');
  const initials = otherName.replace(/^Dr\.?\s*/i, '').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600); };

  /* ── chat socket ── */
  useEffect(() => {
    const s = io('https://doctors.deemona.com', { auth: socketAuth(), path: '/api/socket.io', transports: ['polling'] });
    socketRef.current = s;
    s.on('message_history', (msgs: any[]) => setMessages(msgs));
    s.on('new_message', (msg: any) => {
      setMessages(prev => [...prev, msg]);
      if (msg.sender_id !== user?.id) {
        if (panelRef.current !== 'chat') setUnread(n => n + 1);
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

  useEffect(() => { if (panel === 'chat') { setUnread(0); setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50); } }, [panel, messages.length]);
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
  const togglePanel = (p: Panel) => setPanel(cur => cur === p ? null : p);

  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  const q = status === 'error' ? QUALITY[6] : QUALITY[status === 'connecting' ? 0 : quality] || QUALITY[0];
  const statusText = status === 'connecting' ? 'Connecting…' : status === 'waiting' ? `Waiting for ${otherName}` : status === 'connected' ? 'In consultation' : 'Connection failed';

  const tabs: { id: Exclude<Panel, null>; label: string; Icon: any; badge?: number }[] = [
    { id: 'summary', label: isDoctor ? 'Patient' : 'Visit', Icon: ClipboardList },
    { id: 'chat', label: 'Chat', Icon: MessageCircle, badge: unread },
    { id: 'reports', label: 'Reports', Icon: FileText },
    ...(isDoctor ? [{ id: 'notes' as const, label: 'Notes & Rx', Icon: NotebookPen }] : []),
  ];

  return (
    <div className={`cr ${focus ? 'focus' : ''}`}>
      <style>{CSS}</style>

      {/* Header */}
      <header className="cr-top">
        <div className="cr-brand"><span><Stethoscope size={17} /></span><div><b>Deemona</b><small>Consultation room</small></div></div>
        <div className="cr-title">
          <b>Consultation with {otherName}</b>
          <small><i className={status} />{statusText}{appt ? ` · ${appt.consult_type === 'phone' ? 'Audio' : 'Video'} · ${t12(appt.appt_time)}` : ''}</small>
        </div>
        <div className="cr-meta">
          <span className="cr-pill" title="Consultation time"><Clock size={14} /> {startedAt ? mmss(elapsed) : '00:00'}</span>
          <span className="cr-pill" title={`Connection: ${q.label}`}>
            <span className="cr-bars" aria-hidden>{[1, 2, 3, 4].map(b => <i key={b} style={{ height: 4 + b * 3, background: b <= q.bars ? q.tone : 'rgba(255,255,255,.22)' }} />)}</span>
            <span className="cr-hide-s">{q.label}</span>
          </span>
          <span className="cr-pill cr-hide-m"><Lock size={13} /> End-to-end secure</span>
        </div>
      </header>

      <div className="cr-body">
        {/* Video stage */}
        <section className="cr-stage" aria-label="Video">
          <div ref={remoteVideoRef} className="cr-remote" />
          {status === 'connected' && remoteUsers.length === 0 && (
            <div className="cr-novideo"><span>{initials}</span><b>{otherName}</b><small>{appt?.consult_type === 'phone' ? 'Audio consultation' : 'Camera is off'}</small></div>
          )}
          <span className="cr-tag">{otherName}{remoteMuted && <MicOff size={12} />}</span>
          <button className="cr-focus" onClick={() => setFocus(f => !f)} aria-label={focus ? 'Exit focus view' : 'Focus on video'} title={focus ? 'Show panels' : 'Focus on video'}>{focus ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>

          <div className="cr-pip">
            <div ref={localVideoRef} className="cr-local" />
            {isVideoOff && <div className="cr-pip-off"><User size={24} /></div>}
            <span className="cr-pip-tag">You{isMuted && <MicOff size={11} />}</span>
          </div>

          {(status === 'connecting' || status === 'waiting') && (
            <div className="cr-overlay">
              <div className="cr-overlay-in">
                <div className="cr-pulse"><span>{status === 'waiting' ? <Hourglass size={28} /> : <Video size={28} />}</span></div>
                <b>{status === 'waiting' ? `Waiting for ${otherName} to join` : 'Connecting securely…'}</b>
                <small>{status === 'waiting' ? (isDoctor ? 'Review the patient summary while you wait — the call starts when they join.' : 'Stay on this screen. Your doctor will join shortly.') : 'Setting up your camera and microphone.'}</small>
              </div>
            </div>
          )}
          {status === 'error' && (
            <div className="cr-overlay err">
              <div className="cr-overlay-in">
                <div className="cr-err-ico">{error === 'PERMISSION_DENIED' ? <Camera size={28} /> : <AlertTriangle size={28} />}</div>
                <b>{error === 'PERMISSION_DENIED' ? 'Allow camera and microphone' : 'Could not connect'}</b>
                {error === 'PERMISSION_DENIED'
                  ? <ol className="cr-steps"><li>Click <Lock size={12} /> in the address bar</li><li>Set Camera and Microphone to Allow</li><li>Click Retry</li></ol>
                  : <small>{error}</small>}
                <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                  <button className="cr-btn pri" onClick={startCall}><RotateCcw size={16} /> Retry</button>
                  <button className="cr-btn ghost" onClick={leave}>Leave</button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Side panel — one tool at a time */}
        {panel && !focus && (
          <aside className="cr-panel" aria-label="Consultation tools">
            <div className="cr-tabs" role="tablist">
              {tabs.map(t => (
                <button key={t.id} role="tab" aria-selected={panel === t.id} className={panel === t.id ? 'on' : ''} onClick={() => setPanel(t.id)}>
                  <t.Icon size={15} /><span>{t.label}</span>{!!t.badge && panel !== t.id && <em>{t.badge}</em>}
                </button>
              ))}
              <button className="cr-close" onClick={() => setPanel(null)} aria-label="Close panel"><X size={16} /></button>
            </div>
            <div className="cr-panel-body">
              {panel === 'summary' && (isDoctor ? <PatientSummary ctx={ctx} /> : <VisitDetails ctx={ctx} doctorName={otherName} />)}
              {panel === 'chat' && (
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
              {panel === 'reports' && <Reports isDoctor={isDoctor} patientId={appt?.patient_id} doctorName={otherName} onShared={name => { sendChat(`Shared a report: ${name}`); say('Report shared with your doctor'); }} />}
              {panel === 'notes' && isDoctor && <NotesAndRx appointmentId={appointmentId} ctx={ctx} onWriteRx={() => setRxOpen(true)} say={say} />}
            </div>
          </aside>
        )}
      </div>

      {/* Controls */}
      <footer className="cr-controls">
        <div className="cr-ctl-group">
          <button onClick={toggleMute} className={`cr-ctl ${isMuted ? 'off' : ''}`} aria-label={isMuted ? 'Unmute' : 'Mute'}>{isMuted ? <MicOff size={20} /> : <Mic size={20} />}<span>{isMuted ? 'Unmute' : 'Mute'}</span></button>
          <button onClick={toggleVideo} className={`cr-ctl ${isVideoOff ? 'off' : ''}`} aria-label={isVideoOff ? 'Start video' : 'Stop video'}>{isVideoOff ? <VideoOff size={20} /> : <Video size={20} />}<span>{isVideoOff ? 'Start video' : 'Stop video'}</span></button>
        </div>
        <div className="cr-ctl-group tools">
          {tabs.map(t => (
            <button key={t.id} onClick={() => { setFocus(false); togglePanel(t.id); }} className={`cr-ctl ${panel === t.id && !focus ? 'on' : ''}`} aria-label={t.label}>
              <t.Icon size={20} /><span>{t.label}</span>{!!t.badge && <em>{t.badge}</em>}
            </button>
          ))}
        </div>
        <button onClick={() => setEndOpen(true)} className="cr-end" aria-label={isDoctor ? 'End consultation' : 'Leave consultation'}><PhoneOff size={19} /><span>{isDoctor ? 'End consultation' : 'Leave'}</span></button>
      </footer>

      {toast && <div className="cr-toast" role="status"><Check size={15} /> {toast}</div>}

      {endOpen && <EndDialog isDoctor={isDoctor} appointmentId={appointmentId} ctx={ctx} elapsed={elapsed} otherName={otherName}
        onCancel={() => setEndOpen(false)} onWriteRx={() => { setEndOpen(false); setPanel('notes'); setRxOpen(true); }} onLeave={leave} />}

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

/* ───────────── Doctor: patient medical summary ───────────── */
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
function Reports({ isDoctor, patientId, doctorName, onShared }: { isDoctor: boolean; patientId?: string; doctorName: string; onShared: (name: string) => void }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const { data: records, isLoading } = useQuery({
    queryKey: ['room-records', isDoctor ? patientId : 'me'],
    queryFn: async () => ((await api.get(isDoctor ? `/patients/me/records/patient/${patientId}` : '/patients/me/records')).data.data || []) as any[],
    enabled: !isDoctor || !!patientId, retry: false,
  });
  const sorted = [...(records || [])].sort((a, b) => String(b.created_at || b.report_date || '').localeCompare(String(a.created_at || a.report_date || '')));

  const open = async (r: any) => {
    try { const { data } = await api.get(`/patients/me/records/${r.id}/view`); const url = data.data?.url || data.data?.view_url; if (url) window.open(url, '_blank', 'noopener'); }
    catch { setErr('Could not open this file.'); }
  };
  const upload = async (file?: File) => {
    if (!file) return;
    setErr('');
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) { setErr('Only PDF, JPG, PNG or WebP files.'); return; }
    if (file.size > 10 * 1024 * 1024) { setErr('Files must be under 10 MB.'); return; }
    setBusy(file.name);
    const testName = `Shared during consultation · ${file.name} · ${new Date().toLocaleDateString('en-IN')}`.slice(0, 120);
    try {
      const { data: u } = await api.post('/patients/me/records/upload-url', { test_name: testName, category: 'diagnostic', file_name: file.name, content_type: file.type });
      const put = await fetch(u.data.upload_url, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      if (!put.ok) throw new Error();
      await api.post('/patients/me/records', { test_name: testName, category: 'diagnostic', file_key: u.data.key, file_name: file.name, file_size: file.size, report_date: new Date().toISOString().slice(0, 10), notes: `Shared with ${doctorName} during the consultation` });
      qc.invalidateQueries({ queryKey: ['room-records'] });
      onShared(file.name);
    } catch (e: any) { setErr(e?.response?.data?.error?.message || 'Upload failed. Please try again.'); }
    finally { setBusy(''); }
  };

  return (
    <div className="cr-sec-wrap">
      {!isDoctor && (
        <button className="cr-drop" onClick={() => fileRef.current?.click()} disabled={!!busy}>
          {busy ? <Loader2 size={24} className="cr-spin" /> : <UploadCloud size={24} />}
          <b>{busy ? `Uploading ${busy}…` : 'Upload a report or photo'}</b>
          <small>PDF, JPG, PNG · up to 10 MB · your doctor sees it right away</small>
          <input ref={fileRef} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </button>
      )}
      {err && <div className="cr-alert bad" style={{ marginTop: 10 }}><AlertTriangle size={16} /><div><span>{err}</span></div></div>}
      <h4 className="cr-h4">{isDoctor ? "Patient's reports" : 'Your reports'}</h4>
      {isLoading ? <div className="cr-skel" style={{ height: 120 }} />
        : sorted.length === 0 ? <div className="cr-empty">{isDoctor ? 'The patient has not uploaded any reports yet.' : 'No reports yet.'}</div>
        : sorted.slice(0, 20).map(r => (
          <div key={r.id} className="cr-file">
            <span><FileUp size={16} /></span>
            <div><b>{String(r.test_name || r.file_name).replace(/^Shared (during|for) consultation · /, '').replace(/ · \d{1,2}\/\d{1,2}\/\d{4}$/, '')}</b><small>{r.category}{r.report_date ? ` · ${dateIST(r.report_date)}` : ''}</small></div>
            {r.file_key ? <button onClick={() => open(r)} aria-label="Open"><ExternalLink size={15} /></button> : null}
          </div>
        ))}
    </div>
  );
}

/* ───────────── Doctor: notes & prescription ───────────── */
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
const CSS = `
.cr{--teal:#0D9488;--teal2:#0F766E;--teal-soft:#E6F6F4;--navy:#0B2545;--navy2:#13315C;--ink:#0F172A;--muted:#64748B;--line:#E2E8F0;--green:#16A34A;
  position:fixed;inset:0;z-index:1050;display:flex;flex-direction:column;background:linear-gradient(160deg,#0B2545 0%,#13315C 60%,#134E5E 100%);color:#fff;font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;overflow:hidden}
.cr *{box-sizing:border-box}
.cr button{font-family:inherit}
.cr-top{display:flex;align-items:center;gap:16px;padding:12px clamp(12px,2vw,24px);flex-shrink:0}
.cr-brand{display:flex;align-items:center;gap:9px;flex-shrink:0}
.cr-brand>span{width:36px;height:36px;border-radius:11px;background:#fff;color:var(--teal);display:grid;place-items:center}
.cr-brand b{display:block;font-size:15px;line-height:1.1}
.cr-brand small{display:block;font-size:11px;color:#9FC7D3}
.cr-title{flex:1;min-width:0;text-align:center}
.cr-title b{display:block;font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-title small{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#B6CFE0}
.cr-title i{width:8px;height:8px;border-radius:50%;background:#F59E0B}
.cr-title i.connected{background:#22C55E;box-shadow:0 0 8px #22C55E}.cr-title i.error{background:#EF4444}
.cr-meta{display:flex;gap:8px;flex-shrink:0}
.cr-pill{display:inline-flex;align-items:center;gap:7px;padding:7px 11px;border-radius:999px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.14);font-size:12.5px;font-weight:600;color:#E2EEF5;font-variant-numeric:tabular-nums}
.cr-bars{display:inline-flex;align-items:flex-end;gap:2px;height:16px}
.cr-bars i{width:3px;border-radius:2px;display:block}
.cr-body{flex:1;min-height:0;display:flex;gap:14px;padding:0 clamp(10px,1.6vw,20px) 12px}
.cr-stage{position:relative;flex:1;min-width:0;border-radius:22px;overflow:hidden;background:#081A33;border:1px solid rgba(255,255,255,.1);box-shadow:0 24px 60px rgba(3,10,30,.45)}
.cr-remote{position:absolute;inset:0}
.cr-novideo{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:radial-gradient(circle at 50% 40%,#1C4467,#081A33 70%)}
.cr-novideo span{width:104px;height:104px;border-radius:50%;background:linear-gradient(135deg,#14B8A6,#0D9488);display:grid;place-items:center;font-size:34px;font-weight:700;box-shadow:0 0 0 10px rgba(20,184,166,.15)}
.cr-novideo b{font-size:18px}.cr-novideo small{color:#9FC7D3;font-size:13px}
.cr-tag{position:absolute;left:16px;bottom:16px;z-index:5;display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;background:rgba(255,255,255,.92);color:var(--ink);font-size:13px;font-weight:600}
.cr-focus{position:absolute;top:14px;right:14px;z-index:5;width:36px;height:36px;border-radius:11px;border:0;background:rgba(8,26,51,.55);color:#fff;display:grid;place-items:center;cursor:pointer}
.cr-pip{position:absolute;right:16px;bottom:16px;z-index:6;width:clamp(120px,18%,220px);aspect-ratio:4/3;border-radius:16px;overflow:hidden;border:2px solid rgba(255,255,255,.85);background:#13315C;box-shadow:0 14px 30px rgba(0,0,0,.45)}
.cr-local{width:100%;height:100%}
.cr-pip-off{position:absolute;inset:0;display:grid;place-items:center;background:#13315C;color:#9FC7D3}
.cr-pip-tag{position:absolute;left:8px;bottom:7px;z-index:2;display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.9);color:var(--ink);font-size:11px;font-weight:600}
.cr-overlay{position:absolute;inset:0;z-index:4;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 50% 40%,rgba(19,49,92,.85),rgba(8,26,51,.96))}
.cr-overlay-in{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;max-width:440px}
.cr-overlay-in b{font-size:19px;font-weight:700}
.cr-overlay-in small{font-size:13.5px;color:#B6CFE0;line-height:1.55}
.cr-pulse{width:92px;height:92px;border-radius:50%;display:grid;place-items:center;background:rgba(20,184,166,.14);animation:crp 2s infinite;margin-bottom:6px}
.cr-pulse span{width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#14B8A6,#0D9488);display:grid;place-items:center}
@keyframes crp{0%{box-shadow:0 0 0 0 rgba(20,184,166,.4)}70%{box-shadow:0 0 0 22px rgba(20,184,166,0)}100%{box-shadow:0 0 0 0 rgba(20,184,166,0)}}
.cr-err-ico{width:66px;height:66px;border-radius:20px;background:rgba(239,68,68,.16);color:#FCA5A5;display:grid;place-items:center}
.cr-steps{margin:4px 0 0;padding:12px 16px 12px 34px;background:rgba(255,255,255,.07);border-radius:14px;text-align:left;font-size:13.5px;color:#E2EEF5;line-height:2}
.cr-panel{width:380px;flex-shrink:0;display:flex;flex-direction:column;background:#fff;color:var(--ink);border-radius:22px;overflow:hidden;box-shadow:0 24px 60px rgba(3,10,30,.35)}
.cr-tabs{display:flex;align-items:center;gap:2px;padding:8px;border-bottom:1px solid var(--line);background:#F8FAFC}
.cr-tabs button{position:relative;flex:1;display:flex;align-items:center;justify-content:center;gap:6px;padding:9px 6px;border:0;border-radius:11px;background:none;color:var(--muted);font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap}
.cr-tabs button.on{background:#fff;color:var(--teal2);box-shadow:0 2px 8px rgba(15,23,42,.08)}
.cr-tabs em{font-style:normal;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:#EF4444;color:#fff;font-size:10px;display:grid;place-items:center}
.cr-tabs .cr-close{flex:0 0 34px;color:var(--muted)}
.cr-panel-body{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column}
.cr-sec-wrap{padding:16px}
.cr-sec{margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}
.cr-sec h4,.cr-h4{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:0 0 8px}
.cr-h4{margin-top:16px}
.cr-quote{margin:0 0 8px;padding:10px 12px;border-left:3px solid var(--teal);background:var(--teal-soft);border-radius:0 10px 10px 0;font-size:14px;line-height:1.55}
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
.cr-doc>span{width:46px;height:46px;border-radius:50%;background:var(--teal-soft);color:var(--teal2);display:grid;place-items:center;font-weight:700}
.cr-doc b{display:block;font-size:15px}.cr-doc small{font-size:12.5px;color:var(--muted)}
.cr-chat{flex:1;display:flex;flex-direction:column;min-height:0}
.cr-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.cr-msg{display:flex;flex-direction:column;align-items:flex-start}
.cr-msg.own{align-items:flex-end}
.cr-msg small{font-size:10.5px;color:var(--muted);margin-bottom:3px}
.cr-msg div{padding:9px 12px;border-radius:14px 14px 14px 4px;background:#F1F5F9;font-size:13.5px;max-width:260px;word-break:break-word;line-height:1.45}
.cr-msg.own div{border-radius:14px 14px 4px 14px;background:var(--teal);color:#fff}
.cr-send{display:flex;gap:8px;padding:12px;border-top:1px solid var(--line)}
.cr-send input{flex:1;min-width:0;padding:11px 13px;border-radius:12px;border:1.5px solid var(--line);font-size:13.5px;outline:none}
.cr-send input:focus,.cr-input:focus{border-color:var(--teal);box-shadow:0 0 0 3px rgba(13,148,136,.12)}
.cr-send button{width:42px;border-radius:12px;border:0;background:var(--teal);color:#fff;display:grid;place-items:center;cursor:pointer}
.cr-send button:disabled{opacity:.45}
.cr-empty{text-align:center;color:var(--muted);font-size:13px;padding:22px 10px;line-height:1.55}
.cr-drop{width:100%;display:flex;flex-direction:column;align-items:center;gap:5px;padding:20px;border:2px dashed #99D5CF;border-radius:16px;background:var(--teal-soft);color:var(--teal2);cursor:pointer}
.cr-drop b{font-size:14px;color:var(--ink)}.cr-drop small{font-size:12px;color:var(--muted)}
.cr-file{display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--line);border-radius:12px;margin-bottom:8px}
.cr-file>span{width:34px;height:34px;border-radius:10px;background:#EFF6FF;color:#1D4ED8;display:grid;place-items:center;flex-shrink:0}
.cr-file>div{flex:1;min-width:0}
.cr-file b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-file small{font-size:11.5px;color:var(--muted);text-transform:capitalize}
.cr-file button{width:32px;height:32px;border-radius:9px;border:1px solid var(--line);background:#fff;color:var(--teal2);display:grid;place-items:center;cursor:pointer}
.cr-steps2{display:flex;gap:6px;margin-bottom:14px}
.cr-steps2 div{flex:1;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--muted);padding:8px;border-radius:10px;background:#F8FAFC}
.cr-steps2 i{font-style:normal;width:20px;height:20px;border-radius:50%;background:#E2E8F0;display:grid;place-items:center;font-size:11px;flex-shrink:0}
.cr-steps2 .done{color:var(--green);background:#F0FDF4}.cr-steps2 .done i{background:var(--green);color:#fff}
.cr-label{display:block;font-size:12px;font-weight:600;color:#334155;margin:12px 0 6px}
.cr-input{width:100%;padding:10px 12px;border-radius:11px;border:1.5px solid var(--line);font-size:13.5px;color:var(--ink);outline:none;font-family:inherit;background:#fff;resize:vertical}
.cr-save{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;font-size:12px;color:var(--muted)}
.cr-save .saved{color:var(--green)}.cr-save .error{color:#DC2626}
.cr-rxbox{display:flex;align-items:center;gap:10px;margin-top:16px;padding:14px;border-radius:14px;background:linear-gradient(120deg,#E6F6F4,#EFF6FF)}
.cr-rxbox>div{flex:1;min-width:0}
.cr-rxbox b{display:flex;align-items:center;gap:6px;font-size:14px}.cr-rxbox span{font-size:12px;color:var(--muted)}
.cr-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:11px 18px;border-radius:12px;font-size:14px;font-weight:600;cursor:pointer;border:1.5px solid transparent;white-space:nowrap}
.cr-btn.sm{padding:8px 12px;font-size:12.5px;border-radius:10px}
.cr-btn.pri{background:var(--teal);color:#fff}
.cr-btn.pri:hover{background:var(--teal2)}
.cr-btn.line{background:#fff;color:var(--ink);border-color:var(--line)}
.cr-btn.ghost{background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)}
.cr-btn.danger{background:#DC2626;color:#fff}
.cr-btn:disabled{opacity:.55;cursor:not-allowed}
.cr-controls{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px clamp(12px,2vw,24px) 14px;flex-shrink:0}
.cr-ctl-group{display:flex;gap:8px}
.cr-ctl-group.tools{padding:5px;border-radius:18px;background:rgba(255,255,255,.07)}
.cr-ctl{position:relative;display:flex;align-items:center;gap:8px;padding:11px 15px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.08);color:#fff;font-size:13px;font-weight:600;cursor:pointer;transition:background .15s}
.cr-ctl-group.tools .cr-ctl{border-color:transparent;background:transparent}
.cr-ctl:hover{background:rgba(255,255,255,.16)}
.cr-ctl.on{background:#fff!important;color:var(--teal2)}
.cr-ctl.off{background:#EF4444;border-color:#EF4444}
.cr-ctl em{position:absolute;top:3px;right:5px;font-style:normal;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:#EF4444;color:#fff;font-size:10px;display:grid;place-items:center}
.cr-end{display:flex;align-items:center;gap:8px;padding:12px 20px;border-radius:14px;border:0;background:#DC2626;color:#fff;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 10px 24px rgba(220,38,38,.35)}
.cr-end:hover{background:#B91C1C}
.cr-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:1300;display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:12px;background:#0F172A;color:#fff;font-size:13px;box-shadow:0 12px 30px rgba(0,0,0,.3)}
.cr-modal-bg{position:fixed;inset:0;z-index:1300;background:rgba(3,10,30,.6);display:grid;place-items:center;padding:16px}
.cr-modal{width:100%;max-width:440px;background:#fff;color:var(--ink);border-radius:20px;padding:24px;box-shadow:0 30px 70px rgba(0,0,0,.4)}
.cr-modal-ico{width:48px;height:48px;border-radius:14px;background:#FEF2F2;color:#DC2626;display:grid;place-items:center;margin-bottom:12px}
.cr-modal h3{margin:0 0 6px;font-size:18px}
.cr-modal p{margin:0 0 14px;font-size:13.5px;color:var(--muted);line-height:1.55}
.cr-check{display:flex;gap:9px;align-items:flex-start;font-size:13px;color:#334155;line-height:1.5;margin:4px 0 12px;cursor:pointer}
.cr-check input{width:17px;height:17px;accent-color:var(--teal);margin-top:1px}
.cr-modal-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:8px}
.cr-rx{position:fixed;inset:0;z-index:1250;display:flex;flex-direction:column;background:#F8FAFC;color:var(--ink)}
.cr-rx-head{display:flex;align-items:center;gap:12px;padding:12px clamp(12px,2vw,24px);background:var(--navy);color:#fff;flex-shrink:0}
.cr-rx-head b{display:flex;align-items:center;gap:7px;font-size:15px}
.cr-rx-head span{flex:1;font-size:12px;color:#9FC7D3}
.cr-rx-head button{display:flex;align-items:center;gap:6px;padding:8px 14px;border-radius:10px;border:0;background:var(--teal);color:#fff;font-weight:600;cursor:pointer}
.cr-rx-body{flex:1;overflow-y:auto}
.cr-skel{background:linear-gradient(90deg,#EEF2F6 25%,#F8FAFC 37%,#EEF2F6 63%);background-size:400% 100%;animation:crsk 1.3s ease infinite;border-radius:12px}
@keyframes crsk{0%{background-position:100% 50%}100%{background-position:0 50%}}
.cr-spin{animation:crspin 1s linear infinite}@keyframes crspin{to{transform:rotate(360deg)}}
.cr.focus .cr-pip{width:clamp(140px,16%,240px)}
@media(max-width:1180px){.cr-ctl span{display:none}.cr-ctl{padding:12px}.cr-hide-m{display:none}}
@media(max-width:900px){
  .cr-brand div,.cr-hide-s{display:none}
  .cr-title{text-align:left}.cr-title b{font-size:15px}
  .cr-body{padding:0 8px 8px;position:relative}
  .cr-panel{position:absolute;left:8px;right:8px;bottom:8px;width:auto;height:64%;z-index:8;border-radius:20px}
  .cr-pip{width:104px;aspect-ratio:3/4;right:10px;bottom:auto;top:10px}
  .cr-focus{display:none}
  .cr-controls{padding:8px 8px 12px;gap:6px}
  .cr-ctl-group{gap:4px}.cr-ctl-group.tools{padding:3px}
  .cr-ctl{padding:11px}
  .cr-end{padding:12px 14px}.cr-end span{display:none}
}
@media(max-width:420px){.cr-ctl{padding:10px 9px}.cr-meta .cr-pill:first-child{padding:6px 9px}}
`;
