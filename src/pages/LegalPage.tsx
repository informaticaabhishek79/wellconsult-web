import { useQuery } from '@tanstack/react-query';
import { api } from '../api';

export default function LegalPage({ slug, onBack }: { slug: string; onBack: () => void }) {
  const { data: page, isLoading, isError } = useQuery({
    queryKey: ['legal-page', slug],
    queryFn: async () => {
      const { data } = await fetch(`https://doctors.deemona.com/api/v1/legal/${slug}`).then(r => r.json()).then(d => ({ data: d }));
      return data.data;
    },
  });

  return (
    <div className="dd-legal" style={{ maxWidth: 800, margin: '0 auto', padding: '28px 24px', fontFamily: 'var(--font-body)' }}>
      
<style>{`
.dd-legal{--primary:#6D4AE8;--primary-light:#F1EDFF;--primary-dark:#4C3BB0;max-width:1000px!important;padding:34px 24px!important;font-family:var(--font-body);color:#1b254e}
.dd-legal>.dd-legal-doc{background:linear-gradient(135deg,#171b49,#29276b 65%,#433c91)!important;color:#fff!important;padding:30px 34px!important;border-radius:26px!important;box-shadow:0 18px 45px #25235b30!important;margin-top:8px}
.dd-legal h1{font-size:clamp(28px,4vw,40px)!important;letter-spacing:-1px!important;color:#fff!important;line-height:1.15!important}
.dd-legal-date{color:#d9d9ff!important}
.dd-legal>.dd-legal-doc>.dd-legal-body{background:#fff!important;color:#283052!important;border:1px solid #e7e9f7!important;border-radius:20px!important;padding:34px 38px!important;box-shadow:0 10px 35px #11183e12!important}
.dd-legal button{font-weight:750!important}
.dd-legal button:hover{transform:translateX(-2px)}
.dd-legal a{color:#6555d9}
.dd-legal h2,.dd-legal h3{color:#22275a;margin-top:1.6em}
@media(max-width:640px){.dd-legal{padding:22px 14px!important}.dd-legal>.dd-legal-doc{padding:22px 18px!important}.dd-legal>.dd-legal-doc>.dd-legal-body{padding:22px 18px!important}}
`}</style>

      <button onClick={onBack} style={{ display:'flex', alignItems:'center', gap:6, background:'none', border:'none', color:'var(--primary)', cursor:'pointer', fontSize:14, fontWeight:500, marginBottom:24, padding:0 }}>
        ← Back
      </button>

      {isLoading && <div style={{ textAlign:'center', padding:60, color:'var(--text-muted)' }}>Loading...</div>}
      {isError && <div style={{ textAlign:'center', padding:60 }}><div style={{ fontSize:48, marginBottom:12 }}>📄</div><div style={{ fontSize:16, color:'var(--text-muted)' }}>Page not found.</div></div>}

      {page && (
        <div className="dd-legal-doc">
          <h1 style={{ fontFamily:'var(--font-display)', fontSize:32, fontWeight:700, color:'var(--text-primary)', marginBottom:8 }}>{page.title}</h1>
          <div className="dd-legal-date" style={{ fontSize:13, color:'var(--text-muted)', marginBottom:28 }}>
            Last updated: {new Date(page.updated_at).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' })}
          </div>
          <div className="dd-legal-body" style={{ background:'#fff', borderRadius:'var(--r-xl)', border:'1px solid var(--border)', padding:'32px 36px', lineHeight:1.8, color:'var(--text-primary)', fontSize:15 }}
            dangerouslySetInnerHTML={{ __html: page.content }}/>
        </div>
      )}
    </div>
  );
}
