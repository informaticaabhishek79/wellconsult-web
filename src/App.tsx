import { useState, useEffect, useRef } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from './store';
import { api, socketAuth } from './api';
import AuthPage from './pages/AuthPage';
import PatientHome from './pages/PatientHome';
import DoctorSearch from './pages/DoctorSearch';
import BookingPage from './pages/BookingPage';
import PageErrorBoundary from './components/PageErrorBoundary';
import AppointmentsPage from './pages/AppointmentsPage';
import DoctorDashboard from './pages/DoctorDashboard';
import DoctorOnboarding from './pages/DoctorOnboarding';
import DoctorQuestionsPage from './pages/DoctorQuestionsPage';
import DoctorVerificationPage from './pages/DoctorVerificationPage';
import DoctorAppointmentsPage from './pages/DoctorAppointmentsPage';
import PrescriptionsPage from './pages/PrescriptionsPage';
import WritePrescriptionPage from './pages/WritePrescriptionPage';
import DoctorHome from './pages/doctor/Home';
import EmrPage from './pages/doctor/Emr';
import PatientsPage from './pages/doctor/Patients';
import CalendarPage from './pages/doctor/Calendar';
import CredentialsPage from './pages/doctor/Credentials';
import { FollowUpsPage, MessagesPage, PerformancePage, EarningsPage } from './pages/doctor/Practice';
import VerifyRxPage from './pages/VerifyRxPage';
import VaccinationsPage from './pages/VaccinationsPage';
import EmergencyInfoPage from './pages/EmergencyInfoPage';
import FamilyConsentPage from './pages/FamilyConsentPage';
import EmergencyCardPage from './pages/EmergencyCardPage';
import FamilyLockedPage from './pages/FamilyLockedPage';
import CheckinsPage from './pages/CheckinsPage';
import VoiceSearch from './components/VoiceSearch';
import HealthInsightsPage from './pages/HealthInsightsPage';
import MedicinesPage from './pages/MedicinesPage';
import TimelinePage from './pages/TimelinePage';
import CareSheet from './components/CareSheet';
import HealthTrackerPage from './pages/HealthTrackerPage';
import FamilyPage from './pages/FamilyPage';
import DoctorSchedulePage from './pages/DoctorSchedulePage';
import HelpPage from './pages/HelpPage';
import { ActAs } from './api';
import SymptomSearch from './pages/SymptomSearch';
import ChatPage from './pages/ChatPage';
import VideoCallPage from './pages/VideoCallPage';
import AdminPage from './pages/AdminPage';
import ProfilePage from './pages/ProfilePage';
import AskDoctorPage from './pages/AskDoctorPage';
import MedicalHistoryPage from './pages/MedicalHistoryPage';
import MedicalRecordsPage from './pages/MedicalRecordsPage';
import OnlineDoctors from './pages/OnlineDoctors';
import ChatbotPage from './pages/ChatbotPage';
import AgentOnboarding from './pages/AgentOnboarding';
import AgentGate from './pages/AgentGate';
import DoctorEarningsDashboard from './pages/DoctorEarningsDashboard';
import SubscriptionPage from './pages/SubscriptionPage';
import AgentDashboard from './pages/AgentDashboard';
import AgentManagementAdmin from './pages/AgentManagementAdmin';
import DoctorProfilePage from './pages/DoctorProfilePage';
import LegalPage from './pages/LegalPage';
import LegalPagesPublic from './pages/LegalPagesPublic';
import Sidebar from './components/Sidebar';
import { useQuery } from '@tanstack/react-query';

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30000 } } });

interface NavState { path: string; state?: any; }

