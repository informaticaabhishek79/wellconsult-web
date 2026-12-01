import { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, AlertTriangle, ClipboardList, HeartPulse, Pill, History } from 'lucide-react';
import { CarePlanDraft } from '../pages/doctor/Assist';
import { api } from '../api';
import HealthTimeline from './HealthTimeline';
import { ReadingsPanel } from '../pages/HealthTrackerPage';

/* One panel per appointment.
   Patient: pre-consultation form (before/during), then care plan + prescriptions.
   Doctor: patient summary (assessment, allergies, history), care plan editor, patient timeline. */

const SYMPTOMS: [string, string][] = [
  ['fever', 'Fever'], ['cough', 'Cough'], ['cold', 'Cold / runny nose'], ['sore_throat', 'Sore throat'], ['headache', 'Headache'],
  ['body_ache', 'Body ache'], ['stomach_pain', 'Stomach pain'], ['vomiting', 'Vomiting'], ['loose_motions', 'Loose motions'],
  ['rash', 'Skin rash / itching'], ['fatigue', 'Tiredness'], ['dizziness', 'Dizziness'], ['joint_pain', 'Joint pain'],
  ['back_pain', 'Back pain'], ['anxiety', 'Anxiety / low mood'], ['sleep', 'Sleep problems'],
];
const RED: [string, string][] = [
  ['chest_pain', 'Chest pain or pressure'], ['breathlessness', 'Severe difficulty breathing'], ['fainting', 'Fainting'],
  ['one_side_weakness', 'Weakness or drooping on one side'], ['confusion', 'Sudden confusion / trouble speaking'],
  ['seizure', 'Seizure / fits'], ['severe_bleeding', 'Heavy bleeding'], ['severe_allergic', 'Swelling of face, lips or throat'],
  ['suicidal_thoughts', 'Thoughts of harming yourself'],
];
const VITALS: [string, string, string][] = [
  ['temp_f', 'Temperature', '°F'], ['bp_systolic', 'BP upper', 'mmHg'], ['bp_diastolic', 'BP lower', 'mmHg'],
  ['pulse', 'Pulse', '/min'], ['spo2', 'Oxygen (SpO₂)', '%'], ['sugar', 'Blood sugar', 'mg/dL'], ['weight_kg', 'Weight', 'kg'],
];
const label = (k: string) => [...SYMPTOMS, ...RED].find(x => x[0] === k)?.[1] || k;

const inp: any = { width: '100%', padding: '9px 12px', borderRadius: 10, border: '1.5px solid var(--border)', fontSize: 14, fontFamily: 'var(--font-body)', boxSizing: 'border-box', outline: 'none' };
const lab: any = { display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)', margin: '12px 0 5px' };
const box: any = { background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 12, padding: '12px 14px', marginBottom: 10, fontSize: 13.5, color: '#334155', lineHeight: 1.55 };
const chip = (on: boolean, red = false): any => ({ padding: '6px 11px', borderRadius: 999, fontSize: 12.5, cursor: 'pointer', fontWeight: 600,
  border: `1.5px solid ${on ? (red ? '#DC2626' : 'var(--primary)') : 'var(--border)'}`, background: on ? (red ? '#FEF2F2' : 'var(--primary-light)') : '#fff',
  color: on ? (red ? '#B91C1C' : 'var(--primary)') : 'var(--text-secondary)' });

function Urgent({ flags }: { flags: string[] }) {
  if (!flags?.length) return null;
  return (
    <div style={{ background: '#FEF2F2', border: '1.5px solid #FCA5A5', borderRadius: 12, padding: '12px 14px', marginBottom: 12, color: '#991B1B', fontSize: 13.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, marginBottom: 4 }}><AlertTriangle size={16} /> Warning signs reported</div>
      {flags.map(f => <div key={f}>• {f}</div>)}
    </div>
  );
}

