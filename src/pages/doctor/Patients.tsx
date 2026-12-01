import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api';
import { useGet, Card, Empty, Pill, Table, Avatar, Modal, Field, Notice, errText } from '../admin/ui';
import { SharedSummary } from './Emr';
import { DW, Head, ageSex, dayName, t12, MODE_LABEL, todayYmd, KIND_LABEL } from './kit';
import { ArrowLeft, Search, FileText, CalendarPlus, AlertTriangle, ShieldCheck, Activity, Pill as PillIcon, FolderOpen } from 'lucide-react';

type Props = { initialId?: string | null; onEmr: (apptId: string) => void };

export default function PatientsPage({ initialId, onEmr }: Props) {
  const [open, setOpen] = useState<string | null>(initialId || null);
  const [q, setQ] = useState('');
  const { data, isLoading } = useGet<any[]>(['dw-patients', q], '/doctor-workspace/patients', { params: q.trim().length >= 2 ? { q: q.trim() } : undefined });
  if (open) return <PatientChart id={open} onBack={() => setOpen(null)} onEmr={onEmr} />;
  return (
    <DW>
      <Head title="Patients" sub="Everyone you have consulted. Open a patient to see their record, prescriptions, reports and follow-ups." />
      <Card pad={false}>
        <div style={{ padding: 14 }}>
          <div className="ad-search" style={{ width: '100%', maxWidth: 420 }}><Search size={16} /><input placeholder="Search by name" value={q} onChange={e => setQ(e.target.value)} /></div>
        </div>
        {isLoading ? <div className="ad-skel" style={{ height: 200, margin: 14 }} /> :
          <Table rows={data || []} rowKey={(r: any) => r.id} onRow={(r: any) => setOpen(r.id)} empty="No patients yet. Patients appear here after their first booking with you."
            cols={[
              ['Patient', (r: any) => <div className="dw-pt"><Avatar name={r.full_name} size={32} /><div><b style={{ fontSize: 13.5 }}>{r.full_name}</b><div className="ad-muted" style={{ fontSize: 12 }}>{ageSex(r.age, r.gender) || '—'}</div></div></div>],
              ['Visits', (r: any) => r.visits],
              ['Last visit', (r: any) => r.last_visit ? dayName(r.last_visit) : '—'],
              ['Last assessment', (r: any) => <span className="ad-muted">{r.last_assessment || '—'}</span>],
              ['Next', (r: any) => r.next_visit ? <span className="dw-tag blue">{dayName(r.next_visit)}</span> : r.follow_up ? <span className={`dw-tag ${r.follow_up < todayYmd() ? 'red' : ''}`}>Follow-up {dayName(r.follow_up)}</span> : '—'],
            ]} />}
      </Card>
    </DW>
  );
}

