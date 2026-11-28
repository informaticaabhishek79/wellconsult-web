import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../store';

export default function DoctorQuestionsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<any>(null);
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: questions, isLoading } = useQuery({
    queryKey: ['doctor-questions'],
    queryFn: async () => {
      const { data } = await api.get('/consultations/questions/pending');
      return data.data as any[] || [];
    },
    refetchInterval: 30000, // refresh every 30s
  });

  const handleAnswer = async () => {
    if (!answer.trim() || answer.trim().length < 10) {
      alert('Please provide a detailed answer (minimum 10 characters).');
      return;
    }
    setSubmitting(true);
    try {
      await api.patch(`/consultations/questions/${selected.id}/answer`, {
        answer: answer.trim(),
      });
      qc.invalidateQueries({ queryKey: ['doctor-questions'] });
      setSelected(null);
      setAnswer('');
      alert('Answer submitted successfully! The patient has been notified.');
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to submit answer.');
    } finally {
      setSubmitting(false);
    }
  };

  const TIPS = [
    'Provide evidence-based guidance',
    'Recommend follow-up if needed',
    'Mention any red flags to watch for',
    'Suggest when to seek in-person care',
  ];

  return (<div className="ddq-page"><style>{`
    .ddq-page{--ink:#111936;--muted:#77809a;--line:#e8eaf4;--purple:#7557ed;max-width:1120px;margin:auto;padding:28px 24px 55px;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:var(--ink)}
    .ddq-hero{border-radius:26px;overflow:hidden;min-height:190px;color:white;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:28px 32px;box-sizing:border-box;background:linear-gradient(100deg,#101936 0%,#282b65 60%,#4f48a0 100%);position:relative}.ddq-hero:after{content:'';position:absolute;inset:0 0 0 auto;width:42%;background:linear-gradient(90deg,#27285c00,#27285c30),url('https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=85') center/cover;opacity:.45;mask-image:linear-gradient(90deg,transparent,#000 45%)}.ddq-hero-content{position:relative;z-index:1}.ddq-overline{font-size:10px;letter-spacing:1.6px;font-weight:850;color:#c6baff}.ddq-title{font-size:clamp(25px,4vw,34px);letter-spacing:-1px;margin:8px 0;font-weight:850}.ddq-desc{font-size:13px;color:#d8dcfa;margin:0}.ddq-count{position:relative;z-index:1;background:#ffffff17;border:1px solid #ffffff35;border-radius:18px;padding:16px 22px;min-width:110px;text-align:center;backdrop-filter:blur(10px)}.ddq-count b{font-size:32px;display:block}.ddq-count span{font-size:11px;color:#e0ddff}.ddq-list{display:grid;gap:12px;margin-top:20px}.ddq-item{display:flex;gap:16px;align-items:flex-start;background:white;border:1px solid var(--line);border-radius:19px;padding:19px;box-shadow:0 7px 24px #222b5508;cursor:pointer;transition:.18s}.ddq-item:hover{border-color:#b9adff;box-shadow:0 12px 30px #6550d51b;transform:translateY(-2px)}.ddq-avatar{width:44px;height:44px;border-radius:15px;background:linear-gradient(135deg,#e8e2ff,#dce8ff);color:#6251c8;display:grid;place-items:center;font-weight:850;flex-shrink:0}.ddq-meta{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin-bottom:8px}.ddq-tag{background:#f1efff;color:#6250bd;padding:5px 9px;border-radius:30px;font-size:10px;font-weight:800;text-transform:capitalize}.ddq-soft{background:#f5f6fb;color:#737c95;padding:5px 9px;border-radius:30px;font-size:10px}.ddq-question{font-size:14px;line-height:1.65;margin:0;color:#29324d}.ddq-answer{background:#fff;border:1px solid var(--line);border-radius:22px;padding:24px;box-shadow:0 12px 35px #1c28500b}.ddq-textarea{width:100%;box-sizing:border-box;border:1px solid #dfe2ef;border-radius:15px;padding:15px;font:14px/1.7 Inter,ui-sans-serif,system-ui,sans-serif;color:#29324d;resize:vertical;outline:none;min-height:190px}.ddq-textarea:focus{border-color:#8b78f4;box-shadow:0 0 0 4px #7557ed18}.ddq-btn{border:0;border-radius:12px;padding:12px 17px;font-size:13px;font-weight:800;cursor:pointer}.ddq-btn:disabled{opacity:.5;cursor:not-allowed}.ddq-primary{background:linear-gradient(100deg,#7959ef,#477cf4);color:#fff}.ddq-secondary{background:#f3f4fa;color:#505a75}.ddq-side{border-radius:20px;padding:20px;background:#f4f1ff;border:1px solid #e5defe}.ddq-side h3{margin:0 0 12px;font-size:14px}.ddq-side li{font-size:12px;line-height:1.55;margin:9px 0;color:#514c77}.ddq-warning{background:#fff8e9;border:1px solid #f8e5b8;border-radius:18px;padding:17px;color:#805c19;font-size:12px;line-height:1.65;margin-top:13px}.ddq-empty{background:white;border:1px solid var(--line);border-radius:22px;padding:50px 20px;text-align:center;margin-top:20px}.ddq-layout{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:18px;align-items:start;margin-top:20px}
    @media(max-width:760px){.ddq-page{padding:16px 13px 35px}.ddq-hero{padding:22px;min-height:170px}.ddq-count{min-width:75px;padding:12px}.ddq-layout{grid-template-columns:1fr}.ddq-item{padding:15px}.ddq-answer{padding:17px}}
  `}</style>
  <section className="ddq-hero"><div className="ddq-hero-content"><div className="ddq-overline">YOUR CLINICAL INBOX</div><h1 className="ddq-title">Patient questions</h1><p className="ddq-desc">Thoughtful answers build trust and help patients take the next step.</p></div>{!selected && <div className="ddq-count"><b>{questions?.length || 0}</b><span>Awaiting response</span></div>}</section>
  {selected ? <><button className="ddq-btn ddq-secondary" style={{margin:'18px 0 0'}} onClick={()=>{setSelected(null);setAnswer('');}}>← &nbsp;Back to inbox</button><div className="ddq-layout"><div>
    <section className="ddq-answer" style={{marginTop:16}}><div className="ddq-overline" style={{color:'#806de0'}}>PATIENT MESSAGE</div><div className="ddq-meta" style={{marginTop:12}}><span className="ddq-tag">{selected.specialty}</span>{selected.patient_age && <span className="ddq-soft">Age {selected.patient_age}</span>}{selected.patient_gender && <span className="ddq-soft">{selected.patient_gender}</span>}<span className="ddq-soft">{new Date(selected.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span></div><h2 style={{fontSize:18,margin:'14px 0 8px'}}>Patient’s concern</h2><p style={{fontSize:15,lineHeight:1.85,color:'#39435f',margin:0}}>{selected.question}</p></section>
    <section className="ddq-answer" style={{marginTop:14}}><div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center',marginBottom:12}}><div><div className="ddq-overline" style={{color:'#806de0'}}>CLINICAL RESPONSE</div><h2 style={{fontSize:18,margin:'5px 0 0'}}>Write your guidance</h2></div><span style={{fontSize:11,color:'#8189a0'}}>Visible to patient</span></div><textarea className="ddq-textarea" value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Write a clear, empathetic and evidence-based response. Include next steps and when the patient should seek further care…"/><div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',margin:'9px 0 17px',fontSize:11,color:'#7c849b'}}><span>{answer.length} characters · Minimum 10</span><span>Review your response before submitting</span></div><div style={{display:'flex',gap:10}}><button className="ddq-btn ddq-secondary" onClick={()=>{setSelected(null);setAnswer('');}}>Cancel</button><button className="ddq-btn ddq-primary" style={{flex:1}} onClick={handleAnswer} disabled={submitting||answer.trim().length<10}>{submitting?'Submitting…':'Submit response →'}</button></div></section>
  </div><aside><section className="ddq-side"><h3>✦ A helpful response includes</h3><ul style={{paddingLeft:17,margin:0}}>{TIPS.map((tip,i)=><li key={i}>{tip}</li>)}</ul></section><section className="ddq-warning"><b>Clinical responsibility</b><br/>Your response is medical guidance, not a diagnosis. Recommend in-person consultation for serious conditions.</section></aside></div></> : isLoading ? <div className="ddq-empty">Loading your questions…</div> : !questions?.length ? <div className="ddq-empty"><div style={{fontSize:38,marginBottom:10}}>✦</div><h2 style={{margin:'0 0 7px'}}>You’re all caught up</h2><p style={{color:'#7b849c',fontSize:13,margin:0}}>No pending questions in your specialty right now. This inbox refreshes automatically.</p></div> : <><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',margin:'20px 2px 10px',fontSize:12,color:'#7c849b'}}><b style={{color:'#343d5b'}}>{questions.length} question{questions.length === 1 ? '' : 's'} need{questions.length === 1 ? 's' : ''} your attention</b><span>Auto-refreshes every 30 seconds</span></div><div className="ddq-list">{questions.map((q:any)=><article key={q.id} className="ddq-item" onClick={()=>{setSelected(q);setAnswer('');}}><div className="ddq-avatar">{q.patient_name?.split(' ').map((w:string)=>w[0]).slice(0,2).join('')||'Q'}</div><div style={{flex:1,minWidth:0}}><div className="ddq-meta"><span className="ddq-tag">{q.specialty}</span>{q.patient_age&&<span className="ddq-soft">Age {q.patient_age}</span>}{q.patient_gender&&<span className="ddq-soft">{q.patient_gender}</span>}<span style={{fontSize:10,color:'#8991a8'}}>{new Date(q.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</span></div><p className="ddq-question">{q.question.length>200?q.question.slice(0,200)+'…':q.question}</p><div style={{fontSize:11,fontWeight:800,color:'#7058df',marginTop:10}}>Open question & respond&nbsp; →</div></div><div style={{color:'#9a91cf',fontSize:21,padding:'4px 3px'}}>›</div></article>)}</div></>}
  </div>);
}
