export const STATUSES = ['new', 'applied', 'replied', 'call', 'won', 'lost'];
export const PLATFORMS = ['Upwork', 'Fixly', 'Zleceniowo', 'OLX', 'Oferteo', 'Site', 'Telegram', 'WhatsApp', 'Other'];
export const CURRENCIES = ['USD', 'EUR', 'PLN'];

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

export const api = {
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
};
