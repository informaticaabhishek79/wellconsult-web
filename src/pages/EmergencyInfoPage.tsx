import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Siren, Phone, Plus, Trash2, Copy, Droplet, Pill, HeartPulse, AlertTriangle, QrCode, Save } from 'lucide-react';
import { api, ActAs } from '../api';
import { CARE_CSS } from '../components/care/CareKit';
import { FAM_CSS } from './FamilyPage';

const err = (e: any) => e?.response?.data?.error?.message || 'Something went wrong.';

export default function EmergencyInfoPage() {
  const qc = useQueryClient();
  const who = ActAs.get()?.name;
  const { data } = useQuery({ queryKey: ['emergency'], queryFn: async () => (await api.get('/patients/me/emergency')).data.data });
  const [f, setF] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data && !f) setF({ contacts: data.contacts.length ? data.contacts : [{ name: '', relation: '', phone: '' }], notes: data.notes || '', organ_donor: data.organ_donor }); }, [data]); // eslint-disable-line
  const refresh = () => { qc.invalidateQueries({ queryKey: ['emergency'] }); qc.invalidateQueries({ queryKey: ['family-overview'] }); };
  const setC = (i: number, k: string, v: string) => setF({ ...f, contacts: f.contacts.map((c: any, j: number) => (j === i ? { ...c, [k]: v } : c)) });

  const save = async () => {
    setBusy(true); setMsg('');
    try { const r = await api.put('/patients/me/emergency', f); setMsg(`Saved · ${r.data.data.contacts} contact${r.data.data.contacts === 1 ? '' : 's'}`); refresh(); }
    catch (e) { setMsg(err(e)); } finally { setBusy(false); }
  };
  const card = async (enabled: boolean) => {
    if (!enabled && !confirm('Turn off the emergency card? The current link will stop working.')) return;
    try { await api.post('/patients/me/emergency/card', { enabled }); refresh(); } catch (e) { alert(err(e)); }
  };
  const med = data?.medical;
  const incomplete = !data?.contacts?.length;

  return (
    <div className="cx fam">
      <style>{CARE_CSS + FAM_CSS + EM_CSS}</style>
      <div className="cx-wrap" style={{ maxWidth: 980 }}>
        <h1 style={{ fontSize: 26, fontWeight: 850, margin: '0 0 4px' }}><Siren size={22} style={{ verticalAlign: -3, color: 'var(--cx-bad)' }} /> Emergency information{who ? ` · ${who}` : ''}</h1>
        <p className="cx-sub" style={{ marginBottom: 16 }}>Who to call and what a doctor needs to know first. Share it as a card for a phone lock screen or wallet.</p>

        <div className="em-grid">
          <div className="cx-card cx-pad">
            <h2 className="cx-h2">Medical summary</h2>
            <p className="cx-sub" style={{ marginBottom: 10 }}>From the health profile and medicines. Update them there.</p>
            <div className="em-facts">
              <div><Droplet size={15} /><span>Blood group</span><b>{med?.blood_group || '—'}</b></div>
              <div className={med?.allergies?.length ? 'alert' : ''}><AlertTriangle size={15} /><span>Allergies</span><b>{med?.allergies?.length ? med.allergies.join(', ') : 'None recorded'}</b></div>
              <div><HeartPulse size={15} /><span>Conditions</span><b>{med?.conditions?.length ? med.conditions.join(', ') : 'None recorded'}</b></div>
              <div><Pill size={15} /><span>Medicines</span><b>{med?.medicines?.length ? med.medicines.join(', ') : 'None recorded'}</b></div>
            </div>
          </div>

          <div className="cx-card cx-pad">
            <h2 className="cx-h2"><QrCode size={17} style={{ verticalAlign: -3 }} /> Emergency card</h2>
            {data?.card_enabled ? <>
              <p className="cx-sub">Anyone with this link sees the summary and contacts — nothing else. Opens are recorded.</p>
              <div className="fam-link" style={{ marginTop: 10 }}><code>{data.card_url}</code></div>
              <div className="fam-btns" style={{ justifyContent: 'flex-start' }}>
                <button className="cx-btn sm" onClick={() => navigator.clipboard?.writeText(data.card_url)}><Copy size={13} /> Copy</button>
                <a className="cx-btn sm" href={data.card_url} target="_blank" rel="noopener noreferrer">Preview</a>
                <button className="cx-btn sm danger" onClick={() => card(false)}>Turn off</button>
              </div>
            </> : <>
              <p className="cx-sub">Off. Turn it on to get a link you can save as a phone wallpaper note, print, or give to a school or care home.</p>
              <div className="fam-btns" style={{ justifyContent: 'flex-start' }}><button className="cx-btn pri sm" disabled={incomplete} onClick={() => card(true)}>Turn on emergency card</button></div>
              {incomplete && <small className="cx-sub">Save an emergency contact first.</small>}
            </>}
          </div>
        </div>

        {f && <div className="cx-card cx-pad" style={{ marginTop: 14 }}>
          <h2 className="cx-h2">Emergency contacts</h2>
          <p className="cx-sub" style={{ marginBottom: 12 }}>Up to 5, in the order to call them.</p>
          {f.contacts.map((c: any, i: number) => (
            <div key={i} className="em-c">
              <span className="em-n">{i + 1}</span>
              <input className="cx-input" placeholder="Name" value={c.name} onChange={e => setC(i, 'name', e.target.value)} />
              <input className="cx-input" placeholder="Relation" value={c.relation} onChange={e => setC(i, 'relation', e.target.value)} />
              <input className="cx-input" placeholder="Mobile number" inputMode="tel" value={c.phone} onChange={e => setC(i, 'phone', e.target.value)} />
              <button className="cx-btn sm danger" aria-label="Remove contact" onClick={() => setF({ ...f, contacts: f.contacts.filter((_: any, j: number) => j !== i) })}><Trash2 size={13} /></button>
            </div>))}
          {f.contacts.length < 5 && <button className="cx-btn sm" onClick={() => setF({ ...f, contacts: [...f.contacts, { name: '', relation: '', phone: '' }] })}><Plus size={13} /> Add contact</button>}

          <label className="cx-label" style={{ marginTop: 16 }}>Notes for emergency staff (optional)</label>
          <textarea className="cx-input" rows={3} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} placeholder="e.g. Has a pacemaker. Speaks Hindi only. Insulin in fridge." />
          <label className="cx-label" style={{ marginTop: 12 }}>Organ donor</label>
          <div className="vac-tabs em-od">{[[true, 'Yes'], [false, 'No'], [null, 'Not stated']].map(([v, l]) => <button key={String(v)} className={f.organ_donor === v ? 'on' : ''} onClick={() => setF({ ...f, organ_donor: v })}>{l as string}</button>)}</div>
          <div className="fam-btns" style={{ alignItems: 'center' }}>
            {msg && <span className="cx-sub" style={{ marginRight: 'auto' }}>{msg}</span>}
            <button className="cx-btn pri" disabled={busy} onClick={save}><Save size={14} /> {busy ? 'Saving…' : 'Save'}</button>
          </div>
        </div>}
        <p className="cx-sub" style={{ marginTop: 14, fontSize: 12 }}><Phone size={12} style={{ verticalAlign: -2 }} /> In a medical emergency in India, call <b>112</b> or <b>108</b> for an ambulance.</p>
      </div>
    </div>
  );
}

