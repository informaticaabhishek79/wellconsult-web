import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api';
import { useGet, Card, Empty, Pill, Modal, Field, Notice, errText } from '../admin/ui';
import { DW, Head, Standing, todayYmd } from './kit';
import { Plus, Upload, FileText, RefreshCw, Trash2, PenLine, ShieldCheck, History, Building2, Eraser } from 'lucide-react';

const KINDS: Record<string, string> = { registration: 'Council registration', qualification: 'Qualification / degree', practice_license: 'Practice licence', certificate: 'Certificate', other: 'Other' };
const EVENT: Record<string, string> = {
  submitted: 'Submitted', renewal_submitted: 'Renewal submitted', verified: 'Verified', rejected: 'Rejected', review_due: 'Re-check requested', expired: 'Expired',
  withdrawn: 'Withdrawn', signature_updated: 'Signature updated', standing_ok: 'Good standing', standing_review: 'Put under review', standing_suspended: 'Paused', standing_restored: 'Standing restored', document_viewed: 'Document viewed by reviewer',
};

async function upload(path: string, file: File) {
  const { data } = await api.post(path, { content_type: file.type });
  const r = await fetch(data.data.upload_url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  if (!r.ok) throw new Error('Upload failed. Please try again.');
  return data.data.key as string;
}

export default function CredentialsPage({ onNav }: { onNav?: (p: string) => void }) {
  const qc = useQueryClient();
  const { data } = useGet<any>(['dw-creds'], '/doctor-workspace/credentials');
  const { data: practice, refetch: rp } = useGet<any>(['dw-practice'], '/doctor-workspace/practice');
  const [form, setForm] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [sig, setSig] = useState(false);
  const [clinic, setClinic] = useState<string | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['dw-creds'] }); qc.invalidateQueries({ queryKey: ['dw-home'] }); };

  const submit = async () => {
    setBusy(true);
    try {
      const document_key = form.file ? await upload('/doctor-workspace/credentials/upload-url', form.file) : undefined;
      if (form.renewId) await api.post(`/doctor-workspace/credentials/${form.renewId}/renew`, { valid_until: form.valid_until, number: form.number, document_key });
      else await api.post('/doctor-workspace/credentials', { ...form, file: undefined, document_key });
      setForm(null); refresh();
    } catch (e: any) { alert(e?.message && !e.response ? e.message : errText(e)); } finally { setBusy(false); }
  };
  const view = async (id: number) => { try { const r = await api.get(`/doctor-workspace/credentials/${id}/document`); window.open(r.data.data.url, '_blank', 'noopener'); } catch (e) { alert(errText(e)); } };
  const remove = async (id: number) => { if (!confirm('Withdraw this credential?')) return; try { await api.delete(`/doctor-workspace/credentials/${id}`); refresh(); } catch (e) { alert(errText(e)); } };

  const rule = practice?.rule;
  const creds = data?.credentials || [];
  return (
    <DW>
      <Head title="Credentials & signature" sub="Your registration and qualifications are checked when you join and re-checked periodically. Patients see what's verified on your profile."
        right={<>{onNav && <button className="ad-btn" onClick={() => onNav('/verification')}><FileText size={15} /> Joining verification</button>}<button className="ad-btn primary" onClick={() => setForm({ kind: 'registration', title: '', issuer: rule?.councils?.[0] || '', number: '', issued_on: '', valid_until: '' })}><Plus size={15} /> Add credential</button></>} />
      <Standing status={practice?.governance_status} note={practice?.governance_note} />

      <div className="dw-grid">
        <div>
          <Card title="Your credentials">
            {!data ? <div className="ad-skel" style={{ height: 120 }} /> : creds.length === 0 ? <Empty>Add your council registration and degree. Registrations with an expiry date are tracked and you'll be reminded 30 and 7 days before they lapse.</Empty> :
              <div className="dw-list">{creds.map((c: any) => {
                const soon = c.status === 'verified' && c.valid_until && c.valid_until <= todayYmd(30);
                return (
                  <div key={c.id} className="dw-li">
                    <FileText size={18} color="#2F6FED" />
                    <div>
                      <b>{c.title}</b>
                      <small style={{ whiteSpace: 'normal' }}>{[KINDS[c.kind], c.issuer, c.number && `No. ${c.number}`, c.valid_until ? `valid until ${c.valid_until}` : 'no expiry', c.next_review_at && c.status === 'verified' ? `re-check ${c.next_review_at}` : null].filter(Boolean).join(' · ')}</small>
                      {c.review_note && <small style={{ color: '#B45309', whiteSpace: 'normal' }}>Reviewer: {c.review_note}</small>}
                    </div>
                    {soon ? <Pill tone="amber">Expiring</Pill> : <Pill v={c.status}>{c.status.replace('_', ' ')}</Pill>}
                    <div className="dw-acts">
                      {c.has_document && <button className="dw-mini" onClick={() => view(c.id)}>View</button>}
                      {['verified', 'expired', 'review_due', 'rejected'].includes(c.status) && <button className="dw-mini" onClick={() => setForm({ renewId: c.id, title: c.title, number: c.number || '', valid_until: '' })}><RefreshCw size={12} /> {c.status === 'rejected' ? 'Resubmit' : 'Renew'}</button>}
                      {['pending', 'rejected'].includes(c.status) && <button className="dw-mini" onClick={() => remove(c.id)} aria-label="Withdraw"><Trash2 size={12} /></button>}
                    </div>
                  </div>);
              })}</div>}
          </Card>
          <Card title={<><PenLine size={16} style={{ verticalAlign: -3 }} /> E-signature</>} right={<button className="ad-btn" onClick={() => setSig(true)}>{practice?.has_signature ? 'Replace' : 'Add signature'}</button>}>
            <p className="ad-muted" style={{ fontSize: 13, margin: 0, lineHeight: 1.6 }}>
              {practice?.has_signature ? 'Your signature is on file.' : 'No signature on file yet.'} It is printed on every prescription PDF together with your name, registration number and council, and a QR code anyone can scan to confirm the prescription is genuine and unchanged on Deemona.
            </p>
          </Card>
          <Card title={<><Building2 size={16} style={{ verticalAlign: -3 }} /> Clinic address on prescriptions</>}>
            {clinic == null ? <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><span style={{ flex: 1, fontSize: 13.5 }}>{practice?.clinic_address || <span className="ad-muted">Not set — prescriptions will show "Online consultation via Deemona".</span>}</span><button className="ad-btn" onClick={() => setClinic(practice?.clinic_address || '')}>Edit</button></div>
              : <><textarea className="ad-in" rows={2} value={clinic} onChange={e => setClinic(e.target.value)} /><div style={{ display: 'flex', gap: 8, marginTop: 8, justifyContent: 'flex-end' }}><button className="ad-btn" onClick={() => setClinic(null)}>Cancel</button><button className="ad-btn primary" onClick={async () => { await api.put('/doctor-workspace/clinic', { clinic_address: clinic }); setClinic(null); rp(); }}>Save</button></div></>}
          </Card>
        </div>
        <div>
          {rule && (
            <Card title={<><ShieldCheck size={16} style={{ verticalAlign: -3 }} /> Your scope of practice</>}>
              <div style={{ fontWeight: 800, fontSize: 14 }}>{rule.title}</div>
              <p style={{ fontSize: 13, color: '#4B5574', lineHeight: 1.55, margin: '6px 0 10px' }}>{rule.note}</p>
              <dl className="dw-kv">
                <dt>Registered by</dt><dd>{rule.councils.join(' or ')}</dd>
                <dt>Prescription can include</dt><dd>{rule.allowed_kinds.map((k: string) => ({ medicine: 'medicines', therapy: 'therapies', diet: 'diet', exercise: 'exercise / practice', advice: 'advice', test: 'investigations' } as any)[k]).join(', ')}</dd>
                {rule.block_allopathic && <><dt>Not allowed</dt><dd>Modern (allopathic) medicines</dd></>}
              </dl>
              {!rule.medical_practitioner && <Notice tone="amber">Patients see you as a therapist, not a registered medical practitioner. Refer anyone who needs diagnosis or medicines to a doctor.</Notice>}
            </Card>
          )}
          <Card title={<><History size={16} style={{ verticalAlign: -3 }} /> Audit trail</>}>
            {data?.events?.length ? <div className="dw-list">{data.events.map((e: any, i: number) => (
              <div key={i} className="dw-li"><div><b>{EVENT[e.action] || e.action}</b><small>{new Date(e.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}{e.note ? ` · ${e.note}` : ''}</small></div></div>))}</div> : <Empty>No activity yet.</Empty>}
          </Card>
        </div>
      </div>

      {form && (
        <Modal title={form.renewId ? `Renew · ${form.title}` : 'Add a credential'} onClose={() => setForm(null)}>
          {!form.renewId && <>
            <Field label="Type"><select className="ad-in" value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Title"><input className="ad-in" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder={form.kind === 'registration' ? 'e.g. State Medical Council registration' : 'e.g. BAMS, MD (Ayurveda)'} /></Field>
            <Field label="Issued by"><input className="ad-in" value={form.issuer} onChange={e => setForm({ ...form, issuer: e.target.value })} /></Field>
          </>}
          <div className="dw-form">
            <Field label="Number"><input className="ad-in" value={form.number} onChange={e => setForm({ ...form, number: e.target.value })} /></Field>
            {!form.renewId && <Field label="Issued on"><input type="date" className="ad-in" value={form.issued_on} onChange={e => setForm({ ...form, issued_on: e.target.value })} /></Field>}
            <Field label="Valid until" hint="Leave blank if it doesn't expire"><input type="date" className="ad-in" value={form.valid_until} onChange={e => setForm({ ...form, valid_until: e.target.value })} /></Field>
          </div>
          <Field label="Document" hint="PDF or photo of the certificate"><input type="file" accept="application/pdf,image/*" onChange={e => setForm({ ...form, file: e.target.files?.[0] })} /></Field>
          <Notice tone="blue">Deemona's team verifies each document against the issuing council. You'll be notified of the result.</Notice>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
            <button className="ad-btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="ad-btn primary" disabled={busy || (!form.renewId && !form.title.trim()) || (!!form.renewId && !form.file && !form.valid_until)} onClick={submit}><Upload size={15} /> {busy ? 'Submitting…' : 'Submit for verification'}</button>
          </div>
        </Modal>
      )}
      {sig && <SignatureModal onClose={() => setSig(false)} onSaved={() => { setSig(false); rp(); refresh(); }} />}
    </DW>
  );
}

function SignatureModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [has, setHas] = useState(false);
  const [busy, setBusy] = useState(false);
  const pos = (e: any) => { const r = ref.current!.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return [(p.clientX - r.left) * (ref.current!.width / r.width), (p.clientY - r.top) * (ref.current!.height / r.height)]; };
  const start = (e: any) => { e.preventDefault(); drawing.current = true; const c = ref.current!.getContext('2d')!; const [x, y] = pos(e); c.beginPath(); c.moveTo(x, y); };
  const move = (e: any) => { if (!drawing.current) return; e.preventDefault(); const c = ref.current!.getContext('2d')!; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#0B1F5C'; const [x, y] = pos(e); c.lineTo(x, y); c.stroke(); setHas(true); };
  const end = () => { drawing.current = false; };
  const clear = () => { const c = ref.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); setHas(false); };
  const save = async (file?: File) => {
    setBusy(true);
    try {
      const f = file || await new Promise<File>((res, rej) => ref.current!.toBlob(b => b ? res(new File([b], 'signature.png', { type: 'image/png' })) : rej(new Error('Could not read the drawing.')), 'image/png'));
      if (f.size > 1.5e6) throw new Error('Use an image under 1.5 MB.');
      const key = await upload('/doctor-workspace/signature/upload-url', f);
      await api.put('/doctor-workspace/signature', { key });
      onSaved();
    } catch (e: any) { alert(e?.response ? errText(e) : e?.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Your signature" onClose={onClose}>
      <p className="ad-muted" style={{ fontSize: 13, marginTop: 0 }}>Sign inside the box with your finger or mouse, or upload a photo of your signature on white paper.</p>
      <canvas ref={ref} width={560} height={180} style={{ width: '100%', height: 150, border: '1.5px dashed #C9D6F5', borderRadius: 12, background: '#fff', touchAction: 'none', cursor: 'crosshair' }}
        onMouseDown={start} onMouseMove={move} onMouseUp={end} onMouseLeave={end} onTouchStart={start} onTouchMove={move} onTouchEnd={end} />
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <button className="ad-btn" onClick={clear}><Eraser size={14} /> Clear</button>
        <label className="ad-btn" style={{ cursor: 'pointer' }}><Upload size={14} /> Upload image<input type="file" accept="image/png,image/jpeg" hidden onChange={e => e.target.files?.[0] && save(e.target.files[0])} /></label>
        <span style={{ flex: 1 }} />
        <button className="ad-btn primary" disabled={!has || busy} onClick={() => save()}>{busy ? 'Saving…' : 'Save signature'}</button>
      </div>
    </Modal>
  );
}
