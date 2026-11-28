import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import { api } from '../api';

/* Doctor dashboard: paid instant requests waiting for this doctor, with a live countdown. */
export default function InstantRequestsPanel({ onAccepted }: { onAccepted: () => void }) {
  const qc = useQueryClient();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const { data } = useQuery({
    queryKey: ['instant-pending'],
    refetchInterval: 10000,
    queryFn: async () => (await api.get('/instant/doctor/pending')).data.data as any[],
  });
  if (!data?.length) return null;

  const act = async (id: string, what: 'accept' | 'decline') => {
    try {
      await api.post(`/instant/requests/${id}/${what}`);
      qc.invalidateQueries({ queryKey: ['instant-pending'] });
      if (what === 'accept') onAccepted();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Request no longer available.'); qc.invalidateQueries({ queryKey: ['instant-pending'] }); }
  };

  return (
    <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 20, padding: 18, marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 800, color: '#92400E', marginBottom: 12 }}>
        <Zap size={18} /> Instant requests waiting ({data.length})
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {data.map(r => {
          const left = Math.max(0, Math.round((new Date(r.instant_deadline).getTime() - now) / 1000));
          return (
            <div key={r.id} style={{ background: '#fff', borderRadius: 14, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', border: '1px solid #FDE68A' }}>
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#0F1F4B' }}>{r.patient_name}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{r.consult_type} consultation · paid{r.escalation_level > 0 ? ' · passed on to you' : ''}</div>
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, color: left < 300 ? '#DC2626' : '#92400E', fontFamily: 'var(--font-display)', minWidth: 60 }}>
                {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
              </div>
              <button onClick={() => act(r.id, 'accept')} style={{ padding: '9px 16px', borderRadius: 10, border: 'none', background: '#16A34A', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Accept</button>
              <button onClick={() => act(r.id, 'decline')} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #FCA5A5', background: '#fff', color: '#B91C1C', fontWeight: 600, cursor: 'pointer' }}>Pass on</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
