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
    <div className="page-bg" style={{ padding: '28px 24px', fontFamily: 'var(--font-body)' }}>
      <div style={{ maxWidth: 820, margin: '0 auto' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 800, color: '#0F1F4B', margin: 0 }}>{t('Family members')}</h1>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>Book consultations and keep health records for up to {data?.max_members || 4} family members. Switch who you're acting for from "{t('Booking for')}" in the menu. Your plan's discounts and free consultations are shared.</div>

        {act && <div style={{ ...card, background: '#FFFBEB', borderColor: '#FDE68A', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1, fontSize: 14, color: '#92400E' }}>{t('You are acting for')} <b>{act.name}</b>.</div>
          <button onClick={() => actFor(null)} style={{ padding: '7px 12px', borderRadius: 9, border: '1px solid #F59E0B', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>{t('Switch back to me')}</button>
        </div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
          {(data?.members || []).map((m: any) => (
            <div key={m.user_id} style={{ ...card, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ width: 42, height: 42, borderRadius: '50%', background: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>{m.full_name.split(' ').map((w: string) => w[0]).slice(0, 2).join('')}</div>
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontSize: 15.5, fontWeight: 800, color: '#0F1F4B' }}>{m.full_name}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{m.relation} · {m.age} yrs{m.gender ? ` · ${m.gender}` : ''}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}><ShieldCheck size={12} style={{ verticalAlign: -2 }} /> {m.consent_type === 'guardian' ? 'Guardian consent' : 'Their consent'} recorded {new Date(m.consent_at).toLocaleDateString('en-IN')}</div>
              </div>
              {m.consent_needed
                ? <button onClick={() => renew(m)} style={{ padding: '8px 12px', borderRadius: 10, border: 'none', background: '#F59E0B', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Record their consent (now 18+)</button>
                : act?.id === m.user_id
                  ? <span style={{ fontSize: 13, fontWeight: 700, color: '#92400E' }}>Acting for them now</span>
                  : <button onClick={() => actFor(m)} style={{ padding: '8px 14px', borderRadius: 10, border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{t('Act for')} {m.full_name.split(' ')[0]}</button>}
              <button onClick={() => remove(m)} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #FCA5A5', background: '#fff', color: '#B91C1C', fontWeight: 700, cursor: 'pointer' }}>{t('Remove')}</button>
            </div>
          ))}
          {data && !data.members.length && <div style={{ ...card, color: 'var(--text-muted)', fontSize: 14 }}>No family members yet.</div>}
        </div>

        {(data?.members?.length || 0) < (data?.max_members || 4) && (adding ? (
          <div style={card}>
            <div style={{ fontWeight: 800, color: '#0F1F4B', marginBottom: 10 }}>{t('Add family member')}</div>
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
              <button disabled={!f.full_name.trim() || !f.date_of_birth || !f.consent} onClick={add} style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: f.full_name.trim() && f.date_of_birth && f.consent ? 'var(--primary)' : 'var(--border)', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>{t('Add family member')}</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setAdding(true)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 18px', borderRadius: 12, border: '1.5px dashed var(--primary)', background: '#fff', color: 'var(--primary)', fontWeight: 800, cursor: 'pointer' }}><UserPlus size={17} /> {t('Add family member')}</button>
        ))}
      </div>
    </div>
  );
}
