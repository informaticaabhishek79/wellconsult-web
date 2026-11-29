import { useMemo, useRef, useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard, ShieldCheck, Percent, Stethoscope, Users, FileText, Wallet, LifeBuoy, Search, Bell, MessageSquare,
  ChevronDown, Download, TrendingUp, TrendingDown, IndianRupee, UserRound, CalendarCheck, ArrowRight, LogOut, Languages,
  Menu, X, Star, AlertTriangle, RotateCcw, Clock, Building2, Activity, CheckCircle2, Hourglass, Ban,
} from 'lucide-react';
import LegalPagesAdmin from './LegalPagesAdmin';
import DoctorManagementAdmin from './DoctorManagementAdmin';
import AgentManagementAdmin from './AgentManagementAdmin';
import LegalPage from './LegalPage';
import AdminReview from './AdminReview';
import AdminCommission from './AdminCommission';
import AdminPayments from './AdminPayments';
import AdminComplaints from './AdminComplaints';
import { api } from '../api';
import { useAuth } from '../store';
import { useLang } from '../i18n';
import DoctorPhoto from '../components/DoctorPhoto';

type Tab = 'overview' | 'verify' | 'commission' | 'payments' | 'complaints' | 'doctors' | 'agents' | 'legal';

const rupees = (paise: any) => `₹${Math.round(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
const num = (n: any) => (n == null ? '—' : Number(n).toLocaleString('en-IN'));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SYS_COLORS: Record<string, string> = { allopathy: '#2F6FED', homeopathy: '#8B5CF6', ayurveda: '#16A34A', yoga: '#F97316', naturopathy: '#0EA5E9', unani: '#E11D48' };

/* ───────────────────────── Line chart (doctor growth) ───────────────────────── */
function GrowthChart({ points }: { points: { label: string; full: string; total: number; joined: number }[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 250, L = 44, R = 14, T = 14, B = 30;
  const max = Math.max(4, ...points.map(p => p.total));
  const step = Math.pow(10, Math.floor(Math.log10(max))) / (max / Math.pow(10, Math.floor(Math.log10(max))) > 5 ? 1 : 2);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const x = (i: number) => L + (points.length <= 1 ? 0 : (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  // smooth path
  const pts = points.map((p, i) => [x(i), y(p.total)]);
  const d = pts.reduce((acc, [px, py], i) => {
    if (i === 0) return `M${px},${py}`;
    const [qx, qy] = pts[i - 1]; const cx = (qx + px) / 2;
    return `${acc} C${cx},${qy} ${cx},${py} ${px},${py}`;
  }, '');
  const area = pts.length ? `${d} L${x(points.length - 1)},${H - B} L${x(0)},${H - B} Z` : '';
  const hi = hover ?? points.length - 1;
  const onMove = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - L) / (W - L - R)) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };
  const p = points[hi];
  const tipX = x(hi), tipLeft = tipX > W * 0.5;
  return (
    <div className="ad-chart">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label="Doctor growth by month">
        <defs>
          <linearGradient id="adArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2F6FED" stopOpacity=".16" /><stop offset="1" stopColor="#2F6FED" stopOpacity="0" /></linearGradient>
        </defs>
        {ticks.map(t => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#EEF1F6" strokeDasharray={t === 0 ? '' : '3 4'} />
            <text x={L - 10} y={y(t) + 4} textAnchor="end" className="ad-axis">{t}</text>
          </g>
        ))}
        {points.map((pt, i) => <text key={pt.full} x={x(i)} y={H - 8} textAnchor="middle" className="ad-axis">{pt.label}</text>)}
        <path d={area} fill="url(#adArea)" />
        <path d={d} fill="none" stroke="#2F6FED" strokeWidth="2.6" strokeLinecap="round" />
        {p && <>
          <line x1={tipX} x2={tipX} y1={T} y2={H - B} stroke="#2F6FED" strokeDasharray="4 4" strokeOpacity=".6" />
          <circle cx={tipX} cy={y(p.total)} r="5.5" fill="#2F6FED" stroke="#fff" strokeWidth="2.5" />
        </>}
      </svg>
      {p && (
        <div className="ad-tip" style={{ left: `${(tipX / W) * 100}%`, top: `${(y(p.total) / H) * 100}%`, transform: `translate(${tipLeft ? 'calc(-100% - 14px)' : '14px'}, -50%)` }}>
          <small>{p.full}</small>
          <div><span>Total doctors</span><b>{p.total}</b></div>
          <div><span>Joined</span><b className="g">+{p.joined}</b></div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Donut ───────────────────────── */
function Donut({ parts, total, label }: { parts: { v: number; c: string }[]; total: number; label: string }) {
  const r = 70, C = 2 * Math.PI * r, gap = parts.filter(p => p.v > 0).length > 1 ? 10 : 0;
  const sum = parts.reduce((a, p) => a + p.v, 0) || 1;
  let off = 0;
  return (
    <div className="ad-donut">
      <svg viewBox="0 0 180 180">
        <circle cx="90" cy="90" r={r} fill="none" stroke="#F1F4F9" strokeWidth="18" />
        {parts.map((p, i) => {
          const len = Math.max(0, (p.v / sum) * C - gap);
          const el = p.v > 0 ? <circle key={i} cx="90" cy="90" r={r} fill="none" stroke={p.c} strokeWidth="18" strokeLinecap="round"
            strokeDasharray={`${len} ${C}`} strokeDashoffset={-off - gap / 2} transform="rotate(-90 90 90)" /> : null;
          off += (p.v / sum) * C; return el;
        })}
      </svg>
      <div className="ad-donut-c"><small>{label}</small><b>{num(total)}</b></div>
    </div>
  );
}

/* ───────────────────────── Page ───────────────────────── */
export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('overview');
  const [adminLegalSlug, setAdminLegalSlug] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [range, setRange] = useState<6 | 12>(12);
  const [topBy, setTopBy] = useState<'earned' | 'rating'>('earned');
  const [q, setQ] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const { user, logout } = useAuth();
  const { lang, setLang } = useLang();

  const { data: o } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: async () => (await api.get('/admin/overview')).data.data,
    refetchInterval: 60_000,
  });
  const { data: doctors } = useQuery({ queryKey: ['admin-dash-doctors'], queryFn: async () => (await api.get('/admin/doctors')).data.data as any[], refetchInterval: 120_000 });
  const { data: bill } = useQuery({ queryKey: ['bill-summary'], queryFn: async () => (await api.get('/billing/admin/summary')).data.data, refetchInterval: 60_000, retry: false });
  const { data: payables } = useQuery({ queryKey: ['bill-payables'], queryFn: async () => (await api.get('/billing/admin/payables')).data.data as any[], retry: false });
  const { data: comp } = useQuery({ queryKey: ['admin-complaints', 'active'], queryFn: async () => (await api.get('/support/admin/complaints', { params: { status: 'active' } })).data.data, refetchInterval: 60_000, retry: false });

  // ⌘K / Ctrl+K focuses search
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setTab('overview'); setTimeout(() => searchRef.current?.focus(), 0); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);

  const go = (t: Tab) => { setTab(t); setMenuOpen(false); setAdminLegalSlug(null); window.scrollTo?.(0, 0); };
  const firstName = (user?.full_name || 'Admin').split(' ')[0];
  const initials = user?.full_name?.split(' ').map(w => w[0]).slice(0, 2).join('') || 'A';
  const activeComplaints = comp?.summary?.active ?? 0;
  const alerts = (o?.awaiting_review || 0) + (bill?.refunds_failed || 0) + (bill?.refunds_pending || 0);

  /* derived numbers (all from real data) */
  const now = new Date();
  const docList = doctors || [];
  const growth = useMemo(() => {
    const out: { label: string; full: string; total: number; joined: number }[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const s = new Date(now.getFullYear(), now.getMonth() - i, 1), e = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const total = docList.filter(d => new Date(d.created_at) < e).length;
      const joined = docList.filter(d => { const c = new Date(d.created_at); return c >= s && c < e; }).length;
      out.push({ label: MONTHS[s.getMonth()], full: `${MONTHS[s.getMonth()]} ${s.getFullYear()}`, total, joined });
    }
    return out;
  }, [doctors, range]);
  const thisMonth = growth[growth.length - 1]?.joined || 0;
  const lastMonth = growth[growth.length - 2]?.joined || 0;
  const prevTotal = growth[growth.length - 2]?.total || 0;
  const docGrowthPct = prevTotal ? ((growth[growth.length - 1].total - prevTotal) / prevTotal) * 100 : null;
  const completionPct = o?.appointments ? (o.completed / o.appointments) * 100 : null;
  const commissionPct = o?.revenue_paise ? (o.commission_paise / o.revenue_paise) * 100 : null;
  const visitsPerPatient = o?.patients ? o.appointments / o.patients : null;

  const bySystem = useMemo(() => {
    const m: Record<string, number> = {};
    docList.filter(d => d.profile_status === 'verified').forEach(d => { const k = (d.medical_system || 'other').toLowerCase(); m[k] = (m[k] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [doctors]);
  const sysMax = Math.max(1, ...bySystem.map(s => s[1]));

  const top = useMemo(() => {
    const info = new Map(docList.map(d => [d.id, d]));
    const fromPay = (payables || []).map(p => ({ ...(info.get(p.doctor_id) || {}), id: p.doctor_id, full_name: p.full_name, earned: Number(p.earned) }));
    const base = topBy === 'earned'
      ? fromPay.sort((a, b) => b.earned - a.earned)
      : [...docList].filter(d => d.avg_rating).map(d => ({ ...d, earned: fromPay.find(p => p.id === d.id)?.earned || 0 })).sort((a, b) => Number(b.avg_rating) - Number(a.avg_rating) || (b.total_reviews || 0) - (a.total_reviews || 0));
    return base.slice(0, 5);
  }, [doctors, payables, topBy]);
  const topMaxEarned = Math.max(1, ...top.map(t => t.earned || 0));

  const recent = docList.slice(0, 5);
  const results = q.trim() ? docList.filter(d => `${d.full_name} ${d.email} ${d.city} ${d.specialization} ${d.medical_system}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];

  const exportCsv = () => {
    const rows: [string, any][] = [
      ['Total earnings (INR)', Math.round(Number(o?.revenue_paise || 0) / 100)], ['Platform commission (INR)', Math.round(Number(o?.commission_paise || 0) / 100)],
      ['Patients', o?.patients], ['Appointments', o?.appointments], ['Completed consultations', o?.completed],
      ['Verified doctors', o?.verified_doctors], ['Doctors awaiting review', o?.awaiting_review], ['Suspended doctors', o?.suspended_doctors],
      ['Declined commission', o?.declined_commission], ['Refunds pending', bill?.refunds_pending], ['Refunds failed', bill?.refunds_failed],
      ['SLA breaches (30 days)', bill?.breaches_30d], ['Active complaints', activeComplaints],
    ];
    const csv = 'Metric,Value\n' + rows.map(([k, v]) => `"${k}",${v ?? ''}`).join('\n') + '\n\nMonth,Total doctors,Joined\n' + growth.map(g => `${g.full},${g.total},${g.joined}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `deemona-admin-${now.toISOString().slice(0, 10)}.csv`; a.click();
  };

  const GROUPS: { title: string; items: { id: Tab; label: string; Icon: any; count?: number }[] }[] = [
    { title: 'Main menu', items: [
      { id: 'verify', label: 'Verify doctors', Icon: ShieldCheck, count: o?.awaiting_review },
      { id: 'doctors', label: 'Manage doctors', Icon: Stethoscope },
      { id: 'agents', label: 'Agents', Icon: Users },
    ] },
    { title: 'Finance', items: [
      { id: 'payments', label: 'Payments', Icon: Wallet, count: (bill?.refunds_failed || 0) || undefined },
      { id: 'commission', label: 'Commission', Icon: Percent, count: o?.declined_commission },
    ] },
    { title: 'Management', items: [
      { id: 'complaints', label: 'Complaints', Icon: LifeBuoy, count: activeComplaints || undefined },
      { id: 'legal', label: 'Legal pages', Icon: FileText },
    ] },
  ];
  const TITLES: Record<Tab, string> = { overview: 'Dashboard', verify: 'Verify doctors', commission: 'Commission', payments: 'Payments', complaints: 'Complaints', doctors: 'Manage doctors', agents: 'Agents', legal: 'Legal pages' };

  const Trend = ({ v, suffix = '%', neutral }: { v: number | null; suffix?: string; neutral?: string }) =>
    neutral ? <span className="ad-chip n">{neutral}</span>
      : v == null ? null
      : <span className={`ad-chip ${v >= 0 ? 'up' : 'down'}`}>{v >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{Math.abs(v).toFixed(2)}{suffix}</span>;

  const KPIS = [
    { label: 'Total Earnings', value: o ? rupees(o.revenue_paise) : '—', Icon: IndianRupee, bg: '#2F6FED', chip: <Trend v={null} neutral={commissionPct != null ? `${commissionPct.toFixed(1)}% commission` : undefined} />, go: 'payments' as Tab },
    { label: 'Total Patients', value: num(o?.patients), Icon: UserRound, bg: '#14B8A6', chip: <Trend v={null} neutral={visitsPerPatient != null ? `${visitsPerPatient.toFixed(1)} visits each` : undefined} /> },
    { label: 'Total Appointments', value: num(o?.appointments), Icon: CalendarCheck, bg: '#C026D3', chip: completionPct != null ? <span className={`ad-chip ${completionPct >= 50 ? 'up' : 'down'}`}>{completionPct >= 50 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{completionPct.toFixed(2)}% done</span> : null },
    { label: 'Total Doctors', value: num(o?.verified_doctors), Icon: Stethoscope, bg: '#F97316', chip: <Trend v={docGrowthPct} />, go: 'doctors' as Tab },
  ];

  const ATTN = [
    { label: 'Doctors awaiting review', v: o?.awaiting_review, Icon: Hourglass, c: '#F97316', t: 'verify' as Tab },
    { label: 'Active complaints', v: activeComplaints, Icon: LifeBuoy, c: '#2F6FED', t: 'complaints' as Tab },
    { label: 'Refunds pending', v: bill?.refunds_pending, Icon: RotateCcw, c: '#C026D3', t: 'payments' as Tab },
    { label: 'Refunds failed', v: bill?.refunds_failed, Icon: AlertTriangle, c: '#E11D48', t: 'payments' as Tab },
    { label: 'SLA breaches · 30 days', v: bill?.breaches_30d, Icon: Clock, c: '#D97706', t: 'payments' as Tab },
    { label: 'Suspended doctors', v: o?.suspended_doctors, Icon: Ban, c: '#64748B', t: 'doctors' as Tab },
  ];

  const money = bill ? [
    { label: 'Collected', v: bill.collected, c: '#2F6FED' },
    { label: 'Platform net', v: bill.platform_net, c: '#14B8A6' },
    { label: 'Doctor payable', v: bill.doctor_payable, c: '#F97316' },
    { label: 'Paid out', v: bill.paid_out, c: '#8B5CF6' },
    { label: 'Refunded', v: bill.refunded, c: '#E11D48' },
  ] : [];
  const moneyMax = Math.max(1, ...money.map(m => Number(m.v) || 0));
  const STATUS: Record<string, [string, string]> = { verified: ['#ECFDF3', '#15803D'], pending: ['#FFF7ED', '#C2410C'], under_review: ['#EFF6FF', '#1D4ED8'], rejected: ['#FEF2F2', '#B91C1C'], suspended: ['#F1F5F9', '#475569'] };

  return (
    <div className="ad-shell">
      <style>{CSS}</style>

      {/* ───────── Sidebar ───────── */}
      {menuOpen && <div className="ad-scrim" onClick={() => setMenuOpen(false)} />}
      <aside className={`ad-side ${menuOpen ? 'open' : ''}`}>
        <div className="ad-brand">
          <div className="ad-logo"><i /><i /><b /></div>
          <span>Deemona<small>Doctors</small></span>
          <button className="ad-side-x" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>

        <div className="ad-work">
          <span><Building2 size={16} /></span>
          <div><b>Deemona Doctors</b><small>Admin workspace</small></div>
          <ChevronDown size={15} />
        </div>

        <nav className="ad-nav">
          <button className={`ad-dash ${tab === 'overview' ? 'on' : ''}`} onClick={() => go('overview')}><LayoutDashboard size={17} /> Dashboard</button>
          {GROUPS.map(g => (
            <div key={g.title}>
              <div className="ad-group">{g.title}</div>
              {g.items.map(it => (
                <button key={it.id} className={tab === it.id ? 'on' : ''} onClick={() => go(it.id)}>
                  <it.Icon size={17} /> {it.label}
                  {!!it.count && <em>{it.count}</em>}
                </button>
              ))}
            </div>
          ))}
          <div className="ad-group">Other</div>
          <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}><Languages size={17} /> {lang === 'hi' ? 'English' : 'हिंदी'}</button>
          <button onClick={() => { if (window.confirm('Sign out of Deemona Doctors?')) logout(); }}><LogOut size={17} /> Sign out</button>
        </nav>

        <div className="ad-me">
          <span>{initials}</span>
          <div><b>{user?.full_name || 'Admin'}</b><small>Administrator</small></div>
        </div>
      </aside>

      {/* ───────── Main ───────── */}
      <div className="ad-main">
        <header className="ad-top">
          <button className="ad-burger" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="ad-search">
            <Search size={16} />
            <input ref={searchRef} placeholder="Search doctors here..." value={q}
              onChange={e => { setQ(e.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} onBlur={() => setTimeout(() => setSearchOpen(false), 150)} />
            <kbd>⌘</kbd><kbd>K</kbd>
            {searchOpen && q.trim() && (
              <div className="ad-results">
                {results.length === 0 ? <div className="ad-noresult">No doctors match “{q}”</div> : results.map(d => (
                  <button key={d.id} onMouseDown={() => { go('doctors'); setQ(''); }}>
                    <DoctorPhoto item={{ doctor_name: d.full_name, doctor_avatar: d.avatar_url }} size={32} round />
                    <div><b>{d.full_name}</b><small>{[d.specialization || d.medical_system, d.city].filter(Boolean).join(' · ')}</small></div>
                    <span className="ad-st" style={{ background: (STATUS[d.profile_status] || STATUS.suspended)[0], color: (STATUS[d.profile_status] || STATUS.suspended)[1] }}>{(d.profile_status || '').replace('_', ' ')}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="ad-top-r">
            <button className="ad-ico" onClick={() => go('complaints')} aria-label="Complaints"><MessageSquare size={18} />{!!activeComplaints && <i>{activeComplaints}</i>}</button>
            <button className="ad-ico" onClick={() => go(o?.awaiting_review ? 'verify' : 'payments')} aria-label="Alerts"><Bell size={18} />{!!alerts && <i>{alerts}</i>}</button>
            <span className="ad-ava">{initials}</span>
          </div>
        </header>

        <div className="ad-content">
          {tab === 'overview' ? (
            <>
              {/* Greeting */}
              <div className="ad-hello">
                <p><b>Hey {firstName} -</b> {thisMonth > 0 ? <>{thisMonth} new doctor{thisMonth > 1 ? 's' : ''} joined this month{lastMonth ? ` (${lastMonth} last month)` : ''}.</> : o?.awaiting_review ? <>{o.awaiting_review} doctor{o.awaiting_review > 1 ? 's are' : ' is'} waiting for your review.</> : <>here's how Deemona Doctors is doing today.</>}</p>
                <div className="ad-hello-r">
                  <label className="ad-select"><select value={range} onChange={e => setRange(Number(e.target.value) as 6 | 12)}><option value={12}>Last 12 months</option><option value={6}>Last 6 months</option></select><ChevronDown size={14} /></label>
                  <button className="ad-export" onClick={exportCsv}><Download size={15} /> Export</button>
                </div>
              </div>

              {/* KPI row */}
              <section className="ad-kpis">
                {KPIS.map(k => (
                  <div key={k.label} className={k.go ? 'click' : ''} onClick={() => k.go && go(k.go)}>
                    <div className="ad-kpi-h"><span style={{ background: k.bg }}><k.Icon size={15} /></span>{k.label}</div>
                    <div className="ad-kpi-v"><b>{k.value}</b>{k.chip}</div>
                  </div>
                ))}
              </section>

              {/* Chart + donut */}
              <section className="ad-row2">
                <div className="ad-card">
                  <div className="ad-card-h">
                    <div>
                      <h3>Doctor Growth</h3>
                      <div className="ad-big"><b>{num(growth[growth.length - 1]?.total ?? (doctors ? 0 : null))}</b>
                        <Trend v={docGrowthPct} />
                        <small>{thisMonth} joined this month</small>
                      </div>
                    </div>
                    <label className="ad-select"><select value={range} onChange={e => setRange(Number(e.target.value) as 6 | 12)}><option value={12}>Monthly</option><option value={6}>6 months</option></select><ChevronDown size={14} /></label>
                  </div>
                  {doctors ? <GrowthChart points={growth} /> : <div className="ad-skel" style={{ height: 250 }} />}
                </div>

                <div className="ad-card">
                  <div className="ad-card-h"><h3>Consultation Statistic</h3><span className="ad-pill">All time</span></div>
                  <Donut label="Total" total={o?.appointments || 0} parts={[{ v: o?.completed || 0, c: '#2F6FED' }, { v: Math.max(0, (o?.appointments || 0) - (o?.completed || 0)), c: '#F97316' }]} />
                  <div className="ad-legend">
                    <div><i style={{ background: '#2F6FED' }} />Completed<b>{num(o?.completed)}</b></div>
                    <div><i style={{ background: '#F97316' }} />Upcoming &amp; other<b>{o ? num(Math.max(0, o.appointments - o.completed)) : '—'}</b></div>
                  </div>
                </div>
              </section>

              {/* Top doctors + recent */}
              <section className="ad-row3">
                <div className="ad-card">
                  <div className="ad-card-h">
                    <h3>Top Performing Doctors</h3>
                    <label className="ad-select"><select value={topBy} onChange={e => setTopBy(e.target.value as any)}><option value="earned">By earnings</option><option value="rating">By rating</option></select><ChevronDown size={14} /></label>
                  </div>
                  <div className="ad-table">
                    <div className="ad-tr ad-th"><span>Doctor</span><span>System</span><span>Rating</span><span>{topBy === 'earned' ? 'Earnings' : 'Reviews'}</span></div>
                    {top.length === 0 && <div className="ad-empty">{payables || doctors ? 'No doctor activity yet.' : 'Loading…'}</div>}
                    {top.map((d: any, i) => (
                      <div key={d.id} className="ad-tr">
                        <span className="ad-doc"><em>{i + 1}</em><DoctorPhoto item={{ doctor_name: d.full_name, doctor_avatar: d.avatar_url }} size={34} round /><span><b>{d.full_name}</b><small>{d.specialization || d.city || '—'}</small></span></span>
                        <span><i className="ad-sys" style={{ color: SYS_COLORS[(d.medical_system || '').toLowerCase()] || '#64748B', background: `${SYS_COLORS[(d.medical_system || '').toLowerCase()] || '#64748B'}14` }}>{d.medical_system || '—'}</i></span>
                        <span className="ad-rate">{d.avg_rating ? <><Star size={13} /> {Number(d.avg_rating).toFixed(1)}</> : '—'}</span>
                        <span className="ad-earn">{topBy === 'earned' ? <><b>{rupees(d.earned)}</b><i><em style={{ width: `${(d.earned / topMaxEarned) * 100}%` }} /></i></> : <b>{num(d.total_reviews || 0)}</b>}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="ad-card">
                  <div className="ad-card-h"><h3>Recent Doctors</h3><button className="ad-seeall" onClick={() => go('doctors')}>See all <ArrowRight size={14} /></button></div>
                  <div className="ad-recent">
                    {recent.length === 0 && <div className="ad-empty">{doctors ? 'No doctors have signed up yet.' : 'Loading…'}</div>}
                    {recent.map(d => {
                      const st = STATUS[d.profile_status] || STATUS.suspended;
                      return (
                        <div key={d.id}>
                          <DoctorPhoto item={{ doctor_name: d.full_name, doctor_avatar: d.avatar_url }} size={38} round />
                          <div><b>{d.full_name}</b><small>{[d.specialization || d.medical_system, d.city].filter(Boolean).join(' · ') || d.email}</small></div>
                          <div className="ad-recent-r"><span className="ad-st" style={{ background: st[0], color: st[1] }}>{(d.profile_status || '—').replace('_', ' ')}</span><small>{new Date(d.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Extra: attention, money flow, systems */}
              <section className="ad-row4">
                <div className="ad-card">
                  <div className="ad-card-h"><h3>Needs Attention</h3><span className="ad-pill live"><i /> Live</span></div>
                  <div className="ad-attn">
                    {ATTN.map(a => (
                      <button key={a.label} onClick={() => go(a.t)} className={a.v ? '' : 'zero'}>
                        <span style={{ background: `${a.c}14`, color: a.c }}><a.Icon size={16} /></span>
                        <small>{a.label}</small>
                        <b>{a.v ?? '—'}</b>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ad-card">
                  <div className="ad-card-h"><h3>Money Flow</h3><button className="ad-seeall" onClick={() => go('payments')}>Payments <ArrowRight size={14} /></button></div>
                  {!bill ? <div className="ad-empty">Billing summary isn't available.</div> : (
                    <div className="ad-money">
                      {money.map(m => (
                        <div key={m.label}>
                          <div className="ad-money-l"><span><i style={{ background: m.c }} />{m.label}</span><b>{rupees(m.v)}</b></div>
                          <div className="ad-bar"><em style={{ width: `${(Math.max(0, Number(m.v) || 0) / moneyMax) * 100}%`, background: m.c }} /></div>
                        </div>
                      ))}
                      <div className={`ad-pay ${bill.payments_enabled ? 'ok' : 'off'}`}>{bill.payments_enabled ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />} Payments {bill.payments_enabled ? 'enabled' : 'disabled'}{bill.webhook_configured ? ' · webhook on' : ' · webhook not set'}</div>
                    </div>
                  )}
                </div>

                <div className="ad-card">
                  <div className="ad-card-h"><h3>Doctors by System</h3><span className="ad-pill">Verified</span></div>
                  {bySystem.length === 0 ? <div className="ad-empty">{doctors ? 'No verified doctors yet.' : 'Loading…'}</div> : (
                    <div className="ad-sysbars">
                      {bySystem.map(([k, v]) => (
                        <div key={k}>
                          <span>{k}</span>
                          <div className="ad-bar"><em style={{ width: `${(v / sysMax) * 100}%`, background: SYS_COLORS[k] || '#64748B' }} /></div>
                          <b>{v}</b>
                        </div>
                      ))}
                      <div className="ad-sys-foot"><Activity size={14} /> {num(o?.verified_doctors)} verified across {bySystem.length} system{bySystem.length !== 1 ? 's' : ''}</div>
                    </div>
                  )}
                </div>
              </section>
            </>
          ) : (
            <>
              <div className="ad-hello sub">
                <div><div className="ad-crumb">Dashboard / {TITLES[tab]}</div><h1>{TITLES[tab]}</h1></div>
                <button className="ad-back" onClick={() => go('overview')}><LayoutDashboard size={15} /> Back to dashboard</button>
              </div>
              <div className="ad-tabpage">
                {tab === 'verify' && <AdminReview />}
                {tab === 'commission' && <AdminCommission />}
                {tab === 'payments' && <AdminPayments />}
                {tab === 'complaints' && <AdminComplaints />}
                {tab === 'doctors' && <DoctorManagementAdmin />}
                {tab === 'agents' && <AgentManagementAdmin />}
                {tab === 'legal' && (adminLegalSlug ? <LegalPage slug={adminLegalSlug} onBack={() => setAdminLegalSlug(null)} /> : <LegalPagesAdmin onView={(slug) => setAdminLegalSlug(slug)} />)}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,-apple-system,sans-serif';
const CSS = `
.ad-shell{display:flex;min-height:100vh;background:#F4F6FA;font-family:${F};color:#111A35}
.ad-shell *{box-sizing:border-box}
.ad-side{width:252px;flex-shrink:0;height:100vh;position:sticky;top:0;display:flex;flex-direction:column;background:linear-gradient(180deg,#0B1437 0%,#101C4E 55%,#14226A 100%);color:#C9D2F0;padding:18px 14px 14px;z-index:1200}
.ad-brand{display:flex;align-items:center;gap:10px;padding:2px 6px 16px}
.ad-logo{width:32px;height:32px;border-radius:9px;background:linear-gradient(135deg,#3B82F6,#2F6FED);position:relative;flex-shrink:0;box-shadow:0 6px 16px rgba(47,111,237,.45)}
.ad-logo i{position:absolute;background:#fff;border-radius:2px;left:50%;top:50%;transform:translate(-50%,-50%)}
.ad-logo i:first-child{width:14px;height:3px}.ad-logo i:nth-child(2){width:3px;height:14px}
.ad-logo b{position:absolute;width:5px;height:5px;border-radius:50%;background:#F59E0B;right:5px;bottom:5px}
.ad-brand>span{flex:1;font-size:16px;font-weight:800;color:#fff;letter-spacing:-.2px;line-height:1.05}
.ad-brand small{display:block;font-size:10.5px;font-weight:600;color:#8D9BD0;letter-spacing:.8px;text-transform:uppercase}
.ad-side-x{display:none;border:0;background:rgba(255,255,255,.08);color:#fff;width:32px;height:32px;border-radius:9px;place-items:center;cursor:pointer}
.ad-work{display:flex;align-items:center;gap:10px;padding:10px 11px;border-radius:13px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08);margin-bottom:16px;color:#AEB9E2}
.ad-work>span{width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,#6D5BFF,#4F46E5);color:#fff;display:grid;place-items:center;flex-shrink:0}
.ad-work>div{flex:1;min-width:0}
.ad-work b{display:block;font-size:13px;color:#fff}
.ad-work small{display:block;font-size:11px;color:#8D9BD0}
.ad-nav{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:2px;margin:0 -4px;padding:0 4px}
.ad-nav::-webkit-scrollbar{width:0}
.ad-nav button{width:100%;display:flex;align-items:center;gap:11px;padding:9px 11px;border:0;border-radius:10px;background:transparent;color:#C9D2F0;font:500 13.5px ${F};cursor:pointer;text-align:left;transition:background .15s,color .15s}
.ad-nav button:hover{background:rgba(255,255,255,.07);color:#fff}
.ad-nav button.on{background:rgba(255,255,255,.12);color:#fff;font-weight:700}
.ad-nav button.ad-dash.on{background:#fff;color:#0B1437;box-shadow:0 6px 18px rgba(0,0,0,.25)}
.ad-nav em{margin-left:auto;font-style:normal;font-size:11px;font-weight:800;color:#fff;background:#F97316;padding:1px 7px;border-radius:999px}
.ad-group{font-size:10.5px;letter-spacing:1px;text-transform:uppercase;font-weight:700;color:#7381B8;padding:14px 11px 6px}
.ad-me{display:flex;align-items:center;gap:10px;padding:10px;border-radius:13px;background:rgba(255,255,255,.06);margin-top:10px}
.ad-me>span{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#F97316,#FB923C);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px;flex-shrink:0}
.ad-me>div{min-width:0}
.ad-me b{display:block;font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-me small{font-size:11px;color:#8D9BD0}
.ad-main{flex:1;min-width:0;display:flex;flex-direction:column;overflow-x:clip}
.ad-top{position:sticky;top:0;z-index:50;display:flex;align-items:center;gap:12px;padding:12px 26px;background:rgba(255,255,255,.92);backdrop-filter:blur(10px);border-bottom:1px solid #E8ECF3}
.ad-burger{display:none;border:1px solid #E3E8F0;background:#fff;width:38px;height:38px;border-radius:10px;place-items:center;cursor:pointer;color:#111A35;flex-shrink:0}
.ad-search{position:relative;display:flex;align-items:center;gap:8px;width:min(380px,100%);border:1px solid #E3E8F0;background:#fff;border-radius:11px;padding:0 8px 0 12px;color:#8A94AD}
.ad-search:focus-within{border-color:#2F6FED;box-shadow:0 0 0 4px rgba(47,111,237,.1)}
.ad-search input{flex:1;min-width:0;border:0;outline:none;background:transparent;font:13.5px ${F};color:#111A35;padding:9px 0}
.ad-search kbd{font:600 11px ${F};color:#5B6582;background:#F2F4F8;border:1px solid #E3E8F0;border-radius:6px;padding:2px 6px}
.ad-results{position:absolute;left:0;right:0;top:calc(100% + 6px);background:#fff;border:1px solid #E3E8F0;border-radius:14px;box-shadow:0 18px 40px rgba(17,26,53,.14);padding:6px;z-index:60}
.ad-results button{width:100%;display:flex;align-items:center;gap:10px;padding:8px;border:0;border-radius:10px;background:#fff;cursor:pointer;text-align:left;font-family:${F}}
.ad-results button:hover{background:#F4F7FD}
.ad-results button>div{flex:1;min-width:0}
.ad-results b{display:block;font-size:13px;color:#111A35}
.ad-results small{display:block;font-size:11.5px;color:#7A849E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-noresult{padding:12px;font-size:13px;color:#7A849E}
.ad-top-r{margin-left:auto;display:flex;align-items:center;gap:10px}
.ad-ico{position:relative;width:38px;height:38px;border-radius:50%;border:0;background:transparent;color:#2B3555;display:grid;place-items:center;cursor:pointer}
.ad-ico:hover{background:#F2F4F8}
.ad-ico i{position:absolute;top:1px;right:0;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#EF4444;color:#fff;font:800 9.5px/14px ${F};font-style:normal;border:1.5px solid #fff;text-align:center}
.ad-ava{width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#F97316,#FB923C);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px;box-shadow:0 0 0 3px #FFEDD5}
.ad-content{padding:22px 26px 40px;max-width:1320px;width:100%;margin:0 auto}
.ad-hello{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:18px;flex-wrap:wrap}
.ad-hello p{margin:0;font-size:15px;color:#5B6582}
.ad-hello p b{color:#111A35;font-weight:800}
.ad-hello-r{display:flex;gap:10px}
.ad-hello.sub h1{font-size:24px;font-weight:800;margin:2px 0 0;color:#111A35;letter-spacing:-.4px;font-family:${F}}
.ad-crumb{font-size:12.5px;color:#7A849E}
.ad-back{display:inline-flex;align-items:center;gap:7px;border:1px solid #E3E8F0;background:#fff;color:#2B3555;font:600 13px ${F};padding:9px 14px;border-radius:10px;cursor:pointer}
.ad-select{position:relative;display:inline-flex;align-items:center;color:#5B6582}
.ad-select select{appearance:none;-webkit-appearance:none;border:1px solid #E3E8F0;background:#fff;border-radius:10px;padding:8px 32px 8px 12px;font:600 13px ${F};color:#2B3555;cursor:pointer;outline:none}
.ad-select svg{position:absolute;right:10px;pointer-events:none}
.ad-export{display:inline-flex;align-items:center;gap:7px;border:0;background:#2F6FED;color:#fff;font:700 13px ${F};padding:9px 15px;border-radius:10px;cursor:pointer;box-shadow:0 6px 16px rgba(47,111,237,.3)}
.ad-export:hover{background:#2560D6}
.ad-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:#fff;border:1px solid #E8ECF3;border-radius:16px;margin-bottom:18px;box-shadow:0 1px 2px rgba(17,26,53,.04)}
.ad-kpis>div{padding:18px 20px;position:relative;min-width:0}
.ad-kpis>div+div:before{content:"";position:absolute;left:0;top:18px;bottom:18px;width:1px;background:#EDF0F5}
.ad-kpis>div.click{cursor:pointer}
.ad-kpis>div.click:hover{background:#FAFBFE}
.ad-kpi-h{display:flex;align-items:center;gap:9px;font-size:13.5px;font-weight:600;color:#2B3555}
.ad-kpi-h span{width:28px;height:28px;border-radius:8px;color:#fff;display:grid;place-items:center;flex-shrink:0}
.ad-kpi-v{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:18px;flex-wrap:wrap}
.ad-kpi-v b{font-size:26px;font-weight:800;letter-spacing:-.6px;color:#111A35}
.ad-chip{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;padding:3px 8px;border-radius:7px;white-space:nowrap}
.ad-chip.up{background:#E9F8EF;color:#15803D}
.ad-chip.down{background:#FDECEE;color:#D92D20}
.ad-chip.n{background:#EEF3FE;color:#2F6FED}
.ad-row2{display:grid;grid-template-columns:minmax(0,2.05fr) minmax(280px,1fr);gap:18px;margin-bottom:18px}
.ad-row3{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-bottom:18px}
.ad-row4{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.ad-card{background:#fff;border:1px solid #E8ECF3;border-radius:16px;padding:18px 20px;box-shadow:0 1px 2px rgba(17,26,53,.04);min-width:0}
.ad-card-h{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:12px}
.ad-card h3{margin:0;font-size:15px;font-weight:800;color:#111A35;font-family:${F}}
.ad-big{display:flex;align-items:center;gap:10px;margin-top:6px;flex-wrap:wrap}
.ad-big b{font-size:24px;font-weight:800;letter-spacing:-.5px}
.ad-big small{font-size:12.5px;color:#7A849E}
.ad-pill{font-size:12px;font-weight:600;color:#5B6582;border:1px solid #E3E8F0;padding:5px 11px;border-radius:9px;white-space:nowrap}
.ad-pill.live{display:inline-flex;align-items:center;gap:6px;color:#15803D;border-color:#BBF7D0;background:#F0FDF4}
.ad-pill.live i{width:7px;height:7px;border-radius:50%;background:#22C55E;animation:adl 1.6s infinite}
@keyframes adl{50%{opacity:.35}}
.ad-chart{position:relative}
.ad-chart svg{width:100%;height:260px;display:block;overflow:visible}
.ad-axis{font:500 11px ${F};fill:#8A94AD}
.ad-tip{position:absolute;pointer-events:none;background:#fff;border:1px solid #E3E8F0;border-radius:11px;box-shadow:0 12px 30px rgba(17,26,53,.14);padding:9px 12px;min-width:160px;z-index:3}
.ad-tip small{display:block;font-size:11.5px;color:#7A849E;margin-bottom:5px}
.ad-tip div{display:flex;justify-content:space-between;gap:14px;font-size:12.5px;color:#5B6582;margin-top:2px}
.ad-tip b{color:#111A35}.ad-tip b.g{color:#15803D}
.ad-donut{position:relative;width:200px;max-width:100%;margin:6px auto 10px}
.ad-donut svg{width:100%;display:block}
.ad-donut-c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.ad-donut-c small{font-size:13px;color:#7A849E}
.ad-donut-c b{font-size:30px;font-weight:800;letter-spacing:-.8px}
.ad-legend{border-top:1px solid #EDF0F5;padding-top:12px;display:flex;flex-direction:column;gap:10px}
.ad-legend div{display:flex;align-items:center;gap:9px;font-size:13.5px;color:#2B3555}
.ad-legend i{width:3px;height:14px;border-radius:2px}
.ad-legend b{margin-left:auto;font-weight:800}
.ad-table{display:flex;flex-direction:column}
.ad-tr{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(0,1fr) 64px minmax(0,1.2fr);gap:10px;align-items:center;padding:10px 0;border-top:1px solid #F0F2F6;font-size:13px;color:#2B3555}
.ad-th{border-top:0;padding-top:0;font-size:11.5px;font-weight:700;color:#8A94AD;text-transform:uppercase;letter-spacing:.5px}
.ad-doc{display:flex;align-items:center;gap:9px;min-width:0}
.ad-doc>em{font-style:normal;font-size:11.5px;font-weight:800;color:#8A94AD;width:14px;flex-shrink:0}
.ad-doc>span{min-width:0}
.ad-doc b{display:block;font-size:13.5px;color:#111A35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-doc small{display:block;font-size:11.5px;color:#7A849E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-sys{font-style:normal;font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:999px;text-transform:capitalize;white-space:nowrap}
.ad-rate{display:inline-flex;align-items:center;gap:4px;font-weight:700;color:#B45309}
.ad-rate svg{fill:#F59E0B;color:#F59E0B}
.ad-earn b{display:block;font-size:13px;color:#111A35}
.ad-earn i{display:block;height:5px;border-radius:9px;background:#EEF1F6;margin-top:5px;overflow:hidden}
.ad-earn em{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#2F6FED,#60A5FA)}
.ad-seeall{display:inline-flex;align-items:center;gap:5px;border:1px solid #E3E8F0;background:#fff;color:#2F6FED;font:700 12.5px ${F};padding:6px 11px;border-radius:9px;cursor:pointer;white-space:nowrap}
.ad-recent{display:flex;flex-direction:column}
.ad-recent>div{display:flex;align-items:center;gap:11px;padding:10px 0;border-top:1px solid #F0F2F6}
.ad-recent>div:first-child{border-top:0;padding-top:2px}
.ad-recent>div>div:nth-child(2){flex:1;min-width:0}
.ad-recent b{display:block;font-size:13.5px;color:#111A35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-recent small{display:block;font-size:11.5px;color:#7A849E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-recent-r{text-align:right;flex-shrink:0}
.ad-st{display:inline-block;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;text-transform:capitalize;white-space:nowrap}
.ad-empty{padding:20px 0;text-align:center;font-size:13px;color:#8A94AD}
.ad-attn{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ad-attn button{display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:11px;border-radius:12px;border:1px solid #EDF0F5;background:#FAFBFD;cursor:pointer;text-align:left;font-family:${F};transition:border-color .15s,transform .15s}
.ad-attn button:hover{border-color:#C9D6F5;transform:translateY(-1px)}
.ad-attn button.zero{opacity:.6}
.ad-attn span{width:30px;height:30px;border-radius:9px;display:grid;place-items:center}
.ad-attn small{font-size:11.5px;color:#5B6582;line-height:1.3}
.ad-attn b{font-size:19px;font-weight:800;color:#111A35}
.ad-money{display:flex;flex-direction:column;gap:11px}
.ad-money-l{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#2B3555;margin-bottom:5px}
.ad-money-l span{display:flex;align-items:center;gap:7px}
.ad-money-l i{width:8px;height:8px;border-radius:50%}
.ad-money-l b{font-weight:800}
.ad-bar{height:7px;border-radius:9px;background:#EEF1F6;overflow:hidden}
.ad-bar em{display:block;height:100%;border-radius:9px}
.ad-pay{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:7px 10px;border-radius:9px;margin-top:2px}
.ad-pay.ok{background:#F0FDF4;color:#15803D}.ad-pay.off{background:#FFF7ED;color:#C2410C}
.ad-sysbars{display:flex;flex-direction:column;gap:11px}
.ad-sysbars>div{display:grid;grid-template-columns:96px minmax(0,1fr) 30px;align-items:center;gap:10px;font-size:13px}
.ad-sysbars span{text-transform:capitalize;color:#2B3555}
.ad-sysbars b{text-align:right}
.ad-sys-foot{display:flex !important;align-items:center;gap:6px;font-size:12px;color:#7A849E;border-top:1px solid #EDF0F5;padding-top:10px;margin-top:2px}
.ad-skel{border-radius:12px;background:linear-gradient(90deg,#F2F4F8,#FAFBFD,#F2F4F8);background-size:200% 100%;animation:adsk 1.4s infinite}
@keyframes adsk{to{background-position:-200% 0}}
.ad-tabpage{min-height:300px}
.ad-scrim{display:none}
@media(max-width:1180px){.ad-row4{grid-template-columns:1fr 1fr}.ad-row4>div:last-child{grid-column:1/-1}}
@media(max-width:1060px){.ad-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.ad-kpis>div:nth-child(3):before{display:none}.ad-kpis>div:nth-child(n+3){border-top:1px solid #EDF0F5}.ad-row2,.ad-row3{grid-template-columns:1fr}}
@media(max-width:900px){
 .ad-side{position:fixed;left:0;top:0;bottom:0;transform:translateX(-102%);transition:transform .25s ease;box-shadow:12px 0 40px rgba(0,0,0,.3)}
 .ad-side.open{transform:none}
 .ad-side-x{display:grid}
 .ad-scrim{display:block;position:fixed;inset:0;background:rgba(11,20,55,.45);z-index:1150}
 .ad-burger{display:grid}
 .ad-top{padding:10px 14px}
 .ad-content{padding:16px 14px 32px}
}
@media(max-width:640px){
 .ad-search kbd{display:none}
 .ad-search{flex:1;width:auto;min-width:0}
 .ad-top{gap:8px}
 .ad-top-r{gap:2px}
 .ad-top-r .ad-ava{display:none}
 .ad-hello{align-items:flex-start}
 .ad-hello-r{width:100%}.ad-hello-r .ad-select{flex:1}.ad-hello-r select{width:100%}
 .ad-kpis{grid-template-columns:1fr 1fr}
 .ad-kpis>div{padding:14px}
 .ad-kpi-v{margin-top:12px}.ad-kpi-v b{font-size:21px}
 .ad-row4{grid-template-columns:1fr}
 .ad-card{padding:15px 14px}
 .ad-chart svg{height:210px}
 .ad-tip{min-width:128px;padding:7px 9px}
 .ad-tr{grid-template-columns:minmax(0,1fr) auto;row-gap:4px}
 .ad-tr>span:nth-child(2){display:none}
 .ad-tr>span:nth-child(3){display:none}
 .ad-th>span:nth-child(4){text-align:right}
 .ad-earn{text-align:right;min-width:90px}
}
`;
