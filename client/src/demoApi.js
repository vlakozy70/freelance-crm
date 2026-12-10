// In-browser backend for the public live demo. Same API shape as the real server,
// reusing the server's validation and statistics code.
import { validateLead } from '../../server/validate.js';
import { buildStats } from '../../server/stats.js';

const KEY = 'crm-demo-leads-v1';
const day = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

function seed() {
  const now = new Date().toISOString();
  const rows = [
    ['WhatsApp AI receptionist for a dental clinic', 'Demo client A', 'Upwork', 'applied', 0, 'USD', 16, day(-1)],
    ['AI chatbot for a WordPress site', 'Demo client B', 'Upwork', 'replied', 180, 'USD', 12, day(1)],
    ['Support chatbot for an online shop', 'Demo client C', 'Upwork', 'call', 250, 'USD', 14, day(0)],
    ['Website for a barbershop', 'Demo client D', 'Fixly', 'won', 1500, 'PLN', 0, null],
    ['Landing page for a nail salon', 'Demo client E', 'Site', 'won', 900, 'PLN', 0, null],
    ['Telegram bot for pizza orders', 'Demo client F', 'Telegram', 'new', 600, 'PLN', 0, day(2)],
    ['Website fixes, small budget', 'Demo client G', 'Upwork', 'won', 100, 'USD', 10, null],
    ['Full stack app React + Node', 'Demo client H', 'Upwork', 'lost', 0, 'USD', 16, null],
    ['Car repair shop website', 'Demo client I', 'Zleceniowo', 'applied', 1200, 'PLN', 0, day(-3)],
    ['AI assistant for an accounting office', 'Demo client J', 'WhatsApp', 'replied', 2000, 'PLN', 0, day(1)],
    ['Online coffee shop', 'Demo client K', 'OLX', 'lost', 800, 'PLN', 0, null],
    ['Booking site for apartments', 'Demo client L', 'Oferteo', 'call', 2500, 'PLN', 0, day(0)],
  ];
  return rows.map(([title, client, platform, status, budget, currency, connects, next_follow_up], i) => ({
    id: i + 1, title, client, platform, status, budget, currency, connects, next_follow_up,
    link: '', notes: 'Demo data', created_at: now, updated_at: now,
  }));
}

let memory = null; // fallback when localStorage is unavailable
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  if (!memory) memory = seed();
  return memory;
}
function save(leads) {
  memory = leads;
  try { localStorage.setItem(KEY, JSON.stringify(leads)); } catch { /* ignore */ }
}

const fail = (message, status = 400) => Promise.reject(Object.assign(new Error(message), { status }));

function filter(leads, { q, status, platform } = {}) {
  const needle = (q || '').toLowerCase();
  return leads
    .filter((l) => (!status || l.status === status) && (!platform || l.platform === platform))
    .filter((l) => !needle || [l.title, l.client, l.notes].some((s) => s.toLowerCase().includes(needle)))
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
}

const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export const demoApi = {
  me: async () => ({ ok: true }),
  login: async () => ({ ok: true }),
  logout: async () => ({ ok: true }),
  leads: async (params) => filter(load(), params),
  createLead: async (body) => {
    const { value, error } = validateLead(body);
    if (error) return fail(error);
    const leads = load();
    const now = new Date().toISOString();
    const lead = {
      client: '', platform: 'Other', status: 'new', budget: 0, currency: 'USD', connects: 0,
      link: '', notes: '', next_follow_up: null, ...value,
      id: Math.max(0, ...leads.map((l) => l.id)) + 1, created_at: now, updated_at: now,
    };
    save([...leads, lead]);
    return lead;
  },
  updateLead: async (id, body) => {
    const leads = load();
    const i = leads.findIndex((l) => l.id === id);
    if (i < 0) return fail('Lead not found', 404);
    const { value, error } = validateLead(body, { partial: true });
    if (error) return fail(error);
    leads[i] = { ...leads[i], ...value, updated_at: new Date().toISOString() };
    save(leads);
    return leads[i];
  },
  deleteLead: async (id) => {
    const leads = load();
    if (!leads.some((l) => l.id === id)) return fail('Lead not found', 404);
    save(leads.filter((l) => l.id !== id));
    return { ok: true };
  },
  stats: async () => buildStats(load()),
  csvHref: (params) => {
    const cols = ['id', 'title', 'client', 'platform', 'status', 'budget', 'currency', 'connects', 'link', 'notes', 'next_follow_up', 'created_at'];
    const rows = filter(load(), params).map((l) => cols.map((c) => csvCell(l[c])).join(','));
    return 'data:text/csv;charset=utf-8,' + encodeURIComponent('﻿' + [cols.join(','), ...rows].join('\r\n'));
  },
};
