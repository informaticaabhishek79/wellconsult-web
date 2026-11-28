import HealthTimeline from '../components/HealthTimeline';
import { useT } from '../i18n';

export default function TimelinePage({ onOpenAppointment }: { onOpenAppointment: (id: string) => void }) {
  const t = useT();
  return (
    <div className="page-bg" style={{ padding: '28px 24px', fontFamily: 'var(--font-body)' }}>
      <div style={{ maxWidth: 820, margin: '0 auto' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 800, color: '#0F1F4B', margin: 0 }}>{t('Health timeline')}</h1>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>Your consultations, symptoms, care plans, prescriptions and reports in one place. Doctors you consult can see it to understand your history.</div>
        <HealthTimeline onOpen={i => { if (['appointment', 'assessment', 'care_plan'].includes(i.type)) onOpenAppointment(i.ref); }} />
      </div>
    </div>
  );
}
