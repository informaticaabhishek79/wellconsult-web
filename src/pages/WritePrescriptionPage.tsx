import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { ArrowLeft, Plus, Trash2, Pill, AlertTriangle, ShieldCheck, CheckCircle2, User, Stethoscope, FileText, Send, ClipboardList } from 'lucide-react';
import StockPhoto, { PEXELS } from '../components/StockPhoto';

interface PrescriptionItem {
  medicine_name: string;
  dosage: string;
  frequency: string;
  duration_days: string;
  instructions: string;
}

const FREQUENCIES = ['Once daily', 'Twice daily', 'Three times daily', 'Four times daily', 'Every 6 hours', 'Every 8 hours', 'As needed', 'At bedtime', 'Before meals', 'After meals'];

const BLANK_ITEM: PrescriptionItem = { medicine_name: '', dosage: '', frequency: '', duration_days: '', instructions: '' };

export default function WritePrescriptionPage({ appointmentId, patientName, onDone }: {
  appointmentId?: string;
  patientName?: string;
  onDone: () => void;
}) {
  const [items, setItems] = useState<PrescriptionItem[]>([{ ...BLANK_ITEM }]);
  const [medSystem, setMedSystem] = useState('allopathy');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [allergyWarnings, setAllergyWarnings] = useState<{ medicine: string; allergy: string; reason: string }[]>([]);
  const [overrideReason, setOverrideReason] = useState('');
  const { data: ctx, isLoading: ctxLoading, isError: ctxError } = useQuery({
    queryKey: ['rx-ctx', appointmentId],
    queryFn: async () => (await api.get(`/clinical/appointments/${appointmentId}`)).data.data,
    retry: false,
  });

  const addItem = () => setItems(prev => [...prev, { ...BLANK_ITEM }]);
  const removeItem = (i: number) => setItems(prev => prev.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: keyof PrescriptionItem, value: string) => {
    setItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: value } : item));
  };

  const handleSave = async (override = false) => {
    const validItems = items.filter(item => item.medicine_name.trim());
    if (!validItems.length) { alert('Please add at least one medicine.'); return; }

    setSaving(true);
    try {
      await api.post('/prescriptions', {
        appointment_id: appointmentId,
        medical_system: medSystem,
        ...(override ? { allergy_acknowledged: true, allergy_override_reason: overrideReason.trim() } : {}),
        notes: notes.trim() || undefined,
        items: validItems.map(item => ({
          medicine_name: item.medicine_name.trim(),
          dosage: item.dosage.trim() || undefined,
          frequency: item.frequency || undefined,
          duration_days: item.duration_days ? parseInt(item.duration_days) : undefined,
          instructions: item.instructions.trim() || undefined,
        })),
      });

      setSuccess(true);
      setTimeout(() => { setSuccess(false); onDone(); }, 2000);
    } catch (err: any) {
      const e = err.response?.data?.error;
      if (e?.code === 'ALLERGY_WARNING' || e?.code === 'REASON_REQUIRED') { setAllergyWarnings(e.details?.warnings || []); if (e.code === 'REASON_REQUIRED') alert(e.message); return; }
      alert(e?.message || 'Failed to save prescription.');
    } finally {
      setSaving(false);
    }
  };

  const SYSTEMS = ['allopathy','homeopathy','ayurveda','yoga','naturopathy','unani'];
  const filledItems = items.filter(it => it.medicine_name.trim());
  const hasAllergy = !!ctx?.allergies?.length;

  if (success) {
    return (
      <div className="wp-page">
        <style>{CSS}</style>
        <div className="wp-success">
          <span><CheckCircle2 size={40} /></span>
          <h2>Prescription Saved!</h2>
          <p>The patient can view it in Prescriptions, and dose reminders are set up in their Medicines page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="wp-page">
      <style>{CSS}</style>

      <section className="wp-hero">
        <div className="wp-hero-text">
          <button className="wp-back" onClick={onDone}><ArrowLeft size={15} /> Back</button>
          <span className="wp-eyebrow"><ClipboardList size={13} /> Clinical workspace · Prescriptions</span>
          <h1>Write prescription</h1>
          <p>Create a clear, patient-ready treatment plan.</p>
          {patientName && <div className="wp-for"><User size={15} /> for <b>{patientName}</b></div>}
        </div>
        <StockPhoto src={PEXELS.rxDoctor} w={1000} alt="Doctor explaining medication to a patient" className="wp-hero-photo" position="center 30%">
          <div className="wp-photo-chip"><Send size={14} /> Goes straight to the patient's app</div>
        </StockPhoto>
      </section>

      <div className={`wp-safety ${hasAllergy || (appointmentId && ctxError) ? 'bad' : 'ok'}`}>
        <span>{hasAllergy || (appointmentId && ctxError) ? <AlertTriangle size={18} /> : <ShieldCheck size={18} />}</span>
        <div>
          {appointmentId && ctxLoading ? <>Checking this patient's recorded allergies…</>
            : appointmentId && ctxError ? <><b>Couldn't load this patient's allergies.</b> Ask the patient about allergies before prescribing.</>
            : hasAllergy ? <><b>Recorded allergies:</b> {ctx.allergies.join(', ')}</> : <>No allergies recorded for this patient. Confirm with them before prescribing.</>}
          {ctx?.assessment?.current_medicines && <div className="wp-taking"><b>Currently taking:</b> {ctx.assessment.current_medicines}</div>}
        </div>
      </div>

      <div className="wp-grid">
        <div className="wp-form">
          {/* Medical system */}
          <section className="wp-card">
            <div className="wp-kicker">Step 1</div>
            <h2>Medical system</h2>
            <div className="wp-systems">
              {SYSTEMS.map(sys => (
                <button type="button" key={sys} onClick={() => setMedSystem(sys)} className={medSystem === sys ? 'on' : ''}>{sys}</button>
              ))}
            </div>
          </section>

          {/* Medicine items */}
          <section className="wp-card">
            <div className="wp-card-head">
              <div><div className="wp-kicker">Step 2</div><h2>Medicines</h2></div>
              <button className="wp-btn-soft" onClick={addItem}><Plus size={15} /> Add medicine</button>
            </div>

            <div className="wp-items">
              {items.map((item, i) => (
                <div key={i} className="wp-item">
                  <div className="wp-item-head">
                    <span><i>{i+1}</i> Medicine {i+1}</span>
                    {items.length > 1 && (
                      <button onClick={() => removeItem(i)} aria-label="Remove medicine"><Trash2 size={15} /></button>
                    )}
                  </div>
                  <div className="wp-fields">
                    <label className="name">Medicine name *
                      <input placeholder="e.g. Paracetamol 500mg" value={item.medicine_name} onChange={e => updateItem(i, 'medicine_name', e.target.value)} />
                    </label>
                    <label>Dosage
                      <input placeholder="e.g. 500mg" value={item.dosage} onChange={e => updateItem(i, 'dosage', e.target.value)} />
                    </label>
                    <label>Frequency
                      <select value={item.frequency} onChange={e => updateItem(i, 'frequency', e.target.value)}>
                        <option value="">Select</option>
                        {FREQUENCIES.map(f => <option key={f} value={f}>{f}</option>)}
                      </select>
                    </label>
                    <label>Duration (days)
                      <input type="number" placeholder="e.g. 7" value={item.duration_days} onChange={e => updateItem(i, 'duration_days', e.target.value)} />
                    </label>
                    <label className="full">Instructions
                      <input placeholder="e.g. Take after meals with water" value={item.instructions} onChange={e => updateItem(i, 'instructions', e.target.value)} />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Notes */}
          <section className="wp-card">
            <div className="wp-kicker">Step 3 · optional</div>
            <h2>Additional notes</h2>
            <textarea className="wp-notes" placeholder="Diet restrictions, lifestyle advice, follow-up instructions..." value={notes} onChange={e => setNotes(e.target.value)} rows={3} />
          </section>

          {allergyWarnings.length > 0 && (
            <section className="wp-allergy">
              <div className="wp-allergy-h"><AlertTriangle size={18} /> Allergy warning: not saved yet</div>
              {allergyWarnings.map((w, i) => <div key={i} className="wp-allergy-li">• {w.reason}</div>)}
              <p>Change the medicine, or give your clinical reason to prescribe anyway (recorded).</p>
              <textarea value={overrideReason} onChange={e => setOverrideReason(e.target.value)} rows={2} placeholder="e.g. Patient reports only mild rash years ago; benefit outweighs risk; advised to stop if rash appears" />
              <button disabled={!overrideReason.trim() || saving} onClick={() => handleSave(true)}>Prescribe anyway</button>
            </section>
          )}

          <div className="wp-actions">
            <button className="wp-btn-ghost" onClick={onDone}>Cancel</button>
            <button className="wp-btn-primary" onClick={() => handleSave(false)} disabled={saving}>
              {saving ? 'Saving...' : <><Pill size={17} /> Issue prescription</>}
            </button>
          </div>
        </div>

        {/* Live preview */}
        <aside className="wp-side">
          <div className="wp-preview">
            <div className="wp-preview-head">
              <div><b><Stethoscope size={15} /> Deemona Doctors</b><small>{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</small></div>
              <span>Rx</span>
            </div>
            <div className="wp-preview-body">
              <div className="wp-preview-meta">
                <div><small>Patient</small><b>{patientName || 'Patient'}</b></div>
                <div><small>System</small><b style={{ textTransform: 'capitalize' }}>{medSystem}</b></div>
              </div>
              <div className="wp-kicker">Live preview</div>
              {filledItems.length === 0 ? (
                <div className="wp-preview-empty"><FileText size={20} /> Medicines you add will appear here.</div>
              ) : (
                <ol className="wp-preview-list">
                  {filledItems.map((it, i) => (
                    <li key={i}><b>{it.medicine_name}</b><small>{[it.dosage, it.frequency, it.duration_days && `${it.duration_days} days`].filter(Boolean).join(' · ') || 'Add dosage & frequency'}</small>{it.instructions && <em>{it.instructions}</em>}</li>
                  ))}
                </ol>
              )}
              {notes.trim() && <div className="wp-preview-notes"><small>Notes</small>{notes}</div>}
            </div>
          </div>
          <div className="wp-tip">
            <ShieldCheck size={17} />
            <span>Every medicine is checked against the patient's recorded allergies before it's saved.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,sans-serif';
const CSS = `
.wp-page{max-width:1160px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:${F}}
.wp-page *{box-sizing:border-box}
.wp-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(250px,.8fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:16px}
.wp-hero-text{padding:24px 30px 28px;min-width:0}
.wp-back{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.14);color:#fff;font:700 13px ${F};padding:8px 13px;border-radius:11px;cursor:pointer;margin-bottom:16px}
.wp-back:hover{background:rgba(255,255,255,.22)}
.wp-eyebrow{display:flex;width:fit-content;align-items:center;gap:7px;font-size:11px;letter-spacing:1.3px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.wp-hero h1{font-size:32px;letter-spacing:-.9px;margin:12px 0 4px;color:#fff;font-weight:850;font-family:${F}}
.wp-hero p{font-size:14.5px;color:#E4DDFF;margin:0}
.wp-for{display:inline-flex;align-items:center;gap:7px;margin-top:14px;background:#fff;color:#4C1D95;font-size:13.5px;padding:8px 13px;border-radius:12px;box-shadow:0 8px 18px rgba(20,14,70,.2)}
.wp-hero-photo{min-height:230px}
.wp-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.wp-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.wp-safety{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:18px;font-size:13.5px;line-height:1.55;margin-bottom:16px}
.wp-safety>span{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;flex-shrink:0}
.wp-safety.bad{background:#FEF2F2;border:1px solid #FCA5A5;color:#991B1B}.wp-safety.bad>span{background:#FEE2E2;color:#DC2626}
.wp-safety.ok{background:#F0FDF4;border:1px solid #BBF7D0;color:#166534}.wp-safety.ok>span{background:#DCFCE7;color:#16A34A}
.wp-safety>div{padding-top:7px}
.wp-taking{color:#4A4870;margin-top:4px}
.wp-grid{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:18px;align-items:start}
.wp-form{display:flex;flex-direction:column;gap:14px;min-width:0}
.wp-card{background:#fff;border:1px solid #ECE8F7;border-radius:22px;padding:20px;box-shadow:0 8px 24px rgba(40,30,110,.05)}
.wp-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.wp-kicker{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.wp-page h2{font-size:17px;margin:3px 0 14px;font-weight:850;color:#1B1446;font-family:${F}}
.wp-systems{display:flex;gap:8px;flex-wrap:wrap}
.wp-systems button{padding:9px 16px;border-radius:999px;border:1.5px solid #E6E1F4;background:#fff;color:#5B5880;font:700 13px ${F};text-transform:capitalize;cursor:pointer}
.wp-systems button:hover{border-color:#C4B5FD}
.wp-systems button.on{background:linear-gradient(120deg,#7C3AED,#4F46E5);border-color:transparent;color:#fff;box-shadow:0 6px 14px rgba(91,59,234,.25)}
.wp-btn-soft{display:inline-flex;align-items:center;gap:6px;border:1px solid #E4DAFE;background:#F3EEFF;color:#5B21B6;font:800 13px ${F};padding:9px 13px;border-radius:11px;cursor:pointer;white-space:nowrap}
.wp-items{display:flex;flex-direction:column;gap:12px}
.wp-item{padding:16px;border-radius:18px;border:1px solid #EEE9FF;background:linear-gradient(135deg,#FCFBFF,#F8F5FF)}
.wp-item-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
.wp-item-head span{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800;color:#6B6890;text-transform:uppercase;letter-spacing:.6px}
.wp-item-head i{font-style:normal;width:24px;height:24px;border-radius:8px;background:#7C3AED;color:#fff;display:grid;place-items:center;font-size:12px}
.wp-item-head button{width:32px;height:32px;border-radius:10px;border:1px solid #FECACA;background:#FEF2F2;color:#DC2626;display:grid;place-items:center;cursor:pointer}
.wp-fields{display:grid;grid-template-columns:2fr 1fr 1.2fr 1fr;gap:10px}
.wp-fields label{display:flex;flex-direction:column;gap:5px;font-size:11.5px;font-weight:700;color:#5B5880;min-width:0}
.wp-fields label.full{grid-column:1/-1}
.wp-page input,.wp-page select,.wp-page textarea{width:100%;padding:10px 12px;border-radius:11px;border:1.5px solid #E6E1F4;background:#fff;font:14px ${F};color:#1B1446;outline:none}
.wp-page input:focus,.wp-page select:focus,.wp-page textarea:focus{border-color:#8B5CF6;box-shadow:0 0 0 4px rgba(139,92,246,.12)}
.wp-notes{resize:vertical;line-height:1.55;background:#FCFBFF!important}
.wp-allergy{padding:16px;border-radius:20px;background:#FEF2F2;border:1.5px solid #FCA5A5;color:#7F1D1D}
.wp-allergy-h{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:850;color:#991B1B;margin-bottom:8px}
.wp-allergy-li{font-size:13.5px;margin-bottom:3px}
.wp-allergy p{font-size:13px;margin:10px 0 7px}
.wp-allergy textarea{border-color:#FCA5A5!important}
.wp-allergy button{margin-top:9px;padding:10px 16px;border-radius:11px;border:0;background:#B91C1C;color:#fff;font:800 13.5px ${F};cursor:pointer}
.wp-allergy button:disabled{background:#FCA5A5;cursor:not-allowed}
.wp-actions{display:flex;gap:10px;position:sticky;bottom:12px;background:rgba(255,255,255,.92);backdrop-filter:blur(8px);padding:10px;border-radius:18px;border:1px solid #ECE8F7;box-shadow:0 10px 30px rgba(40,30,110,.1);z-index:5}
.wp-btn-ghost,.wp-btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:8px;font:800 14.5px ${F};padding:13px 20px;border-radius:13px;cursor:pointer}
.wp-btn-ghost{border:1.5px solid #E4DFF3;background:#fff;color:#4A4870}
.wp-btn-primary{flex:1;border:0;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;box-shadow:0 8px 18px rgba(91,59,234,.28)}
.wp-btn-primary:disabled{background:#E7E3F2;color:#A29FBD;box-shadow:none;cursor:not-allowed}
.wp-side{display:flex;flex-direction:column;gap:12px;position:sticky;top:16px}
.wp-preview{background:#fff;border:1px solid #ECE8F7;border-radius:22px;overflow:hidden;box-shadow:0 14px 34px rgba(40,30,110,.1)}
.wp-preview-head{display:flex;justify-content:space-between;align-items:center;padding:16px 18px;background:linear-gradient(135deg,#7C3AED,#4F46E5);color:#fff}
.wp-preview-head b{display:flex;align-items:center;gap:6px;font-size:15px}
.wp-preview-head small{display:block;font-size:11.5px;color:#DDD6FE;margin-top:2px}
.wp-preview-head span{font-family:Georgia,serif;font-style:italic;font-size:36px;color:rgba(255,255,255,.4);line-height:1}
.wp-preview-body{padding:16px 18px}
.wp-preview-meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px}
.wp-preview-meta>div{background:#FAF8FF;border:1px solid #EEE9FF;border-radius:12px;padding:8px 10px;min-width:0}
.wp-preview-meta small{display:block;font-size:10.5px;color:#8A87A8;font-weight:800;text-transform:uppercase;letter-spacing:.5px}
.wp-preview-meta b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wp-preview-empty{display:flex;align-items:center;gap:8px;margin-top:8px;padding:14px;border-radius:14px;border:1px dashed #DCD5F0;color:#8A87A8;font-size:13px}
.wp-preview-list{margin:8px 0 0;padding:0;list-style:none;counter-reset:m}
.wp-preview-list li{counter-increment:m;position:relative;padding:9px 0 9px 32px;border-top:1px solid #F3F0FA}
.wp-preview-list li:first-child{border-top:0}
.wp-preview-list li:before{content:counter(m);position:absolute;left:0;top:10px;width:22px;height:22px;border-radius:7px;background:#EDE8FF;color:#6D28D9;font-size:11.5px;font-weight:800;display:grid;place-items:center}
.wp-preview-list b{display:block;font-size:13.5px}
.wp-preview-list small{display:block;font-size:12px;color:#6B6890}
.wp-preview-list em{display:block;font-size:12px;color:#7C3AED;font-style:normal;margin-top:2px}
.wp-preview-notes{margin-top:10px;padding:10px 12px;border-radius:12px;background:#FFFBEB;border:1px solid #FDE68A;font-size:12.5px;color:#78350F;white-space:pre-wrap}
.wp-preview-notes small{display:block;font-weight:800;font-size:10.5px;text-transform:uppercase;letter-spacing:.5px;margin-bottom:2px}
.wp-tip{display:flex;gap:9px;align-items:flex-start;font-size:12.5px;line-height:1.5;color:#5B5880;background:#FAF8FF;border:1px solid #EEE9FF;border-radius:16px;padding:12px 14px}
.wp-tip svg{flex-shrink:0;color:#7C3AED;margin-top:1px}
.wp-success{max-width:480px;margin:60px auto;padding:40px 28px;background:#fff;border:1px solid #ECE8F7;border-radius:26px;text-align:center;box-shadow:0 20px 50px rgba(40,30,110,.12)}
.wp-success>span{width:80px;height:80px;margin:0 auto 16px;border-radius:50%;background:#F0FDF4;color:#16A34A;display:grid;place-items:center;box-shadow:0 0 0 10px #F7FEF9}
.wp-success h2{font-size:24px!important;margin:0 0 8px!important}
.wp-success p{font-size:14px;color:#6B6890;line-height:1.6;margin:0}
@media(max-width:980px){.wp-grid{grid-template-columns:1fr}.wp-side{display:none}}
@media(max-width:820px){.wp-hero{grid-template-columns:1fr}.wp-hero-photo{min-height:170px;order:-1}.wp-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}}
@media(max-width:640px){.wp-hero-text{padding:20px 18px 22px}.wp-hero h1{font-size:26px}.wp-card{padding:16px 14px}.wp-fields{grid-template-columns:1fr 1fr}.wp-fields label.name{grid-column:1/-1}.wp-item{padding:13px}}
`;
