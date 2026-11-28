import { api } from '../api';

declare global { interface Window { Razorpay: any } }

let loading: Promise<boolean> | null = null;
function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  if (!loading) {
    loading = new Promise(resolve => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = () => resolve(true);
      s.onerror = () => { loading = null; resolve(false); };
      document.body.appendChild(s);
    });
  }
  return loading;
}

export type CheckoutResult =
  | { outcome: 'paid'; appointment_id: string; message: string }
  | { outcome: 'dismissed' }
  | { outcome: 'failed'; message: string };

/** Opens Razorpay, then asks OUR server to verify the payment with Razorpay before treating it as paid. */
export async function payWithRazorpay(checkout: any): Promise<CheckoutResult> {
  if (!(await loadRazorpay())) return { outcome: 'failed', message: 'Could not load the payment window. Check your connection and try again.' };
  return new Promise(resolve => {
    let settled = false;
    const done = (r: CheckoutResult) => { if (!settled) { settled = true; resolve(r); } };
    const rzp = new window.Razorpay({
      key: checkout.key,
      order_id: checkout.order_id,
      amount: checkout.amount,
      currency: checkout.currency || 'INR',
      name: checkout.name || 'Deemona Doctors',
      description: checkout.description,
      prefill: checkout.prefill,
      theme: { color: '#0A7B6C' },
      modal: { ondismiss: () => done({ outcome: 'dismissed' }) },
      handler: async (resp: any) => {
        try {
          const { data } = await api.post('/billing/verify', resp);
          done({ outcome: 'paid', appointment_id: data.data.appointment_id, message: data.data.message });
        } catch (e: any) {
          done({ outcome: 'failed', message: e?.response?.data?.error?.message || 'We could not confirm your payment yet. If money was deducted it will be confirmed or refunded automatically.' });
        }
      },
    });
    rzp.on('payment.failed', (r: any) => done({ outcome: 'failed', message: r?.error?.description || 'Payment failed. You can try again.' }));
    rzp.open();
  });
}

/** Re-opens checkout for an appointment whose slot is still held. */
export async function payForAppointment(appointmentId: string): Promise<CheckoutResult> {
  try {
    const { data } = await api.post(`/billing/appointments/${appointmentId}/checkout`);
    return payWithRazorpay(data.data);
  } catch (e: any) {
    return { outcome: 'failed', message: e?.response?.data?.error?.message || 'Could not start payment.' };
  }
}

export const rupees = (paise: any) => `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: Number(paise) % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export const REFUND_LABEL: Record<string, string> = {
  pending: 'Refund processing (5–7 business days)',
  processed: 'Refunded',
  failed: 'Refund delayed — we are retrying',
};