function AssessmentForm({ id, ctx, onSaved }: { id: string; ctx: any; onSaved: () => void }) {
  const t = useT();
  const a = ctx.assessment;
  const [f, setF] = useState<any>(() => ({
    chief_complaint: a?.chief_complaint || '', duration: a?.duration || '', severity: a?.severity || 5,
    symptoms: a?.symptoms || [], current_medicines: a?.current_medicines || '', allergies: (a?.allergies?.length ? a.allergies : ctx.allergies || []).join(', '),
    notes: a?.notes || '', vitals: a?.vitals || {},
  }));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<any>(null);
  const toggle = (k: string) => setF((p: any) => ({ ...p, symptoms: p.symptoms.includes(k) ? p.symptoms.filter((x: string) => x !== k) : [...p.symptoms, k] }));
  const save = async () => {
    setSaving(true); setErr('');
    try {
      const { data } = await api.put(`/clinical/appointments/${id}/assessment`, { ...f, allergies: f.allergies.split(',').map((x: string) => x.trim()).filter(Boolean) });
      setResult(data.data); onSaved();
    } catch (e: any) { setErr(e?.response?.data?.error?.message || 'Could not save.'); }
    finally { setSaving(false); }
  };
  if (result) return (
    <div>
      {result.urgent ? (
        <div style={{ background: '#FEF2F2', border: '2px solid #DC2626', borderRadius: 14, padding: 16, color: '#7F1D1D' }}>
          <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 6 }}>⚠ Please get emergency care now</div>
          <div style={{ fontSize: 14, marginBottom: 6 }}>You reported: {result.red_flags.join('; ')}. These can be signs of an emergency. Don't wait for the online consultation.</div>
          <a href="tel:112" style={{ display: 'inline-block', padding: '10px 18px', background: '#DC2626', color: '#fff', borderRadius: 10, fontWeight: 800, textDecoration: 'none', marginRight: 8 }}>Call 112</a>
          <a href="tel:108" style={{ display: 'inline-block', padding: '10px 18px', background: '#fff', color: '#B91C1C', border: '1.5px solid #DC2626', borderRadius: 10, fontWeight: 700, textDecoration: 'none' }}>Ambulance 108</a>
          <div style={{ fontSize: 12.5, marginTop: 10 }}>Your doctor has also been alerted.</div>
        </div>
      ) : (
        <div style={{ ...box, background: '#F0FDF4', borderColor: '#BBF7D0', color: '#166534' }}>✓ Saved. Your doctor will read this before the consultation. You can update it until the consultation starts.</div>
      )}
      <button onClick={() => setResult(null)} style={{ marginTop: 10, padding: '8px 14px', borderRadius: 10, border: '1px solid var(--border)', background: '#fff', cursor: 'pointer' }}>Edit answers</button>
    </div>
  );
  return (
    <div>
      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '0 0 4px' }}>{t('Two minutes now saves time in the consultation. Only your doctor sees this.')}</p>
      <label style={lab}>{t('What\'s the main problem? *')}</label>
      <input style={inp} value={f.chief_complaint} onChange={e => setF({ ...f, chief_complaint: e.target.value })} placeholder="e.g. Fever and cough" />
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}><label style={lab}>{t('Since when?')}</label>
          <input style={inp} value={f.duration} onChange={e => setF({ ...f, duration: e.target.value })} placeholder="e.g. 3 days" /></div>
        <div style={{ flex: 1 }}><label style={lab}>How bad? {f.severity}/10</label>
          <input type="range" min={1} max={10} value={f.severity} onChange={e => setF({ ...f, severity: Number(e.target.value) })} style={{ width: '100%', marginTop: 8 }} /></div>
      </div>
      <label style={lab}>{t('Symptoms')}</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{SYMPTOMS.map(([k, t]) => <span key={k} onClick={() => toggle(k)} style={chip(f.symptoms.includes(k))}>{t}</span>)}</div>
      <label style={{ ...lab, color: '#B91C1C' }}>{t('Any of these right now?')}</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{RED.map(([k, t]) => <span key={k} onClick={() => toggle(k)} style={chip(f.symptoms.includes(k), true)}>{t}</span>)}</div>
      <label style={lab}>{t('Readings, if you have them')}</label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(120px,1fr))', gap: 8 }}>
        {VITALS.map(([k, t, u]) => (
          <div key={k}><div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 3 }}>{t} ({u})</div>
            <input type="number" inputMode="decimal" style={inp} value={f.vitals[k] ?? ''} onChange={e => setF({ ...f, vitals: { ...f.vitals, [k]: e.target.value } })} /></div>
        ))}
      </div>
      <label style={lab}>{t('Medicines you\'re taking now')}</label>
      <input style={inp} value={f.current_medicines} onChange={e => setF({ ...f, current_medicines: e.target.value })} placeholder="Names and doses, including home remedies" />
      <label style={lab}>{t('Allergies (medicines or foods)')}</label>
      <input style={inp} value={f.allergies} onChange={e => setF({ ...f, allergies: e.target.value })} placeholder="e.g. Penicillin, sulfa. Write 'none' if none" />
      <label style={lab}>{t('Anything else for the doctor?')}</label>
      <textarea rows={2} style={{ ...inp, resize: 'vertical' }} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} />
      {err && <div style={{ color: 'var(--error)', fontSize: 13, marginTop: 8 }}>{err}</div>}
      <button disabled={saving || !f.chief_complaint.trim()} onClick={save} style={{ marginTop: 14, width: '100%', padding: 12, borderRadius: 12, border: 'none', background: !f.chief_complaint.trim() ? 'var(--border)' : 'var(--primary)', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>
        {saving ? 'Saving…' : t('Send to doctor')}
      </button>
    </div>
  );
}

