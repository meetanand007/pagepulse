# API Contract

## 1. Conventions

Base URL:
- Local: `http://localhost:4000/api/v1`
- Production: configured backend URL ending in `/api/v1`

JSON success:
```json
{
  "success": true,
  "data": {}
}
```

JSON error:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A helpful explanation"
  }
}
```

Authenticated routes require:
`Authorization: Bearer <JWT>`

Lists support pagination:
`?page=1&limit=20`
Return:
```json
{
  "success": true,
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 }
}
```

Use consistent HTTP status codes: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`, and `500`.

## 2. Health

- `GET /health` — public health check returning API status and MySQL `SELECT 1` status.

## 3. Auth

- `POST /auth/register` — public student registration only; server assigns `student` role and requires `studentId`.
- `POST /auth/login` — email/password; returns JWT and safe user profile (never `password_hash`).
- `GET /auth/me` — authenticated current user profile.
- `POST /auth/logout` — optional stateless logout response; frontend clears session token.

## 4. Admin Staff & User Management

- `GET /users` — **admin only**; list librarians and students with search, `role`, `isActive`, and pagination.
- `POST /users` — **admin only**; create a `librarian` or `student` account (assigns `studentId` requirement when `role === 'student'`).
- `PATCH /users/:id/status` — **admin only**; activate/deactivate a user (`isActive`). Blocks deactivating the currently signed-in admin's own account (`409` or `422`).

## 5. Books / catalogue

- `GET /books` — authenticated catalogue; query `search`, `categoryId`, `authorId`, `availability`, `includeArchived` (staff only), `page`, `limit`.
- `GET /books/:id` — title, category, authors, archive status, and copy availability summary.
- `POST /books` — `admin`/`librarian`
- `PATCH /books/:id` — `admin`/`librarian`
- `PATCH /books/:id/archive` — `admin`/`librarian`; toggles `isArchived` (`true`/`false`) to preserve circulation history.
- `DELETE /books/:id` — `admin`/`librarian`; hard delete only if zero copies/history exist, otherwise returns `409 Conflict` advising archive.

## 6. Categories and authors

- `GET /categories` — authenticated
- `POST /categories` — `admin`/`librarian`
- `PATCH /categories/:id` — `admin`/`librarian`
- `DELETE /categories/:id` — **admin only** and only if unreferenced by any book (`409 Conflict` otherwise).
- `GET /authors` — authenticated
- `POST /authors` — `admin`/`librarian`
- `PATCH /authors/:id` — `admin`/`librarian`

## 7. Copies

- `GET /books/:id/copies` — authenticated (students see copy count/availability summary; staff see full copy list with accession numbers and statuses)
- `GET /copies` — `admin`/`librarian`; searchable physical inventory with `status`, `bookId`, pagination
- `POST /books/:id/copies` — `admin`/`librarian`
- `PATCH /copies/:id/status` — `admin`/`librarian`; blocks changing status of a copy that has an active loan (`409 Conflict`).

## 8. Members

- `GET /members` — `admin`/`librarian`; student members only, search by name/studentId, filter by `department`, `isActive`, pagination.
- `GET /members/:id` — `admin`/`librarian`; student profile + active loan count (`max 3`) + overdue flag.
- `PATCH /members/:id/status` — `admin`/`librarian`; activate/deactivate student member.
- Student routes must never expose other members' details.

## 9. Loans (Locked Circulation Policy)

- Loan duration: **14 calendar days** (`due_date = issue_date + 14 days`).
- Max active loans per student: **3**.
- Renewals: **staff-only** (`admin`/`librarian`), max **2** renewals, **+7 calendar days** each.
- Eligibility: blocked if member is inactive or has any active overdue loan.

Endpoints:
- `GET /loans` — `admin`/`librarian`; filters for `status` (`active`, `overdue`, `returned`), `memberId`, `from`, `to`, `search`, pagination.
- `GET /loans/me` — `student` sees own loan history only (`active`, `returned`, `overdue`).
- `GET /members/:id/loans` — `admin`/`librarian`
- `POST /loans` — `admin`/`librarian` issue copy (`{ copyId, memberId }`); due date is computed by backend policy (`+14 days`).
- `POST /loans/:id/return` — `admin`/`librarian` (`{ condition?: 'available' | 'maintenance' | 'lost' }`, defaults to `'available'`).
- `POST /loans/:id/renew` — `admin`/`librarian` only (`403` for students); extends `due_date` by `+7 days` if `renewal_count < 2`, not overdue, and member is eligible.

Issue, return, and renew use MySQL transactions and `SELECT ... FOR UPDATE` row locking.

## 10. Visits

- `POST /visits/check-in` — student self check-in (for own `userId`) or staff recording a visit (`{ memberId? }`). Enforces at most one open visit per member (`409 Conflict` if already checked in).
- `POST /visits/:id/check-out` — owner student or authorized staff (`admin`/`librarian`).
- `GET /visits` — `admin`/`librarian` with `from`, `to`, `memberId`, `openOnly`, pagination.
- `GET /visits/me` — `student` own visit history.
- `GET /members/:id/visits` — `admin`/`librarian`

## 11. Analytics & Reports (Admin / Librarian only)

- `GET /analytics/dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `GET /reports/loans?from=YYYY-MM-DD&to=YYYY-MM-DD&status=...&page=1&limit=20`
- `GET /reports/overdue?page=1&limit=20`
- `GET /reports/monthly?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `GET /reports/categories?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `GET /reports/visits?from=YYYY-MM-DD&to=YYYY-MM-DD&page=1&limit=20`
- `GET /reports/loans.csv?from=YYYY-MM-DD&to=YYYY-MM-DD&status=...`

## 12. Dashboard response shape

```json
{
  "success": true,
  "data": {
    "range": {
      "from": "2026-11-10",
      "to": "2026-12-09",
      "timezone": "Asia/Kolkata"
    },
    "overview": {
      "totalTitles": 0,
      "totalCopies": 0,
      "availableCopies": 0,
      "issuedCopies": 0,
      "totalMembers": 0,
      "overdueLoans": 0,
      "visitsInRange": 0,
      "activeMembersInRange": 0,
      "averageBorrowingDays": 0
    },
    "borrowingTrend": [
      { "month": "2026-11", "label": "Nov 2026", "loanCount": 0, "returnedCount": 0 }
    ],
    "categoryBreakdown": [
      { "categoryId": 1, "categoryName": "Computer Science", "loanCount": 0 }
    ],
    "popularBooks": [
      { "bookId": 1, "title": "Database System Concepts", "loanCount": 0, "uniqueBorrowers": 0 }
    ],
    "peakHours": [
      { "hour": 10, "label": "10:00", "visitCount": 0 }
    ],
    "memberActivity": [
      { "status": "Active", "count": 0 },
      { "status": "Inactive", "count": 0 }
    ],
    "availabilityBreakdown": [
      { "status": "available", "count": 0 },
      { "status": "issued", "count": 0 },
      { "status": "maintenance", "count": 0 },
      { "status": "lost", "count": 0 }
    ]
  }
}
```

Do not change field names or casing without updating this contract and frontend TypeScript types.
