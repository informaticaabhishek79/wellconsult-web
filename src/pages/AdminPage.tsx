import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LayoutDashboard, ShieldCheck, Percent, Stethoscope, Users, FileText, Wallet, LifeBuoy } from 'lucide-react';
import LegalPagesAdmin from './LegalPagesAdmin';
import DoctorManagementAdmin from './DoctorManagementAdmin';
import AgentManagementAdmin from './AgentManagementAdmin';
import LegalPage from './LegalPage';
import AdminReview from './AdminReview';
import AdminCommission from './AdminCommission';
import AdminPayments from './AdminPayments';
import AdminComplaints from './AdminComplaints';
import { api } from '../api';

type Tab = 'overview' | 'verify' | 'commission' | 'payments' | 'complaints' | 'doctors' | 'agents' | 'legal';

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('overview');
  const [adminLegalSlug, setAdminLegalSlug] = useState<string | null>(null);

  const { data: o } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: async () => (await api.get('/admin/overview')).data.data,
    refetchInterval: 60_000,
  });

  const TABS: { id: Tab; label: string; Icon: any; count?: number }[] = [
    { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { id: 'verify', label: 'Verify doctors', Icon: ShieldCheck, count: o?.awaiting_review },
    { id: 'commission', label: 'Commission', Icon: Percent },
    { id: 'payments', label: 'Payments', Icon: Wallet },
    { id: 'complaints', label: 'Complaints', Icon: LifeBuoy },
    { id: 'doctors', label: 'Manage doctors', Icon: Stethoscope },
    { id: 'agents', label: 'Agents', Icon: Users },
    { id: 'legal', label: 'Legal pages', Icon: FileText },
  ];

  const rupees = (paise: any) => `₹${Math.round(Number(paise || 0) / 100).toLocaleString('en-IN')}`;

  return (
    <div className="page-bg">
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '28px 24px 48px' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 800, color: '#0F1F4B', marginBottom: 4 }}>Admin</h1>
        <p style={{ fontSize: 14, color: '#64748B', marginBottom: 20 }}>Verify and onboard doctors, set platform commission, and manage Deemona Doctors.</p>

        <div style={{ display: 'flex', gap: 6, padding: 5, borderRadius: 16, background: '#fff', border: '1px solid #E6ECF5', marginBottom: 22, overflowX: 'auto' }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px', borderRadius: 12, border: 'none', whiteSpace: 'nowrap',
              background: tab === t.id ? 'var(--primary-light)' : 'transparent', color: tab === t.id ? 'var(--primary)' : '#3B4A6B',
              fontSize: 14, fontWeight: tab === t.id ? 700 : 500, cursor: 'pointer',
            }}>
              <t.Icon size={16} />{t.label}
              {!!t.count && <span style={{ background: '#F97316', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 800, padding: '1px 7px' }}>{t.count}</span>}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(210px,1fr))', gap: 14 }}>
            {[
              ['Doctors awaiting review', o?.awaiting_review, '#F97316', () => setTab('verify')],
              ['Verified doctors', o?.verified_doctors, '#0A7B6C'],
              ['Declined commission', o?.declined_commission, '#DC2626', () => setTab('commission')],
              ['Suspended doctors', o?.suspended_doctors, '#64748B', () => setTab('doctors')],
              ['Patients', o?.patients, '#2563EB'],
              ['Appointments', o?.appointments, '#7C3AED'],
              ['Completed consultations', o?.completed, '#16A34A'],
              ['Payments received', o ? rupees(o.revenue_paise) : undefined, '#0F1F4B'],
              ['Platform commission earned', o ? rupees(o.commission_paise) : undefined, '#0A7B6C'],
            ].map(([label, value, color, onClick]: any) => (
              <div key={label} onClick={onClick} className={onClick ? 'soft-hover' : ''} style={{ background: '#fff', border: '1px solid #E6ECF5', borderRadius: 16, padding: 18, boxShadow: '0 2px 10px rgba(30,64,120,.05)' }}>
                <div style={{ fontSize: 28, fontWeight: 800, color, fontFamily: 'var(--font-display)' }}>{value ?? '—'}</div>
                <div style={{ fontSize: 13, color: '#64748B', marginTop: 2 }}>{label}</div>
              </div>
            ))}
          </div>
        )}
        {tab === 'verify' && <AdminReview />}
        {tab === 'commission' && <AdminCommission />}
        {tab === 'payments' && <AdminPayments />}
        {tab === 'complaints' && <AdminComplaints />}
        {tab === 'doctors' && <DoctorManagementAdmin />}
        {tab === 'agents' && <AgentManagementAdmin />}
        {tab === 'legal' && (adminLegalSlug ? <LegalPage slug={adminLegalSlug} onBack={() => setAdminLegalSlug(null)} /> : <LegalPagesAdmin onView={(slug) => setAdminLegalSlug(slug)} />)}
      </div>
    </div>
  );
}
