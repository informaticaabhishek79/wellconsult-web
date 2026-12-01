import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, MapPin, Bell, ChevronDown, BadgeCheck, Star, Check, Stethoscope, Pill, Leaf, FlaskConical, Sprout, Flower2, Cross, Mic } from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../store';
import { useLang } from '../../i18n';

/* ─────────────────────────────────────────────────────────────────────────
   Deemona Care design system — one set of tokens and building blocks shared by
   the patient home, doctor discovery, doctor profile and booking pages.
   Every class is prefixed "cx-" so it never collides with page styles.
   ───────────────────────────────────────────────────────────────────────── */
export const CARE_CSS = `
.cx{--cx-ink:#141B3D;--cx-ink2:#3F4766;--cx-muted:#6E7491;--cx-line:#E7E9F3;--cx-soft:#F5F6FB;--cx-bg:#F7F8FC;
  --cx-pri:#5B3BEA;--cx-pri2:#4F46E5;--cx-pri-soft:#EFEBFF;--cx-grad:linear-gradient(120deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);
  --cx-ok:#0E9F6E;--cx-ok-soft:#E7F8F0;--cx-warn:#D97706;--cx-warn-soft:#FFF4E0;--cx-bad:#E11D48;--cx-bad-soft:#FFE9EE;--cx-sky:#E8F1FF;
  --cx-r:18px;--cx-shadow:0 10px 30px rgba(28,32,80,.06);
  font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;color:var(--cx-ink);background:var(--cx-bg);min-height:100vh}
.cx *{box-sizing:border-box}
.cx button{font-family:inherit}
.cx-wrap{max-width:1280px;margin:0 auto;padding:22px clamp(14px,2.6vw,32px) 56px}
.cx-card{background:#fff;border:1px solid var(--cx-line);border-radius:var(--cx-r);box-shadow:var(--cx-shadow);min-width:0}
.cx-pad{padding:20px}
.cx-h1{font-size:clamp(24px,2.6vw,32px);font-weight:850;letter-spacing:-.035em;margin:0;line-height:1.15}
.cx-h2{font-size:18px;font-weight:800;letter-spacing:-.02em;margin:0}
.cx-sub{font-size:13.5px;color:var(--cx-muted);margin:3px 0 0}
.cx-kicker{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--cx-pri)}
.cx-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
.cx-link{background:none;border:0;padding:4px 0;color:var(--cx-pri);font-weight:750;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
.cx-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:12px;border:1.5px solid var(--cx-line);background:#fff;color:var(--cx-ink);font-size:14px;font-weight:750;cursor:pointer;white-space:nowrap;transition:transform .12s,box-shadow .12s,background .12s;text-decoration:none}
.cx-btn:hover:not(:disabled){transform:translateY(-1px)}
.cx-btn:disabled{opacity:.5;cursor:not-allowed}
.cx-btn.pri{background:var(--cx-grad);color:#fff;border-color:transparent;box-shadow:0 10px 22px rgba(91,59,234,.26)}
.cx-btn.soft{background:var(--cx-pri-soft);color:var(--cx-pri);border-color:transparent}
.cx-btn.white{background:#fff;color:var(--cx-pri);border-color:transparent;box-shadow:0 10px 24px rgba(20,14,70,.18)}
.cx-btn.danger{color:var(--cx-bad);border-color:#F8C9D4}
.cx-btn.ok{background:var(--cx-ok);color:#fff;border-color:transparent}
.cx-btn.sm{padding:8px 13px;font-size:12.5px;border-radius:10px}
.cx-btn.lg{padding:14px 22px;font-size:15px;border-radius:14px}
.cx-btn.block{width:100%}
.cx-chip{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:700;background:var(--cx-soft);color:var(--cx-ink2);white-space:nowrap}
.cx-chip.pri{background:var(--cx-pri-soft);color:var(--cx-pri)}
.cx-chip.ok{background:var(--cx-ok-soft);color:var(--cx-ok)}
.cx-chip.warn{background:var(--cx-warn-soft);color:var(--cx-warn)}
.cx-chip.bad{background:var(--cx-bad-soft);color:var(--cx-bad)}
.cx-chip.line{background:#fff;border:1px solid #CFC4FF;color:var(--cx-pri)}
.cx-verified{display:inline-flex;align-items:center;gap:4px;color:var(--cx-ok);background:var(--cx-ok-soft);border-radius:999px;padding:4px 9px;font-size:11px;font-weight:800;white-space:nowrap}
.cx-input{width:100%;padding:11px 13px;border-radius:12px;border:1.5px solid var(--cx-line);background:#fff;font-size:14px;color:var(--cx-ink);outline:none;font-family:inherit}
.cx-input:focus{border-color:#A996FF;box-shadow:0 0 0 4px rgba(91,59,234,.1)}
.cx-label{display:block;font-size:12px;font-weight:750;color:var(--cx-ink2);margin-bottom:6px}
.cx-empty{text-align:center;padding:30px 16px;color:var(--cx-muted);font-size:13.5px}
.cx-stars{display:inline-flex;gap:1px;color:#F5A524}
.cx-skel{background:linear-gradient(90deg,#EEF0F7 25%,#F7F8FC 37%,#EEF0F7 63%);background-size:400% 100%;animation:cxsk 1.3s ease infinite;border-radius:12px}
@keyframes cxsk{0%{background-position:100% 50%}100%{background-position:0 50%}}

/* top navigation */
.cx-top{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:12px;padding:12px clamp(14px,2.6vw,32px);background:rgba(255,255,255,.9);backdrop-filter:blur(14px);border-bottom:1px solid var(--cx-line)}
.cx-top-greet{min-width:0;flex-shrink:0;margin-right:6px}
.cx-top-greet small{display:block;font-size:12.5px;color:var(--cx-muted)}
.cx-top-greet b{display:block;font-size:20px;font-weight:850;letter-spacing:-.03em;white-space:nowrap}
.cx-search{flex:1;min-width:0;max-width:640px;margin-left:auto;display:flex;align-items:center;background:var(--cx-soft);border:1.5px solid transparent;border-radius:14px;padding:4px;gap:4px}
.cx-search:focus-within{border-color:#B9AAFF;background:#fff;box-shadow:0 0 0 4px rgba(91,59,234,.08)}
.cx-search label{display:flex;align-items:center;gap:7px;padding:0 10px;color:var(--cx-muted);min-width:0}
.cx-search label.q{flex:1.6}
.cx-search .mic{border:0;background:#EFEBFF;color:var(--cx-pri);width:34px;height:34px;border-radius:10px;display:grid;place-items:center;cursor:pointer;flex-shrink:0}.cx-search .mic:hover{background:#E3DCFF}
.cx-search label.loc{flex:1;border-left:1px solid var(--cx-line)}
.cx-search input{border:0;outline:none;background:transparent;font-size:13.5px;color:var(--cx-ink);padding:8px 0;width:100%;min-width:0;font-family:inherit}
.cx-search .go{border:0;border-radius:10px;background:var(--cx-grad);color:#fff;font-weight:750;font-size:13px;padding:9px 16px;cursor:pointer;flex-shrink:0}
.cx-lang{border:1px solid var(--cx-line);background:#fff;border-radius:10px;padding:8px 9px;font-size:12.5px;font-weight:750;color:var(--cx-ink2);cursor:pointer;display:flex;align-items:center;gap:3px}
.cx-ico{position:relative;width:40px;height:40px;border-radius:12px;border:1px solid var(--cx-line);background:#fff;display:grid;place-items:center;cursor:pointer;color:var(--cx-ink2);flex-shrink:0}
.cx-ico:hover{color:var(--cx-pri);border-color:#CFC4FF}
.cx-dot{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--cx-bad);color:#fff;font-size:10.5px;font-weight:800;display:grid;place-items:center;border:2px solid #fff}
.cx-me{display:flex;align-items:center;gap:9px;cursor:pointer;background:none;border:0;padding:0;color:var(--cx-ink)}
.cx-me span{width:38px;height:38px;border-radius:50%;background:var(--cx-grad);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px}
.cx-me b{font-size:13.5px;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cx-pop{position:absolute;right:0;top:48px;width:min(340px,86vw);background:#fff;border:1px solid var(--cx-line);border-radius:16px;box-shadow:0 22px 50px rgba(20,24,70,.18);padding:8px;z-index:40;text-align:left;cursor:default}
.cx-pop-item{padding:10px;border-radius:12px;display:block;width:100%;text-align:left;background:none;border:0;cursor:pointer;color:var(--cx-ink)}
.cx-pop-item:hover{background:var(--cx-soft)}
.cx-pop-item b{display:block;font-size:13px}
.cx-pop-item small{display:block;font-size:12px;color:var(--cx-muted);margin-top:2px;line-height:1.4}
.cx-pop-item.unread b:before{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--cx-pri);margin-right:6px;vertical-align:middle}
@media(max-width:980px){.cx-top-greet{display:none}.cx-me b{display:none}}
@media(max-width:700px){.cx-top{padding:10px 12px;gap:8px;flex-wrap:wrap}.cx-search{order:5;flex-basis:100%;max-width:none}.cx-search label.loc{display:none}.cx-lang{margin-left:auto}.cx-ico{width:36px;height:36px}}
`;

