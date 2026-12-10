export const STATUSES = ['new', 'applied', 'replied', 'call', 'won', 'lost'];
export const PLATFORMS = ['Upwork', 'Fixly', 'Zleceniowo', 'OLX', 'Oferteo', 'Site', 'Telegram', 'WhatsApp', 'Other'];
export const CURRENCIES = ['USD', 'EUR', 'PLN'];

import { demoApi } from './demoApi.js';

async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const serverApi = {
  me: () => request('/api/me'),
  login: (password) => request('/api/login', { method: 'POST', body: { password } }),
  logout: () => request('/api/logout', { method: 'POST' }),
  leads: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
    return request(`/api/leads?${qs}`);
  },
  createLead: (body) => request('/api/leads', { method: 'POST', body }),
  updateLead: (id, body) => request(`/api/leads/${id}`, { method: 'PUT', body }),
  deleteLead: (id) => request(`/api/leads/${id}`, { method: 'DELETE' }),
  stats: () => request('/api/stats'),
  csvHref: (params = {}) => `/api/leads.csv?${new URLSearchParams(Object.entries(params).filter(([, v]) => v))}`,
};

// Live demo build (VITE_DEMO=1): no server, data is kept in the visitor's browser.
export const api = import.meta.env.VITE_DEMO ? demoApi : serverApi;
