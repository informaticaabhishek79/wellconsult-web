import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, ShieldCheck } from 'lucide-react';
import { api, ActAs } from '../api';
import { useT } from '../i18n';

const card: any = { background: '#fff', border: '1px solid #E6ECF5', borderRadius: 18, padding: 18, boxShadow: '0 2px 12px rgba(30,64,120,.05)' };
const inp: any = { padding: '9px 12px', borderRadius: 10, border: '1.5px solid var(--border)', fontSize: 14, fontFamily: 'var(--font-body)', boxSizing: 'border-box', width: '100%' };
const RELS = [['child', 'Child'], ['spouse', 'Spouse'], ['parent', 'Parent'], ['sibling', 'Brother / sister'], ['grandparent', 'Grandparent'], ['grandchild', 'Grandchild'], ['other', 'Other']];
const ageOf = (dob: string) => { if (!dob) return null; const d = new Date(dob + 'T00:00:00'), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--; return a; };

export default function FamilyPage() {
  const t = useT();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['family'], queryFn: async () => (await api.get('/family')).data.data });
  const [f, setF] = useState<any>({ full_name: '', relation: 'child', date_of_birth: '', gender: '', consent: false });
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState('');
  const act = ActAs.get();
  const age = ageOf(f.date_of_birth);
  const minor = age != null && age < 18;
  const refresh = () => qc.invalidateQueries({ queryKey: ['family'] });

  const add = async () => {
    setErr('');
    try { await api.post('/family', f); setF({ full_name: '', relation: 'child', date_of_birth: '', gender: '', consent: false }); setAdding(false); refresh(); }
    catch (e: any) { setErr(e?.response?.data?.error?.message || 'Could not add.'); }
  };
  const remove = async (m: any) => {
    if (!window.confirm(`Remove ${m.full_name}? You will no longer be able to book for them or see their records. Their past records are kept as the law requires.`)) return;
    await api.delete(`/family/${m.user_id}`).catch(() => {});
    if (act?.id === m.user_id) { ActAs.set(null); window.location.reload(); return; }
    refresh();
  };
  const renew = async (m: any) => {
    if (!window.confirm(`${m.full_name} is now an adult. Confirm that they have agreed to you booking consultations and managing their health records.`)) return;
    await api.patch(`/family/${m.user_id}`, { renew_consent: true }).catch(e => alert(e?.response?.data?.error?.message || 'Failed'));
    refresh();
  };
  const actFor = (m: any) => { ActAs.set(m ? { id: m.user_id, name: m.full_name } : null); window.location.reload(); };

  return (
    <div className="page-bg family-page" style={{ padding: '30px 24px 56px', fontFamily: 'var(--font-body)' }}>
      <style>{`
        .family-page{color:#18234A;background:#F7F8FC}
        .family-shell{max-width:1120px;margin:0 auto}
        .family-hero{display:grid;grid-template-columns:1.1fr .9fr;min-height:250px;overflow:hidden;border-radius:28px;background:radial-gradient(circle at 12% 0%,rgba(128,101,255,.42),transparent 34%),linear-gradient(120deg,#111A39,#273A78);box-shadow:0 22px 55px rgba(24,35,74,.15);margin-bottom:26px}
        .family-hero-copy{padding:34px 38px;display:flex;flex-direction:column;justify-content:center;color:#fff}
        .family-hero-copy h1{font-size:clamp(28px,3.3vw,40px);line-height:1.1;letter-spacing:-.04em;margin:0 0 12px;font-weight:850}
        .family-hero-copy p{font-size:14px;line-height:1.7;color:#DCE2FA;max-width:520px;margin:0}
        .family-hero-photo{position:relative;min-height:250px;background:linear-gradient(140deg,#3B3B83,#7657F6)}
        .family-hero-photo img{width:100%;height:100%;object-fit:cover;object-position:center;display:block}
        .family-hero-photo:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#1A2854 0%,rgba(26,40,84,.12) 55%,rgba(26,40,84,.02))}
        .family-card{background:#fff!important;border:1px solid #E7EAF4!important;border-radius:21px!important;box-shadow:0 8px 26px rgba(24,35,74,.055)!important}
        .family-member{transition:transform .18s ease,box-shadow .18s ease}
        .family-member:hover{transform:translateY(-2px);box-shadow:0 15px 32px rgba(24,35,74,.09)!important}
        .family-primary{background:linear-gradient(115deg,#7657F6,#315BEA)!important;border:0!important;color:#fff!important;border-radius:12px!important}
        .family-secondary{border-radius:12px!important}
        .family-page input:not([type=checkbox]),.family-page select{min-height:42px;border:1px solid #DDE2F0!important;border-radius:11px!important;background:#fff}
        .family-page input:focus,.family-page select:focus{outline:2px solid rgba(118,87,246,.18);border-color:#927FFF!important}
        @media(max-width:720px){.family-hero{grid-template-columns:1fr}.family-hero-photo{min-height:160px;max-height:180px;order:-1}.family-hero-photo:after{background:linear-gradient(0deg,#1A2854 0%,rgba(26,40,84,.02) 75%)}.family-hero-copy{padding:24px}}
      `}</style>
      <div className="family-shell">
        <section className="family-hero">
          <div className="family-hero-copy">
            <div style={{fontSize:11,fontWeight:800,letterSpacing:'.15em',textTransform:'uppercase',color:'#BDB2FF',marginBottom:12}}>Deemona Doctors · Family care</div>
            <h1>One place to care for everyone you love.</h1>
            <p>Manage family profiles, book consultations on their behalf and keep health records connected—with consent and control at every step.</p>
          </div>
          <div className="family-hero-photo"><img src="https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=1000&q=85" alt="Family spending time together" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} /></div>
        </section>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 23, fontWeight: 800, color: '#18234A', margin: '0 0 6px' }}>{t('Family members')}</h2>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>Book consultations and keep health records for up to {data?.max_members || 4} family members. Switch who you're acting for from "{t('Booking for')}" in the menu. Your plan's discounts and free consultations are shared.</div>

        {act && <div className="family-card" style={{ ...card, background: '#F3F0FF', borderColor: '#DCD5FF', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1, fontSize: 14, color: '#3F3486' }}>{t('You are acting for')} <b>{act.name}</b>.</div>
          <button onClick={() => actFor(null)} style={{ padding: '8px 14px', borderRadius: 11, border: '1px solid #B9A9FF', background: '#fff', color: '#5B47D6', fontWeight: 700, cursor: 'pointer' }}>{t('Switch back to me')}</button>
        </div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
          {(data?.members || []).map((m: any) => (
            <div key={m.user_id} className="family-card family-member" style={{ ...card, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: 20 }}>
              <div style={{ width: 46, height: 46, borderRadius: 15, background: 'linear-gradient(135deg,#EDE8FF,#E0E8FF)', color: '#5B47D6', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>{m.full_name.split(' ').map((w: string) => w[0]).slice(0, 2).join('')}</div>
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontSize: 15.5, fontWeight: 800, color: '#0F1F4B' }}>{m.full_name}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}><span style={{ textTransform: 'capitalize' }}>{m.relation}</span> · {m.age} yrs{m.gender ? <> · <span style={{ textTransform: 'capitalize' }}>{m.gender}</span></> : ''}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}><ShieldCheck size={12} style={{ verticalAlign: -2 }} /> {m.consent_type === 'guardian' ? 'Guardian consent' : 'Their consent'} recorded {new Date(m.consent_at).toLocaleDateString('en-IN')}</div>
              </div>
              {m.consent_needed
                ? <button onClick={() => renew(m)} style={{ padding: '8px 12px', borderRadius: 10, border: 'none', background: '#F59E0B', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Record their consent (now 18+)</button>
                : act?.id === m.user_id
                  ? <span style={{ fontSize: 13, fontWeight: 700, color: '#92400E' }}>Acting for them now</span>
                  : <button onClick={() => actFor(m)} className="family-primary" style={{ padding: '9px 15px', fontWeight: 700, cursor: 'pointer' }}>{t('Act for')} {m.full_name.split(' ')[0]}</button>}
              <button onClick={() => remove(m)} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #FCA5A5', background: '#fff', color: '#B91C1C', fontWeight: 700, cursor: 'pointer' }}>{t('Remove')}</button>
            </div>
          ))}
          {data && !data.members.length && <div className="family-card" style={{ ...card, color: 'var(--text-muted)', fontSize: 14 }}>No family members yet.</div>}
        </div>

        {(data?.members?.length || 0) < (data?.max_members || 4) && (adding ? (
          <div className="family-card" style={{ ...card, padding: 24 }}>
            <div style={{ fontWeight: 800, color: '#18234A', fontSize: 18, marginBottom: 16 }}>{t('Add family member')}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10 }}>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('Full name')}<input style={inp} value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} /></label>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('Relation')}<select style={inp} value={f.relation} onChange={e => setF({ ...f, relation: e.target.value })}>{RELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('Date of birth')}<input type="date" style={inp} value={f.date_of_birth} max={new Date().toISOString().slice(0, 10)} onChange={e => setF({ ...f, date_of_birth: e.target.value, consent: false })} /></label>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('Gender')}<select style={inp} value={f.gender} onChange={e => setF({ ...f, gender: e.target.value })}><option value="">—</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label>
            </div>
            {age != null && (
              <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 14, padding: 12, borderRadius: 12, background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: 13.5, color: '#334155', cursor: 'pointer' }}>
                <input type="checkbox" checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} style={{ marginTop: 3, width: 16, height: 16 }} />
                <span>{minor ? data?.consent_text?.guardian : data?.consent_text?.member}</span>
              </label>
            )}
            {err && <div style={{ color: 'var(--error)', fontSize: 13, marginTop: 8 }}>{err}</div>}
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button onClick={() => setAdding(false)} style={{ padding: '10px 16px', borderRadius: 10, border: '1px solid var(--border)', background: '#fff', cursor: 'pointer' }}>{t('Cancel')}</button>
              <button disabled={!f.full_name.trim() || !f.date_of_birth || !f.consent} onClick={add} style={{ padding: '10px 16px', border: 'none', background: f.full_name.trim() && f.date_of_birth && f.consent ? 'linear-gradient(115deg,#7657F6,#315BEA)' : 'var(--border)', color: '#fff', fontWeight: 800, cursor: f.full_name.trim() && f.date_of_birth && f.consent ? 'pointer' : 'not-allowed', borderRadius: 12 }}>{t('Add family member')}</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setAdding(true)} className="family-primary" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '13px 20px', fontWeight: 800, cursor: 'pointer', boxShadow:'0 10px 24px rgba(93,79,219,.2)' }}><UserPlus size={17} /> {t('Add family member')}</button>
        ))}
      </div>
    </div>
  );
}
