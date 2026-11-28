import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Mic, MicOff, Video, VideoOff, CheckCircle2, AlertTriangle, Wifi } from 'lucide-react';
import { socketAuth } from '../api';

/* Patient's waiting room before a video consultation: camera and mic check,
   and a live "doctor has joined" signal. The doctor sees "patient waiting". */
export default function VideoLobby({ appointmentId, doctorName, onJoin, onClose }: {
  appointmentId: string; doctorName?: string; onJoin: () => void; onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState<'checking' | 'ok' | 'blocked' | 'none'>('checking');
  const [level, setLevel] = useState(0);
  const [doctorIn, setDoctorIn] = useState(false);
  const [waitingSince] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [net, setNet] = useState<string | null>(null);

  useEffect(() => {
    let ctx: AudioContext | null = null, raf = 0;
    navigator.mediaDevices?.getUserMedia({ video: true, audio: true }).then(stream => {
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCam('ok');
      try {
        ctx = new AudioContext();
        const an = ctx.createAnalyser(); an.fftSize = 256;
        ctx.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.frequencyBinCount);
        const tick = () => { an.getByteFrequencyData(buf); setLevel(Math.min(1, buf.reduce((a, b) => a + b, 0) / buf.length / 60)); raf = requestAnimationFrame(tick); };
        tick();
      } catch { /* meter optional */ }
    }).catch(e => setCam(e?.name === 'NotAllowedError' ? 'blocked' : 'none'));
    const c = (navigator as any).connection;
    if (c?.effectiveType) setNet(c.effectiveType === '4g' ? 'Good' : c.effectiveType === '3g' ? 'Fair: video may be blurry' : 'Weak: try audio or chat');
    const s = io('https://doctors.deemona.com', { auth: socketAuth(), path: '/api/socket.io', transports: ['polling'] });
    s.on('connect', () => s.emit('waiting_room_join', { appointmentId }));
    s.on('waiting_room_status', (d: any) => setDoctorIn(!!d.doctorJoined));
    s.on('doctor_joined', () => setDoctorIn(true));
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cancelAnimationFrame(raf); ctx?.close().catch(() => {}); clearInterval(timer);
      streamRef.current?.getTracks().forEach(t => t.stop());
      s.emit('waiting_room_leave'); s.disconnect();
    };
  }, []);

  const join = () => { streamRef.current?.getTracks().forEach(t => t.stop()); onJoin(); };
  const waited = Math.floor((now - waitingSince) / 1000);
  const row = (ok: boolean | null, icon: any, label: string, detail?: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', fontSize: 14, color: '#E2E8F0' }}>
      {icon}<span style={{ flex: 1 }}>{label}{detail && <span style={{ color: '#94A3B8' }}> · {detail}</span>}</span>
      {ok === true ? <CheckCircle2 size={17} color="#4ADE80" /> : ok === false ? <AlertTriangle size={17} color="#FBBF24" /> : null}
    </div>
  );

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0B1220', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'var(--font-body)' }}>
      <div style={{ width: 'min(880px,100%)', display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)', gap: 20 }} className="lobby-grid">
        <div style={{ position: 'relative', borderRadius: 18, overflow: 'hidden', background: '#111827', aspectRatio: '4 / 3' }}>
          <video ref={videoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
          {cam !== 'ok' && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#CBD5E1', textAlign: 'center', padding: 20, fontSize: 14 }}>
            {cam === 'checking' ? 'Starting your camera…' : cam === 'blocked' ? 'Camera and microphone are blocked. Allow them in your browser (lock icon in the address bar), then reload.' : 'No camera found. You can still join with audio.'}</div>}
          <div style={{ position: 'absolute', left: 12, bottom: 12, display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 999, background: 'rgba(0,0,0,.55)', color: '#fff', fontSize: 12.5 }}>
            {level > 0.05 ? <Mic size={14} /> : <MicOff size={14} />}
            <div style={{ width: 70, height: 6, borderRadius: 3, background: '#374151', overflow: 'hidden' }}><div style={{ width: `${Math.round(level * 100)}%`, height: '100%', background: '#4ADE80', transition: 'width .1s' }} /></div>
          </div>
        </div>
        <div style={{ color: '#fff', display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#5EEAD4', textTransform: 'uppercase', letterSpacing: '.06em' }}>Waiting room</div>
          <div style={{ fontSize: 24, fontWeight: 800, fontFamily: 'var(--font-display)', margin: '4px 0 6px' }}>{doctorIn ? `${doctorName || 'Your doctor'} is ready` : `Waiting for ${doctorName || 'your doctor'}`}</div>
          <div style={{ fontSize: 14, color: '#94A3B8', marginBottom: 14 }}>{doctorIn ? 'Join now. They can see you as soon as you enter.' : `The doctor has been told you're here. Waiting ${Math.floor(waited / 60)}:${String(waited % 60).padStart(2, '0')}.`}</div>
          <div style={{ borderTop: '1px solid #1F2937', borderBottom: '1px solid #1F2937', padding: '4px 0', marginBottom: 16 }}>
            {row(cam === 'ok' ? true : cam === 'checking' ? null : false, cam === 'ok' ? <Video size={17} /> : <VideoOff size={17} />, 'Camera', cam === 'ok' ? 'working' : cam === 'checking' ? 'checking' : cam === 'blocked' ? 'blocked' : 'not found')}
            {row(cam === 'ok' ? level > 0.05 || null : false, <Mic size={17} />, 'Microphone', level > 0.05 ? 'we can hear you' : 'say something to test')}
            {net && row(net === 'Good', <Wifi size={17} />, 'Connection', net)}
          </div>
          <button onClick={join} style={{ padding: 14, borderRadius: 12, border: 'none', background: doctorIn ? '#16A34A' : '#0A7B6C', color: '#fff', fontSize: 16, fontWeight: 800, cursor: 'pointer', boxShadow: doctorIn ? '0 0 0 4px rgba(74,222,128,.25)' : 'none' }}>
            {doctorIn ? 'Join consultation now' : 'Join and wait inside'}</button>
          <button onClick={onClose} style={{ marginTop: 8, padding: 10, borderRadius: 12, border: '1px solid #374151', background: 'none', color: '#CBD5E1', cursor: 'pointer' }}>Leave</button>
          <div style={{ fontSize: 12, color: '#64748B', marginTop: 12 }}>Find a quiet, private, well-lit place. Keep your prescriptions and reports handy. Emergency? Call 112.</div>
        </div>
      </div>
      <style>{'@media (max-width:760px){.lobby-grid{grid-template-columns:1fr !important}}'}</style>
    </div>
  );
}
