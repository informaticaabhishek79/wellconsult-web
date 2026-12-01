import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { CARE_CSS, ymdOf } from '../components/care/CareKit';
import {
  Sparkles, FileText, TrendingUp, TrendingDown, Minus, HeartPulse, Share2, AlertTriangle, ShieldCheck, Loader2, RefreshCw, Lock,
  FlaskConical, Stethoscope, Pill, Activity, ChevronRight, X, GitCompare, Plus, Trash2, Eye, Info, Send, CheckCircle2, Clock,
} from 'lucide-react';

/* Health Insights: AI reading of reports, results over time, condition tracking,
   an AI summary of the whole record, and control over which doctors see it. */

type Tab = 'summary' | 'reports' | 'trends' | 'conditions' | 'sharing';
const err = (e: any) => e?.response?.data?.error?.message || e?.message || 'Something went wrong.';
const d = (s?: string | null) => (s ? new Date(`${String(s).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const fmt = (v: any) => (v == null ? '—' : Number(v) >= 10000 ? Number(v).toLocaleString('en-IN') : String(Number(Number(v).toFixed(2))));
const rangeText = (lo: any, hi: any) => lo != null && hi != null ? `${fmt(lo)}–${fmt(hi)}` : hi != null ? `< ${fmt(hi)}` : lo != null ? `> ${fmt(lo)}` : 'not printed';
/** Does a value meet a target written like "< 7%", "80–130 mg/dL" or "< 130/80"? null when the target can't be read. */
const meets = (target: string | null | undefined, v: number | null | undefined, v2?: number | null): boolean | null => {
  if (!target || v == null) return null;
  const t = target.replace(/,/g, '');
  const bp = t.match(/([<≤>≥])\s*(\d+)\s*\/\s*(\d+)/);
  if (bp) { const lt = bp[1] === '<' || bp[1] === '≤'; return lt ? v < Number(bp[2]) && (v2 == null || v2 < Number(bp[3])) : v > Number(bp[2]); }
  const rng = t.match(/(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)/);
  if (rng) return v >= Number(rng[1]) && v <= Number(rng[2]);
  const one = t.match(/([<≤>≥])\s*(\d+(?:\.\d+)?)/);
  if (one) { const n = Number(one[2]); return one[1] === '<' ? v < n : one[1] === '≤' ? v <= n : one[1] === '>' ? v > n : v >= n; }
  return null;
};
const VITAL: Record<string, string> = { bp: 'Blood pressure', sugar: 'Blood sugar', weight: 'Weight', temp: 'Temperature', spo2: 'Oxygen (SpO₂)', pulse: 'Pulse' };
const ESC: Record<string, { label: string; cls: string }> = { urgent: { label: 'Needs attention today', cls: 'bad' }, soon: { label: 'See a doctor soon', cls: 'warn' }, routine: { label: 'Some values out of range', cls: 'warn' }, none: { label: 'All in range', cls: 'ok' } };

export default function HealthInsightsPage({ onNav, initialTab }: { onNav: (p: string, s?: any) => void; initialTab?: Tab }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>(initialTab || 'summary');
  const { data: ov, refetch: refetchOv } = useQuery({ queryKey: ['hi-overview'], queryFn: async () => (await api.get('/patients/me/insights/overview')).data.data });
  const [consentBusy, setConsentBusy] = useState(false);
  const allowAi = async () => {
    setConsentBusy(true);
    try { await api.put('/chatbot/consent', { granted: true }); await refetchOv(); qc.invalidateQueries({ queryKey: ['veda-consent'] }); } catch (e) { alert(err(e)); } finally { setConsentBusy(false); }
  };
  const refreshAll = () => { ['hi-overview', 'hi-reports', 'hi-bio', 'hi-cond', 'hi-summary'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); };

  return (
    <div className="cx hi">
      <style>{CARE_CSS + HI_CSS}</style>
      <div className="cx-wrap">
        <section className="hi-hero">
          <div>
            <div className="hi-kick"><Sparkles size={14} /> Health insights</div>
            <h1>Your records, made understandable</h1>
            <p>Veda reads the reports you upload, shows how your results change over time, tracks your conditions and writes a summary you can share with your doctor. It explains — it never diagnoses.</p>
          </div>
          <div className="hi-stats">
            <div><b>{ov ? `${ov.reports.analysed}/${ov.reports.analysable}` : '—'}</b><span>reports analysed</span></div>
            <div><b>{ov?.reports.out_of_range ?? '—'}</b><span>values out of range</span></div>
            <div><b>{ov?.conditions ?? '—'}</b><span>conditions tracked</span></div>
            <div><b>{ov?.summary ? d(ov.summary.created_at) : '—'}</b><span>last summary</span></div>
          </div>
        </section>

        {ov && !ov.consent && (
          <div className="hi-banner pri">
            <Lock size={18} />
            <div><b>AI analysis is off</b><span>To read your reports and write summaries, Veda sends the relevant records to Anthropic's Claude model for that answer only. You can switch this off at any time in Veda.</span></div>
            <button className="cx-btn pri sm" disabled={consentBusy} onClick={allowAi}>{consentBusy ? 'Turning on…' : 'Allow AI analysis'}</button>
          </div>
        )}
        {ov?.attention?.map((a: any) => (
          <div key={a.record_id} className={`hi-banner ${a.escalation === 'urgent' ? 'bad' : 'warn'}`}>
            <AlertTriangle size={18} />
            <div><b>{a.escalation === 'urgent' ? 'A result needs medical attention today' : 'A result should be reviewed by a doctor soon'}</b>
              <span>{(a.escalation_reasons || [])[0] || a.test_name} · {a.test_name}, {d(a.report_date)}. {a.escalation === 'urgent' ? 'Contact a doctor now. If you feel very unwell, call 112.' : 'Book a consultation in the next few days.'}</span></div>
            <button className="cx-btn sm" onClick={() => onNav('/doctors')}>Find a doctor</button>
          </div>
        ))}

        <div className="hi-tabs" role="tablist">
          {([['summary', 'Summary', Sparkles], ['reports', 'Reports', FileText], ['trends', 'Trends', TrendingUp], ['conditions', 'Conditions', HeartPulse], ['sharing', 'Sharing', Share2]] as const).map(([k, l, I]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><I size={15} /> {l}</button>
          ))}
        </div>

        {tab === 'summary' && <SummaryTab consent={!!ov?.consent} onChanged={refreshAll} onNav={onNav} />}
        {tab === 'reports' && <ReportsTab consent={!!ov?.consent} onChanged={refreshAll} onNav={onNav} />}
        {tab === 'trends' && <TrendsTab onTab={setTab} />}
        {tab === 'conditions' && <ConditionsTab />}
        {tab === 'sharing' && <SharingTab />}
      </div>
    </div>
  );
}

/* ── Summary ─────────────────────────────────────────────────────────── */
const SRC_ICON: Record<string, any> = { report: FlaskConical, consultation: Stethoscope, prescription: Pill, readings: Activity, history: FileText, condition: HeartPulse };

function SummaryView({ s }: { s: any }) {
  const c = s.content || {};
  return (
    <>
      <p className="hi-headline">{c.headline}</p>
      {(c.sections || []).map((sec: any, i: number) => (
        <div key={i} className="hi-sec">
          <h3>{sec.title}</h3>
          <ul>{sec.points.map((p: any, j: number) => (
            <li key={j} className={p.attention ? 'att' : ''}>
              <span>{p.text}</span>
              {p.sources?.length > 0 && <span className="hi-srcs">{p.sources.map((x: any) => { const I = SRC_ICON[x.kind] || FileText; return <span key={x.sid} className="hi-src" title={x.title}><I size={11} /> {x.title}{x.date ? ` · ${d(x.date)}` : ''}</span>; })}</span>}
            </li>))}</ul>
        </div>
      ))}
      {c.questions?.length > 0 && (
        <div className="hi-sec q"><h3>Questions you could ask your doctor</h3><ul>{c.questions.map((q: string, i: number) => <li key={i}><span>{q}</span></li>)}</ul></div>
      )}
      <p className="hi-limit"><Info size={13} /> {c.limitation}</p>
    </>
  );
}

function SummaryTab({ consent, onChanged, onNav }: { consent: boolean; onChanged: () => void; onNav: (p: string) => void }) {
  const qc = useQueryClient();
  const { data: s, isLoading } = useQuery({ queryKey: ['hi-summary'], queryFn: async () => (await api.get('/patients/me/insights/summary')).data.data });
  const { data: docs } = useQuery({ queryKey: ['hi-docsum'], queryFn: async () => (await api.get('/patients/me/insights/summary', { params: { kind: 'doctor' } })).data.data || [] });
  const { data: appts } = useQuery({ queryKey: ['hi-appts'], queryFn: async () => ((await api.get('/patients/me/appointments')).data.data || []) as any[] });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [prep, setPrep] = useState<any>(null);
  const upcoming = (appts || []).filter((a: any) => ['booked', 'confirmed', 'pending_payment'].includes(a.status) && (ymdOf(a.appt_date) || '') >= new Date().toISOString().slice(0, 10));
  const lang = (() => { try { return localStorage.getItem('veda_lang') || undefined; } catch { return undefined; } })();

  const generate = async () => {
    setBusy(true); setMsg('');
    try { await api.post('/patients/me/insights/summary', { kind: 'patient', lang }); qc.invalidateQueries({ queryKey: ['hi-summary'] }); onChanged(); }
    catch (e) { setMsg(err(e)); } finally { setBusy(false); }
  };
  const prepare = async (apptId: string) => {
    setBusy(true); setMsg('');
    try { const r = await api.post('/patients/me/insights/summary', { kind: 'doctor', appointment_id: apptId }); setPrep({ ...r.data.data, note: '' }); }
    catch (e) { setMsg(err(e)); } finally { setBusy(false); }
  };
  const share = async () => {
    try {
      if (prep.note?.trim()) await api.patch(`/patients/me/insights/summary/${prep.id}`, { patient_note: prep.note });
      await api.post(`/patients/me/insights/summary/${prep.id}/share`);
      setPrep(null); qc.invalidateQueries({ queryKey: ['hi-docsum'] });
    } catch (e) { alert(err(e)); }
  };

  return (
    <div className="hi-grid">
      <div className="cx-card cx-pad">
        <div className="cx-head"><div><h2 className="cx-h2">Your health summary</h2><p className="cx-sub">Everything in your record — consultations, prescriptions, reports and readings — in one page.</p></div>
          {s && <button className="cx-btn sm" disabled={busy || !consent} onClick={generate}>{busy ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />} Update</button>}</div>
        {msg && <div className="hi-banner bad sm"><AlertTriangle size={15} /><div><span>{msg}</span></div></div>}
        {isLoading ? <div className="hi-skel" /> : s ? (
          <>
            <div className="hi-meta"><Clock size={12} /> Written {new Date(s.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{s.inputs ? ` from ${s.inputs.consultations} consultations, ${s.inputs.prescriptions} prescriptions and ${s.inputs.reports} analysed reports` : ''}</div>
            <SummaryView s={s} />
          </>
        ) : (
          <div className="hi-empty">
            <Sparkles size={30} />
            <b>No summary yet</b>
            <span>Veda reads your whole record and writes a short, sourced summary: what's been happening, what's improving, what to raise with your doctor.</span>
            <button className="cx-btn pri" disabled={busy || !consent} onClick={generate}>{busy ? <><Loader2 size={15} className="spin" /> Writing your summary…</> : <><Sparkles size={15} /> Write my summary</>}</button>
            {!consent && <small>Allow AI analysis above to use this.</small>}
          </div>
        )}
      </div>
      <div className="hi-side">
        <div className="cx-card cx-pad">
          <h2 className="cx-h2">Prepare for a consultation</h2>
          <p className="cx-sub">A doctor-ready history for an upcoming consultation. You review it, add a note, and choose to share it.</p>
          {upcoming.length ? <div className="hi-list">{upcoming.slice(0, 4).map((a: any) => (
            <div key={a.id} className="hi-li">
              <div><b>{a.doctor_name}</b><small>{d(ymdOf(a.appt_date))}{a.appt_time ? `, ${String(a.appt_time).slice(0, 5)}` : ''}</small></div>
              <button className="cx-btn soft sm" disabled={busy || !consent} onClick={() => prepare(a.id)}>Prepare</button>
            </div>))}</div>
            : <div className="hi-mini-empty">No upcoming consultations. <button className="cx-link" onClick={() => onNav('/doctors')}>Book one</button></div>}
        </div>
        {(docs || []).length > 0 && (
          <div className="cx-card cx-pad">
            <h2 className="cx-h2">Shared with doctors</h2>
            <div className="hi-list">{docs.map((x: any) => (
              <div key={x.id} className="hi-li"><div><b>{x.appointment?.doctor || 'Doctor'}</b><small>For {d(x.appointment?.date)} · written {d(String(x.created_at).slice(0, 10))}</small></div>
                {x.shared_at ? <span className="cx-chip ok"><CheckCircle2 size={12} /> Shared</span> : <button className="cx-btn sm" onClick={() => setPrep({ ...x, note: x.patient_note || '' })}>Review</button>}</div>))}</div>
          </div>
        )}
      </div>
      {prep && (
        <Modal title={`Summary for ${prep.appointment?.doctor || 'your doctor'}`} onClose={() => setPrep(null)}>
          <SummaryView s={prep} />
          <label className="cx-label" style={{ marginTop: 12 }}>Add a note for the doctor (optional)</label>
          <textarea className="cx-input" rows={3} value={prep.note} onChange={e => setPrep({ ...prep, note: e.target.value })} placeholder="Anything you want the doctor to know, or a correction to the summary" />
          <div className="hi-actions"><button className="cx-btn" onClick={() => setPrep(null)}>Not now</button><button className="cx-btn pri" onClick={share}><Send size={15} /> Share with doctor</button></div>
          <p className="hi-limit"><Lock size={12} /> Only this summary is shared, and only with this doctor, until 30 days after the consultation. You can stop sharing in the Sharing tab.</p>
        </Modal>
      )}
    </div>
  );
}

/* ── Reports ─────────────────────────────────────────────────────────── */
function ReportsTab({ consent, onChanged, onNav }: { consent: boolean; onChanged: () => void; onNav: (p: string) => void }) {
  const qc = useQueryClient();
  const { data: list, isLoading } = useQuery({ queryKey: ['hi-reports'], queryFn: async () => (await api.get('/patients/me/insights/reports')).data.data as any[] });
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pick, setPick] = useState<string[]>([]);
  const [cmp, setCmp] = useState<any>(null);
  const lang = (() => { try { return localStorage.getItem('veda_lang') || undefined; } catch { return undefined; } })();

  const analyse = async (id: string) => {
    setBusy(id);
    try { await api.post(`/patients/me/insights/reports/${id}/analyse`, { lang }); qc.invalidateQueries({ queryKey: ['hi-reports'] }); qc.invalidateQueries({ queryKey: ['hi-report', id] }); onChanged(); setOpen(id); }
    catch (e) { alert(err(e)); } finally { setBusy(null); }
  };
  const compare = async () => {
    try { setCmp((await api.get('/patients/me/insights/compare', { params: { a: pick[0], b: pick[1] } })).data.data); } catch (e) { alert(err(e)); }
  };
  const analysed = (list || []).filter(r => r.status === 'done');

  return (
    <div className="cx-card cx-pad">
      <div className="cx-head"><div><h2 className="cx-h2">Your reports</h2><p className="cx-sub">Analyse a lab report to see each value against its range and against your previous report. Tick two analysed reports to compare them.</p></div>
        <div style={{ display: 'flex', gap: 8 }}>
          {pick.length === 2 && <button className="cx-btn pri sm" onClick={compare}><GitCompare size={14} /> Compare</button>}
          <button className="cx-btn sm" onClick={() => onNav('/records')}><Plus size={14} /> Upload report</button>
        </div></div>
      {isLoading ? <div className="hi-skel" /> : !list?.length ? <div className="hi-empty"><FileText size={28} /><b>No reports yet</b><span>Upload lab reports in My Records and they'll appear here.</span><button className="cx-btn pri" onClick={() => onNav('/records')}>Go to My Records</button></div> :
        <div className="hi-reports">{list.map(r => {
          const e = r.status === 'done' ? ESC[r.escalation] || ESC.none : null;
          return (
            <div key={r.id} className="hi-rep">
              {r.status === 'done' && analysed.length > 1 && <input type="checkbox" aria-label="Select to compare" checked={pick.includes(r.id)} onChange={ev => setPick(p => ev.target.checked ? [...p, r.id].slice(-2) : p.filter(x => x !== r.id))} />}
              <div className="hi-rep-ic"><FlaskConical size={18} /></div>
              <div className="hi-rep-t"><b>{r.test_name || 'Report'}</b><small>{[r.category, d(r.report_date)].filter(Boolean).join(' · ')}{r.status === 'done' ? ` · ${r.values_count} values read` : ''}</small></div>
              {e ? <span className={`cx-chip ${e.cls}`}>{r.escalation === 'routine' ? `${r.out_of_range} out of range` : e.label}</span> : <span className="cx-chip">Not analysed</span>}
              {r.status === 'done'
                ? <button className="cx-btn sm" onClick={() => setOpen(r.id)}><Eye size={14} /> View</button>
                : r.analysable ? <button className="cx-btn soft sm" disabled={!consent || busy === r.id} onClick={() => analyse(r.id)}>{busy === r.id ? <><Loader2 size={14} className="spin" /> Reading…</> : <><Sparkles size={14} /> Analyse</>}</button>
                  : <span className="cx-chip" title="Only PDF and photo reports can be analysed">No file</span>}
            </div>);
        })}</div>}
      {!consent && list?.length ? <p className="hi-limit"><Lock size={12} /> Allow AI analysis at the top of this page to analyse reports.</p> : null}
      {open && <ReportModal id={open} onClose={() => setOpen(null)} onReanalyse={() => analyse(open)} busy={busy === open} />}
      {cmp && <CompareModal c={cmp} onClose={() => setCmp(null)} />}
    </div>
  );
}

function RangeBar({ v }: { v: any }) {
  if (v.value == null || (v.ref_low == null && v.ref_high == null)) return null;
  const lo = v.ref_low ?? 0, hi = v.ref_high ?? (lo * 2 || 1);
  const span = (hi - lo) || 1, min = lo - span * 0.6, max = hi + span * 0.6;
  const pct = (x: number) => Math.max(0, Math.min(100, ((x - min) / (max - min)) * 100));
  return (
    <div className="hi-range" aria-hidden>
      <i className="band" style={{ left: `${pct(v.ref_low ?? min)}%`, width: `${pct(hi) - pct(v.ref_low ?? min)}%` }} />
      <i className={`dot ${v.flag}`} style={{ left: `${pct(v.value)}%` }} />
    </div>
  );
}

function ReportModal({ id, onClose, onReanalyse, busy }: { id: string; onClose: () => void; onReanalyse: () => void; busy: boolean }) {
  const { data: a, isLoading } = useQuery({ queryKey: ['hi-report', id], queryFn: async () => (await api.get(`/patients/me/insights/reports/${id}`)).data.data });
  const groups = useMemo(() => {
    const g = new Map<string, any[]>();
    for (const v of a?.values || []) { const k = v.group || 'Other'; g.set(k, [...(g.get(k) || []), v]); }
    return [...g.entries()];
  }, [a]);
  return (
    <Modal wide title={a?.record?.test_name || 'Report'} onClose={onClose}>
      {isLoading || !a ? <div className="hi-skel" /> : <>
        <div className="hi-meta">{[a.lab_name, d(a.report_date), `analysed ${new Date(a.analysed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`].filter(Boolean).join(' · ')}
          <button className="cx-link" style={{ marginLeft: 'auto' }} disabled={busy} onClick={onReanalyse}><RefreshCw size={12} /> {busy ? 'Reading…' : 'Read again'}</button></div>
        <div className={`hi-banner ${ESC[a.escalation]?.cls || 'ok'} sm`}>{a.escalation === 'none' ? <ShieldCheck size={16} /> : <AlertTriangle size={16} />}<div><b>{ESC[a.escalation]?.label}</b><span>{a.escalation_text}{a.escalation_reasons?.length ? ` (${a.escalation_reasons.join('; ')})` : ''}</span></div></div>
        {a.summary && <p className="hi-text">{a.summary}</p>}
        {a.notable?.length > 0 && <div className="hi-notable">{a.notable.map((n: any, i: number) => <div key={i}><b>{n.test}</b><span>{n.explanation}</span></div>)}</div>}
        {groups.map(([g, vals]) => (
          <div key={g} className="hi-vgroup">
            <h4>{g}</h4>
            <div className="hi-vtable">
              <div className="hi-vrow head"><span>Test</span><span>Result</span><span>Range</span><span>vs last</span></div>
              {vals.map((v: any, i: number) => {
                const ch = v.previous && v.value != null ? v.value - v.previous.value : null;
                return (
                  <div key={i} className={`hi-vrow ${v.flag}`}>
                    <span><b>{v.canonical || v.name}</b>{v.canonical && v.canonical.toLowerCase() !== String(v.name).toLowerCase() && <small>{v.name}</small>}</span>
                    <span className="res"><b>{v.value != null ? fmt(v.value) : v.value_text}</b> {v.unit}{['high', 'low'].includes(v.flag) && <em className={v.escalation === 'urgent' ? 'u' : ''}>{v.flag === 'high' ? 'High' : 'Low'}</em>}<RangeBar v={v} /></span>
                    <span className="muted">{v.ref_low != null && v.ref_high != null ? `${fmt(v.ref_low)}–${fmt(v.ref_high)}` : v.ref_text || (v.ref_high != null ? `< ${fmt(v.ref_high)}` : v.ref_low != null ? `> ${fmt(v.ref_low)}` : '—')}</span>
                    <span className="muted">{v.previous ? <>{ch! > 0 ? <TrendingUp size={13} /> : ch! < 0 ? <TrendingDown size={13} /> : <Minus size={13} />} {fmt(v.previous.value)} <small>{d(v.previous.date)}</small></> : '—'}</span>
                  </div>);
              })}
            </div>
          </div>
        ))}
        <p className="hi-limit"><Info size={13} /> {a.limitation} Check values against your printed report.</p>
      </>}
    </Modal>
  );
}

function CompareModal({ c, onClose }: { c: any; onClose: () => void }) {
  const tone: Record<string, string> = { 'now out of range': 'bad', 'still out of range': 'warn', 'back in range': 'ok', new: 'pri', 'in range': '', 'not repeated': '' };
  return (
    <Modal wide title="Compare reports" onClose={onClose}>
      <div className="hi-meta"><b>{c.before.name}</b>&nbsp;{d(c.before.date)} → <b>&nbsp;{c.after.name}</b>&nbsp;{d(c.after.date)}</div>
      <div className="hi-vtable cmp">
        <div className="hi-vrow head"><span>Test</span><span>{d(c.before.date)}</span><span>{d(c.after.date)}</span><span>Change</span></div>
        {c.rows.map((r: any) => (
          <div key={r.key} className="hi-vrow">
            <span><b>{r.name}</b><small><span className={`cx-chip ${tone[r.status]}`}>{r.status}</span></small></span>
            <span>{r.before ? <>{r.before.value != null ? fmt(r.before.value) : r.before.text} <small>{r.before.unit}</small></> : '—'}</span>
            <span>{r.after ? <><b>{r.after.value != null ? fmt(r.after.value) : r.after.text}</b> <small>{r.after.unit}</small></> : '—'}</span>
            <span className="muted">{r.change != null ? `${r.change > 0 ? '+' : ''}${fmt(r.change)}${r.change_pct != null ? ` (${r.change_pct > 0 ? '+' : ''}${r.change_pct}%)` : ''}` : '—'}</span>
          </div>))}
      </div>
      <p className="hi-limit"><Info size={13} /> Labs can use different methods and ranges; small changes are often not meaningful. Discuss trends with your doctor.</p>
    </Modal>
  );
}

/* ── Trends ──────────────────────────────────────────────────────────── */
function Spark({ pts, lo, hi, w = 220, h = 56 }: { pts: { value: number; flag?: string }[]; lo?: number | null; hi?: number | null; w?: number; h?: number }) {
  if (!pts.length) return null;
  const vals = pts.map(p => p.value).concat(lo != null ? [lo] : [], hi != null ? [hi] : []);
  const min = Math.min(...vals), max = Math.max(...vals), pad = (max - min) * 0.15 || 1;
  const Y = (v: number) => h - 6 - ((v - (min - pad)) / ((max + pad) - (min - pad))) * (h - 12);
  const X = (i: number) => (pts.length === 1 ? w / 2 : 8 + (i / (pts.length - 1)) * (w - 16));
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="hi-spark" aria-hidden>
      {(lo != null || hi != null) && <rect x="0" width={w} y={Y(hi ?? max + pad)} height={Math.max(2, Y(lo ?? min - pad) - Y(hi ?? max + pad))} fill="#0E9F6E" opacity=".09" />}
      {pts.length > 1 && <polyline fill="none" stroke="#5B3BEA" strokeWidth="2" points={pts.map((p, i) => `${X(i)},${Y(p.value)}`).join(' ')} />}
      {pts.map((p, i) => <circle key={i} cx={X(i)} cy={Y(p.value)} r="3.5" fill={p.flag === 'high' || p.flag === 'low' ? '#E11D48' : '#5B3BEA'} stroke="#fff" strokeWidth="1.5" />)}
    </svg>
  );
}

function TrendsTab({ onTab }: { onTab: (t: Tab) => void }) {
  const { data: bio } = useQuery({ queryKey: ['hi-bio'], queryFn: async () => (await api.get('/patients/me/insights/biomarkers')).data.data as any[] });
  const [days, setDays] = useState(90);
  const { data: vit } = useQuery({ queryKey: ['hi-vit', days], queryFn: async () => (await api.get('/patients/me/insights/vitals', { params: { days } })).data.data });
  const groups = useMemo(() => { const g = new Map<string, any[]>(); for (const b of bio || []) g.set(b.group, [...(g.get(b.group) || []), b]); return [...g.entries()]; }, [bio]);
  const Dir = ({ b }: { b: any }) => !b.direction ? <span className="cx-chip">1 result</span> : b.direction === 'better' ? <span className="cx-chip ok"><TrendingDown size={12} style={{ transform: b.change > 0 ? 'scaleY(-1)' : '' }} /> Improving</span> : b.direction === 'worse' ? <span className="cx-chip bad"><TrendingUp size={12} style={{ transform: b.change < 0 ? 'scaleY(-1)' : '' }} /> Moving away</span> : <span className="cx-chip"><Minus size={12} /> Stable</span>;
  return (
    <>
      <div className="cx-card cx-pad">
        <div className="cx-head"><div><h2 className="cx-h2">Lab results over time</h2><p className="cx-sub">From your analysed reports. The green band is the reference range; red dots are outside it.</p></div></div>
        {!bio ? <div className="hi-skel" /> : !bio.length ? <div className="hi-empty"><FlaskConical size={28} /><b>No lab values yet</b><span>Analyse your lab reports to see results over time.</span><button className="cx-btn pri" onClick={() => onTab('reports')}>Analyse reports</button></div> :
          groups.map(([g, list]) => (
            <div key={g} className="hi-vgroup"><h4>{g}</h4>
              <div className="hi-trends">{list.map(b => (
                <div key={b.key} className="hi-trend">
                  <div className="hi-trend-h"><b>{b.name}</b><Dir b={b} /></div>
                  <div className="hi-trend-v"><b>{fmt(b.latest.value)}</b> {b.unit} <small>{d(b.latest.date)}</small></div>
                  <Spark pts={b.points} lo={b.ref_low} hi={b.ref_high} />
                  <small className="muted">Range {rangeText(b.ref_low, b.ref_high)} {b.unit}{b.previous ? ` · was ${fmt(b.previous.value)} on ${d(b.previous.date)}` : ''}</small>
                </div>))}</div>
            </div>))}
      </div>
      <div className="cx-card cx-pad" style={{ marginTop: 16 }}>
        <div className="cx-head"><div><h2 className="cx-h2">Home readings</h2><p className="cx-sub">From Health Tracker.</p></div>
          <select className="cx-input" style={{ width: 'auto' }} value={days} onChange={e => setDays(Number(e.target.value))}><option value={30}>30 days</option><option value={90}>90 days</option><option value={180}>6 months</option><option value={365}>1 year</option></select></div>
        {!vit ? <div className="hi-skel" /> : !vit.vitals.length ? <div className="hi-mini-empty">No readings in this period. Log them in Health Tracker.</div> :
          <div className="hi-trends">{vit.vitals.map((v: any) => (
            <div key={v.kind} className="hi-trend">
              <div className="hi-trend-h"><b>{VITAL[v.kind] || v.kind}</b><span className={`cx-chip ${v.in_range_pct >= 80 ? 'ok' : v.in_range_pct >= 50 ? 'warn' : 'bad'}`}>{v.in_range_pct}% in range</span></div>
              <div className="hi-trend-v"><b>{v.average}{v.average2 != null ? `/${v.average2}` : ''}</b> {v.unit} <small>average of {v.count}</small></div>
              <Spark pts={v.series.map((s: any) => ({ value: s.value }))} />
              <small className="muted">Latest {fmt(v.latest.value)}{v.latest.value2 != null ? `/${v.latest.value2}` : ''} · {v.latest.status?.label}{v.trend ? ` · ${v.trend.change > 0 ? 'up' : v.trend.change < 0 ? 'down' : 'flat'} ${Math.abs(v.trend.change)} over the period` : ''}</small>
            </div>))}</div>}
      </div>
    </>
  );
}

/* ── Conditions ──────────────────────────────────────────────────────── */
function ConditionsTab() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['hi-cond'], queryFn: async () => (await api.get('/patients/me/insights/conditions')).data.data });
  const [add, setAdd] = useState<any>(null);
  const [edit, setEdit] = useState<any>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['hi-cond'] }); qc.invalidateQueries({ queryKey: ['hi-overview'] }); };
  const save = async (body: any) => { try { await api.post('/patients/me/insights/conditions', body); setAdd(null); refresh(); } catch (e) { alert(err(e)); } };
  const patch = async (id: number, body: any) => { try { await api.patch(`/patients/me/insights/conditions/${id}`, body); setEdit(null); refresh(); } catch (e) { alert(err(e)); } };
  const del = async (id: number) => { if (!confirm('Stop tracking this condition?')) return; await api.delete(`/patients/me/insights/conditions/${id}`).catch(() => {}); refresh(); };
  return (
    <div className="cx-card cx-pad">
      <div className="cx-head"><div><h2 className="cx-h2">Conditions you're managing</h2><p className="cx-sub">Each condition shows the tests and readings that matter for it, against a target. Targets shown are general; use your doctor's target if it differs.</p></div>
        <button className="cx-btn pri sm" onClick={() => setAdd({ name: '', key: '', status: 'active', since: '' })}><Plus size={14} /> Add condition</button></div>
      {data?.suggested?.length > 0 && (
        <div className="hi-banner pri sm"><HeartPulse size={16} /><div><b>From your medical history</b><span>{data.suggested.map((s: any) => s.name).join(', ')}</span></div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{data.suggested.map((s: any) => <button key={s.name} className="cx-btn sm" onClick={() => save({ name: s.name, key: s.key })}><Plus size={12} /> Track {s.name}</button>)}</div></div>
      )}
      {!data ? <div className="hi-skel" /> : !data.conditions.length ? <div className="hi-empty"><HeartPulse size={28} /><b>No conditions tracked</b><span>Add a long-term condition such as diabetes, high blood pressure or thyroid to follow it over time.</span></div> :
        data.conditions.map((c: any) => (
          <div key={c.id} className="hi-cond">
            <div className="hi-cond-h">
              <div><b>{c.name}</b><small>{[c.since && `since ${d(c.since)}`, c.source === 'doctor' ? 'added by doctor' : null].filter(Boolean).join(' · ')}</small></div>
              <select className="cx-input sm" value={c.status} onChange={e => patch(c.id, { status: e.target.value })}><option value="active">Active</option><option value="controlled">Controlled</option><option value="resolved">Resolved</option></select>
              <button className="cx-btn sm" onClick={() => setEdit({ ...c, t: { ...c.custom_targets } })}>Targets</button>
              <button className="cx-btn sm danger" aria-label="Stop tracking" onClick={() => del(c.id)}><Trash2 size={13} /></button>
            </div>
            {!c.key ? <p className="cx-sub">We don't have a tracking template for this condition; it is still included in your summary.</p> :
              <div className="hi-cond-grid">
                {c.markers.map((m: any) => (
                  <div key={m.key} className={`hi-cm ${(() => { if (!m.latest) return ''; const ok = meets(m.target, m.latest.value); return ok === true ? 'met' : ok === false ? 'out' : ['high', 'low'].includes(m.latest.flag) ? 'out' : ''; })()}`}>
                    <small>{m.name}</small>
                    <b>{m.latest ? `${fmt(m.latest.value)} ${m.unit}` : '—'}</b>
                    <span>{m.latest ? d(m.latest.date) : 'no result yet'}{m.direction === 'better' ? ' · improving' : m.direction === 'worse' ? ' · moving away' : ''}{m.latest && m.target && meets(m.target, m.latest.value) === true && ['high', 'low'].includes(m.latest.flag) ? ' · outside lab range' : ''}</span>
                    {m.target && <em>Target {m.target}{meets(m.target, m.latest?.value) === true ? ' ✓' : ''}</em>}
                  </div>))}
                {c.vitals.map((v: any) => (
                  <div key={v.kind} className={`hi-cm vit ${meets(v.target, v.average, v.average2) === false ? 'out' : meets(v.target, v.average, v.average2) ? 'met' : ''}`}>
                    <small>{VITAL[v.kind] || v.kind} (avg, 90 days)</small>
                    <b>{v.average != null ? `${v.average}${v.average2 != null ? `/${v.average2}` : ''} ${v.unit}` : '—'}</b>
                    <span>{v.in_range_pct != null ? `${v.in_range_pct}% of readings in range` : 'no readings'}</span>
                    {v.target && <em>Target {v.target}</em>}
                  </div>))}
              </div>}
          </div>))}
      {add && (
        <Modal title="Track a condition" onClose={() => setAdd(null)}>
          <label className="cx-label">Common conditions</label>
          <div className="hi-chips">{(data?.known || []).map((k: any) => <button key={k.key} className={add.key === k.key ? 'on' : ''} onClick={() => setAdd({ ...add, key: k.key, name: k.label })}>{k.label}</button>)}</div>
          <label className="cx-label" style={{ marginTop: 12 }}>Name</label>
          <input className="cx-input" value={add.name} onChange={e => setAdd({ ...add, name: e.target.value })} placeholder="e.g. Type 2 diabetes" />
          <label className="cx-label" style={{ marginTop: 12 }}>Since (optional)</label>
          <input type="date" className="cx-input" value={add.since} onChange={e => setAdd({ ...add, since: e.target.value })} />
          <div className="hi-actions"><button className="cx-btn" onClick={() => setAdd(null)}>Cancel</button><button className="cx-btn pri" disabled={!add.name.trim()} onClick={() => save(add)}>Track</button></div>
        </Modal>
      )}
      {edit && (
        <Modal title={`Targets · ${edit.name}`} onClose={() => setEdit(null)}>
          <p className="cx-sub" style={{ marginTop: 0 }}>Enter the targets your doctor gave you. Leave blank to use the general target.</p>
          {[...edit.markers.map((m: any) => [m.key, m.name, edit.targets[m.key]]), ...edit.vitals.map((v: any) => [v.kind, VITAL[v.kind] || v.kind, edit.targets[v.kind]])].map(([k, label, general]: any) => (
            <div key={k} className="hi-target"><span>{label}</span><input className="cx-input sm" placeholder={general || 'e.g. < 7%'} value={edit.t[k] || ''} onChange={e => setEdit({ ...edit, t: { ...edit.t, [k]: e.target.value } })} /></div>))}
          <div className="hi-actions"><button className="cx-btn" onClick={() => setEdit(null)}>Cancel</button><button className="cx-btn pri" onClick={() => patch(edit.id, { targets: edit.t })}>Save targets</button></div>
        </Modal>
      )}
    </div>
  );
}

/* ── Sharing ─────────────────────────────────────────────────────────── */
const ACTION: Record<string, string> = { viewed_record: 'Viewed a report', viewed_summary: 'Viewed your shared summary', viewed_insights: 'Viewed your results and conditions', shared: 'Shared records', share_revoked: 'Stopped sharing', auto_share_on: 'Consultation sharing turned on', auto_share_off: 'Consultation sharing turned off' };
function SharingTab() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['hi-share'], queryFn: async () => (await api.get('/patients/me/insights/sharing')).data.data });
  const { data: recs } = useQuery({ queryKey: ['hi-reports'], queryFn: async () => (await api.get('/patients/me/insights/reports')).data.data as any[] });
  const [form, setForm] = useState<any>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['hi-share'] });
  const toggle = async (v: boolean) => { await api.put('/patients/me/insights/sharing/auto', { enabled: v }).catch(e => alert(err(e))); refresh(); };
  const create = async () => { try { await api.post('/patients/me/insights/sharing', form); setForm(null); refresh(); } catch (e) { alert(err(e)); } };
  const revoke = async (id: number) => { if (!confirm('Stop sharing with this doctor?')) return; await api.delete(`/patients/me/insights/sharing/${id}`).catch(e => alert(err(e))); refresh(); };
  if (!data) return <div className="cx-card cx-pad"><div className="hi-skel" /></div>;
  const active = data.shares.filter((s: any) => s.active);
  return (
    <div className="hi-grid">
      <div>
        <div className="cx-card cx-pad">
          <div className="hi-toggle">
            <div><b>Share my records with doctors I'm consulting</b><span>Doctors can see your uploaded reports and results from when you book until {data.consult_days} days after the consultation. Turn off to share only what you choose.</span></div>
            <button role="switch" aria-checked={data.auto_share} className={`hi-switch ${data.auto_share ? 'on' : ''}`} onClick={() => toggle(!data.auto_share)}><i /></button>
          </div>
        </div>
        <div className="cx-card cx-pad" style={{ marginTop: 16 }}>
          <div className="cx-head"><div><h2 className="cx-h2">Shared by you</h2><p className="cx-sub">Records and summaries you've shared with a specific doctor.</p></div>
            <button className="cx-btn pri sm" disabled={!data.doctors.length} onClick={() => setForm({ doctor_id: data.doctors[0]?.id, scope: 'all', record_ids: [], days: 30 })}><Share2 size={14} /> Share records</button></div>
          {active.length ? <div className="hi-list">{active.map((s: any) => (
            <div key={s.id} className="hi-li"><div><b>{s.doctor}</b><small>{s.scope === 'all' ? 'All records and results' : s.scope === 'summary' ? 'A doctor-ready summary' : `${s.record_ids.length} selected record${s.record_ids.length === 1 ? '' : 's'}`} · {s.expires_at ? `until ${new Date(s.expires_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : 'no end date'}</small></div>
              <button className="cx-btn sm danger" onClick={() => revoke(s.id)}>Stop sharing</button></div>))}</div>
            : <div className="hi-mini-empty">Nothing shared individually.</div>}
        </div>
      </div>
      <div className="cx-card cx-pad">
        <h2 className="cx-h2">Who opened your records</h2>
        <p className="cx-sub">Every time a doctor views your reports or summary, it's listed here.</p>
        {data.log.length ? <div className="hi-list">{data.log.map((l: any, i: number) => (
          <div key={i} className="hi-li"><Eye size={15} color="#6E7491" /><div><b>{l.action.startsWith('viewed') ? l.doctor || 'A doctor' : 'You'}</b><small>{ACTION[l.action] || l.action}{!l.action.startsWith('viewed') && l.doctor ? ` with ${l.doctor}` : ''}{l.test_name ? `: ${l.test_name}` : ''} · {new Date(l.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small></div></div>))}</div>
          : <div className="hi-mini-empty">No one has opened your records yet.</div>}
      </div>
      {form && (
        <Modal title="Share records with a doctor" onClose={() => setForm(null)}>
          <label className="cx-label">Doctor</label>
          <select className="cx-input" value={form.doctor_id} onChange={e => setForm({ ...form, doctor_id: e.target.value })}>{data.doctors.map((x: any) => <option key={x.id} value={x.id}>{x.full_name} · {x.medical_system}{x.last_visit ? ` · last visit ${d(x.last_visit)}` : ''}</option>)}</select>
          <label className="cx-label" style={{ marginTop: 12 }}>What to share</label>
          <div className="hi-chips"><button className={form.scope === 'all' ? 'on' : ''} onClick={() => setForm({ ...form, scope: 'all' })}>All records and results</button><button className={form.scope === 'selected' ? 'on' : ''} onClick={() => setForm({ ...form, scope: 'selected' })}>Selected reports</button></div>
          {form.scope === 'selected' && <div className="hi-picks">{(recs || []).map((r: any) => (
            <label key={r.id}><input type="checkbox" checked={form.record_ids.includes(r.id)} onChange={e => setForm({ ...form, record_ids: e.target.checked ? [...form.record_ids, r.id] : form.record_ids.filter((x: string) => x !== r.id) })} /> {r.test_name} <small>{d(r.report_date)}</small></label>))}</div>}
          <label className="cx-label" style={{ marginTop: 12 }}>For how long</label>
          <div className="hi-chips">{[7, 30, 90, 365].map(n => <button key={n} className={form.days === n ? 'on' : ''} onClick={() => setForm({ ...form, days: n })}>{n === 365 ? '1 year' : `${n} days`}</button>)}</div>
          <div className="hi-actions"><button className="cx-btn" onClick={() => setForm(null)}>Cancel</button><button className="cx-btn pri" disabled={form.scope === 'selected' && !form.record_ids.length} onClick={create}>Share</button></div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, children, onClose, wide }: { title: string; children: any; onClose: () => void; wide?: boolean }) {
  return (
    <div className="hi-modal" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={`hi-dialog ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <div className="hi-dialog-h"><h3>{title}</h3><button aria-label="Close" onClick={onClose}><X size={18} /></button></div>
        <div className="hi-dialog-b">{children}</div>
      </div>
    </div>
  );
}

const HI_CSS = `
.hi .spin{animation:hispin 1s linear infinite}@keyframes hispin{to{transform:rotate(360deg)}}
.hi-hero{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(280px,1fr);gap:24px;align-items:center;border-radius:26px;padding:28px clamp(20px,3vw,36px);background:var(--cx-grad);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:16px}
.hi-hero h1{font-size:clamp(24px,2.6vw,32px);font-weight:850;letter-spacing:-.03em;margin:8px 0 8px;line-height:1.15}
.hi-hero p{margin:0;font-size:14px;line-height:1.6;opacity:.92;max-width:620px}
.hi-kick{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;background:rgba(255,255,255,.16);padding:5px 10px;border-radius:999px}
.hi-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.hi-stats>div{background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:12px 14px}
.hi-stats b{display:block;font-size:20px;font-weight:850;letter-spacing:-.02em}.hi-stats span{font-size:12px;opacity:.85}
.hi-banner{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:13px 16px;border-radius:16px;margin-bottom:12px;font-size:13px;border:1px solid}
.hi-banner>div{flex:1;min-width:200px}.hi-banner b{display:block;font-size:13.5px}.hi-banner span{color:inherit;opacity:.9}
.hi-banner.pri{background:var(--cx-pri-soft);border-color:#D9CFFF;color:#3B22B8}
.hi-banner.bad{background:var(--cx-bad-soft);border-color:#F8C9D4;color:#9F1239}
.hi-banner.warn{background:var(--cx-warn-soft);border-color:#FCD9A0;color:#8A4B06}
.hi-banner.ok{background:var(--cx-ok-soft);border-color:#B7EBD3;color:#05603A}
.hi-banner.sm{padding:10px 13px;margin:10px 0}
.hi-tabs{display:flex;gap:6px;overflow-x:auto;margin:6px 0 16px;padding-bottom:2px}
.hi-tabs button{display:inline-flex;align-items:center;gap:7px;border:1.5px solid var(--cx-line);background:#fff;color:var(--cx-ink2);font-weight:750;font-size:13.5px;padding:9px 15px;border-radius:12px;cursor:pointer;white-space:nowrap}
.hi-tabs button.on{background:var(--cx-ink);border-color:var(--cx-ink);color:#fff}
.hi-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(280px,1fr);gap:16px;align-items:start}
.hi-side{display:flex;flex-direction:column;gap:16px}
.hi-skel{height:160px;border-radius:14px;background:linear-gradient(90deg,#F1F2F8,#F8F9FC,#F1F2F8);background-size:200% 100%;animation:hisk 1.2s infinite}@keyframes hisk{to{background-position:-200% 0}}
.hi-empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:34px 16px;color:var(--cx-muted);font-size:13.5px}
.hi-empty svg{color:var(--cx-pri)}.hi-empty b{color:var(--cx-ink);font-size:15px}.hi-empty span{max-width:420px;line-height:1.55}.hi-empty .cx-btn{margin-top:6px}
.hi-mini-empty{font-size:13px;color:var(--cx-muted);padding:10px 0}
.hi-meta{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--cx-muted);margin-bottom:10px;flex-wrap:wrap}
.hi-headline{font-size:15.5px;font-weight:700;line-height:1.5;margin:4px 0 14px;padding:12px 14px;background:var(--cx-soft);border-radius:14px}
.hi-sec{margin-bottom:14px}.hi-sec h3{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--cx-muted);margin:0 0 8px;font-weight:800}
.hi-sec ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}
.hi-sec li{font-size:14px;line-height:1.55;padding-left:16px;position:relative}
.hi-sec li:before{content:'';position:absolute;left:2px;top:9px;width:6px;height:6px;border-radius:50%;background:#C9BEFF}
.hi-sec li.att:before{background:var(--cx-bad)}
.hi-sec.q li:before{background:var(--cx-pri)}
.hi-srcs{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}
.hi-src{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:650;color:var(--cx-ink2);background:#fff;border:1px solid var(--cx-line);border-radius:8px;padding:2px 7px}
.hi-limit{display:flex;gap:6px;align-items:flex-start;font-size:12px;color:var(--cx-muted);line-height:1.5;margin:12px 0 0}
.hi-limit svg{flex-shrink:0;margin-top:2px}
.hi-list{display:flex;flex-direction:column;margin-top:8px}
.hi-li{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--cx-line)}.hi-li:first-child{border-top:0}
.hi-li>div{flex:1;min-width:0}.hi-li b{display:block;font-size:13.5px}.hi-li small{display:block;font-size:12px;color:var(--cx-muted)}
.hi-reports{display:flex;flex-direction:column}
.hi-rep{display:flex;align-items:center;gap:12px;padding:12px 4px;border-top:1px solid var(--cx-line)}.hi-rep:first-child{border-top:0}
.hi-rep input{width:17px;height:17px;accent-color:var(--cx-pri)}
.hi-rep-ic{width:38px;height:38px;border-radius:12px;background:var(--cx-pri-soft);color:var(--cx-pri);display:grid;place-items:center;flex-shrink:0}
.hi-rep-t{flex:1;min-width:0}.hi-rep-t b{display:block;font-size:14px}.hi-rep-t small{font-size:12px;color:var(--cx-muted)}
.hi-text{font-size:14px;line-height:1.6;margin:8px 0 12px}
.hi-notable{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;margin-bottom:14px}
.hi-notable>div{background:var(--cx-soft);border-radius:14px;padding:11px 13px;font-size:13px;line-height:1.5}.hi-notable b{display:block;margin-bottom:3px}
.hi-vgroup{margin-top:14px}.hi-vgroup h4{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--cx-muted);margin:0 0 8px;font-weight:800}
.hi-vtable{border:1px solid var(--cx-line);border-radius:14px;overflow:hidden}
.hi-vrow{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1.3fr) minmax(0,.9fr) minmax(0,1fr);gap:10px;align-items:center;padding:10px 14px;border-top:1px solid var(--cx-line);font-size:13px}
.hi-vrow:first-child{border-top:0}
.hi-vrow.head{background:var(--cx-soft);font-size:11.5px;font-weight:800;color:var(--cx-muted);text-transform:uppercase;letter-spacing:.05em}
.hi-vrow small{display:block;font-size:11.5px;color:var(--cx-muted)}
.hi-vrow .muted{color:var(--cx-muted);display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.hi-vrow.high,.hi-vrow.low{background:#FFFAFB}
.hi-vrow .res em{font-style:normal;font-size:11px;font-weight:800;color:var(--cx-warn);background:var(--cx-warn-soft);border-radius:6px;padding:1px 6px;margin-left:6px}
.hi-vrow .res em.u{color:#fff;background:var(--cx-bad)}
.hi-range{position:relative;height:6px;border-radius:99px;background:#EEF0F6;margin-top:6px;max-width:160px}
.hi-range .band{position:absolute;top:0;bottom:0;background:#BDEBD5;border-radius:99px}
.hi-range .dot{position:absolute;top:50%;width:10px;height:10px;border-radius:50%;transform:translate(-50%,-50%);background:var(--cx-ok);border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.08)}
.hi-range .dot.high,.hi-range .dot.low{background:var(--cx-bad)}
.hi-trends{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.hi-trend{border:1px solid var(--cx-line);border-radius:16px;padding:13px 14px;display:flex;flex-direction:column;gap:4px}
.hi-trend-h{display:flex;justify-content:space-between;align-items:center;gap:8px}.hi-trend-h b{font-size:14px}
.hi-trend-v{font-size:13px;color:var(--cx-ink2)}.hi-trend-v b{font-size:20px;font-weight:850;color:var(--cx-ink);letter-spacing:-.02em}.hi-trend-v small{color:var(--cx-muted);margin-left:4px}
.hi-trend .muted{font-size:11.5px;color:var(--cx-muted)}
.hi-spark{width:100%;height:56px}
.hi-cond{border:1px solid var(--cx-line);border-radius:16px;padding:14px;margin-top:12px}
.hi-cond-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}
.hi-cond-h>div{flex:1;min-width:160px}.hi-cond-h b{display:block;font-size:15px}.hi-cond-h small{font-size:12px;color:var(--cx-muted)}
.hi-cond-h select{width:auto}
.cx-input.sm{padding:7px 10px;font-size:13px;border-radius:10px}
.hi-cond-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px}
.hi-cm{background:var(--cx-soft);border-radius:14px;padding:11px 12px;display:flex;flex-direction:column;gap:2px}
.hi-cm small{font-size:11.5px;color:var(--cx-muted);font-weight:700}.hi-cm b{font-size:17px;letter-spacing:-.01em}.hi-cm span{font-size:11.5px;color:var(--cx-muted)}
.hi-cm em{font-style:normal;font-size:11px;font-weight:750;color:var(--cx-pri);margin-top:2px}
.hi-cm.out{background:var(--cx-bad-soft)}.hi-cm.out b{color:#9F1239}
.hi-cm.vit{background:#EEF6FF}
.hi-cm.met{background:var(--cx-ok-soft)}.hi-cm.met b{color:#05603A}
.hi-chips{display:flex;gap:6px;flex-wrap:wrap}
.hi-chips button{border:1.5px solid var(--cx-line);background:#fff;color:var(--cx-ink2);font-weight:650;font-size:12.5px;padding:7px 12px;border-radius:999px;cursor:pointer}
.hi-chips button.on{background:var(--cx-pri);border-color:var(--cx-pri);color:#fff}
.hi-target{display:grid;grid-template-columns:1fr 160px;gap:10px;align-items:center;padding:6px 0;font-size:13.5px}
.hi-picks{display:flex;flex-direction:column;gap:6px;max-height:200px;overflow:auto;margin-top:10px;padding:8px;border:1px solid var(--cx-line);border-radius:12px}
.hi-picks label{display:flex;gap:8px;align-items:center;font-size:13.5px}.hi-picks small{color:var(--cx-muted)}
.hi-toggle{display:flex;gap:16px;align-items:center}.hi-toggle>div{flex:1}.hi-toggle b{display:block;font-size:15px}.hi-toggle span{font-size:13px;color:var(--cx-muted);line-height:1.5}
.hi-switch{width:48px;height:28px;border-radius:99px;border:0;background:#D6D9E6;position:relative;cursor:pointer;flex-shrink:0}
.hi-switch i{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:left .15s;box-shadow:0 1px 3px rgba(0,0,0,.2)}
.hi-switch.on{background:var(--cx-ok)}.hi-switch.on i{left:23px}
.hi-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px;flex-wrap:wrap}
.hi-modal{position:fixed;inset:0;background:rgba(15,18,40,.45);display:flex;align-items:flex-start;justify-content:center;padding:5vh 14px;z-index:2000;overflow:auto}
.hi-dialog{background:#fff;border-radius:20px;width:100%;max-width:560px;box-shadow:0 30px 80px rgba(15,18,40,.3)}
.hi-dialog.wide{max-width:900px}
.hi-dialog-h{display:flex;justify-content:space-between;align-items:center;padding:16px 20px;border-bottom:1px solid var(--cx-line)}
.hi-dialog-h h3{margin:0;font-size:17px;font-weight:800}.hi-dialog-h button{border:0;background:var(--cx-soft);border-radius:10px;width:34px;height:34px;display:grid;place-items:center;cursor:pointer}
.hi-dialog-b{padding:16px 20px 20px}
@media(max-width:980px){.hi-hero,.hi-grid{grid-template-columns:1fr}}
@media(max-width:640px){
  .hi-vrow{grid-template-columns:1fr 1fr;row-gap:4px}.hi-vrow.head{display:none}
  .hi-rep{flex-wrap:wrap}.hi-rep-t{flex-basis:calc(100% - 60px)}
  .hi-target{grid-template-columns:1fr}
}
`;
