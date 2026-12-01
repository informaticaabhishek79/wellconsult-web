import { ReactNode } from 'react';
import { CONSOLE_CSS } from '../admin/consoleCss';
import { ShieldCheck, ShieldAlert, ShieldX } from 'lucide-react';

/* Shared pieces of the doctor workspace: the console look (same as the admin
   console), page header, system-specific record templates and prescription
   item kinds. */

export const IST = 330 * 60000;
export const todayYmd = (n = 0) => new Date(Date.now() + IST + n * 86400000).toISOString().slice(0, 10);
export const ageSex = (age?: number | null, g?: string | null) => [age != null ? `${age} y` : null, g ? g[0].toUpperCase() : null].filter(Boolean).join(' · ');
export const t12 = (t?: string | null) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export const dayName = (ymd?: string | null) => {
  if (!ymd) return '';
  if (ymd === todayYmd()) return 'Today';
  if (ymd === todayYmd(1)) return 'Tomorrow';
  if (ymd === todayYmd(-1)) return 'Yesterday';
  return new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};
export const MODE_LABEL: Record<string, string> = { video: 'Video', phone: 'Audio', audio: 'Audio', chat: 'Chat', in_person: 'In person' };

export function DW({ children }: { children: ReactNode }) {
  return <div className="dw"><style>{CONSOLE_CSS + DW_CSS}</style><div className="ad-content">{children}</div></div>;
}

export function Head({ title, sub, right, crumb }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; crumb?: ReactNode }) {
  return (
    <div className="ad-hello sub">
      <div>{crumb && <div className="ad-crumb">{crumb}</div>}<h1>{title}</h1>{sub && <p className="dw-sub">{sub}</p>}</div>
      {right && <div className="ad-hello-r">{right}</div>}
    </div>
  );
}

/** How a doctor's standing looks to them. */
export function Standing({ status, note }: { status?: string; note?: string | null }) {
  if (!status || status === 'ok') return null;
  const s = status === 'suspended';
  return (
    <div className={`dw-standing ${s ? 'bad' : 'warn'}`}>
      {s ? <ShieldX size={18} /> : <ShieldAlert size={18} />}
      <div><b>{s ? 'Consultations and prescribing are paused' : 'Your credentials are under review'}</b><span>{note || 'Open Credentials to see what is needed.'}</span></div>
    </div>
  );
}

/** Patient-facing registration badge. */
export function RegBadge({ status, title, practitioner }: { status?: string; title?: string; practitioner?: boolean }) {
  const ok = status === 'verified';
  return (
    <span className={`dw-reg ${ok ? (practitioner === false ? 'therapist' : 'ok') : 'pending'}`}>
      {ok ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}{title || (ok ? 'Registration verified' : 'Verification pending')}
    </span>
  );
}

/* ── Item kinds a prescription can carry ─────────────────────────────── */
export const KIND_LABEL: Record<string, string> = { medicine: 'Medicine', therapy: 'Therapy', diet: 'Diet', exercise: 'Exercise / practice', advice: 'Advice', test: 'Investigation' };

