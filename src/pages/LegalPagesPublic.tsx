import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { FileText, Lock, Receipt, AlertTriangle, ClipboardCheck, Scale, BadgeCheck, MessageSquareWarning, Stethoscope, ArrowRight, Shield, Globe, User } from 'lucide-react';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

const CATEGORY_LABELS: Record<string, string> = {
  public: 'General',
  doctor: 'Doctor Portal',
  patient: 'Patient Portal',
};
const CATEGORY_ICONS: Record<string, any> = { public: Globe, doctor: Stethoscope, patient: User };

/** Picks an icon for a policy from words in its slug. */
export const policyIcon = (slug = '') => {
  const s = slug.toLowerCase();
  if (s.includes('privacy') || s.includes('confidential')) return { Icon: Lock, bg: '#EEF2FF', fg: '#4F46E5' };
  if (s.includes('refund')) return { Icon: Receipt, bg: '#ECFDF5', fg: '#059669' };
  if (s.includes('emergency')) return { Icon: AlertTriangle, bg: '#FEF2F2', fg: '#DC2626' };
  if (s.includes('consent')) return { Icon: ClipboardCheck, bg: '#F0F9FF', fg: '#0284C7' };
  if (s.includes('conduct') || s.includes('liability') || s.includes('suspension')) return { Icon: Scale, bg: '#FFF7ED', fg: '#EA580C' };
  if (s.includes('verification')) return { Icon: BadgeCheck, bg: '#ECFDF5', fg: '#059669' };
  if (s.includes('grievance') || s.includes('contact')) return { Icon: MessageSquareWarning, bg: '#FDF2F8', fg: '#DB2777' };
  if (s.includes('disclaimer') || s.includes('prescription') || s.includes('teleconsult')) return { Icon: Stethoscope, bg: '#F5F3FF', fg: '#7C3AED' };
  return { Icon: FileText, bg: '#F5F3FF', fg: '#7C3AED' };
};

