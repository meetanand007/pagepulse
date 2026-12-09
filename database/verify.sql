-- ============================================================================
-- PagePulse — Library Usage Analytics & Management System
-- File: database/verify.sql
-- Purpose: Positive integrity, reconciliation, view, and EXPLAIN checks
--          Run in MySQL Workbench after schema.sql, views.sql, and seed.sql.
-- ============================================================================

USE pagepulse;

SET time_zone = '+05:30';

-- 1. Confirm all 8 core tables exist
SELECT TABLE_NAME, ENGINE, TABLE_COLLATION
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'pagepulse'
  AND TABLE_TYPE = 'BASE TABLE'
ORDER BY TABLE_NAME;

-- 2. Confirm all 8 reporting views exist
SELECT TABLE_NAME AS view_name
FROM information_schema.VIEWS
WHERE TABLE_SCHEMA = 'pagepulse'
ORDER BY TABLE_NAME;

-- 3. Verify seeded row counts across all 8 tables
SELECT 'users'        AS table_name, COUNT(*) AS row_count FROM users
UNION ALL SELECT 'categories',   COUNT(*) FROM categories
UNION ALL SELECT 'authors',      COUNT(*) FROM authors
UNION ALL SELECT 'books',        COUNT(*) FROM books
UNION ALL SELECT 'book_authors', COUNT(*) FROM book_authors
UNION ALL SELECT 'book_copies',  COUNT(*) FROM book_copies
UNION ALL SELECT 'loans',        COUNT(*) FROM loans
UNION ALL SELECT 'visits',       COUNT(*) FROM visits;

-- 4. Reconcile book_copies.status = 'issued' against active loans (expect 0 rows)
SELECT bc.copy_id, bc.accession_number, bc.status, l.loan_id
FROM book_copies bc
LEFT JOIN loans l
  ON l.copy_id = bc.copy_id AND l.returned_at IS NULL
WHERE (bc.status = 'issued' AND l.loan_id IS NULL)
   OR (bc.status <> 'issued' AND l.loan_id IS NOT NULL);

-- 5. Verify no student exceeds the 3-active-loan policy cap (expect 0 rows)
SELECT member_id, COUNT(*) AS active_loans
FROM loans
WHERE returned_at IS NULL
GROUP BY member_id
HAVING COUNT(*) > 3;

-- 6. Verify table constraints, generated columns, and generated-column UNIQUE indexes
SELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = 'pagepulse'
ORDER BY TABLE_NAME, CONSTRAINT_TYPE, CONSTRAINT_NAME;

SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, EXTRA, GENERATION_EXPRESSION
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'pagepulse'
  AND COLUMN_NAME IN ('active_copy_id', 'open_member_id')
ORDER BY TABLE_NAME, COLUMN_NAME;

SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = 'pagepulse'
  AND INDEX_NAME IN ('uq_loans_active_copy', 'uq_visits_open_member')
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

-- 7. Sample output from all 8 reporting views
SELECT * FROM v_book_availability;
SELECT * FROM v_active_loans;
SELECT * FROM v_overdue_loans;
SELECT * FROM v_monthly_borrowing;
SELECT * FROM v_popular_books;
SELECT * FROM v_category_borrowing;
SELECT * FROM v_peak_visiting_hours;
SELECT * FROM v_member_activity;

-- 8. Verify index usage on overdue and catalogue queries
EXPLAIN
SELECT loan_id, copy_id, member_id, due_date
FROM loans
WHERE returned_at IS NULL AND due_date < CURDATE();

EXPLAIN
SELECT book_id, title
FROM books
WHERE category_id = 2 AND is_archived = 0;
