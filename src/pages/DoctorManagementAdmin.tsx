import { useState } from 'react';
import DoctorCaseManager from './DoctorCaseManager';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { Users, BadgeCheck, Hourglass, Ban, Search, FolderOpen, History, RotateCcw, ShieldCheck, Stethoscope, GraduationCap, MapPin, Briefcase, Star, Activity, X, AlertTriangle, Mail, Phone, CalendarDays } from 'lucide-react';
import DoctorPhoto from '../components/DoctorPhoto';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

const STATUS_COLORS: Record<string, { bg: string; color: string; label: string }> = {
  verified:  { bg:'#ECFDF5', color:'#047857', label:'Verified' },
  pending:   { bg:'#FFF7E6', color:'#B45309', label:'Pending' },
  suspended: { bg:'#FEF2F2', color:'#B91C1C', label:'Suspended' },
  rejected:  { bg:'#FEF2F2', color:'#B91C1C', label:'Rejected' },
};

const SPECIALTY_LABELS: Record<string, string> = {
  allopathy:'Allopathy', homeopathy:'Homeopathy', ayurveda:'Ayurveda',
  yoga:'Yoga Therapy', naturopathy:'Naturopathy', unani:'Unani',
};

const FILTERS = [
  { id:'all', label:'All' }, { id:'verified', label:'Verified' }, { id:'pending', label:'Pending' },
  { id:'suspended', label:'Suspended' }, { id:'rejected', label:'Rejected' },
];

