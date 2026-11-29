import { ReactNode, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, X } from 'lucide-react';
import { api } from '../../api';

/* Shared building blocks for the admin console. Styles live in AdminPage's CSS (ad-* classes). */

export const rupees = (paise: any) => `₹${Math.round(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
export const inr = (rs: any) => `₹${Math.round(Number(rs || 0)).toLocaleString('en-IN')}`;
export const num = (n: any) => (n == null || n === '' ? '—' : Number(n).toLocaleString('en-IN'));
export const date = (d: any, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d).toLocaleDateString('en-IN', opts) : '—');
export const dateTime = (d: any) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const errText = (e: any) => e?.response?.data?.error?.message || 'Something went wrong.';

export function ago(d: any) {
  if (!d) return '—';
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  const f = (n: number, u: string) => `${Math.round(n)} ${u}${Math.round(n) === 1 ? '' : 's'}`;
  if (s < 0) { const t = -s; return t < 3600 ? `in ${f(t / 60, 'min')}` : t < 86400 ? `in ${f(t / 3600, 'hour')}` : `in ${f(t / 86400, 'day')}`; }
  return s < 60 ? 'just now' : s < 3600 ? `${f(s / 60, 'min')} ago` : s < 86400 ? `${f(s / 3600, 'hour')} ago` : `${f(s / 86400, 'day')} ago`;
}

/** GET helper; returns react-query result with .data = response data. */
export function useGet<T = any>(key: any[], path: string, opts: { enabled?: boolean; refetch?: number; params?: any } = {}) {
  return useQuery<T>({
    queryKey: key, enabled: opts.enabled ?? true, refetchInterval: opts.refetch, retry: false,
    queryFn: async () => (await api.get(path, { params: opts.params })).data.data,
  });
}

const TONES: Record<string, [string, string]> = {
  green: ['#E9F8EF', '#15803D'], red: ['#FDECEE', '#D92D20'], amber: ['#FFF4E5', '#B45309'], blue: ['#EEF3FE', '#2F6FED'],
  purple: ['#F3EEFF', '#7C3AED'], gray: ['#F1F5F9', '#475569'], teal: ['#E6F7F5', '#0F766E'], pink: ['#FDF2F8', '#BE185D'],
};
export const toneFor = (v: string): string => ({
  active: 'green', verified: 'green', paid: 'green', completed: 'green', resolved: 'green', closed: 'gray', published: 'green', valid: 'green', ok: 'green',
  open: 'blue', in_progress: 'purple', waiting_on_user: 'amber', confirmed: 'blue', booked: 'blue', ongoing: 'purple', upcoming: 'blue',
  pending: 'amber', pending_payment: 'amber', under_review: 'blue', due: 'amber', cancelling: 'amber', paused: 'amber', draft: 'gray',
  failed: 'red', cancelled: 'red', rejected: 'red', suspended: 'gray', expired: 'red', refund_failed: 'red', inactive: 'gray', ended: 'gray', unknown: 'gray',
  urgent: 'red', high: 'amber', normal: 'blue', low: 'gray',
  support: 'blue', clinical: 'pink', finance: 'teal', super_admin: 'purple',
} as Record<string, string>)[String(v || '').toLowerCase()] || 'gray';

export function Pill({ v, tone, children }: { v?: string; tone?: string; children?: ReactNode }) {
  const [bg, fg] = TONES[tone || toneFor(v || '')] || TONES.gray;
  return <span className="ad-st" style={{ background: bg, color: fg }}>{children ?? String(v || '—').replace(/_/g, ' ')}</span>;
}

export function Trend({ v, suffix = '%' }: { v: number | null | undefined; suffix?: string }) {
  if (v == null || !isFinite(v)) return null;
  return <span className={`ad-chip ${v >= 0 ? 'up' : 'down'}`}>{v >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{Math.abs(v).toFixed(2)}{suffix}</span>;
}

export type Kpi = { label: string; value: ReactNode; Icon: any; color: string; chip?: ReactNode; onClick?: () => void; sub?: ReactNode };
export function Kpis({ items }: { items: Kpi[] }) {
  return (
    <section className="ad-kpis" style={{ gridTemplateColumns: `repeat(${Math.min(items.length, 4)},minmax(0,1fr))` }}>
      {items.map(k => (
        <div key={k.label} className={k.onClick ? 'click' : ''} onClick={k.onClick}>
          <div className="ad-kpi-h"><span style={{ background: k.color }}><k.Icon size={15} /></span>{k.label}</div>
          <div className="ad-kpi-v"><b>{k.value}</b>{k.chip}</div>
          {k.sub && <div className="ad-kpi-sub">{k.sub}</div>}
        </div>
      ))}
    </section>
  );
}

export function Card({ title, right, children, className = '', pad = true }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <div className={`ad-card ${className}`} style={pad ? undefined : { padding: 0 }}>
      {(title || right) && <div className="ad-card-h" style={pad ? undefined : { padding: '16px 18px 0' }}><h3>{title}</h3>{right}</div>}
      {children}
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <div className="ad-empty">{children}</div>;

export function Tabs({ value, onChange, items }: { value: string; onChange: (v: any) => void; items: { id: string; label: ReactNode; count?: number | null }[] }) {
  return (
    <div className="ad-tabs" role="tablist">
      {items.map(t => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={value === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>
          {t.label}{t.count != null && <em>{t.count}</em>}
        </button>
      ))}
    </div>
  );
}

export function Notice({ tone = 'blue', children }: { tone?: 'blue' | 'amber' | 'red' | 'green'; children: ReactNode }) {
  return <div className={`ad-notice ${tone}`}>{children}</div>;
}

export function Modal({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="ad-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`ad-modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">
        <div className="ad-modal-h"><h3>{title}</h3><button onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="ad-modal-b">{children}</div>
      </div>
    </div>
  );
}

