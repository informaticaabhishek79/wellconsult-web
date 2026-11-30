import { useEffect, useState } from 'react';
import { ShieldCheck, ShieldX, ShieldAlert, Loader2 } from 'lucide-react';
import { API_BASE } from '../api';

/* Public page opened by scanning the QR on a prescription PDF. Shows only what a
   pharmacist needs to confirm it: who issued it, their registration, when, and
   the items — with the patient reduced to initials. */

const KIND: Record<string, string> = { medicine: 'Medicine', therapy: 'Therapy', diet: 'Diet', exercise: 'Practice', advice: 'Advice', test: 'Investigation' };

export default function VerifyRxPage({ code, onClose }: { code: string; onClose: () => void }) {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    fetch(`${API_BASE}/verify/rx/${encodeURIComponent(code)}`).then(r => r.json()).then(j => j?.success ? setD(j.data) : setErr(j?.error?.message || 'Could not check this code.')).catch(() => setErr('Could not reach Deemona. Check your connection.'));
  }, [code]);
  const good = d?.valid && d?.doctor?.verified && d?.doctor?.in_good_standing;
  const Icon = !d ? Loader2 : good ? ShieldCheck : d.valid ? ShieldAlert : ShieldX;
  const color = !d ? '#64748B' : good ? '#15803D' : d.valid ? '#B45309' : '#B91C1C';
  return (
    <div style={{ minHeight: '100vh', background: '#F4F6FA', fontFamily: 'Inter,ui-sans-serif,system-ui,sans-serif', color: '#111A35', padding: '28px 14px' }}>
      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 14, color: '#0F4C81' }}>Deemona Doctors · Prescription check</div>
        <div style={{ background: '#fff', border: '1px solid #E3E8F0', borderRadius: 18, padding: 22, boxShadow: '0 10px 30px rgba(17,26,53,.06)' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Icon size={40} color={color} className={!d && !err ? 'spin' : ''} />
            <div>
              <div style={{ fontSize: 19, fontWeight: 800, color }}>{err ? 'Could not check' : !d ? 'Checking…' : good ? 'Genuine prescription' : d.valid ? 'Issued, but check with the doctor' : 'Not valid'}</div>
              <div style={{ fontSize: 13, color: '#5B6582' }}>Code {code}</div>
            </div>
          </div>
          {err && <p style={{ fontSize: 14 }}>{err}</p>}
          {d && !d.valid && <p style={{ fontSize: 14, color: '#991B1B' }}>{d.reason}</p>}
          {d?.doctor && (
            <>
              {d.valid && !good && <p style={{ fontSize: 13.5, color: '#92400E', background: '#FFF7E8', padding: 10, borderRadius: 10 }}>{!d.doctor.in_good_standing ? "The doctor's practice on Deemona is currently paused pending a credentials review." : "The doctor's profile is not currently verified."}</p>}
              <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '7px 16px', fontSize: 14, margin: '18px 0' }}>
                <dt style={{ color: '#6B7590' }}>Doctor</dt><dd style={{ margin: 0, fontWeight: 700 }}>{d.doctor.name}</dd>
                <dt style={{ color: '#6B7590' }}>Registration</dt><dd style={{ margin: 0 }}>{d.doctor.registration || '—'}{d.doctor.council ? ` · ${d.doctor.council}` : ''}</dd>
                <dt style={{ color: '#6B7590' }}>System</dt><dd style={{ margin: 0, textTransform: 'capitalize' }}>{d.medical_system}</dd>
                <dt style={{ color: '#6B7590' }}>Issued</dt><dd style={{ margin: 0 }}>{new Date(d.issued_at).toLocaleString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</dd>
                <dt style={{ color: '#6B7590' }}>Patient</dt><dd style={{ margin: 0 }}>{d.patient_initials}</dd>
              </dl>
              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.8px', textTransform: 'uppercase', color: '#7A849E', marginBottom: 6 }}>Items</div>
              {d.items.map((i: any, n: number) => (
                <div key={n} style={{ padding: '8px 0', borderTop: n ? '1px solid #EEF1F6' : 0, fontSize: 14 }}>
                  <b>{i.name}</b> <span style={{ fontSize: 11.5, color: '#6B7590' }}>· {KIND[i.kind] || i.kind}</span>
                  <div style={{ fontSize: 12.5, color: '#5B6582' }}>{[i.dosage, i.frequency, i.duration_days && `${i.duration_days} days`].filter(Boolean).join(' · ')}</div>
                </div>))}
            </>
          )}
        </div>
        <p style={{ fontSize: 12, color: '#7A849E', lineHeight: 1.6, marginTop: 14 }}>This check confirms the prescription was issued on Deemona Doctors by the doctor shown and has not been altered. Compare the items with the printed copy. Pharmacists must still follow the rules for the medicines being dispensed.</p>
        <button onClick={onClose} style={{ border: '1px solid #E3E8F0', background: '#fff', borderRadius: 10, padding: '9px 14px', fontWeight: 700, cursor: 'pointer' }}>Go to Deemona Doctors</button>
      </div>
      <style>{`.spin{animation:sp 1s linear infinite}@keyframes sp{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
