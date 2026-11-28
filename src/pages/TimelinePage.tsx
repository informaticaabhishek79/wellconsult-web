import HealthTimeline from '../components/HealthTimeline';
import { useT } from '../i18n';
import { Activity, CalendarDays, ClipboardList, HeartPulse, Pill, FileText, ShieldCheck, Route } from 'lucide-react';
import StockPhoto, { PEXELS } from '../components/StockPhoto';

const KINDS = [
  { Icon: CalendarDays, label: 'Consultations', c: '#2563EB' },
  { Icon: ClipboardList, label: 'Symptoms', c: '#B45309' },
  { Icon: HeartPulse, label: 'Care plans', c: '#0A7B6C' },
  { Icon: Pill, label: 'Prescriptions', c: '#7C3AED' },
  { Icon: FileText, label: 'Reports', c: '#0369A1' },
];

export default function TimelinePage({ onOpenAppointment }: { onOpenAppointment: (id: string) => void }) {
  const t = useT();
  return (
    <div className="tl-page">
      <style>{CSS}</style>

      <section className="tl-hero">
        <div className="tl-hero-text">
          <span className="tl-eyebrow"><Route size={13} /> Your health journey</span>
          <h1>{t('Health timeline')}</h1>
          <p>One connected view of your care, from first consultation to follow-up.</p>
          <div className="tl-kinds">
            {KINDS.map(k => <span key={k.label}><i style={{ background: k.c }}><k.Icon size={12} /></i>{k.label}</span>)}
          </div>
        </div>
        <StockPhoto src={PEXELS.consultTablet} w={1000} alt="Doctor reviewing a patient's history on a tablet" className="tl-hero-photo" position="center 30%">
          <div className="tl-photo-chip"><ShieldCheck size={15} /> Shared only with doctors you consult</div>
        </StockPhoto>
      </section>

      <div className="tl-note">
        <span><Activity size={18} /></span>
        <div>
          <b>Your care, in context</b>
          <small>Your consultations, symptoms, care plans, prescriptions and reports in one place. Doctors you consult can see it to understand your history.</small>
        </div>
      </div>

      <section className="tl-card">
        <div className="tl-card-head"><div className="tl-kicker">Newest first</div><h2>Everything that's happened</h2></div>
        <HealthTimeline onOpen={i => { if (['appointment', 'assessment', 'care_plan'].includes(i.type)) onOpenAppointment(i.ref); }} />
      </section>
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,sans-serif';
const CSS = `
.tl-page{--primary:#7C3AED;--primary-light:#F3EEFF;--border:#E6E1F4;max-width:1000px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:${F}}
.tl-page *{box-sizing:border-box}
.tl-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(250px,.8fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:16px}
.tl-hero-text{padding:30px 32px;min-width:0}
.tl-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.tl-hero h1{font-size:34px;letter-spacing:-.9px;margin:14px 0 6px;color:#fff;font-weight:850;font-family:${F}}
.tl-hero p{font-size:14.5px;line-height:1.6;color:#E4DDFF;margin:0 0 18px;max-width:440px}
.tl-kinds{display:flex;flex-wrap:wrap;gap:7px}
.tl-kinds span{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#fff;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);padding:5px 10px 5px 5px;border-radius:999px}
.tl-kinds i{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;color:#fff}
.tl-hero-photo{min-height:250px}
.tl-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.tl-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.tl-note{display:flex;align-items:flex-start;gap:13px;margin-bottom:16px;padding:15px 18px;background:#fff;border:1px solid #ECE8F7;border-radius:18px;box-shadow:0 6px 20px rgba(40,30,110,.05)}
.tl-note>span{width:38px;height:38px;flex:none;border-radius:12px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center}
.tl-note b{display:block;font-size:14px;margin:1px 0 3px}
.tl-note small{display:block;font-size:13px;line-height:1.55;color:#6B6890}
.tl-card{background:#fff;border:1px solid #ECE8F7;border-radius:24px;padding:22px;box-shadow:0 10px 28px rgba(40,30,110,.06)}
.tl-card-head{margin-bottom:14px}
.tl-kicker{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.tl-card h2{font-size:19px;margin:3px 0 0;font-weight:850;color:#1B1446;font-family:${F}}
@media(max-width:820px){.tl-hero{grid-template-columns:1fr}.tl-hero-photo{min-height:180px;order:-1}.tl-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}}
@media(max-width:600px){.tl-hero-text{padding:22px 18px}.tl-hero h1{font-size:27px}.tl-card{padding:16px 13px}}
`;
