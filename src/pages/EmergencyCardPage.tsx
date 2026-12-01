import { useEffect, useState } from 'react';
import { Siren, Phone, Droplet, AlertTriangle, HeartPulse, Pill, Heart } from 'lucide-react';
import { api } from '../api';

/* Public emergency card: what a first responder needs, nothing more. */
export default function EmergencyCardPage({ token }: { token: string }) {
  const [d, setD] = useState<any>(null);
  const [e, setE] = useState('');
  useEffect(() => { api.get(`/emergency-card/${token}`).then(r => setD(r.data.data)).catch(x => setE(x?.response?.data?.error?.message || 'This emergency card is not active.')); }, [token]);
  const list = (a?: string[]) => (a?.length ? a.join(', ') : 'None recorded');
  return (
    <div className="ec">
      <style>{EC_CSS}</style>
      <div className="ec-top"><Siren size={20} /> EMERGENCY MEDICAL INFORMATION</div>
      <div className="ec-box">
        {e && <p>{e}</p>}
        {!d && !e && <p>Loading…</p>}
        {d && <>
          <h1>{d.name}</h1>
          <div className="ec-sub">{[d.age != null ? `${d.age} years` : null, d.gender].filter(Boolean).join(' · ')}</div>
          <div className="ec-blood"><Droplet size={18} /> Blood group <b>{d.blood_group || 'Unknown'}</b></div>
          <div className={`ec-row ${d.allergies?.length ? 'warn' : ''}`}><AlertTriangle size={17} /><div><span>Allergies</span><b>{list(d.allergies)}</b></div></div>
          <div className="ec-row"><HeartPulse size={17} /><div><span>Conditions</span><b>{list(d.conditions)}</b></div></div>
          <div className="ec-row"><Pill size={17} /><div><span>Medicines</span><b>{list(d.medicines)}</b></div></div>
          {d.notes && <div className="ec-row"><AlertTriangle size={17} /><div><span>Notes</span><b>{d.notes}</b></div></div>}
          {d.organ_donor != null && <div className="ec-row"><Heart size={17} /><div><span>Organ donor</span><b>{d.organ_donor ? 'Yes' : 'No'}</b></div></div>}
          <h2>Call</h2>
          {(d.contacts || []).map((c: any, i: number) => <a key={i} className="ec-call" href={`tel:${c.phone.replace(/\s/g, '')}`}><Phone size={17} /><div><b>{c.name}</b><span>{c.relation}</span></div><em>{c.phone}</em></a>)}
          <a className="ec-call sos" href="tel:112"><Phone size={17} /><div><b>Emergency services</b><span>Ambulance · India</span></div><em>112 / 108</em></a>
          <div className="ec-foot">Provided by the patient or their family on Deemona Doctors{d.updated_at ? ` · updated ${new Date(d.updated_at).toLocaleDateString('en-IN')}` : ''}. Verify where possible.</div>
        </>}
      </div>
    </div>
  );
}

const EC_CSS = `
.ec{min-height:100vh;background:#FFF1F2;font-family:var(--font-body,system-ui);color:#1F1235}
.ec-top{background:#BE123C;color:#fff;font-weight:900;letter-spacing:.08em;font-size:14px;padding:14px;display:flex;justify-content:center;gap:8px;align-items:center}
.ec-box{max-width:520px;margin:0 auto;padding:20px 16px 40px}
.ec h1{font-size:28px;font-weight:900;margin:0}.ec-sub{color:#6B5870;text-transform:capitalize;margin-bottom:14px}
.ec-blood{display:flex;align-items:center;gap:8px;background:#fff;border:2px solid #BE123C;border-radius:16px;padding:14px 16px;font-size:16px;margin-bottom:10px;color:#BE123C}
.ec-blood b{font-size:26px;margin-left:auto}
.ec-row{display:flex;gap:12px;background:#fff;border-radius:14px;padding:12px 14px;margin-bottom:8px;border:1px solid #FBD5DC}
.ec-row svg{flex-shrink:0;margin-top:2px;color:#9F1239}.ec-row span{display:block;font-size:12px;color:#6B5870;text-transform:uppercase;letter-spacing:.05em;font-weight:700}.ec-row b{font-size:16px}
.ec-row.warn{background:#FFE4E8;border-color:#F43F5E}
.ec h2{font-size:14px;text-transform:uppercase;letter-spacing:.08em;margin:18px 0 8px;color:#9F1239}
.ec-call{display:flex;align-items:center;gap:12px;background:#fff;border-radius:14px;padding:14px;margin-bottom:8px;text-decoration:none;color:inherit;border:1px solid #FBD5DC}
.ec-call div{flex:1}.ec-call b{display:block;font-size:16px}.ec-call span{font-size:13px;color:#6B5870}.ec-call em{font-style:normal;font-weight:800;color:#BE123C}
.ec-call.sos{background:#BE123C;color:#fff;border:0}.ec-call.sos span,.ec-call.sos em{color:#FFE4E8}
.ec-foot{font-size:12px;color:#6B5870;margin-top:16px;line-height:1.5}
`;
