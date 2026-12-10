# Freelance CRM

A small CRM I built for my own freelance work: it keeps track of leads from Upwork, Fixly, Zleceniowo, my website chat, Telegram and WhatsApp, their status, follow-up dates and how many Upwork Connects each proposal cost.

**Live demo:** https://vlakozy70.github.io/freelance-crm/ (demo data, saved only in your browser)

**Stack:** React 18 (Vite) · Node.js 22 · Express · SQLite (built-in `node:sqlite`) · Docker

![Dashboard](docs/dashboard.webp)

## Features

- **Dashboard:** total leads, win rate, Connects spent, won value per currency, pipeline by status, results per platform, overdue follow-ups.
- **Leads:** add, edit, delete, change status inline, search, filter by status and platform.
- **CSV export** that opens in Excel (UTF-8 BOM, protected against formula injection).
- **Login** with a password from `.env`, signed HttpOnly cookie, rate-limited attempts.
- **Website intake webhook** `POST /api/intake`: a contact form or chat widget can create a lead automatically (protected by its own token).
- **Responsive:** works on a phone.
- **Tests:** API and business logic tests with the built-in Node test runner.

## Run locally

Requires Node.js 22.13 or newer.

```bash
npm install
cp .env.example .env        # then set APP_PASSWORD (and SESSION_SECRET)
npm run build               # build the React app
npm run seed                # optional: add fictional demo leads
npm start                   # http://localhost:3000
```

On Windows PowerShell, use `copy .env.example .env` instead of `cp`. Environment variables are read from the shell; the simplest way is:

```bash
node --env-file=.env server/index.js
```

### Development mode

```bash
npm run dev:server          # API on :3000 (restarts on changes)
npm run dev:client          # React on :5173 with hot reload, /api proxied to :3000
```

### Tests

```bash
npm test
```

## Run with Docker

```bash
cp .env.example .env        # set APP_PASSWORD and SESSION_SECRET
docker compose up -d --build
```

Data is kept in the `crm-data` volume.

## API

All endpoints except login and intake need the session cookie.

| Method | Path | Description |
|---|---|---|
| POST | `/api/login` | `{ "password": "..." }` |
| POST | `/api/logout` | |
| GET | `/api/leads?status=&platform=&q=` | List with filters |
| POST | `/api/leads` | Create |
| PUT | `/api/leads/:id` | Partial update |
| DELETE | `/api/leads/:id` | Delete |
| GET | `/api/leads.csv` | CSV export (same filters) |
| GET | `/api/stats` | Dashboard numbers |
| POST | `/api/intake` | Header `X-Intake-Token`, body `{ name, contact, message, title }` |

## Project structure

```
server/   Express app, SQLite, validation, stats, tests, demo seed
client/   React app (Vite)
docs/     Screenshots (demo data)
```

Screenshots show fictional demo data.
