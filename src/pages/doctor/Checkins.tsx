import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { HeartPulse, MessageCircle, CheckCircle2, ShieldAlert, AlertTriangle, Smile, Meh, Frown } from 'lucide-react';
import { api } from '../../api';
import { useGet, Card, Empty, Modal, Field, Tabs, errText, Avatar } from '../admin/ui';
import { dayName } from './kit';

/* Patients' answers to the follow-up check-in Veda sends a few days after a consultation. */
const FEEL: Record<string, [any, string, string]> = { better: [Smile, 'Better', '#16A34A'], same: [Meh, 'Same', '#B45309'], worse: [Frown, 'Worse', '#DC2626'] };
const ADH: Record<string, string> = { all: 'Taking all medicines', some: 'Taking some', none: 'Not taking medicines', na: 'No medicines' };

export function CheckinsCard({ compact, onPatient, onChat }: { compact?: boolean; onPatient: (id: string) => void; onChat?: (appointmentId: string, name: string) => void }) {
  const qc = useQueryClient();
  const [filter, setFilter] = useState('attention');
  const { data } = useGet<any>(['dw-checkins', filter], '/doctor-workspace/checkins', { params: { filter }, refetch: 60000 });
  const [open, setOpen] = useState<any>(null);
  const [note, setNote] = useState('');
  const labels = Object.fromEntries((data?.symptoms || []).map((s: any) => [s.key, s.label]));
  const items: any[] = data?.items || [];
  const c = data?.counts || {};
  const seen = async () => {
    try { await api.post(`/doctor-workspace/checkins/${open.id}/seen`, { note }); setOpen(null); setNote(''); qc.invalidateQueries({ queryKey: ['dw-checkins'] }); }
    catch (e) { alert(errText(e)); }
  };
  if (compact && !items.length) return null;
  const list = compact ? items.slice(0, 4) : items;
  return (
    <>
      <Card pad={false} title={<span style={{ display: 'inline-flex', gap: 7, alignItems: 'center' }}><HeartPulse size={16} color="#7C3AED" /> Check-ins{c.attention ? <span className="dw-tag red">{c.attention} to review</span> : null}</span>}
        right={!compact && c.sent_30d ? <span className="ad-muted" style={{ fontSize: 12 }}>30 days: {c.answered_30d}/{c.sent_30d} answered · {c.better_30d} better</span> : undefined}>
        {!compact && <div style={{ padding: '0 14px' }}><Tabs value={filter} onChange={setFilter} items={[{ id: 'attention', label: 'Needs review', count: c.attention }, { id: 'all', label: 'All answers' }]} /></div>}
        {!data ? <div className="ad-skel" style={{ height: 120, margin: 14 }} /> : !list.length ? <Empty>{filter === 'attention' ? 'Nothing needs review. Patients who feel worse, stop their medicines or report warning signs appear here.' : 'No check-ins answered yet. Patients get one 3 days after a completed consultation.'}</Empty> :
          <div className="dw-list" style={{ padding: '4px 14px' }}>{list.map(i => {
            const [Ic, fl, col] = FEEL[i.response?.feeling] || FEEL.same;
            return (
              <div key={i.id} className="dw-li click" onClick={() => { setOpen(i); setNote(i.doctor_note || ''); }}>
                <Avatar name={i.patient_name} size={34} />
                <div><b>{i.patient_name} <span style={{ color: col, fontWeight: 700, fontSize: 12.5 }}><Ic size={13} style={{ verticalAlign: -2 }} /> {fl}</span></b><small style={{ whiteSpace: 'normal' }}>{i.doctor_summary}</small></div>
                {i.escalation === 'urgent' ? <span className="dw-tag red"><ShieldAlert size={11} /> Urgent</span> : i.escalation === 'review' ? <span className="dw-tag amber">Review</span> : <span className="dw-tag green">OK</span>}
                <span className="ad-muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>{new Date(i.answered_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
              </div>);
          })}</div>}
      </Card>
      {open && (
        <Modal title={`${open.patient_name} · check-in ${open.seq > 1 ? '2' : ''}`} onClose={() => setOpen(null)}>
          {open.escalation === 'urgent' && <div className="dw-allergy" style={{ marginTop: 0 }}><ShieldAlert size={15} /><span><b>Warning signs reported.</b> The patient was told to call 112. Consider contacting them now.</span></div>}
          <dl className="dw-kv">
            <dt>Consultation</dt><dd>{dayName(open.appt_date)}{open.diagnosis ? ` · ${open.diagnosis}` : ''}</dd>
            <dt>Feeling</dt><dd>{FEEL[open.response?.feeling]?.[1]}</dd>
            <dt>Medicines</dt><dd>{ADH[open.response?.adherence] || '—'}{open.response?.adherence_reason ? ` (${open.response.adherence_reason})` : ''}</dd>
            {open.response?.side_effects && <><dt>Side effects</dt><dd>{open.response.side_effects}</dd></>}
            {open.response?.symptoms?.length > 0 && <><dt>New symptoms</dt><dd>{open.response.symptoms.map((k: string) => labels[k] || k).join(', ')}</dd></>}
            {open.response?.details && <><dt>In their words</dt><dd>{open.response.details}</dd></>}
            {open.rule_reasons && <><dt>Flagged for</dt><dd>{open.rule_reasons}</dd></>}
          </dl>
          {open.guidance?.message && <div style={{ background: '#F5F3FF', borderRadius: 10, padding: '10px 12px', fontSize: 13, marginTop: 10 }}><b style={{ display: 'block', fontSize: 11.5, color: '#6D28D9', marginBottom: 4 }}>VEDA TOLD THE PATIENT</b>{open.guidance.message}</div>}
          {!open.doctor_seen_at ? <Field label="Note (optional, only you see it)"><textarea className="ad-in" rows={2} value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Called patient, switched to … ; asked to book review" /></Field>
            : <p className="ad-muted" style={{ fontSize: 12.5 }}><CheckCircle2 size={13} style={{ verticalAlign: -2 }} /> Reviewed {new Date(open.doctor_seen_at).toLocaleString('en-IN')}{open.doctor_note ? ` — ${open.doctor_note}` : ''}</p>}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12, flexWrap: 'wrap' }}>
            <button className="ad-btn" onClick={() => { setOpen(null); onPatient(open.patient_id); }}>Patient chart</button>
            {onChat && <button className="ad-btn" onClick={() => { setOpen(null); onChat(open.appointment_id, open.patient_name); }}><MessageCircle size={14} /> Message</button>}
            {!open.doctor_seen_at && <button className="ad-btn primary" onClick={seen}><CheckCircle2 size={14} /> Mark reviewed</button>}
          </div>
          {open.escalation !== 'none' && !open.doctor_seen_at && <p className="ad-muted" style={{ fontSize: 11.5, marginTop: 8 }}><AlertTriangle size={11} style={{ verticalAlign: -1 }} /> Stays in “Needs review” until you mark it reviewed.</p>}
        </Modal>
      )}
    </>
  );
}
