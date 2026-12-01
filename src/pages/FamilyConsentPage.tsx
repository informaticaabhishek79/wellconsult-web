import { useEffect, useState } from 'react';
import { ShieldCheck, Lock, CheckCircle2, FileText, Pill, Calendar } from 'lucide-react';
import { api } from '../api';
import { CARE_CSS } from '../components/care/CareKit';
import { FAM_CSS } from './FamilyPage';

/* Public page a family member opens from the link the account holder sent.
   They prove it's them with a code sent to their own phone/email, then decide. */
const err = (e: any) => e?.response?.data?.error?.message || 'Something went wrong.';

export default function FamilyConsentPage({ token, onClose }: { token: string; onClose: () => void }) {
  const [r, setR] = useState<any>(null);
  const [loadErr, setLoadErr] = useState('');
  const [scopes, setScopes] = useState<string[]>([]);
  const [otp, setOtp] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [e, setE] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);

  useEffect(() => {
    api.get(`/family-consent/${token}`).then(x => { const d = x.data.data; setR(d); setScopes(d.status === 'pending' ? d.requested : d.current); }).catch(x => setLoadErr(err(x)));
  }, [token]);
  const toggle = (s: string) => setScopes(scopes.includes(s) ? scopes.filter(x => x !== s) : [...scopes, s]);
  const sendCode = async () => { setBusy(true); setE(''); try { setSentTo((await api.post(`/family-consent/${token}/otp`)).data.data.sent_to); } catch (x) { setE(err(x)); } finally { setBusy(false); } };
  const decide = async (unlink = false) => {
    if (unlink && !confirm(`Leave ${r.holder}'s family account? They won't be able to book for you any more.`)) return;
    setBusy(true); setE('');
    try { setDone((await api.post(`/family-consent/${token}/decide`, { otp, scopes, unlink })).data.data); } catch (x) { setE(err(x)); } finally { setBusy(false); }
  };

  return (
    <div className="cx fam fc">
      <style>{CARE_CSS + FAM_CSS + FC_CSS}</style>
      <div className="fc-box">
        <div className="fc-brand"><ShieldCheck size={18} /> Deemona Doctors</div>
        {loadErr && <><h1>Link not available</h1><p className="cx-sub">{loadErr}</p></>}
        {!r && !loadErr && <p className="cx-sub">Loading…</p>}
        {r && done && <>
          <div className="fam-ok"><CheckCircle2 size={18} /> {done.status === 'unlinked' ? `You've left ${r.holder}'s family account.` : done.status === 'granted' ? `Done. ${r.holder} can now see your ${done.scopes.map((s: string) => s === 'records' ? 'health records' : 'medicines').join(' and ')}.` : `Done. Your health information stays private. ${r.holder} can still book consultations for you.`}</div>
          <p className="cx-sub" style={{ marginTop: 12 }}>You can change this any time from the same link. {r.holder} has been told.</p>
          <div className="fam-btns" style={{ justifyContent: 'flex-start' }}><button className="cx-btn" onClick={onClose}>Go to Deemona Doctors</button></div>
        </>}
        {r && !done && <>
          <h1>{r.holder} added you to their family account</h1>
          <p className="cx-sub">Hi {r.member}. {r.holder} can book and manage consultations for you. They're asking to also see some of your health information. <b>You decide.</b></p>
          {r.caregiver && <div className="fam-ok warn" style={{ marginTop: 10 }}>Deemona verified {r.holder} as your caregiver, so they currently have full access.</div>}
          <div className="fc-always"><Calendar size={15} /> Booking and managing consultations — always allowed while you're in their family account</div>
          <div className="fam-pick fc-pick">
            <button className={scopes.includes('records') ? 'on' : ''} onClick={() => toggle('records')}><FileText size={16} /><b>Health records</b><small>Prescriptions, reports and their analysis, history, vaccinations, emergency info</small><i>{scopes.includes('records') ? 'Share' : <><Lock size={11} /> Keep private</>}</i></button>
            <button className={scopes.includes('medicines') ? 'on' : ''} onClick={() => toggle('medicines')}><Pill size={16} /><b>Medicines</b><small>Your medicines, today's doses and reminders</small><i>{scopes.includes('medicines') ? 'Share' : <><Lock size={11} /> Keep private</>}</i></button>
          </div>
          {!sentTo ? <>
            <p className="cx-sub" style={{ marginTop: 14 }}>To confirm it's you, we'll send a code to {r.contact}.</p>
            {e && <div className="fam-err">{e}</div>}
            <div className="fam-btns" style={{ justifyContent: 'flex-start' }}><button className="cx-btn pri" disabled={busy} onClick={sendCode}>{busy ? 'Sending…' : 'Send code'}</button></div>
          </> : <>
            <label className="cx-label" style={{ marginTop: 14 }}>Code sent to {sentTo}</label>
            <input className="cx-input fc-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={x => setOtp(x.target.value.replace(/\D/g, ''))} placeholder="••••••" />
            {e && <div className="fam-err">{e}</div>}
            <div className="fam-btns" style={{ justifyContent: 'flex-start' }}>
              <button className="cx-btn pri" disabled={busy || otp.length < 4} onClick={() => decide(false)}>{scopes.length ? 'Confirm sharing' : 'Keep everything private'}</button>
              <button className="cx-btn" disabled={busy} onClick={sendCode}>Resend code</button>
            </div>
            <button className="fc-leave" disabled={busy || otp.length < 4} onClick={() => decide(true)}>I don't want to be in {r.holder}'s family account</button>
          </>}
          <p className="fc-foot">Every time {r.holder} opens your information it's recorded. You can change your choice from this link at any time. Under India's DPDP Act, your health data is shared only with your consent.</p>
        </>}
      </div>
    </div>
  );
}

const FC_CSS = `
.fc{min-height:100vh;background:radial-gradient(circle at 0 0,#EDE8FF,transparent 40%),#F7F8FC;display:flex;justify-content:center;padding:6vh 14px}
.fc-box{background:#fff;border:1px solid var(--cx-line);border-radius:24px;box-shadow:0 24px 60px rgba(24,35,74,.1);max-width:560px;width:100%;padding:clamp(20px,4vw,32px);height:max-content}
.fc-brand{display:flex;align-items:center;gap:6px;font-weight:800;color:var(--cx-pri);font-size:14px;margin-bottom:14px}
.fc h1{font-size:22px;font-weight:850;letter-spacing:-.02em;margin:0 0 8px;line-height:1.25}
.fc-always{display:flex;gap:8px;align-items:center;font-size:13px;color:var(--cx-ink2);background:var(--cx-soft);border-radius:12px;padding:10px 12px;margin:14px 0 8px}
.fc-pick button{display:flex;flex-direction:column;gap:3px}
.fc-pick button svg{color:var(--cx-pri)}
.fc-pick i{font-style:normal;font-size:11.5px;font-weight:800;margin-top:4px;color:var(--cx-muted);display:inline-flex;gap:4px;align-items:center}
.fc-pick button.on i{color:var(--cx-pri)}
.fc-otp{font-size:22px;letter-spacing:.4em;text-align:center;max-width:220px}
.fc-leave{display:block;margin-top:14px;border:0;background:none;color:var(--cx-bad);font-size:12.5px;font-weight:700;cursor:pointer;padding:0;font-family:inherit}
.fc-leave:disabled{opacity:.4;cursor:not-allowed}
.fc-foot{font-size:11.5px;color:var(--cx-muted);margin:18px 0 0;line-height:1.5;border-top:1px solid var(--cx-line);padding-top:12px}
`;
