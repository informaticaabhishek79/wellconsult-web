import { useState, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';

const CASE_TYPES = [
  { value:'misconduct',        label:'👤 Professional Misconduct' },
  { value:'fraud_documents',   label:'📄 Fraudulent Documents/Degree' },
  { value:'patient_complaint', label:'🏥 Patient Complaint' },
  { value:'prescription_abuse',label:'💊 Prescription Abuse' },
  { value:'harassment',        label:'⚠️ Patient Harassment' },
  { value:'billing_fraud',     label:'💰 Billing Fraud' },
  { value:'fake_credentials',  label:'🎭 Fake Credentials' },
  { value:'other',             label:'📋 Other' },
];

const SEVERITY = [
  { value:'low',      label:'🟡 Low',      color:'#D97706' },
  { value:'medium',   label:'🟠 Medium',   color:'#EA580C' },
  { value:'high',     label:'🔴 High',     color:'#DC2626' },
  { value:'critical', label:'⛔ Critical', color:'#7F1D1D' },
];

const STATUS = [
  { value:'open',        label:'🔓 Open',        color:'#2563EB' },
  { value:'investigating',label:'🔍 Investigating',color:'#D97706' },
  { value:'resolved',    label:'✅ Resolved',    color:'#16A34A' },
  { value:'dismissed',   label:'❌ Dismissed',   color:'#6B7280' },
];

export default function DoctorCaseManager({ doctor, onClose }: { doctor: any; onClose: () => void }) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<'list'|'new'|'detail'>('list');
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    case_type: 'patient_complaint',
    title: '',
    description: '',
    incident_date: '',
    severity: 'medium',
  });

  const { data: cases, isLoading } = useQuery({
    queryKey: ['doctor-cases', doctor.id],
    queryFn: async () => {
      const { data } = await api.get(`/admin/doctors/${doctor.id}/cases`);
      return data.data as any[] || [];
    },
  });

  const { data: evidence } = useQuery({
    queryKey: ['case-evidence', selectedCase?.id],
    enabled: !!selectedCase?.id,
    queryFn: async () => {
      const { data } = await api.get(`/admin/doctors/${doctor.id}/cases/${selectedCase.id}/evidence`);
      return data.data as any[] || [];
    },
  });

  const handleCreateCase = async () => {
    if (!form.title.trim() || !form.description.trim()) { alert('Title and description are required.'); return; }
    setSaving(true);
    try {
      await api.post(`/admin/doctors/${doctor.id}/cases`, form);
      qc.invalidateQueries({ queryKey: ['doctor-cases', doctor.id] });
      setView('list');
      setForm({ case_type:'patient_complaint', title:'', description:'', incident_date:'', severity:'medium' });
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to create case.');
    } finally { setSaving(false); }
  };

  const handleUploadEvidence = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedCase) return;
    e.target.value = '';
    setUploading(true);
    try {
      const { data: urlData } = await api.post(`/admin/doctors/${doctor.id}/cases/${selectedCase.id}/evidence/upload-url`, {
        file_name: file.name, content_type: file.type,
      });
      await fetch(urlData.data.upload_url, { method:'PUT', body:file, headers:{ 'Content-Type':file.type } });
      await api.post(`/admin/doctors/${doctor.id}/cases/${selectedCase.id}/evidence`, {
        file_key: urlData.data.key, file_name: file.name, file_size: file.size,
      });
      qc.invalidateQueries({ queryKey: ['case-evidence', selectedCase.id] });
      qc.invalidateQueries({ queryKey: ['doctor-cases', doctor.id] });
    } catch (err: any) {
      alert('Upload failed: ' + (err.response?.data?.error?.message || err.message));
    } finally { setUploading(false); }
  };

  const handleViewEvidence = async (ev: any) => {
    try {
      const { data } = await api.get(`/admin/doctors/${doctor.id}/cases/${selectedCase.id}/evidence/${ev.id}/view`);
      window.open(data.data.url, '_blank');
    } catch { alert('Could not open file.'); }
  };

  const handleUpdateStatus = async (status: string, action_taken?: string) => {
    try {
      await api.patch(`/admin/doctors/${doctor.id}/cases/${selectedCase.id}`, { status, action_taken });
      qc.invalidateQueries({ queryKey: ['doctor-cases', doctor.id] });
      setSelectedCase((prev: any) => ({ ...prev, status, action_taken }));
    } catch { alert('Failed to update case.'); }
  };

  const getSeverityStyle = (s: string) => SEVERITY.find(x => x.value === s) || SEVERITY[1];
  const getStatusStyle  = (s: string) => STATUS.find(x => x.value === s) || STATUS[0];

  return (
    <div className="dc-overlay">
      <section className="dc-modal" role="dialog" aria-modal="true" aria-label="Doctor case management">
        <header className="dc-header">
          <div className="dc-brand-mark">✦</div>
          <div className="dc-heading">
            <div className="dc-kicker">DEEMONA DOCTORS · PRACTICE OVERSIGHT</div>
            <h2>{view === 'list' ? 'Case management' : view === 'new' ? 'Create a case' : 'Case details'}</h2>
            <p>{doctor.full_name} <span>·</span> {doctor.medical_system} <span>·</span> {doctor.email}</p>
          </div>
          <div className="dc-header-actions">
            {view !== 'list' && <button className="dc-icon-btn" onClick={() => { setView('list'); setSelectedCase(null); }} aria-label="Back to cases">←</button>}
            <button className="dc-icon-btn" onClick={onClose} aria-label="Close">×</button>
          </div>
        </header>

        <input ref={fileInputRef} type="file" className="dc-hidden" onChange={handleUploadEvidence}
          accept=".pdf,.jpg,.jpeg,.png,.mp4,.mov,.txt,.docx"/>

        <main className="dc-content">
          {view === 'list' && (
            <>
              <div className="dc-intro-row">
                <div><div className="dc-eyebrow">PRACTITIONER RECORD</div><h3>Case files</h3><p>Review reported concerns, track investigations and maintain supporting evidence.</p></div>
                <button className="dc-primary" onClick={() => setView('new')}><span>＋</span> File new case</button>
              </div>
              <div className="dc-summary">
                <div><span className="dc-summary-icon violet">▤</span><section><small>Total records</small><strong>{cases?.length ?? (isLoading ? '—' : 0)}</strong></section></div>
                <div><span className="dc-summary-icon blue">⌕</span><section><small>Open / in progress</small><strong>{(cases || []).filter((c: any) => c.status === 'open' || c.status === 'investigating').length}</strong></section></div>
                <div><span className="dc-summary-icon amber">⌁</span><section><small>Evidence files</small><strong>{(cases || []).reduce((n: number, c: any) => n + (c.evidence_count || 0), 0)}</strong></section></div>
              </div>
              <div className="dc-section-heading"><div><h3>Recorded cases</h3><p>All records associated with this practitioner</p></div><span className="dc-count">{cases?.length ?? 0} records</span></div>
              {isLoading && <div className="dc-empty"><div className="dc-loader" />Loading case records…</div>}
              {!isLoading && (!cases || cases.length === 0) && (
                <div className="dc-empty"><div className="dc-empty-icon">▤</div><h4>No cases recorded</h4><p>There are currently no misconduct or complaint records for this practitioner.</p><button className="dc-secondary" onClick={() => setView('new')}>Create the first case</button></div>
              )}
              <div className="dc-case-list">
                {(cases || []).map((c: any) => {
                  const sev = getSeverityStyle(c.severity);
                  const sta = getStatusStyle(c.status);
                  return (
                    <button className="dc-case-card" key={c.id} onClick={() => { setSelectedCase(c); setView('detail'); }}>
                      <div className="dc-case-symbol">▤</div>
                      <div className="dc-case-main">
                        <div className="dc-case-title-line"><strong>{c.title}</strong><span className="dc-pill" style={{ color: sev.color, background: `${sev.color}14` }}>{sev.label}</span><span className="dc-pill" style={{ color: sta.color, background: `${sta.color}14` }}>{sta.label}</span></div>
                        <div className="dc-case-meta">{CASE_TYPES.find(t => t.value === c.case_type)?.label} <span>·</span> Incident: {c.incident_date ? new Date(c.incident_date).toLocaleDateString('en-IN') : 'Not specified'}</div>
                        <p>{c.description.slice(0, 150)}{c.description.length > 150 ? '…' : ''}</p>
                      </div>
                      <div className="dc-case-trailing"><small>Filed {new Date(c.created_at).toLocaleDateString('en-IN')}</small>{c.evidence_count > 0 && <span>⌁ {c.evidence_count} files</span>}<b>→</b></div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {view === 'new' && (
            <div className="dc-form-view">
              <div className="dc-form-title"><div className="dc-eyebrow">NEW RECORD</div><h3>Document a concern</h3><p>Enter accurate, factual information. Submitted case records are retained for oversight and audit purposes.</p></div>
              <div className="dc-warning"><span>!</span><div><b>Before you submit</b><p>Cases are permanent records. Include relevant facts and avoid assumptions or unverified conclusions.</p></div></div>
              <div className="dc-form-grid">
                <label className="dc-field dc-full"><span>Case category <i>*</i></span><select value={form.case_type} onChange={e => setForm(f => ({...f, case_type:e.target.value}))}>{CASE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
                <label className="dc-field dc-full"><span>Case title <i>*</i></span><input value={form.title} onChange={e => setForm(f => ({...f, title:e.target.value}))} placeholder="A concise title describing the reported incident"/></label>
                <label className="dc-field"><span>Incident date</span><input type="date" value={form.incident_date} onChange={e => setForm(f => ({...f, incident_date:e.target.value}))}/></label>
                <label className="dc-field"><span>Severity <i>*</i></span><select value={form.severity} onChange={e => setForm(f => ({...f, severity:e.target.value}))}>{SEVERITY.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
                <label className="dc-field dc-full"><span>Detailed description <i>*</i></span><textarea value={form.description} onChange={e => setForm(f => ({...f, description:e.target.value}))} rows={7} placeholder={"Describe what happened, when and where it occurred, relevant parties or witnesses, prior actions, and any supporting context."}/><small>Be specific, factual and objective. You can attach supporting evidence after creating the case.</small></label>
              </div>
              <div className="dc-info"><span>＋</span> Evidence files can be attached to this case after it has been created.</div>
              <div className="dc-form-actions"><button className="dc-secondary" onClick={() => setView('list')}>Cancel</button><button className="dc-primary" onClick={handleCreateCase} disabled={saving || !form.title.trim() || !form.description.trim()}>{saving ? 'Saving record…' : 'File case record →'}</button></div>
            </div>
          )}

          {view === 'detail' && selectedCase && (
            <div className="dc-detail-view">
              <div className="dc-detail-top"><div><div className="dc-eyebrow">CASE RECORD</div><h3>{selectedCase.title}</h3><p>Filed by {selectedCase.admin_name} on {new Date(selectedCase.created_at).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' })}{selectedCase.incident_date && ` · Incident: ${new Date(selectedCase.incident_date).toLocaleDateString('en-IN')}`}</p></div><div className="dc-detail-pills"><span className="dc-pill" style={{ color:getSeverityStyle(selectedCase.severity).color, background:`${getSeverityStyle(selectedCase.severity).color}14` }}>{getSeverityStyle(selectedCase.severity).label}</span><span className="dc-pill" style={{ color:getStatusStyle(selectedCase.status).color, background:`${getStatusStyle(selectedCase.status).color}14` }}>{getStatusStyle(selectedCase.status).label}</span></div></div>
              <div className="dc-detail-panel"><small>CASE CATEGORY</small><b>{CASE_TYPES.find(t => t.value === selectedCase.case_type)?.label}</b><div className="dc-detail-description">{selectedCase.description}</div></div>
              <section className="dc-detail-section"><div className="dc-section-heading"><div><h3>Case status</h3><p>Update the current handling stage</p></div></div><div className="dc-status-options">{STATUS.map(s => <button key={s.value} onClick={() => handleUpdateStatus(s.value)} className={selectedCase.status === s.value ? 'selected' : ''} style={{ '--status-color': s.color } as React.CSSProperties}>{s.label}</button>)}</div></section>
              <section className="dc-detail-section"><div className="dc-section-heading"><div><h3>Evidence & attachments</h3><p>Supporting documents, images and recordings</p></div><button className="dc-secondary dc-upload" onClick={() => fileInputRef.current?.click()} disabled={uploading}>{uploading ? 'Uploading…' : '＋ Upload evidence'}</button></div><p className="dc-file-hint">Accepted: PDF, JPG/PNG, MP4/MOV, DOCX and TXT</p>
                {(!evidence || evidence.length === 0) ? <div className="dc-no-evidence"><div>⌁</div><b>No evidence uploaded</b><span>Add relevant supporting files to this case record.</span></div> : <div className="dc-evidence-list">{evidence.map((ev: any) => <div className="dc-evidence-row" key={ev.id}><div className="dc-file-icon">{ev.file_name.match(/\.(pdf)$/i) ? 'PDF' : ev.file_name.match(/\.(jpg|jpeg|png)$/i) ? 'IMG' : ev.file_name.match(/\.(mp4|mov)$/i) ? 'VID' : 'DOC'}</div><div className="dc-file-info"><b>{ev.file_name}</b><small>{ev.file_size ? `${(ev.file_size / 1024).toFixed(1)} KB · ` : ''}Uploaded by {ev.uploaded_by_name} · {new Date(ev.created_at).toLocaleDateString('en-IN')}</small></div><button className="dc-view-file" onClick={() => handleViewEvidence(ev)}>View file ↗</button></div>)}</div>}
              </section>
            </div>
          )}
        </main>
        <footer className="dc-footer"><span><i/> Deemona Doctors · Confidential practitioner records</span><span>Access is logged for oversight purposes</span></footer>
      </section>
      <style>{`
        .dc-hidden{display:none}.dc-overlay{position:fixed;inset:0;z-index:1100;background:rgba(12,17,48,.68);backdrop-filter:blur(9px);display:flex;align-items:center;justify-content:center;padding:22px;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#171d49}
        .dc-modal{width:100%;max-width:980px;height:min(850px,94vh);background:#f7f6fc;border:1px solid #ffffff70;border-radius:25px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 100px #090e2c66}
        .dc-header{height:91px;flex-shrink:0;background:#111943;color:#fff;display:flex;align-items:center;gap:14px;padding:0 28px}.dc-brand-mark{width:43px;height:43px;border-radius:14px;background:linear-gradient(135deg,#a34cf4,#3566f5);display:grid;place-items:center;font-size:23px;box-shadow:0 7px 20px #713de955}.dc-heading{flex:1;min-width:0}.dc-kicker,.dc-eyebrow{font-size:11px;letter-spacing:1.7px;font-weight:800;color:#aeb9ed}.dc-heading h2{font-size:19px;letter-spacing:-.4px;margin:4px 0 3px}.dc-heading p{font-size:12px;color:#c4c9e9;margin:0}.dc-heading p span{padding:0 5px;color:#7f8ac1}.dc-header-actions{display:flex;gap:8px}.dc-icon-btn{width:36px;height:36px;border:1px solid #ffffff30;background:#ffffff10;color:#fff;border-radius:11px;font-size:20px;cursor:pointer}.dc-content{flex:1;min-height:0;overflow:auto;padding:27px clamp(18px,3vw,34px)}.dc-intro-row{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:22px}.dc-intro-row h3,.dc-form-title h3,.dc-detail-top h3{font-size:24px;letter-spacing:-.8px;margin:6px 0;color:#171d49}.dc-intro-row p,.dc-form-title p,.dc-detail-top p{font-size:12px;color:#777b9e;margin:0;line-height:1.6}.dc-intro-row .dc-eyebrow,.dc-form-title .dc-eyebrow,.dc-detail-top .dc-eyebrow{color:#7955c8}
        .dc-primary,.dc-secondary{border-radius:12px;padding:11px 16px;font-size:12px;font-weight:750;cursor:pointer;transition:.18s}.dc-primary{border:0;background:linear-gradient(120deg,#793ee8,#315ff2);color:white;box-shadow:0 7px 18px #6746d52b}.dc-primary:hover{transform:translateY(-1px);box-shadow:0 10px 22px #6746d544}.dc-primary:disabled{opacity:.45;cursor:not-allowed;transform:none}.dc-primary span{font-size:17px;margin-right:5px}.dc-secondary{border:1px solid #ded9f0;background:#fff;color:#595b82}.dc-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:28px}.dc-summary>div{display:flex;align-items:center;gap:12px;padding:15px;background:#fff;border:1px solid #e9e5f4;border-radius:16px}.dc-summary-icon{width:39px;height:39px;border-radius:13px;display:grid;place-items:center;font-size:18px}.dc-summary-icon.violet{background:#f0eaff;color:#7946d8}.dc-summary-icon.blue{background:#eaf0ff;color:#3d65d9}.dc-summary-icon.amber{background:#fff4e4;color:#c27a19}.dc-summary small{display:block;font-size:12px;color:#8585a5}.dc-summary strong{display:block;font-size:21px;margin-top:2px;color:#171d49}.dc-section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px}.dc-section-heading h3{font-size:15px;margin:0;color:#20244f}.dc-section-heading p{font-size:12px;color:#9291ac;margin:4px 0 0}.dc-count{font-size:12px;color:#77729d;background:#efecf9;padding:7px 10px;border-radius:20px}.dc-case-list{display:flex;flex-direction:column;gap:9px}.dc-case-card{width:100%;text-align:left;display:flex;align-items:flex-start;gap:13px;padding:16px;background:#fff;border:1px solid #e9e5f4;border-radius:16px;cursor:pointer;transition:.18s;color:inherit}.dc-case-card:hover{border-color:#b8a3ec;box-shadow:0 8px 24px #28205c0c;transform:translateY(-1px)}.dc-case-symbol{width:38px;height:38px;flex-shrink:0;border-radius:12px;background:#f0ebff;color:#7950d0;display:grid;place-items:center;font-size:17px}.dc-case-main{flex:1;min-width:0}.dc-case-title-line{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.dc-case-title-line strong{font-size:13px;color:#20244f;margin-right:2px}.dc-pill{display:inline-flex;padding:4px 8px;border-radius:20px;font-size:11px;font-weight:750}.dc-case-meta{font-size:12px;color:#8b89a6;margin-top:7px}.dc-case-meta span{padding:0 4px}.dc-case-main p{font-size:12.5px;line-height:1.6;color:#666b91;margin:7px 0 0}.dc-case-trailing{display:flex;flex-direction:column;align-items:flex-end;gap:7px;flex-shrink:0}.dc-case-trailing small{font-size:11px;color:#9997b0}.dc-case-trailing span{font-size:12px;color:#5f63b5}.dc-case-trailing b{font-size:17px;color:#9a91bd;margin-top:2px}.dc-empty{padding:44px 15px;text-align:center;color:#8585a5;font-size:12px}.dc-empty-icon{margin:0 auto 12px;width:55px;height:55px;border-radius:18px;background:#eee9ff;color:#7950d0;display:grid;place-items:center;font-size:25px}.dc-empty h4{font-size:15px;color:#292d55;margin:0 0 6px}.dc-empty p{font-size:12.5px;margin:0 0 15px}.dc-loader{width:22px;height:22px;border:2px solid #ded7f2;border-top-color:#7543dc;border-radius:50%;margin:0 auto 12px;animation:dcspin .8s linear infinite}
        .dc-form-view{max-width:760px;margin:0 auto}.dc-form-title{margin-bottom:20px}.dc-warning,.dc-info{display:flex;align-items:flex-start;gap:11px;padding:13px 15px;border-radius:14px;margin-bottom:19px;font-size:12.5px;line-height:1.5}.dc-warning{background:#fff3f1;border:1px solid #ffe0da;color:#9c4351}.dc-warning>span{width:22px;height:22px;flex-shrink:0;border-radius:50%;display:grid;place-items:center;background:#ffe0dc;font-weight:900}.dc-warning b{display:block;font-size:12.5px}.dc-warning p{margin:3px 0 0;color:#a45c66}.dc-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px}.dc-field{display:flex;flex-direction:column;gap:7px;min-width:0}.dc-field>span{font-size:12.5px;font-weight:750;color:#35395f}.dc-field i{color:#8c48e7;font-style:normal}.dc-field input,.dc-field select,.dc-field textarea{width:100%;box-sizing:border-box;border:1px solid #dedbed;background:#fff;border-radius:11px;padding:11px 12px;font:12px Inter,ui-sans-serif,system-ui;color:#24294f;outline:none;transition:.16s}.dc-field input:focus,.dc-field select:focus,.dc-field textarea:focus{border-color:#8c67e6;box-shadow:0 0 0 3px #8c67e61a}.dc-field textarea{resize:vertical;line-height:1.6}.dc-field small{font-size:11px;color:#9391ad;line-height:1.5}.dc-full{grid-column:1/-1}.dc-info{margin:17px 0 0;background:#f0edff;color:#6652a2;border:1px solid #e4ddfa}.dc-info span{font-size:18px}.dc-form-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:19px}
        .dc-detail-view{max-width:820px;margin:0 auto}.dc-detail-top{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;margin-bottom:20px}.dc-detail-pills{display:flex;gap:7px;flex-wrap:wrap}.dc-detail-panel{background:#fff;border:1px solid #e8e4f3;border-radius:16px;padding:18px;margin-bottom:22px}.dc-detail-panel>small{display:block;font-size:10px;letter-spacing:1.3px;color:#9290ae;font-weight:800;margin-bottom:7px}.dc-detail-panel>b{font-size:12px;color:#5f4a9b}.dc-detail-description{font-size:12px;line-height:1.8;color:#454a70;white-space:pre-wrap;margin-top:14px}.dc-detail-section{margin-top:23px}.dc-status-options{display:flex;flex-wrap:wrap;gap:8px}.dc-status-options button{border:1px solid var(--status-color);border-radius:10px;background:#fff;color:var(--status-color);padding:9px 12px;font-size:12px;font-weight:750;cursor:pointer}.dc-status-options button.selected{background:color-mix(in srgb,var(--status-color) 12%,white);box-shadow:inset 0 0 0 1px var(--status-color)}.dc-upload{font-size:12px;padding:9px 12px}.dc-upload:disabled{opacity:.5}.dc-file-hint{font-size:11px;color:#9997b0;margin:-5px 0 11px}.dc-no-evidence{border:1px dashed #d8d2eb;border-radius:14px;padding:24px;display:flex;flex-direction:column;align-items:center;gap:6px;color:#8582a4}.dc-no-evidence div{font-size:23px;color:#9676d6}.dc-no-evidence b{font-size:12.5px;color:#4d5076}.dc-no-evidence span{font-size:12px}.dc-evidence-list{display:flex;flex-direction:column;gap:8px}.dc-evidence-row{display:flex;align-items:center;gap:11px;padding:12px;background:#fff;border:1px solid #e9e5f4;border-radius:13px}.dc-file-icon{width:38px;height:38px;border-radius:11px;background:#f0edff;color:#7452c1;display:grid;place-items:center;font-size:11px;font-weight:850}.dc-file-info{flex:1;min-width:0}.dc-file-info b{display:block;font-size:12.5px;color:#33375d;overflow-wrap:anywhere}.dc-file-info small{display:block;font-size:11px;color:#9693ae;margin-top:4px}.dc-view-file{border:0;background:#f1edff;color:#6946bf;border-radius:9px;padding:8px 10px;font-size:12px;font-weight:750;cursor:pointer}.dc-footer{height:38px;flex-shrink:0;border-top:1px solid #e9e5f4;background:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 25px;color:#9997b0;font-size:11px}.dc-footer i{display:inline-block;width:6px;height:6px;border-radius:50%;background:#37c99d;margin-right:6px}
        @keyframes dcspin{to{transform:rotate(360deg)}}@media(max-width:650px){.dc-overlay{padding:0}.dc-modal{height:100dvh;max-height:100dvh;border-radius:0}.dc-header{padding:14px 16px;height:auto}.dc-kicker{display:none}.dc-heading p{overflow-wrap:anywhere}.dc-content{padding:20px 15px}.dc-intro-row{align-items:flex-start;flex-direction:column}.dc-summary{gap:7px}.dc-summary>div{padding:10px;gap:7px}.dc-summary-icon{width:30px;height:30px}.dc-summary small{font-size:10px}.dc-summary strong{font-size:17px}.dc-case-card{padding:12px;gap:9px}.dc-case-trailing{display:none}.dc-case-title-line strong{width:100%}.dc-form-grid{grid-template-columns:1fr}.dc-full{grid-column:auto}.dc-detail-top{flex-direction:column}.dc-footer{padding:0 14px}.dc-footer span:last-child{display:none}}
      `}</style>
    </div>
  );
}
