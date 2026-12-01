import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { ArrowLeft, Plus, Trash2, AlertTriangle, ShieldCheck, CheckCircle2, FileDown, BookmarkPlus, Bookmark, Stethoscope, Lock, QrCode } from 'lucide-react';
import { DW, Head, EXTRA_FIELDS, KIND_LABEL, todayYmd, Standing } from './doctor/kit';
import { Card, Field, Notice, Modal, errText } from './admin/ui';
import { downloadPrescriptionPdf } from '../utils/rxPdf';
import { RxAssist } from './doctor/Assist';

type Item = { kind: string; medicine_name: string; dosage: string; frequency: string; duration_days: string; instructions: string; extra: Record<string, string> };
const FREQ: Record<string, string[]> = {
  medicine: ['Once daily', 'Twice daily', 'Three times daily', 'Four times daily', 'At bedtime', 'Every 8 hours', 'As needed', '1-0-1', '1-1-1', '0-0-1'],
  therapy: ['Daily', 'Twice daily', 'Alternate days', 'Twice a week', 'Weekly'],
  exercise: ['Daily', 'Twice daily', 'Morning', 'Evening', '5 days a week'],
  diet: ['Daily', 'For the course', 'Breakfast', 'Lunch', 'Dinner'],
  advice: [], test: ['Once', 'Fasting', 'Before next visit'],
};
const blank = (kind = 'medicine'): Item => ({ kind, medicine_name: '', dosage: '', frequency: '', duration_days: '', instructions: '', extra: {} });
const NAME_PH: Record<string, string> = { medicine: 'Medicine name', therapy: 'Therapy / procedure', diet: 'Diet instruction', exercise: 'Exercise / asana / practice', advice: 'Advice', test: 'Test name' };

