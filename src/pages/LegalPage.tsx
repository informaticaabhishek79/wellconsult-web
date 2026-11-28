import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { ArrowLeft, CalendarDays, ListOrdered, FileText, ShieldCheck, Printer } from 'lucide-react';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

/** Adds anchors to the policy's headings so we can list them as "On this page". */
function withContents(html: string, title: string) {
  try {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const root = doc.body.firstElementChild as HTMLElement;
    const first = root.firstElementChild;
    if (first && /^H[12]$/.test(first.tagName) && first.textContent?.trim().toLowerCase() === title.trim().toLowerCase()) first.remove();
    const toc: { id: string; text: string; level: number }[] = [];
    root.querySelectorAll('h2,h3').forEach((h, i) => {
      const id = `sec-${i + 1}`;
      h.id = id;
      toc.push({ id, text: h.textContent || '', level: h.tagName === 'H2' ? 2 : 3 });
    });
    return { html: root.innerHTML, toc };
  } catch { return { html, toc: [] }; }
}

export default function LegalPage({ slug, onBack }: { slug: string; onBack: () => void }) {
  const { data: page, isLoading, isError } = useQuery({
    queryKey: ['legal-page', slug],
    queryFn: async () => {
      const { data } = await fetch(`https://doctors.deemona.com/api/v1/legal/${slug}`).then(r => r.json()).then(d => ({ data: d }));
      return data.data;
    },
  });
  const doc = useMemo(() => page ? withContents(page.content || '', page.title || '') : null, [page]);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="lg-page">
      <style>{CSS}</style>
      <button className="lg-back" onClick={onBack}><ArrowLeft size={16} /> Back</button>

      {isLoading && <div className="lg-state"><span className="lg-spin" /> Loading…</div>}
      {isError && <div className="lg-state"><span className="lg-state-icon"><FileText size={24} /></span>Page not found.</div>}

      {page && doc && (
        <>
          <section className="lg-hero">
            <div className="lg-hero-text">
              <span className="lg-eyebrow"><ShieldCheck size={13} /> Deemona Doctors · Policy</span>
              <h1>{page.title}</h1>
              <div className="lg-meta">
                <span><CalendarDays size={14} /> Last updated: {new Date(page.updated_at).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' })}</span>
                <button onClick={() => window.print()}><Printer size={14} /> Print</button>
              </div>
            </div>
            <StockPhoto src={PHOTOS.clinic} w={800} alt="Doctor at work" className="lg-hero-photo" position="center 30%" />
          </section>

          <div className={`lg-body ${doc.toc.length > 1 ? '' : 'single'}`}>
            {doc.toc.length > 1 && (
              <aside className="lg-toc">
                <div className="lg-toc-title"><ListOrdered size={15} /> On this page</div>
                {doc.toc.map(t => <button key={t.id} className={t.level === 3 ? 'sub' : ''} onClick={() => go(t.id)}>{t.text}</button>)}
              </aside>
            )}
            <article className="lg-content" dangerouslySetInnerHTML={{ __html: doc.html }} />
          </div>
        </>
      )}
    </div>
  );
}

const CSS = `
.lg-page{max-width:1120px;margin:0 auto;padding:24px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.lg-page *{box-sizing:border-box}
.lg-back{display:inline-flex;align-items:center;gap:6px;border:1px solid #E9E3FB;background:#fff;color:#5B21B6;font:700 13.5px Inter,ui-sans-serif,system-ui;padding:8px 14px;border-radius:11px;cursor:pointer;margin-bottom:16px;box-shadow:0 4px 12px rgba(40,30,110,.05)}
.lg-back:hover{background:#F7F4FF}
.lg-state{display:flex;flex-direction:column;align-items:center;gap:10px;padding:70px 16px;color:#6B6890;font-size:15px;background:#fff;border:1px solid #ECE8F7;border-radius:22px}
.lg-state-icon{width:54px;height:54px;border-radius:17px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center}
.lg-spin{width:26px;height:26px;border-radius:50%;border:3px solid #E9E3FB;border-top-color:#7C3AED;animation:lgspin .8s linear infinite}
@keyframes lgspin{to{transform:rotate(360deg)}}
.lg-hero{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(220px,.65fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:20px}
.lg-hero-text{padding:30px 32px}
.lg-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.lg-hero h1{font-size:clamp(26px,3.6vw,38px);letter-spacing:-.9px;margin:14px 0 14px;color:#fff;font-weight:850;line-height:1.15;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.lg-meta{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.lg-meta span,.lg-meta button{display:inline-flex;align-items:center;gap:7px;font-size:13px;color:#EDE9FE;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);padding:7px 12px;border-radius:10px;font-family:inherit}
.lg-meta button{cursor:pointer;font-weight:700}
.lg-hero-photo{min-height:220px}
.lg-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.6),rgba(91,59,234,0) 45%)}
.lg-body{display:grid;grid-template-columns:240px minmax(0,1fr);gap:18px;align-items:start}
.lg-body.single{grid-template-columns:1fr}
.lg-toc{position:sticky;top:20px;background:#fff;border:1px solid #ECE8F7;border-radius:20px;padding:16px;box-shadow:0 6px 18px rgba(40,30,110,.05);max-height:calc(100vh - 40px);overflow-y:auto}
.lg-toc-title{display:flex;align-items:center;gap:7px;font-size:12px;letter-spacing:1px;text-transform:uppercase;font-weight:800;color:#7C3AED;margin-bottom:8px}
.lg-toc button{display:block;width:100%;text-align:left;border:0;background:none;font:600 13px Inter,ui-sans-serif,system-ui;color:#4A4870;padding:7px 9px;border-radius:9px;cursor:pointer;line-height:1.35}
.lg-toc button.sub{padding-left:20px;font-weight:500;color:#6B6890;font-size:12.5px}
.lg-toc button:hover{background:#F5F1FF;color:#5B21B6}
.lg-content{background:#fff;border:1px solid #ECE8F7;border-radius:24px;padding:32px 38px;box-shadow:0 10px 28px rgba(40,30,110,.06);font-size:15px;line-height:1.8;color:#3F3D63;min-width:0;overflow-wrap:anywhere}
.lg-content h2{font-size:22px;color:#1B1446;letter-spacing:-.3px;margin:1.4em 0 .4em;scroll-margin-top:20px;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.lg-content h3{font-size:17px;color:#1B1446;margin:1.5em 0 .3em;padding-left:12px;border-left:3px solid #8B5CF6;scroll-margin-top:20px;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.lg-content>*:first-child{margin-top:0}
.lg-content p{margin:.5em 0}
.lg-content ul,.lg-content ol{padding-left:22px;margin:.5em 0}
.lg-content li{margin:.3em 0}
.lg-content li::marker{color:#7C3AED}
.lg-content strong{color:#1B1446}
.lg-content a{color:#6D28D9;font-weight:600}
@media print{.lg-back,.lg-toc,.lg-hero-photo,.lg-meta button{display:none!important}.lg-hero{background:none;color:#000;box-shadow:none}.lg-hero h1{color:#000}.lg-body{grid-template-columns:1fr}.lg-content{border:0;box-shadow:none;padding:0}}
@media(max-width:860px){.lg-hero{grid-template-columns:1fr}.lg-hero-photo{min-height:150px;order:-1}.lg-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}.lg-body{grid-template-columns:1fr}.lg-toc{position:static;max-height:none}}
@media(max-width:600px){.lg-hero-text{padding:22px 18px}.lg-content{padding:22px 18px;font-size:14.5px}}
`;
