import { useState, useEffect } from 'react';
import { useAuth } from '../store';
import { api } from '../api';
import {
  User, UserPlus, Stethoscope, Briefcase, Mail, Lock, Eye, EyeOff, Phone, ShieldCheck, Flower2, ArrowRight,
  Pill, Leaf, Sprout, FlaskConical, PersonStanding, KeyRound, MailCheck, CheckCircle2,
} from 'lucide-react';
import { Person } from '../components/Illustrations';

type Mode = 'login' | 'patient-register' | 'doctor-register' | 'agent-register';

const SPECIALTIES = [
  { id: 'allopathy',   label: 'Allopathy',    Icon: Stethoscope },
  { id: 'homeopathy',  label: 'Homeopathy',   Icon: Pill },
  { id: 'ayurveda',    label: 'Ayurveda',     Icon: Leaf },
  { id: 'yoga',        label: 'Yoga Therapy', Icon: PersonStanding },
  { id: 'naturopathy', label: 'Naturopathy',  Icon: Sprout },
  { id: 'unani',       label: 'Unani',        Icon: FlaskConical },
];

const PW_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;
const PW_HINT = 'Password must be 8+ characters with an uppercase letter, a lowercase letter, a number and one of @ $ ! % * ? &';

const C = { ink: '#14123A', grey: '#5F5B82', line: '#E3DEF5', main: '#6D28D9' };
const GRAD = 'linear-gradient(90deg,#7C3AED 0%,#5B3BEA 50%,#2563EB 100%)';

