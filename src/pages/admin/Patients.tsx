import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Users, UserPlus, UserX, Search, ShieldCheck, Lock, FileText, Eye, Ban, RotateCcw, LifeBuoy, CreditCard, CalendarDays, Gem, HeartPulse, HeartHandshake } from 'lucide-react';
import { api } from '../../api';
import { useGet, Kpis, Card, Tabs, Table, Pill, Modal, Field, Notice, Avatar, rupees, date, dateTime, num, errText, Empty } from './ui';
import type { Nav } from './types';

export default function Patients({ can, go, arg }: Nav) {
  const [q, setQ] = useState(''); const [qd, setQd] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(typeof arg === 'string' ? arg : null);
  useEffect(() => { const t = setTimeout(() => { setQd(q); setPage(0); }, 300); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (typeof arg === 'string') setOpen(arg); }, [arg]);
  const params = { q: qd || undefined, status: status || undefined, page };
  const { data } = useGet(['adm-patients', params], '/admin/console/patients', { params });
  const c = data?.counts || {};

  return (
    <>
      <Kpis items={[
        { label: 'Total patients', value: num(c.total), Icon: Users, color: '#14B8A6' },
        { label: 'New in 30 days', value: num(c.new_30d), Icon: UserPlus, color: '#2F6FED' },
        { label: 'Suspended accounts', value: num(c.inactive), Icon: UserX, color: '#64748B', onClick: () => setStatus('inactive') },
      ]} />
      <Notice tone="blue"><ShieldCheck size={14} /> This shows account information only. {can('clinical_records') ? 'Medical records open separately, need a reason, and every view is recorded.' : 'Medical records are only available to the clinical safety team.'}</Notice>
      <Card pad={false}>
        <div className="ad-filter">
          <Tabs value={status} onChange={v => { setStatus(v); setPage(0); }} items={[{ id: '', label: 'All' }, { id: 'active', label: 'Active' }, { id: 'inactive', label: 'Suspended' }]} />
          <div className="ad-filter-row"><div className="ad-search sm"><Search size={15} /><input placeholder="Search name, email or phone…" value={q} onChange={e => setQ(e.target.value)} /></div></div>
        </div>
        <Table rows={data?.patients} onRow={(r: any) => setOpen(r.id)} rowKey={(r: any) => r.id} empty="No patients match." cols={[
          ['Patient', (r: any) => <span className="ad-person"><Avatar name={r.full_name} tone="#14B8A6" /><span><b>{r.full_name}</b><small>{r.email}</small></span></span>],
          ['Phone', (r: any) => r.phone || '—'],
          ['Joined', (r: any) => date(r.created_at)],
          ['Visits', (r: any) => num(r.appointments), 'r'],
          ['Last visit', (r: any) => r.last_visit ? date(r.last_visit) : '—'],
          ['Plan', (r: any) => r.plan ? <Pill tone={r.plan === 'diamond' ? 'purple' : 'amber'}>{r.plan}</Pill> : <span className="ad-muted">Free</span>],
          ['Tickets', (r: any) => r.open_tickets ? <Pill tone="blue">{r.open_tickets} open</Pill> : <span className="ad-muted">—</span>],
          ['Status', (r: any) => <Pill v={r.is_active === false ? 'suspended' : 'active'} />],
        ]} />
        {data && (data.patients.length === 50 || page > 0) && (
          <div className="ad-pager"><button className="ad-btn" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page + 1}</span><button className="ad-btn" disabled={data.patients.length < 50} onClick={() => setPage(p => p + 1)}>Next</button></div>
        )}
      </Card>
      <div style={{ marginTop: 18 }}><CaregiverReviews /></div>
      {open && <PatientDetail id={open} onClose={() => setOpen(null)} can={can} go={go} />}
    </>
  );
}

