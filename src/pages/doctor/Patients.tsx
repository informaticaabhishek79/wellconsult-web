import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api';
import { useGet, Card, Empty, Pill, Table, Avatar, Modal, Field, errText } from '../admin/ui';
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
  const [tab, setTab] = useState<'visits' | 'rx' | 'records'>('visits');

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
              {([['visits', `Consultations (${data.visits.length})`], ['rx', `Prescriptions (${data.prescriptions.length})`], ['records', `Reports (${data.records.length})`]] as const).map(([k, l]) =>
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
            {tab === 'records' && (data.records.length ? <div className="dw-list">{data.records.map((r: any) => (
              <div key={r.id} className="dw-li"><FolderOpen size={16} color="#2F6FED" /><div><b>{r.test_name || 'Report'}</b><small>{[r.category, r.report_date].filter(Boolean).join(' · ')}</small></div>{r.has_file && <button className="dw-mini" onClick={() => openRecord(r.id)}>Open</button>}</div>))}</div> : <Empty>The patient hasn't uploaded reports.</Empty>)}
          </Card>
        </div>
        <div>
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
