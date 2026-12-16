# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Administrators (`admin`)**: Oversee library operations, manage staff and member accounts (`/staff/users`), delete unreferenced categories, and review analytics and CSV reports.
- **Librarians (`librarian`)**: Manage the book catalogue, physical copy inventory, categories/authors, member directory, transactional issue/return/renewal circulation, visit check-ins/check-outs, analytics, and reports.
- **Members (`student` role in backend schema)**: Browse active non-archived titles, inspect copy availability, track personal active loans and borrowing history, and perform self check-in/check-out library visits.

## Product Purpose

PagePulse is an institution-neutral library management and usage analytics platform that connects day-to-day circulation and visit workflows with real-time MySQL-backed operational reporting.

## Positioning

Full-stack library operations and analytics grounded in transactional MySQL 8 integrity (`SELECT ... FOR UPDATE` row locking, generated-column uniqueness for active copy loans and open member visits, `Asia/Kolkata` `+05:30` timezone consistency) rather than static or fabricated dashboards.

## Operating Context

- Seven primary navigation domains requested for the redesigned UI: Dashboard, Catalogue, Members, Loans, Analytics, Visits, and Settings — with secondary operational access preserved for Copies Inventory, Categories & Authors, Overdue Loans, Admin Staff & Users, Reports & CSV, and Account Profile.
- Operational timezone: `Asia/Kolkata` (`+05:30`).
- Language/stack: React 18, TypeScript, Vite, Tailwind CSS, TanStack Query v5, Recharts v2, React Hook Form + Zod, Lucide React, Sonner; Node.js/Express + MySQL 8 backend (read-only / protected).

## Capabilities and Constraints

- **Locked Circulation Rules (Backend Authoritative):** 14-day borrowing period, maximum 3 active loans per member, staff-only renewals (max 2 renewals, +7 days each), eligibility blocks on inactive or overdue accounts, soft-archiving via `books.is_archived`.
- **Protected Backend & Database:** `server/`, `.env*`, `database/schema.sql`, `database/views.sql`, `database/seed.sql`, and `database/verify.sql` must remain unmodified; all metrics and lists must bind strictly to existing API endpoints without inventing notification, global search, or percentage-delta endpoints.
- **Missing Handoff Documents (Unconfirmed):** `PRODUCT_BRIEF.md` and `DATASET_EXPANSION_PLAN.md` are not present in this workspace; no contents or database expansion authorizations are inferred from them.

## Brand Commitments

- **Name:** PagePulse
- **Identity:** Institution-neutral library management and analytics platform (avoid campus-specific branding in new UI copy while preserving backend role/field contracts).
- **Approved Visual Direction:** Monochrome-first editorial Light and Dark design system with bold display typography, geometric circle/arc accents, tabular numerals, and real API-backed data.
- **Visual Reference Pack:** Extracted at `docs/design-reference/` (`images/01-light-dashboard.png` through `images/06-navigation-theme-and-responsive-storyboard.png`).

## Evidence on Hand

- `README.md`, `AGENT_MASTER_PROMPT.md`, and `docs/*.md` (repository specifications and API/DB/Analytics contracts).
- `database/schema.sql`, `database/views.sql`, `database/seed.sql`, `database/verify.sql`.
- `docs/design-reference/` (six visual concept references + accompanying instructions).
- Current baseline frontend code under `client/src/`.
- Absent: `PRODUCT_BRIEF.md`, `DATASET_EXPANSION_PLAN.md`, `pagepulse_before_expansion.sql`, `server/.env`, `client/.env.local`.

## Product Principles

- Keep every screen backed by real MySQL/API responses; never fabricate KPIs, trends, or covers.
- Preserve all existing staff and student workflows, routes, and RBAC protections while elevating editorial craft.
- Respect `prefers-reduced-motion` and keep operational actions fast, keyboard-accessible, and responsive across desktop, tablet, and mobile.
