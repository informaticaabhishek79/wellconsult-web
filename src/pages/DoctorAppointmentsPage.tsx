import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import PatientProfileDoctor from './PatientProfileDoctor';

const STATUS_STYLE: Record<string, {bg:string;color:string}> = {
  booked:    {bg:'#EFF6FF',color:'#1D4ED8'},
  confirmed: {bg:'#ECFDF5',color:'#065F46'},
  ongoing:   {bg:'#FFFBEB',color:'#92400E'},
  completed: {bg:'#F0FDF4',color:'#166534'},
  cancelled: {bg:'#FEF2F2',color:'#991B1B'},
};

export default function DoctorAppointmentsPage({ onChat, onVideo, onWritePrescription, onCare, onEmr }: { onEmr?: (id: string) => void; onCare?: (id: string, tab?: string) => void; onChat?: (id: string, patientName?: string) => void; onVideo?: (id: string, patientName?: string) => void; onWritePrescription?: (appointmentId: string, patientName?: string) => void }) {
  const [tab, setTab] = useState<'upcoming'|'past'>('upcoming');
  const [viewingHistory, setViewingHistory] = useState<any>(null);
  const [viewingPatient, setViewingPatient] = useState<any>(null);
  const [patientHistory, setPatientHistory] = useState<any>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [viewingRecords, setViewingRecords] = useState<any>(null);
  const [patientRecords, setPatientRecords] = useState<any[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [recordsTab, setRecordsTab] = useState<'diagnostic'|'pathological'>('diagnostic');

  const viewPatientHistory = async (item: any) => {
    setViewingHistory(item);
    setPatientHistory(null);
    setLoadingHistory(true);
    try {
      const { data } = await api.get(`/patients/${item.patient_id}/history`);
      setPatientHistory(data.data);
    } catch { setPatientHistory(null); }
    finally { setLoadingHistory(false); }
  };

  const viewPatientRecords = async (item: any) => {
    setViewingRecords(item);
    setPatientRecords([]);
    setLoadingRecords(true);
    try {
      const { data } = await api.get(`/patients/me/records/patient/${item.patient_id}`);
      setPatientRecords(data.data || []);
    } catch { setPatientRecords([]); }
    finally { setLoadingRecords(false); }
  };

  const viewRecord = async (record: any) => {
    try {
      const { data } = await api.get(`/patients/me/records/${record.id}/view`);
      window.open(data.data.url, '_blank');
    } catch { alert('Could not load document.'); }
  };
  const [followUp, setFollowUp] = useState<any>(null);
  const [followUpDays, setFollowUpDays] = useState('7');
  const [followUpNotes, setFollowUpNotes] = useState('');
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const handleFollowUp = async () => {
    if (!followUpDays) { alert('Please enter follow-up days.'); return; }
    setSavingFollowUp(true);
    try {
      await api.post(`/doctors/me/appointments/${followUp.id}/followup`, {
        follow_up_days: parseInt(followUpDays),
        notes: followUpNotes.trim() || undefined,
      });
      alert(`Follow-up set for ${followUpDays} days. Patient will be reminded.`);
      setFollowUp(null); setFollowUpDays('7'); setFollowUpNotes('');
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to set follow-up.');
    } finally { setSavingFollowUp(false); }
  };

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['doctor-appointments'],
    queryFn: async () => {
      const { data } = await api.get('/doctors/me/appointments');
      return data.data as any[] || [];
    },
  });

  const all      = data || [];
  const upcoming = all.filter((a: any) => ['booked','confirmed','ongoing'].includes(a.status));
  const past     = all.filter((a: any) => ['completed','cancelled','no_show'].includes(a.status));
  const list     = tab === 'upcoming' ? upcoming : past;

  const handleConfirm = async (appt: any) => {
    try {
      await api.patch(`/doctors/me/appointments/${appt.id}/confirm`);
      await refetch();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Could not confirm.');
    }
  };

  const handleComplete = async (appt: any) => {
    if (!window.confirm(`Mark consultation with ${appt.patient_name} as completed?`)) return;
    try {
      await api.patch(`/appointments/${appt.id}/complete`);
      window.location.reload();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Could not complete.');
    }
  };

  return (
    <>
    {viewingHistory && (
      <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1100, padding:16, overflowY:'auto' }}>
        <div style={{ background:'#fff', borderRadius:'var(--r-xl)', padding:28, maxWidth:560, width:'100%', boxShadow:'var(--shadow-xl)', margin:'auto' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
            <h2 style={{ fontFamily:'var(--font-display)', fontSize:20, fontWeight:700, color:'var(--text-primary)' }}>
              🏥 {viewingHistory.patient_name}'s Medical History
            </h2>
            <button onClick={() => { setViewingHistory(null); setPatientHistory(null); }} style={{ background:'none', border:'none', cursor:'pointer', fontSize:20, color:'var(--text-muted)' }}>✕</button>
          </div>

          {loadingHistory && <div style={{ textAlign:'center', padding:40, color:'var(--text-muted)' }}>Loading...</div>}

          {!loadingHistory && !patientHistory && (
            <div style={{ textAlign:'center', padding:40 }}>
              <div style={{ fontSize:36, marginBottom:10 }}>📋</div>
              <div style={{ fontSize:15, color:'var(--text-muted)' }}>No medical history recorded yet</div>
              <div style={{ fontSize:13, color:'var(--text-muted)', marginTop:4 }}>Patient hasn't filled in their health profile</div>
            </div>
          )}

          {!loadingHistory && patientHistory && (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10 }}>
                {[
                  { label:'Blood group', value: patientHistory.blood_group || '—' },
                  { label:'Height', value: patientHistory.height_cm ? `${patientHistory.height_cm}cm` : '—' },
                  { label:'Weight', value: patientHistory.weight_kg ? `${patientHistory.weight_kg}kg` : '—' },
                  { label:'BMI', value: patientHistory.height_cm && patientHistory.weight_kg ? (patientHistory.weight_kg / Math.pow(patientHistory.height_cm/100, 2)).toFixed(1) : '—' },
                ].map(v => (
                  <div key={v.label} style={{ padding:'10px', background:'var(--bg)', borderRadius:'var(--r-md)', textAlign:'center' }}>
                    <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:3 }}>{v.label}</div>
                    <div style={{ fontSize:15, fontWeight:700, color:'var(--text-primary)' }}>{v.value}</div>
                  </div>
                ))}
              </div>

              {patientHistory.chronic_conditions?.length > 0 && (
                <div>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', marginBottom:8 }}>🏥 Chronic conditions</div>
                  <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                    {(Array.isArray(patientHistory.chronic_conditions) ? patientHistory.chronic_conditions : JSON.parse(patientHistory.chronic_conditions || '[]')).map((c: string) => (
                      <div key={c} style={{ padding:'3px 10px', borderRadius:'var(--r-full)', background:'#FEF2F2', color:'#991B1B', fontSize:12, border:'1px solid #FECACA' }}>{c}</div>
                    ))}
                  </div>
                </div>
              )}

              {patientHistory.allergies?.length > 0 && (
                <div>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', marginBottom:8 }}>⚠️ Allergies</div>
                  <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                    {(Array.isArray(patientHistory.allergies) ? patientHistory.allergies : JSON.parse(patientHistory.allergies || '[]')).map((a: string) => (
                      <div key={a} style={{ padding:'3px 10px', borderRadius:'var(--r-full)', background:'#FFFBEB', color:'#92400E', fontSize:12, border:'1px solid #FDE68A' }}>{a}</div>
                    ))}
                  </div>
                </div>
              )}

              {patientHistory.current_medications && (
                <div>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', marginBottom:4 }}>💊 Current medications</div>
                  <div style={{ fontSize:13, color:'var(--text-secondary)', background:'var(--bg)', padding:'10px 12px', borderRadius:'var(--r-md)' }}>{patientHistory.current_medications}</div>
                </div>
              )}

              {patientHistory.past_surgeries && (
                <div>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', marginBottom:4 }}>🔪 Past surgeries</div>
                  <div style={{ fontSize:13, color:'var(--text-secondary)', background:'var(--bg)', padding:'10px 12px', borderRadius:'var(--r-md)' }}>{patientHistory.past_surgeries}</div>
                </div>
              )}

              {patientHistory.family_history && (
                <div>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', marginBottom:4 }}>👨‍👩‍👧 Family history</div>
                  <div style={{ fontSize:13, color:'var(--text-secondary)', background:'var(--bg)', padding:'10px 12px', borderRadius:'var(--r-md)' }}>{patientHistory.family_history}</div>
                </div>
              )}

              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                <div style={{ padding:'10px 12px', background:'var(--bg)', borderRadius:'var(--r-md)' }}>
                  <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:2 }}>Smoking</div>
                  <div style={{ fontSize:13, fontWeight:600, textTransform:'capitalize' }}>{patientHistory.smoking || '—'}</div>
                </div>
                <div style={{ padding:'10px 12px', background:'var(--bg)', borderRadius:'var(--r-md)' }}>
                  <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:2 }}>Alcohol</div>
                  <div style={{ fontSize:13, fontWeight:600, textTransform:'capitalize' }}>{patientHistory.alcohol || '—'}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    )}
    {viewingPatient && (
      <PatientProfileDoctor
        patientId={viewingPatient.patient_id}
        patientName={viewingPatient.patient_name}
        onClose={() => setViewingPatient(null)}
      />
    )}
    {viewingRecords && (
      <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1100, padding:16, overflowY:'auto' }}>
        <div style={{ background:'#fff', borderRadius:'var(--r-xl)', padding:28, maxWidth:700, width:'100%', boxShadow:'var(--shadow-xl)', margin:'auto', maxHeight:'85vh', overflowY:'auto' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
            <h2 style={{ fontFamily:'var(--font-display)', fontSize:20, fontWeight:700, color:'var(--text-primary)' }}>
              📁 {viewingRecords.patient_name}'s Medical Records
            </h2>
            <button onClick={() => setViewingRecords(null)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:20, color:'var(--text-muted)' }}>✕</button>
          </div>

          {/* Category tabs */}
          <div style={{ display:'flex', gap:8, marginBottom:16 }}>
            {(['diagnostic','pathological'] as const).map(tab => (
              <button key={tab} onClick={() => setRecordsTab(tab)} style={{
                flex:1, padding:'8px', borderRadius:'var(--r-md)', cursor:'pointer',
                border:`1.5px solid ${recordsTab===tab ? (tab==='diagnostic'?'#2563EB':'#7C3AED') : 'var(--border)'}`,
                background: recordsTab===tab ? (tab==='diagnostic'?'#EFF6FF':'#F5F3FF') : '#fff',
                color: recordsTab===tab ? (tab==='diagnostic'?'#2563EB':'#7C3AED') : 'var(--text-secondary)',
                fontSize:13, fontWeight: recordsTab===tab ? 700 : 400,
              }}>
                {tab==='diagnostic' ? '🔬 Diagnostic Reports' : '🧪 Lab Reports'}
              </button>
            ))}
          </div>

          {loadingRecords && <div style={{ textAlign:'center', padding:40, color:'var(--text-muted)' }}>Loading...</div>}

          {!loadingRecords && patientRecords.filter(r => r.category===recordsTab).length === 0 && (
            <div style={{ textAlign:'center', padding:40 }}>
              <div style={{ fontSize:36, marginBottom:10 }}>📂</div>
              <div style={{ fontSize:15, color:'var(--text-muted)' }}>No {recordsTab} reports uploaded yet</div>
            </div>
          )}

          {!loadingRecords && (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {patientRecords.filter(r => r.category===recordsTab).map((r: any) => (
                <div key={r.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 14px', background:'var(--bg)', borderRadius:'var(--r-md)', border:'1px solid var(--border)' }}>
                  <div style={{ fontSize:20 }}>{r.category==='diagnostic'?'🔬':'🧪'}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)' }}>{r.test_name}</div>
                    <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:2 }}>
                      {r.file_name} {r.report_date ? '• ' + new Date(r.report_date).toLocaleDateString('en-IN') : ''}
                    </div>
                  </div>
                  <button onClick={() => viewRecord(r)} style={{ padding:'6px 14px', borderRadius:'var(--r-md)', border:'1px solid var(--primary)', background:'var(--primary-light)', color:'var(--primary)', fontSize:12, fontWeight:600, cursor:'pointer' }}>
                    👁️ View
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )}
    {followUp && (
      <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1100, padding:16 }}>
        <div style={{ background:'#fff', borderRadius:'var(--r-xl)', padding:28, maxWidth:420, width:'100%', boxShadow:'var(--shadow-xl)' }}>
          <h2 style={{ fontFamily:'var(--font-display)', fontSize:20, fontWeight:700, color:'var(--text-primary)', marginBottom:4 }}>Set follow-up period</h2>
          <p style={{ fontSize:13, color:'var(--text-secondary)', marginBottom:20 }}>for {followUp.patient_name}</p>
          <div style={{ marginBottom:14 }}>
            <label style={{ display:'block', fontSize:13, fontWeight:500, color:'var(--text-primary)', marginBottom:5 }}>Follow-up in how many days?</label>
            <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:8 }}>
              {['3','7','14','30'].map(d => (
                <div key={d} onClick={() => setFollowUpDays(d)} style={{ padding:'6px 16px', borderRadius:'var(--r-full)', cursor:'pointer', border:`1.5px solid ${followUpDays===d ? 'var(--primary)' : 'var(--border)'}`, background: followUpDays===d ? 'var(--primary)' : '#fff', color: followUpDays===d ? '#fff' : 'var(--text-secondary)', fontSize:13, fontWeight: followUpDays===d ? 600 : 400 }}>
                  {d} days
                </div>
              ))}
              <input type="number" value={followUpDays} onChange={e => setFollowUpDays(e.target.value)} placeholder="Custom" style={{ width:80, padding:'6px 10px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border)', fontSize:13, outline:'none' }}/>
            </div>
          </div>
          <div style={{ marginBottom:18 }}>
            <label style={{ display:'block', fontSize:13, fontWeight:500, color:'var(--text-primary)', marginBottom:5 }}>Instructions for patient (optional)</label>
            <textarea value={followUpNotes} onChange={e => setFollowUpNotes(e.target.value)} rows={3} placeholder="e.g. Take medication and come back for review..." style={{ width:'100%', padding:'9px 12px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border)', fontSize:13, outline:'none', resize:'vertical' as any, fontFamily:'var(--font-body)', boxSizing:'border-box' as any }}/>
          </div>
          <div style={{ display:'flex', gap:10 }}>
            <button onClick={() => { setFollowUp(null); setFollowUpDays('7'); setFollowUpNotes(''); }} style={{ padding:'10px 18px', borderRadius:'var(--r-md)', border:'1px solid var(--border)', background:'#fff', fontSize:14, cursor:'pointer', color:'var(--text-secondary)' }}>Cancel</button>
            <button onClick={handleFollowUp} disabled={savingFollowUp} style={{ flex:1, padding:'10px', borderRadius:'var(--r-md)', border:'none', background: savingFollowUp ? 'var(--border)' : 'var(--primary)', color: savingFollowUp ? 'var(--text-muted)' : '#fff', fontSize:14, fontWeight:600, cursor: savingFollowUp ? 'not-allowed' : 'pointer' }}>
              {savingFollowUp ? 'Saving...' : '📅 Set follow-up'}
            </button>
          </div>
        </div>
      </div>
    )}

    <div className="dap-page">
      <style>{`
        .dap-page{--dd-ink:#111a3a;--dd-muted:#727b9a;--dd-line:#e7e9f5;--dd-violet:#7657ee;--dd-blue:#4168ed;--dd-lav:#f1efff;color:var(--dd-ink);font-family:Inter,ui-sans-serif,system-ui,-apple-system,sans-serif;max-width:1180px;margin:0 auto;padding:28px 26px 48px}
        .dap-page *{box-sizing:border-box}
        .dap-hero{position:relative;overflow:hidden;border-radius:24px;padding:27px 30px;color:#fff;background:linear-gradient(112deg,#111936 0%,#25265d 54%,#5943bd 100%);box-shadow:0 18px 42px rgba(43,43,112,.18);margin-bottom:23px}
        .dap-hero:after{content:"";position:absolute;width:260px;height:260px;border:1px solid rgba(255,255,255,.13);border-radius:50%;right:7%;top:-150px;box-shadow:0 0 0 28px rgba(255,255,255,.035),0 0 0 58px rgba(255,255,255,.025)}
        .dap-kicker{font-size:11px;letter-spacing:1.7px;text-transform:uppercase;color:#c9c7ff;font-weight:800;margin-bottom:9px}
        .dap-hero h1{font-size:27px;line-height:1.2;margin:0 0 8px;font-weight:800;letter-spacing:-.5px;color:#fff}
        .dap-hero p{font-size:13px;color:#d7d9f5;margin:0;max-width:560px;line-height:1.6}
        .dap-hero-row{display:flex;justify-content:space-between;align-items:center;gap:18px;position:relative;z-index:1}
        .dap-hero-icon{width:58px;height:58px;border-radius:18px;background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.2);display:grid;place-items:center;font-size:27px;flex-shrink:0}
        .dap-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px;margin:0 0 23px}
        .dap-stat{background:#fff;border:1px solid var(--dd-line);border-radius:17px;padding:16px 18px;display:flex;align-items:center;gap:13px;box-shadow:0 5px 16px rgba(31,42,88,.035)}
        .dap-stat-icon{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;font-size:19px;background:#efedff}
        .dap-stat:nth-child(2) .dap-stat-icon{background:#eaf1ff}.dap-stat:nth-child(3) .dap-stat-icon{background:#e8f8f4}
        .dap-stat strong{display:block;font-size:23px;line-height:1.1;font-weight:800;color:#172044}
        .dap-stat span{display:block;font-size:11px;color:var(--dd-muted);margin-top:4px;font-weight:600}
        .dap-toolbar{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:0 0 17px}
        .dap-tabs{display:inline-flex;gap:5px;padding:5px;background:#f0eff9;border:1px solid #e9e7f5;border-radius:14px}
        .dap-tab{border:0;background:transparent;color:#737b99;padding:10px 18px;border-radius:10px;font-size:12px;font-weight:750;cursor:pointer;transition:.18s}
        .dap-tab.active{background:#fff;color:#4e43b8;box-shadow:0 3px 10px rgba(43,42,92,.09)}
        .dap-count{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:20px;padding:0 6px;margin-left:6px;border-radius:7px;background:#eeecff;color:#5b4bc7;font-size:10px}
        .dap-section-label{font-size:11px;text-transform:uppercase;letter-spacing:1.2px;color:#8990aa;font-weight:800;margin:0 0 12px}
        .dap-list{display:flex;flex-direction:column;gap:12px}
        .dap-card{background:#fff;border:1px solid var(--dd-line);border-radius:18px;overflow:hidden;box-shadow:0 6px 18px rgba(32,43,88,.045);transition:transform .18s,box-shadow .18s}
        .dap-card:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(32,43,88,.09)}
        .dap-card-main{display:flex;gap:17px;padding:18px 19px 15px}
        .dap-datebox{width:62px;min-width:62px;align-self:flex-start;border-radius:14px;background:linear-gradient(160deg,#f0edff,#e9efff);padding:10px 5px;text-align:center;color:#5144bd}
        .dap-datebox b{display:block;font-size:21px;line-height:1.1;font-weight:850}
        .dap-datebox small{display:block;font-size:10px;font-weight:800;text-transform:uppercase;margin-top:4px;letter-spacing:.6px}
        .dap-card-content{min-width:0;flex:1}
        .dap-card-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:11px}
        .dap-patient{display:flex;align-items:center;gap:11px;min-width:0}
        .dap-avatar{width:43px;height:43px;border-radius:14px;background:linear-gradient(145deg,#dcd7ff,#c9d8ff);color:#3e3a99;display:grid;place-items:center;font-size:13px;font-weight:850;flex-shrink:0}
        .dap-patient-name{font-size:15px;font-weight:800;color:#192143;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .dap-consult{font-size:11px;color:#858ca7;margin-top:4px;text-transform:capitalize}
        .dap-status{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:9px;font-size:10px;font-weight:800;text-transform:capitalize;white-space:nowrap}
        .dap-status:before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
        .dap-meta{display:flex;flex-wrap:wrap;gap:8px 17px;margin:0 0 14px 54px;color:#66708f;font-size:11px;font-weight:650}
        .dap-meta span{display:inline-flex;align-items:center;gap:6px}
        .dap-actions{display:flex;gap:7px;flex-wrap:wrap;padding:12px 18px 14px 96px;background:#fbfbff;border-top:1px solid #f0f0f8}
        .dap-btn{border:1px solid #e2e4f2;border-radius:9px;background:#fff;color:#505a7c;padding:8px 12px;font-size:11.5px;font-weight:750;cursor:pointer;transition:.15s}
        .dap-btn:hover{border-color:#aaa0f5;background:#f6f4ff;color:#5143bb}
        .dap-btn.primary{background:linear-gradient(100deg,#6855df,#4868e9);border-color:transparent;color:#fff;box-shadow:0 4px 10px rgba(93,83,211,.2)}
        .dap-btn.primary:hover{filter:brightness(1.06);color:#fff}
        .dap-btn.green{background:#eaf8f3;border-color:#d5f0e5;color:#16785e}
        .dap-empty{background:#fff;border:1px dashed #d9dced;border-radius:20px;padding:54px 20px;text-align:center}
        .dap-empty-icon{width:60px;height:60px;border-radius:19px;background:#f0eeff;margin:0 auto 14px;display:grid;place-items:center;font-size:27px}
        .dap-empty strong{display:block;font-size:16px;color:#252c51;margin-bottom:6px}
        .dap-empty span{font-size:12px;color:#8990aa}
        .dap-care{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 14px 54px}
        .dap-chip{border:1px solid #e2e4f2;background:#fff;color:#66708f;border-radius:999px;padding:6px 11px;font-size:11px;font-weight:750;cursor:pointer}
        .dap-chip:hover{border-color:#aaa0f5;color:#5143bb}
        .dap-chip.green{border-color:#bfe8d4;background:#effaf4;color:#166534}.dap-chip.red{border-color:#f6c4c4;background:#fef2f2;color:#b91c1c}
        .dap-chip.teal{border-color:#bfe5df;background:#ecfdf5;color:#0a7b6c}.dap-chip.amber{border-color:#f8dca0;background:#fffbeb;color:#92400e}
        @media(max-width:700px){.dap-page{padding:18px 13px 34px}.dap-hero{padding:22px 20px;border-radius:19px}.dap-hero h1{font-size:23px}.dap-stats{gap:8px}.dap-stat{padding:12px 10px;gap:8px}.dap-stat-icon{width:34px;height:34px;font-size:16px}.dap-stat strong{font-size:19px}.dap-stat span{font-size:9px}.dap-card-main{padding:14px 12px;gap:10px}.dap-datebox{width:49px;min-width:49px}.dap-datebox b{font-size:18px}.dap-card-top{flex-wrap:wrap}.dap-meta{margin-left:0;gap:8px 12px}.dap-care{margin-left:0}.dap-actions{padding:11px 12px;gap:6px}.dap-btn{padding:8px 9px}.dap-toolbar{align-items:flex-start;flex-direction:column}}
        @media(max-width:390px){.dap-stats{grid-template-columns:1fr}.dap-stat{padding:10px 13px}.dap-hero-icon{display:none}.dap-patient-name{font-size:13px}}
      `}</style>

      <section className="dap-hero">
        <div className="dap-hero-row">
          <div>
            <div className="dap-kicker">Practitioner workspace</div>
            <h1>Appointments</h1>
            <p>Manage your consultations, connect with patients and keep every care interaction on track.</p>
          </div>
          <div className="dap-hero-icon">▦</div>
        </div>
      </section>

      <section className="dap-stats">
        <div className="dap-stat"><div className="dap-stat-icon">◷</div><div><strong>{upcoming.length}</strong><span>Upcoming appointments</span></div></div>
        <div className="dap-stat"><div className="dap-stat-icon">✓</div><div><strong>{all.filter((a: any) => a.status === 'completed').length}</strong><span>Completed consultations</span></div></div>
        <div className="dap-stat"><div className="dap-stat-icon">▤</div><div><strong>{all.length}</strong><span>Total appointments</span></div></div>
      </section>

      <div className="dap-toolbar">
        <div>
          <div className="dap-section-label">Your schedule</div>
          <div className="dap-tabs">
            {(['upcoming','past'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)} className={`dap-tab ${tab===t?'active':''}`}>
                {t === 'upcoming' ? 'Upcoming' : 'Past'} <span className="dap-count">{t === 'upcoming' ? upcoming.length : past.length}</span>
              </button>
            ))}
          </div>
        </div>
        <div style={{fontSize:11,color:'#858ca7',fontWeight:650}}>{list.length} {tab === 'upcoming' ? 'scheduled' : 'previous'} records</div>
      </div>

      {isLoading ? (
        <div className="dap-empty"><div className="dap-empty-icon">◌</div><strong>Loading appointments</strong><span>Your schedule is being refreshed…</span></div>
      ) : list.length === 0 ? (
        <div className="dap-empty">
          <div className="dap-empty-icon">▦</div>
          <strong>{tab === 'upcoming' ? 'No upcoming appointments' : 'No past appointments yet'}</strong>
          <span>{tab === 'upcoming' ? 'New patient bookings will appear here.' : 'Completed consultations and previous visits will appear here.'}</span>
        </div>
      ) : (
        <div className="dap-list">
          {list.map((item: any) => {
            const ss = STATUS_STYLE[item.status] || STATUS_STYLE.booked;
            const isUpcoming = tab === 'upcoming';
            const date = item.appt_date?.slice(0,10);
            const dateObj = date ? new Date(`${date}T00:00:00`) : null;
            const initials = item.patient_name?.split(' ').map((w: string) => w[0]).slice(0,2).join('') || 'P';
            return (
              <article key={item.id} className="dap-card">
                <div className="dap-card-main">
                  <div className="dap-datebox">
                    <b>{dateObj && !Number.isNaN(dateObj.getTime()) ? dateObj.getDate() : '—'}</b>
                    <small>{dateObj && !Number.isNaN(dateObj.getTime()) ? dateObj.toLocaleDateString('en-IN',{month:'short'}) : 'Date'}</small>
                  </div>
                  <div className="dap-card-content">
                    <div className="dap-card-top">
                      <div className="dap-patient">
                        <div className="dap-avatar">{initials}</div>
                        <div style={{minWidth:0}}>
                          <div className="dap-patient-name">{item.patient_name || 'Patient'}</div>
                          <div className="dap-consult">{item.consult_type} consultation</div>
                        </div>
                      </div>
                      <span className="dap-status" style={{background:ss.bg,color:ss.color}}>{item.status?.replace('_',' ')}</span>
                    </div>
                    <div className="dap-meta">
                      <span>◷ {item.appt_time?.slice(0,5) || 'Time not set'}</span>
                      <span>{item.consult_type === 'video' ? '▣ Video consultation' : item.consult_type === 'phone' ? '☎ Phone consultation' : item.consult_type === 'chat' ? '▤ Chat consultation' : '＋ In-person consultation'}</span>
                    </div>
                    {onCare && (
                      <div className="dap-care">
                        <button onClick={() => onCare(item.id, 'summary')} className={`dap-chip ${item.assessment_urgent ? 'red' : item.has_assessment ? 'green' : ''}`}>
                          {item.assessment_urgent ? '⚠ Warning signs reported' : item.has_assessment ? '📝 Pre-consultation form' : '📝 No pre-consultation form yet'}
                        </button>
                        {['confirmed', 'ongoing', 'completed'].includes(item.status) && (
                          <button onClick={() => onCare(item.id, 'plan')} className={`dap-chip ${item.has_care_plan ? 'teal' : 'amber'}`}>
                            {item.has_care_plan ? '❤ Care plan sent' : '❤ Write care plan'}
                          </button>
                        )}
                        <button onClick={() => onCare(item.id, 'timeline')} className="dap-chip">🕘 History</button>
                      </div>
                    )}
                  </div>
                </div>
                {isUpcoming && (
                  <div className="dap-actions">
                    {item.status === 'booked' && <button className="dap-btn primary" onClick={() => handleConfirm(item)}>✓ Confirm appointment</button>}
                    {onChat && <button className="dap-btn" onClick={() => onChat(item.id,item.patient_name)}>▤ Chat</button>}
                    {onVideo && <button className="dap-btn primary" onClick={() => onVideo(item.id,item.patient_name)}>▣ Start video</button>}
                    <button className="dap-btn" onClick={() => setViewingPatient(item)}>Patient profile</button>
                    {onEmr && ['confirmed','ongoing','completed'].includes(item.status) && <button className="dap-btn" onClick={() => onEmr(item.id)}>Consultation record</button>}
                    {onWritePrescription && ['confirmed','completed'].includes(item.status) && <button className="dap-btn green" onClick={() => onWritePrescription(item.id,item.patient_name)}>＋ Prescription</button>}
                    {item.status === 'completed' && <button className="dap-btn" onClick={() => {setFollowUp(item);setFollowUpDays('7');setFollowUpNotes('');}}>Set follow-up</button>}
                    {item.status === 'confirmed' && <button className="dap-btn green" onClick={() => handleComplete(item)}>✓ Mark complete</button>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
    </>
  );
}
