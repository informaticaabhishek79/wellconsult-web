import { useState } from 'react';
import { Bot, AlertTriangle, ShieldAlert, Coins, Users, Timer, Star, ClipboardList, Pill as PillIcon, Siren, Activity, Server, Database, Cpu, Clock, CheckCircle2, XCircle, FileText, Eye, ScrollText, UserCog, LifeBuoy } from 'lucide-react';
import LegalPagesAdmin from '../LegalPagesAdmin';
import LegalPage from '../LegalPage';
import { useGet, Kpis, Card, Tabs, Table, Pill, Notice, LineChart, BarChart, BarList, date, dateTime, num, ago, Empty } from './ui';
import type { Nav } from './types';

/* ── Veda AI monitoring ── */
export function Veda() {
  const [days, setDays] = useState(30);
  const { data } = useGet(['adm-veda', days], '/admin/console/veda', { params: { days }, refetch: 120_000 });
  const t = data?.totals || {};
  const daily: any[] = data?.daily || [];
  return (
    <>
      {data && !data.configured && <Notice tone="red"><AlertTriangle size={14} /> Veda is not configured on the server (ANTHROPIC_API_KEY is missing), so patients can't use it.</Notice>}
      <div className="ad-hello"><p><b>Veda AI</b> · model {data?.model || '—'} · usage is recorded from this release onwards.</p>
        <Tabs value={String(days)} onChange={v => setDays(Number(v))} items={[{ id: '7', label: '7 days' }, { id: '30', label: '30 days' }, { id: '90', label: '90 days' }]} /></div>
      <Kpis items={[
        { label: 'Conversations', value: num(t.requests), Icon: Bot, color: '#2F6FED', sub: <>{num(t.users)} people</> },
        { label: 'Failures', value: num(t.failures), Icon: XCircle, color: '#E11D48', sub: t.requests ? `${((t.failures / t.requests) * 100).toFixed(1)}% of requests` : undefined },
        { label: 'Safety escalations', value: num(t.emergencies), Icon: Siren, color: '#BE185D', sub: 'Emergency card shown (112)' },
        { label: 'Estimated cost', value: t.est_cost_usd != null ? `$${Number(t.est_cost_usd).toFixed(2)}` : '—', Icon: Coins, color: '#F97316', sub: <>{num(Number(t.input_tokens || 0) + Number(t.output_tokens || 0))} tokens · avg {t.avg_latency_ms ? `${(t.avg_latency_ms / 1000).toFixed(1)}s` : '—'}</> },
      ]} />
      <section className="ad-row2">
        <Card title="Daily usage">
          {daily.length ? <LineChart labels={daily.map(d => d.day.slice(8))} fullLabels={daily.map(d => date(d.day))}
            series={[{ name: 'Requests', values: daily.map(d => d.requests), color: '#2F6FED' }, { name: 'Failures', values: daily.map(d => d.failures), color: '#E11D48', fill: false }]} />
            : <Empty>No Veda conversations recorded in this period yet.</Empty>}
        </Card>
        <Card title="What Veda did">
          {data?.top_tools?.length ? <BarList rows={data.top_tools.map((x: any) => ({ label: x.tool.replace(/_/g, ' '), v: x.n, c: x.tool === 'flag_emergency' ? '#BE185D' : '#14B8A6' }))} /> : <Empty>No tool use yet.</Empty>}
          <div className="ad-kvs" style={{ marginTop: 12 }}>
            <div className="ad-kv"><span>p95 response time</span><b>{t.p95_latency_ms ? `${(t.p95_latency_ms / 1000).toFixed(1)}s` : '—'}</b></div>
            {(data?.by_model || []).map((m: any) => <div key={m.model} className="ad-kv"><span>{m.model}</span><b>{num(m.requests)} req</b></div>)}
          </div>
        </Card>
      </section>
      <section className="ad-row3">
        <Card title={<><Siren size={16} color="#BE185D" /> Safety escalations</>} right={<span className="ad-pill">Follow up within the hour</span>}>
          <Table rows={data?.escalations} empty="No emergencies flagged." cols={[['When', (e: any) => dateTime(e.created_at)], ['Person', (e: any) => <span>{e.full_name || 'Unknown'}<small className="ad-sub">{e.phone || ''}</small></span>], ['Reason', (e: any) => e.emergency_reason || '—']]} />
        </Card>
        <Card title="Recent failures">
          <Table rows={data?.failures} empty="No failures. 🎉" cols={[['When', (f: any) => ago(f.created_at)], ['Error', (f: any) => <small className="ad-err">{f.error}</small>], ['Model', (f: any) => <small>{f.model || '—'}</small>]]} />
        </Card>
      </section>
      <Card title={<><Bot size={16} color="#7C3AED" /> Veda Assist for doctors</>} right={<span className="ad-pill">{num(data?.doctor_assist?.doctors)} doctors · ${Number(data?.doctor_assist?.est_cost_usd || 0).toFixed(2)}</span>}>
        <Table rows={data?.doctor_assist?.by_kind} empty="Doctors haven't used Veda Assist in this period." cols={[
          ['Feature', (k: any) => ({ brief: 'Pre-consultation brief', draft: 'Record drafting', rx_suggest: 'Prescription suggestions', rx_check: 'Prescription safety check', care_plan: 'Care plan drafts', reply: 'Chat reply drafts' } as any)[k.kind] || k.kind],
          ['Uses', (k: any) => num(k.runs), 'r'], ['Applied', (k: any) => k.kind === 'brief' || k.kind === 'rx_check' ? <span className="ad-muted">—</span> : `${num(k.applied)} (${k.runs ? Math.round(k.applied / k.runs * 100) : 0}%)`, 'r'], ['Doctors', (k: any) => num(k.doctors), 'r'],
        ]} />
      </Card>
      <div className="ad-mini-note">Cost is an estimate from token counts at published per-token prices; check your Anthropic console for the exact bill.</div>
    </>
  );
}

/* ── Clinical quality ── */
export function ClinicalQuality({ go }: Nav) {
  const { data } = useGet(['adm-cq'], '/admin/console/clinical-quality', { refetch: 120_000 });
  const r = data?.reviews || {};
  const list = (v: any) => (Array.isArray(v) ? v : []);
  return (
    <>
      <Kpis items={[
        { label: 'Open clinical tickets', value: num(data?.tickets?.length), Icon: LifeBuoy, color: '#BE185D', onClick: () => go('support') },
        { label: 'Average rating (90 days)', value: r.avg_rating ?? '—', Icon: Star, color: '#F59E0B', sub: <>{num(r.reviews)} reviews · {num(r.low)} low</> },
        { label: 'Red-flag symptoms', value: num(data?.red_flags?.length), Icon: ClipboardList, color: '#E11D48', sub: 'From pre-consultation forms' },
        { label: 'Veda emergencies (30 days)', value: num(data?.veda_emergencies_30d), Icon: Siren, color: '#7C3AED', onClick: () => go('veda') },
      ]} />
      <section className="ad-row3">
        <Card title="Clinical tickets" right={<button className="ad-seeall" onClick={() => go('support')}>Open console</button>}>
          <Table rows={data?.tickets} empty="No open clinical tickets." onRow={() => go('support')} cols={[['Ticket', (t: any) => <span><b>{t.subject}</b><small className="ad-sub">{t.ref} · {t.user_name}</small></span>], ['Priority', (t: any) => <Pill v={t.priority} />], ['Owner', (t: any) => t.owner_name || <span className="ad-muted">Unassigned</span>], ['Due', (t: any) => <span className={new Date(t.resolve_due_at) < new Date() ? 'ad-due late' : 'ad-due'}>{ago(t.resolve_due_at)}</span>]]} />
        </Card>
        <Card title="Low ratings (1–2 ★)">
          <Table rows={data?.low_reviews} empty="No low ratings." cols={[['Doctor', (x: any) => x.doctor_name], ['★', (x: any) => <Pill tone="red">{x.rating}</Pill>], ['Comment', (x: any) => <small>{x.review_text || '—'}</small>], ['When', (x: any) => date(x.created_at)]]} />
        </Card>
      </section>
      <section className="ad-row3">
        <Card title="Red-flag symptoms reported before consultations">
          <Table rows={data?.red_flags} empty="None reported." cols={[['When', (x: any) => date(x.created_at)], ['Complaint', (x: any) => x.chief_complaint], ['Flags', (x: any) => <span className="ad-issue">{list(x.red_flags).slice(0, 3).map((f: any, i: number) => <Pill key={i} tone="red">{typeof f === 'string' ? f : f?.label || 'flag'}</Pill>)}</span>], ['Doctor', (x: any) => x.doctor_name], ['Status', (x: any) => <Pill v={x.status} />]]} />
        </Card>
        <Card title={<><PillIcon size={15} /> Allergy warnings overridden</>}>
          <Table rows={data?.allergy_overrides} empty="No overrides." cols={[['When', (x: any) => date(x.created_at)], ['Doctor', (x: any) => x.doctor_name || '—'], ['Warning', (x: any) => <small>{list(x.warnings).map((w: any) => w?.reason || w?.allergy).filter(Boolean).join('; ') || '—'}</small>]]} />
        </Card>
      </section>
      <Card title={<><ShieldAlert size={15} /> Doctor cases (complaints, investigations)</>} right={<button className="ad-seeall" onClick={() => go('doctors', 'manage')}>Manage doctors</button>}>
        <Table rows={data?.doctor_cases} empty="No cases opened." cols={[['Opened', (x: any) => date(x.created_at)], ['Doctor', (x: any) => x.doctor_name], ['Case', (x: any) => <span>{x.title}<small className="ad-sub" style={{ textTransform: 'capitalize' }}>{String(x.case_type || '').replace(/_/g, ' ')}</small></span>], ['Severity', (x: any) => <Pill v={x.severity === 'critical' ? 'urgent' : x.severity}>{x.severity}</Pill>], ['Status', (x: any) => <Pill v={x.status} />]]} />
      </Card>
    </>
  );
}

/* ── Compliance centre ── */
export function Compliance() {
  const [tab, setTab] = useState<'audit' | 'clinical' | 'consents' | 'policies'>('audit');
  const [slug, setSlug] = useState<string | null>(null);
  const { data } = useGet(['adm-comp', tab], '/admin/console/compliance', { params: { action: tab === 'clinical' ? 'clinical' : undefined } });
  const s = data?.summary || {};
  const LABEL: Record<string, string> = { clinical_record_view: 'Viewed medical record', clinical_file_view: 'Opened medical report', patient_account_view: 'Viewed patient account', patient_suspended: 'Suspended patient', patient_reactivated: 'Reactivated patient',
    ticket_view: 'Viewed ticket', ticket_update: 'Updated ticket', ticket_reply: 'Replied to ticket', ticket_note: 'Internal note', staff_created: 'Created staff account', staff_updated: 'Changed staff access',
    broadcast_sent: 'Sent broadcast', broadcast_test: 'Test broadcast', content_published: 'Published content', content_unpublished: 'Unpublished content', content_created: 'Created content', content_updated: 'Edited content', content_deleted: 'Deleted content',
    campaign_created: 'Created campaign', campaign_status: 'Changed campaign', doctor_license_renewed: 'Updated doctor licence', veda_monitor_view: 'Viewed Veda monitoring' };
  return (
    <>
      <Kpis items={[
        { label: 'Medical record views (30 days)', value: num(s.clinical_views_30d), Icon: Eye, color: '#BE185D', onClick: () => setTab('clinical') },
        { label: 'Staff actions (30 days)', value: num(s.actions_30d), Icon: ScrollText, color: '#2F6FED', onClick: () => setTab('audit') },
        { label: 'Active staff (30 days)', value: num(s.active_staff_30d), Icon: UserCog, color: '#14B8A6' },
        { label: 'Account actions (30 days)', value: num(s.account_actions_30d), Icon: Users, color: '#F97316' },
      ]} />
      <Tabs value={tab} onChange={t => { setTab(t); setSlug(null); }} items={[{ id: 'audit', label: 'Audit trail' }, { id: 'clinical', label: 'Medical record access' }, { id: 'consents', label: 'Consents' }, { id: 'policies', label: 'Policies' }]} />
      <div style={{ marginTop: 14 }}>
        {(tab === 'audit' || tab === 'clinical') && (
          <Card pad={false}>
            {tab === 'clinical' && <div style={{ padding: '16px 18px 0' }}><Notice tone="blue"><Eye size={14} /> Every time clinical staff open a medical record, the reason is stored here. Review these regularly.</Notice></div>}
            <Table rows={data?.audit} empty="No actions recorded yet." cols={[['When', (a: any) => dateTime(a.created_at)], ['Staff', (a: any) => <span>{a.actor_name}<small className="ad-sub">{String(a.staff_role || '').replace('_', ' ')}</small></span>],
              ['Action', (a: any) => LABEL[a.action] || a.action.replace(/_/g, ' ')], ['Record', (a: any) => <small className="ad-sub">{a.resource_type} {a.resource_id ? `#${String(a.resource_id).slice(0, 8)}` : ''}</small>],
              ['Reason', (a: any) => a.reason ? <small>{a.reason}</small> : <span className="ad-muted">—</span>], ['IP', (a: any) => <small className="ad-sub">{a.ip || '—'}</small>]]} />
          </Card>
        )}
        {tab === 'consents' && (
          <Card title="Family profile consents" right={<span className="ad-pill">Who agreed to manage whose health data</span>}>
            <Table rows={data?.consents} empty="No family consents yet." cols={[['Account holder', (c: any) => c.owner_name], ['Member', (c: any) => <span>{c.member_name}<small className="ad-sub" style={{ textTransform: 'capitalize' }}>{c.relation}</small></span>],
              ['Consent', (c: any) => <span style={{ textTransform: 'capitalize' }}>{String(c.consent_type).replace(/_/g, ' ')}</span>], ['Given', (c: any) => dateTime(c.consent_at)], ['Status', (c: any) => <Pill v={c.active ? 'active' : 'inactive'}>{c.active ? 'Active' : `Removed ${date(c.removed_at)}`}</Pill>]]} />
          </Card>
        )}
        {tab === 'policies' && <div className="ad-tabpage">{slug ? <LegalPage slug={slug} onBack={() => setSlug(null)} /> : <LegalPagesAdmin onView={setSlug} />}</div>}
      </div>
    </>
  );
}

/* ── System monitoring ── */
export function System() {
  const { data } = useGet(['adm-sys'], '/admin/console/system', { refetch: 30_000 });
  const up = data?.uptime_s || 0;
  const upTxt = up > 86400 ? `${Math.floor(up / 86400)}d ${Math.floor((up % 86400) / 3600)}h` : up > 3600 ? `${Math.floor(up / 3600)}h ${Math.floor((up % 3600) / 60)}m` : `${Math.floor(up / 60)}m`;
  const okCount = (data?.integrations || []).filter((i: any) => i.ok).length;
  const hours: string[] = []; const map = new Map((data?.hourly || []).map((h: any) => [new Date(h.hour).toISOString().slice(0, 13), h.n]));
  for (let i = 23; i >= 0; i--) { const d = new Date(Date.now() - i * 3600_000); hours.push(d.toISOString().slice(0, 13)); }
  return (
    <>
      <Kpis items={[
        { label: 'API uptime', value: data ? upTxt : '—', Icon: Server, color: '#16A34A', sub: data ? `Since ${dateTime(data.started_at)} · Node ${data.node}` : undefined },
        { label: 'Errors (last hour)', value: num(data?.errors?.last_hour), Icon: AlertTriangle, color: '#E11D48', sub: data ? `${num(data.errors.last_24h)} in 24 h · ${num(data.errors.last_7d)} in 7 days` : undefined },
        { label: 'Integrations healthy', value: data ? `${okCount}/${data.integrations.length}` : '—', Icon: Activity, color: '#2F6FED' },
        { label: 'Server memory', value: data ? `${data.memory_mb.rss} MB` : '—', Icon: Cpu, color: '#7C3AED', sub: data ? `Heap ${data.memory_mb.heap} MB` : undefined },
      ]} />
      <section className="ad-row2">
        <Card title="API errors · last 24 hours" right={<span className="ad-pill">5xx responses</span>}>
          <BarChart labels={hours.map(h => `${new Date(h + ':00:00Z').getHours()}h`)} values={hours.map(h => Number(map.get(h) || 0))} color="#E11D48" />
          <h4 className="ad-h4" style={{ marginTop: 14 }}>Most failing endpoints (7 days)</h4>
          <Table rows={data?.top_paths} empty="No errors in the last 7 days." cols={[['Endpoint', (p: any) => <code className="ad-code">{p.method} {p.path}</code>], ['Errors', (p: any) => <b>{p.n}</b>, 'r'], ['Last', (p: any) => ago(p.last_at)]]} />
        </Card>
        <Card title="Database & integrations">
          <div className="ad-integ">
            {(data?.integrations || []).map((i: any) => (
              <div key={i.name} className={i.ok ? 'ok' : 'bad'}>{i.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}<span><b>{i.name}</b><small>{i.detail}</small></span></div>
            ))}
          </div>
          {data?.webhooks?.total != null && <div className="ad-mini-note"><Database size={12} /> Payment webhooks received: {num(data.webhooks.total)} · errors {num(data.webhooks.errors)}</div>}
        </Card>
      </section>
      <Card title={<><Clock size={15} /> Recent errors</>}>
        <Table rows={data?.recent} empty="No errors recorded." cols={[['When', (e: any) => dateTime(e.created_at)], ['Endpoint', (e: any) => <code className="ad-code">{e.method} {e.path}</code>], ['Status', (e: any) => <Pill tone="red">{e.status}</Pill>], ['Message', (e: any) => <small className="ad-err">{e.message}</small>]]} />
      </Card>
      <div className="ad-mini-note"><FileText size={12} /> Errors are recorded from this release onwards. Restart the app from mPanel if uptime looks wrong after a deploy.</div>
    </>
  );
}