function Field({ label, type = 'text', placeholder, value, onChange, icon: Icon, autoComplete }: {
  label: string; type?: string; placeholder: string; value: string; onChange: (v: string) => void; icon?: any; autoComplete?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const isPassword = type === 'password';
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: 'block', fontSize: 15, fontWeight: 700, color: C.ink, marginBottom: 7 }}>{label}</label>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {Icon && <Icon size={20} color={focused ? C.main : '#3F3A66'} style={{ position: 'absolute', left: 16, pointerEvents: 'none' }} />}
        <input type={isPassword ? (showPw ? 'text' : 'password') : type} placeholder={placeholder} value={value} autoComplete={autoComplete}
          onChange={e => onChange(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={{ width: '100%', padding: `14px ${isPassword ? 58 : 16}px 14px ${Icon ? 50 : 16}px`, borderRadius: 14, fontSize: 15.5, color: C.ink, outline: 'none', background: '#fff', boxSizing: 'border-box',
            border: `1.5px solid ${focused ? '#8B5CF6' : C.line}`, boxShadow: focused ? '0 0 0 4px rgba(139,92,246,.12)' : '0 2px 6px rgba(40,30,110,.04)', transition: 'border-color .15s, box-shadow .15s' }} />
        {isPassword && (
          <button type="button" aria-label={showPw ? 'Hide password' : 'Show password'} onClick={() => setShowPw(v => !v)}
            style={{ position: 'absolute', right: 0, top: 8, bottom: 8, width: 52, border: 'none', borderLeft: `1px solid ${C.line}`, background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3F3A66' }}>
            {showPw ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        )}
      </div>
    </div>
  );
}

function SubmitBtn({ loading, label }: { loading: boolean; label: string }) {
  return (
    <button type="submit" disabled={loading} className="au-press" style={{ width: '100%', padding: '15px', borderRadius: 14, border: 'none', background: GRAD, color: '#fff', fontSize: 17, fontWeight: 800,
      cursor: loading ? 'wait' : 'pointer', opacity: loading ? .7 : 1, boxShadow: '0 12px 26px rgba(91,59,234,.32)', marginTop: 4 }}>
      {loading ? 'Please wait…' : label}
    </button>
  );
}

const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
  </svg>
);

const LEGAL = [
  { label: 'Terms of Service', slug: 'terms' }, { label: 'Privacy Policy', slug: 'privacy' }, { label: 'Refund Policy', slug: 'refund-policy' },
  { label: 'Medical Disclaimer', slug: 'medical-disclaimer' }, { label: 'Grievance Officer', slug: 'grievance' }, { label: 'Contact Us', slug: 'contact' },
  { label: 'All Policies', slug: 'legal' },
];

const modal: any = { position: 'fixed', inset: 0, background: 'rgba(20,18,58,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: 16 };
const modalCard: any = { background: '#fff', borderRadius: 24, padding: 30, maxWidth: 420, width: '100%', boxShadow: '0 30px 60px rgba(20,18,58,.3)', fontFamily: 'var(--font-body)' };
const plainInput: any = { width: '100%', padding: '13px 14px', borderRadius: 14, border: `1.5px solid ${C.line}`, fontSize: 15, outline: 'none', boxSizing: 'border-box', marginBottom: 14 };
const ghostBtn: any = { padding: '12px 18px', borderRadius: 14, border: `1.5px solid ${C.line}`, background: '#fff', fontSize: 15, cursor: 'pointer', color: C.grey, fontWeight: 600 };
const gradBtn = (busy: boolean): any => ({ flex: 1, width: '100%', padding: '13px', borderRadius: 14, border: 'none', background: GRAD, color: '#fff', fontSize: 15, fontWeight: 800, cursor: busy ? 'wait' : 'pointer', opacity: busy ? .7 : 1 });
const ModalIcon = ({ Icon }: { Icon: any }) => <div style={{ width: 60, height: 60, borderRadius: 18, background: '#F1ECFF', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}><Icon size={28} color={C.main} /></div>;
const Alert = ({ kind, children }: { kind: 'err' | 'ok'; children: any }) => (
  <div role={kind === 'err' ? 'alert' : 'status'} style={{ padding: '11px 14px', borderRadius: 12, fontSize: 14, marginBottom: 16, lineHeight: 1.5,
    background: kind === 'err' ? '#FEF2F2' : '#ECFDF5', border: `1px solid ${kind === 'err' ? '#FECACA' : '#A7F3D0'}`, color: kind === 'err' ? '#991B1B' : '#065F46' }}>{children}</div>
);

export default function AuthPage() {
  const { login, loading: authLoading } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');
  const [googleOn, setGoogleOn] = useState(false);

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Patient register fields
  const [pName, setPName] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pPassword, setPPassword] = useState('');
  const [pConfirm, setPConfirm] = useState('');

  // Doctor register fields
  const [dName, setDName] = useState('');
  const [dEmail, setDEmail] = useState('');
  const [dPhone, setDPhone] = useState('');
  const [dPassword, setDPassword] = useState('');
  const [dConfirm, setDConfirm] = useState('');
  const [dSystem, setDSystem] = useState('allopathy');

  // Forgot password
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  // Reset password
  const [showReset, setShowReset] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [resetUserId, setResetUserId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Email verification
  const [showVerify, setShowVerify] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');
  const [verifyErr, setVerifyErr] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);

  const openVerify = (em: string) => { setVerifyEmail(em); setVerifyCode(''); setVerifyMsg(''); setVerifyErr(''); setShowVerify(true); };
  const handleVerify = async () => {
    setVerifyErr(''); setVerifyMsg('');
    if (!/^\d{6}$/.test(verifyCode.trim())) { setVerifyErr('Enter the 6-digit code.'); return; }
    setVerifyBusy(true);
    try {
      await api.post('/auth/verify-email', { email: verifyEmail, otp_code: verifyCode.trim() });
      setShowVerify(false); setMode('login'); setEmail(verifyEmail); setError('');
      setRegSuccess('Email verified! You can now sign in.');
    } catch (err: any) {
      setVerifyErr(err.response?.data?.error?.message || 'Verification failed. Try again.');
    } finally { setVerifyBusy(false); }
  };
  const handleResend = async () => {
    setVerifyErr(''); setVerifyMsg('');
    try {
      await api.post('/auth/resend-verification', { email: verifyEmail });
      setVerifyMsg('A new code has been sent. Check your inbox and spam folder.');
    } catch (err: any) {
      setVerifyErr(err.response?.status === 429 ? 'Too many attempts. Please wait a few minutes.' : 'Could not send a code. Try again.');
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    const oauthError = params.get('oauth_error');

    // OAuth handled in App.tsx

    const OAUTH_MSG: Record<string, string> = {
      cancelled: 'Google sign-in was cancelled.',
      not_configured: 'Google sign-in is not available yet. Please use email and password.',
      account_disabled: 'This account has been disabled. Contact support.',
      no_email: 'Google did not share a verified email address.',
    };
    if (oauthError) {
      setError(OAUTH_MSG[oauthError] || 'Google sign-in failed. Please try again or use email/password.');
      window.history.replaceState({}, '', window.location.pathname);
    }
    const stored = sessionStorage.getItem('oauth_error');
    if (stored) { setError(stored); sessionStorage.removeItem('oauth_error'); }
    fetch('/api/v1/auth/google/status').then(r => r.json()).then(d => setGoogleOn(!!d?.data?.enabled)).catch(() => {});

    // Handle password reset
    const token = params.get('reset_token');
    const userId = params.get('user_id');
    if (token && userId) {
      setResetToken(token);
      setResetUserId(userId);
      setShowReset(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    await login(email, password);
    setTimeout(() => { const e = useAuth.getState().error; if (e) { setError(e); if (/verify your email/i.test(e)) openVerify(email); } }, 100);
  };

  const handlePatientRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pPassword !== pConfirm) { setError('Passwords do not match.'); return; }
    if (!PW_RULE.test(pPassword)) { setError(PW_HINT); return; }
    setError(''); setLoading(true);
    try {
      await api.post('/auth/register', { full_name: pName, email: pEmail, phone: pPhone, password: pPassword, role: 'patient' });
      setRegSuccess('Account created! Enter the code we emailed you.'); openVerify(pEmail);
      setMode('login'); setEmail(pEmail);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Registration failed.');
    } finally { setLoading(false); }
  };

  const handleAgentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName || !email || !password || !pPhone) { setError('Please fill all required fields.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
    if (!PW_RULE.test(password)) { setError(PW_HINT); return; }
    setLoading(true); setError('');
    try {
      await api.post('/auth/register', { full_name: pName, email, phone: pPhone, password, role: 'agent' });
      setRegSuccess('Agent account created! Enter the code we emailed you.'); openVerify(email);
      setMode('login'); setEmail(email);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Registration failed.');
    } finally { setLoading(false); }
  };

  const handleDoctorRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dPassword !== dConfirm) { setError('Passwords do not match.'); return; }
    if (!PW_RULE.test(dPassword)) { setError(PW_HINT); return; }
    setError(''); setLoading(true);
    try {
      await api.post('/auth/register', { full_name: dName, email: dEmail, phone: dPhone, password: dPassword, role: 'doctor', medical_system: dSystem });
      setRegSuccess('Doctor account created! Enter the code we emailed you.'); openVerify(dEmail);
      setMode('login'); setEmail(dEmail);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Registration failed.');
    } finally { setLoading(false); }
  };

  const handleForgotPassword = async () => {
    if (!forgotEmail.trim()) { alert('Please enter your email.'); return; }
    setForgotLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: forgotEmail.trim() });
    } catch {}
    setForgotSent(true);
    setForgotLoading(false);
  };

  const handleResetPassword = async () => {
    if (!newPassword || !confirmPassword) { alert('Please fill in all fields.'); return; }
    if (newPassword !== confirmPassword) { alert('Passwords do not match.'); return; }
    if (newPassword.length < 8) { alert('Password must be at least 8 characters.'); return; }
    setResetLoading(true);
    try {
      await api.post('/auth/reset-password', { user_id: resetUserId, token: resetToken, new_password: newPassword });
      setResetSuccess(true);
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Reset failed. Please request a new link.');
    } finally { setResetLoading(false); }
  };

  const TABS: [Mode, string, any][] = [['login', 'Sign in', User], ['patient-register', 'Patient', UserPlus], ['doctor-register', 'Doctor', Stethoscope], ['agent-register', 'Agent', Briefcase]];
  const switchMode = (m: Mode) => { setMode(m); setError(''); setRegSuccess(''); };
  const HEAD: Record<Mode, [string, string]> = {
    'login': ['Welcome back', 'Sign in to your Deemona Doctors account'],
    'patient-register': ['Create your account', 'Consult verified doctors from anywhere'],
    'doctor-register': ['Join as a doctor', 'Grow your practice with Deemona Doctors'],
    'agent-register': ['Become an agent', 'Earn commission by referring patients and doctors'],
  };

  // Reset password screen
  if (showReset) {
    return (
      <div className="au-right" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-body)', padding: 24 }}>
        <div style={{ ...modalCard, maxWidth: 460, padding: 36 }}>
          <ModalIcon Icon={resetSuccess ? CheckCircle2 : KeyRound} />
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 800, color: C.ink, margin: '0 0 6px' }}>{resetSuccess ? 'Password reset!' : 'Set a new password'}</h2>
          <p style={{ fontSize: 15, color: C.grey, margin: '0 0 22px' }}>{resetSuccess ? 'You can now sign in with your new password.' : 'Choose a strong password you haven\'t used before.'}</p>
          {!resetSuccess ? (
            <>
              <Field label="New password" type="password" icon={Lock} placeholder="Minimum 8 characters" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
              <Field label="Confirm password" type="password" icon={Lock} placeholder="Repeat your new password" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" />
              <button onClick={handleResetPassword} disabled={resetLoading} style={gradBtn(resetLoading)}>{resetLoading ? 'Resetting…' : 'Reset password'}</button>
            </>
          ) : (
            <button onClick={() => { setShowReset(false); setResetSuccess(false); setNewPassword(''); setConfirmPassword(''); }} style={gradBtn(false)}>Sign in now →</button>
          )}
        </div>
        <style>{STYLES}</style>
      </div>
    );
  }

  return (
    <>
      {showVerify && (
        <div style={modal}>
          <div style={modalCard}>
            <ModalIcon Icon={MailCheck} />
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800, color: C.ink, margin: '0 0 6px' }}>Verify your email</h2>
            <p style={{ fontSize: 14.5, color: C.grey, margin: '0 0 16px', lineHeight: 1.6 }}>We sent a 6-digit code to <strong>{verifyEmail}</strong>. It is valid for 10 minutes. Check your spam folder too.</p>
            {verifyErr && <Alert kind="err">{verifyErr}</Alert>}
            {verifyMsg && <Alert kind="ok">{verifyMsg}</Alert>}
            <input inputMode="numeric" maxLength={6} value={verifyCode} onChange={e => setVerifyCode(e.target.value.replace(/\D/g, ''))} placeholder="••••••" autoFocus
              onKeyDown={e => e.key === 'Enter' && handleVerify()} style={{ ...plainInput, fontSize: 24, letterSpacing: 10, textAlign: 'center', fontWeight: 700 }} />
            <button onClick={handleVerify} disabled={verifyBusy} style={{ ...gradBtn(verifyBusy), marginBottom: 12 }}>{verifyBusy ? 'Verifying…' : 'Verify email'}</button>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <button onClick={handleResend} style={{ border: 'none', background: 'none', color: C.main, cursor: 'pointer', fontWeight: 700, padding: 0 }}>Resend code</button>
              <button onClick={() => setShowVerify(false)} style={{ border: 'none', background: 'none', color: C.grey, cursor: 'pointer', padding: 0 }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {showForgot && (
        <div style={{ ...modal, zIndex: 1000 }}>
          <div style={modalCard}>
            <ModalIcon Icon={forgotSent ? MailCheck : KeyRound} />
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800, color: C.ink, margin: '0 0 6px' }}>{forgotSent ? 'Check your email' : 'Forgot password?'}</h2>
            {!forgotSent ? (
              <>
                <p style={{ fontSize: 14.5, color: C.grey, margin: '0 0 18px' }}>Enter your email and we'll send you a reset link.</p>
                <input type="email" value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} placeholder="you@example.com" autoFocus
                  onKeyDown={e => e.key === 'Enter' && handleForgotPassword()} style={plainInput} />
                <div style={{ display: 'flex', gap: 10 }}>
                  <button onClick={() => { setShowForgot(false); setForgotEmail(''); }} style={ghostBtn}>Cancel</button>
                  <button onClick={handleForgotPassword} disabled={forgotLoading} style={gradBtn(forgotLoading)}>{forgotLoading ? 'Sending…' : 'Send reset link'}</button>
                </div>
              </>
            ) : (
              <>
                <p style={{ fontSize: 14.5, color: C.grey, lineHeight: 1.6, margin: '0 0 20px' }}>If <strong>{forgotEmail}</strong> has an account, a reset link has been sent. Check your inbox and spam folder.</p>
                <button onClick={() => { setShowForgot(false); setForgotEmail(''); setForgotSent(false); }} style={gradBtn(false)}>Done</button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="au-wrap" style={{ display: 'flex', minHeight: '100vh', fontFamily: 'var(--font-body)' }}>
        {/* ── Left: brand panel ── */}
        <div className="au-hero" style={{ flex: '0 0 46%', position: 'relative', overflow: 'hidden', color: '#fff', padding: '40px 52px 36px', display: 'flex', flexDirection: 'column',
          background: 'linear-gradient(160deg,#1B1464 0%,#2A1C8F 40%,#4B2BC9 75%,#6D3BEA 100%)' }}>
          <svg aria-hidden="true" viewBox="0 0 700 1000" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
            <path d="M420 0 C 520 120, 600 120, 700 60 L700 0Z" fill="#7C3AED" opacity=".45" />
            <path d="M0 760 C 180 680, 380 720, 700 640 L700 1000 L0 1000Z" fill="#3B5BDB" opacity=".35" />
            <path d="M0 860 C 220 800, 420 860, 700 780 L700 1000 L0 1000Z" fill="#7C3AED" opacity=".35" />
            <path d="M380 1000 C 470 930, 600 920, 700 940 L700 1000Z" fill="#C026D3" opacity=".35" />
          </svg>
          {/* Doctor */}
          <div className="au-doc" aria-hidden="true" style={{ position: 'absolute', right: -24, top: 250, width: '40%', maxWidth: 300, aspectRatio: '0.82' }}>
            <div style={{ position: 'absolute', inset: '6% 0 0 8%', borderRadius: '58% 42% 40% 60% / 45% 40% 60% 55%', background: 'linear-gradient(160deg,#6D5BFF,#8B5CF6 60%,#A855F7)', opacity: .85 }} />
            <svg viewBox="0 0 200 240" width="100%" height="100%" style={{ position: 'relative' }}>
              <Person skin="#E8B08A" hair="#1F130E" coat="#FFFFFF" shirt="#60A5FA" long steth x={6} y={8} w={188} h={226} />
            </svg>
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 60, height: 60, borderRadius: 18, background: 'linear-gradient(135deg,#22D3EE,#6366F1 45%,#EC4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 24px rgba(0,0,0,.25)' }}>
              <span style={{ fontSize: 40, fontWeight: 800, lineHeight: 1, marginTop: -3 }}>+</span>
            </div>
            <div>
              <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05, fontFamily: 'var(--font-display)' }}>Deemona<br />Doctors</div>
              <div style={{ fontSize: 14.5, opacity: .85, marginTop: 4 }}>Healthcare for Everyone</div>
            </div>
          </div>

          <div style={{ position: 'relative', maxWidth: 440, marginTop: 40 }}>
            <h1 style={{ fontSize: 48, fontWeight: 800, lineHeight: 1.08, margin: 0, fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
              Healthcare that meets you where <span style={{ background: 'linear-gradient(90deg,#C084FC,#E879F9)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>you are</span>
            </h1>
            <div style={{ width: 54, height: 5, borderRadius: 3, background: 'linear-gradient(90deg,#A855F7,#E879F9)', margin: '22px 0' }} />
            <p className="au-lead" style={{ fontSize: 18, lineHeight: 1.5, opacity: .92, margin: 0, maxWidth: 330 }}>
              Connect with verified practitioners across Allopathy, Homeopathy, Ayurveda, Yoga Therapy, Naturopathy and Unani — all in one place.
            </p>
          </div>

          <div className="au-feats" style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 16, marginTop: 30, maxWidth: 360 }}>
            {[[ShieldCheck, 'Verified Practitioners', 'Every doctor\'s registration is checked'], [Lock, 'Secure & Private', 'Your health information stays confidential'], [Flower2, 'Multiple Medical Systems', 'Modern and traditional care, together']].map(([I, t, d]: any) => (
              <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 54, height: 54, borderRadius: 16, background: 'linear-gradient(160deg,rgba(124,58,237,.9),rgba(99,102,241,.7))', border: '1px solid rgba(255,255,255,.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><I size={26} /></div>
                <div><div style={{ fontSize: 18, fontWeight: 800 }}>{t}</div><div style={{ fontSize: 14, opacity: .85 }}>{d}</div></div>
              </div>
            ))}
          </div>

          <div className="au-systems" style={{ position: 'relative', marginTop: 'auto', paddingTop: 34, display: 'grid', gridTemplateColumns: 'repeat(6,minmax(0,1fr))', gap: 10 }}>
            {SPECIALTIES.map(s => (
              <div key={s.id} style={{ textAlign: 'center', padding: '14px 4px 12px', borderRadius: 16, background: 'rgba(255,255,255,.1)', border: '1px solid rgba(255,255,255,.16)', backdropFilter: 'blur(4px)' }}>
                <s.Icon size={30} strokeWidth={1.8} />
                <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6, lineHeight: 1.2 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Right: form ── */}
        <div className="au-right" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 32px 28px', overflowY: 'auto' }}>
          <div className="au-mobile-brand" style={{ display: 'none', alignItems: 'center', gap: 10, marginBottom: 18 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'linear-gradient(135deg,#22D3EE,#6366F1 45%,#EC4899)', color: '#fff', fontSize: 28, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: C.ink, fontFamily: 'var(--font-display)' }}>Deemona Doctors</div>
          </div>
          <div className="au-card" style={{ width: '100%', maxWidth: 720, background: 'rgba(255,255,255,.92)', borderRadius: 30, border: '1px solid #ECE7FA', boxShadow: '0 30px 70px rgba(60,40,160,.12)', padding: 20 }}>
            <div className="au-tabs" role="tablist" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', border: `1px solid ${C.line}`, borderRadius: 18, overflow: 'hidden', background: '#F7F5FD' }}>
              {TABS.map(([key, label, Icon], i) => {
                const on = mode === key;
                return (
                  <button key={key} role="tab" aria-selected={on} onClick={() => switchMode(key)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '17px 8px', border: 'none',
                    borderLeft: i && !on ? `1px solid ${C.line}` : 'none', borderRadius: on ? 16 : 0, cursor: 'pointer', fontSize: 17, fontWeight: 700,
                    background: on ? 'linear-gradient(135deg,#7C3AED,#5B3BEA)' : 'transparent', color: on ? '#fff' : C.ink, boxShadow: on ? '0 10px 22px rgba(109,40,217,.3)' : 'none' }}>
                    <Icon size={22} /> <span className="au-tab-l">{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="au-form" style={{ maxWidth: 572, margin: '0 auto', padding: '30px 8px 8px' }}>
              <div style={{ textAlign: 'center', marginBottom: 26 }}>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 44, fontWeight: 800, color: C.ink, margin: 0, letterSpacing: '-0.02em' }}>{HEAD[mode][0]}</h2>
                <p style={{ fontSize: 18, color: C.grey, margin: '8px 0 0' }}>{HEAD[mode][1]}</p>
              </div>

              {error && <Alert kind="err">{error}</Alert>}
              {regSuccess && <Alert kind="ok">{regSuccess}</Alert>}

              {mode === 'login' && (
                <form onSubmit={handleLogin}>
                  <Field label="Email address" type="email" icon={Mail} placeholder="Enter your email" value={email} onChange={setEmail} autoComplete="email" />
                  <Field label="Password" type="password" icon={Lock} placeholder="Enter your password" value={password} onChange={setPassword} autoComplete="current-password" />
                  <div style={{ textAlign: 'right', margin: '-4px 0 22px' }}>
                    <button type="button" onClick={() => setShowForgot(true)} style={{ border: 'none', background: 'none', padding: 0, fontSize: 16, color: C.main, cursor: 'pointer', fontWeight: 800 }}>Forgot password?</button>
                  </div>
                  <SubmitBtn loading={loading || !!authLoading} label="Sign In" />
                </form>
              )}

              {mode === 'patient-register' && (
                <form onSubmit={handlePatientRegister}>
                  <Field label="Full name" icon={User} placeholder="Your full name" value={pName} onChange={setPName} autoComplete="name" />
                  <div className="au-two" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Field label="Email address" type="email" icon={Mail} placeholder="you@example.com" value={pEmail} onChange={setPEmail} autoComplete="email" />
                    <Field label="Phone number" type="tel" icon={Phone} placeholder="+91 98765 43210" value={pPhone} onChange={setPPhone} autoComplete="tel" />
                  </div>
                  <div className="au-two" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Field label="Password" type="password" icon={Lock} placeholder="e.g. Test@12345" value={pPassword} onChange={setPPassword} autoComplete="new-password" />
                    <Field label="Confirm password" type="password" icon={Lock} placeholder="Repeat password" value={pConfirm} onChange={setPConfirm} autoComplete="new-password" />
                  </div>
                  <p style={{ fontSize: 13, color: C.grey, margin: '-4px 0 16px', lineHeight: 1.5 }}>{PW_HINT}</p>
                  <SubmitBtn loading={loading} label="Create patient account" />
                </form>
              )}

              {mode === 'doctor-register' && (
                <form onSubmit={handleDoctorRegister}>
                  <Field label="Full name" icon={User} placeholder="Dr. Your Name" value={dName} onChange={setDName} autoComplete="name" />
                  <div className="au-two" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Field label="Email address" type="email" icon={Mail} placeholder="doctor@example.com" value={dEmail} onChange={setDEmail} autoComplete="email" />
                    <Field label="Phone number" type="tel" icon={Phone} placeholder="+91 98765 43210" value={dPhone} onChange={setDPhone} autoComplete="tel" />
                  </div>
                  <label style={{ display: 'block', fontSize: 15, fontWeight: 700, color: C.ink, marginBottom: 8 }}>Medical system</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8, marginBottom: 16 }}>
                    {SPECIALTIES.map(s => {
                      const on = dSystem === s.id;
                      return (
                        <button type="button" key={s.id} onClick={() => setDSystem(s.id)} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px', borderRadius: 12, cursor: 'pointer', fontSize: 14, fontWeight: 700,
                          border: `1.5px solid ${on ? '#8B5CF6' : C.line}`, background: on ? '#F3EEFF' : '#fff', color: on ? C.main : C.ink }}>
                          <s.Icon size={17} /> {s.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="au-two" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Field label="Password" type="password" icon={Lock} placeholder="e.g. Test@12345" value={dPassword} onChange={setDPassword} autoComplete="new-password" />
                    <Field label="Confirm password" type="password" icon={Lock} placeholder="Repeat password" value={dConfirm} onChange={setDConfirm} autoComplete="new-password" />
                  </div>
                  <p style={{ fontSize: 13, color: C.grey, margin: '-4px 0 16px', lineHeight: 1.5 }}>{PW_HINT}</p>
                  <SubmitBtn loading={loading} label="Create doctor account" />
                  <p style={{ fontSize: 13, color: C.grey, margin: '12px 0 0', textAlign: 'center' }}>After signing up you'll add your registration number, licence and certificates for verification.</p>
                </form>
              )}

              {mode === 'agent-register' && (
                <form onSubmit={handleAgentRegister}>
                  <Field label="Full name" icon={User} placeholder="As per Aadhaar" value={pName} onChange={setPName} autoComplete="name" />
                  <div className="au-two" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Field label="Email address" type="email" icon={Mail} placeholder="you@example.com" value={email} onChange={setEmail} autoComplete="email" />
                    <Field label="Mobile number" type="tel" icon={Phone} placeholder="+91 98765 43210" value={pPhone} onChange={setPPhone} autoComplete="tel" />
                  </div>
                  <div className="au-two" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Field label="Password" type="password" icon={Lock} placeholder="e.g. Test@12345" value={password} onChange={setPassword} autoComplete="new-password" />
                    <Field label="Confirm password" type="password" icon={Lock} placeholder="Repeat password" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" />
                  </div>
                  <p style={{ fontSize: 13, color: C.grey, margin: '-4px 0 16px', lineHeight: 1.5 }}>{PW_HINT}</p>
                  <SubmitBtn loading={loading} label="Register as agent" />
                </form>
              )}

              {googleOn && (mode === 'login' || mode === 'patient-register') && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, margin: '22px 0', color: C.grey, fontSize: 16 }}>
                    <span style={{ flex: 1, height: 1, background: C.line }} /> or <span style={{ flex: 1, height: 1, background: C.line }} />
                  </div>
                  <a href="/api/v1/auth/google" className="au-press" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, width: '100%', padding: '14px', borderRadius: 14, boxSizing: 'border-box',
                    border: `1.5px solid ${C.line}`, background: '#F8F6FF', color: C.ink, fontSize: 17, fontWeight: 800, textDecoration: 'none' }}>
                    <GoogleG /> Continue with Google
                  </a>
                </>
              )}
            </div>

            <div style={{ marginTop: 24, padding: '18px 16px', borderRadius: 18, background: '#F3F0FD', textAlign: 'center', fontSize: 16.5, color: C.grey }}>
              {mode === 'login'
                ? <>New to Deemona Doctors?{' '}<button onClick={() => switchMode('patient-register')} style={linkBtn}>Create an account <ArrowRight size={18} /></button></>
                : <>Already have an account?{' '}<button onClick={() => switchMode('login')} style={linkBtn}>Sign in <ArrowRight size={18} /></button></>}
            </div>
          </div>

          <nav aria-label="Legal" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', marginTop: 24, maxWidth: 720 }}>
            {LEGAL.map((l, i) => (
              <a key={l.slug} href={`/${l.slug}.html`} target="_blank" rel="noreferrer"
                style={{ fontSize: 14, color: '#3F3A66', textDecoration: 'none', padding: '2px 12px', borderLeft: i ? `1px solid #C9C2E6` : 'none', margin: '3px 0' }}>{l.label}</a>
            ))}
          </nav>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 14, color: '#3F3A66' }}><Lock size={15} /> Your data is protected and handled with care.</div>
          <div style={{ marginTop: 8, fontSize: 12, color: '#7A7699', textAlign: 'center' }}>© Deemona Global Solutions, New Delhi 110075 · Grievance Officer: Abhishek · 9654135922</div>
        </div>
      </div>
      <style>{STYLES}</style>
    </>
  );
}

