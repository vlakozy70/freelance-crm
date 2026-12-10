// Fills the database with fictional demo leads (for screenshots / trying the app).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = openDb(process.env.DB_PATH || path.join(root, 'data', 'crm.db'));
const day = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const demo = [
  ['WhatsApp AI receptionist for a dental clinic', 'Demo client A', 'Upwork', 'applied', 0, 'USD', 16, day(-1)],
  ['AI chatbot for a WordPress site', 'Demo client B', 'Upwork', 'replied', 180, 'USD', 12, day(1)],
  ['Website for a barbershop', 'Demo client C', 'Fixly', 'call', 1500, 'PLN', 0, day(0)],
  ['Landing page for a nail salon', 'Demo client D', 'Site', 'won', 900, 'PLN', 0, null],
  ['Telegram bot for orders', 'Demo client E', 'Telegram', 'new', 600, 'PLN', 0, day(2)],
  ['Support chatbot', 'Demo client F', 'Upwork', 'lost', 0, 'USD', 14, null],
  ['Website fixes, small budget', 'Demo client G', 'Upwork', 'won', 100, 'USD', 10, null],
  ['Car repair shop website', 'Demo client H', 'Zleceniowo', 'applied', 1200, 'PLN', 0, day(-3)],
];
const now = new Date().toISOString();
const ins = db.prepare(`INSERT INTO leads (title, client, platform, status, budget, currency, connects, next_follow_up, notes, link, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?, 'Demo data', '', ?, ?)`);
for (const d of demo) ins.run(...d, now, now);
console.log(`Inserted ${demo.length} demo leads`);
