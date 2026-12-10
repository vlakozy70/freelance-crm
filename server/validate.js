export const STATUSES = ['new', 'applied', 'replied', 'call', 'won', 'lost'];
export const PLATFORMS = ['Upwork', 'Fixly', 'Zleceniowo', 'OLX', 'Oferteo', 'Site', 'Telegram', 'WhatsApp', 'Other'];
export const CURRENCIES = ['USD', 'EUR', 'PLN'];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates and normalises a lead payload. Returns { value } or { error }. */
export function validateLead(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object') return { error: 'Body must be a JSON object' };
  const v = {};
  const has = (k) => body[k] !== undefined;

  if (has('title') || !partial) {
    const t = String(body.title ?? '').trim();
    if (!t) return { error: 'title is required' };
    if (t.length > 200) return { error: 'title is too long (max 200)' };
    v.title = t;
  }
  for (const [k, max] of [['client', 200], ['link', 500], ['notes', 5000]]) {
    if (has(k)) {
      const s = String(body[k] ?? '').trim();
      if (s.length > max) return { error: `${k} is too long (max ${max})` };
      v[k] = s;
    }
  }
  if (has('platform')) {
    if (!PLATFORMS.includes(body.platform)) return { error: `platform must be one of: ${PLATFORMS.join(', ')}` };
    v.platform = body.platform;
  }
  if (has('status')) {
    if (!STATUSES.includes(body.status)) return { error: `status must be one of: ${STATUSES.join(', ')}` };
    v.status = body.status;
  }
  if (has('currency')) {
    if (!CURRENCIES.includes(body.currency)) return { error: `currency must be one of: ${CURRENCIES.join(', ')}` };
    v.currency = body.currency;
  }
  if (has('budget')) {
    const n = Number(body.budget);
    if (!Number.isFinite(n) || n < 0 || n > 1e9) return { error: 'budget must be a non-negative number' };
    v.budget = n;
  }
  if (has('connects')) {
    const n = Number(body.connects);
    if (!Number.isInteger(n) || n < 0 || n > 10000) return { error: 'connects must be a non-negative integer' };
    v.connects = n;
  }
  if (has('next_follow_up')) {
    const d = body.next_follow_up;
    if (d === null || d === '') v.next_follow_up = null;
    else if (typeof d === 'string' && DATE_RE.test(d) && !Number.isNaN(Date.parse(d))) v.next_follow_up = d;
    else return { error: 'next_follow_up must be YYYY-MM-DD or empty' };
  }
  return { value: v };
}
