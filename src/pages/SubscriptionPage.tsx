import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../store';
import { Check, Crown, Gem, Sparkles, ShieldCheck, RotateCcw, Zap, Lock, Info, CalendarClock, BadgeCheck, CreditCard } from 'lucide-react';
import StockPhoto, { PEXELS } from '../components/StockPhoto';

declare global { interface Window { Razorpay: any; } }

const PLAN_COLORS = {
  free:    { primary:'#6B7280', light:'#F3F4F6', badge:'Free' },
  gold:    { primary:'#D97706', light:'#FFFBEB', badge:'⭐ Gold' },
  diamond: { primary:'#7C3AED', light:'#F5F3FF', badge:'💎 Diamond' },
};

export default function SubscriptionPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [loading, setLoading] = useState('');
  const [error, setError] = useState('');

  const { data: currentSub } = useQuery({
    queryKey: ['subscription'],
    queryFn: async () => {
      const { data } = await api.get('/subscriptions/me');
      return data.data;
    },
  });

  const { data: plans } = useQuery({
    queryKey: ['subscription-plans'],
    queryFn: async () => {
      const { data } = await api.get('/subscriptions/plans');
      return data.data;
    },
  });

  const loadRazorpay = () => new Promise<boolean>(resolve => {
    if (window.Razorpay) { resolve(true); return; }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  const handleSubscribe = async (plan: string) => {
    setError('');
    setLoading(plan);
    try {
      const loaded = await loadRazorpay();
      if (!loaded) { setError('Payment gateway failed to load. Please try again.'); return; }

      const { data } = await api.post('/subscriptions/create', { plan });
      const sub = data.data;

      const options = {
        key: sub.razorpay_key,
        subscription_id: sub.subscription_id,
        name: 'Deemona Doctors',
        description: `${plan.charAt(0).toUpperCase() + plan.slice(1)} Plan — ₹${sub.amount / 100}/month`,
        image: 'https://doctors.deemona.com/favicon.ico',
        prefill: {
          name: sub.user_name,
          email: sub.user_email,
          contact: sub.user_phone,
        },
        theme: { color: plan === 'gold' ? '#D97706' : '#7C3AED' },
        handler: async (response: any) => {
          // Payment successful
          await api.post('/subscriptions/verify', {
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_subscription_id: response.razorpay_subscription_id,
            razorpay_signature: response.razorpay_signature,
            plan,
          });
          qc.invalidateQueries({ queryKey: ['subscription'] });
          alert(`🎉 ${plan.charAt(0).toUpperCase() + plan.slice(1)} plan activated successfully!`);
        },
        modal: {
          ondismiss: () => setLoading(''),
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Payment failed. Please try again.');
    } finally {
      setLoading('');
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Cancel your subscription? You will retain access until end of current billing cycle.')) return;
    try {
      await api.post('/subscriptions/cancel');
      qc.invalidateQueries({ queryKey: ['subscription'] });
      alert('Subscription cancelled. You will retain access until end of billing cycle.');
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to cancel.');
    }
  };

  const currentPlan = currentSub?.plan || 'free';


  const PLAN_ICON: Record<string, any> = { free: Sparkles, gold: Crown, diamond: Gem };
  const cur = PLAN_COLORS[currentPlan as keyof typeof PLAN_COLORS];

  return (
    <div className="sb-page">
      <style>{CSS}</style>

      <section className="sb-hero">
        <div className="sb-hero-text">
          <span className="sb-eyebrow"><Crown size={13} /> Deemona plans</span>
          <h1>Choose Your Plan</h1>
          <p>Unlock better healthcare access with Deemona Doctors — free consultations, discounts and priority care for you and your family.</p>
          {currentPlan !== 'free' && (
            <div className="sb-current" style={{ color: cur?.primary }}><BadgeCheck size={16} /> {cur?.badge} — Current Plan</div>
          )}
          <div className="sb-trust">
            <span><Lock size={15} /> Secure Razorpay payments</span>
            <span><RotateCcw size={15} /> Cancel anytime</span>
          </div>
        </div>
        <StockPhoto src={PEXELS.handshake} w={1000} alt="Doctor shaking hands with a happy patient" className="sb-hero-photo" position="center 30%">
          <div className="sb-photo-chip"><ShieldCheck size={16} /> Verified doctors · 6 systems of medicine</div>
        </StockPhoto>
      </section>

      {error && <div className="sb-error">{error}</div>}

      {/* Plan cards */}
      <section className="sb-plans">
        {plans && ['free','gold','diamond'].map(planKey => {
          const plan = plans[planKey];
          const colors = PLAN_COLORS[planKey as keyof typeof PLAN_COLORS];
          const isCurrent = currentPlan === planKey;
          const isActive = currentSub?.status === 'active';
          const Icon = PLAN_ICON[planKey];

          return (
            <div key={planKey} className={`sb-plan ${planKey} ${isCurrent ? 'current' : ''}`} style={{ ['--c' as any]: colors.primary, ['--l' as any]: colors.light }}>
              {isCurrent ? <div className="sb-ribbon">Current Plan</div> : planKey === 'diamond' ? <div className="sb-ribbon best">Best Value</div> : null}

              <div className="sb-plan-top">
                <span className="sb-plan-ico"><Icon size={24} /></span>
                <div className="sb-plan-name">{plan.name}</div>
                <div className="sb-price">
                  <b>₹{plan.price}</b>
                  <span>{plan.price > 0 ? '/month' : 'forever'}</span>
                </div>
              </div>

              <div className="sb-feats">
                {plan.features.map((f: string) => (
                  <div key={f}><span><Check size={13} /></span>{f}</div>
                ))}
              </div>

              {planKey === 'free' ? (
                <button disabled className="sb-btn muted">
                  {isCurrent ? 'Current Plan' : 'Always Free'}
                </button>
              ) : isCurrent && isActive ? (
                <button onClick={handleCancel} className="sb-btn outline">
                  Cancel Subscription
                </button>
              ) : (
                <button onClick={() => handleSubscribe(planKey)} disabled={!!loading} className={`sb-btn solid ${loading === planKey ? 'busy' : ''}`}>
                  {loading === planKey ? 'Processing...' : <><Zap size={16} /> Subscribe — ₹{plan.price}/mo</>}
                </button>
              )}
            </div>
          );
        })}
        {!plans && [0,1,2].map(i => <div key={i} className="sb-plan sb-skel" />)}
      </section>

      <div className="sb-bottom">
        <div className="sb-col">
          {/* Active subscription details */}
          {currentSub && currentPlan !== 'free' && (
            <section className="sb-card">
              <div className="sb-kicker">Your subscription</div>
              <h2>Subscription Details</h2>
              <div className="sb-details">
                <div>
                  <span className="g"><BadgeCheck size={18} /></span>
                  <div><small>Status</small>
                    <b style={{ textTransform: 'capitalize', color: currentSub.status === 'active' ? '#16A34A' : '#D97706' }}>
                      {currentSub.status === 'active' ? 'Active' : currentSub.status === 'cancelling' ? 'Cancelling' : currentSub.status}
                    </b></div>
                </div>
                <div>
                  <span className="p"><CreditCard size={18} /></span>
                  <div><small>Amount</small><b>₹{currentSub.amount}/month</b></div>
                </div>
                <div>
                  <span className="b"><CalendarClock size={18} /></span>
                  <div><small>Next Renewal</small>
                    <b>{currentSub.expires_at ? new Date(currentSub.expires_at).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' }) : 'N/A'}</b></div>
                </div>
              </div>
            </section>
          )}

          {/* Refund policy */}
          <section className="sb-card">
            <div className="sb-kicker">Good to know</div>
            <h2><Info size={18} /> Refund Policy</h2>
            <ul className="sb-policy">
              <li>Full refund within 24 hours of subscription purchase</li>
              <li>Pro-rata refund if cancelled mid-month</li>
              <li>Consultation fees refunded if doctor doesn't join within 15 minutes</li>
              <li>No refund for completed consultations</li>
              <li>Overpayments will be refunded within 5-7 business days</li>
            </ul>
          </section>
        </div>

        <StockPhoto src={PEXELS.heartCheck} w={800} alt="Doctor checking a patient's heart" className="sb-promo" position="center 30%">
          <div className="sb-promo-text">
            <span><ShieldCheck size={18} /></span>
            <b>Care for the whole family</b>
            <small>One plan, trusted doctors across allopathy, ayurveda, homeopathy and more — whenever you need them.</small>
          </div>
        </StockPhoto>
      </div>
    </div>
  );
}

const F = 'Inter,ui-sans-serif,system-ui,sans-serif';
const CSS = `
.sb-page{max-width:1120px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:${F}}
.sb-page *{box-sizing:border-box}
.sb-hero{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(260px,.85fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:34px}
.sb-hero-text{padding:32px}
.sb-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#FDE68A;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.sb-hero h1{font-size:36px;letter-spacing:-1px;margin:14px 0 8px;color:#fff;font-weight:850;font-family:${F}}
.sb-hero p{font-size:15px;line-height:1.6;color:#E4DDFF;margin:0 0 16px;max-width:470px}
.sb-current{display:inline-flex;align-items:center;gap:7px;background:#fff;font-size:13px;font-weight:800;padding:8px 14px;border-radius:999px;margin-bottom:16px;box-shadow:0 8px 18px rgba(20,14,70,.2)}
.sb-trust{display:flex;flex-wrap:wrap;gap:8px 18px}
.sb-trust span{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:#EDE9FE}
.sb-hero-photo{min-height:270px}
.sb-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.sb-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.sb-error{background:#FEF2F2;border:1px solid #FECACA;border-radius:14px;padding:12px 16px;margin-bottom:20px;font-size:13.5px;color:#DC2626;text-align:center}
.sb-plans{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-bottom:24px;align-items:stretch}
.sb-plan{position:relative;display:flex;flex-direction:column;background:#fff;border:1.5px solid #ECE8F7;border-radius:26px;padding:26px 22px 22px;box-shadow:0 10px 28px rgba(40,30,110,.06);transition:transform .2s,box-shadow .2s}
.sb-plan:hover{transform:translateY(-5px);box-shadow:0 22px 44px rgba(40,30,110,.13)}
.sb-plan.current{border:2px solid var(--c);box-shadow:0 0 0 5px color-mix(in srgb,var(--c) 14%,transparent),0 16px 36px rgba(40,30,110,.1)}
.sb-plan.diamond{background:linear-gradient(180deg,#1B1446 0%,#2E1F72 100%);border-color:transparent;color:#fff;box-shadow:0 22px 48px rgba(46,31,114,.35)}
.sb-plan.diamond.current{border:2px solid #A78BFA}
.sb-ribbon{position:absolute;top:-13px;left:50%;transform:translateX(-50%);padding:5px 15px;border-radius:999px;background:var(--c);color:#fff;font-size:11.5px;font-weight:800;white-space:nowrap;box-shadow:0 6px 14px rgba(0,0,0,.15)}
.sb-ribbon.best{background:linear-gradient(90deg,#F59E0B,#EC4899)}
.sb-plan-top{margin-bottom:18px}
.sb-plan-ico{width:52px;height:52px;border-radius:16px;background:var(--l);color:var(--c);display:grid;place-items:center;margin-bottom:14px}
.sb-plan.diamond .sb-plan-ico{background:rgba(167,139,250,.2);color:#C4B5FD}
.sb-plan-name{font-size:19px;font-weight:850;letter-spacing:-.3px;margin-bottom:4px}
.sb-price{display:flex;align-items:baseline;gap:4px}
.sb-price b{font-size:38px;font-weight:850;letter-spacing:-1.2px;color:var(--c)}
.sb-plan.diamond .sb-price b{color:#fff}
.sb-price span{font-size:13.5px;color:#8A87A8}
.sb-plan.diamond .sb-price span{color:#C4B5FD}
.sb-feats{display:flex;flex-direction:column;gap:10px;margin-bottom:22px;flex:1;padding-top:16px;border-top:1px dashed #E8E3F5}
.sb-plan.diamond .sb-feats{border-color:rgba(255,255,255,.18)}
.sb-feats>div{display:flex;align-items:flex-start;gap:9px;font-size:13.5px;color:#4A4870;line-height:1.45}
.sb-plan.diamond .sb-feats>div{color:#E4DDFF}
.sb-feats span{width:20px;height:20px;border-radius:50%;background:var(--l);color:var(--c);display:grid;place-items:center;flex-shrink:0;margin-top:1px}
.sb-plan.diamond .sb-feats span{background:rgba(167,139,250,.25);color:#DDD6FE}
.sb-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:7px;padding:13px;border-radius:14px;font:800 14.5px ${F};cursor:pointer}
.sb-btn.muted{border:1px solid #ECE8F7;background:#F7F5FC;color:#A3A0BD;cursor:not-allowed}
.sb-btn.outline{border:1.5px solid var(--c);background:transparent;color:var(--c)}
.sb-plan.diamond .sb-btn.outline{color:#DDD6FE;border-color:#A78BFA}
.sb-btn.solid{border:0;background:var(--c);color:#fff;box-shadow:0 10px 22px color-mix(in srgb,var(--c) 35%,transparent)}
.sb-plan.gold .sb-btn.solid{background:linear-gradient(120deg,#F59E0B,#D97706)}
.sb-plan.diamond .sb-btn.solid{background:linear-gradient(120deg,#A78BFA,#7C3AED)}
.sb-btn.solid:disabled{cursor:not-allowed;opacity:.7}
.sb-btn.busy{background:#E7E3F2!important;color:#8A87A8;box-shadow:none}
.sb-skel{min-height:420px;background:linear-gradient(90deg,#F5F2FC,#FBFAFF,#F5F2FC);background-size:200% 100%;animation:sbsk 1.4s infinite}
@keyframes sbsk{to{background-position:-200% 0}}
.sb-bottom{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:18px;align-items:stretch}
.sb-col{display:flex;flex-direction:column;gap:16px;min-width:0}
.sb-card{background:#fff;border:1px solid #ECE8F7;border-radius:22px;padding:20px;box-shadow:0 8px 24px rgba(40,30,110,.05)}
.sb-kicker{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.sb-page h2{display:flex;align-items:center;gap:7px;font-size:18px;margin:3px 0 14px;font-weight:850;color:#1B1446;font-family:${F}}
.sb-page h2 svg{color:#7C3AED}
.sb-details{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.sb-details>div{display:flex;align-items:center;gap:10px;padding:12px;border-radius:16px;border:1px solid #F0ECFA;background:#FCFBFF;min-width:0}
.sb-details span{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex-shrink:0}
.sb-details .g{background:#F0FDF4;color:#16A34A}.sb-details .p{background:#F3EEFF;color:#7C3AED}.sb-details .b{background:#EEF2FF;color:#4F46E5}
.sb-details small{display:block;font-size:11.5px;color:#8A87A8}
.sb-details b{display:block;font-size:14px}
.sb-policy{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:9px}
.sb-policy li{position:relative;padding-left:22px;font-size:13.5px;color:#4A4870;line-height:1.5}
.sb-policy li:before{content:"";position:absolute;left:4px;top:7px;width:7px;height:7px;border-radius:50%;background:#A78BFA;box-shadow:0 0 0 3px #F3EEFF}
.sb-promo{min-height:300px;border-radius:22px;box-shadow:0 14px 32px rgba(40,30,110,.14)}
.sb-promo:after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(0deg,rgba(27,20,70,.92),rgba(27,20,70,.05) 70%)}
.sb-promo-text{position:absolute;z-index:2;left:20px;right:20px;bottom:18px;color:#fff}
.sb-promo-text span{width:38px;height:38px;border-radius:12px;background:rgba(255,255,255,.18);display:grid;place-items:center}
.sb-promo-text b{display:block;font-size:18px;margin:10px 0 4px}
.sb-promo-text small{display:block;font-size:13px;color:#DDD6FE;line-height:1.5}
@media(max-width:900px){.sb-hero{grid-template-columns:1fr}.sb-hero-photo{min-height:190px;order:-1}.sb-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}.sb-plans{grid-template-columns:1fr;gap:24px;max-width:480px;margin-left:auto;margin-right:auto}.sb-bottom{grid-template-columns:1fr}.sb-promo{min-height:220px}}
@media(max-width:600px){.sb-hero-text{padding:22px 18px}.sb-hero h1{font-size:28px}.sb-details{grid-template-columns:1fr}.sb-card{padding:16px 14px}}
`;