export default function DoctorManagementAdmin() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null);
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [caseDoctor, setCaseDoctor] = useState<any>(null);

  const { data: doctors, isLoading } = useQuery({
    queryKey: ['admin-doctors'],
    queryFn: async () => {
      const { data } = await api.get('/admin/doctors');
      return data.data as any[] || [];
    },
  });

  const { data: suspensionLog } = useQuery({
    queryKey: ['suspension-log', selectedDoctor?.id],
    enabled: showLogModal && !!selectedDoctor?.id,
    queryFn: async () => {
      const { data } = await api.get(`/admin/doctors/${selectedDoctor.id}/log`);
      return data.data as any[] || [];
    },
  });

  const filtered = (doctors || []).filter((d: any) => {
    const matchSearch = !search || d.full_name?.toLowerCase().includes(search.toLowerCase()) || d.email?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'all' || d.profile_status === filterStatus;
    return matchSearch && matchStatus;
  });

  const handleSuspend = async () => {
    if (!suspendReason.trim()) { alert('Please enter a suspension reason.'); return; }
    setActionLoading(true);
    try {
      await api.post(`/admin/doctors/${selectedDoctor.id}/suspend`, { reason: suspendReason });
      qc.invalidateQueries({ queryKey: ['admin-doctors'] });
      setShowSuspendModal(false); setSuspendReason(''); setSelectedDoctor(null);
      alert('Doctor suspended successfully.');
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to suspend doctor.');
    } finally { setActionLoading(false); }
  };

  const handleReinstate = async (doctor: any) => {
    if (!window.confirm(`Reinstate Dr. ${doctor.full_name}? They will be able to accept patients again.`)) return;
    setActionLoading(true);
    try {
      await api.post(`/admin/doctors/${doctor.id}/reinstate`, { note: 'Reinstated by admin' });
      qc.invalidateQueries({ queryKey: ['admin-doctors'] });
      alert('Doctor reinstated successfully.');
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to reinstate doctor.');
    } finally { setActionLoading(false); }
  };

  const stats = {
    total: (doctors || []).length,
    verified: (doctors || []).filter((d: any) => d.profile_status === 'verified').length,
    suspended: (doctors || []).filter((d: any) => d.profile_status === 'suspended').length,
    pending: (doctors || []).filter((d: any) => d.profile_status === 'pending').length,
  };

  const STAT_CARDS = [
    { id:'all',       label:'Total doctors', value:stats.total,     Icon:Users,      bg:'#EEF2FF', fg:'#4F46E5' },
    { id:'verified',  label:'Verified',      value:stats.verified,  Icon:BadgeCheck, bg:'#ECFDF5', fg:'#059669' },
    { id:'pending',   label:'Pending',       value:stats.pending,   Icon:Hourglass,  bg:'#FFF7E6', fg:'#D97706' },
    { id:'suspended', label:'Suspended',     value:stats.suspended, Icon:Ban,        bg:'#FEF2F2', fg:'#DC2626' },
  ];

  return (
    <div className="dm-page">
      <style>{CSS}</style>
      {caseDoctor && <DoctorCaseManager doctor={caseDoctor} onClose={() => setCaseDoctor(null)} />}

      {/* Hero */}
      <section className="dm-hero">
        <div className="dm-hero-text">
          <div className="dm-eyebrow"><ShieldCheck size={13} /> Trust & safety</div>
          <h2>Practitioner management</h2>
          <p>Review practitioner profiles, manage verification status and keep the Deemona care network trusted.</p>
          <div className="dm-hero-metrics">
            <div><b>{stats.verified}</b><span>verified</span></div>
            <div><b>{stats.pending}</b><span>awaiting review</span></div>
            <div><b>{stats.suspended}</b><span>suspended</span></div>
          </div>
        </div>
        <StockPhoto src={PHOTOS.admin} w={800} alt="Medical team reviewing records" className="dm-hero-photo" position="center 35%" />
      </section>

      {/* Stats */}
      <section className="dm-stats">
        {STAT_CARDS.map(s => (
          <button key={s.id} className={`dm-stat ${filterStatus === s.id ? 'on' : ''}`} onClick={() => setFilterStatus(s.id)}>
            <span className="dm-stat-icon" style={{ background:s.bg, color:s.fg }}><s.Icon size={20} /></span>
            <div><strong>{isLoading ? '…' : s.value}</strong><small>{s.label}</small></div>
          </button>
        ))}
      </section>

      {/* Toolbar */}
      <section className="dm-toolbar">
        <label className="dm-search">
          <Search size={17} />
          <input placeholder="Search by name or email…" value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button onClick={() => setSearch('')} aria-label="Clear search"><X size={15} /></button>}
        </label>
        <div className="dm-filters" role="tablist">
          {FILTERS.map(f => (
            <button key={f.id} role="tab" aria-selected={filterStatus === f.id} className={filterStatus === f.id ? 'on' : ''} onClick={() => setFilterStatus(f.id)}>{f.label}</button>
          ))}
        </div>
      </section>

      {/* Suspend Modal */}
      {showSuspendModal && selectedDoctor && (
        <div className="dm-overlay">
          <div className="dm-modal">
            <div className="dm-modal-icon danger"><Ban size={22} /></div>
            <h3>Suspend {selectedDoctor.full_name}?</h3>
            <p className="dm-modal-text">They will lose access to the platform and cannot accept new appointments.</p>
            <div className="dm-warn"><AlertTriangle size={16} /> All upcoming appointments for this doctor must be handled separately.</div>
            <label className="dm-label">Reason for suspension <i>*</i></label>
            <textarea className="dm-textarea" value={suspendReason} onChange={e => setSuspendReason(e.target.value)} rows={4}
              placeholder="Describe the reason for suspension (misconduct, fraud documents, patient complaints, etc.)…" />
            <div className="dm-modal-actions">
              <button className="dm-btn" onClick={() => { setShowSuspendModal(false); setSuspendReason(''); }}>Cancel</button>
              <button className="dm-btn danger-solid" onClick={handleSuspend} disabled={actionLoading || !suspendReason.trim()}>
                {actionLoading ? 'Suspending…' : 'Confirm suspension'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suspension Log Modal */}
      {showLogModal && selectedDoctor && (
        <div className="dm-overlay">
          <div className="dm-modal wide">
            <div className="dm-modal-head">
              <div><div className="dm-kicker">Action log</div><h3>{selectedDoctor.full_name}</h3></div>
              <button className="dm-close" onClick={() => { setShowLogModal(false); setSelectedDoctor(null); }} aria-label="Close"><X size={18} /></button>
            </div>
            {!suspensionLog || suspensionLog.length === 0 ? (
              <div className="dm-empty small"><span><History size={22} /></span><b>No action history</b><small>Suspensions and reinstatements will appear here.</small></div>
            ) : (
              <div className="dm-timeline">
                {suspensionLog.map((log: any) => {
                  const sus = log.action === 'suspended';
                  return (
                    <div key={log.id} className="dm-tl-item">
                      <span className={`dm-tl-dot ${sus ? 'red' : 'green'}`}>{sus ? <Ban size={13} /> : <BadgeCheck size={13} />}</span>
                      <div className="dm-tl-body">
                        <div className="dm-tl-top">
                          <b style={{ color: sus ? '#B91C1C' : '#047857' }}>{sus ? 'Suspended' : 'Reinstated'}</b>
                          <small>{new Date(log.created_at).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })}</small>
                        </div>
                        <p>{log.reason}</p>
                        <small>By {log.admin_name}</small>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Doctors List */}
      <div className="dm-list-head">
        <h3>Doctors</h3>
        <span>{filtered.length} {filtered.length === 1 ? 'practitioner' : 'practitioners'}</span>
      </div>
      {isLoading ? (
        <div className="dm-empty"><span className="dm-spin" /><b>Loading doctors…</b></div>
      ) : filtered.length === 0 ? (
        <div className="dm-empty"><span><Stethoscope size={24} /></span><b>No doctors found</b><small>Try a different search or status filter.</small></div>
      ) : (
        <div className="dm-list">
          {filtered.map((doc: any) => {
            const st = STATUS_COLORS[doc.profile_status] || STATUS_COLORS.pending;
            return (
              <article key={doc.id} className="dm-doc">
                <DoctorPhoto item={{ doctor_name: doc.full_name, doctor_avatar: doc.avatar_url }} size={64} />
                <div className="dm-doc-info">
                  <div className="dm-doc-name">
                    <b>{doc.full_name}</b>
                    <span className="dm-pill" style={{ background: st.bg, color: st.color }}><i style={{ background: st.color }} />{st.label}</span>
                  </div>
                  <div className="dm-contact">
                    <span><Mail size={13} /> {doc.email}</span>
                    {doc.phone && <span><Phone size={13} /> {doc.phone}</span>}
                  </div>
                  <div className="dm-meta">
                    {doc.medical_system && <span><Stethoscope size={13} /> {SPECIALTY_LABELS[doc.medical_system] || doc.medical_system}</span>}
                    {doc.degree && <span><GraduationCap size={13} /> {doc.degree}</span>}
                    {doc.city && <span><MapPin size={13} /> {doc.city}{doc.state ? `, ${doc.state}` : ''}</span>}
                    {doc.experience_years > 0 && <span><Briefcase size={13} /> {doc.experience_years} yrs</span>}
                    {doc.avg_rating && <span><Star size={13} /> {parseFloat(doc.avg_rating).toFixed(1)}</span>}
                    {doc.total_consultations > 0 && <span><Activity size={13} /> {doc.total_consultations} consultations</span>}
                  </div>
                  {doc.profile_status === 'suspended' && doc.rejection_reason && (
                    <div className="dm-reason"><Ban size={14} /> Reason: {doc.rejection_reason}</div>
                  )}
                  <div className="dm-joined"><CalendarDays size={12} /> Joined {new Date(doc.created_at).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}</div>
                </div>
                <div className="dm-actions">
                  <button className="dm-btn violet" onClick={() => setCaseDoctor(doc)}><FolderOpen size={14} /> Cases</button>
                  <button className="dm-btn" onClick={() => { setSelectedDoctor(doc); setShowLogModal(true); }}><History size={14} /> History</button>
                  {doc.profile_status === 'verified' && (
                    <button className="dm-btn danger" onClick={() => { setSelectedDoctor(doc); setShowSuspendModal(true); }}><Ban size={14} /> Suspend</button>
                  )}
                  {doc.profile_status === 'suspended' && (
                    <button className="dm-btn success" onClick={() => handleReinstate(doc)} disabled={actionLoading}><BadgeCheck size={14} /> Reinstate</button>
                  )}
                  {doc.profile_status === 'rejected' && (
                    <button className="dm-btn info" onClick={() => handleReinstate(doc)} disabled={actionLoading}><RotateCcw size={14} /> Re-verify</button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

const CSS = `
.dm-page{color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.dm-page *{box-sizing:border-box}
.dm-hero{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(240px,.7fr);border-radius:24px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 18px 40px rgba(79,70,229,.2);margin-bottom:18px}
.dm-hero-text{padding:28px 30px}
.dm-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.dm-hero h2{font-size:28px;letter-spacing:-.7px;margin:14px 0 6px;color:#fff;font-weight:800}
.dm-hero p{font-size:14px;line-height:1.6;color:#E4DDFF;margin:0 0 18px;max-width:470px}
.dm-hero-metrics{display:flex;gap:10px;flex-wrap:wrap}
.dm-hero-metrics div{background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.18);border-radius:13px;padding:9px 13px}
.dm-hero-metrics b{display:block;font-size:20px;color:#fff}
.dm-hero-metrics span{font-size:12px;color:#DDD6FE}
.dm-hero-photo{min-height:230px}
.dm-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.6),rgba(91,59,234,0) 45%)}
.dm-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}
.dm-stat{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #ECE8F7;border-radius:18px;padding:15px 16px;cursor:pointer;text-align:left;font-family:inherit;box-shadow:0 6px 18px rgba(40,30,110,.05);transition:.16s}
.dm-stat:hover{transform:translateY(-1px);border-color:#CFC2FA}
.dm-stat.on{border-color:#7C3AED;box-shadow:0 0 0 3px rgba(124,58,237,.12)}
.dm-stat-icon{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;flex-shrink:0}
.dm-stat strong{display:block;font-size:22px;font-weight:800;color:#1B1446}
.dm-stat small{display:block;font-size:12.5px;color:#6B6890}
.dm-toolbar{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:18px}
.dm-search{flex:1;min-width:240px;display:flex;align-items:center;gap:9px;background:#fff;border:1px solid #E4DFF3;border-radius:14px;padding:0 12px;color:#8A87A8;transition:.16s}
.dm-search:focus-within{border-color:#8B5CF6;box-shadow:0 0 0 3px rgba(139,92,246,.14)}
.dm-search input{flex:1;border:0;outline:none;background:transparent;font:14px Inter,ui-sans-serif,system-ui;color:#1B1446;padding:12px 0}
.dm-search button{border:0;background:#F3EEFF;color:#6D28D9;width:26px;height:26px;border-radius:8px;display:grid;place-items:center;cursor:pointer}
.dm-filters{display:flex;gap:4px;padding:4px;background:#F1EEFA;border-radius:14px;overflow-x:auto}
.dm-filters button{border:0;background:transparent;color:#5B5880;font:700 13px Inter,ui-sans-serif,system-ui;padding:8px 13px;border-radius:10px;cursor:pointer;white-space:nowrap}
.dm-filters button.on{background:#fff;color:#5B21B6;box-shadow:0 3px 10px rgba(40,30,110,.1)}
.dm-list-head{display:flex;align-items:baseline;justify-content:space-between;margin:0 0 10px}
.dm-list-head h3{margin:0;font-size:17px;color:#1B1446}
.dm-list-head span{font-size:12.5px;color:#8A87A8;font-weight:600}
.dm-list{display:flex;flex-direction:column;gap:12px}
.dm-doc{display:flex;gap:16px;align-items:flex-start;background:#fff;border:1px solid #ECE8F7;border-radius:20px;padding:16px 18px;box-shadow:0 6px 18px rgba(40,30,110,.05);transition:.16s}
.dm-doc:hover{border-color:#D9CCFB;box-shadow:0 12px 26px rgba(40,30,110,.09)}
.dm-doc-info{flex:1;min-width:0}
.dm-doc-name{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.dm-doc-name b{font-size:16px;color:#1B1446}
.dm-pill{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:999px}
.dm-pill i{width:6px;height:6px;border-radius:50%}
.dm-contact{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:5px;font-size:13px;color:#4A4870}
.dm-contact span,.dm-meta span,.dm-joined{display:inline-flex;align-items:center;gap:5px}
.dm-contact span{overflow-wrap:anywhere}
.dm-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.dm-meta span{font-size:12px;color:#5B5880;background:#F7F5FF;border:1px solid #EEE9FF;padding:4px 9px;border-radius:9px}
.dm-meta svg{color:#7C3AED}
.dm-reason{display:flex;align-items:center;gap:7px;margin-top:9px;padding:8px 11px;border-radius:11px;background:#FEF2F2;color:#991B1B;font-size:12.5px}
.dm-joined{margin-top:8px;font-size:12px;color:#9A97B5}
.dm-actions{display:flex;flex-direction:column;gap:7px;flex-shrink:0;min-width:120px}
.dm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid #E4DFF3;background:#fff;color:#4A4870;font:700 12.5px Inter,ui-sans-serif,system-ui;padding:9px 13px;border-radius:11px;cursor:pointer;white-space:nowrap;transition:.15s}
.dm-btn:hover:not(:disabled){border-color:#B9A6F5;color:#5B21B6}
.dm-btn:disabled{opacity:.5;cursor:not-allowed}
.dm-btn.violet{background:linear-gradient(120deg,#7C3AED,#5B3BEA);border-color:transparent;color:#fff;box-shadow:0 6px 14px rgba(109,40,217,.22)}
.dm-btn.violet:hover{color:#fff;filter:brightness(1.06)}
.dm-btn.danger{border-color:#FECACA;background:#FEF2F2;color:#B91C1C}
.dm-btn.success{border-color:#A7F3D0;background:#ECFDF5;color:#047857}
.dm-btn.info{border-color:#C7D2FE;background:#EEF2FF;color:#4338CA}
.dm-btn.danger-solid{flex:1;border:0;background:#DC2626;color:#fff}
.dm-btn.danger-solid:hover:not(:disabled){color:#fff;background:#B91C1C}
.dm-empty{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:50px 16px;background:#fff;border:1px dashed #DCD5F0;border-radius:20px}
.dm-empty.small{border:0;padding:30px 10px}
.dm-empty span{width:54px;height:54px;border-radius:17px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:6px}
.dm-empty b{font-size:15px;color:#1B1446}
.dm-empty small{font-size:13px;color:#8A87A8}
.dm-spin{width:26px!important;height:26px!important;border-radius:50%!important;background:none!important;border:3px solid #E9E3FB;border-top-color:#7C3AED;animation:dmspin .8s linear infinite}
@keyframes dmspin{to{transform:rotate(360deg)}}
.dm-overlay{position:fixed;inset:0;z-index:1100;background:rgba(17,12,52,.6);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}
.dm-modal{background:#fff;border-radius:24px;padding:26px;max-width:480px;width:100%;box-shadow:0 30px 80px rgba(17,12,52,.35);max-height:88vh;overflow-y:auto}
.dm-modal.wide{max-width:580px}
.dm-modal-icon{width:50px;height:50px;border-radius:16px;display:grid;place-items:center;margin-bottom:14px}
.dm-modal-icon.danger{background:#FEF2F2;color:#DC2626}
.dm-modal h3{margin:0;font-size:20px;color:#1B1446;letter-spacing:-.3px}
.dm-modal-text{font-size:14px;color:#5B5880;line-height:1.55;margin:6px 0 14px}
.dm-warn{display:flex;gap:8px;align-items:flex-start;background:#FFF7ED;border:1px solid #FED7AA;color:#9A3412;font-size:13px;padding:10px 12px;border-radius:12px;margin-bottom:16px}
.dm-warn svg{flex-shrink:0;margin-top:1px}
.dm-label{display:block;font-size:13px;font-weight:700;color:#1B1446;margin-bottom:6px}
.dm-label i{color:#DC2626;font-style:normal}
.dm-textarea{width:100%;border:1px solid #E4DFF3;border-radius:13px;padding:11px 13px;font:14px Inter,ui-sans-serif,system-ui;color:#1B1446;outline:none;resize:vertical}
.dm-textarea:focus{border-color:#8B5CF6;box-shadow:0 0 0 3px rgba(139,92,246,.14)}
.dm-modal-actions{display:flex;gap:10px;margin-top:16px}
.dm-modal-head{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px}
.dm-kicker{font-size:11px;letter-spacing:1.3px;text-transform:uppercase;font-weight:800;color:#7C3AED;margin-bottom:4px}
.dm-close{border:1px solid #ECE8F7;background:#fff;width:36px;height:36px;border-radius:11px;display:grid;place-items:center;cursor:pointer;color:#5B5880}
.dm-timeline{display:flex;flex-direction:column;gap:0;position:relative}
.dm-tl-item{display:flex;gap:12px;position:relative;padding-bottom:16px}
.dm-tl-item:not(:last-child):before{content:"";position:absolute;left:13px;top:28px;bottom:0;width:2px;background:#F1EEF9}
.dm-tl-dot{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;flex-shrink:0}
.dm-tl-dot.red{background:#FEF2F2;color:#DC2626}.dm-tl-dot.green{background:#ECFDF5;color:#059669}
.dm-tl-body{flex:1;background:#FAF8FF;border:1px solid #EEE9FF;border-radius:14px;padding:11px 13px}
.dm-tl-top{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
.dm-tl-top b{font-size:14px}
.dm-tl-body small{font-size:12px;color:#8A87A8}
.dm-tl-body p{font-size:13.5px;color:#4A4870;margin:5px 0;line-height:1.5}
@media(max-width:900px){.dm-hero{grid-template-columns:1fr}.dm-hero-photo{min-height:170px;order:-1}.dm-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 60%)}.dm-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.dm-hero-text{padding:22px 18px}.dm-hero h2{font-size:23px}.dm-doc{flex-wrap:wrap;padding:14px}.dm-doc-info{flex-basis:calc(100% - 82px)}.dm-actions{flex-direction:row;flex-wrap:wrap;width:100%;min-width:0}.dm-actions .dm-btn{flex:1}.dm-stat{padding:12px;gap:9px}.dm-stat-icon{width:38px;height:38px}.dm-stat strong{font-size:19px}.dm-search{min-width:100%}}
`;