export default function LegalPagesPublic({ onView }: { onView: (slug: string) => void }) {
  const [activeCategory, setActiveCategory] = useState('public');

  const { data: pages, isLoading } = useQuery({
    queryKey: ['legal-pages-public'],
    queryFn: async () => {
      const { data } = await api.get('/legal');
      return data.data as any[] || [];
    },
  });

  const categories = ['public', 'doctor', 'patient'];
  const filtered = (pages || []).filter((p: any) => p.category === activeCategory);
  const count = (c: string) => (pages || []).filter((p: any) => p.category === c).length;

  return (
    <div className="lp-page">
      <style>{CSS}</style>

      <section className="lp-hero">
        <div className="lp-hero-text">
          <span className="lp-eyebrow"><Shield size={13} /> Trust & transparency</span>
          <h1>Legal & Policies</h1>
          <p>Deemona Doctors's terms, policies and agreements — written to protect patients and doctors alike.</p>
          <div className="lp-tabs" role="tablist">
            {categories.map(cat => { const Icon = CATEGORY_ICONS[cat]; return (
              <button key={cat} role="tab" aria-selected={activeCategory === cat} className={activeCategory === cat ? 'on' : ''} onClick={() => setActiveCategory(cat)}>
                <Icon size={15} /> {CATEGORY_LABELS[cat]}{pages ? <span>{count(cat)}</span> : null}
              </button>); })}
          </div>
        </div>
        <StockPhoto src={PHOTOS.planner} w={900} alt="Notebook and planner on a desk" className="lp-hero-photo" position="center" />
      </section>

      {isLoading && <div className="lp-grid">{[0, 1, 2, 3].map(i => <div key={i} className="lp-card skel" />)}</div>}

      {!isLoading && filtered.length > 0 && (
        <div className="lp-grid">
          {filtered.map((page: any) => {
            const { Icon, bg, fg } = policyIcon(page.slug);
            return (
              <button key={page.id} className="lp-card" onClick={() => onView(page.slug)}>
                <span className="lp-icon" style={{ background: bg, color: fg }}><Icon size={20} /></span>
                <div className="lp-card-text">
                  <b>{page.title}</b>
                  <small>Updated {new Date(page.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
                </div>
                <span className="lp-arrow"><ArrowRight size={16} /></span>
              </button>
            );
          })}
        </div>
      )}
      {!isLoading && filtered.length === 0 && (
        <div className="lp-empty"><span><FileText size={24} /></span><b>No pages in this category yet.</b></div>
      )}

      <div className="lp-foot"><Shield size={16} /><span>Have a question about any of these? Raise it from <b>Help & complaints</b> in the menu and our grievance team will reply.</span></div>
    </div>
  );
}

const CSS = `
.lp-page{max-width:1120px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.lp-page *{box-sizing:border-box}
.lp-hero{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(240px,.75fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:22px}
.lp-hero-text{padding:30px 32px}
.lp-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.lp-hero h1{font-size:34px;letter-spacing:-.9px;margin:14px 0 6px;color:#fff;font-weight:850;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.lp-hero p{font-size:14.5px;line-height:1.6;color:#E4DDFF;margin:0 0 20px;max-width:470px}
.lp-tabs{display:inline-flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:15px;background:rgba(255,255,255,.14)}
.lp-tabs button{display:inline-flex;align-items:center;gap:7px;border:0;background:transparent;color:#EDE9FE;font:700 13.5px Inter,ui-sans-serif,system-ui;padding:9px 14px;border-radius:11px;cursor:pointer}
.lp-tabs button span{font-size:11px;background:rgba(255,255,255,.2);padding:2px 7px;border-radius:999px}
.lp-tabs button.on{background:#fff;color:#5B21B6;box-shadow:0 4px 12px rgba(30,20,90,.2)}
.lp-tabs button.on span{background:#F1ECFF;color:#6D28D9}
.lp-hero-photo{min-height:250px}
.lp-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.6),rgba(91,59,234,0) 45%)}
.lp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.lp-card{display:flex;align-items:center;gap:14px;text-align:left;background:#fff;border:1px solid #ECE8F7;border-radius:20px;padding:16px 18px;cursor:pointer;font-family:inherit;box-shadow:0 6px 18px rgba(40,30,110,.05);transition:.16s;min-height:78px}
.lp-card:hover{border-color:#CDBDF8;transform:translateY(-2px);box-shadow:0 14px 28px rgba(40,30,110,.1)}
.lp-card.skel{background:linear-gradient(90deg,#F4F1FC,#FBFAFF,#F4F1FC);border-color:#F1EEFA;cursor:default}
.lp-icon{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;flex-shrink:0}
.lp-card-text{flex:1;min-width:0}
.lp-card-text b{display:block;font-size:15px;color:#1B1446}
.lp-card-text small{display:block;font-size:12.5px;color:#8A87A8;margin-top:3px}
.lp-arrow{width:32px;height:32px;border-radius:10px;background:#F7F4FF;color:#6D28D9;display:grid;place-items:center;flex-shrink:0;transition:.16s}
.lp-card:hover .lp-arrow{background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff}
.lp-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:46px 16px;background:#fff;border:1px dashed #DCD5F0;border-radius:20px;text-align:center}
.lp-empty span{width:54px;height:54px;border-radius:17px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center}
.lp-empty b{font-size:15px;color:#5B5880}
.lp-foot{display:flex;align-items:center;gap:9px;margin-top:20px;font-size:13px;color:#5B5880;background:#FAF8FF;border:1px solid #EEE9FF;border-radius:14px;padding:12px 14px;line-height:1.5}
.lp-foot svg{color:#7C3AED;flex-shrink:0}.lp-foot b{color:#1B1446}
@media(max-width:860px){.lp-hero{grid-template-columns:1fr}.lp-hero-photo{min-height:170px;order:-1}.lp-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}.lp-grid{grid-template-columns:1fr}}
@media(max-width:600px){.lp-hero-text{padding:22px 18px}.lp-hero h1{font-size:27px}.lp-tabs{display:flex}.lp-tabs button{flex:1;justify-content:center;padding:9px 8px;font-size:12.5px}.lp-tabs button span{display:none}}
`;
