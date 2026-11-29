import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../store';
import { Pencil, GraduationCap, IdCard, MapPin, Languages, Stethoscope, User, Droplet, PhoneCall, Mail, LogOut, ShieldCheck, Save, X, BadgeCheck, Clock, HeartPulse, BriefcaseMedical } from 'lucide-react';
import StockPhoto, { PEXELS } from '../components/StockPhoto';

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const qc = useQueryClient();
  const isDoctor = user?.role === 'doctor';
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string,string>>({});

  const { data: profile } = useQuery({
    queryKey: ['my-profile'],
    queryFn: async () => {
      const { data } = await api.get(isDoctor ? '/doctors/me/profile' : '/patients/me/profile');
      return data.data;
    },
  });

  const update = useMutation({
    mutationFn: (body: Record<string,string>) => api.put(isDoctor ? '/doctors/me/profile' : '/patients/me/profile', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-profile'] }); setEditing(false); },
  });

  const startEdit = () => {
    setForm({
      bio: profile?.bio || '',
      city: profile?.city || '',
      specialization: profile?.specialization || '',
      gender: profile?.gender || '',
      blood_group: profile?.blood_group || '',
      emergency_contact: profile?.emergency_contact || '',
    });
    setEditing(true);
  };

  const initials = user?.full_name?.split(' ').map(w => w[0]).slice(0,2).join('') || '?';

  const FIELDS = isDoctor
    ? [['bio','Bio','textarea'],['city','City','text'],['specialization','Specialization','text'],['gender','Gender (optional — patients can filter by it)','select']]
    : [['gender','Gender','text'],['blood_group','Blood group','text'],['emergency_contact','Emergency contact','text']];

  const INFO: [any, string, any, [string, string]][] = isDoctor
    ? [[GraduationCap,'Degree', profile?.degree, ['#EEF2FF','#4F46E5']],[IdCard,'Reg. number', profile?.reg_number, ['#F3EEFF','#7C3AED']],[MapPin,'City', profile?.city, ['#FEF2F2','#DC2626']],[Languages,'Languages', profile?.languages?.join(', '), ['#ECFDF5','#059669']],[Stethoscope,'Specialization', profile?.specialization, ['#FFF7E6','#D97706']]]
    : [[User,'Gender', profile?.gender, ['#EEF2FF','#4F46E5']],[Droplet,'Blood group', profile?.blood_group, ['#FEF2F2','#DC2626']],[PhoneCall,'Emergency contact', profile?.emergency_contact, ['#ECFDF5','#059669']]];

  const filled = INFO.filter(i => i[2]).length;
  const pct = Math.round(filled / INFO.length * 100);
  const status = profile?.profile_status || 'pending';

  return (
    <div className="pf-page">
      <style>{CSS}</style>

      {/* Hero card */}
      <section className="pf-hero">
        <StockPhoto src={PEXELS.profileBanner} w={1600} alt="Doctor at work" className="pf-cover" position="center 38%">
          <div className="pf-cover-chip"><ShieldCheck size={15} /> Your details are private &amp; secure</div>
        </StockPhoto>
        <div className="pf-hero-body">
          <div className="pf-ava">{initials}</div>
          <div className="pf-who">
            <h1>{user?.full_name}</h1>
            <div className="pf-tags">
              {isDoctor ? (
                <>
                  {profile?.medical_system && <span className="sys">{profile.medical_system}</span>}
                  <span className={status === 'approved' || status === 'verified' ? 'ok' : 'wait'}>{status === 'approved' || status === 'verified' ? <BadgeCheck size={13} /> : <Clock size={13} />}{status}</span>
                </>
              ) : <span className="sys"><HeartPulse size={13} /> Patient</span>}
              {user?.email && <span className="mail"><Mail size={13} /> {user.email}</span>}
            </div>
          </div>
          {!editing && <button className="pf-btn-primary" onClick={startEdit}><Pencil size={15} /> Edit profile</button>}
        </div>
      </section>

      <div className="pf-grid">
        <div className="pf-main">
          {/* Edit form */}
          {editing && (
            <section className="pf-card pf-edit">
              <div className="pf-card-head"><div><div className="pf-kicker">Update your details</div><h2>Edit profile</h2></div><button className="pf-x" onClick={() => setEditing(false)} aria-label="Close"><X size={16} /></button></div>
              <div className={isDoctor ? 'pf-form' : 'pf-form three'}>
                {FIELDS.map(([key, label, type]) => (
                  <label key={String(key)} className={type === 'textarea' ? 'wide' : ''}>{label}
                    {type === 'select' ? (
                      <select value={form[String(key)] || ''} onChange={e => setForm(f=>({...f,[String(key)]:e.target.value}))}>
                        <option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
                      </select>
                    ) : type === 'textarea' ? (
                      <textarea value={form[String(key)] || ''} onChange={e => setForm(f=>({...f,[String(key)]:e.target.value}))} rows={4} />
                    ) : (
                      <input value={form[String(key)] || ''} onChange={e => setForm(f=>({...f,[String(key)]:e.target.value}))} />
                    )}
                  </label>
                ))}
              </div>
              <div className="pf-actions">
                <button className="pf-btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
                <button className="pf-btn-primary" onClick={() => update.mutate(form)}><Save size={15} /> {update.isPending ? 'Saving...' : 'Save changes'}</button>
              </div>
            </section>
          )}

          {/* Info */}
          <section className="pf-card">
            <div className="pf-card-head"><div><div className="pf-kicker">{isDoctor ? 'Your practice' : 'Your health'}</div><h2>{isDoctor ? 'Practice details' : 'Health information'}</h2></div></div>
            {isDoctor && profile?.bio && <p className="pf-bio">{profile.bio}</p>}
            <div className="pf-info">
              {INFO.map(([Icon, label, val, tint]) => (
                <div key={label} className={val ? '' : 'empty'}>
                  <span style={{ background: tint[0], color: tint[1] }}><Icon size={18} /></span>
                  <div><small>{label}</small><b>{val || 'Not added yet'}</b></div>
                </div>
              ))}
            </div>
          </section>

          {/* Account */}
          <section className="pf-card">
            <div className="pf-card-head"><div><div className="pf-kicker">Sign-in</div><h2>Account</h2></div></div>
            <div className="pf-info one">
              <div><span style={{ background:'#F3EEFF', color:'#7C3AED' }}><Mail size={18} /></span><div><small>Email</small><b>{user?.email || '—'}</b></div></div>
            </div>
          </section>
        </div>

        <aside className="pf-side">
          <section className="pf-card pf-progress">
            <div className="pf-kicker">Profile strength</div>
            <div className="pf-ring" style={{ ['--p' as any]: pct }}><b>{pct}%</b></div>
            <p>{filled} of {INFO.length} details added{pct < 100 ? ' — complete your profile so ' + (isDoctor ? 'patients trust you more.' : 'doctors know you better.') : '. Great job!'}</p>
            {pct < 100 && !editing && <button className="pf-btn-soft" onClick={startEdit}><Pencil size={14} /> Complete profile</button>}
          </section>

          <StockPhoto src={PEXELS.tabletDoctor} w={700} alt="Doctor with a tablet" className="pf-tip" position="center 25%">
            <div className="pf-tip-text">
              <BriefcaseMedical size={18} />
              <b>{isDoctor ? 'A complete profile gets more bookings' : 'Better profile, better care'}</b>
              <small>{isDoctor ? 'Patients look at your degree, languages and city before booking.' : 'Your blood group and emergency contact help doctors in urgent cases.'}</small>
            </div>
          </StockPhoto>

          {/* Logout */}
          <button className="pf-signout" onClick={() => { if (window.confirm('Sign out of Deemona Doctors?')) logout(); }}>
            <LogOut size={17} /> Sign out
          </button>
        </aside>
      </div>
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,sans-serif';
const CSS = `
.pf-page{max-width:1080px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:${F}}
.pf-page *{box-sizing:border-box}
.pf-hero{background:#fff;border:1px solid #ECE8F7;border-radius:26px;overflow:hidden;box-shadow:0 16px 40px rgba(40,30,110,.08);margin-bottom:18px}
.pf-cover{height:200px}
.pf-cover:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(100deg,rgba(91,33,182,.78),rgba(79,70,229,.25) 70%)}
.pf-cover-chip{position:absolute;z-index:2;right:16px;top:16px;display:flex;align-items:center;gap:7px;background:rgba(255,255,255,.95);color:#4C1D95;font-size:12.5px;font-weight:700;padding:9px 12px;border-radius:13px}
.pf-hero-body{display:flex;align-items:flex-end;gap:18px;padding:0 28px 24px;flex-wrap:wrap}
.pf-ava{width:108px;height:108px;border-radius:30px;background:linear-gradient(135deg,#7C3AED,#4F46E5);border:5px solid #fff;color:#fff;font-size:36px;font-weight:850;display:grid;place-items:center;margin-top:-54px;position:relative;z-index:2;box-shadow:0 14px 30px rgba(91,59,234,.35);flex-shrink:0}
.pf-who{flex:1;min-width:220px;padding-top:12px}
.pf-who h1{font-size:28px;font-weight:850;letter-spacing:-.7px;margin:0 0 8px;color:#1B1446;font-family:${F}}
.pf-tags{display:flex;gap:7px;flex-wrap:wrap}
.pf-tags span{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:700;padding:5px 11px;border-radius:999px;text-transform:capitalize}
.pf-tags .sys{background:#F3EEFF;color:#6D28D9}
.pf-tags .ok{background:#F0FDF4;color:#15803D}
.pf-tags .wait{background:#FFFBEB;color:#B45309}
.pf-tags .mail{background:#F7F5FC;color:#5B5880;text-transform:none;font-weight:600}
.pf-btn-primary,.pf-btn-ghost,.pf-btn-soft{display:inline-flex;align-items:center;justify-content:center;gap:7px;font:800 13.5px ${F};padding:11px 17px;border-radius:12px;cursor:pointer;white-space:nowrap}
.pf-btn-primary{border:0;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;box-shadow:0 8px 18px rgba(91,59,234,.28)}
.pf-btn-ghost{border:1.5px solid #E4DFF3;background:#fff;color:#4A4870}
.pf-btn-soft{border:1px solid #E4DAFE;background:#F3EEFF;color:#5B21B6;width:100%}
.pf-grid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:18px;align-items:start}
.pf-main,.pf-side{display:flex;flex-direction:column;gap:16px;min-width:0}
.pf-card{background:#fff;border:1px solid #ECE8F7;border-radius:22px;padding:20px;box-shadow:0 8px 24px rgba(40,30,110,.05)}
.pf-card-head{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px}
.pf-kicker{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.pf-page h2{font-size:18px;margin:3px 0 0;font-weight:850;color:#1B1446;font-family:${F}}
.pf-x{width:34px;height:34px;border-radius:11px;border:1px solid #ECE8F7;background:#fff;color:#6B6890;display:grid;place-items:center;cursor:pointer}
.pf-edit{border:1.5px solid #C9B8F8;box-shadow:0 0 0 4px rgba(139,92,246,.1)}
.pf-form{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.pf-form.three{grid-template-columns:repeat(3,minmax(0,1fr))}
.pf-form label{display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:700;color:#5B5880}
.pf-form label.wide{grid-column:1/-1}
.pf-form input,.pf-form textarea,.pf-form select{width:100%;padding:11px 13px;border-radius:12px;border:1.5px solid #E6E1F4;background:#FCFBFF;font:14px ${F};color:#1B1446;outline:none;resize:vertical}
.pf-form input:focus,.pf-form textarea:focus{border-color:#8B5CF6;background:#fff;box-shadow:0 0 0 4px rgba(139,92,246,.12)}
.pf-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}
.pf-bio{font-size:14px;line-height:1.65;color:#4A4870;background:#FAF8FF;border:1px solid #EEE9FF;border-radius:14px;padding:12px 14px;margin:0 0 12px;white-space:pre-wrap}
.pf-info{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pf-info.one{grid-template-columns:1fr}
.pf-info>div{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;border:1px solid #F0ECFA;background:#FCFBFF;min-width:0}
.pf-info>div>span{width:40px;height:40px;border-radius:13px;display:grid;place-items:center;flex-shrink:0}
.pf-info>div>div{min-width:0}
.pf-info small{display:block;font-size:12px;color:#8A87A8}
.pf-info b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pf-info .empty b{color:#B4B0CC;font-weight:600}
.pf-progress{text-align:center}
.pf-ring{--p:0;width:120px;height:120px;margin:14px auto 12px;border-radius:50%;background:conic-gradient(#7C3AED calc(var(--p)*1%),#EEE9FF 0);display:grid;place-items:center}
.pf-ring b{width:92px;height:92px;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:24px;font-weight:850;color:#5B21B6}
.pf-progress p{font-size:13px;color:#6B6890;line-height:1.55;margin:0 0 12px}
.pf-tip{min-height:250px;border-radius:22px;box-shadow:0 12px 28px rgba(40,30,110,.12)}
.pf-tip:after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(0deg,rgba(27,20,70,.92),rgba(27,20,70,.1) 70%)}
.pf-tip-text{position:absolute;z-index:2;left:18px;right:18px;bottom:16px;color:#fff}
.pf-tip-text svg{color:#C4B5FD}
.pf-tip-text b{display:block;font-size:16px;margin:6px 0 4px}
.pf-tip-text small{display:block;font-size:12.5px;color:#DDD6FE;line-height:1.5}
.pf-signout{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:13px;border-radius:14px;border:1.5px solid #FECACA;background:#FEF2F2;color:#DC2626;font:800 14.5px ${F};cursor:pointer}
.pf-signout:hover{background:#FEE2E2}
@media(max-width:900px){.pf-grid{grid-template-columns:1fr}.pf-side{display:grid;grid-template-columns:1fr 1fr}.pf-signout{grid-column:1/-1}}
@media(max-width:600px){.pf-cover{height:150px}.pf-cover-chip{display:none}.pf-hero-body{padding:0 16px 18px;gap:12px}.pf-ava{width:86px;height:86px;font-size:28px;margin-top:-43px;border-radius:24px}.pf-who h1{font-size:23px}.pf-hero-body>.pf-btn-primary{width:100%}.pf-side{display:flex}.pf-info,.pf-form,.pf-form.three{grid-template-columns:1fr}.pf-card{padding:16px 14px}}
`;