/* ── helpers ─────────────────────────────────────────────────────────────── */
export const SYSTEMS: Record<string, { label: string; sub: string; color: string; tint: string; Icon: any }> = {
  allopathy:   { label: 'Allopathy',    sub: 'Modern medicine',        color: '#2563EB', tint: '#EAF1FF', Icon: Stethoscope },
  homeopathy:  { label: 'Homeopathy',   sub: 'Gentle & holistic',      color: '#7C3AED', tint: '#F3EDFF', Icon: Pill },
  ayurveda:    { label: 'Ayurveda',     sub: 'Natural & preventive',   color: '#0A7B6C', tint: '#E6F6F2', Icon: Leaf },
  unani:       { label: 'Unani',        sub: 'Traditional healing',    color: '#0369A1', tint: '#E4F3FB', Icon: FlaskConical },
  naturopathy: { label: 'Naturopathy',  sub: 'Drug-free wellness',     color: '#15803D', tint: '#EAF8EE', Icon: Sprout },
  yoga:        { label: 'Yoga Therapy', sub: 'Mind, body & wellbeing', color: '#EA580C', tint: '#FFF0E6', Icon: Flower2 },
};
export const systemOf = (id?: string) => SYSTEMS[id || ''] || { label: id || 'Medicine', sub: '', color: '#5B3BEA', tint: '#EFEBFF', Icon: Cross };

