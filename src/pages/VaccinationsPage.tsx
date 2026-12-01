import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Syringe, CheckCircle2, Plus, AlertTriangle, Clock, Info, Trash2 } from 'lucide-react';
import { api, ActAs } from '../api';
import { CARE_CSS } from '../components/care/CareKit';
import { FAM_CSS, Modal } from './FamilyPage';

const dd = (s?: string | null) => (s ? new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const STATE: Record<string, { label: string; cls: string }> = {
  overdue: { label: 'Overdue', cls: 'bad' }, due_soon: { label: 'Due soon', cls: 'warn' }, upcoming: { label: 'Upcoming', cls: '' },
  recommended: { label: 'Recommended', cls: 'pri' }, given: { label: 'Given', cls: 'ok' }, skipped: { label: 'Skipped', cls: '' },
};
const err = (e: any) => e?.response?.data?.error?.message || 'Something went wrong.';
const todayStr = () => new Date().toISOString().slice(0, 10);

export default function VaccinationsPage() {
  const qc = useQueryClient();
  const who = ActAs.get()?.name;
  const { data, isLoading } = useQuery({ queryKey: ['vaccinations'], queryFn: async () => (await api.get('/patients/me/vaccinations')).data.data });
  const [mark, setMark] = useState<any>(null);
  const [add, setAdd] = useState<any>(null);
  const [filter, setFilter] = useState<'todo' | 'all' | 'given'>('todo');
  const refresh = () => { qc.invalidateQueries({ queryKey: ['vaccinations'] }); qc.invalidateQueries({ queryKey: ['family-overview'] }); };
  const items: any[] = data?.items || [];
  const shown = items.filter(v => filter === 'all' ? true : filter === 'given' ? ['given', 'skipped'].includes(v.state) : !['given', 'skipped'].includes(v.state));
  const overdue = data?.counts?.overdue || 0;

  const save = async (id: number, body: any) => { try { await api.patch(`/patients/me/vaccinations/${id}`, body); setMark(null); refresh(); } catch (e) { alert(err(e)); } };
  const pastGiven = async () => {
    if (!confirm(`Mark all ${overdue} overdue vaccinations as already given? Use this if ${who || 'you'} had them but the dates aren't to hand — you can add dates later.`)) return;
    await api.post('/patients/me/vaccinations/mark-past-given').catch(e => alert(err(e))); refresh();
  };
  const create = async () => { try { await api.post('/patients/me/vaccinations', add); setAdd(null); refresh(); } catch (e) { alert(err(e)); } };

  return (
    <div className="cx fam">
      <style>{CARE_CSS + FAM_CSS + VAC_CSS}</style>
      <div className="cx-wrap" style={{ maxWidth: 980 }}>
        <div className="vac-head">
          <div><h1 className="cx-h1" style={{ fontSize: 26, fontWeight: 850, margin: 0 }}><Syringe size={22} style={{ verticalAlign: -3, color: 'var(--cx-pri)' }} /> Vaccinations{who ? ` · ${who}` : ''}</h1>
            <p className="cx-sub">{data?.age != null ? `${data.age} years old. ` : ''}We remind you a week before each one is due.</p></div>
          <button className="cx-btn pri" onClick={() => setAdd({ name: '', dose: '', given_date: '', due_date: '', provider: '' })}><Plus size={15} /> Add a vaccination</button>
        </div>

        {data && !data.has_dob && <div className="cx-card cx-pad vac-info"><Info size={16} /> Add a date of birth to the profile to see the recommended schedule. You can still add vaccinations yourself.</div>}

        <div className="vac-stats">
          <div className={`cx-card ${overdue ? 'bad' : ''}`}><AlertTriangle size={16} /><b>{overdue}</b><span>Overdue</span></div>
          <div className="cx-card"><Clock size={16} /><b>{data?.counts?.due_soon || 0}</b><span>Due in 30 days</span></div>
          <div className="cx-card"><CheckCircle2 size={16} /><b>{data?.counts?.given || 0}</b><span>Given</span></div>
        </div>
        {overdue > 2 && <div className="cx-card cx-pad vac-info warn"><span>Joined with a vaccination card? If these were already given, mark them in one go.</span><button className="cx-btn sm" onClick={pastGiven}>Mark overdue as already given</button></div>}

        <div className="vac-tabs">{(['todo', 'given', 'all'] as const).map(k => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{k === 'todo' ? 'To do' : k === 'given' ? 'Done' : 'All'}</button>)}</div>
        <div className="cx-card vac-list">
          {isLoading && <div className="cx-pad cx-sub">Loading…</div>}
          {!isLoading && !shown.length && <div className="cx-pad cx-sub">{filter === 'todo' ? 'Nothing due. All caught up.' : 'Nothing here yet.'}</div>}
          {shown.map(v => (
            <div key={v.id} className={`vac-row ${v.state}`}>
              <div className="vac-dot" />
              <div className="vac-t"><b>{v.name}</b><small>{v.dose}{v.provider ? ` · ${v.provider}` : ''}{v.notes && v.state === 'given' && !v.given_date ? ` · ${v.notes}` : ''}</small></div>
              <div className="vac-d">{v.given_date ? <>Given {dd(v.given_date)}</> : v.due_date ? <>{v.state === 'overdue' ? 'Was due' : 'Due'} {dd(v.due_date)}</> : 'Ask your doctor'}</div>
              <span className={`cx-chip ${STATE[v.state]?.cls}`}>{STATE[v.state]?.label}</span>
              <div className="vac-a">
                {v.state !== 'given' && <button className="cx-btn sm" onClick={() => setMark({ v, given_date: todayStr(), provider: '', batch: '' })}>Mark given</button>}
                {v.state === 'given' && !v.given_date && <button className="cx-btn sm" onClick={() => setMark({ v, given_date: '', provider: v.provider || '', batch: v.batch || '' })}>Add date</button>}
                {['overdue', 'due_soon', 'upcoming', 'recommended'].includes(v.state) && <button className="cx-btn sm" title="Doctor advised against, or not applicable" onClick={() => save(v.id, { status: 'skipped' })}>Skip</button>}
                {v.state === 'skipped' && <button className="cx-btn sm" onClick={() => save(v.id, { status: 'due' })}>Undo</button>}
                {v.source === 'manual' && <button className="cx-btn sm danger" aria-label="Delete" onClick={async () => { if (confirm('Delete this entry?')) { await api.delete(`/patients/me/vaccinations/${v.id}`); refresh(); } }}><Trash2 size={13} /></button>}
              </div>
            </div>))}
        </div>
        {data?.source_note && <p className="cx-sub" style={{ marginTop: 12, fontSize: 12 }}><Info size={12} style={{ verticalAlign: -2 }} /> {data.source_note}</p>}
      </div>

      {mark && (
        <Modal title={`${mark.v.name} · ${mark.v.dose}`} onClose={() => setMark(null)}>
          <label className="cx-label">Date given</label><input type="date" className="cx-input" max={todayStr()} value={mark.given_date} onChange={e => setMark({ ...mark, given_date: e.target.value })} />
          <label className="cx-label" style={{ marginTop: 10 }}>Hospital or clinic (optional)</label><input className="cx-input" value={mark.provider} onChange={e => setMark({ ...mark, provider: e.target.value })} />
          <label className="cx-label" style={{ marginTop: 10 }}>Batch number (optional)</label><input className="cx-input" value={mark.batch} onChange={e => setMark({ ...mark, batch: e.target.value })} />
          <div className="fam-btns">
            <button className="cx-btn" onClick={() => save(mark.v.id, { status: 'given', given_date: null, provider: mark.provider, batch: mark.batch })}>Given, date unknown</button>
            <button className="cx-btn pri" disabled={!mark.given_date} onClick={() => save(mark.v.id, { status: 'given', given_date: mark.given_date, provider: mark.provider, batch: mark.batch })}>Save</button>
          </div>
        </Modal>
      )}
      {add && (
        <Modal title="Add a vaccination" onClose={() => setAdd(null)}>
          <label className="cx-label">Vaccine</label><input className="cx-input" value={add.name} onChange={e => setAdd({ ...add, name: e.target.value })} placeholder="e.g. Typhoid conjugate, Hepatitis A, COVID-19" />
          <label className="cx-label" style={{ marginTop: 10 }}>Dose (optional)</label><input className="cx-input" value={add.dose} onChange={e => setAdd({ ...add, dose: e.target.value })} placeholder="e.g. Dose 1" />
          <div className="fam-form" style={{ marginTop: 10 }}>
            <label>Given on<input type="date" className="cx-input" max={todayStr()} value={add.given_date} onChange={e => setAdd({ ...add, given_date: e.target.value })} /></label>
            <label>Or due on<input type="date" className="cx-input" value={add.due_date} onChange={e => setAdd({ ...add, due_date: e.target.value })} /></label>
          </div>
          <label className="cx-label" style={{ marginTop: 10 }}>Hospital or clinic (optional)</label><input className="cx-input" value={add.provider} onChange={e => setAdd({ ...add, provider: e.target.value })} />
          <div className="fam-btns"><button className="cx-btn" onClick={() => setAdd(null)}>Cancel</button><button className="cx-btn pri" disabled={!add.name.trim()} onClick={create}>Add</button></div>
        </Modal>
      )}
    </div>
  );
}

const VAC_CSS = `
.vac-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.vac-info{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap;font-size:13.5px;margin-bottom:12px;color:var(--cx-ink2)}
.vac-info.warn{background:var(--cx-warn-soft)!important;border-color:#FCD9A0!important;color:#8A4B06}
.vac-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px}
.vac-stats>div{padding:14px 16px;display:flex;align-items:center;gap:10px}
.vac-stats b{font-size:22px;font-weight:850}.vac-stats span{font-size:12.5px;color:var(--cx-muted)}
.vac-stats svg{color:var(--cx-pri)}.vac-stats .bad svg,.vac-stats .bad b{color:var(--cx-bad)}
.vac-tabs{display:flex;gap:6px;margin:6px 0 10px}
.vac-tabs button{border:1px solid var(--cx-line);background:#fff;border-radius:999px;padding:7px 14px;font-weight:700;font-size:13px;cursor:pointer;color:var(--cx-ink2);font-family:inherit}
.vac-tabs button.on{background:var(--cx-ink);color:#fff;border-color:var(--cx-ink)}
.vac-list{padding:4px 0}
.vac-row{display:grid;grid-template-columns:10px minmax(0,1fr) auto auto auto;gap:12px;align-items:center;padding:12px 16px;border-top:1px solid var(--cx-line)}
.vac-row:first-child{border-top:0}
.vac-dot{width:10px;height:10px;border-radius:50%;background:#CBD0E1}
.vac-row.overdue .vac-dot{background:var(--cx-bad)}.vac-row.due_soon .vac-dot{background:var(--cx-warn)}.vac-row.given .vac-dot{background:var(--cx-ok)}.vac-row.recommended .vac-dot{background:var(--cx-pri)}
.vac-t b{display:block;font-size:14px}.vac-t small{font-size:12px;color:var(--cx-muted)}
.vac-d{font-size:12.5px;color:var(--cx-ink2);white-space:nowrap}
.vac-row.overdue .vac-d{color:var(--cx-bad);font-weight:700}
.vac-a{display:flex;gap:6px;justify-content:flex-end}
.cx-chip.bad{background:var(--cx-bad-soft);color:var(--cx-bad)}
@media(max-width:700px){.vac-row{grid-template-columns:10px minmax(0,1fr) auto}.vac-d{grid-column:2}.vac-a{grid-column:2/4;justify-content:flex-start}.vac-stats b{font-size:18px}}
`;
