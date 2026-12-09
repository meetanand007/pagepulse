# Technology Stack

## Final stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React | Component-based user interface |
| Frontend language | TypeScript | Safer typed code and shared data contracts |
| Build tooling | Vite | Fast local development and production build |
| Styling | Tailwind CSS | Responsive styling and consistent design tokens |
| UI Design | Stitch (StitchMCP) | Design system and core screen generation before React build |
| Routing | React Router | Public, admin, librarian, and student routes |
| Server-state/data fetching | TanStack Query | Fetch lifecycle, caching, loading/error states, and refetching |
| Forms | React Hook Form + Zod | Form state and client validation |
| Icons | Lucide React | Consistent icon set |
| Charts | Recharts | Dashboard and analytics visualizations |
| Notifications | Sonner | Success/error/toast feedback |
| Backend | Node.js + Express | REST API and business logic |
| Backend language | TypeScript | Typed controllers, services, and DTOs |
| SQL driver | `mysql2/promise` | MySQL connections and parameterized queries |
| Validation | Zod | Validate API inputs and environment variables |
| Authentication | `bcryptjs` + `jsonwebtoken` | Password hashing and signed access tokens |
| Database | MySQL 8 (8.0.46+, InnoDB) | Relational persistence, constraints, views, indexes, and transactions |
| Local DB tool | MySQL Workbench | Schema execution, query testing, and EER diagram inspection |
| Version control | Git + GitHub | Source control and backup |
| Frontend/backend hosting | Vercel | Web deployment and Express-compatible serverless deployment |
| Hosted database | Railway MySQL | Managed remote MySQL, subject to plan/usage limits |

## Why this stack?

- MySQL is the database taught in the course and is easier to explain in a DBMS evaluation.
- React and TypeScript support a polished, maintainable frontend.
- Stitch accelerates producing a cohesive, SaaS-grade visual layout aligned with the brand palette before React coding.
- Express provides a straightforward REST API and makes SQL/business logic visible for learning.
- `mysql2/promise` gives direct SQL control, avoiding an ORM hiding queries that should be demonstrated.
- Recharts makes analytics interactive while the backend remains responsible for calculating metrics.
- Vercel and Railway provide a practical deployment direction, subject to current free-tier limits and compatibility.

## Rules

- Do not use PostgreSQL or Supabase.
- Do not use Prisma or another ORM for the core DBMS demonstration; use parameterized SQL through `mysql2`.
- Do not connect the browser directly to MySQL.
- Never put database credentials or JWT signing secrets in frontend environment variables.
- Frontend environment variables may contain only public API base URL and non-secret client configuration.
- Use MySQL-compatible SQL only. Avoid PostgreSQL-only features and syntax.
- Keep provider-specific deployment code isolated and document any platform constraints.

## Environment variables

### `client/.env.local`
```env
VITE_API_BASE_URL=http://localhost:4000/api/v1
```

### `server/.env`
```env
NODE_ENV=development
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
LIBRARY_TIMEZONE=+05:30

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=pagepulse
DB_USER=pagepulse_app
DB_PASSWORD=replace_with_local_password

JWT_SECRET=replace_with_long_random_secret
JWT_EXPIRES_IN=1d
```

For hosted DB, configure host/port/user/password/database from the provider's MySQL connection details. Do not commit `.env` files.

## Version policy

Use current stable compatible versions when installing. Record actual versions in package files and README. Verify the selected Vercel/Railway deployment approach and free-tier limits at implementation time; do not assume plan terms remain unchanged.
