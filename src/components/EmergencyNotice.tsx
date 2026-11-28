import { Phone, Siren, MapPin, Video } from 'lucide-react';
import { useT } from '../i18n';

/* Shown wherever a patient might look for "emergency" care.
   Deemona Doctors is not an emergency service: we point to 112 and in-person care first. */
export default function EmergencyNotice({ onNav, compact }: { onNav?: (path: string, state?: any) => void; compact?: boolean }) {
  const t = useT();
  const btn: any = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: compact ? '7px 12px' : '9px 14px', borderRadius: 10, fontSize: 13, fontWeight: 700, textDecoration: 'none', cursor: 'pointer', border: 'none' };
  return (
    <div role="note" style={{ padding: compact ? '12px 14px' : '16px 20px', borderRadius: 16, background: '#FEF2F2', border: '1px solid #FECACA', marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: compact ? 14 : 15, fontWeight: 800, color: '#991B1B' }}>
        <Siren size={18} /> {t('Medical emergency? Call 112 now')}
      </div>
      {!compact && (
        <div style={{ fontSize: 13, color: '#7F1D1D', lineHeight: 1.55, margin: '6px 0 12px' }}>
          Chest pain, trouble breathing, stroke signs, severe bleeding, unconsciousness or a seizure need in-person emergency care. Go to the nearest emergency department; do not wait for an online consultation. Deemona Doctors does not handle medical emergencies.
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: compact ? 8 : 0 }}>
        <a href="tel:112" style={{ ...btn, background: '#DC2626', color: '#fff' }}><Phone size={14} /> {t('Call 112')}</a>
        <a href="tel:108" style={{ ...btn, background: '#fff', color: '#991B1B', border: '1px solid #FCA5A5' }}><Phone size={14} /> {t('Ambulance 108')}</a>
        {onNav && <button onClick={() => onNav('/doctors', { near: true })} style={{ ...btn, background: '#fff', color: '#991B1B', border: '1px solid #FCA5A5' }}><MapPin size={14} /> {t('Nearest hospitals & trauma centres')}</button>}
        {onNav && !compact && <button onClick={() => onNav('/online')} style={{ ...btn, background: 'none', color: '#7F1D1D', textDecoration: 'underline', padding: '9px 4px' }}><Video size={14} /> {t('Not an emergency? Talk to a doctor online')}</button>}
      </div>
    </div>
  );
}
