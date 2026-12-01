import { useState, useEffect, useRef } from 'react';
import { ReplyDraft } from './doctor/Assist';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '../store';
import { TokenStorage, api, socketAuth } from '../api';

const SOCKET_URL = 'https://doctors.deemona.com';

interface Message {
  id: string;
  appointment_id: string;
  sender_id: string;
  sender_name: string;
  message: string;
  message_type: string;
  file_key?: string;
  file_name?: string;
  role: string;
  created_at: string;
}

export default function ChatPage({ appointmentId, doctorName, onClose }: {
  appointmentId: string;
  doctorName?: string;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [connected, setConnected] = useState(false);
  const [typing, setTyping] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimeout = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const token = TokenStorage.get('access_token');
    if (!token) return;

    const s = io(SOCKET_URL, {
      auth: socketAuth(),
      path: '/api/socket.io', transports: ['polling'],
    });

    s.on('connect', () => {
      setConnected(true);
      setError('');
      s.emit('join_room', { appointmentId });
    });

    s.on('connect_error', (err) => {
      setError('Connection failed. Please refresh.');
      setConnected(false);
    });

    s.on('message_history', (msgs: Message[]) => {
      setMessages(msgs);
    });

    s.on('new_message', (msg: Message) => {
      setMessages(prev => [...prev, msg]);
    });

    s.on('user_typing', ({ role, isTyping }: { role: string; isTyping: boolean }) => {
      if (role !== user?.role) setOtherTyping(isTyping);
    });

    s.on('error', ({ message }: { message: string }) => {
      setError(message);
    });

    s.on('disconnect', () => {
      setConnected(false);
    });

    setSocket(s);
    return () => { s.disconnect(); };
  }, [appointmentId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, otherTyping]);

  const uploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !socket) return;
    e.target.value = '';

    const maxSize = file.type.startsWith('video/') ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxSize) {
      alert(file.type.startsWith('video/') ? 'Video must be under 50MB' : 'Image must be under 10MB');
      return;
    }

    setUploading(true);
    try {
      const { data: urlData } = await api.post('/chat/upload-url', {
        appointment_id: appointmentId,
        file_name: file.name,
        content_type: file.type,
      });

      await fetch(urlData.data.upload_url, {
        method: 'PUT', body: file, headers: { 'Content-Type': file.type },
      });

      socket.emit('send_media', {
        appointmentId,
        file_key: urlData.data.key,
        file_name: file.name,
        media_type: urlData.data.type,
      });
    } catch (err) {
      alert('Upload failed. Please try again.');
    } finally { setUploading(false); }
  };

  const sendMessage = () => {
    if (!input.trim() || !socket || !connected) return;
    socket.emit('send_message', { appointmentId, message: input.trim() });
    setInput('');
    // Stop typing indicator
    socket.emit('typing', { appointmentId, isTyping: false });
  };

  const handleInputChange = (val: string) => {
    setInput(val);
    if (!socket || !connected) return;
    if (!typing) {
      setTyping(true);
      socket.emit('typing', { appointmentId, isTyping: true });
    }
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      setTyping(false);
      socket.emit('typing', { appointmentId, isTyping: false });
    }, 1500);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatTime = (ts: string) => {
    return new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  const isOwn = (msg: Message) => msg.sender_id === user?.id;

  return (
    <div className="consult-chat-shell">
      <header className="consult-chat-top">
        <button className="consult-back" onClick={onClose} aria-label="Close consultation chat">←</button>
        <div className="consult-doctor-avatar">{doctorName ? doctorName.split(' ').map(w => w[0]).slice(0,2).join('') : 'DR'}</div>
        <div className="consult-doctor-meta"><strong>{doctorName || 'Consultation chat'}</strong><span><i className={connected ? 'connected' : ''} />{connected ? 'Secure connection established' : 'Connecting to consultation…'}</span></div>
        <div className="consult-chat-top-right"><span className="consult-encrypted">🔒 Private &amp; secure</span><span className={`consult-connection ${connected ? 'online' : ''}`}>{connected ? 'LIVE' : 'CONNECTING'}</span></div>
      </header>

      {error && <div className="consult-error">⚠ {error}</div>}

      <main className="consult-chat-main">
        <div className="consult-chat-context">
          <div className="consult-context-icon">✦</div>
          <div><b>Your private consultation</b><span>{user?.role === 'doctor' ? 'Answer questions, share advice and exchange files with your patient.' : 'Share updates, ask follow-up questions and exchange files with your care provider.'}</span></div>
        </div>

        <section className="consult-message-stream">
          {messages.length === 0 && connected && <div className="consult-empty"><div>✧</div><h3>Your conversation starts here</h3><p>{user?.role === 'doctor' ? 'Send a message to your patient.' : 'Send a message to your doctor.'} You can also attach a relevant image or video.</p><span>🔒 Only participants in this consultation can access this chat.</span></div>}
          {messages.map(msg => {
            const own = isOwn(msg);
            return (
              <div key={msg.id} className={`consult-message-row ${own ? 'mine' : 'theirs'}`}>
                {!own && <div className="consult-sender-avatar">{msg.sender_name?.split(' ').map((w: string) => w[0]).slice(0,2).join('') || 'DR'}</div>}
                <div className="consult-message-stack">
                  {!own && <div className="consult-sender-name">{msg.sender_name || doctorName || 'Care provider'}</div>}
                  <div className={`consult-message-bubble ${own ? 'mine-bubble' : 'theirs-bubble'}`}>{msg.message_type && msg.message_type !== 'text' && !msg.message ? `📎 ${msg.file_name || 'Attachment'}` : msg.message}</div>
                  <time className="consult-message-time">{formatTime(msg.created_at)}{own ? ' · You' : ''}</time>
                </div>
              </div>
            );
          })}
          {otherTyping && <div className="consult-message-row theirs"><div className="consult-sender-avatar">DR</div><div className="consult-message-stack"><div className="consult-sender-name">{doctorName || 'Doctor'} is typing</div><div className="consult-typing"><i /><i /><i /></div></div></div>}
          <div ref={bottomRef} />
        </section>
      </main>

      <footer className="consult-composer-area">
        {user?.role === 'doctor' && <ReplyDraft appointmentId={appointmentId} onDraft={t => setInput(t)} />}
        <div className="consult-composer">
          <textarea value={input} onChange={e => handleInputChange(e.target.value)} onKeyDown={handleKeyDown}
            placeholder={connected ? (user?.role === 'doctor' ? 'Write a message to your patient…' : 'Write a message to your doctor…') : 'Waiting for secure connection…'} rows={Math.min(5, Math.max(1, Math.ceil(input.length / 90)))} disabled={!connected} />
          <input ref={fileInputRef} type="file" className="consult-hidden-file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" onChange={uploadMedia}/>
          <button className="consult-attach" onClick={() => fileInputRef.current?.click()} disabled={uploading || !connected} title="Attach image or video">{uploading ? '◌' : '＋'}</button>
          <button className="consult-send" onClick={sendMessage} disabled={!input.trim() || !connected} aria-label="Send message">↑</button>
        </div>
        <div className="consult-composer-foot"><span>Enter to send <b>·</b> Shift + Enter for a new line</span><span>🔒 Private medical conversation</span></div>
      </footer>
      <style>{`
        .consult-chat-shell{height:100%;min-height:480px;display:flex;flex-direction:column;background:#f5f3fc;color:#171d49;font-family:Inter,ui-sans-serif,system-ui,-apple-system,sans-serif;overflow:hidden}
        .consult-chat-top{height:82px;flex-shrink:0;background:#111943;color:#fff;display:flex;align-items:center;gap:13px;padding:0 clamp(14px,3vw,32px);box-shadow:0 8px 26px #11194322;z-index:1}.consult-back{width:36px;height:36px;border:1px solid #ffffff28;background:#ffffff10;color:#fff;border-radius:11px;font-size:20px;cursor:pointer}.consult-doctor-avatar{width:43px;height:43px;border-radius:15px;display:grid;place-items:center;background:linear-gradient(135deg,#a14bfa,#3266f5);font-size:13px;font-weight:800;box-shadow:0 6px 18px #703de955}.consult-doctor-meta{flex:1;min-width:0}.consult-doctor-meta strong{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.consult-doctor-meta span{display:block;color:#c2c9ec;font-size:10px;margin-top:5px}.consult-doctor-meta span i{display:inline-block;width:6px;height:6px;border-radius:50%;background:#e3b85a;margin-right:7px}.consult-doctor-meta span i.connected{background:#42d4a5;box-shadow:0 0 0 4px #42d4a522}.consult-chat-top-right{display:flex;align-items:center;gap:12px}.consult-encrypted{font-size:10px;color:#c4c9e9}.consult-connection{font-size:8px;font-weight:850;letter-spacing:1px;padding:7px 10px;border:1px solid #74643c;border-radius:20px;color:#f1d18a;background:#66502433}.consult-connection.online{color:#77e5c2;border-color:#398d78;background:#1c685b55}
        .consult-error{padding:10px 18px;background:#fff0f2;color:#b52e51;border-bottom:1px solid #ffd3dc;font-size:12px;text-align:center}.consult-chat-main{flex:1;min-height:0;display:flex;flex-direction:column;max-width:1100px;width:100%;margin:0 auto;padding:22px clamp(14px,4vw,48px) 0;box-sizing:border-box}.consult-chat-context{display:flex;align-items:center;gap:12px;padding:14px 17px;background:linear-gradient(110deg,#eee9ff,#f4f2ff 65%,#edf1ff);border:1px solid #e2dcf7;border-radius:16px;margin-bottom:22px}.consult-context-icon{width:37px;height:37px;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,#8c43ee,#3e66f2);color:#fff;font-size:19px}.consult-chat-context b{display:block;font-size:12px}.consult-chat-context span{display:block;font-size:10px;color:#777b9e;margin-top:4px;line-height:1.5}.consult-message-stream{flex:1;min-height:0;overflow-y:auto;padding:8px 4px 22px;display:flex;flex-direction:column;gap:18px}.consult-message-row{display:flex;gap:10px;align-items:flex-end}.consult-message-row.mine{justify-content:flex-end}.consult-sender-avatar{width:30px;height:30px;flex-shrink:0;border-radius:11px;background:#e9e2ff;color:#6843bd;display:grid;place-items:center;font-size:10px;font-weight:800}.consult-message-stack{max-width:min(72%,620px);display:flex;flex-direction:column}.consult-sender-name{font-size:10px;color:#77799b;margin:0 0 6px 4px}.consult-message-bubble{padding:12px 16px;font-size:13px;line-height:1.65;box-shadow:0 5px 18px #29205c0a;overflow-wrap:anywhere}.theirs-bubble{background:#fff;border:1px solid #e9e5f4;color:#25294f;border-radius:4px 16px 16px 16px}.mine-bubble{background:linear-gradient(120deg,#743de8,#315ff2);color:#fff;border-radius:16px 4px 16px 16px;box-shadow:0 8px 20px #6049d52b}.consult-message-time{font-size:9px;color:#9997b0;margin:6px 4px 0}.mine .consult-message-time{text-align:right}.consult-empty{margin:auto;text-align:center;max-width:360px;padding:35px 20px}.consult-empty>div{margin:auto;width:56px;height:56px;border-radius:18px;background:linear-gradient(135deg,#8d42f0,#3864f2);display:grid;place-items:center;color:#fff;font-size:27px;box-shadow:0 8px 24px #7046d533}.consult-empty h3{font-size:17px;margin:17px 0 7px}.consult-empty p{font-size:12px;line-height:1.7;color:#777b9e;margin:0 0 14px}.consult-empty span{font-size:10px;color:#8d80b6}.consult-typing{display:flex;gap:5px;align-items:center;padding:14px 16px;background:#fff;border:1px solid #e9e5f4;border-radius:4px 16px 16px 16px}.consult-typing i{width:6px;height:6px;border-radius:50%;background:#8b6bd8;animation:consultPulse 1s infinite}.consult-typing i:nth-child(2){animation-delay:.15s}.consult-typing i:nth-child(3){animation-delay:.3s}
        .consult-composer-area{flex-shrink:0;padding:15px clamp(14px,4vw,48px) 14px;background:#fcfbff;border-top:1px solid #e9e5f4}.consult-composer{max-width:1100px;margin:auto;display:flex;align-items:flex-end;gap:9px;padding:8px;border:1px solid #ded9f1;border-radius:17px;background:#fff;box-shadow:0 5px 20px #30236d0b}.consult-composer:focus-within{border-color:#9871ed;box-shadow:0 0 0 3px #8c5cf21a}.consult-composer textarea{flex:1;min-width:0;max-height:110px;resize:none;border:0;outline:0;padding:9px 10px;font:13px/1.5 inherit;color:#22264f;background:transparent}.consult-composer textarea::placeholder{color:#a2a0b8}.consult-hidden-file{display:none}.consult-attach,.consult-send{width:39px;height:39px;flex-shrink:0;border-radius:12px;cursor:pointer;font-size:20px}.consult-attach{border:1px solid #e7e2f4;background:#f7f4ff;color:#7653c3}.consult-attach:disabled{opacity:.4;cursor:not-allowed}.consult-send{border:0;background:linear-gradient(135deg,#873cf1,#315ef5);color:#fff;font-size:23px;box-shadow:0 5px 13px #6549d533}.consult-send:disabled{opacity:.35;cursor:not-allowed;box-shadow:none}.consult-composer-foot{max-width:1100px;margin:8px auto 0;display:flex;justify-content:space-between;gap:10px;color:#a09db5;font-size:9px}.consult-composer-foot b{padding:0 4px;color:#c4bfda}@keyframes consultPulse{0%,100%{opacity:.35;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}@media(max-width:600px){.consult-chat-top{height:70px}.consult-encrypted{display:none}.consult-chat-main{padding:13px 12px 0}.consult-chat-context{padding:11px;margin-bottom:14px}.consult-message-stack{max-width:86%}.consult-composer-foot span:last-child{display:none}}
      `}</style>
    </div>
  );
}