const arr = (v: any): string[] => Array.isArray(v) ? v : typeof v === 'string' ? (() => { try { const j = JSON.parse(v); return Array.isArray(j) ? j : [v]; } catch { return v ? [v] : []; } })() : [];

function PatientReadings({ patientId }: { patientId: string }) {
  const { data } = useQuery({ queryKey: ['pt-readings', patientId], queryFn: async () => (await api.get(`/tracker/patients/${patientId}/readings`)).data.data, retry: false });
  if (!data || !Object.keys(data.latest || {}).length) return null;
  return <div style={{ marginBottom: 12 }}><div style={{ fontWeight: 800, color: '#0F1F4B', margin: '4px 0 8px' }}>Home readings (6 months)</div><ReadingsPanel data={data} compact /></div>;
}

function AssessmentView({ a, ctx }: { a: any; ctx: any }) {
  if (!a) return <div style={box}>The patient hasn't filled the pre-consultation form.</div>;
  const v = a.vitals || {};
  const vit = VITALS.filter(([k]) => v[k] != null).map(([k, t, u]) => `${t} ${v[k]}${u === '%' ? '%' : ' ' + u}`);
  return (
    <>
      <Urgent flags={a.red_flags} />
      <div style={box}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0F1F4B' }}>{a.chief_complaint}</div>
        <div>{[a.duration && `Since ${a.duration}`, a.severity && `Severity ${a.severity}/10`].filter(Boolean).join(' · ')}</div>
        {a.symptoms?.length > 0 && <div style={{ marginTop: 6 }}><b>Symptoms:</b> {a.symptoms.map(label).join(', ')}</div>}
        {vit.length > 0 && <div><b>Readings:</b> {vit.join(' · ')}</div>}
        {a.current_medicines && <div><b>Taking:</b> {a.current_medicines}</div>}
        {a.notes && <div><b>Notes:</b> {a.notes}</div>}
      </div>
      {ctx.history && (arr(ctx.history.chronic_conditions).length > 0 || ctx.history.current_medications || ctx.history.past_surgeries) && (
        <div style={box}>
          <div style={{ fontWeight: 800, color: '#0F1F4B', marginBottom: 4 }}>Health profile</div>
          {ctx.history.blood_group && <div>Blood group {ctx.history.blood_group}</div>}
          {arr(ctx.history.chronic_conditions).length > 0 && <div><b>Conditions:</b> {arr(ctx.history.chronic_conditions).join(', ')}</div>}
          {ctx.history.current_medications && <div><b>Regular medicines:</b> {ctx.history.current_medications}</div>}
          {ctx.history.past_surgeries && <div><b>Surgeries:</b> {ctx.history.past_surgeries}</div>}
        </div>
      )}
    </>
  );
}

