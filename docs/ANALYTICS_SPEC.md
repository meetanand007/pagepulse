# Analytics and Reporting Specification

## Guiding rule

All analytics must be computed from actual MySQL data through backend SQL queries or documented MySQL views. Frontend charts only visualize API responses; they must not invent or independently recalculate business metrics.

Every metric has a documented definition, date scope, timezone policy, and SQL source.

## Timezone & date boundary policy

- **Library Timezone:** `Asia/Kolkata` (`+05:30`).
- Note that `SET time_zone = '+05:30';` in SQL setup scripts only configures that Workbench session, not future connections. Therefore, the backend `mysql2/promise` pool sets `SET time_zone = '+05:30'` on every new connection and verifies it via `SELECT @@session.time_zone;` so `CURDATE()` and `NOW()` in overdue-loan queries and views always run in `+05:30`.
- Date-range filters (`from`, `to` in `YYYY-MM-DD`) are **inclusive** on both ends:
  - Loans: `issue_date BETWEEN :from AND :to`
  - Visits: `check_in >= CONCAT(:from, ' 00:00:00') AND check_in < DATE_ADD(CONCAT(:to, ' 00:00:00'), INTERVAL 1 DAY)`
- Validate `from <= to` and cap custom range spans (e.g., max 730 days).

## KPI definitions

- **Total titles (`totalTitles`):** count of distinct non-archived book records (`books WHERE is_archived = 0`).
- **Total copies (`totalCopies`):** count of all physical copy records across all statuses (`available`, `issued`, `maintenance`, `lost`).
- **Available copies (`availableCopies`):** copies whose `status = 'available'`.
- **Issued copies (`issuedCopies`):** copies whose `status = 'issued'` (reconciled against `loans WHERE returned_at IS NULL` in verification checks).
- **Total members (`totalMembers`):** active student accounts (`users WHERE role = 'student' AND is_active = 1`).
- **Overdue loans (`overdueLoans`):** active loans (`returned_at IS NULL`) with `due_date < CURDATE()` in `Asia/Kolkata`.
- **Visits in range (`visitsInRange`):** visit records whose `check_in` timestamp falls within `[from, to]`.
- **Active members in range (`activeMembersInRange`):** distinct active student members (`role = 'student' AND is_active = 1`) who have at least one loan (`issue_date` in range) OR at least one visit (`check_in` in range).
- **Average borrowing duration (`averageBorrowingDays`):** `ROUND(COALESCE(AVG(DATEDIFF(DATE(returned_at), issue_date)), 0), 1)` across returned loans (`returned_at IS NOT NULL`) whose `issue_date` falls within the selected range (calendar days).

## Charts

1. **Monthly borrowing trend (`borrowingTrend`):** loan count and returned count grouped by `DATE_FORMAT(issue_date, '%Y-%m')` in `[from, to]`.
2. **Popular books (`popularBooks`):** top 10 titles by loan count in `[from, to]`, including `uniqueBorrowers = COUNT(DISTINCT member_id)`.
3. **Category borrowing (`categoryBreakdown`):** loan count grouped by `categories` in `[from, to]`.
4. **Peak visiting hours (`peakHours`):** visits grouped by `HOUR(check_in)` (0–23 in `Asia/Kolkata`) in `[from, to]`.
5. **Member activity (`memberActivity`):** active vs. inactive student member counts within the selected `[from, to]` window (or last 30 days default).
6. **Copy availability (`availabilityBreakdown`):** counts of `book_copies` grouped by `status` (`available`, `issued`, `maintenance`, `lost`).

## Filters

- Last 7 days
- Last 30 days (default)
- Last 90 days
- Current month
- Custom `from` / `to` date

## Reports

- **Loan report:** member, book, accession number, issue date, due date, return status.
- **Overdue report:** active overdue loans and `DATEDIFF(CURDATE(), due_date)` days overdue.
- **Monthly report:** loan and visit totals by month.
- **Category report:** title count, copy count, and loan demand by category.
- **Visit report:** member, check-in, check-out, and duration in minutes.
- **CSV export:** filtered loan report exported as `loans.csv`.

## MySQL Views (`database/views.sql`)

8 documented views:
1. `v_book_availability` — books with category, aggregated author names, total copies, available copies, issued copies.
2. `v_active_loans` — active loans (`returned_at IS NULL`) joined with copy, book, borrower, issuer, and `is_overdue` flag.
3. `v_overdue_loans` — active overdue loans (`due_date < CURDATE()`) with `days_overdue`.
4. `v_monthly_borrowing` — monthly loan counts, returned counts, and distinct borrowers (`YEAR-MONTH`).
5. `v_popular_books` — all-time book circulation totals, unique borrowers, and active copy count.
6. `v_category_borrowing` — category-level active titles (`is_archived = 0`), all physical copies (including archived titles), and loans on active books.
7. `v_peak_visiting_hours` — all-time visit counts by `HOUR(check_in)` (`0..23`).
8. `v_member_activity` — student members with total loans, active loans, overdue loans, total visits, and `last_activity_at`.

## SQL learning requirements

Milestone 8 demonstrates at least 20 meaningful MySQL queries, covering:
- `SELECT / WHERE / ORDER BY`
- `INNER JOIN`, `LEFT JOIN`, multi-table joins
- `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`
- `GROUP BY` and `HAVING`
- `IN`, `EXISTS`, and correlated subqueries
- `CASE` expressions and date functions (`DATEDIFF`, `DATE_ADD`, `DATE_FORMAT`)
- View queries and `EXPLAIN` index rationale
- Transactional issue, return, and renew walkthroughs

## Analytics correctness

- Seed data spans at least 6 months (`2026-06` through `2026-12`) so trends are visible.
- Includes returned, active, and overdue loans, visits at varied hours, multiple categories, and multi-author books.
- Never inflate loan counts through M:N `book_authors` joins—aggregate book-author labels in a subquery/view or join at book grain separately.
- If no data exists for a selected filter range, display `"No data for selected period"`.
