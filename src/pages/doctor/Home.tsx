import { useState } from 'react';
import { CheckinsCard } from './Checkins';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api';
import { useGet, Card, Kpis, Empty, Pill, rupees, errText, Avatar } from '../admin/ui';
import { DW, Head, Standing, t12, dayName, ageSex, MODE_LABEL, todayYmd } from './kit';
import { CalendarCheck, Clock, Wallet, MessageCircle, Video, FileText, CalendarClock, ShieldAlert, AlertTriangle, ChevronRight, Check, HelpCircle, Users } from 'lucide-react';

type Props = {
  onNav: (p: string, s?: any) => void;
  onEmr: (apptId: string) => void;
  onVideo: (id: string, name: string) => void;
  onChat: (id: string, name: string) => void;
};

export default function DoctorHome({ onNav, onEmr, onVideo, onChat }: Props) {
  const qc = useQueryClient();
  const { data, isLoading, error } = useGet<any>(['dw-home'], '/doctor-workspace/home', { refetch: 60000 });
  const { data: practice } = useGet<any>(['dw-practice'], '/doctor-workspace/practice');
  const [busy, setBusy] = useState<string | null>(null);

  const confirm = async (id: string) => {
    setBusy(id);
    try { await api.patch(`/doctors/me/appointments/${id}/confirm`); qc.invalidateQueries({ queryKey: ['dw-home'] }); }
    catch (e) { alert(errText(e)); } finally { setBusy(null); }
  };

  if (isLoading) return <DW><div className="ad-skel" style={{ height: 320 }} /></DW>;
  if (error || !data) return <DW><Empty>Couldn't load your dashboard. {errText(error)}</Empty></DW>;
  const s = data.stats, d = data.doctor;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const next = data.today.find((a: any) => ['confirmed', 'booked', 'ongoing'].includes(a.status));
  const upcoming = data.week.filter((a: any) => a.appt_date > todayYmd() && ['booked', 'confirmed'].includes(a.status)).slice(0, 6);
  const noRecord = data.week.filter((a: any) => a.status === 'completed' && !a.has_emr).slice(0, 5);

  const Appt = ({ a, showDay }: { a: any; showDay?: boolean }) => (
    <div className="dw-li">
      <div className="dw-time">{t12(a.appt_time)}{showDay && <small>{dayName(a.appt_date)}</small>}</div>
      <div>
        <b>{a.patient_name} {a.urgent && <span className="dw-tag red"><AlertTriangle size={11} /> Red flag</span>}</b>
        <small>{[ageSex(a.age, a.gender), MODE_LABEL[a.consult_type] || a.consult_type, a.chief_complaint].filter(Boolean).join(' · ')}</small>
      </div>
      <Pill v={a.status} />
      <div className="dw-acts">
        {a.status === 'booked' && a.appt_date >= todayYmd() && <button className="dw-mini" disabled={busy === a.id} onClick={() => confirm(a.id)}><Check size={13} /> Confirm</button>}
        {['confirmed', 'ongoing'].includes(a.status) && a.consult_type === 'chat' && <button className="dw-mini pri" onClick={() => onChat(a.id, a.patient_name)}><MessageCircle size={13} /> Chat</button>}
        {['confirmed', 'ongoing'].includes(a.status) && a.consult_type !== 'chat' && <button className="dw-mini pri" onClick={() => onVideo(a.id, a.patient_name)}><Video size={13} /> Start</button>}
        <button className="dw-mini" onClick={() => onEmr(a.id)}><FileText size={13} /> {a.has_emr ? 'Record' : 'Notes'}</button>
      </div>
    </div>
  );

  return (
    <DW>
      <Head title={<>{greet}, {d.name?.startsWith('Dr') ? d.name : `Dr. ${d.name}`}</>}
        sub={<>{practice?.rule?.title || ''}{practice?.rule && ' · '}{s.off_today ? <b style={{ color: '#B45309' }}>On {s.off_today.kind || 'leave'} today</b> : `${s.slots_left_today} open slot${s.slots_left_today === 1 ? '' : 's'} left today`}</>}
        right={<><button className="ad-btn" onClick={() => onNav('/schedule')}><CalendarClock size={15} /> Calendar</button><button className="ad-btn primary" onClick={() => onNav('/patients')}><Users size={15} /> Patients</button></>} />
      <Standing status={d.governance_status} note={practice?.governance_note} />
      {data.credential_alerts.length > 0 && (
        <div className="dw-standing warn" style={{ cursor: 'pointer' }} onClick={() => onNav('/credentials')}>
          <ShieldAlert size={18} />
          <div><b>{data.credential_alerts.length} credential{data.credential_alerts.length > 1 ? 's need' : ' needs'} attention</b>
            <span>{data.credential_alerts.map((c: any) => `${c.title} (${c.status === 'verified' ? `expires ${c.valid_until}` : c.status.replace('_', ' ')})`).join(' · ')}</span></div>
          <ChevronRight size={16} style={{ marginLeft: 'auto' }} />
        </div>
      )}
      {practice && !practice.has_signature && (
        <div className="dw-standing warn" style={{ cursor: 'pointer' }} onClick={() => onNav('/credentials')}>
          <FileText size={18} /><div><b>Add your signature</b><span>Your signature is printed on the prescription PDFs patients download.</span></div><ChevronRight size={16} style={{ marginLeft: 'auto' }} />
        </div>
      )}

      <Kpis items={[
        { label: "Today's consultations", value: `${s.today_done}/${s.today_total}`, Icon: CalendarCheck, color: '#2F6FED', sub: 'completed / booked', onClick: () => onNav('/appointments') },
        { label: 'Awaiting confirmation', value: s.pending_requests, Icon: Clock, color: '#F59E0B', sub: 'booking requests' },
        { label: 'Earned this month', value: rupees(s.earnings_month), Icon: Wallet, color: '#16A34A', sub: <>Today {rupees(s.earnings_today)} · payable {rupees(s.payable)}</>, onClick: () => onNav('/earnings') },
        { label: 'Messages & questions', value: s.unread_messages + s.open_questions, Icon: MessageCircle, color: '#7C3AED', sub: `${s.unread_messages} unread · ${s.open_questions} open Q&A`, onClick: () => onNav('/messages') },
      ]} />

      <div className="dw-grid" style={{ marginTop: 18 }}>
        <div>
          {next && (
            <Card title="Up next">
              <div className="dw-pt">
                <Avatar name={next.patient_name} size={46} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{next.patient_name}</b>
                  <div className="ad-muted" style={{ fontSize: 13 }}>{t12(next.appt_time)} · {MODE_LABEL[next.consult_type]} · {ageSex(next.age, next.gender) || 'details in record'}</div>
                  {next.chief_complaint && <div style={{ fontSize: 13, marginTop: 4 }}>“{next.chief_complaint}”</div>}
                </div>
                <div className="dw-acts">
                  <button className="ad-btn" onClick={() => onEmr(next.id)}><FileText size={15} /> Open record</button>
                  {next.status === 'booked'
                    ? <button className="ad-btn primary" disabled={busy === next.id} onClick={() => confirm(next.id)}><Check size={15} /> Confirm</button>
                    : <button className="ad-btn primary" onClick={() => next.consult_type === 'chat' ? onChat(next.id, next.patient_name) : onVideo(next.id, next.patient_name)}><Video size={15} /> Start consultation</button>}
                </div>
              </div>
            </Card>
          )}
          <Card title={`Today · ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}`} right={<button className="ad-link" onClick={() => onNav('/appointments')}>All appointments</button>}>
            {data.today.length ? <div className="dw-list">{data.today.map((a: any) => <Appt key={a.id} a={a} />)}</div> : <Empty>No consultations today.</Empty>}
          </Card>
          <Card title="Coming up this week">
            {upcoming.length ? <div className="dw-list">{upcoming.map((a: any) => <Appt key={a.id} a={a} showDay />)}</div> : <Empty>Nothing booked for the rest of the week.</Empty>}
          </Card>
        </div>
        <div>
          <CheckinsCard compact onPatient={id => onNav('/patients', { id })} onChat={onChat} />
          <Card title="Follow-ups due" right={<button className="ad-link" onClick={() => onNav('/follow-ups')}>Manage</button>}>
            {data.follow_ups_due.length ? <div className="dw-list">{data.follow_ups_due.map((f: any) => (
              <div key={f.id} className="dw-li click" onClick={() => onNav('/patients', { id: f.patient_id })}>
                <div><b>{f.patient_name}</b><small>{f.reason || 'Review'}</small></div>
                <span className={`dw-tag ${f.due_date < todayYmd() ? 'red' : 'blue'}`}>{dayName(f.due_date)}</span>
              </div>))}</div> : <Empty>No follow-ups due in the next 7 days.</Empty>}
          </Card>
          <Card title="Records to complete">
            {noRecord.length ? <div className="dw-list">{noRecord.map((a: any) => (
              <div key={a.id} className="dw-li click" onClick={() => onEmr(a.id)}>
                <div><b>{a.patient_name}</b><small>{dayName(a.appt_date)} · {MODE_LABEL[a.consult_type]}</small></div>
                <span className="dw-tag red">No record</span>
              </div>))}</div> : <Empty>Every completed consultation has a record.</Empty>}
          </Card>
          <Card title="Quick links">
            <div className="dw-list">
              {[['/questions', HelpCircle, 'Patient Q&A', `${s.open_questions} open in your system`], ['/performance', CalendarCheck, 'Performance & quality', 'Completion, ratings, response time'], ['/credentials', ShieldAlert, 'Credentials & signature', 'Registration, renewals, e-signature']].map(([p, I, t, sub]: any) => (
                <div key={p} className="dw-li click" onClick={() => onNav(p)}><I size={18} color="#2F6FED" /><div><b>{t}</b><small>{sub}</small></div><ChevronRight size={16} color="#9AA3B8" /></div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </DW>
  );
}
