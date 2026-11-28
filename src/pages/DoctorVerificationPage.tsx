import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';

const DOCUMENTS = [
  { type: 'degree_certificate',       label: 'Degree Certificate',       desc: 'MBBS, BAMS, BHMS etc.', required: true, icon: '🎓' },
  { type: 'registration_certificate', label: 'Council Registration Certificate', desc: 'NMC / State Medical Council, NCISM or NCH', required: true, icon: '📜' },
  { type: 'practice_license',         label: 'Private Practice Licence / Approval', desc: 'Licence or approval allowing you to practise', required: true, icon: '🏥' },
  { type: 'id_proof',                 label: 'Government ID',             desc: 'Aadhaar, Passport, PAN', required: true, icon: '🪪' },
  { type: 'photo',                    label: 'Professional Photo',        desc: 'Clear face photo', required: false, icon: '📸' },
];

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  pending:      { bg: '#FEF3C7', color: '#92400E', label: 'Pending review' },
  under_review: { bg: '#EFF6FF', color: '#1D4ED8', label: 'Under review' },
  verified:     { bg: '#ECFDF5', color: '#065F46', label: 'Verified' },
  rejected:     { bg: '#FEF2F2', color: '#991B1B', label: 'Rejected' },
};

export default function DoctorVerificationPage() {
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<Record<string, boolean>>({});

  const { data, refetch } = useQuery({
    queryKey: ['verification-status'],
    queryFn: async () => {
      const { data } = await api.get('/verification/status');
      return data.data;
    },
  });

  const docStatus = (type: string) => data?.documents?.find((d: any) => d.document_type === type);

  const handleUpload = async (docType: string, file: File) => {
    setUploading(docType);
    try {
      // Get presigned URL
      const { data: urlData } = await api.post('/verification/upload-url', {
        document_type: docType,
        file_name: file.name,
        content_type: file.type,
      });

      // Upload directly to R2
      const uploadRes = await fetch(urlData.data.upload_url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });

      if (!uploadRes.ok) throw new Error('Upload failed');
      setUploaded(prev => ({ ...prev, [docType]: true }));
      await refetch();
    } catch (err: any) {
      alert(err.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(null);
    }
  };

  const profileStatus = data?.profile_status || 'pending';
  const ss = STATUS_STYLE[profileStatus] || STATUS_STYLE.pending;

  return (
    <div className="dv-page" style={{ maxWidth: 1120, margin: '0 auto', padding: '30px 24px 56px', fontFamily: 'var(--font-body)' }}>
      <style>{`
        .dv-page{color:#18234A}
        .dv-hero{display:grid;grid-template-columns:1.15fr .85fr;min-height:245px;overflow:hidden;border-radius:28px;background:radial-gradient(circle at 15% 0%,rgba(128,101,255,.42),transparent 35%),linear-gradient(120deg,#111A39,#263A78);box-shadow:0 22px 55px rgba(24,35,74,.16);margin-bottom:26px}
        .dv-hero-copy{padding:34px 38px;color:#fff;display:flex;flex-direction:column;justify-content:center}
        .dv-hero-copy h1{font-size:clamp(27px,3vw,38px);letter-spacing:-.04em;line-height:1.12;margin:0 0 10px;font-weight:850}
        .dv-hero-copy p{color:#DCE2FA;font-size:14px;line-height:1.65;margin:0;max-width:500px}
        .dv-hero-photo{min-height:245px;position:relative;background:linear-gradient(140deg,#3B3B83,#7657F6)}
        .dv-hero-photo img{width:100%;height:100%;object-fit:cover;object-position:center 35%;display:block}
        .dv-hero-photo:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#1A2854 0%,rgba(26,40,84,.12) 55%,rgba(26,40,84,.04))}
        .dv-panel{background:#fff;border:1px solid #E7EAF4;border-radius:22px;box-shadow:0 8px 28px rgba(24,35,74,.055)}
        .dv-doc{transition:transform .18s ease,box-shadow .18s ease}
        .dv-doc:hover{transform:translateY(-2px);box-shadow:0 14px 30px rgba(24,35,74,.09)}
        .dv-upload{border-radius:12px!important;background:linear-gradient(115deg,#7657F6,#315BEA)!important;color:#fff!important;border:0!important;padding:10px 16px!important}
        @media(max-width:720px){.dv-hero{grid-template-columns:1fr}.dv-hero-photo{min-height:160px;max-height:180px;order:-1}.dv-hero-photo:after{background:linear-gradient(0deg,#1A2854 0%,rgba(26,40,84,.02) 75%)}.dv-hero-copy{padding:24px}.dv-doc{flex-wrap:wrap;padding:16px!important;gap:12px!important}.dv-doc>div:nth-child(2){flex:1 1 calc(100% - 60px)!important;min-width:0}.dv-doc>label{width:100%}.dv-doc .dv-upload{text-align:center}}
      `}</style>
      <section className="dv-hero">
        <div className="dv-hero-copy">
          <div style={{fontSize:11,fontWeight:800,letterSpacing:'.15em',textTransform:'uppercase',color:'#BDB2FF',marginBottom:12}}>Deemona Doctors · Practitioner onboarding</div>
          <h1>Build trust before your first consultation.</h1>
          <p>Submit your professional credentials securely. Our verification team reviews the documents before your profile becomes visible to patients.</p>
        </div>
        <div className="dv-hero-photo"><img src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1000&q=85" alt="Healthcare professional reviewing medical documents" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} /></div>
      </section>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 23, fontWeight: 800, color: '#18234A', marginBottom: 4 }}>Verification checklist</h2>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
          Upload your credentials to get verified and appear in patient search
        </p>
      </div>

      {/* Status banner */}
      <div className="dv-panel" style={{ padding: '18px 20px', borderRadius: 20, background: ss.bg, border: `1px solid ${ss.color}30`, marginBottom: 22, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${ss.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>
          {profileStatus === 'verified' ? '✅' : profileStatus === 'rejected' ? '❌' : profileStatus === 'under_review' ? '🔍' : '⏳'}
        </div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: ss.color }}>{ss.label}</div>
          <div style={{ fontSize: 12, color: ss.color, opacity: 0.8, marginTop: 2 }}>
            {profileStatus === 'verified' ? 'You are verified and visible to patients.' :
             profileStatus === 'rejected' ? `Reason: ${data?.rejection_reason || 'Please re-upload documents.'}` :
             profileStatus === 'under_review' ? 'Our team is reviewing your documents. This takes 24-48 hours.' :
             'Upload all required documents to start the verification process.'}
          </div>
        </div>
      </div>

      <CommissionCard />

      {/* Document upload cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {DOCUMENTS.map(doc => {
          const status = docStatus(doc.type);
          const isUploading = uploading === doc.type;
          const isDone = uploaded[doc.type] || !!status;

          return (
            <div key={doc.type} className="dv-panel dv-doc" style={{ background: '#fff', borderRadius: 20, border: `1px solid ${isDone ? '#B9E7D5' : '#E7EAF4'}`, padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 44, height: 44, borderRadius: 'var(--r-md)', background: isDone ? 'var(--primary-light)' : 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>
                {doc.icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{doc.label}</span>
                  {doc.required && <span style={{ fontSize: 10, color: 'var(--error)', fontWeight: 600 }}>REQUIRED</span>}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{doc.desc}</div>
                {status && (
                  <div style={{ fontSize: 11, color: 'var(--primary)', marginTop: 3 }}>
                    ✓ {status.file_name} — uploaded {new Date(status.uploaded_at).toLocaleDateString('en-IN')}
                  </div>
                )}
              </div>
              <label style={{ cursor: isUploading ? 'not-allowed' : 'pointer', flexShrink: 0 }}>
                <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" style={{ display: 'none' }} disabled={isUploading}
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(doc.type, f); e.target.value = ''; }}/>
                <div className="dv-upload" style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {isUploading ? '⏳ Uploading...' : isDone ? '✓ Re-upload' : '📤 Upload'}
                </div>
              </label>
            </div>
          );
        })}
      </div>

      {/* Security note */}
      <div className="dv-panel" style={{ marginTop: 20, padding: '16px 18px', borderRadius: 18, background: '#F2F3FA', border: '1px solid #E5E7F2', fontSize: 12.5, color: '#5D6685', lineHeight: 1.7 }}>
        🔒 <strong>Privacy & Security:</strong> Your documents are encrypted and stored securely on Cloudflare R2. Only Deemona Doctors admins can access them for verification. Documents are never shared with patients.
      </div>
    </div>
  );
}

