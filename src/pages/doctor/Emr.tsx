import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api';
import { useGet, Card, Empty, Pill, Field, Notice, errText, Avatar } from '../admin/ui';
import { BriefCard, ScribeCard } from './Assist';
import { DW, Head, EMR_SYSTEM, EmrField, assessmentLabel, ageSex, dayName, t12, MODE_LABEL, todayYmd } from './kit';
import { ArrowLeft, Sparkles, Save, Lock, Pill as PillIcon, Video, AlertTriangle, ShieldCheck, CalendarPlus, CheckCircle2, History, FileText } from 'lucide-react';

type Props = { appointmentId: string; onBack: () => void; onPrescribe: (id: string, name: string) => void; onVideo?: (id: string, name: string) => void; embedded?: boolean };

const VITALS = [['bp', 'BP (mmHg)', '120/80'], ['pulse', 'Pulse (/min)', '72'], ['temp', 'Temp (°F)', '98.6'], ['spo2', 'SpO₂ (%)', '98'], ['rr', 'Resp. rate', '16'], ['weight', 'Weight (kg)', '65']];

export default function EmrPage({ appointmentId, onBack, onPrescribe, onVideo, embedded }: Props) {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useGet<any>(['dw-emr', appointmentId], `/doctor-workspace/emr/${appointmentId}`);
  const [form, setForm] = useState<any>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  const [amend, setAmend] = useState('');
  const timer = useRef<any>(null);
  const dirty = useRef(false);
  const formRef = useRef<any>(null);
  formRef.current = form;

  // First load: start from the saved record, or prefill from the patient's pre-consultation form.
  useEffect(() => {
    if (!data || form) return;
    const n = data.note?.data || {};
    const a = data.assessment || {};
    const h = data.history || {};
    const latest = (k: string) => data.vitals?.find((v: any) => v.kind === k);
    const bp = latest('bp') || latest('blood_pressure');
    setForm({
      chief_complaint: n.chief_complaint ?? a.chief_complaint ?? '',
      hpi: n.hpi ?? [a.duration && `Duration: ${a.duration}`, Array.isArray(a.symptoms) && a.symptoms.length && `Symptoms: ${a.symptoms.join(', ')}`, a.severity && `Severity ${a.severity}/10`, a.notes].filter(Boolean).join('\n'),
      history: n.history ?? [
        h.chronic_conditions?.length && `Conditions: ${[].concat(h.chronic_conditions).join(', ')}`,
        (h.current_medications?.length || a.current_medicines) && `Medicines: ${[].concat(h.current_medications || []).join(', ') || a.current_medicines}`,
        h.past_surgeries?.length && `Surgeries: ${[].concat(h.past_surgeries).join(', ')}`,
      ].filter(Boolean).join('\n'),
      vitals: n.vitals ? safeJson(n.vitals) : { ...(bp ? { bp: bp.value2 ? `${bp.value}/${bp.value2}` : String(bp.value) } : {}), ...(latest('pulse') ? { pulse: String(latest('pulse').value) } : {}), ...(latest('weight') ? { weight: String(latest('weight').value) } : {}), ...(latest('spo2') ? { spo2: String(latest('spo2').value) } : {}) },
      examination: n.examination ?? '',
      system: n.system ? safeJson(n.system) : {},
      assessment: n.assessment ?? '',
      plan: n.plan ?? '',
      follow_up: n.follow_up ? safeJson(n.follow_up) : (data.follow_up ? { date: data.follow_up.due_date, reason: data.follow_up.reason } : {}),
      private_note: n.private_note ?? '',
    });
  }, [data]);

  const final = data?.note?.status === 'final';
  const sys = String(data?.system || 'allopathy');
  const tpl = EMR_SYSTEM[sys] || EMR_SYSTEM.allopathy;
  const rule = data?.rule;

  const save = async (silent = true) => {
    if (!form || final) return;
    clearTimeout(timer.current);
    setState('saving');
    try { await api.put(`/doctor-workspace/emr/${appointmentId}`, { data: formRef.current }); dirty.current = false; setState('saved'); }
    catch (e) { setState('error'); if (!silent) alert(errText(e)); }
  };
  const set = (k: string, v: any) => {
    setForm((f: any) => ({ ...f, [k]: v }));
    dirty.current = true; setState('idle');
    clearTimeout(timer.current); timer.current = setTimeout(() => save(true), 1500);
  };
  const setIn = (k: string, kk: string, v: any) => set(k, { ...(form?.[k] || {}), [kk]: v });
  const applyDraft = (patch: any) => {
    setForm((f: any) => { const n = { ...f, ...patch }; formRef.current = n; return n; });
    dirty.current = true; setState('idle');
    clearTimeout(timer.current); timer.current = setTimeout(() => save(true), 600);
  };
  // Save on leaving the page.
  useEffect(() => () => { clearTimeout(timer.current); }, []);
  useEffect(() => { if (state === 'saved') { const t = setTimeout(() => setState('idle'), 2500); return () => clearTimeout(t); } }, [state]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h);
  }, []);

  const finalize = async () => {
    if (!form.chief_complaint?.trim() || !form.assessment?.trim()) { setMsg('Add the chief complaint and assessment before finalising.'); return; }
    if (!confirm('Finalise this record? It will be locked; later changes are added as dated amendments.')) return;
    try {
      await api.put(`/doctor-workspace/emr/${appointmentId}`, { data: form });
      await api.post(`/doctor-workspace/emr/${appointmentId}/finalize`);
      dirty.current = false; setMsg('');
      qc.invalidateQueries({ queryKey: ['dw-home'] }); refetch();
    } catch (e) { setMsg(errText(e)); }
  };
  const addAmendment = async () => {
    try { await api.put(`/doctor-workspace/emr/${appointmentId}`, { amend }); setAmend(''); refetch(); } catch (e) { alert(errText(e)); }
  };
  const back = async () => { if (dirty.current) await save(true); onBack(); };
  // Save first, so the prescription page starts from the latest diagnosis and follow-up.
  const toRx = async () => { if (dirty.current && !final) await save(true); await qc.invalidateQueries({ queryKey: ['dw-emr', appointmentId] }); onPrescribe(data.appointment.id, data.appointment.patient_name); };

  if (isLoading || (!form && !error)) return <DW><div className="ad-skel" style={{ height: 400 }} /></DW>;
  if (error || !data) return <DW><button className="ad-back" onClick={onBack}><ArrowLeft size={15} /> Back</button><Empty>{errText(error)}</Empty></DW>;
  const ap = data.appointment;
  const ro = final;

  const Sys = (f: EmrField) => {
    const v = form.system?.[f.key];
    if (f.options) {
      const list: string[] = f.multi ? String(v || '').split(',').map(x => x.trim()).filter(Boolean) : [];
      return (
        <Field key={f.key} label={f.label}>
          <div className="dw-chips">{f.options.map(o => {
            const on = f.multi ? list.includes(o) : v === o;
            return <button key={o} type="button" disabled={ro} className={on ? 'on' : ''} onClick={() => setIn('system', f.key, f.multi ? (on ? list.filter(x => x !== o) : [...list, o]).join(', ') : (on ? '' : o))}>{o}</button>;
          })}</div>
        </Field>
      );
    }
    return <Field key={f.key} label={f.label}>{f.rows
      ? <textarea className="ad-in" rows={f.rows} readOnly={ro} placeholder={f.ph} value={v || ''} onChange={e => setIn('system', f.key, e.target.value)} />
      : <input className="ad-in" readOnly={ro} placeholder={f.ph} value={v || ''} onChange={e => setIn('system', f.key, e.target.value)} />}</Field>;
  };

  return (
    <DW>
      {!embedded && <button className="ad-back" onClick={back} style={{ marginBottom: 12 }}><ArrowLeft size={15} /> Back</button>}
      <Head crumb={`Consultation record · ${dayName(ap.appt_date)}, ${t12(ap.appt_time)} · ${MODE_LABEL[ap.consult_type] || ap.consult_type}`}
        title={<span className="dw-pt"><Avatar name={ap.patient_name} size={38} />{ap.patient_name}<span style={{ fontSize: 14, color: '#6B7590', fontWeight: 600 }}>{ageSex(ap.age, ap.gender)}</span></span>}
        right={<>
          {final ? <Pill tone="green"><Lock size={12} /> Finalised</Pill> : <span className="ad-muted" style={{ fontSize: 12.5, alignSelf: 'center' }}>{state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : state === 'error' ? 'Not saved — retry' : 'Draft · autosaves'}</span>}
          {onVideo && ['confirmed', 'ongoing'].includes(ap.status) && <button className="ad-btn" onClick={() => onVideo(ap.id, ap.patient_name)}><Video size={15} /> Join</button>}
          <button className="ad-btn" onClick={toRx}><PillIcon size={15} /> {rule?.can_prescribe_medicines === false ? 'Write plan' : 'Prescribe'}</button>
        </>} />

      <div className={`dw-allergy ${data.allergies?.length ? '' : 'ok'}`} style={{ marginTop: 0, marginBottom: 16 }}>
        {data.allergies?.length ? <AlertTriangle size={16} /> : <ShieldCheck size={16} />}
        <span>{data.allergies?.length ? <><b>Allergies:</b> {data.allergies.join(', ')}</> : 'No allergies recorded. Confirm with the patient.'}</span>
      </div>

      <div className="dw-grid">
        <div>
          {!final && <ScribeCard appointmentId={appointmentId} sysFields={tpl.fields} form={form} onApply={applyDraft} consultType={ap.consult_type} />}
          <Card title="Presenting problem">
            <Field label="Chief complaint *"><input className="ad-in" readOnly={ro} value={form.chief_complaint} onChange={e => set('chief_complaint', e.target.value)} placeholder="e.g. Burning in the chest after meals for 2 weeks" /></Field>
            <Field label="History of present illness"><textarea className="ad-in" rows={4} readOnly={ro} value={form.hpi} onChange={e => set('hpi', e.target.value)} placeholder="Onset, duration, progression, associated symptoms, what makes it better or worse" /></Field>
            <Field label="Relevant history" hint="Past illness, medicines, surgeries, family and social history"><textarea className="ad-in" rows={3} readOnly={ro} value={form.history} onChange={e => set('history', e.target.value)} /></Field>
          </Card>

          <Card title="Examination">
            <div className="dw-sec-h">Vitals</div>
            <div className="dw-form" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
              {VITALS.map(([k, l, ph]) => <Field key={k} label={l}><input className="ad-in" readOnly={ro} placeholder={ph} value={form.vitals?.[k] || ''} onChange={e => setIn('vitals', k, e.target.value)} /></Field>)}
            </div>
            <Field label="Examination findings"><textarea className="ad-in" rows={3} readOnly={ro} value={form.examination} onChange={e => set('examination', e.target.value)} placeholder={ap.consult_type === 'chat' ? 'Chat consultation — note what the patient reported or showed' : 'What you observed on the call'} /></Field>
          </Card>

          <Card title={tpl.title} right={<span className="dw-tag blue">{sys}</span>}>
            <div className="dw-form">{tpl.fields.map(f => <div key={f.key} className={f.rows || f.options ? 'full' : ''}>{Sys(f)}</div>)}</div>
          </Card>

          <Card title="Assessment and plan">
            <Field label={`${assessmentLabel(sys, rule?.medical_practitioner)} *`} hint={rule?.medical_practitioner === false ? 'As a therapist, record a wellness assessment — not a medical diagnosis.' : undefined}>
              <input className="ad-in" readOnly={ro} value={form.assessment} onChange={e => set('assessment', e.target.value)} />
            </Field>
            <Field label="Treatment plan"><textarea className="ad-in" rows={4} readOnly={ro} value={form.plan} onChange={e => set('plan', e.target.value)} placeholder="Treatment, lifestyle, investigations, red flags explained to the patient" /></Field>
            {rule && <Notice tone={rule.medical_practitioner ? 'blue' : 'amber'}><b>Your scope:</b> {rule.note}</Notice>}
            <div className="dw-sec-h" style={{ marginTop: 14 }}>Prescription</div>
            {data.prescriptions?.length
              ? <div className="dw-list">{data.prescriptions.map((p: any) => <div key={p.id} className="dw-li"><FileText size={16} color="#2F6FED" /><div><b>Issued {new Date(p.issued_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</b><small>Verification code {p.verify_code || '—'}</small></div></div>)}</div>
              : <div className="ad-muted" style={{ fontSize: 13 }}>No prescription yet. <button className="ad-link" onClick={toRx}>Write one</button></div>}
          </Card>

          <Card title="Follow-up">
            <div className="dw-form">
              <Field label="Review on"><input type="date" className="ad-in" readOnly={ro} min={todayYmd()} value={form.follow_up?.date || ''} onChange={e => setIn('follow_up', 'date', e.target.value)} /></Field>
              <Field label="Reason"><input className="ad-in" readOnly={ro} placeholder="e.g. Review response to treatment" value={form.follow_up?.reason || ''} onChange={e => setIn('follow_up', 'reason', e.target.value)} /></Field>
              <div className="full"><Field label="Instructions for the patient"><textarea className="ad-in" rows={2} readOnly={ro} value={form.follow_up?.instructions || ''} onChange={e => setIn('follow_up', 'instructions', e.target.value)} placeholder="e.g. Bring your blood report; come earlier if pain worsens" /></Field></div>
            </div>
            <div className="ad-muted" style={{ fontSize: 12.5, display: 'flex', gap: 6, alignItems: 'center' }}><CalendarPlus size={14} /> When you finalise, the follow-up is tracked and the patient is reminded 2 days before.</div>
          </Card>

          <Card title="Private note">
            <textarea className="ad-in" rows={2} readOnly={ro} value={form.private_note} onChange={e => set('private_note', e.target.value)} placeholder="Only you can see this. Not shared with the patient." />
          </Card>

          {final && (
            <Card title="Amendments">
              {(data.note?.data?.amendments || []).map((a: any, i: number) => <div key={i} className="dw-li"><History size={15} /><div><b>{new Date(a.at).toLocaleString('en-IN')}</b><small style={{ whiteSpace: 'normal' }}>{a.text}</small></div></div>)}
              <Field label="Add an amendment" hint="Dated and kept with the record; the original stays unchanged."><textarea className="ad-in" rows={2} value={amend} onChange={e => setAmend(e.target.value)} /></Field>
              <button className="ad-btn" disabled={!amend.trim()} onClick={addAmendment}>Add amendment</button>
            </Card>
          )}

          {!final && (
            <div className="dw-sticky">
              <span className="grow">{msg ? <span style={{ color: '#D92D20' }}>{msg}</span> : 'Finalise when the consultation is complete. The record locks and syncs to the consultation notes.'}</span>
              <button className="ad-btn" onClick={() => save(false)}><Save size={15} /> Save draft</button>
              <button className="ad-btn primary" onClick={finalize}><CheckCircle2 size={15} /> Finalise record</button>
            </div>
          )}
        </div>

        <div>
          <BriefCard appointmentId={appointmentId} />
          {data.shared_summary && <SharedSummary s={data.shared_summary} />}
          {data.assessment && (
            <Card title="Patient's pre-consultation form">
              <dl className="dw-kv">
                {data.assessment.chief_complaint && <><dt>Complaint</dt><dd>{data.assessment.chief_complaint}</dd></>}
                {data.assessment.duration && <><dt>Duration</dt><dd>{data.assessment.duration}</dd></>}
                {Array.isArray(data.assessment.symptoms) && data.assessment.symptoms.length > 0 && <><dt>Symptoms</dt><dd>{data.assessment.symptoms.join(', ')}</dd></>}
                {data.assessment.severity != null && <><dt>Severity</dt><dd>{data.assessment.severity}/10</dd></>}
                {data.assessment.current_medicines && <><dt>Taking</dt><dd>{data.assessment.current_medicines}</dd></>}
              </dl>
              {Array.isArray(data.assessment.red_flags) && data.assessment.red_flags.length > 0 && <div className="dw-allergy"><AlertTriangle size={15} /><span><b>Red flags reported:</b> {data.assessment.red_flags.map((r: any) => typeof r === 'string' ? r : r?.label || r?.text || '').filter(Boolean).join(', ')}</span></div>}
            </Card>
          )}
          <Card title="Health summary">
            <dl className="dw-kv">
              <dt>Blood group</dt><dd>{data.history?.blood_group || '—'}</dd>
              <dt>Conditions</dt><dd>{[].concat(data.history?.chronic_conditions || []).join(', ') || '—'}</dd>
              <dt>Medicines</dt><dd>{[].concat(data.history?.current_medications || []).join(', ') || '—'}</dd>
            </dl>
            {data.vitals?.length > 0 && <>
              <div className="dw-sec-h" style={{ marginTop: 14 }}>Latest readings</div>
              <dl className="dw-kv">{data.vitals.flatMap((v: any) => [<dt key={`t${v.kind}`}>{v.kind.replace(/_/g, ' ')}</dt>, <dd key={`d${v.kind}`}>{v.value}{v.value2 != null ? `/${v.value2}` : ''} <small className="ad-muted">· {v.taken_at}</small></dd>])}</dl>
            </>}
          </Card>
          <Card title="Previous visits with you">
            {data.previous?.length ? <div className="dw-list">{data.previous.map((p: any) => (
              <div key={p.appointment_id} className="dw-li"><div><b>{dayName(p.appt_date)} · {p.assessment || 'No assessment'}</b><small style={{ whiteSpace: 'normal' }}>{p.plan || ''}</small></div></div>
            ))}</div> : <Empty>First consultation with this patient.</Empty>}
          </Card>
        </div>
      </div>
    </DW>
  );
}

/** Doctor-ready history the patient chose to share for this consultation. */
export function SharedSummary({ s }: { s: any }) {
  const [open, setOpen] = useState(false);
  const c = s.content || {};
  const secs = (c.sections || []) as any[];
  return (
    <Card title={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Sparkles size={15} color="#7C3AED" /> Shared by the patient</span>}
      right={<span className="dw-tag">{new Date(s.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}>
      <p style={{ fontSize: 13.5, fontWeight: 650, lineHeight: 1.5, margin: '0 0 8px' }}>{c.headline}</p>
      {(open ? secs : secs.slice(0, 2)).map((x, i) => (
        <div key={i} style={{ marginBottom: 8 }}>
          <div className="dw-sec-h" style={{ marginBottom: 4 }}>{x.title}</div>
          {x.points.map((p: any, j: number) => <div key={j} style={{ fontSize: 12.5, lineHeight: 1.5, padding: '2px 0 2px 10px', borderLeft: `2px solid ${p.attention ? '#EF4444' : '#E3E8F0'}`, marginBottom: 3 }}>{p.text}</div>)}
        </div>))}
      {secs.length > 2 && <button className="ad-link" onClick={() => setOpen(!open)}>{open ? 'Show less' : `Show all ${secs.length} sections`}</button>}
      {s.patient_note && <div className="dw-allergy ok" style={{ background: '#F5F3FF', borderColor: '#DDD6FE', color: '#4C1D95' }}><span><b>Patient's note:</b> {s.patient_note}</span></div>}
      <p className="ad-muted" style={{ fontSize: 11.5, margin: '8px 0 0' }}>AI-generated from the patient's records and reviewed by the patient before sharing. Verify against source documents.</p>
    </Card>
  );
}

function safeJson(v: any) { if (v && typeof v === 'object') return v; try { return JSON.parse(v); } catch { return {}; } }