export const MODES: Record<string, { label: string; short: string }> = {
  video: { label: 'Video consultation', short: 'Video' },
  phone: { label: 'Audio call',         short: 'Audio' },
  chat:  { label: 'Chat consultation',  short: 'Chat' },
  clinic:{ label: 'In-clinic visit',    short: 'In-person' },
};

export const pad2 = (n: number) => String(n).padStart(2, '0');
/** Today's date in India, as YYYY-MM-DD. */
export const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const addDays = (ymd: string, n: number) => { const d = new Date(`${ymd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** A DATE column as YYYY-MM-DD. The API may send it as a timestamp shifted by the server's time zone, so read it in India time. */
export const ymdOf = (d?: string) => {
  if (!d) return '';
  const s = String(d);
  if (!s.includes('T')) return s.slice(0, 10);
  const t = new Date(s).getTime();
  return Number.isNaN(t) ? s.slice(0, 10) : new Date(t + 330 * 60000).toISOString().slice(0, 10);
};
export const time12 = (t?: string) => {
  if (!t) return '';
  const [h, m] = t.slice(0, 5).split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${pad2(m)} ${h < 12 ? 'AM' : 'PM'}`;
};
export const dayLabel = (ymd: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => {
  if (!ymd) return '';
  const t = todayIST();
  if (ymd === t) return 'Today';
  if (ymd === addDays(t, 1)) return 'Tomorrow';
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' });
};
export const longDate = (ymd: string) => ymd ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
/** "Today, 4:30 PM" style label for a doctor's next open slot ('YYYY-MM-DDTHH:MI'). */
export const nextSlotLabel = (s?: string | null) => (s ? `${dayLabel(s.slice(0, 10))}, ${time12(s.slice(11, 16))}` : '');
export const inr = (paise: any) => `₹${Math.round(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
export const initialsOf = (name = '') => name.replace(/^Dr\.?\s*/i, '').split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
/** A list from the API, which may arrive as a real array or as Postgres text like "{video,phone}". */
export const listOf = (l: any): string[] => (Array.isArray(l) ? l : l ? String(l).replace(/[{}"]/g, '').split(',') : []).map((x: any) => String(x).trim()).filter(x => x && x !== 'NULL');
export const languagesOf = (l: any): string[] => (Array.isArray(l) ? l : l ? String(l).replace(/[{}"]/g, '').split(',') : []).map((x: string) => x.trim()).filter(Boolean);
export const expertiseOf = (s?: string): string[] => (s || '').split(/,|·|\//).map(x => x.trim()).filter(Boolean);

export function Stars({ value = 0, size = 13 }: { value?: number; size?: number }) {
  return (
    <span className="cx-stars" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map(i => <Star key={i} size={size} fill={i <= Math.round(value) ? '#F5A524' : 'none'} strokeWidth={i <= Math.round(value) ? 0 : 1.8} />)}
    </span>
  );
}

export function Verified({ label = 'Registration verified' }: { label?: string }) {
  return <span className="cx-verified"><BadgeCheck size={13} /> {label}</span>;
}

/** Numbered progress for multi-step flows. */
export function Stepper({ steps, current, onJump }: { steps: string[]; current: number; onJump?: (i: number) => void }) {
  return (
    <ol className="cx-steps">
      <style>{`.cx-steps{list-style:none;margin:0;padding:0;display:flex;gap:6px;align-items:center}
.cx-steps li{flex:1;display:flex;align-items:center;gap:9px;min-width:0}
.cx-steps li:not(:last-child):after{content:'';flex:1;height:2px;border-radius:2px;background:var(--cx-line);margin:0 4px}
.cx-steps li.done:not(:last-child):after{background:var(--cx-pri)}
.cx-steps button{display:flex;align-items:center;gap:9px;background:none;border:0;padding:0;cursor:default;min-width:0;color:var(--cx-muted)}
.cx-steps li.done button{cursor:pointer}
.cx-steps i{font-style:normal;width:30px;height:30px;flex-shrink:0;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;background:#fff;border:2px solid var(--cx-line);color:var(--cx-muted)}
.cx-steps li.done i{background:var(--cx-pri);border-color:var(--cx-pri);color:#fff}
.cx-steps li.now i{border-color:var(--cx-pri);color:var(--cx-pri);box-shadow:0 0 0 4px rgba(91,59,234,.12)}
.cx-steps span{font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cx-steps li.now span{color:var(--cx-ink)}
@media(max-width:760px){.cx-steps span{display:none}}`}</style>
      {steps.map((s, i) => (
        <li key={s} className={i < current ? 'done' : i === current ? 'now' : ''}>
          <button type="button" onClick={() => i < current && onJump?.(i)} aria-current={i === current ? 'step' : undefined}>
            <i>{i < current ? <Check size={15} strokeWidth={3} /> : i + 1}</i><span>{s}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

const CITIES = ['New Delhi', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Chandigarh', 'Kochi', 'Indore', 'Bhopal', 'Patna', 'Gurugram', 'Noida'];
export const savedCity = () => { try { return localStorage.getItem('dd_city') || ''; } catch { return ''; } };
const saveCity = (c: string) => { try { c ? localStorage.setItem('dd_city', c) : localStorage.removeItem('dd_city'); } catch { /* ignore */ } };

/** Global top navigation: greeting, doctor search with location, language, notifications and profile. */
export function CareTopBar({ onNav, greeting, title, initialQuery = '', onSearch }: {
  onNav: (path: string, state?: any) => void;
  greeting?: string; title?: string; initialQuery?: string;
  /** When given (discovery page), searches stay on the page instead of navigating. */
  onSearch?: (q: string, city: string) => void;
}) {
  const { user } = useAuth();
  const { lang, setLang } = useLang();
  const qc = useQueryClient();
  const [q, setQ] = useState(initialQuery);
  const [city, setCity] = useState(savedCity());
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => setQ(initialQuery), [initialQuery]);

  const { data: notes } = useQuery({
    queryKey: ['cx-notifications'],
    queryFn: async () => { const { data } = await api.get('/notifications', { params: { limit: 8 } }); return (data.data || []) as any[]; },
    staleTime: 60_000, retry: false,
  });
  const unread = (notes || []).filter(n => !n.is_read).length;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const go = () => {
    saveCity(city.trim());
    if (onSearch) onSearch(q.trim(), city.trim());
    else onNav('/doctors', { q: q.trim(), city: city.trim() });
  };

  const openNote = async (n: any) => {
    if (!n.is_read) { api.patch(`/notifications/${n.id}/read`).then(() => qc.invalidateQueries({ queryKey: ['cx-notifications'] })).catch(() => {}); }
    setOpen(false);
    if (n.ref_type === 'appointment') onNav('/appointments');
    if (n.ref_type === 'checkin') onNav('/checkins');
  };

  const first = user?.full_name?.split(' ')[0] || '';
  return (
    <header className="cx-top">
      {(greeting || title) && <div className="cx-top-greet"><small>{greeting || `Hi, ${first}`}</small><b>{title}</b></div>}
      <form className="cx-search" onSubmit={e => { e.preventDefault(); go(); }} role="search">
        <label className="q"><Search size={16} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Find doctors, specialities, symptoms…" aria-label="Find doctors" /></label>
        <button type="button" className="mic" onClick={() => window.dispatchEvent(new CustomEvent('open-voice-search'))} aria-label="Search by voice" title="Search by voice"><Mic size={16} /></button>
        <label className="loc"><MapPin size={15} />
          <input value={city} onChange={e => setCity(e.target.value)} placeholder="Location" list="cx-cities" aria-label="Location" />
          <datalist id="cx-cities">{CITIES.map(c => <option key={c} value={c} />)}</datalist>
        </label>
        <button className="go" type="submit">Search</button>
      </form>
      <button className="cx-lang" onClick={() => setLang(lang === 'en' ? 'hi' : 'en')} title="Language">{lang === 'en' ? 'EN' : 'हिं'} <ChevronDown size={13} /></button>
      <div ref={boxRef} style={{ position: 'relative' }}>
        <button className="cx-ico" onClick={() => setOpen(o => !o)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
          <Bell size={18} />{unread > 0 && <span className="cx-dot">{unread > 9 ? '9+' : unread}</span>}
        </button>
        {open && (
          <div className="cx-pop">
            <div style={{ padding: '6px 10px 8px', fontSize: 13, fontWeight: 800 }}>Notifications</div>
            {(notes || []).length === 0 ? <div className="cx-empty" style={{ padding: 18 }}>You're all caught up.</div>
              : (notes || []).map(n => (
                <button key={n.id} className={`cx-pop-item ${n.is_read ? '' : 'unread'}`} onClick={() => openNote(n)}>
                  <b>{n.title}</b>{n.body && <small>{n.body}</small>}
                </button>
              ))}
          </div>
        )}
      </div>
      <button className="cx-me" onClick={() => onNav('/profile')}><span>{initialsOf(user?.full_name)}</span><b>{user?.full_name}</b></button>
    </header>
  );
}