function CarePlanView({ p, doctor }: { p: any; doctor: string }) {
  const sec = (h: string, v: any) => v ? <div style={{ marginBottom: 10 }}><div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{h}</div><div style={{ whiteSpace: 'pre-wrap', fontSize: 14, color: '#1E293B' }}>{v}</div></div> : null;
  return (
    <div style={{ ...box, background: '#fff' }}>
      <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 10 }}>From {doctor} · {new Date(p.updated_at || p.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
      {sec('Diagnosis', p.diagnosis)}{sec('Summary', p.summary)}{sec('What to do', p.advice)}{sec('Diet', p.diet)}{sec('Lifestyle', p.lifestyle)}
      {p.tests?.length > 0 && sec('Tests advised', p.tests.join('\n'))}
      {p.warning_signs && <div style={{ background: '#FEF2F2', borderRadius: 10, padding: '10px 12px', color: '#991B1B', marginBottom: 10 }}><b>Get urgent help if:</b> <span style={{ whiteSpace: 'pre-wrap' }}>{p.warning_signs}</span><div style={{ fontSize: 12.5, marginTop: 4 }}>Call 112 in an emergency.</div></div>}
      {p.follow_up_date && <div style={{ fontWeight: 700, color: '#1D4ED8' }}>📅 Follow-up around {new Date(String(p.follow_up_date).slice(0, 10)).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}. We'll remind you the day before.</div>}
    </div>
  );
}

function CarePlanEditor({ id, ctx, onSaved }: { id: string; ctx: any; onSaved: () => void }) {
  const p = ctx.care_plan || {};
  const [f, setF] = useState<any>({ diagnosis: p.diagnosis || '', summary: p.summary || '', advice: p.advice || '', diet: p.diet || '', lifestyle: p.lifestyle || '',
    warning_signs: p.warning_signs || '', tests: (p.tests || []).join('\n'), follow_up_date: p.follow_up_date ? String(p.follow_up_date).slice(0, 10) : '' });
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const allowed = ['confirmed', 'ongoing', 'completed'].includes(ctx.appointment.status);
  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      await api.put(`/clinical/appointments/${id}/care-plan`, { ...f, tests: f.tests.split('\n').map((x: string) => x.trim()).filter(Boolean), follow_up_date: f.follow_up_date || null });
      setMsg({ ok: true, t: 'Care plan saved and sent to the patient.' }); onSaved();
    } catch (e: any) { setMsg({ ok: false, t: e?.response?.data?.error?.message || 'Could not save.' }); }
    finally { setSaving(false); }
  };
  const ta = (k: string, t: string, ph: string, rows = 2) => (<><label style={lab}>{t}</label><textarea rows={rows} style={{ ...inp, resize: 'vertical' }} value={f[k]} placeholder={ph} onChange={e => setF({ ...f, [k]: e.target.value })} /></>);
  const quick = (d: number) => { const x = new Date(Date.now() + d * 86400000 + 330 * 60000).toISOString().slice(0, 10); setF({ ...f, follow_up_date: x }); };
  if (!allowed) return <div style={box}>Confirm the appointment first; then you can write the care plan.</div>;
  return (
    <div>
      <CarePlanDraft appointmentId={id} onDraft={d => { setF((x: any) => ({ ...x, ...d })); setMsg({ ok: true, t: 'Veda drafted the plan below. Review and edit, then save to send it to the patient.' }); }} />
      <label style={lab}>Diagnosis / impression</label>
      <input style={inp} value={f.diagnosis} onChange={e => setF({ ...f, diagnosis: e.target.value })} placeholder="e.g. Acute viral upper respiratory infection" />
      {ta('summary', 'Summary for the patient', 'What you found, in simple words', 2)}
      {ta('advice', 'What to do', 'Rest, fluids, steam inhalation… (medicines go in the prescription)', 3)}
      {ta('diet', 'Diet', 'Foods to take / avoid')}
      {ta('lifestyle', 'Lifestyle / yoga / exercise', 'Sleep, activity, practices')}
      {ta('tests', 'Tests advised (one per line)', 'CBC\nCRP', 2)}
      {ta('warning_signs', 'Get urgent help if…', 'e.g. breathlessness, fever above 103°F for 2 days, confusion')}
      <label style={lab}>Follow-up</label>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        {[3, 7, 14, 30].map(d => <span key={d} style={chip(false)} onClick={() => quick(d)}>{d} days</span>)}
        <input type="date" style={{ ...inp, width: 170 }} value={f.follow_up_date} onChange={e => setF({ ...f, follow_up_date: e.target.value })} />
        {f.follow_up_date && <span style={{ ...chip(false), color: '#B91C1C' }} onClick={() => setF({ ...f, follow_up_date: '' })}>None</span>}
      </div>
      {msg && <div style={{ marginTop: 10, fontSize: 13.5, color: msg.ok ? '#166534' : 'var(--error)' }}>{msg.t}</div>}
      <button disabled={saving} onClick={save} style={{ marginTop: 14, width: '100%', padding: 12, borderRadius: 12, border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>
        {saving ? 'Saving…' : ctx.care_plan ? 'Update care plan' : 'Save & send to patient'}
      </button>
    </div>
  );
}

export default function CareSheet({ appointmentId, onClose, onPrescribe, initialTab }: {
  appointmentId: string; onClose: () => void; onPrescribe?: (id: string, name?: string) => void; initialTab?: string;
}) {
  const qc = useQueryClient();
  const { data: ctx, error, isLoading } = useQuery({
    queryKey: ['care', appointmentId],
    queryFn: async () => (await api.get(`/clinical/appointments/${appointmentId}`)).data.data,
  });
  const [tab, setTab] = useState(initialTab || '');
  useEffect(() => {
    if (!ctx || tab) return;
    setTab(ctx.role === 'doctor' ? 'summary' : ctx.care_plan ? 'plan' : 'form');
  }, [ctx]);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['care', appointmentId] }); qc.invalidateQueries({ queryKey: ['my-appointments'] }); qc.invalidateQueries({ queryKey: ['doctor-appointments'] }); };
  const isDoc = ctx?.role === 'doctor';
  const canEditForm = ctx && ['pending_payment', 'booked', 'confirmed', 'ongoing'].includes(ctx.appointment.status);
  const tabs = !ctx ? [] : isDoc
    ? [['summary', 'Patient summary', ClipboardList], ['plan', 'Care plan', HeartPulse], ['timeline', 'History', History]]
    : [['form', 'Before consultation', ClipboardList], ['plan', 'Care plan', HeartPulse], ['rx', 'Prescriptions', Pill]];

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,31,75,.45)', zIndex: 1200, display: 'flex', justifyContent: 'flex-end' }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ width: 'min(620px,100%)', height: '100%', background: '#fff', boxShadow: '-10px 0 40px rgba(0,0,0,.15)', display: 'flex', flexDirection: 'column', fontFamily: 'var(--font-body)' }}>
        <div style={{ padding: '18px 20px 0', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 19, fontWeight: 800, color: '#0F1F4B', fontFamily: 'var(--font-display)' }}>{isDoc ? ctx?.appointment.patient_name : ctx?.appointment.doctor_name || 'Consultation'}</div>
              {ctx && <div style={{ fontSize: 13, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{ctx.appointment.consult_type} · {String(ctx.appointment.appt_date).slice(0, 10)} {String(ctx.appointment.appt_time || '').slice(0, 5)} · {ctx.appointment.status.replace('_', ' ')}</div>}
              {ctx?.allergies?.length > 0 && <div style={{ marginTop: 6, display: 'inline-block', padding: '3px 10px', borderRadius: 999, background: '#FEF2F2', color: '#B91C1C', fontSize: 12.5, fontWeight: 700 }}>⚠ Allergies: {ctx.allergies.join(', ')}</div>}
            </div>
            <button onClick={onClose} aria-label="Close" style={{ border: 'none', background: 'var(--bg)', borderRadius: 10, padding: 8, cursor: 'pointer' }}><X size={18} /></button>
          </div>
          <div style={{ display: 'flex', gap: 4, marginTop: 12 }}>
            {tabs.map(([k, t, I]: any) => (
              <button key={k} onClick={() => setTab(k)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 12px', border: 'none', background: 'none', cursor: 'pointer', fontSize: 13.5, fontWeight: 700,
                color: tab === k ? 'var(--primary)' : 'var(--text-secondary)', borderBottom: `2.5px solid ${tab === k ? 'var(--primary)' : 'transparent'}` }}><I size={15} />{t}</button>
            ))}
          </div>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
          {isLoading && <div style={{ color: 'var(--text-muted)' }}>Loading…</div>}
          {error && <div style={{ color: 'var(--error)' }}>{(error as any)?.response?.data?.error?.message || 'Could not load this appointment.'}</div>}
          {ctx && tab === 'form' && (canEditForm ? <AssessmentForm id={appointmentId} ctx={ctx} onSaved={refresh} /> : <AssessmentView a={ctx.assessment} ctx={ctx} />)}
          {ctx && tab === 'summary' && (<>
            <AssessmentView a={ctx.assessment} ctx={ctx} />
            {ctx.appointment.patient_id && <PatientReadings patientId={ctx.appointment.patient_id} />}
            {onPrescribe && ['confirmed', 'ongoing', 'completed'].includes(ctx.appointment.status) && (
              <button onClick={() => { onPrescribe(appointmentId, ctx.appointment.patient_name); onClose(); }} style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: '#7C3AED', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>💊 Write prescription</button>
            )}
          </>)}
          {ctx && tab === 'plan' && (isDoc ? <CarePlanEditor id={appointmentId} ctx={ctx} onSaved={refresh} />
            : ctx.care_plan ? <CarePlanView p={ctx.care_plan} doctor={ctx.appointment.doctor_name} />
            : <div style={box}>Your doctor will add a care plan after the consultation: what to do, diet, warning signs and when to follow up.</div>)}
          {ctx && tab === 'rx' && (ctx.prescriptions?.length ? ctx.prescriptions.map((rx: any) => (
            <div key={rx.id} style={box}>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 6 }}>{new Date(rx.issued_at).toLocaleDateString('en-IN')}</div>
              {(rx.items || []).map((i: any) => <div key={i.id}>💊 <b>{i.medicine_name}</b> {[i.dosage, i.frequency, i.duration_days && `${i.duration_days} days`].filter(Boolean).join(' · ')}{i.instructions ? ` · ${i.instructions}` : ''}</div>)}
              <div style={{ fontSize: 12.5, color: 'var(--primary)', marginTop: 6 }}>Reminders for these are in Medicines.</div>
            </div>
          )) : <div style={box}>No prescription for this consultation yet.</div>)}
          {ctx && tab === 'timeline' && <HealthTimeline patientId={ctx.appointment.patient_id} compact />}
        </div>
      </div>
    </div>
  );
}