function PatientDetail({ id, onClose, can, go }: { id: string; onClose: () => void; can: Nav['can']; go: Nav['go'] }) {
  const qc = useQueryClient();
  const { data: p, error } = useGet(['adm-patient', id], `/admin/console/patients/${id}`);
  const [tab, setTab] = useState<'appointments' | 'payments' | 'tickets' | 'plan'>('appointments');
  const [action, setAction] = useState<null | 'suspend' | 'reactivate'>(null);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [medical, setMedical] = useState(false);

  const setStatus = async (active: boolean) => {
    setMsg(null);
    try {
      await api.post(`/admin/console/patients/${id}/status`, { active, reason });
      setAction(null); setReason(''); setMsg({ ok: true, text: active ? 'Account reactivated.' : 'Account suspended. The patient can no longer sign in.' });
      qc.invalidateQueries({ queryKey: ['adm-patient', id] }); qc.invalidateQueries({ queryKey: ['adm-patients'] });
    } catch (e) { setMsg({ ok: false, text: errText(e) }); }
  };

  if (error) return <Modal title="Patient" onClose={onClose}><Notice tone="red">{errText(error)}</Notice></Modal>;
  if (!p) return <Modal title="Loading…" onClose={onClose} wide><div className="ad-skel" style={{ height: 260 }} /></Modal>;

  return (
    <Modal wide onClose={onClose} title={<span className="ad-person lg"><Avatar name={p.full_name} size={44} tone="#14B8A6" /><span><b>{p.full_name}</b><small>{p.email}{p.phone ? ` · ${p.phone}` : ''}</small></span></span>}>
      <div className="ad-pd-top">
        <div className="ad-kv-row">
          <div><small>Status</small><Pill v={p.is_active === false ? 'suspended' : 'active'} /></div>
          <div><small>Joined</small><b>{date(p.created_at)}</b></div>
          <div><small>Visits</small><b>{p.appointments.length}</b></div>
          <div><small>Signed up via</small><b>{p.signup_ref || 'Direct'}</b></div>
          <div><small>Family profiles</small><b>{p.family.length}</b></div>
        </div>
        <div className="ad-pd-actions">
          {p.can_view_medical && <button className="ad-btn clinical" onClick={() => setMedical(true)}><HeartPulse size={14} /> View medical record</button>}
          {p.is_active === false
            ? <button className="ad-btn" onClick={() => setAction('reactivate')}><RotateCcw size={14} /> Reactivate</button>
            : <button className="ad-btn danger" onClick={() => setAction('suspend')}><Ban size={14} /> Suspend account</button>}
        </div>
      </div>
      {p.is_active === false && p.deactivated_reason && <Notice tone="amber">Suspended: {p.deactivated_reason}</Notice>}
      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}
      {action && (
        <div className="ad-box" style={{ marginBottom: 14 }}>
          <Field label={action === 'suspend' ? 'Why are you suspending this account? (recorded)' : 'Note (optional)'}>
            <textarea className="ad-in" rows={2} value={reason} onChange={e => setReason(e.target.value)} placeholder={action === 'suspend' ? 'e.g. Repeated abusive messages to doctors (ticket DD-…)' : ''} />
          </Field>
          <div className="ad-row-btns"><button className="ad-btn" onClick={() => setAction(null)}>Cancel</button><button className={`ad-btn ${action === 'suspend' ? 'danger' : 'primary'}`} onClick={() => setStatus(action === 'reactivate')}>{action === 'suspend' ? 'Suspend' : 'Reactivate'}</button></div>
        </div>
      )}

      <Tabs value={tab} onChange={setTab} items={[
        { id: 'appointments', label: <><CalendarDays size={14} /> Appointments</>, count: p.appointments.length },
        { id: 'payments', label: <><CreditCard size={14} /> Payments</>, count: p.payments.length },
        { id: 'tickets', label: <><LifeBuoy size={14} /> Tickets</>, count: p.tickets.length },
        { id: 'plan', label: <><Gem size={14} /> Plan & family</> },
      ]} />
      <div style={{ marginTop: 12 }}>
        {tab === 'appointments' && <Table rows={p.appointments} empty="No appointments yet." cols={[
          ['Date', (a: any) => `${date(a.appt_date)} ${String(a.appt_time || '').slice(0, 5)}`], ['Doctor', (a: any) => a.doctor_name],
          ['Type', (a: any) => <span style={{ textTransform: 'capitalize' }}>{a.consult_type}{a.is_instant ? ' · instant' : ''}</span>], ['System', (a: any) => <span style={{ textTransform: 'capitalize' }}>{a.medical_system}</span>],
          ['Status', (a: any) => <Pill v={a.status} />], ['Payment', (a: any) => a.payment_status ? <Pill v={a.payment_status} /> : '—']]} />}
        {tab === 'payments' && <Table rows={p.payments} empty="No payments yet." cols={[
          ['Date', (x: any) => dateTime(x.created_at)], ['Amount', (x: any) => <b>{rupees(x.amount)}</b>], ['Status', (x: any) => <Pill v={x.status} />],
          ['Refund', (x: any) => x.refund_status ? <><Pill v={x.refund_status === 'processed' ? 'resolved' : x.refund_status} /> {x.refund_amount ? rupees(x.refund_amount) : ''}</> : '—'], ['Gateway', (x: any) => x.gateway || '—']]} />}
        {tab === 'tickets' && <Table rows={p.tickets} empty="No tickets." onRow={can('support') ? () => { onClose(); go('support'); } : undefined} cols={[
          ['Ref', (x: any) => x.ref], ['Subject', (x: any) => x.subject], ['Team', (x: any) => <Pill v={x.team} />], ['Priority', (x: any) => <Pill v={x.priority} />], ['Status', (x: any) => <Pill v={x.status} />], ['Opened', (x: any) => date(x.created_at)]]} />}
        {tab === 'plan' && <div className="ad-g2">
          <div><h4 className="ad-h4">Subscriptions</h4><Table rows={p.subscriptions} empty="Free plan." cols={[['Plan', (s: any) => <span style={{ textTransform: 'capitalize' }}>{s.plan}</span>], ['Status', (s: any) => <Pill v={s.status} />], ['Amount', (s: any) => `₹${s.amount}`], ['Renews', (s: any) => date(s.expires_at)]]} /></div>
          <div><h4 className="ad-h4">Family profiles</h4><Table rows={p.family} empty="No family profiles." cols={[['Member', (f: any) => f.full_name], ['Relation', (f: any) => <span style={{ textTransform: 'capitalize' }}>{f.relation}</span>], ['Consent', (f: any) => <span style={{ textTransform: 'capitalize' }}>{String(f.consent_type).replace(/_/g, ' ')}</span>], ['Since', (f: any) => date(f.consent_at)]]} /></div>
        </div>}
      </div>
      {medical && <MedicalRecord userId={id} name={p.full_name} onClose={() => setMedical(false)} />}
    </Modal>
  );
}

