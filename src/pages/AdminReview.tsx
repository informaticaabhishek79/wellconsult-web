import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle, ExternalLink, Copy, FileText, ShieldCheck, ArrowLeft, AlertTriangle } from 'lucide-react';
import { api } from '../api';

const DOCS = [
  { type: 'degree_certificate', label: 'Degree certificate', required: true },
  { type: 'registration_certificate', label: 'Council registration certificate', required: true },
  { type: 'practice_license', label: 'Private practice licence / approval', required: true },
  { type: 'id_proof', label: 'Government ID', required: true },
  { type: 'photo', label: 'Professional photo', required: false },
];

const STATUS: Record<string, { bg: string; fg: string; label: string }> = {
  pending: { bg: '#FEF3C7', fg: '#92400E', label: 'Pending' },
  under_review: { bg: '#EFF6FF', fg: '#1D4ED8', label: 'Under review' },
  verified: { bg: '#ECFDF5', fg: '#065F46', label: 'Verified' },
  rejected: { bg: '#FEF2F2', fg: '#991B1B', label: 'Rejected' },
  suspended: { bg: '#F3F4F6', fg: '#374151', label: 'Suspended' },
};

const card: any = { background: '#fff', border: '1px solid #E6ECF5', borderRadius: 16, padding: 18, boxShadow: '0 2px 10px rgba(30,64,120,.05)' };
const h3: any = { fontSize: 15, fontWeight: 800, color: '#0F1F4B', marginBottom: 12 };
const input: any = { width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 14, outline: 'none' };

export function Badge({ s }: { s: string }) {
  const st = STATUS[s] || STATUS.pending;
  return <span style={{ padding: '3px 10px', borderRadius: 999, background: st.bg, color: st.fg, fontSize: 12, fontWeight: 700 }}>{st.label}</span>;
}

export default function AdminReview() {
  const [filter, setFilter] = useState<'pending' | 'verified' | 'rejected' | 'all'>('pending');
  const [openId, setOpenId] = useState<string | null>(null);
  const { data: list, isLoading } = useQuery({
    queryKey: ['admin-review', filter],
    queryFn: async () => (await api.get('/admin/review/doctors', { params: { status: filter } })).data.data as any[],
  });

  if (openId) return <ReviewDetail id={openId} onBack={() => setOpenId(null)} />;

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {(['pending', 'verified', 'rejected', 'all'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{ padding: '8px 16px', borderRadius: 999, border: '1px solid #E2E8F0', background: filter === f ? '#0F1F4B' : '#fff', color: filter === f ? '#fff' : '#3B4A6B', fontSize: 13.5, fontWeight: 600, cursor: 'pointer', textTransform: 'capitalize' }}>
            {f === 'pending' ? 'Awaiting review' : f}
          </button>
        ))}
      </div>

      {isLoading ? <div style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>Loading…</div>
        : !list?.length ? <div style={{ ...card, textAlign: 'center', padding: 40, color: '#64748B' }}>No doctors here.</div>
        : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {list.map(d => {
              const done = d.checklist.items.filter((i: any) => i.ok).length;
              return (
                <div key={d.id} onClick={() => setOpenId(d.id)} style={{ ...card, display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 15.5, fontWeight: 800, color: '#0F1F4B' }}>{d.full_name}</span>
                      <Badge s={d.profile_status} />
                    </div>
                    <div style={{ fontSize: 13, color: '#64748B', marginTop: 2, textTransform: 'capitalize' }}>
                      {[d.degree, d.medical_system, d.specialization, d.city].filter(Boolean).join(' · ') || 'Profile incomplete'}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#3B4A6B', marginTop: 4 }}>Reg. {d.reg_number || '—'} · {d.reg_body || 'council not given'}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {d.checklist.items.map((i: any) => (
                      <span key={i.key} title={i.label + (i.detail ? ` — ${i.detail}` : '')} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, padding: '4px 8px', borderRadius: 8, background: i.ok ? '#ECFDF5' : '#FEF2F2', color: i.ok ? '#065F46' : '#991B1B', fontWeight: 600 }}>
                        {i.ok ? <CheckCircle2 size={13} /> : <XCircle size={13} />}{i.key}
                      </span>
                    ))}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: d.checklist.ready ? '#065F46' : '#92400E', minWidth: 110, textAlign: 'right' }}>
                    {d.checklist.ready ? 'Ready to verify' : `${done}/${d.checklist.items.length} checks`}
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}

function ReviewDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const qc = useQueryClient();
  const { data: d, refetch } = useQuery({
    queryKey: ['admin-review-doctor', id],
    queryFn: async () => (await api.get(`/admin/review/doctors/${id}`)).data.data,
  });
  const [rc, setRc] = useState<any>(null);
  const [override, setOverride] = useState<string>('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!d) return <div style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>Loading…</div>;
  const check = rc ?? { found: false, name_matches: false, reg_number_matches: false, council_matches: false, not_blacklisted: false, register_name: '', notes: '', ...(d.register_check || {}) };
  const set = (k: string, v: any) => setRc({ ...check, [k]: v });
  const have = new Set((d.documents || []).map((x: any) => x.document_type));

  const run = async (label: string, fn: () => Promise<any>, ok: string) => {
    setBusy(label); setMsg(null);
    try { await fn(); await refetch(); qc.invalidateQueries({ queryKey: ['admin-review'] }); setMsg({ ok: true, text: ok }); }
    catch (e: any) { setMsg({ ok: false, text: e?.response?.data?.error?.message || 'Something went wrong.' }); }
    finally { setBusy(''); }
  };

  const viewDoc = async (type: string) => {
    try { const { data } = await api.get(`/verification/document/${d.id}/${type}`); window.open(data.data.url, '_blank', 'noopener'); }
    catch { setMsg({ ok: false, text: 'Could not open this document.' }); }
  };

  const openRegister = (url: string) => {
    if (d.reg_number) navigator.clipboard?.writeText(d.reg_number).catch(() => {});
    if (url) window.open(url, '_blank', 'noopener');
  };

  const isAllopathy = d.medical_system === 'allopathy';

  return (
    <div>
      <button onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: '#0A7B6C', fontWeight: 700, cursor: 'pointer', marginBottom: 14, fontSize: 14 }}><ArrowLeft size={16} /> All doctors</button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: '#0F1F4B' }}>{d.full_name}</h2>
        <Badge s={d.profile_status} />
      </div>
      <div style={{ fontSize: 13.5, color: '#64748B', marginBottom: 18 }}>{d.email}{d.phone ? ` · ${d.phone}` : ''} · joined {new Date(d.created_at).toLocaleDateString('en-IN')}</div>

      {msg && <div style={{ padding: '10px 14px', borderRadius: 12, marginBottom: 14, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#065F46' : '#991B1B', fontSize: 13.5 }}>{msg.text}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 16 }}>
        {/* Credentials */}
        <div style={card}>
          <div style={h3}>Qualifications & licence</div>
          {[
            ['Medical system', d.medical_system], ['Degree', d.degree], ['Specialisation', d.specialization], ['Experience', d.experience_years != null ? `${d.experience_years} years` : null],
            ['City', d.city], ['Registration no.', d.reg_number], ['Council', d.reg_body], ['Year of registration', d.reg_year],
            ['Practice licence no.', d.practice_license_no], ['Licence issued by', d.practice_license_authority],
          ].map(([k, v]) => (
            <div key={k as string} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: '1px solid #F1F5F9', fontSize: 13.5 }}>
              <span style={{ color: '#64748B' }}>{k}</span>
              <span style={{ color: v ? '#0F1F4B' : '#DC2626', fontWeight: 600, textAlign: 'right', textTransform: k === 'Medical system' ? 'capitalize' : 'none' }}>{v || 'Not provided'}</span>
            </div>
          ))}
        </div>

        {/* Documents */}
        <div style={card}>
          <div style={h3}>Documents</div>
          {DOCS.map(doc => (
            <div key={doc.type} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
              {have.has(doc.type) ? <CheckCircle2 size={17} color="#16A34A" /> : doc.required ? <XCircle size={17} color="#DC2626" /> : <FileText size={17} color="#94A3B8" />}
              <span style={{ flex: 1, fontSize: 13.5, color: '#0F1F4B' }}>{doc.label}{doc.required ? '' : ' (optional)'}</span>
              {have.has(doc.type)
                ? <button onClick={() => viewDoc(doc.type)} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>View <ExternalLink size={12} /></button>
                : <span style={{ fontSize: 12, color: doc.required ? '#DC2626' : '#94A3B8' }}>Not uploaded</span>}
            </div>
          ))}
        </div>

        {/* Register check */}
        <div style={{ ...card, gridColumn: '1 / -1' }}>
          <div style={h3}>Official register check</div>
          <p style={{ fontSize: 13, color: '#64748B', marginBottom: 12, lineHeight: 1.55 }}>
            Open the register, search for registration number <strong style={{ color: '#0F1F4B' }}>{d.reg_number || '—'}</strong>
            {d.reg_body ? <> under <strong style={{ color: '#0F1F4B' }}>{d.reg_body}</strong></> : null}{d.reg_year ? <> ({d.reg_year})</> : null}, and compare the name and details with the documents. The registration number is copied when you open a register.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            {d.registers.map((r: any) => r.url
              ? <button key={r.id} onClick={() => openRegister(r.url)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 10, border: 'none', background: '#0891B2', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}><Copy size={14} />{r.label}<ExternalLink size={13} /></button>
              : <span key={r.id} style={{ fontSize: 13, color: '#92400E', background: '#FFFBEB', padding: '8px 12px', borderRadius: 10 }}>{r.label} — check the certificate with the issuing board</span>)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 8, marginBottom: 12 }}>
            {[
              ['found', 'Doctor found in the register'],
              ['name_matches', 'Name matches the documents'],
              ['reg_number_matches', 'Registration number matches'],
              ['council_matches', 'Council / year match'],
              ['not_blacklisted', isAllopathy ? 'Not on the NMC blacklist' : 'No suspension or disciplinary action found'],
            ].map(([k, label]) => (
              <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: '#0F1F4B', cursor: 'pointer', padding: '8px 10px', borderRadius: 10, background: check[k] ? '#ECFDF5' : '#F8FAFC' }}>
                <input type="checkbox" checked={!!check[k]} onChange={e => set(k, e.target.checked)} />{label}
              </label>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 10 }}>
            <input style={input} placeholder="Name exactly as shown in the register" value={check.register_name || ''} onChange={e => set('register_name', e.target.value)} />
            <input style={input} placeholder="Notes (e.g. qualification, date of registration)" value={check.notes || ''} onChange={e => set('notes', e.target.value)} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
            <button disabled={!!busy} onClick={() => run('rc', () => api.post(`/admin/review/doctors/${d.id}/register-check`, { ...check, register: d.registers[0]?.id }), 'Register check saved.')}
              style={{ padding: '9px 18px', borderRadius: 10, border: 'none', background: '#0F1F4B', color: '#fff', fontSize: 13.5, fontWeight: 700, cursor: 'pointer' }}>{busy === 'rc' ? 'Saving…' : 'Save register check'}</button>
            {d.register_check?.checked_at && <span style={{ fontSize: 12.5, color: '#64748B' }}>Last checked {new Date(d.register_check.checked_at).toLocaleString('en-IN')}</span>}
          </div>
        </div>

        {/* Commission */}
        <div style={card}>
          <div style={h3}>Commission</div>
          <div style={{ fontSize: 13.5, color: '#3B4A6B', lineHeight: 1.7 }}>
            Offered: <strong>{d.offered_pct}%</strong> {d.commission_pct == null ? '(platform default)' : '(custom for this doctor)'}<br />
            Doctor's response: <strong style={{ color: d.commission_status === 'accepted' ? '#065F46' : d.commission_status === 'declined' ? '#991B1B' : '#92400E', textTransform: 'capitalize' }}>{d.commission_status}</strong>
            {d.commission_accepted_pct != null && <> · accepted rate {Number(d.commission_accepted_pct)}%</>}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <input style={{ ...input, maxWidth: 140 }} type="number" min={0} max={60} step={0.5} placeholder={`Custom %`} value={override} onChange={e => setOverride(e.target.value)} />
            <button disabled={!!busy || override === ''} onClick={() => run('com', () => api.put(`/admin/doctors/${d.id}/commission`, { pct: Number(override) }), 'Custom commission set. The doctor must accept it.')}
              style={{ padding: '9px 14px', borderRadius: 10, border: '1px solid #E2E8F0', background: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Set custom rate</button>
            {d.commission_pct != null && <button disabled={!!busy} onClick={() => run('com', () => api.put(`/admin/doctors/${d.id}/commission`, { pct: null }), 'Doctor moved back to the platform default.')}
              style={{ padding: '9px 14px', borderRadius: 10, border: 'none', background: 'none', color: '#0A7B6C', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Use default</button>}
          </div>
          <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 8 }}>A changed rate needs the doctor's acceptance before they can be verified.</div>
        </div>

        {/* Decision */}
        <div style={card}>
          <div style={h3}>Decision</div>
          {d.checklist.items.map((i: any) => (
            <div key={i.key} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '5px 0', fontSize: 13.5 }}>
              {i.ok ? <CheckCircle2 size={16} color="#16A34A" style={{ flexShrink: 0, marginTop: 2 }} /> : <XCircle size={16} color="#DC2626" style={{ flexShrink: 0, marginTop: 2 }} />}
              <span style={{ color: '#0F1F4B' }}>{i.label}{i.detail ? <span style={{ color: '#64748B' }}> — {i.detail}</span> : null}</span>
            </div>
          ))}
          <button disabled={!d.checklist.ready || !!busy || d.profile_status === 'verified'} onClick={() => run('ok', () => api.post(`/admin/review/doctors/${d.id}/decision`, { decision: 'approved' }), 'Doctor verified and onboarded.')}
            style={{ width: '100%', marginTop: 14, padding: '11px', borderRadius: 10, border: 'none', background: d.checklist.ready && d.profile_status !== 'verified' ? 'linear-gradient(135deg,#0A7B6C,#12A58F)' : '#E2E8F0', color: d.checklist.ready && d.profile_status !== 'verified' ? '#fff' : '#94A3B8', fontSize: 14, fontWeight: 800, cursor: d.checklist.ready ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <ShieldCheck size={17} />{d.profile_status === 'verified' ? 'Already verified' : busy === 'ok' ? 'Verifying…' : 'Verify & onboard doctor'}
          </button>
          {!d.checklist.ready && <div style={{ display: 'flex', gap: 6, fontSize: 12, color: '#92400E', marginTop: 8 }}><AlertTriangle size={14} />Complete every check above to enable verification.</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <input style={input} placeholder="Reason for rejection (sent to the doctor)" value={reason} onChange={e => setReason(e.target.value)} />
            <button disabled={!!busy || !reason.trim()} onClick={() => run('no', () => api.post(`/admin/review/doctors/${d.id}/decision`, { decision: 'rejected', reason }), 'Doctor rejected.')}
              style={{ padding: '9px 14px', borderRadius: 10, border: '1px solid #FCA5A5', background: '#fff', color: '#B91C1C', fontSize: 13, fontWeight: 700, cursor: reason.trim() ? 'pointer' : 'not-allowed', whiteSpace: 'nowrap' }}>Reject</button>
          </div>
        </div>
      </div>
    </div>
  );
}
