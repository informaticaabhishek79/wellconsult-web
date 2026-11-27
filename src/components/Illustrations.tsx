import { Heart } from 'lucide-react';

/* Illustrated people (no photos needed) */
export type PersonProps = { skin:string; hair:string; coat:string; shirt?:string; long?:boolean; steth?:boolean; bg?:string; x?:number; y?:number; w?:number; h?:number };
export function Person({ skin, hair, coat, shirt = '#fff', long, steth, x, y, w, h }: PersonProps) {
  return (
    <svg viewBox="0 0 200 240" x={x} y={y} width={w} height={h} overflow="visible">
      {long && <path d="M58 98C48 150 56 176 78 180L84 110Z M142 98C152 150 144 176 122 180L116 110Z" fill={hair} />}
      <path d="M8 240C8 172 56 152 100 152S192 172 192 240Z" fill={coat} />
      <path d="M78 152L100 196L122 152Z" fill={shirt} />
      <rect x="87" y="120" width="26" height="40" rx="10" fill={skin} />
      <ellipse cx="100" cy="92" rx="36" ry="42" fill={skin} />
      {long
        ? <path d="M62 92C54 36 146 36 138 92C134 68 120 56 100 56S66 68 62 92Z" fill={hair} />
        : <path d="M64 88C60 44 140 44 136 88C130 66 118 60 100 60S70 66 64 88Z" fill={hair} />}
      <circle cx="86" cy="96" r="3.2" fill="#2B2623" /><circle cx="114" cy="96" r="3.2" fill="#2B2623" />
      <path d="M88 112C95 120 105 120 112 112" fill="none" stroke="#9B4A3A" strokeWidth="3" strokeLinecap="round" />
      {steth && <><path d="M76 154C66 196 134 196 124 154" fill="none" stroke="#33433F" strokeWidth="4" strokeLinecap="round" /><circle cx="100" cy="198" r="8" fill="#C9D3D8" stroke="#33433F" strokeWidth="3" /></>}
    </svg>
  );
}

export function Tile({ children, bg, label, style }: { children: any; bg: string; label: string; style?: any }) {
  return (
    <div style={{ position:'relative', borderRadius:22, overflow:'hidden', background:bg, boxShadow:'0 10px 28px rgba(30,64,120,.14)', minHeight:150, ...style }}>
      {children}
      <div style={{ position:'absolute', left:12, top:12, display:'flex', alignItems:'center', gap:6, fontSize:12, fontWeight:700, color:'#fff', background:'rgba(15,31,75,.55)', backdropFilter:'blur(4px)', padding:'5px 10px', borderRadius:999 }}>
        <Heart size={13} fill="#fff" /> {label}
      </div>
    </div>
  );
}