function AppContent() {
  const { user } = useAuth();
  const presenceSocketRef = useRef<any>(null);
  const [incomingRequest, setIncomingRequest] = useState<{ appointmentId: string; patientName: string; consultType?: string; escalated?: boolean } | null>(null);

  // Connect to socket for presence tracking (doctor online status)
  useEffect(() => {
    presenceSocketRef.current?.disconnect();
    presenceSocketRef.current = null;
    if (!user) return;
    const token = localStorage.getItem('access_token');
    if (!token) return;
    import('socket.io-client').then(({ io }) => {
      const s = io('https://doctors.deemona.com', {
        auth: socketAuth(), path: '/api/socket.io', transports: ['polling'],
      });
      s.on('connect', () => console.log('[Presence] Socket connected, role:', user.role));
      s.on('connect_error', (err: any) => console.log('[Presence] Socket error:', err.message));
      // Doctor: listen for incoming instant consultation requests
      s.on('assessment_red_flag', (d: any) => setRedFlag(d));
    s.on('patient_waiting', (d: any) => setWaitingPts(w => [...w.filter(x => x.appointmentId !== d.appointmentId), d]));
    s.on('patient_left_waiting', (d: any) => setWaitingPts(w => w.filter(x => x.appointmentId !== d.appointmentId)));
    s.on('instant_consult_incoming', (data: { appointmentId: string; patientName: string; consultType?: string; escalated?: boolean }) => {
        console.log('[Presence] Incoming instant request:', data);
        setIncomingRequest(data);
      });
      presenceSocketRef.current = s;
    }).catch((e) => console.log('[Presence] Import error:', e));
    return () => { presenceSocketRef.current?.disconnect(); presenceSocketRef.current = null; };
  }, [user?.id]);

  const handleAcceptRequest = async () => {
    if (!incomingRequest) return;
    const req = incomingRequest; setIncomingRequest(null);
    try {
      await api.post(`/instant/requests/${req.appointmentId}/accept`);
      if (req.consultType === 'video') setVideoCall({ id: req.appointmentId, patientName: req.patientName });
      else setChatAppointment({ id: req.appointmentId, doctorName: req.patientName });
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'This request is no longer available.'); }
  };

  const handleDeclineRequest = async () => {
    if (!incomingRequest) return;
    const req = incomingRequest; setIncomingRequest(null);
    await api.post(`/instant/requests/${req.appointmentId}/decline`).catch(() => {});
  };

  // Google sign-in: the server sends the browser back to /#oauth_code=… (one-time, 5 minutes).
  useEffect(() => {
    const m = window.location.hash.match(/oauth_code=([a-f0-9]+)/);
    if (!m) return;
    window.history.replaceState({}, '', window.location.pathname + window.location.search);
    fetch('/api/v1/auth/google/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: m[1] }) })
      .then(r => r.json())
      .then(data => {
        if (data.success && data.data) {
          localStorage.setItem('access_token', data.data.accessToken);
          localStorage.setItem('refresh_token', data.data.refreshToken);
          localStorage.setItem('wc_user', JSON.stringify(data.data.user));
          useAuth.getState().init();
        } else sessionStorage.setItem('oauth_error', data.error?.message || 'Google sign-in failed. Please try again.');
      })
      .catch(() => sessionStorage.setItem('oauth_error', 'Google sign-in failed. Please try again.'));
  }, []);
  const getInitialPath = () => {
    const urlParams = new URLSearchParams(window.location.search);
    const page = urlParams.get('page');
    if (page) return '/' + page;
    return user?.role === 'doctor' ? '/dashboard' : user?.role === 'admin' ? '/admin' : '/home';
  };

  const getInitialDoctorId = () => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('reschedule') === '1') {
      return sessionStorage.getItem('reschedule_doctor_id') || null;
    }
    // A booking in progress survives the reload that happens when switching to a family member.
    try { return JSON.parse(sessionStorage.getItem('dd_booking_draft') || 'null')?.doctorId || null; } catch { return null; }
  };

  const [nav, setNav] = useState<NavState>({ path: getInitialPath() });
  const [bookingDoctorId, setBookingDoctorId] = useState<string | null>(getInitialDoctorId());
  const [chatAppointment, setChatAppointment] = useState<{id:string;doctorName?:string} | null>(null);
  const [videoCall, setVideoCall] = useState<{id:string;doctorName?:string;patientName?:string} | null>(null);
  const [writePrescription, setWritePrescription] = useState<{appointmentId:string;patientName?:string} | null>(null);
  const [emrAppt, setEmrAppt] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState<string | null>(() => new URLSearchParams(window.location.search).get('verify'));
  const [familyConsent, setFamilyConsent] = useState<string | null>(() => new URLSearchParams(window.location.search).get('family-consent'));
  const emergencyCard = new URLSearchParams(window.location.search).get('emergency');
  // Acting for an adult family member who hasn't shared this area: show a clear "ask them" screen, not an error.
  const [voiceOpen, setVoiceOpen] = useState(false);
  useEffect(() => { const h = () => setVoiceOpen(true); window.addEventListener('open-voice-search', h); return () => window.removeEventListener('open-voice-search', h); }, []);
  const [scopeLock, setScopeLock] = useState<{ path: string; message: string; scope: string } | null>(null);
  const navPathRef = useRef('');
  useEffect(() => {
    const h = (e: any) => setScopeLock({ path: navPathRef.current, message: e.detail?.message, scope: e.detail?.scope });
    window.addEventListener('family-scope', h);
    return () => window.removeEventListener('family-scope', h);
  }, []);
  const [careSheet, setCareSheet] = useState<{ id: string; tab?: string } | null>(null);
  const [waitingPts, setWaitingPts] = useState<{ appointmentId: string; patientName: string }[]>([]);
  const [redFlag, setRedFlag] = useState<{ appointmentId: string; patientName?: string; flags: string[] } | null>(null);
  const [legalSlug, setLegalSlug] = useState<string | null>(null); // legal routing v2
  const [viewingDoctorId, setViewingDoctorId] = useState<string | null>(null);
  const [bookingPreset, setBookingPreset] = useState<{ date?: string; time?: string; type?: string } | null>(null);
  const [instantConsultRequest, setInstantConsultRequest] = useState<any>(null);
  const [showLegalList, setShowLegalList] = useState(false);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const page = urlParams.get('page');
    const reschedule = urlParams.get('reschedule');
    if (reschedule === '1') {
      const doctorId = sessionStorage.getItem('reschedule_doctor_id');
      sessionStorage.removeItem('reschedule_doctor_id');
      if (doctorId) setBookingDoctorId(doctorId);
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }
    if (page) {
      setNav({ path: '/' + page });
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }
    // Only set default nav on initial login, not on every role change
    if (user && !nav.path) setNav({ path: user.role === 'doctor' ? '/dashboard' : user.role === 'admin' ? '/admin' : '/home' });
  }, [user?.role]);

  const [needsOnboarding, setNeedsOnboarding] = useState<boolean | null>(null);

  // Check if doctor needs onboarding using useEffect (not useQuery to avoid caching)
  useEffect(() => {
    if (!user || user.role !== 'doctor') { setNeedsOnboarding(false); return; }
    api.get('/doctors/me/profile')
      .then(res => {
        const degree = res.data?.data?.degree;
        setNeedsOnboarding(!degree || degree === '');
      })
      .catch(() => setNeedsOnboarding(false));
  }, [user?.id]);

  // Scanned prescription QR: public check, works signed in or out.
  if (emergencyCard) return <EmergencyCardPage token={emergencyCard} />;
  if (familyConsent) return <FamilyConsentPage token={familyConsent} onClose={() => { window.history.replaceState({}, '', '/'); setFamilyConsent(null); }} />;
  if (verifyCode) return <VerifyRxPage code={verifyCode} onClose={() => { window.history.replaceState({}, '', '/'); setVerifyCode(null); }} />;

  // Public pages accessible without login
  const publicPath = window.location.search;
  const pageParam = new URLSearchParams(publicPath).get('page');
  console.log('[Public] user:', !!user, 'pageParam:', pageParam);
  if (!user && (pageParam === 'terms' || pageParam === 'privacy' || pageParam === 'refund-policy' || pageParam === 'contact')) {
    return <LegalPage slug={pageParam === 'contact' ? 'contact' : pageParam === 'terms' ? 'terms' : pageParam === 'privacy' ? 'privacy' : 'refund-policy'} onBack={() => window.location.href = '/'} />;
  }
  if (!user) return <AuthPage />;

  // Wait for onboarding check
  if (user.role === 'doctor' && needsOnboarding === null) {
    return <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', fontFamily:'system-ui', color:'#0A7B6C', fontSize:16 }}>Loading your profile...</div>;
  }

  if (user.role === 'doctor' && needsOnboarding === true) {
    return <DoctorOnboarding onComplete={() => window.location.reload()} />;
  }

  const onNav = (path: string, state?: any) => {
    setBookingDoctorId(null);
    setViewingDoctorId(null);
    setEmrAppt(null);
    setNav({ path, state });
  };

  const onBook = (doctorId?: string) => {
    if (doctorId) setBookingDoctorId(doctorId);
    else setNav({ path: '/doctors' });
  };

  navPathRef.current = nav.path;
  const renderPage = () => {
    if (writePrescription) {
      return <WritePrescriptionPage key={writePrescription.appointmentId} appointmentId={writePrescription.appointmentId} patientName={writePrescription.patientName} onDone={() => setWritePrescription(null)} />;
    }

    if (viewingDoctorId) {
      return <DoctorProfilePage doctorId={viewingDoctorId} onNav={onNav} onBack={() => setViewingDoctorId(null)} onBook={(id, preset) => { setViewingDoctorId(null); setBookingPreset(preset || null); setBookingDoctorId(id); }} onAsk={() => { setViewingDoctorId(null); onNav('/ask'); }} />;
    }

    if (videoCall) {
      return <VideoCallPage appointmentId={videoCall.id} doctorName={videoCall.doctorName} patientName={videoCall.patientName} onClose={() => setVideoCall(null)} />;
    }

    if (chatAppointment) {
      return <ChatPage appointmentId={chatAppointment.id} doctorName={chatAppointment.doctorName} onClose={() => setChatAppointment(null)} />;
    }

    if (bookingDoctorId) {
      return <BookingPage
        doctorId={bookingDoctorId}
        preset={bookingPreset}
        onBack={() => { setBookingDoctorId(null); setBookingPreset(null); }}
        onNav={(p) => { setBookingPreset(null); onNav(p); }}
        onVideo={(id, name) => { setBookingDoctorId(null); setBookingPreset(null); setVideoCall({ id, doctorName: name }); }}
        onChat={(id, name) => { setBookingDoctorId(null); setBookingPreset(null); setChatAppointment({ id, doctorName: name }); }}
        onSuccess={() => { setBookingDoctorId(null); setBookingPreset(null); setNav({ path: '/appointments' }); }}
        onForm={id => { setBookingDoctorId(null); setBookingPreset(null); setNav({ path: '/appointments' }); setCareSheet({ id, tab: 'form' }); }}
      />;
    }

    const { path, state } = nav;

    if (user.role === 'admin') return <AdminPage />;

    if (user.role === 'doctor') {
      if (emrAppt) return <EmrPage key={emrAppt} appointmentId={emrAppt} onBack={() => setEmrAppt(null)} onPrescribe={(id, name) => setWritePrescription({ appointmentId: id, patientName: name })} onVideo={(id, name) => setVideoCall({ id, patientName: name })} />;
      switch (path) {
        case '/dashboard':    return <DoctorHome onNav={onNav} onEmr={setEmrAppt} onVideo={(id, name) => setVideoCall({ id, patientName: name })} onChat={(id, name) => setChatAppointment({ id, doctorName: name })} />;
        case '/patients':     return <PatientsPage key={JSON.stringify(state || {})} initialId={(state as any)?.id} onEmr={setEmrAppt} />;
        case '/follow-ups':   return <FollowUpsPage onPatient={id => onNav('/patients', { id })} onChat={(id, name) => setChatAppointment({ id, doctorName: name })} />;
        case '/messages':     return <MessagesPage onChat={(id, name) => setChatAppointment({ id, doctorName: name })} onNav={onNav} />;
        case '/performance':  return <PerformancePage />;
        case '/credentials':  return <CredentialsPage onNav={onNav} />;
        case '/appointments': return user.role === 'doctor' ? <DoctorAppointmentsPage onCare={(id, tab) => setCareSheet({ id, tab })} onChat={(id, name) => setChatAppointment({id, doctorName: name})} onVideo={(id, name) => setVideoCall({id, patientName: name})} onWritePrescription={(id, name) => setWritePrescription({appointmentId: id, patientName: name})} onEmr={setEmrAppt} /> : <AppointmentsPage onCare={(id, tab) => setCareSheet({ id, tab })} onNav={onNav} onBook={() => onNav('/doctors')} onChat={(id, name) => setChatAppointment({id, doctorName: name})} onVideo={(id, name) => setVideoCall({id, doctorName: name})} />;
        case '/questions':    return <DoctorQuestionsPage />;
      case '/verification':  return <DoctorVerificationPage />;
      case '/earnings':      return <EarningsPage />;
      case '/schedule':      return <CalendarPage />;
      case '/help':          return <HelpPage />;
      case '/prescriptions': return <PrescriptionsPage />;
      case '/records':       return <MedicalRecordsPage onNav={onNav} />;
      case '/history':       return <MedicalHistoryPage />;
        case '/profile':      return <ProfilePage />;
      case '/legal':        return legalSlug ? <LegalPage slug={legalSlug} onBack={() => setLegalSlug(null)} /> : <LegalPagesPublic onView={(slug) => setLegalSlug(slug)} />;
        default:              return <DoctorHome onNav={onNav} onEmr={setEmrAppt} onVideo={(id, name) => setVideoCall({ id, patientName: name })} onChat={(id, name) => setChatAppointment({ id, doctorName: name })} />;
      }
    }

    if (user.role === 'agent') return <AgentGate />;

    // Patient
    switch (path) {
      case '/home':         return <PatientHome onNav={onNav} onVideo={(id, name) => setVideoCall({ id, doctorName: name })} onChat={(id, name) => setChatAppointment({ id, doctorName: name })} onBook={id => setBookingDoctorId(id)} onViewProfile={id => setViewingDoctorId(id)} />;
      case '/online':       return <OnlineDoctors onBook={id => { if(id) setBookingDoctorId(id); else onNav('/doctors'); }} onChat={(id, name) => setChatAppointment({id, doctorName: name})} onVideo={(id, name) => setVideoCall({id, doctorName: name})} />;
      case '/veda':        return <ChatbotPage onNav={onNav} />;
      case '/subscription': return <SubscriptionPage />;
      case '/agent':       return <AgentDashboard />;
      case '/agent/join':  return <AgentOnboarding onSuccess={() => onNav('/agent')} />;
      case '/doctors':      return <DoctorSearch key={JSON.stringify(state || {})} initial={state} onBook={id => setBookingDoctorId(id)} onViewProfile={id => setViewingDoctorId(id)} onNav={onNav} />;
      case '/appointments': return user.role === 'doctor' ? <DoctorAppointmentsPage onCare={(id, tab) => setCareSheet({ id, tab })} onChat={(id, name) => setChatAppointment({id, doctorName: name})} onVideo={(id, name) => setVideoCall({id, patientName: name})} onWritePrescription={(id, name) => setWritePrescription({appointmentId: id, patientName: name})} onEmr={setEmrAppt} /> : <AppointmentsPage onCare={(id, tab) => setCareSheet({ id, tab })} onNav={onNav} onBook={() => onNav('/doctors')} onChat={(id, name) => setChatAppointment({id, doctorName: name})} onVideo={(id, name) => setVideoCall({id, doctorName: name})} />;
      case '/ask':          return <AskDoctorPage onNav={onNav} />;
      case '/prescriptions': return <PrescriptionsPage />;
      case '/medicines':     return <MedicinesPage />;
      case '/tracker':       return <HealthTrackerPage />;
      case '/family':        return <FamilyPage />;
      case '/vaccinations':  return <VaccinationsPage />;
      case '/checkins':      return <CheckinsPage onChat={(id, name) => setChatAppointment({ id, doctorName: name })} onBook={id => setBookingDoctorId(id)} />;
      case '/emergency':     return <EmergencyInfoPage />;
      case '/help':          return <HelpPage />;
      case '/insights':      return <HealthInsightsPage key={JSON.stringify(state || {})} onNav={onNav} initialTab={(state as any)?.tab} />;
      case '/timeline':      return <TimelinePage onOpenAppointment={id => setCareSheet({ id })} />;
      case '/records':       return <MedicalRecordsPage onNav={onNav} />;
      case '/history':       return <MedicalHistoryPage />;
      case '/symptom':       return <SymptomSearch onBook={id => setBookingDoctorId(id)} />;
      case '/legal':         return legalSlug ? <LegalPage slug={legalSlug} onBack={() => setLegalSlug(null)} /> : <LegalPagesPublic onView={(slug) => setLegalSlug(slug)} />;
      case '/profile':      return <ProfilePage />;
      default:              return <PatientHome onNav={onNav} onVideo={(id, name) => setVideoCall({ id, doctorName: name })} onChat={(id, name) => setChatAppointment({ id, doctorName: name })} onBook={id => setBookingDoctorId(id)} onViewProfile={id => setViewingDoctorId(id)} />;
    }
  };

  return (
    <>
      {incomingRequest && user?.role === 'doctor' && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999, padding:16 }}>
          <div style={{ background:'#fff', borderRadius:16, padding:28, maxWidth:420, width:'100%', boxShadow:'0 25px 50px rgba(0,0,0,0.25)', textAlign:'center' }}>
            <div style={{ fontSize:52, marginBottom:12 }}>🔔</div>
            <h3 style={{ fontFamily:'var(--font-display)', fontSize:22, fontWeight:700, marginBottom:8 }}>Instant Consultation Request</h3>
            <p style={{ fontSize:15, color:'var(--text-secondary)', marginBottom:20 }}>
              <strong>{incomingRequest.patientName}</strong> wants to consult with you right now
            </p>
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              <div style={{ fontSize:13, color:'#92400E', background:'#FFFBEB', borderRadius:8, padding:'8px 10px' }}>Paid instant {incomingRequest.consultType || 'video'} consultation{incomingRequest.escalated ? ' (passed on from another doctor)' : ''}. Accept within the 15-minute window or it goes to another doctor / is refunded.</div>
              <button onClick={handleAcceptRequest}
                style={{ width:'100%', padding:'12px', borderRadius:8, border:'none', background:'#22C55E', color:'#fff', fontSize:15, fontWeight:700, cursor:'pointer' }}>
                ✅ Accept — Start Consultation
              </button>
              <button onClick={handleDeclineRequest}
                style={{ width:'100%', padding:'10px', borderRadius:8, border:'none', background:'#FEF2F2', color:'#DC2626', fontSize:13, cursor:'pointer' }}>
                Decline — pass to another doctor
              </button>
            </div>
          </div>
        </div>
      )}
      {voiceOpen && user?.role === 'patient' && <VoiceSearch onClose={() => setVoiceOpen(false)}
        onBook={id => { setVoiceOpen(false); setBookingDoctorId(id); }} onProfile={id => { setVoiceOpen(false); setViewingDoctorId(id); }}
        onSeeAll={st => { setVoiceOpen(false); onNav('/doctors', st); }} />}
      {user?.role === 'patient' && ActAs.get() && (
        <div style={{ position:'fixed', top:0, left:0, right:0, zIndex:9990, background:'#F59E0B', color:'#fff', textAlign:'center', fontSize:13.5, fontWeight:700, padding:'5px 10px' }}>
          Acting for {ActAs.get()!.name}: bookings, records and medicines are theirs.{' '}
          <button onClick={() => { ActAs.set(null); window.location.reload(); }} style={{ marginLeft:8, padding:'2px 10px', borderRadius:999, border:'1px solid #fff', background:'transparent', color:'#fff', fontWeight:700, cursor:'pointer' }}>Switch back to me</button>
        </div>
      )}
      {user?.role === 'doctor' && waitingPts.length > 0 && !videoCall && (
        <div style={{ position:'fixed', bottom:16, right:16, zIndex:9997, display:'flex', flexDirection:'column', gap:8 }}>
          {waitingPts.map(w => (
            <div key={w.appointmentId} style={{ background:'#0F1F4B', color:'#fff', borderRadius:14, padding:'12px 14px', boxShadow:'0 15px 35px rgba(0,0,0,.25)', display:'flex', alignItems:'center', gap:10 }}>
              <span style={{ width:9, height:9, borderRadius:'50%', background:'#4ADE80', boxShadow:'0 0 0 4px rgba(74,222,128,.3)' }} />
              <span style={{ fontSize:13.5 }}><b>{w.patientName}</b> is in the video waiting room</span>
              <button onClick={() => setVideoCall({ id: w.appointmentId, patientName: w.patientName })} style={{ padding:'7px 12px', borderRadius:9, border:'none', background:'#16A34A', color:'#fff', fontWeight:700, cursor:'pointer' }}>Join</button>
            </div>
          ))}
        </div>
      )}
      {careSheet && <CareSheet appointmentId={careSheet.id} initialTab={careSheet.tab} onClose={() => setCareSheet(null)}
        onPrescribe={user?.role === 'doctor' ? (id, name) => setWritePrescription({ appointmentId: id, patientName: name }) : undefined} />}
      {redFlag && user?.role === 'doctor' && (
        <div style={{ position:'fixed', top:16, right:16, zIndex:9998, maxWidth:380, background:'#fff', border:'2px solid #DC2626', borderRadius:14, padding:16, boxShadow:'0 20px 40px rgba(0,0,0,.2)' }}>
          <div style={{ fontWeight:800, color:'#B91C1C', marginBottom:4 }}>⚠ Warning signs from {redFlag.patientName || 'a patient'}</div>
          <div style={{ fontSize:13, color:'#7F1D1D', marginBottom:10 }}>{redFlag.flags.join('; ')}. They were advised to call 112.</div>
          <div style={{ display:'flex', gap:8 }}>
            <button onClick={() => { setCareSheet({ id: redFlag.appointmentId }); setRedFlag(null); }} style={{ padding:'8px 12px', borderRadius:9, border:'none', background:'#DC2626', color:'#fff', fontWeight:700, cursor:'pointer' }}>Open</button>
            <button onClick={() => setRedFlag(null)} style={{ padding:'8px 12px', borderRadius:9, border:'1px solid #E5E7EB', background:'#fff', cursor:'pointer' }}>Dismiss</button>
          </div>
        </div>
      )}
      {user.role === 'admin' ? <PageErrorBoundary><AdminPage /></PageErrorBoundary> : (
      <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar current={bookingDoctorId ? '/doctors' : nav.path} onNav={onNav} />
      <main style={{ flex: 1, overflowY: 'auto', minHeight: '100vh', paddingTop: user?.role === 'patient' && ActAs.get() ? 34 : 0 }}>
        <PageErrorBoundary key={`${nav.path}|${bookingDoctorId || ''}|${viewingDoctorId || ''}`} onHome={() => { setBookingDoctorId(null); setViewingDoctorId(null); setNav({ path: user.role === 'doctor' ? '/dashboard' : '/home' }); }}>
          {scopeLock && scopeLock.path === nav.path ? <FamilyLockedPage message={scopeLock.message} scope={scopeLock.scope} onNav={p => { setScopeLock(null); onNav(p); }} /> : renderPage()}
        </PageErrorBoundary>
      </main>
    </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <AppContent />
    </QueryClientProvider>
  );
}