const linkBtn: any = { display: 'inline-flex', alignItems: 'center', gap: 6, border: 'none', background: 'none', padding: 0, color: '#6D28D9', fontSize: 16.5, fontWeight: 800, cursor: 'pointer' };

const STYLES = `
  .au-right { background:
    radial-gradient(600px 400px at 100% 0%, #EDE6FF 0%, rgba(237,230,255,0) 70%),
    radial-gradient(500px 360px at 100% 100%, #F0E4FF 0%, rgba(240,228,255,0) 70%),
    linear-gradient(180deg,#F8F6FF,#F3F0FC); }
  .au-press { transition: transform .12s, box-shadow .12s; }
  .au-press:hover { transform: translateY(-1px); }
  @media (max-width: 1440px) { .au-doc { width: 34% !important; top: 290px !important; } .au-systems { grid-template-columns: repeat(3,minmax(0,1fr)) !important; } }
  @media (max-width: 1280px) { .au-doc { display: none; } }
  @media (max-width: 1100px) { .au-hero { flex-basis: 42% !important; padding: 36px 34px !important; } .au-hero h1 { font-size: 38px !important; } .au-systems { grid-template-columns: repeat(3,minmax(0,1fr)) !important; } }
  @media (max-width: 900px) {
    .au-wrap { flex-direction: column; }
    .au-hero { display: none !important; }
    .au-mobile-brand { display: flex !important; }
    .au-right { padding: 24px 14px 24px !important; justify-content: flex-start !important; }
  }
  @media (max-width: 600px) {
    .au-card { padding: 12px !important; border-radius: 24px !important; }
    .au-tabs button { flex-direction: column; gap: 4px !important; font-size: 13px !important; padding: 12px 4px !important; }
    .au-form h2 { font-size: 32px !important; }
    .au-form p { font-size: 15px !important; }
    .au-two { grid-template-columns: 1fr !important; gap: 0 !important; }
  }
`;
