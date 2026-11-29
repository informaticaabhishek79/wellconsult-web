import { useState } from 'react';

/** Real photos used on the redesigned pages (Unsplash). */
export const PHOTOS = {
  earnings:  'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d',
  onboarding:'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d',
  admin:     'https://images.unsplash.com/photo-1551601651-2a8555f1a136',
  doctor:    'https://images.unsplash.com/photo-1559839734-2b71ea197ec2',
  clinic:    'https://images.unsplash.com/photo-1537368910025-700350fe46c7',
  family:    'https://images.unsplash.com/photo-1511895426328-dc8714191300',
  planner:   'https://images.unsplash.com/photo-1506784983877-45594afa4cbe',
};

/** Free Pexels photos (pexels.com licence: free to use, no attribution needed). */
const px = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`;
export const PEXELS = {
  rxDoctor:     px(8376266), // doctor explaining medication on an online consult
  onlineDoctor: px(8376236), // senior doctor in white coat, online consultation
  profileBanner:px(8376255),
  tabletDoctor: px(7088498), // doctor holding a tablet in a modern office
  consult:      px(4266930), // doctor and patient in consultation
  consultTablet:px(4266943),
  handshake:    px(8313224), // doctor shaking hands with a smiling patient
  stethoscope:  px(5214996), // female doctor with stethoscope
  heartCheck:   px(5215016),
  records:      px(6129444), // doctor discussing health records with a patient
  vitals:       px(8460083),
  careTeam:     px(6129507), // team of doctors and nurses smiling in a hospital
  tabletConsult:px(4266947), // clinician using a tablet during a consultation
};

export const photoUrl = (src: string, w = 900) =>
  src.includes('pexels.com') ? `${src}?auto=compress&cs=tinysrgb&w=${w}` : `${src}?auto=format&fit=crop&w=${w}&q=80`;

/** A photo that fills its box; if it cannot load, a soft purple gradient shows instead. */
export default function StockPhoto({ src, w = 900, alt = '', className, style, position = 'center', children }: {
  src: string; w?: number; alt?: string; className?: string; style?: React.CSSProperties; position?: string; children?: React.ReactNode;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={className} style={{ position: 'relative', overflow: 'hidden', background: 'linear-gradient(140deg,#5B3BEA 0%,#7C3AED 55%,#A78BFA 100%)', ...style }}>
      {!broken && (
        <img src={photoUrl(src, w)} alt={alt} loading="lazy" onError={() => setBroken(true)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: position }} />
      )}
      {children}
    </div>
  );
}
