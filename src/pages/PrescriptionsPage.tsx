import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../store';
import { Pill, Printer, ArrowLeft, ChevronRight, FileText, ShieldCheck, Stethoscope, CalendarDays, User, Search } from 'lucide-react';
import StockPhoto, { PEXELS } from '../components/StockPhoto';

export default function PrescriptionsPage() {
  const { user } = useAuth();
  const [selected, setSelected] = useState<any>(null);

  const { data: prescriptions, isLoading } = useQuery({
    queryKey: ['prescriptions'],
    queryFn: async () => {
      const { data } = await api.get('/prescriptions');
      return data.data as any[] || [];
    },
  });

  const printPrescription = (rx: any) => {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Prescription - Deemona Doctors</title>
        <style>
          body { font-family: Arial, sans-serif; max-width: 600px; margin: 40px auto; color: #1a1a1a; }
          .header { border-bottom: 2px solid #0A7B6C; padding-bottom: 16px; margin-bottom: 20px; display: flex; justify-content: space-between; }
          .logo { font-size: 22px; font-weight: 800; color: #0A7B6C; }
          .rx-symbol { font-size: 48px; color: #0A7B6C; font-style: italic; }
          .doctor { font-size: 14px; color: #666; }
          .date { font-size: 13px; color: #888; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; }
          th { background: #E6F4F1; padding: 10px; text-align: left; font-size: 13px; }
          td { padding: 10px; border-bottom: 1px solid #eee; font-size: 13px; }
          .footer { margin-top: 40px; border-top: 1px solid #eee; padding-top: 16px; font-size: 12px; color: #888; }
          .signature { margin-top: 40px; text-align: right; }
          @media print { body { margin: 20px; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="logo">Deemona Doctors</div>
            <div class="doctor">${rx.doctor_name}</div>
            <div class="date">Date: ${new Date(rx.issued_at).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' })}</div>
          </div>
          <div class="rx-symbol">Rx</div>
        </div>
        
        <p><strong>Patient:</strong> ${rx.patient_name || user?.full_name || 'Patient'}</p>
        <p><strong>Medical system:</strong> ${rx.medical_system?.charAt(0).toUpperCase() + rx.medical_system?.slice(1)}</p>
        
        <table>
          <thead>
            <tr><th>#</th><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr>
          </thead>
          <tbody>
            ${(rx.items || []).map((item: any, i: number) => `
              <tr>
                <td>${i+1}</td>
                <td><strong>${item.medicine_name}</strong></td>
                <td>${item.dosage || '-'}</td>
                <td>${item.frequency || '-'}</td>
                <td>${item.duration_days ? item.duration_days + ' days' : '-'}</td>
                <td>${item.instructions || '-'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div class="signature">
          <p>_______________________</p>
          <p>${rx.doctor_name}</p>
        </div>
        
        <div class="footer">
          This prescription was issued digitally via Deemona Doctors — deemona-doctors-web.onrender.com<br/>
          For emergencies call 112 or visit your nearest hospital.
        </div>
        
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);
    win.document.close();
  };


  const isDoc = user?.role === 'doctor';
  const list = prescriptions || [];
  const [q, setQ] = useState('');
  const shown = list.filter((rx: any) => !q || `${rx.doctor_name} ${rx.patient_name} ${rx.medical_system} ${(rx.items || []).map((i: any) => i.medicine_name).join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  const totalMeds = list.reduce((n: number, rx: any) => n + (rx.items || []).length, 0);
  const fmt = (d: string, m: 'short' | 'long' = 'short') => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: m, year: 'numeric' });

  return (
    <div className="rx-page">
      <style>{CSS}</style>

      {selected ? (
        /* Prescription detail */
        <div className="rx-detail">
          <div className="rx-bar">
            <button className="rx-btn-ghost" onClick={() => setSelected(null)}><ArrowLeft size={16} /> Back</button>
            <button className="rx-btn-primary" onClick={() => printPrescription(selected)}><Printer size={16} /> Print / Download PDF</button>
          </div>

          <div className="rx-paper">
            {/* Prescription header */}
            <div className="rx-paper-head">
              <div>
                <div className="rx-brand"><span><Stethoscope size={18} /></span> Deemona Doctors</div>
                <div className="rx-doc">{selected.doctor_name}</div>
                <div className="rx-date"><CalendarDays size={13} /> {fmt(selected.issued_at, 'long')}</div>
              </div>
              <div className="rx-symbol">Rx</div>
            </div>

            <div className="rx-paper-body">
              <div className="rx-meta">
                <div><small>Patient</small><b><User size={15} /> {selected.patient_name || user?.full_name}</b></div>
                <div><small>Medical system</small><b style={{ textTransform: 'capitalize' }}><Stethoscope size={15} /> {selected.medical_system}</b></div>
              </div>

              {/* Medicines table */}
              <div className="rx-table">
                <div className="rx-tr rx-th">
                  {['Medicine', 'Dosage', 'Frequency', 'Duration', 'Instructions'].map(h => <div key={h}>{h}</div>)}
                </div>
                {(selected.items || []).map((item: any, i: number) => (
                  <div key={i} className="rx-tr">
                    <div className="rx-med"><span>{i + 1}</span><b>{item.medicine_name}</b></div>
                    <div data-l="Dosage">{item.dosage || '—'}</div>
                    <div data-l="Frequency">{item.frequency || '—'}</div>
                    <div data-l="Duration">{item.duration_days ? `${item.duration_days} days` : '—'}</div>
                    <div data-l="Instructions">{item.instructions || '—'}</div>
                  </div>
                ))}
              </div>

              {/* Signature */}
              <div className="rx-foot">
                <div className="rx-verified"><ShieldCheck size={16} /> Issued digitally via Deemona Doctors</div>
                <div className="rx-sign">
                  <i />
                  <b>{selected.doctor_name}</b>
                  <small>Digital signature</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <section className="rx-hero">
            <div className="rx-hero-text">
              <span className="rx-eyebrow"><FileText size={13} /> Digital prescriptions</span>
              <h1>Prescriptions</h1>
              <p>{isDoc ? 'Prescriptions you have issued' : 'Your digital prescriptions'} — always with you, ready to print or show at any chemist.</p>
              <div className="rx-hero-stats">
                <div><b>{prescriptions ? list.length : '…'}</b><span>prescriptions</span></div>
                <div><b>{prescriptions ? totalMeds : '…'}</b><span>medicines</span></div>
                <div><b>{list[0] ? fmt(list[0].issued_at) : '—'}</b><span>latest</span></div>
              </div>
            </div>
            <StockPhoto src={PEXELS.rxDoctor} w={1000} alt="Doctor explaining medication to a patient online" className="rx-hero-photo" position="center 30%">
              <div className="rx-photo-chip"><Printer size={15} /> Print or save as PDF</div>
            </StockPhoto>
          </section>

          {/* List view */}
          {isLoading ? (
            <div className="rx-loading">Loading...</div>
          ) : !list.length ? (
            <div className="rx-empty">
              <span><Pill size={28} /></span>
              <b>No prescriptions yet</b>
              <small>{isDoc ? 'Prescriptions you issue will appear here.' : 'Your doctor\'s prescriptions will appear here after a consultation.'}</small>
            </div>
          ) : (
            <section className="rx-card">
              <div className="rx-card-head">
                <div><div className="rx-kicker">{isDoc ? 'Issued by you' : 'From your doctors'}</div><h2>All prescriptions</h2></div>
                <div className="rx-search"><Search size={16} /><input placeholder="Search medicine or doctor…" value={q} onChange={e => setQ(e.target.value)} /></div>
              </div>
              <div className="rx-list">
                {shown.map((rx: any) => {
                  const n = (rx.items || []).length;
                  return (
                    <div key={rx.id} onClick={() => setSelected(rx)} className="rx-item">
                      <span className="rx-item-ico"><Pill size={20} /></span>
                      <div className="rx-item-text">
                        <b>{isDoc ? rx.patient_name : `${rx.doctor_name}`}</b>
                        <div className="rx-item-meta">
                          <em>{rx.medical_system}</em>
                          <span>{n} medicine{n !== 1 ? 's' : ''}</span>
                          <span><CalendarDays size={12} /> {fmt(rx.issued_at)}</span>
                        </div>
                        {n > 0 && <div className="rx-item-meds">{(rx.items || []).slice(0, 3).map((it: any, i: number) => <i key={i}>{it.medicine_name}</i>)}{n > 3 && <i>+{n - 3}</i>}</div>}
                      </div>
                      <span className="rx-item-go">View <ChevronRight size={16} /></span>
                    </div>
                  );
                })}
                {!shown.length && <div className="rx-none">No prescriptions match “{q}”.</div>}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,sans-serif';
const CSS = `
.rx-page{max-width:1080px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:${F}}
.rx-page *{box-sizing:border-box}
.rx-hero{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(260px,.85fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:20px}
.rx-hero-text{padding:30px 32px}
.rx-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.rx-hero h1{font-size:34px;letter-spacing:-.9px;margin:14px 0 6px;color:#fff;font-weight:850;font-family:${F}}
.rx-hero p{font-size:14.5px;line-height:1.6;color:#E4DDFF;margin:0 0 18px;max-width:440px}
.rx-hero-stats{display:flex;gap:10px;flex-wrap:wrap}
.rx-hero-stats div{background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:9px 14px}
.rx-hero-stats b{display:block;font-size:19px;color:#fff}.rx-hero-stats span{font-size:12px;color:#DDD6FE}
.rx-hero-photo{min-height:250px}
.rx-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.rx-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.rx-loading{text-align:center;padding:60px;color:#8A87A8}
.rx-empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:50px 18px;background:#fff;border:1px dashed #DCD5F0;border-radius:24px}
.rx-empty>span{width:60px;height:60px;border-radius:19px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:4px}
.rx-empty b{font-size:17px}.rx-empty small{font-size:13.5px;color:#8A87A8;max-width:420px}
.rx-card{background:#fff;border:1px solid #ECE8F7;border-radius:24px;padding:20px;box-shadow:0 10px 28px rgba(40,30,110,.06)}
.rx-card-head{display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:14px;flex-wrap:wrap}
.rx-kicker{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.rx-page h2{font-size:19px;margin:3px 0 0;color:#1B1446;font-weight:850;font-family:${F}}
.rx-search{display:flex;align-items:center;gap:8px;border:1.5px solid #E6E1F4;background:#FCFBFF;border-radius:13px;padding:0 12px;color:#8A87A8;min-width:260px}
.rx-search:focus-within{border-color:#8B5CF6;background:#fff;box-shadow:0 0 0 4px rgba(139,92,246,.12)}
.rx-search input{flex:1;min-width:0;border:0;outline:none;background:transparent;font:14px ${F};color:#1B1446;padding:10px 0}
.rx-list{display:flex;flex-direction:column;gap:10px}
.rx-item{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:18px;border:1px solid #F0ECFA;background:#FCFBFF;cursor:pointer;transition:transform .15s,box-shadow .15s,border-color .15s}
.rx-item:hover{transform:translateY(-2px);box-shadow:0 14px 28px rgba(91,59,234,.12);border-color:#D6CBFA;background:#fff}
.rx-item-ico{width:48px;height:48px;border-radius:15px;background:linear-gradient(135deg,#EDE8FF,#E0E7FF);color:#6D28D9;display:grid;place-items:center;flex-shrink:0}
.rx-item-text{flex:1;min-width:0}
.rx-item-text b{display:block;font-size:15.5px;margin-bottom:4px}
.rx-item-meta{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12.5px;color:#6B6890}
.rx-item-meta span{display:inline-flex;align-items:center;gap:4px}
.rx-item-meta em{font-style:normal;font-weight:800;font-size:11.5px;text-transform:capitalize;color:#6D28D9;background:#F3EEFF;padding:3px 9px;border-radius:999px}
.rx-item-meds{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.rx-item-meds i{font-style:normal;font-size:12px;color:#4A4870;background:#fff;border:1px solid #ECE8F7;padding:3px 9px;border-radius:8px}
.rx-item-go{display:inline-flex;align-items:center;gap:2px;font-size:13px;font-weight:800;color:#6D28D9;flex-shrink:0}
.rx-none{text-align:center;padding:24px;color:#8A87A8;font-size:13.5px}
.rx-bar{display:flex;gap:10px;margin-bottom:18px;flex-wrap:wrap}
.rx-btn-ghost,.rx-btn-primary{display:inline-flex;align-items:center;gap:7px;font:800 13.5px ${F};padding:11px 17px;border-radius:12px;cursor:pointer}
.rx-btn-ghost{border:1.5px solid #E4DFF3;background:#fff;color:#4A4870}
.rx-btn-primary{border:0;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;box-shadow:0 8px 18px rgba(91,59,234,.28)}
.rx-paper{background:#fff;border:1px solid #ECE8F7;border-radius:26px;overflow:hidden;box-shadow:0 20px 50px rgba(40,30,110,.1)}
.rx-paper-head{display:flex;justify-content:space-between;align-items:center;padding:26px 30px;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;position:relative;overflow:hidden}
.rx-paper-head:after{content:"";position:absolute;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.15),transparent 70%);right:-60px;top:-110px}
.rx-brand{display:flex;align-items:center;gap:9px;font-size:21px;font-weight:850;letter-spacing:-.4px}
.rx-brand span{width:34px;height:34px;border-radius:11px;background:rgba(255,255,255,.18);display:grid;place-items:center}
.rx-doc{font-size:14px;color:#EDE9FE;margin-top:8px;font-weight:600}
.rx-date{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#DDD6FE;margin-top:3px}
.rx-symbol{font-family:Georgia,serif;font-size:62px;font-style:italic;color:rgba(255,255,255,.35);line-height:1;position:relative;z-index:1}
.rx-paper-body{padding:26px 30px}
.rx-meta{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px}
.rx-meta>div{padding:13px 16px;background:#FAF8FF;border:1px solid #EEE9FF;border-radius:16px}
.rx-meta small{display:block;font-size:11px;color:#8A87A8;font-weight:800;text-transform:uppercase;letter-spacing:.8px;margin-bottom:5px}
.rx-meta b{display:flex;align-items:center;gap:7px;font-size:15px}
.rx-meta b svg{color:#7C3AED}
.rx-table{border:1px solid #ECE8F7;border-radius:16px;overflow:hidden}
.rx-tr{display:grid;grid-template-columns:2fr 1fr 1fr 1fr 2fr;gap:10px;padding:13px 16px;border-top:1px solid #F1EEF9;font-size:13.5px;color:#4A4870;align-items:center}
.rx-tr:nth-child(odd):not(.rx-th){background:#FCFBFF}
.rx-th{border-top:0;background:#F3EEFF;font-size:11.5px;font-weight:800;color:#5B21B6;text-transform:uppercase;letter-spacing:.6px}
.rx-med{display:flex;align-items:center;gap:10px}
.rx-med span{width:24px;height:24px;border-radius:8px;background:#EDE8FF;color:#6D28D9;font-size:12px;font-weight:800;display:grid;place-items:center;flex-shrink:0}
.rx-med b{font-size:14.5px;color:#1B1446}
.rx-foot{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-top:28px;flex-wrap:wrap}
.rx-verified{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:700;color:#15803D;background:#F0FDF4;border:1px solid #BBF7D0;padding:8px 12px;border-radius:12px}
.rx-sign{text-align:center}
.rx-sign i{display:block;width:160px;border-top:1.5px solid #C9C2E6;margin-bottom:7px}
.rx-sign b{display:block;font-size:13.5px}.rx-sign small{font-size:11.5px;color:#8A87A8}
@media(max-width:860px){.rx-hero{grid-template-columns:1fr}.rx-hero-photo{min-height:180px;order:-1}.rx-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}}
@media(max-width:640px){.rx-hero-text{padding:22px 18px}.rx-hero h1{font-size:27px}.rx-card{padding:15px 13px}.rx-search{min-width:0;width:100%}.rx-item{padding:12px;gap:11px;align-items:flex-start}.rx-item-ico{width:40px;height:40px}.rx-item-go{display:none}
.rx-paper-head,.rx-paper-body{padding:20px 18px}.rx-symbol{font-size:46px}.rx-meta{grid-template-columns:1fr}
.rx-th{display:none}.rx-tr{grid-template-columns:1fr 1fr;gap:6px 12px;padding:13px 14px}.rx-med{grid-column:1/-1}.rx-tr>div[data-l]:before{content:attr(data-l);display:block;font-size:10.5px;font-weight:800;color:#8A87A8;text-transform:uppercase;letter-spacing:.5px}}
`;
