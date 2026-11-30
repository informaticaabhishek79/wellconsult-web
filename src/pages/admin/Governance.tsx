import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api';
import { useGet, Card, Empty, Pill, Kpis, Modal, Field, Notice, Table, errText } from './ui';
import { ShieldCheck, ShieldAlert, Clock, FileWarning, FileText, History } from 'lucide-react';

const KIND: Record<string, string> = { registration: 'Registration', qualification: 'Qualification', practice_license: 'Practice licence', certificate: 'Certificate', other: 'Other' };
const SYSTEMS = ['allopathy', 'ayurveda', 'unani', 'homeopathy', 'yoga', 'naturopathy'];
const ITEM_KINDS = ['medicine', 'therapy', 'diet', 'exercise', 'advice', 'test'];

/* Credential review queue, doctor standing and audit trail. */
export function Governance() {
  const qc = useQueryClient();
  const [status, setStatus] = useState('open');
  const { data } = useGet<any>(['adm-gov', status], '/admin/governance/queue', { params: { status } });
  const [review, setReview] = useState<any>(null);
  const [doctor, setDoctor] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['adm-gov'] });

  const decide = async (st: string) => {
    try { await api.patch(`/admin/governance/credential/${review.id}`, { status: st, note: review.note, valid_until: review.valid_until || undefined, review_months: review.months }); setReview(null); refresh(); }
    catch (e) { alert(errText(e)); }
  };
  const view = async (id: number) => { try { const r = await api.get(`/admin/governance/credential/${id}/document`); window.open(r.data.data.url, '_blank', 'noopener'); } catch (e) { alert(errText(e)); } };
  const c = data?.counts || {};
  return (
    <>
      <Kpis items={[
        { label: 'Awaiting review', value: c.pending ?? '—', Icon: Clock, color: '#F97316', onClick: () => setStatus('open') },
        { label: 'Re-check due', value: c.review_due ?? '—', Icon: ShieldAlert, color: '#7C3AED', onClick: () => setStatus('review_due') },
        { label: 'Expiring in 30 days', value: c.expiring ?? '—', Icon: FileWarning, color: '#F59E0B', onClick: () => setStatus('open') },
        { label: 'Expired', value: c.expired ?? '—', Icon: FileWarning, color: '#D92D20', onClick: () => setStatus('expired') },
      ]} />
      {data?.doctors?.length > 0 && (
        <Card title="Doctors not in good standing">
          <div className="ad-table">{data.doctors.map((d: any) => (
            <div key={d.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderTop: '1px solid #EEF1F6', cursor: 'pointer' }} onClick={() => setDoctor(d.id)}>
              <b style={{ flex: 1 }}>{d.full_name} <span className="ad-muted" style={{ fontWeight: 500, textTransform: 'capitalize' }}>· {d.medical_system}</span></b>
              <span className="ad-muted" style={{ fontSize: 12.5, flex: 2 }}>{d.governance_note}</span>
              <Pill v={d.governance_status === 'review' ? 'under_review' : d.governance_status} />
            </div>))}</div>
        </Card>
      )}
      <Card title="Credentials" right={<select className="ad-in" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="open">Needs action</option><option value="pending">Pending</option><option value="review_due">Re-check due</option><option value="verified">Verified</option><option value="expired">Expired</option><option value="rejected">Rejected</option></select>}>
        <Table rows={data?.items} rowKey={(r: any) => r.id} empty="Nothing to review."
          cols={[
            ['Doctor', (r: any) => <button className="ad-link" onClick={() => setDoctor(r.doctor_id)}>{r.doctor_name}</button>],
            ['Credential', (r: any) => <div><b>{r.title}</b><div className="ad-muted" style={{ fontSize: 12 }}>{KIND[r.kind]}{r.issuer ? ` · ${r.issuer}` : ''}{r.number ? ` · ${r.number}` : ''}</div></div>],
            ['System', (r: any) => <span style={{ textTransform: 'capitalize' }}>{r.medical_system}</span>],
            ['Valid until', (r: any) => r.valid_until || 'No expiry'],
            ['Status', (r: any) => <Pill v={r.status} />],
            ['', (r: any) => <div style={{ display: 'flex', gap: 6 }}>{r.has_document && <button className="ad-btn" onClick={() => view(r.id)}><FileText size={13} /> Document</button>}<button className="ad-btn primary" onClick={() => setReview({ ...r, note: '', months: 12 })}>Review</button></div>],
          ]} />
      </Card>

      {review && (
        <Modal title={`Review · ${review.title}`} onClose={() => setReview(null)}>
          <p style={{ fontSize: 13.5, marginTop: 0 }}><b>{review.doctor_name}</b> · <span style={{ textTransform: 'capitalize' }}>{review.medical_system}</span> · profile registration {review.reg_number || '—'} ({review.reg_body || '—'})</p>
          <Notice tone="blue">Check the document against the issuing council's public register before verifying. Yoga therapy and naturopathy certificates are not medical registrations.</Notice>
          {review.has_document && <button className="ad-btn" style={{ margin: '10px 0' }} onClick={() => view(review.id)}><FileText size={14} /> Open document</button>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Valid until"><input type="date" className="ad-in" value={review.valid_until || ''} onChange={e => setReview({ ...review, valid_until: e.target.value })} /></Field>
            <Field label="Re-check every"><select className="ad-in" value={review.months} onChange={e => setReview({ ...review, months: Number(e.target.value) })}>{[6, 12, 24, 36].map(m => <option key={m} value={m}>{m} months</option>)}</select></Field>
          </div>
          <Field label="Note to the doctor" hint="Required when rejecting or asking for a re-check"><textarea className="ad-in" rows={2} value={review.note} onChange={e => setReview({ ...review, note: e.target.value })} /></Field>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button className="ad-btn danger" disabled={!review.note.trim()} onClick={() => decide('rejected')}>Reject</button>
            <button className="ad-btn" disabled={!review.note.trim()} onClick={() => decide('review_due')}>Ask for a current copy</button>
            <button className="ad-btn primary" onClick={() => decide('verified')}><ShieldCheck size={14} /> Verify</button>
          </div>
        </Modal>
      )}
      {doctor && <DoctorGovernance id={doctor} onClose={() => { setDoctor(null); refresh(); }} />}
    </>
  );
}

