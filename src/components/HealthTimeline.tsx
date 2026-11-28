import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ClipboardList, HeartPulse, Pill, FileText, Syringe } from 'lucide-react';
import { api } from '../api';

const KIND: Record<string, { label: string; color: string; bg: string; Icon: any }> = {
  appointment: { label: 'Consultations', color: '#2563EB', bg: '#EFF6FF', Icon: CalendarDays },
  assessment: { label: 'Symptoms', color: '#B45309', bg: '#FFFBEB', Icon: ClipboardList },
  care_plan: { label: 'Care plans', color: '#0A7B6C', bg: '#ECFDF5', Icon: HeartPulse },
  prescription: { label: 'Prescriptions', color: '#7C3AED', bg: '#F5F3FF', Icon: Pill },
  record: { label: 'Reports', color: '#0369A1', bg: '#F0F9FF', Icon: FileText },
  medicine: { label: 'Own medicines', color: '#BE185D', bg: '#FDF2F8', Icon: Syringe },
};

/** Everything about a patient's health in one list, newest first. Patient: own; doctor: pass patientId. */
export default function HealthTimeline({ patientId, compact, onOpen }: { patientId?: string; compact?: boolean; onOpen?: (item: any) => void }) {
  const [filter, setFilter] = useState<string>('all');
  const { data, isLoading, error } = useQuery({
    queryKey: ['timeline', patientId || 'me'],
    queryFn: async () => (await api.get(patientId ? `/clinical/patients/${patientId}/timeline` : '/clinical/me/timeline')).data.data as any[],
  });
  if (isLoading) return <div style={{ color: 'var(--text-muted)', padding: 20 }}>Loading…</div>;
  if (error) return <div style={{ color: 'var(--error)', padding: 20 }}>{(error as any)?.response?.data?.error?.message || 'Could not load the timeline.'}</div>;
  const items = (data || []).filter(i => filter === 'all' || i.type === filter);
  let lastMonth = '';
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {['all', ...Object.keys(KIND)].map(k => (
          <button key={k} onClick={() => setFilter(k)} style={{ padding: '6px 12px', borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
            border: `1.5px solid ${filter === k ? 'var(--primary)' : 'var(--border)'}`, background: filter === k ? 'var(--primary-light)' : '#fff', color: filter === k ? 'var(--primary)' : 'var(--text-secondary)' }}>
            {k === 'all' ? 'Everything' : KIND[k].label}
          </button>
        ))}
      </div>
      {!items.length && <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', background: '#F8FAFC', borderRadius: 14 }}>Nothing here yet. Consultations, prescriptions, care plans and reports will appear here as they happen.</div>}
      <div style={{ position: 'relative' }}>
        {items.map((i, n) => {
          const k = KIND[i.type] || KIND.appointment;
          const d = new Date(i.at);
          const month = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
          const head = month !== lastMonth; lastMonth = month;
          const future = d.getTime() > Date.now();
          return (
            <div key={`${i.type}-${i.ref}-${n}`}>
              {head && <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.05em', margin: '14px 0 8px' }}>{month}</div>}
              <div onClick={() => onOpen?.(i)} style={{ display: 'flex', gap: 12, padding: compact ? '8px 0' : '10px 12px', borderRadius: 12, cursor: onOpen ? 'pointer' : 'default', background: compact ? 'transparent' : '#fff', border: compact ? 'none' : '1px solid #EEF2F7', marginBottom: 8 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: k.bg, color: k.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><k.Icon size={18} /></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#0F1F4B' }}>{i.title}
                    {i.status === 'urgent' && <span style={{ marginLeft: 6, fontSize: 11, padding: '1px 7px', borderRadius: 999, background: '#FEF2F2', color: '#B91C1C' }}>warning signs</span>}
                    {i.type === 'appointment' && i.status && <span style={{ marginLeft: 6, fontSize: 11, padding: '1px 7px', borderRadius: 999, background: '#F1F5F9', color: '#475569', textTransform: 'capitalize' }}>{future && i.status !== 'cancelled' ? 'upcoming' : i.status.replace('_', ' ')}</span>}
                  </div>
                  {i.detail && <div style={{ fontSize: 13, color: 'var(--text-secondary)', textTransform: i.type === 'appointment' ? 'capitalize' : 'none' }}>{i.detail}</div>}
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