function PatientChart({ id, onBack, onEmr }: { id: string; onBack: () => void; onEmr: (apptId: string) => void }) {
  const qc = useQueryClient();
  const { data, isLoading, error } = useGet<any>(['dw-patient', id], `/doctor-workspace/patients/${id}`);
  const [fu, setFu] = useState<any>(null);
  const [tab, setTab] = useState<'visits' | 'rx' | 'records' | 'results'>('visits');
  const { data: ins } = useGet<any>(['dw-pt-ins', id], `/doctor-workspace/patients/${id}/insights`);

  const saveFu = async () => {
    try { await api.post('/doctor-workspace/follow-ups', { patient_id: id, due_date: fu.date, reason: fu.reason, instructions: fu.instructions }); setFu(null); qc.invalidateQueries({ queryKey: ['dw-patient', id] }); }
    catch (e) { alert(errText(e)); }
  };
  const openRecord = async (rid: string) => {
    try { const r = await api.get(`/patients/me/records/${rid}/view`); window.open(r.data.data.url, '_blank', 'noopener'); }
    catch { alert('This report can be opened from the consultation where it was shared.'); }
  };

  if (isLoading) return <DW><div className="ad-skel" style={{ height: 400 }} /></DW>;
  if (error || !data) return <DW><button className="ad-back" onClick={onBack}><ArrowLeft size={15} /> Patients</button><Empty>{errText(error)}</Empty></DW>;
  const p = data.patient;
  return (
    <DW>
      <button className="ad-back" onClick={onBack} style={{ marginBottom: 12 }}><ArrowLeft size={15} /> Patients</button>
      <Head title={<span className="dw-pt"><Avatar name={p.full_name} size={42} />{p.full_name}</span>} sub={[ageSex(p.age, p.gender), p.blood_group || data.history?.blood_group].filter(Boolean).join(' · ')}
        right={<button className="ad-btn primary" onClick={() => setFu({ date: todayYmd(14), reason: '', instructions: '' })}><CalendarPlus size={15} /> Plan follow-up</button>} />
      <div className={`dw-allergy ${data.allergies?.length ? '' : 'ok'}`} style={{ marginTop: 0, marginBottom: 16 }}>
        {data.allergies?.length ? <AlertTriangle size={16} /> : <ShieldCheck size={16} />}<span>{data.allergies?.length ? <><b>Allergies:</b> {data.allergies.join(', ')}</> : 'No allergies recorded.'}</span>
      </div>
      <div className="dw-grid">
        <div>
          <Card title={
            <div className="ad-tabs" style={{ margin: 0 }}>
              {([['visits', `Consultations (${data.visits.length})`], ['rx', `Prescriptions (${data.prescriptions.length})`], ['records', `Reports (${data.records.length})`], ['results', 'Results & conditions']] as const).map(([k, l]) =>
                <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
            </div>}>
            {tab === 'visits' && (data.visits.length ? <div className="dw-list">{data.visits.map((v: any) => (
              <div key={v.id} className="dw-li click" onClick={() => onEmr(v.id)}>
                <div className="dw-time">{t12(v.appt_time)}<small>{dayName(v.appt_date)}</small></div>
                <div><b>{v.emr?.assessment || v.chief_complaint || 'Consultation'}</b><small>{[MODE_LABEL[v.consult_type], v.emr?.chief_complaint || v.chief_complaint, v.prescriptions?.length ? `${v.prescriptions.length} prescription` : null].filter(Boolean).join(' · ')}</small></div>
                <Pill v={v.status} />
                {v.emr_status === 'final' ? <span className="dw-tag green">Record final</span> : v.emr_status ? <span className="dw-tag">Draft</span> : v.status === 'completed' ? <span className="dw-tag red">No record</span> : null}
              </div>))}</div> : <Empty>No consultations.</Empty>)}
            {tab === 'rx' && (data.prescriptions.length ? <div className="dw-list">{data.prescriptions.map((r: any) => (
              <div key={r.id} className="dw-li"><PillIcon size={16} color="#2F6FED" /><div><b>{new Date(r.issued_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}{r.diagnosis ? ` · ${r.diagnosis}` : ''}</b>
                <small style={{ whiteSpace: 'normal' }}>{(r.items || []).filter((i: any) => i?.name).map((i: any) => `${i.name}${i.kind && i.kind !== 'medicine' ? ` (${KIND_LABEL[i.kind] || i.kind})` : ''}${i.dosage ? ` ${i.dosage}` : ''}`).join(' · ')}</small></div></div>))}</div> : <Empty>No prescriptions from you yet.</Empty>)}
            {tab === 'records' && data.records_access && !data.records_access.all && <Notice tone="amber">{data.records_access.hidden ? `${data.records_access.hidden} report${data.records_access.hidden === 1 ? ' is' : 's are'} not shared with you. ` : ''}The patient controls who sees their records; access opens automatically during a consultation unless they turn it off.</Notice>}
            {tab === 'records' && data.records_access?.all && data.records_access.until && <div className="ad-muted" style={{ fontSize: 12, marginBottom: 8 }}>Shared during your consultation, until {dayName(data.records_access.until)}. Each view is shown to the patient.</div>}
            {tab === 'results' && <ResultsTab ins={ins} />}
            {tab === 'records' && (data.records.length ? <div className="dw-list">{data.records.map((r: any) => (
              <div key={r.id} className="dw-li"><FolderOpen size={16} color="#2F6FED" /><div><b>{r.test_name || 'Report'}</b><small>{[r.category, r.report_date].filter(Boolean).join(' · ')}</small></div>{r.out_of_range > 0 && <span className={`dw-tag ${r.escalation === 'urgent' ? 'red' : ''}`}>{r.out_of_range} out of range</span>}{r.has_file && <button className="dw-mini" onClick={() => openRecord(r.id)}>Open</button>}</div>))}</div> : <Empty>The patient hasn't uploaded reports.</Empty>)}
          </Card>
        </div>
        <div>
          {ins?.summary && <SharedSummary s={ins.summary} />}
          <Card title="Health summary">
            <dl className="dw-kv">
              <dt>Conditions</dt><dd>{[].concat(data.history?.chronic_conditions || []).join(', ') || '—'}</dd>
              <dt>Surgeries</dt><dd>{[].concat(data.history?.past_surgeries || []).join(', ') || '—'}</dd>
              <dt>Family history</dt><dd>{[].concat(data.history?.family_history || []).join(', ') || '—'}</dd>
            </dl>
          </Card>
          <Card title="Taking now">
            {data.current_medicines.length ? <div className="dw-list">{data.current_medicines.map((m: any, i: number) => <div key={i} className="dw-li"><PillIcon size={15} /><div><b>{m.medicine_name}</b><small>{[m.dosage, Array.isArray(m.times) ? m.times.join(', ') : m.times, m.end_date && `until ${m.end_date}`].filter(Boolean).join(' · ')}</small></div></div>)}</div>
              : <div className="ad-muted" style={{ fontSize: 13 }}>{[].concat(data.history?.current_medications || []).join(', ') || 'Nothing recorded.'}</div>}
          </Card>
          {data.vitals.length > 0 && <Card title="Latest readings"><div className="dw-list">{data.vitals.map((v: any) => <div key={v.kind} className="dw-li"><Activity size={15} color="#16A34A" /><div><b>{v.kind.replace(/_/g, ' ')}: {v.value}{v.value2 != null ? `/${v.value2}` : ''}</b><small>{v.taken_at}</small></div></div>)}</div></Card>}
          <Card title="Follow-ups">
            {data.follow_ups.length ? <div className="dw-list">{data.follow_ups.map((f: any) => <div key={f.id} className="dw-li"><div><b>{dayName(f.due_date)}</b><small>{f.reason}</small></div><Pill v={f.status === 'planned' ? 'upcoming' : f.status}>{f.status}</Pill></div>)}</div> : <Empty>None planned.</Empty>}
          </Card>
        </div>
      </div>
      {fu && (
        <Modal title="Plan a follow-up" onClose={() => setFu(null)}>
          <Field label="Review on"><input type="date" className="ad-in" min={todayYmd()} value={fu.date} onChange={e => setFu({ ...fu, date: e.target.value })} /></Field>
          <Field label="Reason"><input className="ad-in" value={fu.reason} onChange={e => setFu({ ...fu, reason: e.target.value })} placeholder="e.g. Review blood sugar" /></Field>
          <Field label="Instructions"><textarea className="ad-in" rows={2} value={fu.instructions} onChange={e => setFu({ ...fu, instructions: e.target.value })} /></Field>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="ad-btn" onClick={() => setFu(null)}>Cancel</button><button className="ad-btn primary" disabled={!fu.date} onClick={saveFu}>Save</button></div>
        </Modal>
      )}
    </DW>
  );
}


/** Lab results over time and tracked conditions, when the patient shares them. */
function ResultsTab({ ins }: { ins: any }) {
  if (!ins) return <div className="ad-skel" style={{ height: 120 }} />;
  if (!ins.access?.all) return <Empty>The patient hasn't shared their results with you. They can share from Health Insights, or access opens during a consultation.</Empty>;
  const out = (b: any) => ['high', 'low'].includes(b.latest?.flag);
  const list = [...ins.biomarkers].sort((a: any, b: any) => Number(out(b)) - Number(out(a)));
  return (
    <>
      {ins.conditions?.length > 0 && <>
        <div className="dw-sec-h">Conditions the patient tracks</div>
        <div className="dw-list" style={{ marginBottom: 12 }}>{ins.conditions.map((c: any) => (
          <div key={c.id} className="dw-li"><div><b>{c.name}</b><small style={{ whiteSpace: 'normal' }}>{c.markers.filter((m: any) => m.latest).map((m: any) => `${m.name} ${m.latest.value} ${m.unit}${m.target ? ` (target ${m.target})` : ''}`).join(' · ') || 'No results yet'}</small></div><Pill v={c.status === 'active' ? 'upcoming' : c.status}>{c.status}</Pill></div>))}</div>
      </>}
      <div className="dw-sec-h">Lab results (AI-read from uploaded reports)</div>
      {list.length ? <div className="dw-list">{list.map((b: any) => (
        <div key={b.key} className="dw-li">
          <div><b>{b.name} {out(b) && <span className="dw-tag red">{b.latest.flag}</span>}</b>
            <small>{b.points.map((p: any) => `${Number(p.value).toLocaleString('en-IN')} (${p.date ? new Date(p.date).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }) : '?'})`).join(' → ')} {b.unit} · range {b.ref_low != null && b.ref_high != null ? `${b.ref_low}–${b.ref_high}` : b.ref_high != null ? `< ${b.ref_high}` : b.ref_low != null ? `> ${b.ref_low}` : 'not printed'}</small></div>
          {b.direction && <span className={`dw-tag ${b.direction === 'better' ? 'green' : b.direction === 'worse' ? 'red' : ''}`}>{b.direction === 'better' ? 'improving' : b.direction === 'worse' ? 'worsening' : 'stable'}</span>}
        </div>))}</div> : <Empty>No analysed lab reports yet.</Empty>}
      {ins.vitals?.length > 0 && <>
        <div className="dw-sec-h" style={{ marginTop: 12 }}>Home readings, last 90 days</div>
        <div className="dw-list">{ins.vitals.map((v: any) => <div key={v.kind} className="dw-li"><div><b>{v.kind.toUpperCase()}: avg {v.average}{v.average2 != null ? `/${v.average2}` : ''} {v.unit}</b><small>{v.count} readings · {v.in_range_pct}% in range · latest {v.latest.value}{v.latest.value2 != null ? `/${v.latest.value2}` : ''}</small></div></div>)}</div>
      </>}
      <p className="ad-muted" style={{ fontSize: 11.5, marginTop: 10 }}>Values are read by AI from patient-uploaded reports and may contain errors. Open the source report before acting on a value.</p>
    </>
  );
}