const EVENT: Record<string, string> = { submitted: 'Submitted', renewal_submitted: 'Renewal submitted', verified: 'Verified', rejected: 'Rejected', review_due: 'Re-check requested', expired: 'Expired', withdrawn: 'Withdrawn', signature_updated: 'Signature updated', standing_ok: 'Set to good standing', standing_review: 'Put under review', standing_suspended: 'Suspended', standing_restored: 'Standing restored', document_viewed: 'Document viewed' };

function DoctorGovernance({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, refetch } = useGet<any>(['adm-gov-doc', id], `/admin/governance/doctor/${id}`);
  const [st, setSt] = useState<{ status: string; note: string } | null>(null);
  const save = async () => { try { await api.patch(`/admin/governance/doctor/${id}/standing`, st); setSt(null); refetch(); } catch (e) { alert(errText(e)); } };
  return (
    <Modal wide title={data?.doctor ? `${data.doctor.full_name} · credentials` : 'Doctor'} onClose={onClose}>
      {!data ? <div className="ad-skel" style={{ height: 200 }} /> : <>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
          <span style={{ textTransform: 'capitalize' }}>{data.doctor.medical_system}</span> · Reg. {data.doctor.reg_number || '—'} · <Pill v={data.doctor.profile_status} />
          <Pill v={data.doctor.governance_status === 'review' ? 'under_review' : data.doctor.governance_status}>{data.doctor.governance_status === 'ok' ? 'good standing' : undefined}</Pill>
          <span style={{ flex: 1 }} />
          {['ok', 'review', 'suspended'].filter(s => s !== data.doctor.governance_status).map(s => <button key={s} className={`ad-btn ${s === 'suspended' ? 'danger' : ''}`} onClick={() => setSt({ status: s, note: '' })}>{s === 'ok' ? 'Restore good standing' : s === 'review' ? 'Put under review' : 'Suspend'}</button>)}
        </div>
        {data.doctor.governance_note && <Notice tone="amber">{data.doctor.governance_note}</Notice>}
        {st && <div style={{ background: '#F8FAFC', border: '1px solid #E3E8F0', borderRadius: 12, padding: 12, margin: '10px 0' }}>
          <Field label={st.status === 'ok' ? 'Note (optional)' : 'Reason — the doctor sees this'}><textarea className="ad-in" rows={2} value={st.note} onChange={e => setSt({ ...st, note: e.target.value })} /></Field>
          {st.status === 'suspended' && <Notice tone="red">Suspending hides the doctor from search, blocks new bookings and pauses prescribing. Existing bookings are not cancelled automatically.</Notice>}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="ad-btn" onClick={() => setSt(null)}>Cancel</button><button className="ad-btn primary" disabled={st.status !== 'ok' && !st.note.trim()} onClick={save}>Confirm</button></div>
        </div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)', gap: 16 }}>
          <div>
            <h4 style={{ margin: '6px 0' }}>Credentials</h4>
            {data.credentials.length ? data.credentials.map((c: any) => <div key={c.id} style={{ padding: '8px 0', borderTop: '1px solid #EEF1F6', fontSize: 13 }}><b>{c.title}</b> <Pill v={c.status} /><div className="ad-muted" style={{ fontSize: 12 }}>{[KIND[c.kind], c.issuer, c.number, c.valid_until && `until ${c.valid_until}`, c.next_review_at && `re-check ${c.next_review_at}`].filter(Boolean).join(' · ')}</div></div>) : <Empty>None submitted.</Empty>}
          </div>
          <div>
            <h4 style={{ margin: '6px 0' }}><History size={14} style={{ verticalAlign: -2 }} /> Audit trail</h4>
            <div style={{ maxHeight: 320, overflowY: 'auto' }}>{data.events.map((e: any) => <div key={e.id} style={{ padding: '7px 0', borderTop: '1px solid #EEF1F6', fontSize: 12.5 }}><b>{EVENT[e.action] || e.action}</b> · {e.actor_name || 'System'}<div className="ad-muted">{new Date(e.created_at).toLocaleString('en-IN')}{e.note ? ` · ${e.note}` : ''}</div></div>)}</div>
          </div>
        </div>
      </>}
    </Modal>
  );
}