export default function WritePrescriptionPage({ appointmentId, patientName, onDone }: { appointmentId?: string; patientName?: string; onDone: () => void }) {
  const qc = useQueryClient();
  const { data: practice } = useQuery({ queryKey: ['dw-practice'], queryFn: async () => (await api.get('/doctor-workspace/practice')).data.data, retry: false });
  const { data: ctx, isLoading: ctxLoading, isError: ctxError } = useQuery({ queryKey: ['rx-ctx', appointmentId], enabled: !!appointmentId, queryFn: async () => (await api.get(`/clinical/appointments/${appointmentId}`)).data.data, retry: false });
  const { data: emr } = useQuery({ queryKey: ['dw-emr', appointmentId], enabled: !!appointmentId, queryFn: async () => (await api.get(`/doctor-workspace/emr/${appointmentId}`)).data.data, retry: false });
  const { data: sets } = useQuery({ queryKey: ['dw-rxsets'], queryFn: async () => (await api.get('/doctor-workspace/rx-templates')).data.data, retry: false });

  const rule = practice?.rule;
  const sys: string = practice?.system || 'allopathy';
  const kinds: string[] = rule?.allowed_kinds || ['medicine', 'test', 'diet', 'exercise', 'advice'];
  const firstKind = kinds.includes('medicine') ? 'medicine' : kinds[0];

  const [items, setItems] = useState<Item[]>([]);
  const [diagnosis, setDiagnosis] = useState('');
  const [advice, setAdvice] = useState('');
  const [follow, setFollow] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ id: string; code: string } | null>(null);
  const [warnings, setWarnings] = useState<any[]>([]);
  const [override, setOverride] = useState('');
  const [saveSet, setSaveSet] = useState<string | null>(null);
  const seeded = useRef(false);

  useEffect(() => { if (practice && !items.length) setItems([blank(firstKind)]); }, [practice]);
  // Diagnosis and follow-up from the consultation record, if written.
  useEffect(() => {
    if (!emr || seeded.current) return;
    seeded.current = true;
    const d = emr.note?.data || {};
    if (d.assessment) setDiagnosis(d.assessment);
    const fu = typeof d.follow_up === 'string' ? (() => { try { return JSON.parse(d.follow_up); } catch { return {}; } })() : d.follow_up;
    if (fu?.date) setFollow(fu.date);
  }, [emr]);

  const upd = (i: number, patch: Partial<Item>) => setItems(p => p.map((it, j) => j === i ? { ...it, ...patch } : it));
  const filled = items.filter(i => i.medicine_name.trim());

  const issue = async (withOverride = false) => {
    if (!filled.length) { setError('Add at least one item.'); return; }
    setSaving(true); setError('');
    try {
      const r = await api.post('/prescriptions', {
        appointment_id: appointmentId, diagnosis: diagnosis.trim() || undefined, advice: advice.trim() || undefined, follow_up_date: follow || undefined,
        ...(withOverride ? { allergy_acknowledged: true, allergy_override_reason: override.trim() } : {}),
        items: filled.map(i => ({ kind: i.kind, medicine_name: i.medicine_name.trim(), dosage: i.dosage.trim() || undefined, frequency: i.frequency || undefined, duration_days: i.duration_days ? Number(i.duration_days) : undefined, instructions: i.instructions.trim() || undefined, extra: i.extra })),
      });
      setDone({ id: r.data.data.id, code: r.data.data.verify_code });
      qc.invalidateQueries({ queryKey: ['dw-emr', appointmentId] }); qc.invalidateQueries({ queryKey: ['dw-home'] });
    } catch (e: any) {
      const er = e?.response?.data?.error;
      if (er?.code === 'ALLERGY_WARNING' || er?.code === 'REASON_REQUIRED') { setWarnings(er.details?.warnings || []); if (er.code === 'REASON_REQUIRED') setError(er.message); }
      else setError(errText(e));
    } finally { setSaving(false); }
  };

  const applySet = (s: any) => {
    const its: Item[] = (s.items || []).filter((i: any) => kinds.includes(i.kind || 'medicine')).map((i: any) => ({ ...blank(i.kind || 'medicine'), ...i, duration_days: i.duration_days ? String(i.duration_days) : '', extra: i.extra || {} }));
    setItems(p => [...p.filter(x => x.medicine_name.trim()), ...its]);
    if (s.advice && !advice) setAdvice(s.advice);
  };
  const storeSet = async () => {
    try { await api.post('/doctor-workspace/rx-templates', { name: saveSet, items: filled, advice }); setSaveSet(null); qc.invalidateQueries({ queryKey: ['dw-rxsets'] }); }
    catch (e) { alert(errText(e)); }
  };

  if (done) return (
    <DW>
      <Card>
        <div style={{ textAlign: 'center', padding: '26px 10px' }}>
          <CheckCircle2 size={52} color="#16A34A" />
          <h2 style={{ margin: '12px 0 6px' }}>Prescription issued</h2>
          <p className="ad-muted" style={{ margin: '0 auto 6px', maxWidth: 460, fontSize: 14 }}>It's in {patientName || 'the patient'}'s app now{filled.some(i => i.kind === 'medicine') ? ', with dose reminders set up' : ''}. The PDF carries your signature and a QR code anyone can scan to confirm it's genuine.</p>
          <p style={{ fontSize: 13 }}><QrCode size={14} style={{ verticalAlign: -2 }} /> Verification code <b>{done.code}</b></p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14, flexWrap: 'wrap' }}>
            <button className="ad-btn" onClick={() => downloadPrescriptionPdf(done.id).catch(e => alert(errText(e)))}><FileDown size={15} /> Download PDF</button>
            <button className="ad-btn primary" onClick={onDone}>Done</button>
          </div>
          {!practice?.has_signature && <Notice tone="amber">You haven't added a signature yet — add it in Credentials so it prints on your prescriptions.</Notice>}
        </div>
      </Card>
    </DW>
  );

  const allergies: string[] = ctx?.allergies || emr?.allergies || [];
  return (
    <DW>
      <button className="ad-back" onClick={onDone} style={{ marginBottom: 12 }}><ArrowLeft size={15} /> Back</button>
      <Head crumb={<><Stethoscope size={13} style={{ verticalAlign: -2 }} /> {rule?.title || 'Prescription'}</>} title={rule?.can_prescribe_medicines === false ? 'Write care plan' : 'Write prescription'}
        sub={patientName ? <>for <b>{patientName}</b></> : undefined}
        right={sets?.length ? <select className="ad-in" value="" onChange={e => { const s = sets.find((x: any) => String(x.id) === e.target.value); if (s) applySet(s); }}><option value="">Use a saved set…</option>{sets.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select> : undefined} />
      <Standing status={practice?.governance_status} note={practice?.governance_note} />

      <div className={`dw-allergy ${allergies.length || (appointmentId && ctxError) ? '' : 'ok'}`} style={{ marginTop: 0, marginBottom: 14 }}>
        {allergies.length || ctxError ? <AlertTriangle size={16} /> : <ShieldCheck size={16} />}
        <span>{appointmentId && ctxLoading ? "Checking this patient's recorded allergies…" : ctxError ? <><b>Couldn't load allergies.</b> Ask the patient before prescribing.</> : allergies.length ? <><b>Allergies:</b> {allergies.join(', ')}</> : 'No allergies recorded. Confirm with the patient.'}
          {ctx?.assessment?.current_medicines && <><br /><b>Currently taking:</b> {ctx.assessment.current_medicines}</>}</span>
      </div>
      {rule && <Notice tone={rule.medical_practitioner ? 'blue' : 'amber'}><Lock size={13} style={{ verticalAlign: -2 }} /> <b>{sys[0].toUpperCase() + sys.slice(1)} scope:</b> {rule.note}</Notice>}

      <div className="dw-grid" style={{ marginTop: 14 }}>
        <div>
          <Card title={rule?.medical_practitioner === false ? 'Assessment' : 'Diagnosis'}>
            <input className="ad-in" value={diagnosis} onChange={e => setDiagnosis(e.target.value)} placeholder={rule?.medical_practitioner === false ? 'e.g. Stress, poor posture' : 'e.g. Amlapitta / GERD'} />
          </Card>
          <Card title="Plan">
            {items.map((it, i) => <ItemRow key={i} it={it} i={i} sys={sys} kinds={kinds} onChange={p => upd(i, p)} onRemove={items.length > 1 ? () => setItems(p => p.filter((_, j) => j !== i)) : undefined} />)}
            <div className="dw-chips" style={{ alignItems: 'center' }}><span className="ad-muted" style={{ fontSize: 12.5, marginRight: 2 }}>Add:</span>{kinds.map(k => <button key={k} onClick={() => setItems(p => [...p, blank(k)])}><Plus size={11} /> {KIND_LABEL[k]}</button>)}</div>
          </Card>
          {appointmentId && <RxAssist appointmentId={appointmentId} diagnosis={diagnosis} items={items} onAdd={(add, adv) => {
            const ok = add.filter(i => kinds.includes(i.kind));
            if (ok.length) setItems(p => [...p.filter(x => x.medicine_name.trim()), ...ok]);
            if (adv) setAdvice(a => (a.trim() ? `${a.trim()}\n${adv}` : adv));
          }} />}
          <Card title="Advice and follow-up">
            <Field label="Advice for the patient"><textarea className="ad-in" rows={3} value={advice} onChange={e => setAdvice(e.target.value)} placeholder="Lifestyle, what to avoid, warning signs that need urgent care" /></Field>
            <Field label="Follow-up on" hint="Creates a tracked follow-up and reminds the patient"><input type="date" className="ad-in" min={todayYmd(1)} value={follow} onChange={e => setFollow(e.target.value)} style={{ maxWidth: 220 }} /></Field>
          </Card>

          {warnings.length > 0 && (
            <Card title={<span style={{ color: '#991B1B' }}><AlertTriangle size={16} style={{ verticalAlign: -3 }} /> Allergy warning — not issued yet</span>}>
              {warnings.map((w, i) => <div key={i} style={{ fontSize: 13.5 }}>• {w.reason}</div>)}
              <Field label="Change the item, or record your clinical reason to prescribe anyway"><textarea className="ad-in" rows={2} value={override} onChange={e => setOverride(e.target.value)} /></Field>
              <button className="ad-btn danger" disabled={!override.trim() || saving} onClick={() => issue(true)}>Prescribe anyway</button>
            </Card>
          )}

          <div className="dw-sticky">
            <span className="grow">{error ? <span style={{ color: '#D92D20' }}>{error}</span> : `${filled.length} item${filled.length === 1 ? '' : 's'}`}</span>
            <button className="ad-btn" disabled={!filled.length} onClick={() => setSaveSet('')}><BookmarkPlus size={15} /> Save as set</button>
            <button className="ad-btn primary" disabled={saving || !filled.length || practice?.governance_status === 'suspended'} onClick={() => issue(false)}>{saving ? 'Issuing…' : 'Issue & sign'}</button>
          </div>
        </div>
        <div>
          <Card title="Preview">
            <div style={{ fontSize: 13 }}>
              <div style={{ fontWeight: 800 }}>{patientName || 'Patient'}</div>
              {diagnosis && <div className="ad-muted" style={{ marginBottom: 8 }}>{diagnosis}</div>}
              {filled.length ? Object.entries(filled.reduce((g: any, it) => ((g[it.kind] ||= []).push(it), g), {})).map(([k, its]: any) => (
                <div key={k} style={{ marginTop: 10 }}>
                  <div className="dw-sec-h" style={{ marginBottom: 4 }}>{KIND_LABEL[k]}</div>
                  {its.map((it: Item, j: number) => <div key={j} style={{ padding: '5px 0', borderTop: j ? '1px solid #EEF1F6' : 0 }}><b>{it.medicine_name}</b><div className="ad-muted" style={{ fontSize: 12 }}>{[it.dosage, it.frequency, it.duration_days && `${it.duration_days} days`, ...Object.values(it.extra || {})].filter(Boolean).join(' · ')}</div>{it.instructions && <div style={{ fontSize: 12, color: '#2F6FED' }}>{it.instructions}</div>}</div>)}
                </div>)) : <div className="ad-muted">Items you add appear here.</div>}
              {advice && <div style={{ marginTop: 10, padding: 8, background: '#FFFBEB', borderRadius: 8, fontSize: 12 }}>{advice}</div>}
              {follow && <div style={{ marginTop: 8, fontSize: 12 }}><b>Follow-up:</b> {follow}</div>}
            </div>
          </Card>
          {sets?.length > 0 && <Card title="Saved sets">{sets.map((s: any) => <div key={s.id} className="dw-li click" onClick={() => applySet(s)}><Bookmark size={15} color="#2F6FED" /><div><b>{s.name}</b><small>{(s.items || []).map((x: any) => x.medicine_name).join(', ')}</small></div><button className="dw-mini" aria-label="Delete set" onClick={async e => { e.stopPropagation(); if (confirm(`Delete "${s.name}"?`)) { await api.delete(`/doctor-workspace/rx-templates/${s.id}`); qc.invalidateQueries({ queryKey: ['dw-rxsets'] }); } }}><Trash2 size={12} /></button></div>)}</Card>}
        </div>
      </div>
      {saveSet != null && <Modal title="Save as a prescription set" onClose={() => setSaveSet(null)}>
        <Field label="Name" hint="e.g. Acidity — standard"><input className="ad-in" autoFocus value={saveSet} onChange={e => setSaveSet(e.target.value)} /></Field>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="ad-btn" onClick={() => setSaveSet(null)}>Cancel</button><button className="ad-btn primary" disabled={!saveSet.trim()} onClick={storeSet}>Save</button></div>
      </Modal>}
    </DW>
  );
}

function ItemRow({ it, i, sys, kinds, onChange, onRemove }: { it: Item; i: number; sys: string; kinds: string[]; onChange: (p: Partial<Item>) => void; onRemove?: () => void }) {
  const [sugg, setSugg] = useState<any[]>([]);
  const [focus, setFocus] = useState(false);
  const t = useRef<any>(null);
  const extras = EXTRA_FIELDS[sys]?.[it.kind] || [];
  const search = (q: string) => {
    clearTimeout(t.current);
    if (q.trim().length < 2) { setSugg([]); return; }
    t.current = setTimeout(async () => { try { const r = await api.get('/doctor-workspace/medicines', { params: { q } }); setSugg((r.data.data || []).filter((m: any) => m.kind === it.kind)); } catch { setSugg([]); } }, 220);
  };
  const pick = (m: any) => { onChange({ medicine_name: m.name, dosage: m.dosage || it.dosage, frequency: m.frequency || it.frequency, duration_days: m.duration_days ? String(m.duration_days) : it.duration_days, instructions: m.instructions || it.instructions, extra: { ...(m.extra || {}), ...it.extra } }); setSugg([]); };
  const simple = it.kind === 'advice';
  return (
    <div style={{ border: '1px solid #E8ECF3', borderRadius: 12, padding: 12, marginBottom: 10, background: '#FBFCFE' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
        <span className="dw-tag blue">{i + 1}</span>
        <select className="ad-in sm" value={it.kind} onChange={e => onChange({ kind: e.target.value, extra: {} })}>{kinds.map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
        <span style={{ flex: 1 }} />
        {onRemove && <button className="dw-mini" onClick={onRemove} aria-label="Remove item"><Trash2 size={12} /></button>}
      </div>
      <div style={{ position: 'relative' }}>
        <input className="ad-in" placeholder={NAME_PH[it.kind]} value={it.medicine_name} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)}
          onChange={e => { onChange({ medicine_name: e.target.value }); search(e.target.value); }} />
        {focus && sugg.length > 0 && (
          <div className="ad-results">{sugg.map(m => <button key={m.id} onMouseDown={() => pick(m)}><div><b>{m.name}</b><small>{[m.dosage, m.frequency, m.duration_days && `${m.duration_days} d`].filter(Boolean).join(' · ') || 'From your catalogue'}</small></div></button>)}</div>
        )}
      </div>
      {!simple && <div className="dw-form" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', marginTop: 8 }}>
        {it.kind !== 'test' && <Field label={it.kind === 'medicine' ? 'Dose' : 'Amount / duration'}><input className="ad-in sm" value={it.dosage} onChange={e => onChange({ dosage: e.target.value })} placeholder={it.kind === 'medicine' ? (sys === 'homeopathy' ? '4 pills' : sys === 'ayurveda' ? '3 g' : '500 mg') : '15 min'} /></Field>}
        <Field label="Frequency"><input className="ad-in sm" list={`fq-${it.kind}`} value={it.frequency} onChange={e => onChange({ frequency: e.target.value })} /><datalist id={`fq-${it.kind}`}>{(FREQ[it.kind] || []).map(f => <option key={f} value={f} />)}</datalist></Field>
        {it.kind !== 'test' && <Field label="Days"><input className="ad-in sm" type="number" min={1} max={365} value={it.duration_days} onChange={e => onChange({ duration_days: e.target.value })} /></Field>}
        {extras.map(f => <Field key={f.key} label={f.label}>{f.options
          ? <select className="ad-in sm" value={it.extra[f.key] || ''} onChange={e => onChange({ extra: { ...it.extra, [f.key]: e.target.value } })}><option value="">—</option>{f.options.map(o => <option key={o} value={o}>{o}</option>)}</select>
          : <input className="ad-in sm" placeholder={f.ph} value={it.extra[f.key] || ''} onChange={e => onChange({ extra: { ...it.extra, [f.key]: e.target.value } })} />}</Field>)}
      </div>}
      <input className="ad-in sm" style={{ marginTop: simple ? 8 : 0 }} placeholder="Instructions (optional)" value={it.instructions} onChange={e => onChange({ instructions: e.target.value })} />
    </div>
  );
}
