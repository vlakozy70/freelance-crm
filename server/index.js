import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const secret = process.env.SESSION_SECRET || undefined;
if (!secret) console.warn('SESSION_SECRET is not set: a random one is used, so logins reset on every restart.');

const app = createApp({
  dbPath: process.env.DB_PATH || path.join(root, 'data', 'crm.db'),
  password: process.env.APP_PASSWORD,
  secret,
  intakeToken: process.env.INTAKE_TOKEN || '',
  staticDir: path.join(root, 'dist'),
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`CRM running on http://localhost:${port}`));
