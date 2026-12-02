# Logistech

Web app for warehouse transactions: inbound receipts (MASUK), outbound requests (KELUAR), PO allocation, and stock per PO. Google Sheets remains the ledger; Postgres stores users, sessions, and audit events.

## Features

- Google OAuth login with active-user gating.
- Dashboard KPIs, activity, data health, and recent transactions.
- KELUAR/MASUK tables with full-history filtering, search, numbered pagination, detail/edit/delete.
- KELUAR allocation continues the last-used PO, then newer POs, with editable suggestions and no-PO shortfall.
- MASUK batch entry, supplier autofill, prior-receipt hints, unit conversion.
- Stock per PO with status filters, zero-stock at the bottom, and numbered pagination.
- Light/dark theme, responsive layout, command palette, manual data refresh.
- Read-only and production-write guards, health endpoint, backup script, audit logging.

## Stack

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS 4
- Google Sheets API via `googleapis`
- Auth.js (NextAuth v5) with Google OAuth
- Drizzle ORM + Postgres
- Zod validation

## Requirements

- Node.js 20+
- Postgres database (Supabase/Neon/pooler recommended)
- Google Cloud project with Sheets API enabled
- Google OAuth client
- Service account with access to the spreadsheet

## Setup

```bash
npm install
cp .env.example .env.local
```

Fill `.env.local`:

```env
DATA_SOURCE=sheets
APP_ENV=development
SHEETS_WRITE=false

GOOGLE_SHEET_ID=
GOOGLE_SHEET_ID_PRODUCTION=
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json

AUTH_SECRET=
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
DATABASE_URL=

PRODUCTION_WRITE_APPROVED=false
```

Generate `AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Create the database schema:

```bash
npm run db:check
npm run db:migrate
```

Register an admin before the first login:

```bash
npm run user:add -- --email=admin@example.com --name="Admin" --admin
```

Run:

```bash
npm run dev
# or
npm run build
npm run start
```

## Google OAuth

In Google Cloud Console → APIs & Services → Credentials, create a **Web application** OAuth client.

Authorized JavaScript origins:

```text
http://localhost:3000
https://your-domain.example
```

Authorized redirect URIs:

```text
http://localhost:3000/api/auth/callback/google
https://your-domain.example/api/auth/callback/google
```

Put the client ID and secret in `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

## Google Sheets

Share the spreadsheet with the service account email as **Editor** for write mode, or **Viewer** for read-only mode.

- `TRANSAKSI` — append-only ledger, 11 columns
- `PRODUCT LIST` — item names and codes
- `STOCK` — item stock and minimum

Use a copy of the spreadsheet for staging. Do not test writes against production while `SHEETS_WRITE=false` or before a backup.

## Scripts

```bash
npm run backup:sheet -- --env=staging
npm run backup:sheet -- --env=production
npm run db:check
npm run db:migrate
npm run user:add -- --email=... --name="..." [--admin] [--inactive]
```

Backups are written to `backups/` as XLSX + JSON + SHA-256 manifest.

## Security

- Never commit `.env.local`, service account JSON, private keys, or backups.
- [`src/lib/env.ts`](src/lib/env.ts) validates production configuration at startup.
- Production writes require `SHEETS_WRITE=true` **and** `PRODUCTION_WRITE_APPROVED=true`.
- Writes targeting `GOOGLE_SHEET_ID_PRODUCTION` are blocked even if `APP_ENV` is misconfigured.
- Users must exist in Postgres with `is_active=true`; Google emails are auto-linked only after registration.

## Health

```text
GET /api/health
```

Returns app mode, data source, write status, and configuration issues.
