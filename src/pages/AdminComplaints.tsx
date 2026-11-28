import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { ComplaintThread, Pill } from './HelpPage';

const card: any = { background: '#fff', border: '1px solid #E6ECF5', borderRadius: 16, padding: 18, boxShadow: '0 2px 10px rgba(30,64,120,.05)' };

export default function AdminComplaints() {
  const [status, setStatus] = useState('active');
  const [open, setOpen] = useState<number | null>(null);
  const { data } = useQuery({ queryKey: ['admin-complaints', status], queryFn: async () => (await api.get('/support/admin/complaints', { params: { status } })).data.data, refetchInterval: 60000 });
  if (open) return <ComplaintThread id={open} admin onBack={() => setOpen(null)} />;
  const s = data?.summary || {};
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))', gap: 12 }}>
        {[['Active complaints', s.active, '#0F1F4B'], ['Not acknowledged in 24 h', s.ack_overdue, '#DC2626'], ['Past 15-day deadline', s.resolve_overdue, '#DC2626'],
          ['Avg. rating of handling', s.avg_rating ? `${s.avg_rating} ★` : '—', '#B45309'], ['Feedback score (NPS, 90 days)', data?.feedback?.nps ?? '—', '#0A7B6C'], ['Feedback responses', data?.feedback?.responses ?? 0, '#64748B']]
          .map(([l, v, c]: any) => <div key={l} style={card}><div style={{ fontSize: 24, fontWeight: 800, color: c, fontFamily: 'var(--font-display)' }}>{v ?? 0}</div><div style={{ fontSize: 12.5, color: '#64748B' }}>{l}</div></div>)}
      </div>
      <div style={card}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
          {[['active', 'Active'], ['resolved', 'Resolved'], ['closed', 'Closed'], ['all', 'All']].map(([k, l]) => <button key={k} onClick={() => setStatus(k)} style={{ padding: '6px 12px', borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', border: `1.5px solid ${status === k ? '#0A7B6C' : '#E2E8F0'}`, background: status === k ? '#ECFDF5' : '#fff', color: status === k ? '#0A7B6C' : '#64748B' }}>{l}</button>)}
        </div>
        {!data?.complaints?.length && <div style={{ fontSize: 14, color: '#64748B' }}>Nothing here.</div>}
        {(data?.complaints || []).map((c: any) => (
          <div key={c.id} onClick={() => setOpen(c.id)} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 0', borderTop: '1px solid #F1F5F9', cursor: 'pointer', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: '#0F1F4B' }}>{c.priority === 'high' && <span style={{ color: '#DC2626' }}>● </span>}{c.subject}</div>
              <div style={{ fontSize: 12.5, color: '#64748B' }}>{c.ref} · {data.categories[c.category]} · {c.user_name} ({c.role}) · {new Date(c.created_at).toLocaleDateString('en-IN')}</div>
            </div>
            {c.ack_overdue && <span style={{ fontSize: 12, fontWeight: 700, color: '#DC2626' }}>Reply overdue</span>}
            {c.resolve_overdue && <span style={{ fontSize: 12, fontWeight: 700, color: '#DC2626' }}>Past 15 days</span>}
            <Pill s={c.status} />
          </div>
        ))}
      </div>
      {data?.feedback?.comments?.length > 0 && (
        <div style={card}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#0F1F4B', marginBottom: 8 }}>Latest feedback comments</div>
          {data.feedback.comments.map((f: any, i: number) => <div key={i} style={{ fontSize: 13.5, padding: '6px 0', borderTop: '1px solid #F1F5F9' }}><b style={{ color: f.score >= 9 ? '#16A34A' : f.score <= 6 ? '#DC2626' : '#B45309' }}>{f.score}/10</b> · {f.comment} <span style={{ color: '#94A3B8' }}>({f.role})</span></div>)}
        </div>
      )}
    </div>
  );
}
