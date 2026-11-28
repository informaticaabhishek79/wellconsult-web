import { useQuery } from '@tanstack/react-query';
import { api } from '../api';

const SPECIALTY_COLORS: Record<string, string> = {
  allopathy:'#2563EB', homeopathy:'#7C3AED', ayurveda:'#0A7B6C',
  yoga:'#EA580C', naturopathy:'#16A34A', unani:'#0369A1',
};

const SPECIALTY_LABELS: Record<string, string> = {
  allopathy:'Allopathy', homeopathy:'Homeopathy', ayurveda:'Ayurveda',
  yoga:'Yoga Therapy', naturopathy:'Naturopathy', unani:'Unani',
};

export default function DoctorProfilePage({ doctorId, onBook, onAsk }: {
  doctorId: string;
  onBook: (doctorId: string) => void;
  onAsk: () => void;
}) {
  const { data: doctor, isLoading } = useQuery({
    queryKey: ['doctor-profile-public', doctorId],
    queryFn: async () => {
      const { data } = await api.get(`/doctors/${doctorId}`);
      return data.data;
    },
  });

  const { data: reviews } = useQuery({
    queryKey: ['doctor-reviews-public', doctorId],
    queryFn: async () => {
      const { data } = await api.get(`/reviews/doctor/${doctorId}`);
      return data.data as any[] || [];
    },
  });

  if (isLoading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'60vh', color:'var(--text-muted)', fontFamily:'var(--font-body)' }}>
      Loading doctor profile...
    </div>
  );

  if (!doctor) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'60vh', fontFamily:'var(--font-body)' }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ fontSize:48, marginBottom:12 }}>👨‍⚕️</div>
        <div style={{ fontSize:16, color:'var(--text-muted)' }}>Doctor not found.</div>
      </div>
    </div>
  );

  const color = SPECIALTY_COLORS[doctor.medical_system] || 'var(--primary)';
  const initials = doctor.full_name?.split(' ').map((w: string) => w[0]).slice(0,2).join('') || 'D';
  const rating = doctor.avg_rating ? parseFloat(String(doctor.avg_rating)).toFixed(1) : null;
  const fees = Array.isArray(doctor.fees) ? doctor.fees.filter((f: any) => f?.fee) : [];
  const minFee = fees.length > 0 ? Math.min(...fees.map((f: any) => f.fee)) : null;
  const consultTypes = Array.isArray(doctor.consult_types) ? doctor.consult_types : [];

  return (
    <div className="ddp-page">
      <style>{`
        .ddp-page{--ink:#111936;--muted:#68738f;--line:#e8eaf4;--violet:#7557ed;--blue:#3478f6;--lav:#f2efff;color:var(--ink);font-family:Inter,ui-sans-serif,system-ui,sans-serif;max-width:1120px;margin:auto;padding:30px 24px 56px}
        .ddp-cover{position:relative;overflow:hidden;border-radius:28px;min-height:260px;background:linear-gradient(105deg,rgba(13,20,52,.96),rgba(40,43,104,.82),rgba(80,67,160,.3)),url('https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=1800&q=85') center 35%/cover;color:#fff;box-shadow:0 24px 60px rgba(32,35,88,.18)}
        .ddp-cover:after{content:'';position:absolute;width:330px;height:330px;border:1px solid #ffffff26;border-radius:50%;right:-70px;top:-130px;box-shadow:0 0 0 35px #ffffff0b,0 0 0 75px #ffffff08}
        .ddp-cover-inner{position:relative;z-index:1;padding:30px;display:flex;align-items:flex-end;gap:22px;min-height:260px;box-sizing:border-box;flex-wrap:wrap}
        .ddp-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}.ddp-avatar{position:relative;overflow:hidden;width:104px;height:104px;border-radius:26px;background:linear-gradient(135deg,#a99aff,#5c66db);border:4px solid #ffffffc9;display:grid;place-items:center;font-size:34px;font-weight:800;color:white;box-shadow:0 12px 30px #080d2b55;flex-shrink:0}
        .ddp-name{font-size:clamp(25px,4vw,36px);letter-spacing:-1.1px;font-weight:800;margin:0 0 7px}.ddp-sub{color:#e4e6ff;font-size:15px;margin-bottom:13px}.ddp-chips{display:flex;gap:8px;flex-wrap:wrap}.ddp-chip{font-size:12px;padding:7px 11px;border-radius:30px;background:#ffffff19;border:1px solid #ffffff30;color:#fff;backdrop-filter:blur(8px)}
        .ddp-verified{display:inline-flex;align-items:center;gap:5px;background:#d9fff1;color:#08644e;border-radius:30px;padding:5px 10px;font-size:11px;font-weight:800;vertical-align:middle;margin-left:8px}
        .ddp-cta{margin-left:auto;display:flex;flex-direction:column;gap:9px;min-width:190px}.ddp-price{font-size:27px;font-weight:850;text-align:center}.ddp-price small{display:block;font-size:11px;color:#e2e5ff;font-weight:500}.ddp-btn{border:0;border-radius:13px;padding:13px 16px;font-weight:750;font-size:13px;cursor:pointer;transition:.2s}.ddp-btn:hover{transform:translateY(-2px);filter:brightness(1.06)}.ddp-primary{background:linear-gradient(100deg,#8a70ff,#4d7df7);color:#fff;box-shadow:0 10px 24px #4c56b866}.ddp-secondary{background:#ffffffed;color:#242452}
        .ddp-main{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(270px,.8fr);gap:18px;margin-top:20px}.ddp-card{background:#fff;border:1px solid var(--line);border-radius:22px;padding:22px;box-shadow:0 8px 30px rgba(32,43,91,.045)}.ddp-card h2{font-size:16px;letter-spacing:-.25px;margin:0 0 17px;font-weight:800}.ddp-kicker{font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#8b7bd2;font-weight:850;margin-bottom:8px}.ddp-fee{display:flex;align-items:center;justify-content:space-between;padding:13px 0;border-bottom:1px solid #eff0f7;font-size:13px}.ddp-fee:last-child{border:0}.ddp-fee b{font-size:16px;color:#654fe0}.ddp-credential{display:grid;grid-template-columns:105px 1fr;gap:10px;padding:10px 0;border-bottom:1px solid #eff0f7;font-size:13px}.ddp-credential:last-child{border:0}.ddp-credential span{color:var(--muted)}.ddp-about{margin-top:18px;line-height:1.8;color:#56617d;font-size:14px}.ddp-review{padding:16px 0;border-bottom:1px solid #eff0f7}.ddp-review:last-child{border:0}.ddp-stars{color:#f5a623;letter-spacing:2px}.ddp-privacy{margin-top:18px;padding:15px 18px;border-radius:16px;background:linear-gradient(100deg,#f2efff,#f2f7ff);border:1px solid #e5e0ff;color:#514b83;font-size:12px;line-height:1.6}.ddp-about h2{color:var(--ink)}.ddp-fee span{text-transform:capitalize}.ddp-btn{white-space:nowrap}.ddp-loading{min-height:55vh;display:grid;place-items:center;color:#66708a}
        @media(max-width:760px){.ddp-page{padding:16px 13px 35px}.ddp-cover-inner{padding:22px;align-items:flex-start}.ddp-cta{width:100%;margin:0;display:grid;grid-template-columns:1fr 1fr}.ddp-price{grid-column:1/-1;text-align:left}.ddp-main{grid-template-columns:1fr}.ddp-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}.ddp-avatar{position:relative;overflow:hidden;width:82px;height:82px;border-radius:22px}.ddp-cover{min-height:0}.ddp-btn{padding:13px 8px;font-size:12.5px}}
      `}</style>
      <section className="ddp-cover"><div className="ddp-cover-inner">
        <div className="ddp-avatar">{doctor.avatar_url ? <img src={doctor.avatar_url} alt={doctor.full_name} onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} /> : null}<span>{initials}</span></div>
        <div style={{flex:1,minWidth:220}}>
          <div className="ddp-kicker" style={{color:'#c7bbff'}}>DEEMONA DOCTORS · PRACTITIONER PROFILE</div>
          <h1 className="ddp-name">{doctor.full_name}{doctor.profile_status === 'verified' && <span className="ddp-verified">✓ Verified</span>}</h1>
          <div className="ddp-sub">{doctor.degree}{doctor.specialization ? ` · ${doctor.specialization}` : ''}</div>
          <div className="ddp-chips"><span className="ddp-chip">{SPECIALTY_LABELS[doctor.medical_system] || doctor.medical_system}</span>{doctor.experience_years > 0 && <span className="ddp-chip">✦ {doctor.experience_years} years experience</span>}{doctor.city && <span className="ddp-chip">⌖ {doctor.city}{doctor.state ? `, ${doctor.state}` : ''}</span>}{rating && <span className="ddp-chip">★ {rating} · {doctor.total_reviews || 0} reviews</span>}</div>
          {doctor.languages && doctor.languages.length > 0 && <div style={{fontSize:12,color:'#e4e6ff',marginTop:13}}>Languages · {(Array.isArray(doctor.languages) ? doctor.languages : [doctor.languages]).join(' · ')}</div>}
        </div>
        <div className="ddp-cta">{minFee && <div className="ddp-price">₹{(minFee/100).toFixed(0)}<small>Starting consultation fee</small></div>}<button className="ddp-btn ddp-primary" onClick={() => onBook(doctorId)}>Book consultation&nbsp; ↗</button><button className="ddp-btn ddp-secondary" onClick={onAsk}>Ask a question&nbsp; ↗</button></div>
      </div></section>
      <div className="ddp-main"><div>
        <section className="ddp-card"><div className="ddp-kicker">CONSULTATION</div><h2>Choose how you’d like to connect</h2>{fees.length === 0 ? <div style={{color:'#77809a',fontSize:13}}>Consultation fees have not been added yet.</div> : fees.map((f:any)=><div className="ddp-fee" key={f.type}><span>{f.type==='video'?'▣':f.type==='phone'?'◉':'⌂'} &nbsp;{f.type} consultation</span><b>₹{(f.fee/100).toFixed(0)}</b></div>)}</section>
        {doctor.bio && <section className="ddp-card ddp-about"><div className="ddp-kicker">GET TO KNOW YOUR DOCTOR</div><h2>About {doctor.full_name}</h2><p style={{margin:0}}>{doctor.bio}</p></section>}
        {reviews && reviews.length > 0 && <section className="ddp-card" style={{marginTop:18}}><div className="ddp-kicker">PATIENT EXPERIENCES</div><h2>What patients say {rating && <span style={{color:'#f0a323',fontSize:14,marginLeft:8}}>★ {rating}/5</span>}</h2>{reviews.slice(0,5).map((r:any)=><div className="ddp-review" key={r.id}><div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center'}}><b style={{fontSize:13}}>{r.patient_name}</b><span style={{fontSize:11,color:'#8991a8'}}>{new Date(r.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span></div><div className="ddp-stars" style={{fontSize:12,margin:'5px 0'}}>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</div>{r.review_text && <p style={{fontSize:13,color:'#606b85',lineHeight:1.7,margin:0}}>{r.review_text}</p>}</div>)}</section>}
      </div><aside><section className="ddp-card"><div className="ddp-kicker">PROFESSIONAL DETAILS</div><h2>Credentials & registration</h2>{doctor.degree && <div className="ddp-credential"><span>Qualification</span><b>{doctor.degree}</b></div>}{doctor.reg_number && <div className="ddp-credential"><span>Registration no.</span><b>{doctor.reg_number}</b></div>}{doctor.reg_body && <div className="ddp-credential"><span>Registering body</span><b>{doctor.reg_body}</b></div>}{doctor.experience_years > 0 && <div className="ddp-credential"><span>Experience</span><b>{doctor.experience_years} years</b></div>}</section><div className="ddp-privacy">🔐 <b>Your privacy matters.</b><br/>Personal contact details remain private. Communication takes place securely through Deemona Doctors.</div></aside></div>
    </div>
  );
}
