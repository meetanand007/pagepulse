# Product Requirements Document (PRD)

## 1. Product overview

**PagePulse** is a library management and usage analytics web application. It combines day-to-day library operations—cataloguing books, managing physical copies, issuing and returning books, member records, and library visits—with a reporting dashboard that turns stored activity into understandable insights.

It is intended to demonstrate a real-world relational database application and meet the requirements of a college DBMS micro-project. The product should feel like a credible, polished library SaaS tool rather than a plain CRUD assignment.

**Tagline:** Turn library activity into useful insights.

## 2. Who is this product for?

### Primary customer: college or campus library
A small-to-medium college library that wants a simple digital system to track its collection, circulation, and usage without relying on paper registers or disconnected spreadsheets.

### Primary users

- **Library administrator:** manages librarian and student accounts, catalogues, categories, settings, and overall activity.
- **Librarian / circulation staff:** maintains books and copies, handles issue/return/renewal, tracks overdue loans, and records visits.
- **Student / library member:** browses the catalogue, checks availability, sees their own loans and history, and records library visits where the workflow is enabled.

### Secondary stakeholders

- **Faculty / project evaluator:** needs to inspect the database design and see meaningful SQL concepts implemented in a working application.
- **Project developer / maintainer:** needs understandable code, repeatable setup, clear docs, tests, and safe deployment.
- **Library management:** can use reports to understand demand, collection usage, and busy periods.

## 3. Problems PagePulse addresses

- Paper or spreadsheet records make circulation history hard to search.
- Staff may not quickly know which copy is available, issued, lost, or under maintenance.
- Overdue books and member activity are difficult to monitor manually.
- The library may not know which titles/categories are popular or when visits peak.
- Basic library systems often show records but do not make usage patterns easy to understand.
- DBMS students need a project that demonstrates database concepts through a functioning product.

## 4. Product goals

1. Maintain a consistent relational record of books, authors, categories, copies, members, loans, and visits.
2. Make routine library workflows quick and clear.
3. Prevent invalid circulation states, including issuing an unavailable copy, exceeding borrowing limits, or creating duplicate active loans for one copy.
4. Provide trustworthy analytics derived from actual MySQL data.
5. Restrict users to the actions and records their role permits.
6. Demonstrate DBMS coursework requirements in both the implementation and project documentation.
7. Provide a responsive, polished interface designed with Stitch that can be demoed on a laptop or mobile screen.

## 5. User stories

### Admin
- As an admin, I can create, view, and activate/deactivate librarian and student accounts via Staff & User Management.
- I can inspect collection, circulation, and usage summaries.
- I can manage categories (including deleting unreferenced categories) and review system activity.
- I can deactivate accounts without destroying their historical loan records.

### Librarian
- I can add, edit, archive, search, and view book titles.
- I can add individual copies with unique accession numbers and update copy status.
- I can find members and view their permitted library record.
- I can issue an available copy to an eligible student (auto-calculating the 14-day due date or validating policy).
- I can return or renew a loan (staff-only, up to 2 renewals of 7 days each) and see the copy's availability update.
- I can find overdue loans and export reports.
- I can record member check-in/check-out visits.

### Student
- I can register as a student and sign in.
- I can browse and search the active catalogue.
- I can view availability, category, author, and publication details.
- I can see my current loans, due dates, and borrowing history.
- I can check in/out and see my own visit history.
- I cannot see or modify another student's private records.

### Evaluator
- I can inspect the ER model and normalized relational schema.
- I can run SQL examples for joins, subqueries, aggregates, views, and transactions.
- I can see that dashboard insights are based on database records, not hardcoded values.

## 6. Locked circulation policy (MVP)

- **Standard loan duration:** 14 calendar days from `issue_date`.
- **Maximum active loans per student:** 3 simultaneous active loans.
- **Renewal policy:** staff-only (`admin` or `librarian`); maximum **2 renewals** per loan, adding **7 calendar days** per renewal to the current `due_date`.
- **Eligibility rules:** issuing and renewing are blocked if the member account is inactive (`is_active = 0`) or if the member currently holds any active overdue loan (`due_date < CURDATE()` in `Asia/Kolkata`).
- **Book deletion vs. archiving:** books with copies or historical records cannot be hard-deleted (`409 Conflict`); staff can archive/unarchive titles via `is_archived` to hide them from default active catalogue views while preserving history.

## 7. Functional scope

### MVP — required
- Login, logout, and public student registration.
- Role-based access: `admin`, `librarian`, `student`.
- Admin Staff & User Management (create/activate/deactivate librarians and students).
- Book catalogue CRUD + soft archiving for authorized staff.
- Categories (Admin-only delete if unreferenced) and authors.
- Individual copy management and status.
- Member listing and member detail for staff.
- Issue, return, and staff-only renewal workflow.
- Active loans and overdue loan listing.
- Library visit check-in/check-out and history.
- Student catalogue and personal loan/visit views.
- Dashboard overview metrics.
- Analytics charts and date filters.
- Reports with search/filter and CSV export.
- Validation, loading, empty, and error states.
- Responsive UI designed in Stitch and implemented in React + Tailwind.
- Database scripts, ERD, normalization notes, SQL demonstration queries, and setup instructions.

### Later / optional
- Barcode/QR scanning.
- Email or in-app due-date reminders.
- Fine calculation and payment tracking.
- Reservation / waitlist workflow.
- Multi-branch library support.
- Advanced audit log and configurable loan policies.
- Import catalogue from CSV.
- PDF report generation.

Do not add optional features until the MVP is stable.

## 8. Non-functional requirements

- Security: password hashes only; secrets remain server-side; parameterized SQL; role and ownership checks.
- Reliability: transactions for circulation state changes; graceful errors; no silent partial writes.
- Performance: pagination, search filters, and appropriate indexes.
- Maintainability: TypeScript, modular services, documented API, shared UI components.
- Usability: clear labels, confirmation for destructive actions, useful empty states.
- Responsive: desktop-first admin experience, functional tablet/mobile layout.
- Analytics integrity: explicit metric definitions, date range consistency (`Asia/Kolkata`), and no fabricated production statistics.
- Privacy: students only access their own personal records; minimize exposure of member details.

## 9. Out of scope for MVP

- Real payment processing.
- Public internet-wide library federation.
- Automated identity verification against a college system.
- AI recommendations requiring an external model/API.
- Native mobile application.
- Production-grade multi-tenant SaaS billing.

## 10. Success criteria

- A staff user can create a title and copies, register/find a member, issue a copy, return it, and see availability update correctly.
- The same copy cannot be actively loaned to two members at once.
- A student cannot hold more than 3 active loans, renew on their own, or access another student's loan or visit history.
- Dashboard charts and report totals reflect database data.
- At least 20 documented MySQL queries cover required DBMS topics.
- ER diagram and normalization explanation correspond to the actual schema.
- The project can be set up locally using README instructions and deployed with environment variables.
- The main demo can be completed reliably without manually editing database records mid-demo.
