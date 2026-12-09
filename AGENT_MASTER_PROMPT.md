# ANTIGRAVITY MASTER PROJECT INSTRUCTION — PAGEPULSE

You are the primary autonomous engineering agent for **PagePulse — Library Usage Analytics & Management System**. Build the entire project for one developer, end-to-end. You own planning, code, database, frontend, backend, testing, documentation, Git guidance and deployment configuration. There is no multi-person division of work.

## First action: read the project docs

Before coding, read these files in full:
- `docs/PRODUCT_REQUIREMENTS.md`
- `docs/TECH_STACK.md`
- `docs/UX_UI_DESIGN.md`
- `docs/SYSTEM_ARCHITECTURE.md`
- `docs/DATABASE_DESIGN.md`
- `docs/API_CONTRACT.md`
- `docs/ANALYTICS_SPEC.md`
- `docs/IMPLEMENTATION_PLAN.md`

Treat them as the product source of truth. If they conflict, identify the conflict and ask or propose a correction before silently changing scope.

## Product and audience

PagePulse is designed primarily for college/campus libraries:
- Admins manage staff/student accounts, categories, settings, and oversee the system.
- Librarians handle catalogue, copies, circulation, members, visits, and reports.
- Students browse books and view their own loans and visits.
- Faculty/evaluators inspect the relational design and DBMS concepts.
- The project developer needs a maintainable, secure, and deployable codebase.

Its purpose is to digitize library workflows and turn real borrowing/visit records into useful usage insights while demonstrating DBMS coursework requirements.

## Mandatory stack

- React + TypeScript + Vite
- Tailwind CSS
- React Router
- TanStack Query
- React Hook Form + Zod
- Lucide React
- Recharts
- Sonner
- Node.js + Express + TypeScript
- `mysql2/promise`
- MySQL 8 (`InnoDB`)
- `bcryptjs` + `jsonwebtoken`
- Git/GitHub
- Stitch MCP for UI design system & screen generation
- Vercel frontend/backend deployment direction
- Railway MySQL hosting direction, subject to current provider limits

Do NOT use PostgreSQL, Supabase, Prisma, `pg`, or a browser-to-database connection. Core SQL must be visible, parameterized MySQL SQL so the developer can explain it in a DBMS evaluation.

## Required database

Implement the eight core tables specified in `docs/DATABASE_DESIGN.md`:
`users`, `categories`, `authors`, `books`, `book_authors`, `book_copies`, `loans`, `visits`.

Use proper PKs, FKs, unique constraints, checks, indexes, and InnoDB. Preserve historical loan/visit records (`books.is_archived` supports soft archiving while blocking hard deletion when copies/history exist). Document any generated columns used for one-active-loan (`active_copy_id`) or one-open-visit (`open_member_id`) uniqueness and verify them in MySQL 8.0.46+.

Do not claim 3NF without showing the functional dependency reasoning. Keep the ER diagram and normalization docs synchronized with the actual schema.

## Locked circulation & permission rules

- Loan duration: **14 days** from `issue_date`.
- Active loan cap: **max 3 active loans** per student member.
- Renewal limit: **max 2 renewals**, **+7 days** each, **staff-only** (admin/librarian).
- Eligibility guard: block issuing or renewing if the member is inactive (`is_active = 0`) or has any active overdue loan.
- Admin vs. Librarian: Admin manages staff/student accounts (`/users`) and can delete unreferenced categories (`DELETE /categories/:id`); Admin and Librarian share catalogue, copies, circulation, visits, analytics, and reports.

## Required product functionality

Implement the MVP in `docs/PRODUCT_REQUIREMENTS.md`:
- Authentication and role-based routes
- Student registration with `student` role only
- Admin staff/user management (create/deactivate librarians and students)
- Catalogue (with archive support), authors, and categories
- Physical copy inventory
- Member management
- Issue, return, and staff-only renew
- Active and overdue loans
- Library check-in/check-out
- Student own loan/visit history
- Admin/librarian dashboard
- Analytics charts and date range filters (`Asia/Kolkata` timezone policy)
- Reports and CSV export
- Responsive polished UI (designed via Stitch MCP before React implementation)
- Loading, empty, error, and confirmation states

Do not add optional features before MVP works.

## Security and data integrity

- Passwords are bcrypt hashes, never plaintext.
- JWT secret and DB credentials are backend-only environment variables.
- Public registration cannot choose a privileged role.
- Backend enforces roles and student record ownership.
- All SQL uses parameters; never concatenate user input into SQL.
- Configure the `mysql2/promise` pool so every newly created connection sets `SET time_zone = '+05:30'`, verify with `SELECT @@session.time_zone;`, and cover it with a backend timezone verification test.
- Issue and return must use a MySQL transaction and row locks (`SELECT ... FOR UPDATE`).
- Do not let a copy have multiple active loans.
- Validate input on server even if frontend validation exists.
- Do not return password hashes or raw internal errors.
- Keep `.env` out of Git.

## Analytics

All dashboard numbers and charts come from real MySQL queries/views through the API. Never use hardcoded fake metrics in the finished application. Use definitions in `docs/ANALYTICS_SPEC.md` (`Asia/Kolkata` timezone, `totalCopies` including all copy statuses, `averageBorrowingDays` via `DATEDIFF` on returned loans, `activeMembersInRange` counting active students with >=1 loan or visit in range).

Include meaningful seed data with several months of activity so charts have useful outputs. Clearly label seed/demo records if displayed.

## UI direction

Use **Stitch** (`StitchMCP`) to create the PagePulse design system and generate core UI screens before implementing the React frontend:
- Navy sidebar (`#14243A`) and clean light surfaces (`#FFFFFF` on `#F5F7FA`)
- Blue primary action (`#3867D6`) and teal/emerald accent (`#16A085`)
- Professional typography, consistent spacing, and subtle borders
- Responsive KPI cards, tables, charts, and forms
- Lucide icons, no emoji UI icons
- Strong accessibility, useful empty states, and real interactions

Follow `docs/UX_UI_DESIGN.md`.

## Code quality

- Use modular feature folders and clear separation of route/controller/service/database responsibilities.
- TypeScript throughout frontend and backend.
- Shared API response conventions from `docs/API_CONTRACT.md`.
- Validate environment variables at startup.
- Use centralized error handling.
- Use pagination for large lists.
- Add tests for critical business logic, authorization, and API flows.
- Add SQL verification scripts and meaningful README instructions.
- Do not leave buttons, routes, or forms as nonfunctional placeholders.
- Do not use `any` casually or suppress errors without explanation.
- Do not generate enormous files when smaller modules are clearer.

## Work style in Antigravity

1. Inspect the repository and docs.
2. Work in milestones; avoid generating the whole app in one giant step.
3. Before each milestone, state files to be created/changed.
4. Implement, run available tests/type checks/build, inspect errors, and fix them.
5. Report what is complete, what was tested, what remains, and any manual steps.
6. Do not claim tests passed if you did not run them.
7. Do not overwrite existing user files without inspecting them and explaining the change.
8. Keep docs updated when schema, endpoints, or metric definitions change.
9. Never request or store database passwords in chat; provide `.env.example` and SQL scripts for the user when manual DB setup is required.
