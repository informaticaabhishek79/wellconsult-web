import axios from 'axios';

export const API_BASE = 'https://doctors.deemona.com/api/v1';

const isWeb = typeof window !== 'undefined';

export const TokenStorage = {
  get: (k: string) => isWeb ? localStorage.getItem(k) : null,
  set: (k: string, v: string) => isWeb && localStorage.setItem(k, v),
  del: (k: string) => isWeb && localStorage.removeItem(k),
};

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: false,
});

/** Family member the account holder is currently acting for (their user id), or null for themselves. */
export const ActAs = {
  get: (): { id: string; name: string } | null => { try { return JSON.parse(localStorage.getItem('wc_act_as') || 'null'); } catch { return null; } },
  set: (m: { id: string; name: string } | null) => { if (m) localStorage.setItem('wc_act_as', JSON.stringify(m)); else localStorage.removeItem('wc_act_as'); },
};

/** Auth for socket.io connections (includes who we are acting for). */
export const socketAuth = () => ({ token: TokenStorage.get('access_token'), actAs: ActAs.get()?.id });

api.interceptors.request.use(config => {
  const token = TokenStorage.get('access_token');
  if (token && config.headers) config.headers.Authorization = `Bearer ${token}`;
  const act = ActAs.get();
  // Family management and plan purchases are always the account holder's own.
  if (act && config.headers && !/^\/(family|subscriptions)/.test(config.url || '')) config.headers['X-Act-As'] = act.id;
  return config;
});

api.interceptors.response.use(
  r => r,
  async err => {
    if (err.response?.status === 403 && err.response?.data?.error?.code === 'ACT_AS_DENIED') {
      ActAs.set(null);
      alert(err.response.data.error.message + ' Switched back to your own profile.');
      window.location.reload();
    }
    if (err.response?.status === 403 && err.response?.data?.error?.code === 'FAMILY_SCOPE' && (err.config?.method || 'get') === 'get') {
      const message = err.response.data.error.message;
      window.dispatchEvent(new CustomEvent('family-scope', { detail: { message, scope: /medicines/i.test(message) ? 'medicines' : 'records' } }));
    }
    if (err.response?.status === 401) {
      localStorage.removeItem('wc_act_as');
      TokenStorage.del('access_token');
      TokenStorage.del('refresh_token');
      TokenStorage.del('wc_user');
      window.location.href = '/';
    }
    return Promise.reject(err);
  }
);
