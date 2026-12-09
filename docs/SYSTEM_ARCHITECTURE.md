# System Architecture

## 1. Overview

PagePulse is a three-layer web application:

1. **React frontend** (designed with Stitch, built with Vite + TypeScript + Tailwind) renders pages, forms, tables, and charts.
2. **Express REST API** authenticates users, validates requests, applies role checks, and runs business logic.
3. **MySQL 8 database** stores normalized relational records and enforces constraints.

The browser must never connect directly to MySQL.

## 2. Data flow

```mermaid
flowchart TD
    U[Admin / Librarian / Student] --> FE[React + TypeScript + Vite]
    FE -->|HTTPS REST + JWT| API[Node.js + Express API]
    API --> AUTH[Auth and Role Middleware]
    AUTH --> SVC[Controllers and Services]
    SVC --> SQL[mysql2/promise Parameterized SQL]
    SQL --> DB[(MySQL 8 InnoDB)]
    DB --> SQL --> SVC --> API --> FE
    DB --> V[Views / Aggregation / Analytics Queries]
    V --> SVC
```

## 3. Backend layers

```text
server/
  src/
    config/
      env.ts
      cors.ts
    db/
      pool.ts
      query.ts
    middleware/
      authenticate.ts
      authorize.ts
      validate.ts
      errorHandler.ts
    routes/
      auth.routes.ts
      users.routes.ts
      books.routes.ts
      categories.routes.ts
      authors.routes.ts
      copies.routes.ts
      members.routes.ts
      loans.routes.ts
      visits.routes.ts
      analytics.routes.ts
      reports.routes.ts
    controllers/
    services/
    schemas/
    scripts/
    app.ts
    index.ts
    dev.ts
```

- Routes map URLs to controller handlers.
- Controllers handle HTTP concerns and response shape.
- Services hold business rules and transaction workflows.
- DB layer owns the `mysql2/promise` connection pool and parameterized query helpers. Because `SET time_zone` in standalone SQL scripts only applies to that session, the pool must execute `SET time_zone = '+05:30'` whenever a new MySQL connection is created (and verify `SELECT @@session.time_zone;` in startup/health/timezone tests) so `CURDATE()`, `NOW()`, and views always evaluate in `Asia/Kolkata`.
- Middleware handles JWT, role access, validation, and common errors.
- Local `dev.ts` calls `listen`; deployment entry exports the Express app in a platform-compatible way.

## 4. Frontend structure

```text
client/
  src/
    components/
      ui/
      layout/
    layouts/
      AdminLayout.tsx
      StudentLayout.tsx
    features/
      auth/
      users/
      books/
      categories/
      authors/
      copies/
      members/
      loans/
      visits/
      analytics/
      reports/
    pages/
    context/
    hooks/
    lib/
      api.ts
    types/
    App.tsx
    main.tsx
```

Use feature-based modules and a shared typed API client. TanStack Query manages server state; React context holds authenticated user/session state.

## 5. Security model

- Hash passwords with `bcryptjs`; never store plaintext.
- Sign JWTs with a secret held only in backend environment.
- Validate every request server-side with Zod.
- Use parameterized SQL (`?` placeholders) to prevent SQL injection.
- Enforce role access on backend routes (`admin`, `librarian`, `student`).
- Enforce record ownership for student loan and visit endpoints.
- Student registration always creates a `student` role; never accept a public role field.
- Admin/librarian accounts are created via Admin-only `/users` endpoint or controlled seed script, never public registration.
- Do not return `password_hash`, JWT secrets, or raw internal DB errors.
- Configure CORS to the actual frontend origin.
- Use HTTPS in production.
- Apply rate limiting on login and registration endpoints.
- Do not commit `.env` or database dumps containing real personal data.

## 6. Transactions & Circulation Policy

Issue, return, and renew operations must be transactional.

### Issue
1. Acquire a pooled connection and set/verify timezone (`+05:30`).
2. Begin transaction.
3. Lock the target member row (`SELECT ... FROM users WHERE user_id = ? FOR UPDATE`) and verify `role = 'student'` and `is_active = 1`.
4. Check member's active loan count (`< 3`) and verify zero active overdue loans (`due_date < CURDATE()`).
5. Lock the selected copy row (`SELECT ... FROM book_copies WHERE copy_id = ? FOR UPDATE`) and verify `status = 'available'` and parent book is not archived.
6. Insert the loan record with `issue_date = CURDATE()`, `due_date = DATE_ADD(CURDATE(), INTERVAL 14 DAY)`.
7. Update copy status to `'issued'`.
8. Commit.
9. Roll back on any failure and release the connection.

### Return
1. Begin transaction.
2. Lock the active loan (`FOR UPDATE`) and associated copy (`FOR UPDATE`).
3. Verify `returned_at IS NULL`.
4. Set `returned_at = NOW()`.
5. Update copy status to `'available'` (or `'maintenance'` / `'lost'` if specified by staff condition parameter).
6. Commit or roll back.
7. Release connection.

### Renew (Staff-only)
1. Begin transaction.
2. Lock the active loan (`FOR UPDATE`) and member (`FOR UPDATE`).
3. Verify `returned_at IS NULL`, `renewal_count < 2`, `due_date >= CURDATE()` (not overdue), and member is active with no other overdue loans.
4. Increment `renewal_count` by 1 and set `due_date = DATE_ADD(due_date, INTERVAL 7 DAY)`.
5. Commit or roll back, then release connection.

Generated-column unique constraints (`active_copy_id` on `loans`, `open_member_id` on `visits`) provide database-level enforcement alongside row locks.

## 7. Deployment direction

- Frontend: Vercel static/build deployment.
- Express backend: Vercel-compatible Express deployment or another Node host if deployment constraints require it.
- MySQL: Railway MySQL or another managed MySQL provider.
- Backend DB connection uses provider connection details and a small connection pool.
- Check current provider networking, connection limits, free-plan restrictions, and idle behavior before deploying.
- Set production environment variables in hosting dashboards.
- Never expose database URL to Vite/frontend.

## 8. Observability and error handling

- Common JSON response format.
- Central Express error handler.
- Log errors without passwords, tokens, or sensitive member data.
- Health endpoint reports API status and performs a lightweight DB ping (`SELECT 1`).
- Include request validation and meaningful error codes.
- Keep development logs detailed and production logs safe.
