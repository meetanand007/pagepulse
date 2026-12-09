# PagePulse — 22 SQL Demonstration Queries

All 22 queries are stored in runnable form in [database/demo_queries.sql](../../database/demo_queries.sql) and verified against MySQL 8.0.46 (`ONLY_FULL_GROUP_BY`, `+05:30` session timezone).

| Query | DBMS Concept Demonstrated | Purpose & Interpretation |
|---|---|---|
| **Q1** | `SELECT / WHERE / ORDER BY` | Lists active students alphabetically by name (`role = 'student' AND is_active = 1`). |
| **Q2** | `INNER JOIN` | Maps active non-archived titles (`is_archived = 0`) to their category name. |
| **Q3** | `LEFT JOIN` + `GROUP BY` | Counts active titles per category while retaining categories with `0` active titles (e.g., `Software Engineering`). |
| **Q4** | 5-table `INNER JOIN` | Produces the full circulation ledger joining `loans -> book_copies -> books -> users (member)` and `users (staff)`. |
| **Q5** | `COUNT, MIN, MAX, AVG, SUM` | Computes borrowing duration bounds, average borrowing days, and total renewals across returned loans. |
| **Q6** | `GROUP BY + HAVING` | Identifies high-activity students with `>= 3` total loans. |
| **Q7** | `IN` Subquery | Filters active books belonging to `Computer Science` or `Database Systems`. |
| **Q8** | `EXISTS` Subquery | Finds active students who are currently blocked from borrowing due to holding an overdue book. |
| **Q9** | `NOT EXISTS` Subquery | Finds active students who do not currently have an open library visit. |
| **Q10** | Correlated Subquery | Identifies titles whose loan count exceeds the per-book average across active titles. |
| **Q11** | `CASE` Expressions + `DATEDIFF` | Classifies each loan as `Returned`, `Overdue`, `Due Soon` (`<= 3 days`), or `On Time` with `days_overdue`. |
| **Q12** | Date Functions (`DATE_FORMAT`, `TIMESTAMPDIFF`) | Aggregates monthly library visit volume and average session duration in minutes. |
| **Q13** | View Query (`v_book_availability`) | Queries pre-aggregated author lists and physical copy availability for `Database Systems`. |
| **Q14** | View Query (`v_overdue_loans`) | Lists currently overdue active loans ordered by `days_overdue DESC`. |
| **Q15** | View Query (`v_category_borrowing`) | Compares active titles (`is_archived = 0`), all physical copies (including archived titles), and active-book loans. |
| **Q16** | View Query (`v_member_activity`) | Lists active students eligible to borrow (`overdue_loans = 0 AND active_loans < 3`) with remaining quota. |
| **Q17** | M:N `GROUP_CONCAT` Aggregation | Displays multi-author titles (`Database System Concepts` with 3 authors, `Introduction to Algorithms` with 2). |
| **Q18** | Outer Join Reconciliation Audit | Detects any inconsistency between `book_copies.status = 'issued'` and open loans (`returned_at IS NULL`); expects 0 rows. |
| **Q19** | `EXPLAIN` Overdue Index Plan | Verifies `idx_loans_returned_due` is used (`type = range`, `Using index condition`) for overdue scans. |
| **Q20** | `EXPLAIN` Catalogue Index Plan | Verifies `idx_books_category_archived` is used (`type = ref`) for active category queries. |
| **Q21** | Transactional Issue (`FOR UPDATE`) | Demonstrates row locking on `users`, active `loans`, and `book_copies` before inserting a 14-day loan (rolled back after verification). |
| **Q22** | Transactional Return (`FOR UPDATE`) | Demonstrates row locking on `loans` and `book_copies` to record `returned_at = NOW()` and restore copy status (rolled back after verification). |
