# PagePulse — Library Usage Analytics & Management System

**Tagline:** *Turn library activity into useful insights.*

PagePulse is a full-stack campus library operations and usage analytics web application built with **React + TypeScript + Vite + Tailwind CSS + Recharts**, **Node.js + Express + TypeScript**, and **MySQL 8 (`mysql2/promise`)**.

---

## Key Features & Locked Business Rules

- **Role-Based Access Control (`admin`, `librarian`, `student`):**
  - **Admin:** Full catalogue, circulation, visits, analytics, reports, unreferenced category deletion, and Staff & User provisioning (`/staff/users`).
  - **Librarian:** Catalogue, copy inventory, categories/authors, members, transactional issue/return/renewal, visits, analytics, and reports/CSV export.
  - **Student:** Simplified personal workspace for browsing active non-archived titles, checking own active loans/history, and library self check-in/check-out.
- **Transactional Circulation Policy (`SELECT ... FOR UPDATE` + MySQL constraints):**
  - **14-day** standard borrowing period.
  - Maximum **3 active loans** per student member.
  - Staff-only renewals: max **2 renewals** per loan, **+7 days** each.
  - Inactive members (`is_active = 0`) and members with active overdue loans (`due_date < CURDATE()`) are blocked from issuing or renewing.
  - Generated-column unique constraints (`active_copy_id` on `loans`, `open_member_id` on `visits`) prevent duplicate active loans or duplicate open visits at the database layer.
- **Historical Preservation:** Books with physical copies or circulation history cannot be hard-deleted (`409 Conflict`); staff archive/restore titles via `books.is_archived`.
- **Timezone Policy (`Asia/Kolkata` / `+05:30`):** Every new MySQL pool connection executes `SET time_zone = '+05:30'` and verifies `@@session.time_zone`.

---

## Project Structure

```text
pagepulse/
├── database/              # MySQL 8 schema, 8 views, multi-month seed, verification & 22 demo queries
├── docs/                  # Product, stack, UX/UI, architecture, DB, API, analytics, & academic docs
├── server/                # Express + TypeScript REST API + mysql2/promise + Vitest tests
│   └── api/index.ts       # Vercel serverless entry wrapper
└── client/                # React + Vite + Tailwind + TanStack Query + Recharts + Vitest tests
```

---

## Local Setup

### 1. Database Setup (MySQL 8.0.46+)
Execute in **MySQL Workbench** (or MySQL CLI) in order:
1. `database/schema.sql` — creates `pagepulse` database and 8 InnoDB tables.
2. `database/views.sql` — creates all 8 reporting views.
3. `database/seed.sql` — populates sample users, books, copies, 6+ months of loans, and visits.
4. `database/verify.sql` — confirms counts, copy/loan reconciliation (`0` mismatches), generated columns, and `EXPLAIN` plans.

Create a least-privilege application database user (`SELECT, INSERT, UPDATE, DELETE` on `pagepulse.*`) and configure `server/.env` from `server/.env.example`.

### 2. Backend Setup (`server/`)
```powershell
cd server
npm install
copy .env.example .env   # Fill in local DB credentials and a random >=16-char JWT_SECRET
npm run seed:passwords   # Sets demo bcryptjs password hashes for @pagepulse.edu seed accounts
npm run dev              # Starts API on http://localhost:4000/api/v1
```

Verify API & tests:
```powershell
npm run typecheck
npm run build
npm test
```

### 3. Frontend Setup (`client/`)
```powershell
cd client
npm install
copy .env.example .env.local   # VITE_API_BASE_URL=http://localhost:4000/api/v1
npm run dev                    # Starts Vite app on http://localhost:5173
```

Verify frontend build & tests:
```powershell
npm run typecheck
npm run build
npm test
```

---

## Demo Sequence (DBMS Evaluation)
1. Sign in as staff (`admin@pagepulse.edu` or `rajesh.lib@pagepulse.edu`).
2. Add a category, book title, and physical copy (`/staff/categories`, `/staff/books`).
3. Find or register an active student (`/staff/members` or `/register`).
4. Issue an available copy on `/staff/circulation` (automatic 14-day due date).
5. Show available copy count decreased and active loan listed.
6. Return the copy (`available`) and show availability restored while loan history remains.
7. Record or inspect a student library visit (`/staff/visits` or `/student/visits`).
8. Open `/staff` Analytics, switch date ranges (`Last 7d`, `Last 30d`, `Last 90d`, custom), and toggle Chart/Table views.
9. Export filtered CSV from `/staff/reports`.
10. Execute queries from `database/demo_queries.sql` in MySQL Workbench (`JOIN`, correlated subquery, aggregates, `v_overdue_loans`, `EXPLAIN`).
11. Walk through `docs/academic/ER_DIAGRAM_AND_NORMALIZATION.md` (ER model, 3NF FDs, generated columns, and `FOR UPDATE` row locking).

---

## Deployment Guide (Vercel + Railway MySQL)
> **Note:** Production hosting is configured via `client/vercel.json` and `server/vercel.json` + `server/api/index.ts`, ready to deploy once you link your Vercel and Railway accounts.

1. **Hosted Database (Railway MySQL):**
   - Provision a MySQL 8 service on Railway.
   - Run `database/schema.sql`, `database/views.sql`, and (for demo environments) `database/seed.sql` against the Railway MySQL connection.
2. **Backend API (Vercel Project pointing to `server/`):**
   - Root Directory: `server`
   - Environment Variables: `NODE_ENV=production`, `CLIENT_ORIGIN=https://<your-client-domain>`, `LIBRARY_TIMEZONE=+05:30`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL=preferred` (or `required` with CA), `DB_POOL_LIMIT=5`, `JWT_SECRET`, `JWT_EXPIRES_IN=1d`.
   - Verify `GET https://<your-api-domain>/api/v1/health` returns `database: "connected"` and `timezone: "+05:30"`.
3. **Frontend App (Vercel Project pointing to `client/`):**
   - Root Directory: `client`, Build Command: `npm run build`, Output Directory: `dist`
   - Environment Variable: `VITE_API_BASE_URL=https://<your-api-domain>/api/v1`.
