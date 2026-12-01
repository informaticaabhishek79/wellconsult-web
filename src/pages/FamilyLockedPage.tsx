import { Lock, Send, ArrowLeft, Calendar } from 'lucide-react';
import { ActAs } from '../api';
import { CARE_CSS } from '../components/care/CareKit';

/* Shown instead of a page when you're acting for an adult family member who hasn't shared this area. */
export default function FamilyLockedPage({ scope, onNav }: { message?: string; scope?: string; onNav: (p: string) => void }) {
  const who = ActAs.get()?.name || 'This family member';
  const first = who.split(' ')[0];
  const what = scope === 'medicines' ? 'medicines' : 'health records';
  return (
    <div className="cx">
      <style>{CARE_CSS + `.fl{max-width:560px;margin:8vh auto;text-align:center;padding:32px 26px}.fl-ic{width:64px;height:64px;border-radius:20px;margin:0 auto 14px;display:grid;place-items:center;background:var(--cx-pri-soft);color:var(--cx-pri)}.fl h1{font-size:22px;font-weight:850;margin:0 0 8px}.fl p{font-size:14px;color:var(--cx-ink2);line-height:1.6;margin:0 0 6px}.fl-b{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:18px}`}</style>
      <div className="cx-wrap">
        <div className="cx-card fl">
          <div className="fl-ic"><Lock size={28} /></div>
          <h1>{first}'s {what} are private</h1>
          <p>{who} is an adult, so they decide who sees their {what}. You can still book and manage consultations for them.</p>
          <p className="cx-sub">Send them a request — they confirm with a code on their own phone and can change it any time.</p>
          <div className="fl-b">
            <button className="cx-btn pri" onClick={() => onNav('/family')}><Send size={14} /> Ask {first} to share</button>
            <button className="cx-btn" onClick={() => onNav('/appointments')}><Calendar size={14} /> Their appointments</button>
            <button className="cx-btn" onClick={() => { ActAs.set(null); window.location.href = '/'; }}><ArrowLeft size={14} /> Switch back to me</button>
          </div>
        </div>
      </div>
    </div>
  );
}