/** Extra fields each system records on a medicine or therapy line. */
export const EXTRA_FIELDS: Record<string, Record<string, { key: string; label: string; ph?: string; options?: string[] }[]>> = {
  allopathy: {
    medicine: [{ key: 'form', label: 'Form', options: ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Drops', 'Ointment', 'Inhaler', 'Sachet'] }, { key: 'route', label: 'Route', options: ['Oral', 'Topical', 'IV', 'IM', 'SC', 'Inhaled', 'Eye', 'Ear', 'Nasal'] }, { key: 'timing', label: 'With food', options: ['After food', 'Before food', 'With food', 'Empty stomach', 'Any time'] }],
  },
  ayurveda: {
    medicine: [{ key: 'form', label: 'Form', options: ['Churna', 'Vati / Gutika', 'Kashaya / Kwath', 'Arishta / Asava', 'Ghrita', 'Taila', 'Avaleha', 'Bhasma', 'Guggulu'] }, { key: 'anupana', label: 'Anupana (vehicle)', ph: 'e.g. warm water, honey' }, { key: 'kala', label: 'Aushadha kala (time)', options: ['Pragbhakta (before food)', 'Madhyabhakta (with food)', 'Adhobhakta (after food)', 'Nishakala (bedtime)', 'Abhakta (empty stomach)'] }],
    therapy: [{ key: 'procedure', label: 'Procedure', options: ['Abhyanga', 'Swedana', 'Shirodhara', 'Nasya', 'Basti', 'Virechana', 'Vamana', 'Lepa', 'Pranayama', 'Other'] }, { key: 'sessions', label: 'Sessions', ph: 'e.g. 7' }],
  },
  unani: {
    medicine: [{ key: 'form', label: 'Form', options: ['Majoon', 'Khamira', 'Itrifal', 'Sharbat', 'Habb (pill)', 'Safoof (powder)', 'Joshanda', 'Roghan (oil)', 'Arq', 'Laooq'] }, { key: 'vehicle', label: 'Vehicle', ph: 'e.g. lukewarm water' }, { key: 'timing', label: 'Timing', options: ['Before food', 'After food', 'Empty stomach', 'Bedtime'] }],
    therapy: [{ key: 'procedure', label: "Ilaj bit tadbeer", options: ['Hijama (cupping)', 'Dalak (massage)', 'Hammam', 'Takmeed', 'Riyazat (exercise)', 'Other'] }, { key: 'sessions', label: 'Sessions', ph: 'e.g. 4' }],
  },
  homeopathy: {
    medicine: [{ key: 'potency', label: 'Potency', options: ['3X', '6X', '6C', '30C', '200C', '1M', '10M', 'LM1', 'LM3', 'Q (Mother tincture)'] }, { key: 'form', label: 'Form', options: ['Globules', 'Dilution', 'Tablets', 'Mother tincture', 'Biochemic', 'Ointment'] }, { key: 'repetition', label: 'Repetition', ph: 'e.g. 4 pills thrice daily' }],
  },
  yoga: {
    therapy: [{ key: 'practice', label: 'Practice', options: ['Asana', 'Pranayama', 'Meditation', 'Kriya', 'Yoga nidra', 'Relaxation'] }, { key: 'rounds', label: 'Rounds / hold', ph: 'e.g. 5 rounds, 30 s hold' }, { key: 'contra', label: 'Avoid if', ph: 'e.g. during menstruation, acute back pain' }],
    exercise: [{ key: 'rounds', label: 'Repetitions', ph: 'e.g. 3 sets × 10' }],
  },
  naturopathy: {
    therapy: [{ key: 'procedure', label: 'Therapy', options: ['Hydrotherapy', 'Mud therapy', 'Hip bath', 'Steam bath', 'Enema', 'Massage', 'Chromotherapy', 'Fasting', 'Acupressure'] }, { key: 'temperature', label: 'Temperature', options: ['Cold', 'Neutral', 'Warm', 'Hot', 'Alternate'] }, { key: 'sessions', label: 'Sessions', ph: 'e.g. 10' }],
    diet: [{ key: 'plan', label: 'Diet type', options: ['Raw food', 'Fruit diet', 'Juice fast', 'Soup diet', 'Mono diet', 'Balanced diet', 'Water fast'] }],
  },
};

/* ── Structured consultation record (EMR) templates per system ───────── */
export type EmrField = { key: string; label: string; ph?: string; options?: string[]; multi?: boolean; rows?: number };
export const EMR_SYSTEM: Record<string, { title: string; fields: EmrField[] }> = {
  allopathy: { title: 'Clinical examination', fields: [
    { key: 'general', label: 'General appearance', ph: 'Alert, well hydrated, no pallor / icterus' },
    { key: 'cvs', label: 'Cardiovascular', ph: 'S1 S2 heard, no murmur' },
    { key: 'rs', label: 'Respiratory', ph: 'Clear, bilateral air entry equal' },
    { key: 'abdomen', label: 'Abdomen', ph: 'Soft, non-tender' },
    { key: 'cns', label: 'Neurological', ph: 'Conscious, oriented' },
    { key: 'local', label: 'Local / system examination', rows: 2 },
    { key: 'differential', label: 'Differential diagnosis', rows: 2 },
    { key: 'icd', label: 'ICD-10 code', ph: 'e.g. K21.9' },
  ] },
  ayurveda: { title: 'Ayurvedic assessment', fields: [
    { key: 'prakriti', label: 'Prakriti', options: ['Vata', 'Pitta', 'Kapha', 'Vata-Pitta', 'Pitta-Kapha', 'Vata-Kapha', 'Sama'] },
    { key: 'vikriti', label: 'Vikriti (dosha imbalance)', options: ['Vata', 'Pitta', 'Kapha'], multi: true },
    { key: 'agni', label: 'Agni', options: ['Sama', 'Vishama', 'Tikshna', 'Manda'] },
    { key: 'koshtha', label: 'Koshtha', options: ['Mridu', 'Madhyama', 'Krura'] },
    { key: 'nadi', label: 'Nadi pariksha', ph: 'e.g. Pitta-pradhana, tikshna' },
    { key: 'jihva', label: 'Jihva (tongue)', ph: 'e.g. Sama (coated)' },
    { key: 'mala_mutra', label: 'Mala / mutra', ph: 'Bowel and urine' },
    { key: 'ashtavidha', label: 'Ashtavidha pariksha — other findings', rows: 2 },
    { key: 'roga', label: 'Roga nidana (Ayurvedic diagnosis)', ph: 'e.g. Amlapitta' },
  ] },
  unani: { title: 'Unani assessment', fields: [
    { key: 'mizaj', label: 'Mizaj (temperament)', options: ['Damvi (sanguine)', 'Balghami (phlegmatic)', 'Safravi (choleric)', 'Saudavi (melancholic)'] },
    { key: 'su_mizaj', label: "Su-e-mizaj (derangement)", options: ['Haar (hot)', 'Barid (cold)', 'Ratab (moist)', 'Yabis (dry)'], multi: true },
    { key: 'nabz', label: 'Nabz (pulse)', ph: 'e.g. Azeem, sari' },
    { key: 'baul', label: 'Baul (urine)', ph: 'Colour, consistency' },
    { key: 'baraz', label: 'Baraz (stool)', ph: '' },
    { key: 'asbab', label: 'Asbab-e-sitta zarooriya (lifestyle factors)', rows: 2 },
    { key: 'tashkhees', label: 'Tashkhees (Unani diagnosis)' },
  ] },
  homeopathy: { title: 'Homoeopathic case taking', fields: [
    { key: 'mentals', label: 'Mental generals', rows: 2, ph: 'Fears, anxiety, irritability, desires' },
    { key: 'physicals', label: 'Physical generals', rows: 2, ph: 'Thermal, appetite, thirst, sleep, perspiration, cravings' },
    { key: 'modalities', label: 'Modalities', ph: 'Better / worse from' },
    { key: 'particulars', label: 'Particulars', rows: 2 },
    { key: 'thermal', label: 'Thermal state', options: ['Chilly', 'Hot', 'Ambithermal'] },
    { key: 'miasm', label: 'Miasm', options: ['Psora', 'Sycosis', 'Syphilis', 'Tubercular', 'Mixed'] },
    { key: 'totality', label: 'Totality of symptoms', rows: 2 },
    { key: 'repertorisation', label: 'Repertorisation / remedy differentials', rows: 2 },
  ] },
  yoga: { title: 'Yoga therapy assessment', fields: [
    { key: 'goal', label: 'Wellbeing goal', ph: 'e.g. stress, posture, sleep' },
    { key: 'posture', label: 'Posture and flexibility', rows: 2 },
    { key: 'breath', label: 'Breathing pattern', ph: 'e.g. shallow chest breathing' },
    { key: 'activity', label: 'Activity level', options: ['Sedentary', 'Light', 'Moderate', 'Active'] },
    { key: 'stress', label: 'Stress (1–10)', ph: '' },
    { key: 'limits', label: 'Limitations / contraindications', rows: 2, ph: 'Injuries, surgery, pregnancy, BP' },
    { key: 'referral', label: 'Needs medical review?', options: ['No', 'Yes — advised to see a doctor'] },
  ] },
  naturopathy: { title: 'Naturopathy assessment', fields: [
    { key: 'diet', label: 'Diet history', rows: 2 },
    { key: 'elimination', label: 'Elimination (bowel, sweat, urine)', ph: '' },
    { key: 'sleep', label: 'Sleep', ph: '' },
    { key: 'lifestyle', label: 'Lifestyle and stress', rows: 2 },
    { key: 'body', label: 'Body constitution / BMI', ph: '' },
    { key: 'limits', label: 'Contraindications to therapy', rows: 2 },
    { key: 'referral', label: 'Needs medical review?', options: ['No', 'Yes — advised to see a doctor'] },
  ] },
};
export const assessmentLabel = (sys?: string, practitioner?: boolean) => practitioner === false ? 'Wellness assessment' : sys === 'allopathy' ? 'Assessment / diagnosis' : 'Assessment';

const F = 'Inter,ui-sans-serif,system-ui,-apple-system,sans-serif';
export const DW_CSS = `
.dw{background:#F4F6FA;min-height:100%;font-family:${F};color:#111A35}
.dw *{box-sizing:border-box}
.dw .ad-content{padding:22px clamp(12px,2.4vw,26px) 60px}
.dw-sub{margin:3px 0 0!important;font-size:13.5px!important;color:#5B6582}
.dw-standing{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:14px;margin-bottom:16px;font-size:13px}
.dw-standing b{display:block;font-size:13.5px}.dw-standing span{color:inherit;opacity:.85}
.dw-standing.warn{background:#FFF7E8;border:1px solid #FCD9A0;color:#8A4B06}
.dw-standing.bad{background:#FEF2F2;border:1px solid #FCA5A5;color:#991B1B}
.dw-reg{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:999px;white-space:nowrap}
.dw-reg.ok{background:#E9F8EF;color:#15803D}.dw-reg.therapist{background:#EEF3FE;color:#2F6FED}.dw-reg.pending{background:#FFF4E5;color:#B45309}
.dw-list{display:flex;flex-direction:column}
.dw-li{display:flex;align-items:center;gap:12px;padding:11px 4px;border-top:1px solid #EEF1F6;cursor:default}
.dw-li:first-child{border-top:0}
.dw-li.click{cursor:pointer;border-radius:10px;padding-left:8px;padding-right:8px}.dw-li.click:hover{background:#F6F8FD}
.dw-li>div{flex:1;min-width:0}
.dw-li b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dw-li small{display:block;font-size:12px;color:#6B7590;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dw-li>.dw-time,.dw-time{flex:0 0 66px;width:66px;text-align:center;font-size:12px;font-weight:800;color:#2F6FED;background:#EEF3FE;border-radius:10px;padding:7px 2px;line-height:1.15}
.dw-time small{display:block;font-weight:600;color:#6B7590;font-size:10.5px}
.dw-acts{display:flex;gap:6px;flex-shrink:0}
.dw-mini{display:inline-flex;align-items:center;gap:5px;border:1px solid #E3E8F0;background:#fff;color:#2B3555;font:700 12px ${F};padding:6px 10px;border-radius:9px;cursor:pointer;white-space:nowrap}
.dw-mini:hover{border-color:#C9D6F5}.dw-mini.pri{background:#2F6FED;border-color:#2F6FED;color:#fff}
.dw-mini:disabled{opacity:.5;cursor:not-allowed}
.dw-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(300px,1fr);gap:18px;align-items:start}
.dw-grid>div{display:flex;flex-direction:column;gap:18px;min-width:0}
.dw-grid .ad-card{margin:0}
.dw-tag{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;color:#5B6582;background:#F2F4F8;border-radius:7px;padding:2px 7px}
.dw-tag.red{background:#FDECEE;color:#D92D20}.dw-tag.amber{background:#FFF7E6;color:#B45309}.dw-tag.green{background:#E9F8EF;color:#15803D}.dw-tag.blue{background:#EEF3FE;color:#2F6FED}
.dw-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}
.dw-form .full{grid-column:1/-1}
.dw-chips{display:flex;gap:6px;flex-wrap:wrap}
.dw-chips button{border:1px solid #E3E8F0;background:#fff;color:#2B3555;font:600 12.5px ${F};padding:6px 11px;border-radius:999px;cursor:pointer}
.dw-chips button.on{background:#2F6FED;border-color:#2F6FED;color:#fff}
.dw-kv{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:13px}
.dw-kv dt{color:#6B7590}.dw-kv dd{margin:0;font-weight:600}
.dw-sticky{position:sticky;bottom:10px;display:flex;gap:10px;align-items:center;justify-content:flex-end;flex-wrap:wrap;background:rgba(255,255,255,.95);backdrop-filter:blur(8px);border:1px solid #E3E8F0;border-radius:14px;padding:10px 12px;box-shadow:0 10px 26px rgba(17,26,53,.1);z-index:20;margin-top:6px}
.dw-sticky .grow{flex:1;font-size:12.5px;color:#6B7590;min-width:150px}
.dw-sec-h{font-size:11.5px;letter-spacing:.9px;text-transform:uppercase;font-weight:800;color:#7A849E;margin:2px 0 10px}
.dw-pt{display:flex;align-items:center;gap:12px}
.dw-pt b{font-size:16px}
.dw-allergy{display:flex;gap:8px;align-items:flex-start;padding:9px 11px;border-radius:11px;font-size:12.5px;background:#FEF2F2;border:1px solid #FCA5A5;color:#991B1B;margin-top:10px}
.dw-allergy.ok{background:#F0FDF4;border-color:#BBF7D0;color:#166534}
.dw-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.dw-day{background:#fff;border:1px solid #E8ECF3;border-radius:14px;padding:10px;min-height:120px;display:flex;flex-direction:column;gap:6px}
.dw-day.today{border-color:#2F6FED;box-shadow:0 0 0 3px rgba(47,111,237,.1)}
.dw-day.off{background:repeating-linear-gradient(135deg,#FBFBFD,#FBFBFD 8px,#F3F5F9 8px,#F3F5F9 16px)}
.dw-day h4{margin:0;font-size:12px;font-weight:800;color:#2B3555;display:flex;justify-content:space-between}
.dw-day h4 small{font-weight:600;color:#7A849E}
.dw-slot{font-size:11.5px;border-radius:8px;padding:5px 7px;background:#EEF3FE;color:#1E40AF;line-height:1.3}
.dw-slot.appt{background:#2F6FED;color:#fff}
.dw-slot.off{background:#FFF4E5;color:#B45309}
.dw-slot.block{background:#F1F5F9;color:#475569}
.dw-range{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}
.dw-range .ad-in{width:auto}
.dw-meter{height:8px;background:#EEF1F6;border-radius:99px;overflow:hidden}.dw-meter>i{display:block;height:100%;border-radius:99px}
.dw-q{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.dw-q>div{background:#fff;border:1px solid #E8ECF3;border-radius:14px;padding:13px 14px}
.dw-q small{display:block;font-size:12px;color:#6B7590;font-weight:600}
.dw-q b{display:block;font-size:22px;margin:3px 0 2px;letter-spacing:-.4px}
.dw-q em{font-style:normal;font-size:11.5px;color:#6B7590}
.dw-q .good b{color:#15803D}.dw-q .warn b{color:#B45309}.dw-q .bad b{color:#D92D20}
.dw-thread{display:flex;flex-direction:column;gap:8px}
@media(max-width:1060px){.dw-grid{grid-template-columns:1fr}.dw-week{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.dw-form{grid-template-columns:1fr}.dw-q{grid-template-columns:1fr 1fr}.dw-week{grid-template-columns:1fr}.dw-li{flex-wrap:wrap}.dw-acts{width:100%;justify-content:flex-end}.dw .ad-hello-r{width:100%}}
`;
