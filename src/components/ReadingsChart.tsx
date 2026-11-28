/* Small dependency-free line chart for health readings (one or two series, e.g. BP upper/lower). */
export default function ReadingsChart({ points, band, height = 150, color = '#0A7B6C', color2 = '#7C3AED' }: {
  points: { t: number; v: number; v2?: number | null }[];
  band?: [number, number];          // shaded normal range
  height?: number; color?: string; color2?: string;
}) {
  const W = 380, H = height, L = 30, R = 8, T = 8, B = 18;
  if (points.length === 0) return null;
  const vals = points.flatMap(p => [p.v, p.v2 ?? p.v]).concat(band || []);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.15 || 5; lo = Math.floor(lo - pad); hi = Math.ceil(hi + pad);
  const t0 = points[0].t, t1 = points[points.length - 1].t || t0 + 1;
  const x = (t: number) => L + (t1 === t0 ? (W - L - R) / 2 : ((t - t0) / (t1 - t0)) * (W - L - R));
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const path = (k: 'v' | 'v2') => points.filter(p => p[k] != null).map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p[k] as number).toFixed(1)}`).join(' ');
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const fmt = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const has2 = points.some(p => p.v2 != null);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Readings over time" style={{ display: 'block' }}>
      {band && <rect x={L} y={y(band[1])} width={W - L - R} height={Math.max(0, y(band[0]) - y(band[1]))} fill="#16A34A" opacity={0.08} />}
      {ticks.map(v => (
        <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#E2E8F0" strokeWidth={1} />
          <text x={L - 6} y={y(v) + 4} fontSize={11} fill="#94A3B8" textAnchor="end">{v}</text></g>
      ))}
      <text x={L} y={H - 5} fontSize={11} fill="#94A3B8">{fmt(t0)}</text>
      {t1 !== t0 && <text x={W - R} y={H - 5} fontSize={11} fill="#94A3B8" textAnchor="end">{fmt(t1)}</text>}
      <path d={path('v')} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" />
      {has2 && <path d={path('v2')} fill="none" stroke={color2} strokeWidth={2.2} strokeLinejoin="round" />}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(p.t)} cy={y(p.v)} r={3.2} fill="#fff" stroke={color} strokeWidth={2}><title>{`${fmt(p.t)}: ${p.v}${p.v2 != null ? '/' + p.v2 : ''}`}</title></circle>
          {p.v2 != null && <circle cx={x(p.t)} cy={y(p.v2)} r={3.2} fill="#fff" stroke={color2} strokeWidth={2} />}
        </g>
      ))}
    </svg>
  );
}