function MedicalRecord({ userId, name, onClose }: { userId: string; name: string; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [rec, setRec] = useState<any>(null);
  const [err, setErr] = useState('');
  const load = async () => {
    setErr('');
    try { setRec((await api.get(`/admin/console/clinical-records/${userId}`, { params: { reason } })).data.data); }
    catch (e) { setErr(errText(e)); }
  };
  const openFile = async (rid: string) => {
    try { const { data } = await api.get(`/admin/console/clinical-records/file/${rid}`, { params: { reason } }); window.open(data.data.url, '_blank'); }
    catch (e) { setErr(errText(e)); }
  };
  const list = (v: any) => (Array.isArray(v) ? v : typeof v === 'string' ? (() => { try { return JSON.parse(v); } catch { return [v]; } })() : []);

  return (
    <Modal wide title={<span className="ad-person"><HeartPulse size={18} color="#BE185D" /><span><b>Medical record · {name}</b><small>Clinical safety access · every view is recorded</small></span></span>} onClose={onClose}>
      {!rec ? (
        <div className="ad-gate">
          <span><Lock size={22} /></span>
          <b>Why do you need this record?</b>
          <p>Your reason is stored in the compliance audit trail with your name and the time.</p>
          <textarea className="ad-in" rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Reviewing prescription complaint DD-261129-D88D" />
          {err && <Notice tone="red">{err}</Notice>}
          <button className="ad-btn clinical" disabled={reason.trim().length < 10} onClick={load}><Eye size={14} /> Open record</button>
        </div>
      ) : (
        <div className="ad-med">
          {err && <Notice tone="red">{err}</Notice>}
          <div className="ad-g2">
            <Card title="Medical history">
              {!rec.history ? <Empty>No history filled in.</Empty> : (
                <div className="ad-kvs">
                  {rec.history.blood_group && <div className="ad-kv"><span>Blood group</span><b>{rec.history.blood_group}</b></div>}
                  {[['Allergies', rec.history.allergies], ['Chronic conditions', rec.history.chronic_conditions]].map(([l, v]: any) => list(v).length ? <div key={l} className="ad-kv"><span>{l}</span><b>{list(v).join(', ')}</b></div> : null)}
                  {['current_medications', 'past_surgeries', 'family_history', 'smoking', 'alcohol'].map(k => rec.history[k] ? <div key={k} className="ad-kv"><span style={{ textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</span><b>{String(rec.history[k])}</b></div> : null)}
                </div>
              )}
            </Card>
            <Card title="Reports">
              <Table rows={rec.records} empty="No reports uploaded." cols={[['Test', (r: any) => r.test_name], ['Date', (r: any) => date(r.report_date || r.created_at)], ['', (r: any) => <button className="ad-link" onClick={() => openFile(r.id)}><FileText size={13} /> Open</button>]]} />
            </Card>
          </div>
          <Card title="Prescriptions">
            <Table rows={rec.prescriptions} empty="No prescriptions." cols={[['Date', (r: any) => date(r.created_at)], ['Doctor', (r: any) => r.doctor_name], ['System', (r: any) => <span style={{ textTransform: 'capitalize' }}>{r.medical_system}</span>],
              ['Medicines', (r: any) => (r.items || []).map((i: any) => `${i.medicine_name}${i.dosage ? ` ${i.dosage}` : ''}${i.frequency ? `, ${i.frequency}` : ''}`).join(' · ') || '—']]} />
          </Card>
          <div className="ad-g2">
            <Card title="Pre-consultation forms"><Table rows={rec.assessments} empty="None." cols={[['Date', (r: any) => date(r.created_at)], ['Complaint', (r: any) => r.chief_complaint], ['Severity', (r: any) => r.severity ?? '—'], ['Red flags', (r: any) => list(r.red_flags).length ? <Pill tone="red">{list(r.red_flags).length}</Pill> : '—']]} /></Card>
            <Card title="Care plans"><Table rows={rec.care_plans} empty="None." cols={[['Date', (r: any) => date(r.created_at)], ['Diagnosis', (r: any) => r.diagnosis || '—'], ['Follow-up', (r: any) => r.follow_up_date ? date(r.follow_up_date) : '—']]} /></Card>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* Caregiver authorisations: a family holder asks for full access to an adult who can't consent.
   Staff check the document (signed letter, power of attorney, guardianship order or doctor's certificate). */
function CaregiverReviews() {
  const qc = useQueryClient();
  const [st, setSt] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const { data } = useGet(['adm-caregivers', st], '/admin/family/caregivers', { params: { status: st } });
  const [rev, setRev] = useState<any>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [e, setE] = useState('');
  const openDoc = async (id: string) => { try { window.open((await api.get(`/admin/family/caregivers/${id}/document`)).data.data.url, '_blank', 'noopener'); } catch (x) { alert(errText(x)); } };
  const decide = async (status: 'approved' | 'rejected') => {
    setBusy(true); setE('');
    try { await api.patch(`/admin/family/caregivers/${rev.id}`, { status, note: note.trim() || undefined }); setRev(null); setNote(''); qc.invalidateQueries({ queryKey: ['adm-caregivers'] }); }
    catch (x) { setE(errText(x)); } finally { setBusy(false); }
  };
  return (
    <>
      <Card pad={false} title={<span><HeartHandshake size={15} style={{ verticalAlign: -2 }} /> Caregiver requests {data?.pending ? <Pill tone="amber">{data.pending} to review</Pill> : null}</span>}>
        <div className="ad-filter"><Tabs value={st} onChange={setSt} items={[{ id: 'pending', label: 'To review', count: data?.pending }, { id: 'approved', label: 'Approved' }, { id: 'rejected', label: 'Not approved' }]} /></div>
        <Table rows={data?.items} rowKey={(r: any) => r.id} onRow={(r: any) => { setRev(r); setNote(r.caregiver_note || ''); setE(''); }} empty={st === 'pending' ? 'No requests waiting.' : 'None.'} cols={[
          ['Account holder', (r: any) => <span className="ad-person"><Avatar name={r.holder} tone="#7C3AED" /><span><b>{r.holder}</b><small>{r.holder_email}</small></span></span>],
          ['Family member', (r: any) => <span><b>{r.member}</b><br /><small className="ad-muted" style={{ textTransform: 'capitalize' }}>{r.relation}{r.age != null ? ` · ${r.age} yrs` : ''}</small></span>],
          ['Reason', (r: any) => <span style={{ display: 'inline-block', maxWidth: 320, whiteSpace: 'normal' }}>{r.caregiver_reason}</span>],
          ['Requested', (r: any) => dateTime(r.caregiver_requested_at)],
          ...(st !== 'pending' ? [['Reviewed', (r: any) => <span>{dateTime(r.caregiver_reviewed_at)}<br /><small className="ad-muted">{r.reviewer || ''}</small></span>] as any] : []),
        ]} />
      </Card>
      {rev && (
        <Modal title={`Caregiver request · ${rev.member}`} onClose={() => setRev(null)}>
          <Notice tone="blue">{rev.holder} asks for full access to {rev.member}'s ({rev.relation}{rev.age != null ? `, ${rev.age}` : ''}) health records and medicines, saying they can't consent themselves.</Notice>
          <Field label="Reason given"><div style={{ fontSize: 14, lineHeight: 1.5 }}>{rev.caregiver_reason}</div></Field>
          <Field label="Authorisation document" hint="Opening it is recorded."><button className="ad-btn" onClick={() => openDoc(rev.id)}><FileText size={14} /> Open document</button></Field>
          <Notice tone="amber">Approve only if the document names {rev.holder} and is a signed authorisation by {rev.member}, a power of attorney, a court guardianship order, or a doctor's certificate that {rev.member} can't make healthcare decisions. If {rev.member} can use a phone, reject and ask the holder to send a permission request instead.</Notice>
          {rev.caregiver_status === 'pending' ? <>
            <Field label="Note to the account holder" hint="Required when not approving."><textarea className="ad-in" rows={3} value={note} onChange={x => setNote(x.target.value)} placeholder="e.g. The letter isn't signed. Upload a signed copy." /></Field>
            {e && <div style={{ color: '#B91C1C', fontSize: 13 }}>{e}</div>}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10 }}>
              <button className="ad-btn" disabled={busy} onClick={() => decide('rejected')}>Not approved</button>
              <button className="ad-btn primary" disabled={busy} onClick={() => decide('approved')}>Approve caregiver</button>
            </div>
          </> : <Field label="Decision"><div><Pill v={rev.caregiver_status === 'approved' ? 'active' : 'rejected'}>{rev.caregiver_status}</Pill> {rev.caregiver_note}</div></Field>}
        </Modal>
      )}
    </>
  );
}
