# Implementation Plan — Single Developer

This project is owned and built by **one person**. Use Antigravity as the coding agent, with this document pack as the source of truth.

## Milestone 0 — Repository and planning
- Confirm repository root and Git initialized.
- Write `.gitignore`, `AGENT_MASTER_PROMPT.md`, `README.md`, and synchronized `docs/*`.
- Lock product, circulation, archiving, permissions, and timezone decisions.

## Milestone 1 — Database (`database/`)
- Author MySQL 8.0.46-compatible `schema.sql` (8 core tables, PKs, FKs with `RESTRICT`, `CHECK` constraints, generated-column uniqueness on `loans` and `visits`, indexes).
- Author `views.sql` (8 reporting views), `seed.sql` (6+ months of realistic activity + demo accounts), and verification scripts.
- Execute and verify in MySQL Workbench; inspect EER diagram.

## Milestone 2 — Backend foundation & Auth (`server/`)
- Initialize Express + TypeScript (`package.json`, `tsconfig.json`).
- Zod environment validation (`LIBRARY_TIMEZONE=+05:30`), `mysql2/promise` pool configured so every newly created MySQL connection executes `SET time_zone = '+05:30'` (and `timezone: '+05:30'`), verified via `SELECT @@session.time_zone;`.
- `/health` route with DB ping (`SELECT 1` + session timezone check), parameterized query helper, centralized error handler, and an automated backend timezone verification test.
- Auth: `POST /auth/register` (student only), `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` with `bcryptjs` and `jsonwebtoken`.
- Role & ownership middleware (`admin`, `librarian`, `student`) and Admin-only `/users` management endpoints.

## Milestone 3 — Core API & circulation operations (`server/`)
- Categories (Admin-only delete if unreferenced), authors, books (including `is_archived` & `409` delete protection), and physical copies.
- Members listing/detail/status.
- Transactional issue (`14d`, cap `3`, no overdue/inactive), return (`available`/`maintenance`/`lost`), and staff-only renew (`+7d`, max `2`) using `SELECT ... FOR UPDATE`.
- Visits check-in/check-out (`open_member_id` enforcement) and pagination/filtering/Zod validation.
- Integration tests for circulation transactions, concurrency, and student isolation.

## Milestone 4 — Analytics and reports API (`server/`)
- Implement `/analytics/dashboard` and `/reports/*` + `/reports/loans.csv` backed by MySQL views and parameterized date-range SQL.
- Verify chart totals against direct SQL query outputs.

## Milestone 5 — Stitch UI design (`StitchMCP`)
- Create Stitch project and design system matching `docs/UX_UI_DESIGN.md` (`#14243A` navy, `#3867D6` blue, `#16A085` teal, `#F5F7FA` canvas).
- Generate core screens in Stitch (Login/Register, Staff Overview & Analytics, Book Catalogue & Detail, Circulation Desk, Student Dashboard) and review before frontend implementation.

## Milestone 6 — Frontend foundation & functional pages (`client/`)
- React + Vite + TypeScript + Tailwind + React Router + TanStack Query + React Hook Form + Zod + Lucide React + Sonner.
- Build shared UI components, Admin/Librarian shell (including Admin Staff & Users view), and Student shell.
- Build Catalogue, Book Detail, Categories/Authors, Copies Inventory, Members, Issue/Return/Renew, Active/Overdue Loans, Student Dashboard/History, and Visits pages with loading, empty, error, and confirmation states.

## Milestone 7 — Frontend analytics, reports & UI polish (`client/`)
- Recharts visualizations (borrowing trend, popular books, category breakdown, peak hours, member activity, copy availability).
- Date-range presets + custom range picker, report tables, CSV download, and responsive verification.

## Milestone 8 — Academic evidence, QA & deployment
- Final Mermaid ER diagram, UNF → 3NF normalization walkthrough, data dictionary, 20+ documented SQL queries, views/indexes rationale, transaction walkthrough.
- Run frontend `tsc` + `vite build`, backend `tsc` + API/DB tests, role/isolation checks, and concurrency rollback tests.
- Configure Vercel frontend/backend + Railway MySQL deployment instructions and README demo sequence.

## Demo sequence
1. Login as staff (`admin` or `librarian`).
2. Add category, book, and physical copy.
3. Register or find an active student.
4. Issue a copy (14-day due date computed automatically).
5. Show available count decreased and active loan appears.
6. Return the copy.
7. Show availability restored and history retained.
8. Record a library visit check-in and check-out.
9. Open analytics and change date range.
10. Demonstrate a JOIN, subquery, aggregate, and view in MySQL Workbench.
11. Explain ER diagram, normalization, indexes, and transaction row locking.

## Git workflow for one developer
- Use `main` as stable branch.
- Commit only with explicit developer approval; never commit `.env` files, secrets, or real student data.
- Keep `docs/*` synchronized with any schema or API changes.
