import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../store';
import { api, TokenStorage, socketAuth } from '../api';
import { io } from 'socket.io-client';
import AgoraRTC, { IAgoraRTCClient, ICameraVideoTrack, IMicrophoneAudioTrack, IAgoraRTCRemoteUser } from 'agora-rtc-sdk-ng';

import VideoLobby from '../components/VideoLobby';
import { ArrowLeft, Lock, MessageCircle, Mic, MicOff, Video, VideoOff, PhoneOff, Send, X, RotateCcw, Camera, AlertTriangle, User, Hourglass } from 'lucide-react';
import StockPhoto, { PEXELS } from '../components/StockPhoto';

type Props = { appointmentId: string; doctorName?: string; patientName?: string; onClose: () => void };

/** Patients pass through the waiting room first; doctors go straight into the call. */
export default function VideoCallPage(props: Props) {
  const { user } = useAuth();
  const [inCall, setInCall] = useState(user?.role !== 'patient');
  if (!inCall) return <VideoLobby appointmentId={props.appointmentId} doctorName={props.doctorName} onJoin={() => setInCall(true)} onClose={props.onClose} />;
  return <VideoCallInner {...props} />;
}

function VideoCallInner({ appointmentId, doctorName, patientName, onClose }: {
  appointmentId: string;
  doctorName?: string;
  patientName?: string;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [status, setStatus]   = useState<'connecting'|'waiting'|'connected'|'error'>('connecting');
  const [error, setError]     = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [remoteUsers, setRemoteUsers] = useState<IAgoraRTCRemoteUser[]>([]);

  const localVideoRef  = useRef<HTMLDivElement>(null);
  const remoteVideoRef = useRef<HTMLDivElement>(null);
  const clientRef      = useRef<IAgoraRTCClient | null>(null);
  const localAudioRef  = useRef<IMicrophoneAudioTrack | null>(null);
  const localVideoTrackRef = useRef<ICameraVideoTrack | null>(null);
  const socketRef      = useRef<any>(null);
  const chatEndRef     = useRef<HTMLDivElement>(null);

  const channelName = `deemona_${appointmentId.replace(/-/g, '').slice(0, 20)}`;

  useEffect(() => {
    // Setup socket for chat
    const token = TokenStorage.get('access_token');
    const s = io('https://doctors.deemona.com', {
      auth: socketAuth(), path: '/api/socket.io', transports: ['polling'],
    });
    socketRef.current = s;
    s.on('message_history', (msgs: any[]) => setMessages(msgs));
    s.on('new_message', (msg: any) => setMessages(prev => [...prev, msg]));
    s.on('connect', () => {
      s.emit('join_room', { appointmentId });
      // Lets a waiting patient know the doctor is in (and records when the consultation started).
      if (user?.role === 'doctor') s.emit('join_video_room', { roomId: appointmentId, sessionId: 'agora', userId: user.id });
    });

    startCall();

    return () => {
      cleanup();
      s.disconnect();
    };
  }, []);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const cleanup = async () => {
    localAudioRef.current?.close();
    localVideoTrackRef.current?.close();
    if (clientRef.current) {
      await clientRef.current.leave().catch(() => {});
      clientRef.current.removeAllListeners();
    }
    localAudioRef.current = null;
    localVideoTrackRef.current = null;
    clientRef.current = null;
  };

  const startCall = async () => {
    setStatus('connecting'); setError('');
    await cleanup();
    try {
      const { data } = await api.post('/agora/token', { channel_name: channelName });
      const { token, app_id, uid } = data.data;

      // Create Agora client
      const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      clientRef.current = client;

      // Handle remote users
      client.on('user-published', async (remoteUser, mediaType) => {
        await client.subscribe(remoteUser, mediaType);
        console.log('[Agora] Subscribed to', remoteUser.uid, mediaType);

        if (mediaType === 'video') {
          setRemoteUsers(prev => {
            const exists = prev.find(u => u.uid === remoteUser.uid);
            return exists ? prev.map(u => u.uid === remoteUser.uid ? remoteUser : u) : [...prev, remoteUser];
          });
          setTimeout(() => {
            if (remoteVideoRef.current && remoteUser.videoTrack) {
              remoteUser.videoTrack.play(remoteVideoRef.current);
              setStatus('connected');
            }
          }, 100);
        }
        if (mediaType === 'audio') {
          remoteUser.audioTrack?.play();
        }
      });

      client.on('user-unpublished', (remoteUser, mediaType) => {
        if (mediaType === 'video') {
          setRemoteUsers(prev => prev.filter(u => u.uid !== remoteUser.uid));
        }
      });

      client.on('user-left', (remoteUser) => {
        setRemoteUsers(prev => prev.filter(u => u.uid !== remoteUser.uid));
        setStatus('waiting');
      });

      // Join channel
      await client.join(app_id, channelName, token, uid);
      console.log('[Agora] Joined channel:', channelName);

      // Create and publish local tracks
      const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
      localAudioRef.current = audioTrack;
      localVideoTrackRef.current = videoTrack;

      if (localVideoRef.current) {
        videoTrack.play(localVideoRef.current);
      }

      await client.publish([audioTrack, videoTrack]);
      console.log('[Agora] Published local tracks');

      setStatus(client.remoteUsers.length > 0 ? 'connected' : 'waiting');
    } catch (err: any) {
      console.error('[Agora] Error:', err);
      if (err.message?.includes('PERMISSION') || err.name === 'NotAllowedError') {
        setError('PERMISSION_DENIED');
      } else {
        setError(err.message || 'Failed to start video call');
      }
      setStatus('error');
    }
  };

  const sendChat = () => {
    if (!chatInput.trim() || !socketRef.current) return;
    socketRef.current.emit('send_message', { appointmentId, message: chatInput.trim() });
    setChatInput('');
  };

  const toggleMute = async () => {
    if (localAudioRef.current) {
      await localAudioRef.current.setEnabled(isMuted);
      setIsMuted(!isMuted);
    }
  };

  const toggleVideo = async () => {
    if (localVideoTrackRef.current) {
      await localVideoTrackRef.current.setEnabled(isVideoOff);
      setIsVideoOff(!isVideoOff);
    }
  };

  const handleClose = async () => {
    await cleanup();
    setTimeout(onClose, 100);
  };

  const otherName = user?.role === 'doctor' ? (patientName || 'Patient') : (doctorName || 'Doctor');
  const initials = otherName.replace(/^Dr\.?\s*/i, '').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const statusText = status==='connecting' ? 'Connecting...' : status==='waiting' ? `Waiting for ${otherName}...` : status==='connected' ? `with ${otherName}` : 'Connection failed';

  return (
    <div className="vc-page">
      <style>{CSS}</style>
      {/* Header */}
      <header className="vc-top">
        <button className="vc-icon" onClick={handleClose} aria-label="Leave call"><ArrowLeft size={18} /></button>
        <div className="vc-ava">{initials}</div>
        <div className="vc-title">
          <b>Video Consultation</b>
          <small><i className={status} /> {statusText}</small>
        </div>
        <span className="vc-secure"><Lock size={12} /> Secure · Agora</span>
      </header>

      <div className="vc-main">
        {/* Video area */}
        <div className="vc-stage">
          {/* Remote video */}
          <div ref={remoteVideoRef} className="vc-remote" />

          {/* Local video PiP */}
          <div className="vc-pip">
            <div ref={localVideoRef} className="vc-local" />
            {isVideoOff && <div className="vc-pip-off"><User size={26} /></div>}
            <span className="vc-pip-tag">You{isMuted && <MicOff size={11} />}</span>
          </div>

          {/* Status overlays */}
          {(status==='connecting' || status==='waiting') && (
            <div className="vc-overlay">
              <StockPhoto src={PEXELS.onlineDoctor} w={1400} alt="" className="vc-overlay-bg" />
              <div className="vc-overlay-in">
                <div className="vc-pulse"><span>{status==='waiting' ? <Hourglass size={30} /> : <Video size={30} />}</span></div>
                <b>{status==='waiting' ? `Waiting for ${otherName} to join...` : 'Connecting...'}</b>
                <small>{status==='waiting' ? 'Stay on this screen — the call starts as soon as they join.' : 'Setting up a secure video connection.'}</small>
                <div className="vc-dots">{[0,1,2].map(i => <i key={i} style={{ animationDelay: `${i*0.2}s` }} />)}</div>
              </div>
            </div>
          )}

          {status==='error' && (
            <div className="vc-overlay err">
              <div className="vc-overlay-in">
                {error === 'PERMISSION_DENIED' ? (
                  <>
                    <div className="vc-err-ico"><Camera size={30} /></div>
                    <b>Camera & Microphone Access Required</b>
                    <ol className="vc-steps">
                      <li>Click <Lock size={12} /> in address bar</li>
                      <li>Set Camera and Microphone to Allow</li>
                      <li>Click Retry</li>
                    </ol>
                  </>
                ) : (
                  <>
                    <div className="vc-err-ico"><AlertTriangle size={30} /></div>
                    <b>Could not connect</b>
                    <small>{error}</small>
                  </>
                )}
                <div className="vc-err-actions">
                  <button className="vc-btn-primary" onClick={startCall}><RotateCcw size={16} /> Retry</button>
                  <button className="vc-btn-ghost" onClick={handleClose}>Leave</button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chat sidebar */}
        {showChat && (
          <aside className="vc-chat">
            <div className="vc-chat-head">
              <b><MessageCircle size={16} /> Chat</b>
              <button onClick={() => setShowChat(false)} aria-label="Close chat"><X size={16} /></button>
            </div>
            <div className="vc-msgs">
              {messages.length === 0 && <div className="vc-nomsg">No messages yet</div>}
              {messages.map((m: any) => {
                const own = m.sender_id === user?.id;
                return (
                  <div key={m.id} className={`vc-msg ${own ? 'own' : ''}`}>
                    <small>{m.sender_name}</small>
                    <div>{m.message}</div>
                  </div>
                );
              })}
              <div ref={chatEndRef}/>
            </div>
            <div className="vc-send">
              <input value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key==='Enter' && sendChat()} placeholder="Type a message..." />
              <button onClick={sendChat} aria-label="Send"><Send size={16} /></button>
            </div>
          </aside>
        )}
      </div>

      {/* Controls */}
      <footer className="vc-controls">
        <button onClick={() => setShowChat(s => !s)} className={`vc-ctl ${showChat ? 'on' : ''}`} aria-label="Chat"><MessageCircle size={20} /><span>Chat</span></button>
        <button onClick={toggleMute} className={`vc-ctl ${isMuted ? 'off' : ''}`} aria-label={isMuted ? 'Unmute' : 'Mute'}>{isMuted ? <MicOff size={20} /> : <Mic size={20} />}<span>{isMuted ? 'Unmute' : 'Mute'}</span></button>
        <button onClick={toggleVideo} className={`vc-ctl ${isVideoOff ? 'off' : ''}`} aria-label={isVideoOff ? 'Start video' : 'Stop video'}>{isVideoOff ? <VideoOff size={20} /> : <Video size={20} />}<span>{isVideoOff ? 'Start video' : 'Stop video'}</span></button>
        <button onClick={handleClose} className="vc-ctl end" aria-label="End call"><PhoneOff size={22} /><span>End</span></button>
      </footer>
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,sans-serif';
const CSS = `
.vc-page{display:flex;flex-direction:column;height:100vh;height:100dvh;background:#0B0820;color:#fff;font-family:${F}}
.vc-page *{box-sizing:border-box}
.vc-top{display:flex;align-items:center;gap:12px;padding:12px clamp(12px,2.5vw,26px);background:linear-gradient(100deg,#1B1446,#2E1F72);border-bottom:1px solid rgba(255,255,255,.08);flex-shrink:0}
.vc-icon{width:38px;height:38px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fff;display:grid;place-items:center;cursor:pointer;flex-shrink:0}
.vc-icon:hover{background:rgba(255,255,255,.15)}
.vc-ava{width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#A78BFA,#6366F1);display:grid;place-items:center;font-weight:800;font-size:14px;flex-shrink:0}
.vc-title{flex:1;min-width:0}
.vc-title b{display:block;font-size:15px}
.vc-title small{display:flex;align-items:center;gap:6px;font-size:12px;color:#C4B5FD;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vc-title i{width:8px;height:8px;border-radius:50%;background:#F59E0B;flex-shrink:0}
.vc-title i.connected{background:#22C55E;box-shadow:0 0 8px #22C55E}.vc-title i.error{background:#EF4444}
.vc-secure{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;color:#DDD6FE;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);padding:5px 10px;border-radius:999px;flex-shrink:0}
.vc-main{flex:1;display:flex;gap:14px;padding:14px;min-height:0;overflow:hidden;background:radial-gradient(ellipse at 50% 35%,#2A1D66,#0B0820 70%);position:relative}
.vc-stage{flex:1;min-width:0;position:relative;border-radius:24px;overflow:hidden;background:#0E0A26;border:1px solid rgba(255,255,255,.08);box-shadow:0 24px 60px rgba(0,0,0,.5)}
.vc-remote{width:100%;height:100%;background:#0E0A26}
.vc-pip{position:absolute;bottom:16px;right:16px;width:180px;height:128px;border-radius:18px;overflow:hidden;border:2px solid rgba(196,181,253,.7);background:#1F1A3D;z-index:5;box-shadow:0 14px 34px rgba(0,0,0,.55)}
.vc-local{width:100%;height:100%}
.vc-pip-off{position:absolute;inset:0;background:linear-gradient(135deg,#2E1F72,#1B1446);display:grid;place-items:center;color:#C4B5FD}
.vc-pip-tag{position:absolute;left:8px;bottom:7px;display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;background:rgba(11,8,32,.65);padding:3px 8px;border-radius:999px;z-index:6}
.vc-overlay{position:absolute;inset:0;z-index:4;display:grid;place-items:center;padding:24px;background:rgba(11,8,32,.6)}
.vc-overlay.err{background:rgba(11,8,32,.94)}
.vc-overlay-bg{position:absolute!important;inset:0;filter:blur(3px) brightness(.45);transform:scale(1.05)}
.vc-overlay-bg+.vc-overlay-in{position:relative}
.vc-overlay:not(.err):after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(27,20,70,.55),rgba(11,8,32,.85))}
.vc-overlay-in{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;max-width:440px}
.vc-overlay-in b{font-size:19px;font-weight:800}
.vc-overlay-in small{font-size:13.5px;color:#C4B5FD;line-height:1.5}
.vc-pulse{width:96px;height:96px;border-radius:50%;display:grid;place-items:center;background:rgba(167,139,250,.15);animation:vcp 2s infinite;margin-bottom:6px}
.vc-pulse span{width:68px;height:68px;border-radius:50%;background:linear-gradient(135deg,#8B5CF6,#6366F1);display:grid;place-items:center;box-shadow:0 10px 30px rgba(139,92,246,.5)}
@keyframes vcp{0%{box-shadow:0 0 0 0 rgba(167,139,250,.45)}70%{box-shadow:0 0 0 22px rgba(167,139,250,0)}100%{box-shadow:0 0 0 0 rgba(167,139,250,0)}}
.vc-dots{display:flex;gap:6px;margin-top:4px}
.vc-dots i{width:8px;height:8px;border-radius:50%;background:#A78BFA;animation:vcd 1.2s ease-in-out infinite}
@keyframes vcd{0%,60%,100%{opacity:.3;transform:scale(1)}30%{opacity:1;transform:scale(1.35)}}
.vc-err-ico{width:70px;height:70px;border-radius:22px;background:rgba(239,68,68,.15);color:#FCA5A5;display:grid;place-items:center;margin-bottom:4px}
.vc-steps{margin:6px 0 0;padding:14px 18px 14px 36px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);border-radius:14px;text-align:left;font-size:13.5px;color:#DDD6FE;line-height:2}
.vc-err-actions{display:flex;gap:10px;margin-top:10px}
.vc-btn-primary,.vc-btn-ghost{display:inline-flex;align-items:center;gap:7px;font:800 14px ${F};padding:11px 20px;border-radius:12px;cursor:pointer}
.vc-btn-primary{border:0;background:linear-gradient(120deg,#8B5CF6,#6366F1);color:#fff;box-shadow:0 8px 20px rgba(139,92,246,.4)}
.vc-btn-ghost{border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff}
.vc-chat{width:320px;flex-shrink:0;display:flex;flex-direction:column;background:rgba(27,20,70,.92);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.1);border-radius:22px;overflow:hidden;box-shadow:0 20px 44px rgba(0,0,0,.45)}
.vc-chat-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid rgba(255,255,255,.08)}
.vc-chat-head b{display:flex;align-items:center;gap:7px;font-size:14.5px}
.vc-chat-head button{width:30px;height:30px;border-radius:9px;border:0;background:rgba(255,255,255,.08);color:#DDD6FE;display:grid;place-items:center;cursor:pointer}
.vc-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.vc-nomsg{text-align:center;color:rgba(255,255,255,.35);font-size:12.5px;margin-top:20px}
.vc-msg{display:flex;flex-direction:column;align-items:flex-start}
.vc-msg.own{align-items:flex-end}
.vc-msg small{font-size:10.5px;color:rgba(255,255,255,.45);margin-bottom:3px}
.vc-msg div{padding:8px 12px;border-radius:14px 14px 14px 4px;background:rgba(255,255,255,.12);font-size:13.5px;max-width:230px;word-break:break-word;line-height:1.4}
.vc-msg.own div{border-radius:14px 14px 4px 14px;background:linear-gradient(120deg,#8B5CF6,#6366F1)}
.vc-send{display:flex;gap:8px;padding:12px;border-top:1px solid rgba(255,255,255,.08)}
.vc-send input{flex:1;min-width:0;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#fff;font:13.5px ${F};outline:none}
.vc-send input::placeholder{color:rgba(255,255,255,.4)}
.vc-send input:focus{border-color:#A78BFA}
.vc-send button{width:40px;height:40px;border-radius:12px;border:0;background:linear-gradient(120deg,#8B5CF6,#6366F1);color:#fff;display:grid;place-items:center;cursor:pointer;flex-shrink:0}
.vc-controls{display:flex;align-items:center;justify-content:center;gap:14px;padding:14px 16px 16px;background:#120E2E;border-top:1px solid rgba(255,255,255,.08);flex-shrink:0}
.vc-ctl{display:flex;flex-direction:column;align-items:center;gap:5px;border:0;background:none;color:#DDD6FE;cursor:pointer;font:700 11px ${F}}
.vc-ctl>svg{width:52px;height:52px;padding:15px;border-radius:50%;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);color:#fff;transition:transform .15s,background .15s;box-sizing:border-box}
.vc-ctl:hover>svg{transform:translateY(-2px);background:rgba(255,255,255,.18)}
.vc-ctl.on>svg{background:linear-gradient(135deg,#8B5CF6,#6366F1);border-color:transparent}
.vc-ctl.off>svg{background:#EF4444;border-color:transparent}
.vc-ctl.end>svg{width:60px;height:60px;padding:18px;background:linear-gradient(145deg,#FF6675,#D9274C);border-color:transparent;box-shadow:0 8px 24px rgba(224,45,80,.45)}
@media(max-width:768px){.vc-page{position:fixed;inset:0;z-index:1050;height:auto}}
@media(max-width:700px){.vc-secure{display:none}.vc-main{padding:8px}.vc-stage{border-radius:18px}.vc-chat{position:absolute;left:10px;right:10px;bottom:10px;width:auto;height:55%;z-index:8}.vc-pip{width:112px;height:150px;bottom:12px;right:12px;border-radius:14px}.vc-controls{gap:10px;padding:10px 10px 14px}.vc-ctl span{display:none}.vc-ctl>svg{width:50px;height:50px}.vc-ctl.end>svg{width:56px;height:56px;padding:16px}}
`;
