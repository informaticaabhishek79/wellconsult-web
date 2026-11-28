import { useState } from 'react';
import { Person } from './Illustrations';

const hash = (s = '') => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const SKINS = ['#F2C9A8', '#E0AC83', '#C68B61', '#A86F4C'];
const HAIR = ['#2B1B14', '#3B2A20', '#1C1C1C', '#5A3A28'];

/** Doctor's photo, or a friendly illustrated doctor if none was uploaded. */
export default function DoctorPhoto({ item, size, round }: { item: { doctor_name?: string; doctor_avatar?: string }; size: number; round?: boolean }) {
  const [broken, setBroken] = useState(false);
  const h = hash(item.doctor_name || '');
  return (
    <div style={{ width: size, height: size, borderRadius: round ? '50%' : size > 80 ? 22 : 18, overflow: 'hidden', flexShrink: 0, position: 'relative',
      background: 'linear-gradient(160deg,#EAF1FF 0%,#E9E4FF 100%)', boxShadow: 'inset 0 0 0 1px rgba(109,40,217,.06)' }}>
      {item.doctor_avatar && !broken
        ? <img src={item.doctor_avatar} alt={item.doctor_name} onError={() => setBroken(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <svg viewBox="0 0 200 200" width="100%" height="100%" aria-label={item.doctor_name}>
            <Person skin={SKINS[h % 4]} hair={HAIR[(h >> 3) % 4]} coat="#FFFFFF" shirt={['#93C5FD', '#C4B5FD', '#99F6E4'][(h >> 5) % 3]} long={(h >> 7) % 2 === 0} steth x={10} y={18} w={180} h={216} />
          </svg>}
    </div>
  );
}

