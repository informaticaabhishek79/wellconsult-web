import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { X, ClipboardList, FileText, Pill, Droplet, Ruler, Scale, Gauge, Activity, AlertTriangle, Scissors, Users, Leaf, PhoneCall, ScanLine, FlaskConical, Eye, Lock, CalendarDays, FolderOpen } from 'lucide-react';
import StockPhoto, { PEXELS } from '../components/StockPhoto';

export default function PatientProfileDoctor({ patientId, patientName, onClose, onViewRecord }: {
  patientId: string;
  patientName?: string;
  onClose: () => void;
  onViewRecord?: (record: any) => void;
}) {
  const [tab, setTab] = useState<'overview'|'records'|'prescriptions'|'appointments'>('overview');

  const { data: history, isLoading: loadingHistory } = useQuery({
    queryKey: ['patient-history-doctor', patientId],
    queryFn: async () => {
      const { data } = await api.get(`/patients/${patientId}/history`);
      return data.data;
    },
  });

  const { data: records, isLoading: loadingRecords } = useQuery({
    queryKey: ['patient-records-doctor', patientId],
    queryFn: async () => {
      const { data } = await api.get(`/patients/me/records/patient/${patientId}`);
      return data.data as any[] || [];
    },
  });

  const { data: prescriptions } = useQuery({
    queryKey: ['patient-prescriptions-doctor', patientId],
    queryFn: async () => {
      const { data } = await api.get(`/prescriptions?patient_id=${patientId}`);
      return data.data as any[] || [];
    },
  });

  const viewRecord = async (record: any) => {
    try {
      const { data } = await api.get(`/patients/me/records/${record.id}/view`);
      window.open(data.data.url, '_blank');
    } catch { alert('Could not load document.'); }
  };

  const bmi = history?.height_cm && history?.weight_kg
    ? (history.weight_kg / Math.pow(history.height_cm / 100, 2)).toFixed(1)
    : null;

  const bmiCategory = bmi
    ? parseFloat(bmi) < 18.5 ? { label:'Underweight', color:'#3B82F6' }
      : parseFloat(bmi) < 25 ? { label:'Normal', color:'#16A34A' }
      : parseFloat(bmi) < 30 ? { label:'Overweight', color:'#F59E0B' }
      : { label:'Obese', color:'#EF4444' }
    : null;

  const diagnosticRecords = (records || []).filter((r: any) => r.category === 'diagnostic');
  const labRecords = (records || []).filter((r: any) => r.category === 'pathological');

  const TABS = [
    { id:'overview', label:'Overview', Icon: ClipboardList, count: null },
    { id:'records', label:'Reports', Icon: FileText, count: (records||[]).length },
    { id:'prescriptions', label:'Prescriptions', Icon: Pill, count: (prescriptions||[]).length },
  ];
  const list = (v: any) => (Array.isArray(v) ? v : JSON.parse(v || '[]'));
  const initials = patientName?.split(' ').map(w => w[0]).slice(0,2).join('') || 'P';

  const RecordRow = ({ r, kind }: { r: any; kind: 'diag' | 'lab' }) => (
    <div className={`pd-file ${kind}`}>
      <span>{kind === 'diag' ? <ScanLine size={17} /> : <FlaskConical size={17} />}</span>
      <div><b>{r.test_name}</b><small>{r.file_name}{r.report_date ? ' · ' + new Date(r.report_date).toLocaleDateString('en-IN') : ''}</small></div>
      <button onClick={() => viewRecord(r)}><Eye size={14} /> View</button>
    </div>
  );

  return (
    <div className="pd-overlay">
      <style>{CSS}</style>
      <div className="pd-modal">
        {/* Header */}
        <div className="pd-head">
          <StockPhoto src={PEXELS.records} w={1000} alt="Doctor reviewing health records" className="pd-head-photo" position="center 35%" />
          <div className="pd-head-row">
            <div className="pd-ava">{initials}</div>
            <div className="pd-who">
              <h2>{patientName || 'Patient'}</h2>
              <p><Lock size={12} /> Complete patient profile — confidential</p>
            </div>
            <button className="pd-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
          </div>
        </div>

        {/* Tabs */}
        <div className="pd-tabs">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id as any)} className={tab === t.id ? 'on' : ''}>
              <t.Icon size={15} /> {t.label}{t.count !== null && <em>{t.count}</em>}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="pd-body">

          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div>
              {loadingHistory && <div className="pd-loading">Loading...</div>}
              {!loadingHistory && !history && (
                <div className="pd-empty"><span><ClipboardList size={24} /></span><b>No medical history yet</b><small>Patient hasn't filled medical history yet</small></div>
              )}
              {!loadingHistory && history && (
                <div className="pd-stack">
                  {/* Vitals */}
                  <div className="pd-vitals">
                    {[
                      { label:'Blood Group', value: history.blood_group || '—', Icon: Droplet, t:['#FEF2F2','#DC2626'] },
                      { label:'Height', value: history.height_cm ? `${history.height_cm} cm` : '—', Icon: Ruler, t:['#EEF2FF','#4F46E5'] },
                      { label:'Weight', value: history.weight_kg ? `${history.weight_kg} kg` : '—', Icon: Scale, t:['#ECFDF5','#059669'] },
                      { label:'BMI', value: bmi ? `${bmi}` : '—', Icon: Gauge, t:['#FFF7E6','#D97706'], sub: bmiCategory?.label, color: bmiCategory?.color },
                    ].map(v => (
                      <div key={v.label}>
                        <span style={{ background: v.t[0], color: v.t[1] }}><v.Icon size={18} /></span>
                        <small>{v.label}</small>
                        <b style={{ color: (v as any).color || '#1B1446' }}>{v.value}</b>
                        {(v as any).sub && <em style={{ color: (v as any).color, background: `${(v as any).color}14` }}>{(v as any).sub}</em>}
                      </div>
                    ))}
                  </div>

                  {/* Conditions + allergies */}
                  {(history.chronic_conditions?.length > 0 || history.allergies?.length > 0) && (
                    <div className="pd-two">
                      {history.chronic_conditions?.length > 0 && (
                        <div className="pd-alert red">
                          <div className="pd-alert-h"><Activity size={16} /> Chronic Conditions</div>
                          <div className="pd-tags">{list(history.chronic_conditions).map((c: string) => <span key={c}>{c}</span>)}</div>
                        </div>
                      )}
                      {history.allergies?.length > 0 && (
                        <div className="pd-alert amber">
                          <div className="pd-alert-h"><AlertTriangle size={16} /> Allergies</div>
                          <div className="pd-tags">{list(history.allergies).map((a: string) => <span key={a}>{a}</span>)}</div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Medical details */}
                  <div className="pd-details">
                    {[
                      { label:'Current Medications', value: history.current_medications, Icon: Pill },
                      { label:'Past Surgeries', value: history.past_surgeries, Icon: Scissors },
                      { label:'Family History', value: history.family_history, Icon: Users },
                      { label:'Lifestyle', value: `Smoking: ${history.smoking || '—'} · Alcohol: ${history.alcohol || '—'}`, Icon: Leaf },
                    ].map(item => item.value && (
                      <div key={item.label}>
                        <small><item.Icon size={14} /> {item.label}</small>
                        <p>{item.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Emergency contact */}
                  {(history.emergency_contact_name || history.emergency_contact_phone) && (
                    <div className="pd-sos">
                      <span><PhoneCall size={17} /></span>
                      <div><small>Emergency Contact</small><b>{history.emergency_contact_name} — {history.emergency_contact_phone}</b></div>
                      {history.emergency_contact_phone && <a href={`tel:${history.emergency_contact_phone}`}>Call</a>}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* RECORDS TAB */}
          {tab === 'records' && (
            <div>
              {loadingRecords && <div className="pd-loading">Loading...</div>}
              {!loadingRecords && records?.length === 0 && (
                <div className="pd-empty"><span><FolderOpen size={24} /></span><b>No reports yet</b><small>No reports uploaded yet</small></div>
              )}
              {!loadingRecords && records && records.length > 0 && (
                <div className="pd-stack">
                  {diagnosticRecords.length > 0 && (
                    <div>
                      <div className="pd-sec diag"><ScanLine size={15} /> Diagnostic / Imaging Reports <em>{diagnosticRecords.length}</em></div>
                      <div className="pd-files">{diagnosticRecords.map((r: any) => <RecordRow key={r.id} r={r} kind="diag" />)}</div>
                    </div>
                  )}
                  {labRecords.length > 0 && (
                    <div>
                      <div className="pd-sec lab"><FlaskConical size={15} /> Lab / Pathology Reports <em>{labRecords.length}</em></div>
                      <div className="pd-files">{labRecords.map((r: any) => <RecordRow key={r.id} r={r} kind="lab" />)}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* PRESCRIPTIONS TAB */}
          {tab === 'prescriptions' && (
            <div>
              {!prescriptions?.length ? (
                <div className="pd-empty"><span><Pill size={24} /></span><b>No prescriptions yet</b><small>Prescriptions for this patient will appear here.</small></div>
              ) : (
                <div className="pd-stack">
                  {prescriptions.map((rx: any) => (
                    <div key={rx.id} className="pd-rx">
                      <div className="pd-rx-h">
                        <b><span><Pill size={15} /></span>{rx.medical_system} prescription</b>
                        <small><CalendarDays size={12} /> {new Date(rx.issued_at).toLocaleDateString('en-IN')}</small>
                      </div>
                      <div className="pd-rx-items">
                        {rx.items?.map((item: any, i: number) => (
                          <div key={i}><b>{item.medicine_name}</b><span>{item.dosage}, {item.frequency}, {item.duration_days} days</span></div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,sans-serif';
const CSS = `
.pd-overlay{position:fixed;inset:0;background:rgba(27,20,70,.55);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;z-index:1100;padding:16px;font-family:${F};color:#1B1446}
.pd-overlay *{box-sizing:border-box}
.pd-modal{background:#fff;border-radius:26px;width:100%;max-width:820px;max-height:92vh;display:flex;flex-direction:column;box-shadow:0 30px 80px rgba(20,14,70,.35);overflow:hidden}
.pd-head{position:relative;flex-shrink:0}
.pd-head-photo{position:absolute!important;inset:0}
.pd-head:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(91,33,182,.95) 0%,rgba(79,70,229,.82) 55%,rgba(79,70,229,.35) 100%)}
.pd-head-row{position:relative;z-index:2;display:flex;align-items:center;gap:14px;padding:26px 24px 22px}
.pd-ava{width:60px;height:60px;border-radius:19px;background:#fff;color:#5B21B6;display:grid;place-items:center;font-size:21px;font-weight:850;flex-shrink:0;box-shadow:0 10px 24px rgba(20,14,70,.25)}
.pd-who{flex:1;min-width:0;color:#fff}
.pd-who h2{font-size:22px;font-weight:850;margin:0;color:#fff;letter-spacing:-.4px;font-family:${F};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pd-who p{display:flex;align-items:center;gap:5px;font-size:12.5px;color:#DDD6FE;margin:3px 0 0}
.pd-x{width:38px;height:38px;border-radius:12px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.15);color:#fff;display:grid;place-items:center;cursor:pointer;flex-shrink:0}
.pd-x:hover{background:rgba(255,255,255,.25)}
.pd-tabs{display:flex;gap:6px;padding:10px 16px;border-bottom:1px solid #F0ECFA;flex-shrink:0;background:#FCFBFF;overflow-x:auto}
.pd-tabs button{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 12px;border:0;border-radius:12px;background:transparent;color:#6B6890;font:700 13.5px ${F};cursor:pointer;white-space:nowrap}
.pd-tabs button:hover{background:#F5F1FF;color:#5B21B6}
.pd-tabs button.on{background:#fff;color:#5B21B6;box-shadow:0 4px 14px rgba(40,30,110,.1);outline:1px solid #E4DAFE}
.pd-tabs em{font-style:normal;font-size:11px;font-weight:800;background:#F3EEFF;color:#6D28D9;padding:2px 7px;border-radius:999px}
.pd-tabs button.on em{background:#7C3AED;color:#fff}
.pd-body{flex:1;overflow-y:auto;padding:20px 22px 24px}
.pd-loading{text-align:center;padding:40px;color:#8A87A8}
.pd-empty{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:36px 12px}
.pd-empty>span{width:54px;height:54px;border-radius:17px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:4px}
.pd-empty b{font-size:15.5px}.pd-empty small{font-size:13px;color:#8A87A8}
.pd-stack{display:flex;flex-direction:column;gap:14px}
.pd-vitals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.pd-vitals>div{padding:13px;border-radius:16px;border:1px solid #F0ECFA;background:#FCFBFF}
.pd-vitals span{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;margin-bottom:8px}
.pd-vitals small{display:block;font-size:11.5px;color:#8A87A8}
.pd-vitals b{display:block;font-size:18px;letter-spacing:-.3px}
.pd-vitals em{display:inline-block;font-style:normal;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:999px;margin-top:3px}
.pd-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pd-two>div:only-child{grid-column:1/-1}
.pd-alert{padding:13px 14px;border-radius:16px}
.pd-alert.red{background:#FEF2F2;border:1px solid #FECACA;color:#991B1B}
.pd-alert.amber{background:#FFFBEB;border:1px solid #FDE68A;color:#92400E}
.pd-alert-h{display:flex;align-items:center;gap:7px;font-size:13.5px;font-weight:800;margin-bottom:9px}
.pd-tags{display:flex;flex-wrap:wrap;gap:6px}
.pd-tags span{padding:4px 11px;border-radius:999px;background:#fff;font-size:12.5px;font-weight:700;border:1px solid currentColor;border-color:color-mix(in srgb,currentColor 25%,white)}
.pd-details{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pd-details>div{padding:12px 14px;border-radius:16px;background:#FAF8FF;border:1px solid #EEE9FF}
.pd-details small{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#7C3AED}
.pd-details p{margin:5px 0 0;font-size:13.5px;line-height:1.5;color:#1B1446;white-space:pre-wrap;text-transform:none}
.pd-sos{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:#EEF2FF;border:1px solid #C7D2FE}
.pd-sos>span{width:38px;height:38px;border-radius:12px;background:#4F46E5;color:#fff;display:grid;place-items:center;flex-shrink:0}
.pd-sos>div{flex:1;min-width:0}
.pd-sos small{display:block;font-size:11.5px;color:#4338CA;font-weight:700}
.pd-sos b{display:block;font-size:14px;color:#1E1B4B}
.pd-sos a{font-size:13px;font-weight:800;color:#4F46E5;background:#fff;border:1px solid #C7D2FE;padding:7px 13px;border-radius:10px;text-decoration:none}
.pd-sec{display:flex;align-items:center;gap:7px;font-size:13.5px;font-weight:800;margin-bottom:9px}
.pd-sec.diag{color:#2563EB}.pd-sec.lab{color:#7C3AED}
.pd-sec em{font-style:normal;font-size:11px;background:currentColor;padding:2px 8px;border-radius:999px}
.pd-sec em{color:#fff;background:#7C3AED}.pd-sec.diag em{background:#2563EB}
.pd-files{display:flex;flex-direction:column;gap:7px}
.pd-file{display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:14px;border:1px solid #F0ECFA;background:#FCFBFF}
.pd-file>span{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;flex-shrink:0}
.pd-file.diag>span{background:#EFF6FF;color:#2563EB}.pd-file.lab>span{background:#F5F3FF;color:#7C3AED}
.pd-file>div{flex:1;min-width:0}
.pd-file b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pd-file small{display:block;font-size:11.5px;color:#8A87A8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pd-file button{display:inline-flex;align-items:center;gap:5px;font:800 12px ${F};padding:7px 12px;border-radius:10px;cursor:pointer;flex-shrink:0}
.pd-file.diag button{border:1px solid #BFDBFE;background:#EFF6FF;color:#1D4ED8}
.pd-file.lab button{border:1px solid #DDD6FE;background:#F5F3FF;color:#6D28D9}
.pd-rx{border:1px solid #ECE8F7;border-radius:18px;overflow:hidden}
.pd-rx-h{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 14px;background:#FAF8FF;border-bottom:1px solid #F0ECFA}
.pd-rx-h b{display:flex;align-items:center;gap:8px;font-size:14px;text-transform:capitalize}
.pd-rx-h b span{width:28px;height:28px;border-radius:9px;background:#EDE8FF;color:#6D28D9;display:grid;place-items:center}
.pd-rx-h small{display:flex;align-items:center;gap:4px;font-size:12px;color:#8A87A8;flex-shrink:0}
.pd-rx-items>div{display:flex;justify-content:space-between;gap:12px;padding:10px 14px;border-top:1px solid #F5F2FC;font-size:13px}
.pd-rx-items>div:first-child{border-top:0}
.pd-rx-items b{color:#1B1446}.pd-rx-items span{color:#6B6890;text-align:right}
@media(max-width:640px){.pd-overlay{padding:8px}.pd-modal{max-height:96vh;border-radius:20px}.pd-head-row{padding:20px 16px 18px}.pd-ava{width:48px;height:48px;font-size:17px;border-radius:15px}.pd-who h2{font-size:18px}.pd-tabs{padding:8px 10px}.pd-tabs button{padding:9px 8px;font-size:12.5px}.pd-body{padding:16px 14px 20px}.pd-vitals{grid-template-columns:1fr 1fr}.pd-two,.pd-details{grid-template-columns:1fr}.pd-rx-items>div{flex-direction:column;gap:2px}.pd-rx-items span{text-align:left}}
`;
