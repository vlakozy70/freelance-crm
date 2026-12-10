import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { buildStats } from '../stats.js';

let server, base, cookie;
const PASSWORD = 'test-password-123';

before(async () => {
  const app = createApp({ password: PASSWORD, secret: 'x'.repeat(32), intakeToken: 'tok123' });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const call = (path, { method = 'GET', body, headers = {} } = {}) =>
  fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });

test('API is closed without login', async () => {
  assert.equal((await call('/api/leads')).status, 401);
  assert.equal((await call('/api/stats')).status, 401);
});

test('wrong password is rejected, right password logs in', async () => {
  assert.equal((await call('/api/login', { method: 'POST', body: { password: 'nope' } })).status, 401);
  const ok = await call('/api/login', { method: 'POST', body: { password: PASSWORD } });
  assert.equal(ok.status, 200);
  cookie = ok.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('/api/me')).status, 200);
});

test('create, read, update, delete a lead', async () => {
  const created = await call('/api/leads', { method: 'POST', body: { title: 'Website for barbershop', platform: 'Fixly', budget: 1500, currency: 'PLN', connects: 0 } });
  assert.equal(created.status, 201);
  const lead = await created.json();
  assert.equal(lead.status, 'new');

  const upd = await call(`/api/leads/${lead.id}`, { method: 'PUT', body: { status: 'won' } });
  assert.equal((await upd.json()).status, 'won');

  const list = await (await call('/api/leads?status=won')).json();
  assert.equal(list.length, 1);

  assert.equal((await call(`/api/leads/${lead.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await call(`/api/leads/${lead.id}`, { method: 'DELETE' })).status, 404);
});

test('validation rejects bad input', async () => {
  const bad = [
    { title: '' },
    { title: 'x', status: 'dancing' },
    { title: 'x', budget: -5 },
    { title: 'x', next_follow_up: '12/10/2026' },
    { title: 'x', connects: 1.5 },
  ];
  for (const body of bad) assert.equal((await call('/api/leads', { method: 'POST', body })).status, 400, JSON.stringify(body));
});

test('search and CSV export (formula injection is neutralised)', async () => {
  await call('/api/leads', { method: 'POST', body: { title: '=HYPERLINK("http://evil")', client: 'Anna' } });
  const found = await (await call('/api/leads?q=Anna')).json();
  assert.equal(found.length, 1);
  const csv = await (await call('/api/leads.csv')).text();
  assert.ok(csv.includes(`"'=HYPERLINK`), 'cell starting with = must be prefixed');
});

test('website intake needs its token and creates a Site lead', async () => {
  const noTok = await call('/api/intake', { method: 'POST', body: { message: 'hi' }, headers: { cookie: '' } });
  assert.equal(noTok.status, 401);
  const ok = await call('/api/intake', { method: 'POST', body: { name: 'Marek', message: 'Need a site', contact: '@marek' }, headers: { 'x-intake-token': 'tok123' } });
  assert.equal(ok.status, 201);
  assert.equal((await ok.json()).platform, 'Site');
});

test('stats: win rate, connects and follow-ups due', () => {
  const mk = (o) => ({ title: 't', client: '', platform: 'Upwork', status: 'new', budget: 0, currency: 'USD', connects: 0, next_follow_up: null, ...o });
  const s = buildStats([
    mk({ status: 'won', budget: 300, connects: 10 }),
    mk({ status: 'lost', connects: 16 }),
    mk({ status: 'applied', next_follow_up: '2026-12-01' }),
    mk({ status: 'applied', next_follow_up: '2027-01-01' }),
  ], '2026-12-10');
  assert.equal(s.winRate, 50);
  assert.equal(s.connectsSpent, 26);
  assert.equal(s.wonValue.USD, 300);
  assert.equal(s.followUpsDue.length, 1);
});