/* ── Line chart (one or two series) with hover tooltip ── */
export function LineChart({ labels, series, height = 250, format = (v: number) => num(v), fullLabels }: {
  labels: string[]; fullLabels?: string[]; height?: number; format?: (v: number) => string;
  series: { name: string; values: number[]; color: string; fill?: boolean }[];
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = height, L = 52, R = 14, T = 14, B = 30, n = labels.length;
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const mag = Math.pow(10, Math.floor(Math.log10(max)));
  const step = max / mag > 5 ? mag : max / mag > 2 ? mag / 2 : mag / 4;
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const x = (i: number) => L + (n <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const path = (vals: number[]) => vals.map((v, i) => [x(i), y(v)]).reduce((acc, [px, py], i, arr) => {
    if (i === 0) return `M${px},${py}`;
    const [qx, qy] = arr[i - 1]; const cx = (qx + px) / 2; return `${acc} C${cx},${qy} ${cx},${py} ${px},${py}`;
  }, '');
  const hi = hover ?? n - 1;
  const onMove = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const i = Math.round((((e.clientX - r.left) / r.width) * W - L) / (W - L - R) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  const tickFmt = (v: number) => (v >= 100000 ? `${Math.round(v / 1000)}K` : v >= 1000 ? `${(v / 1000).toFixed(v % 1000 ? 1 : 0)}K` : String(Math.round(v * 10) / 10));
  const tx = x(hi), left = tx > W * 0.5, ty = y(series[0]?.values[hi] || 0);
  const every = n > 14 ? Math.ceil(n / 10) : 1;
  return (
    <div className="ad-chart">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height }} onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img">
        <defs>{series.map((s, i) => <linearGradient key={i} id={`adg${i}${s.color.slice(1)}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.color} stopOpacity=".16" /><stop offset="1" stopColor={s.color} stopOpacity="0" /></linearGradient>)}</defs>
        {ticks.map(t => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#EEF1F6" strokeDasharray={t === 0 ? '' : '3 4'} /><text x={L - 10} y={y(t) + 4} textAnchor="end" className="ad-axis">{tickFmt(t)}</text></g>)}
        {labels.map((l, i) => (i % every === 0 || i === n - 1) && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="ad-axis">{l}</text>)}
        {series.map((s, i) => s.fill !== false && <path key={'a' + i} d={`${path(s.values)} L${x(n - 1)},${H - B} L${x(0)},${H - B} Z`} fill={`url(#adg${i}${s.color.slice(1)})`} />)}
        {series.map((s, i) => <path key={'l' + i} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={i === 0 ? 2.6 : 2} strokeDasharray={i === 0 ? '' : '5 4'} strokeLinecap="round" />)}
        <line x1={tx} x2={tx} y1={T} y2={H - B} stroke="#2F6FED" strokeDasharray="4 4" strokeOpacity=".5" />
        {series.map((s, i) => <circle key={'c' + i} cx={tx} cy={y(s.values[hi] || 0)} r="5" fill={s.color} stroke="#fff" strokeWidth="2.5" />)}
      </svg>
      {n > 0 && (
        <div className="ad-tip" style={{ left: `${(tx / W) * 100}%`, top: `${(ty / H) * 100}%`, transform: `translate(${left ? 'calc(-100% - 14px)' : '14px'}, -50%)` }}>
          <small>{(fullLabels || labels)[hi]}</small>
          {series.map(s => <div key={s.name}><span><i style={{ background: s.color }} />{s.name}</span><b>{format(s.values[hi] || 0)}</b></div>)}
        </div>
      )}
    </div>
  );
}

/* ── Vertical bar chart ── */
export function BarChart({ labels, values, color = '#2F6FED', height = 180, format = (v: number) => num(v) }: { labels: string[]; values: number[]; color?: string; height?: number; format?: (v: number) => string }) {
  const max = Math.max(1, ...values);
  const every = labels.length > 16 ? Math.ceil(labels.length / 12) : 1;
  return (
    <div className="ad-bars" style={{ height }}>
      {values.map((v, i) => (
        <div key={i} className="ad-bar-col" title={`${labels[i]}: ${format(v)}`}>
          <div className="ad-bar-fill" style={{ height: `${(v / max) * 100}%`, background: color }} />
          <span>{i % every === 0 ? labels[i] : ''}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Donut ── */
export function Donut({ parts, total, label }: { parts: { v: number; c: string }[]; total: ReactNode; label: string }) {
  const r = 70, C = 2 * Math.PI * r, live = parts.filter(p => p.v > 0).length, gap = live > 1 ? 10 : 0;
  const sum = parts.reduce((a, p) => a + p.v, 0) || 1;
  let off = 0;
  return (
    <div className="ad-donut">
      <svg viewBox="0 0 180 180">
        <circle cx="90" cy="90" r={r} fill="none" stroke="#F1F4F9" strokeWidth="18" />
        {parts.map((p, i) => {
          const len = Math.max(0, (p.v / sum) * C - gap);
          const el = p.v > 0 ? <circle key={i} cx="90" cy="90" r={r} fill="none" stroke={p.c} strokeWidth="18" strokeLinecap="round" strokeDasharray={`${len} ${C}`} strokeDashoffset={-off - gap / 2} transform="rotate(-90 90 90)" /> : null;
          off += (p.v / sum) * C; return el;
        })}
      </svg>
      <div className="ad-donut-c"><small>{label}</small><b>{total}</b></div>
    </div>
  );
}

/* ── Horizontal bar list ── */
export function BarList({ rows, format = (v: number) => num(v) }: { rows: { label: ReactNode; v: number; c?: string }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...rows.map(r => r.v));
  return (
    <div className="ad-barlist">
      {rows.map((r, i) => (
        <div key={i}>
          <div className="ad-barlist-l"><span>{r.label}</span><b>{format(r.v)}</b></div>
          <div className="ad-bar"><em style={{ width: `${(r.v / max) * 100}%`, background: r.c || '#2F6FED' }} /></div>
        </div>
      ))}
    </div>
  );
}

/** Simple table. cols: [header, render, className?] */
export function Table<T = any>({ rows, cols, onRow, empty = 'Nothing here yet.', rowKey }: {
  rows: T[] | undefined; cols: [ReactNode, (r: T) => ReactNode, string?][]; onRow?: (r: T) => void; empty?: ReactNode; rowKey?: (r: T, i: number) => any;
}) {
  if (!rows) return <div className="ad-skel" style={{ height: 160 }} />;
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="ad-tbl-wrap">
      <table className="ad-tbl">
        <thead><tr>{cols.map(([h], i) => <th key={i} className={cols[i][2]}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={rowKey ? rowKey(r, i) : i} className={onRow ? 'click' : ''} onClick={onRow ? () => onRow(r) : undefined}>
            {cols.map(([, fn, cls], j) => <td key={j} className={cls}>{fn(r)}</td>)}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function Field({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return <label className="ad-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Avatar({ name, size = 34, tone = '#2F6FED' }: { name?: string; size?: number; tone?: string }) {
  const ini = (name || '?').replace(/^Dr\.?\s*/i, '').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return <span className="ad-av" style={{ width: size, height: size, fontSize: size * 0.36, background: `${tone}18`, color: tone }}>{ini}</span>;
}