/* Scope of practice per medical system (what each can prescribe). */
export function ScopeRules() {
  const { data, refetch } = useGet<any>(['adm-rules'], '/admin/governance/rules');
  const [rules, setRules] = useState<any>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (data) setRules(JSON.parse(JSON.stringify(data))); }, [data]);
  if (!rules) return <div className="ad-skel" style={{ height: 300 }} />;
  const set = (s: string, patch: any) => setRules({ ...rules, [s]: { ...rules[s], ...patch } });
  const save = async () => { setMsg(''); try { await api.put('/admin/governance/rules', rules); setMsg('Saved. New prescriptions follow these rules immediately.'); refetch(); } catch (e) { setMsg(errText(e)); } };
  return (
    <Card title="Scope of practice by medical system" right={<button className="ad-btn primary" onClick={save}>Save rules</button>}>
      <Notice tone="blue">These rules decide what each system's practitioners can put on a Deemona prescription and how they are described to patients. Allopathic drug names are blocked on prescriptions from systems marked below.</Notice>
      {msg && <div style={{ margin: '10px 0', fontSize: 13, fontWeight: 600 }}>{msg}</div>}
      {SYSTEMS.map(s => rules[s] && (
        <div key={s} style={{ borderTop: '1px solid #EEF1F6', padding: '14px 0' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
            <b style={{ textTransform: 'capitalize', width: 110 }}>{s}</b>
            <Pill tone={rules[s].medical_practitioner ? 'green' : 'blue'}>{rules[s].medical_practitioner ? 'Medical practitioner' : 'Therapist'}</Pill>
            <label style={{ fontSize: 12.5, display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={rules[s].block_allopathic} onChange={e => set(s, { block_allopathic: e.target.checked })} /> Block allopathic drugs</label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 12 }}>
            <Field label="Title shown to patients"><input className="ad-in" value={rules[s].title} onChange={e => set(s, { title: e.target.value })} /></Field>
            <Field label="Scope in plain words"><input className="ad-in" value={rules[s].note} onChange={e => set(s, { note: e.target.value })} /></Field>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 12.5 }}>
            <span className="ad-muted" style={{ marginRight: 4 }}>Prescription can include:</span>
            {ITEM_KINDS.map(k => {
              const on = rules[s].allowed_kinds.includes(k);
              return <label key={k} style={{ display: 'flex', gap: 4, alignItems: 'center', border: '1px solid #E3E8F0', borderRadius: 8, padding: '3px 8px', background: on ? '#EEF3FE' : '#fff' }}>
                <input type="checkbox" checked={on} onChange={() => { const ak = on ? rules[s].allowed_kinds.filter((x: string) => x !== k) : [...rules[s].allowed_kinds, k]; set(s, { allowed_kinds: ak, can_prescribe_medicines: ak.includes('medicine') }); }} />{k}</label>;
            })}
          </div>
        </div>))}
    </Card>
  );
}