function CommissionCard() {
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const { data: c, refetch } = useQuery({
    queryKey: ['my-commission'],
    queryFn: async () => (await api.get('/onboarding/doctors/commission')).data.data,
  });
  if (!c) return null;
  const accepted = c.commission_status === 'accepted' && Number(c.commission_accepted_pct) === Number(c.offered_pct);

  const respond = async (accept: boolean) => {
    if (!accept && !window.confirm('If you decline, you cannot be verified or listed on Deemona Doctors. Decline?')) return;
    setBusy(true);
    try { await api.post('/onboarding/doctors/commission', { accept, pct: c.offered_pct }); await refetch(); }
    catch (err: any) { alert(err.response?.data?.error?.message || 'Could not save. Please try again.'); await refetch(); }
    finally { setBusy(false); }
  };

  return (
    <div className="dv-panel" style={{ background:'#fff', borderRadius:22, border:`1px solid ${accepted ? '#B9E7D5' : '#E8D9A5'}`, padding:'20px 22px', marginBottom:22 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:12, flexWrap:'wrap' }}>
        <div>
          <div style={{ fontSize:14, fontWeight:700, color:'var(--text-primary)' }}>Platform commission: {c.offered_pct}%</div>
          <div style={{ fontSize:12.5, color:'var(--text-secondary)', marginTop:2 }}>
            {accepted ? `Accepted on ${new Date(c.commission_responded_at).toLocaleDateString('en-IN')}. You receive ${100 - c.offered_pct}% of each consultation fee.`
              : c.commission_status === 'declined' ? 'You declined this commission, so you cannot be verified until you accept it.'
              : c.commission_accepted_pct != null ? `The commission changed from ${c.commission_accepted_pct}% to ${c.offered_pct}%. Your old rate applies until you accept the new one.`
              : 'You must accept the commission before our team can verify you.'}
          </div>
        </div>
        {accepted && <span style={{ fontSize:12, fontWeight:700, color:'#065F46', background:'#ECFDF5', padding:'4px 10px', borderRadius:999 }}>✓ Accepted</span>}
      </div>
      {!accepted && (
        <div style={{ marginTop:12 }}>
          <label style={{ display:'flex', gap:8, fontSize:13, color:'var(--text-primary)', marginBottom:10, cursor:'pointer' }}>
            <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
            I agree that Deemona Doctors keeps {c.offered_pct}% of each consultation fee.
          </label>
          <div style={{ display:'flex', gap:8 }}>
            <button disabled={busy || !agreed} onClick={() => respond(true)} style={{ padding:'8px 16px', border:'none', background: agreed ? 'linear-gradient(115deg,#7657F6,#315BEA)' : 'var(--border)', color:'#fff', fontSize:13, fontWeight:700, cursor: agreed ? 'pointer' : 'not-allowed', borderRadius:12 }}>Accept commission</button>
            {c.commission_status !== 'declined' && <button disabled={busy} onClick={() => respond(false)} style={{ padding:'8px 14px', borderRadius:'var(--r-md)', border:'1px solid var(--border)', background:'#fff', color:'#B91C1C', fontSize:13, cursor:'pointer' }}>Decline</button>}
          </div>
        </div>
      )}
    </div>
  );
}