const EM_CSS = `
.em-grid{display:grid;grid-template-columns:1.2fr 1fr;gap:14px}
.em-facts{display:flex;flex-direction:column}
.em-facts>div{display:grid;grid-template-columns:18px 110px 1fr;gap:8px;align-items:start;padding:9px 0;border-top:1px solid var(--cx-line);font-size:13.5px}
.em-facts>div:first-child{border-top:0}.em-facts svg{color:var(--cx-pri);margin-top:2px}.em-facts span{color:var(--cx-muted)}
.em-facts .alert svg,.em-facts .alert b{color:var(--cx-bad)}
.em-c{display:grid;grid-template-columns:26px 1.2fr 1fr 1.2fr auto;gap:8px;align-items:center;margin-bottom:8px}
.em-n{width:26px;height:26px;border-radius:50%;background:var(--cx-pri-soft);color:var(--cx-pri);font-weight:800;font-size:12px;display:grid;place-items:center}
.vac-tabs{display:flex;gap:6px}
.vac-tabs button{border:1px solid var(--cx-line);background:#fff;border-radius:999px;padding:7px 14px;font-weight:700;font-size:13px;cursor:pointer;color:var(--cx-ink2);font-family:inherit}
.vac-tabs button.on{background:var(--cx-ink);color:#fff;border-color:var(--cx-ink)}
@media(max-width:820px){.em-grid{grid-template-columns:1fr}.em-c{grid-template-columns:26px 1fr auto}.em-c input:nth-of-type(2){grid-column:2}.em-c input:nth-of-type(3){grid-column:2}}
`;
