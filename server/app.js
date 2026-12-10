import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { openDb } from './db.js';
import { validateLead } from './validate.js';
import { buildStats } from './stats.js';

const COOKIE = 'crm_session';
const SESSION_MS = 7 * 24 * 3600 * 1000;

const sign = (payload, secret) => crypto.createHmac('sha256', secret).update(payload).digest('base64url');
const safeEqual = (a, b) => {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};
const parseCookies = (header = '') =>
  Object.fromEntries(header.split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, v.join('=')]));

const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // avoid spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export function createApp({ dbPath = ':memory:', password, secret, intakeToken = '', staticDir } = {}) {
  if (!password || password.length < 8) throw new Error('APP_PASSWORD must be set (min 8 characters)');
  secret ||= crypto.randomBytes(32).toString('hex');
  const db = openDb(dbPath);
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // ---- login (with simple in-memory rate limit) ----
  const attempts = new Map();
  app.post('/api/login', (req, res) => {
    const ip = req.ip;
    const now = Date.now();
    const rec = attempts.get(ip);
    if (rec && rec.reset > now && rec.count >= 10) return res.status(429).json({ error: 'Too many attempts, try again later' });
    if (!rec || rec.reset <= now) attempts.set(ip, { count: 0, reset: now + 10 * 60 * 1000 });
    attempts.get(ip).count += 1;

    if (!safeEqual(req.body?.password ?? '', password)) return res.status(401).json({ error: 'Wrong password' });
    attempts.delete(ip);
    const exp = String(now + SESSION_MS);
    const token = `${exp}.${sign(exp, secret)}`;
    res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}`);
    res.json({ ok: true });
  });
  app.post('/api/logout', (_req, res) => {
    res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
    res.json({ ok: true });
  });

  // ---- website intake webhook (own token, no cookie) ----
  app.post('/api/intake', (req, res) => {
    if (!intakeToken) return res.status(404).json({ error: 'Intake is disabled' });
    if (!safeEqual(req.get('x-intake-token') ?? '', intakeToken)) return res.status(401).json({ error: 'Bad token' });
    const { value, error } = validateLead({
      title: req.body?.title || 'Message from website',
      client: req.body?.name,
      notes: [req.body?.message, req.body?.contact && `Contact: ${req.body.contact}`].filter(Boolean).join('\n'),
      platform: 'Site',
    });
    if (error) return res.status(400).json({ error });
    res.status(201).json(insertLead(value));
  });

  // ---- auth guard for everything below ----
  const requireAuth = (req, res, next) => {
    const token = parseCookies(req.headers.cookie)[COOKIE] || '';
    const [exp, sig] = token.split('.');
    if (exp && sig && Number(exp) > Date.now() && safeEqual(sig, sign(exp, secret))) return next();
    res.status(401).json({ error: 'Not logged in' });
  };
  app.get('/api/me', requireAuth, (_req, res) => res.json({ ok: true }));

  function insertLead(v) {
    const now = new Date().toISOString();
    const row = {
      title: v.title, client: v.client ?? '', platform: v.platform ?? 'Other', status: v.status ?? 'new',
      budget: v.budget ?? 0, currency: v.currency ?? 'USD', connects: v.connects ?? 0,
      link: v.link ?? '', notes: v.notes ?? '', next_follow_up: v.next_follow_up ?? null,
    };
    const r = db.prepare(
      `INSERT INTO leads (title, client, platform, status, budget, currency, connects, link, notes, next_follow_up, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
    ).run(row.title, row.client, row.platform, row.status, row.budget, row.currency, row.connects, row.link, row.notes, row.next_follow_up, now, now);
    return db.prepare('SELECT * FROM leads WHERE id = ?').get(Number(r.lastInsertRowid));
  }

  const listLeads = (query) => {
    const where = [];
    const args = [];
    if (query.status) { where.push('status = ?'); args.push(String(query.status)); }
    if (query.platform) { where.push('platform = ?'); args.push(String(query.platform)); }
    if (query.q) {
      where.push('(title LIKE ? OR client LIKE ? OR notes LIKE ?)');
      const like = `%${String(query.q).replace(/[%_]/g, '')}%`;
      args.push(like, like, like);
    }
    const sql = `SELECT * FROM leads ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC, id DESC`;
    return db.prepare(sql).all(...args);
  };

  app.get('/api/leads', requireAuth, (req, res) => res.json(listLeads(req.query)));

  app.get('/api/leads.csv', requireAuth, (req, res) => {
    const cols = ['id', 'title', 'client', 'platform', 'status', 'budget', 'currency', 'connects', 'link', 'notes', 'next_follow_up', 'created_at'];
    const rows = listLeads(req.query).map((l) => cols.map((c) => csvCell(l[c])).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');
    res.send('﻿' + [cols.join(','), ...rows].join('\r\n'));
  });

  app.post('/api/leads', requireAuth, (req, res) => {
    const { value, error } = validateLead(req.body);
    if (error) return res.status(400).json({ error });
    res.status(201).json(insertLead(value));
  });

  app.put('/api/leads/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Lead not found' });
    const { value, error } = validateLead(req.body, { partial: true });
    if (error) return res.status(400).json({ error });
    const merged = { ...existing, ...value, updated_at: new Date().toISOString() };
    db.prepare(
      `UPDATE leads SET title=?, client=?, platform=?, status=?, budget=?, currency=?, connects=?, link=?, notes=?, next_follow_up=?, updated_at=? WHERE id=?`
    ).run(merged.title, merged.client, merged.platform, merged.status, merged.budget, merged.currency, merged.connects, merged.link, merged.notes, merged.next_follow_up, merged.updated_at, id);
    res.json(db.prepare('SELECT * FROM leads WHERE id = ?').get(id));
  });

  app.delete('/api/leads/:id', requireAuth, (req, res) => {
    const r = db.prepare('DELETE FROM leads WHERE id = ?').run(Number(req.params.id));
    if (!r.changes) return res.status(404).json({ error: 'Lead not found' });
    res.json({ ok: true });
  });

  app.get('/api/stats', requireAuth, (_req, res) => res.json(buildStats(db.prepare('SELECT * FROM leads').all())));

  // ---- built frontend ----
  if (staticDir && fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(path.resolve(staticDir), 'index.html')));
  }
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  });

  app.locals.db = db;
  return app;
}
