-- ============================================================================
-- PagePulse — 22 Academic DBMS Demonstration Queries
-- File: database/demo_queries.sql
-- Target: MySQL 8.0.46+ (ONLY_FULL_GROUP_BY safe)
-- Note: Transaction demos (Q21, Q22) use SAVEPOINT/ROLLBACK so running this
--       file end-to-end leaves seeded database state unmodified.
-- ============================================================================

USE pagepulse;
SET time_zone = '+05:30';

-- Q1. SELECT / WHERE / ORDER BY: Active students ordered by registration order
SELECT user_id, full_name, student_id, department
FROM users
WHERE role = 'student' AND is_active = 1
ORDER BY full_name ASC;

-- Q2. INNER JOIN: Active non-archived books with their category names
SELECT b.book_id, b.isbn, b.title, c.category_name
FROM books b
INNER JOIN categories c ON c.category_id = b.category_id
WHERE b.is_archived = 0
ORDER BY c.category_name, b.title;

-- Q3. LEFT JOIN: All categories including categories with zero active titles
SELECT c.category_name, COUNT(b.book_id) AS active_title_count
FROM categories c
LEFT JOIN books b ON b.category_id = c.category_id AND b.is_archived = 0
GROUP BY c.category_id, c.category_name
ORDER BY active_title_count DESC, c.category_name ASC;

-- Q4. Multi-table JOIN: Full circulation ledger linking loans, copies, books, and users
SELECT
  l.loan_id,
  bc.accession_number,
  b.title,
  m.full_name AS borrower,
  s.full_name AS issued_by_staff,
  l.issue_date,
  l.due_date,
  l.returned_at
FROM loans l
INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
INNER JOIN books b        ON b.book_id = bc.book_id
INNER JOIN users m        ON m.user_id = l.member_id
INNER JOIN users s        ON s.user_id = l.issued_by
ORDER BY l.issue_date DESC, l.loan_id DESC;

-- Q5. Aggregate functions (COUNT, SUM, AVG, MIN, MAX): Completed loan duration stats
SELECT
  COUNT(*) AS completed_loans,
  MIN(DATEDIFF(DATE(returned_at), issue_date)) AS min_days,
  MAX(DATEDIFF(DATE(returned_at), issue_date)) AS max_days,
  ROUND(AVG(DATEDIFF(DATE(returned_at), issue_date)), 1) AS avg_days,
  SUM(renewal_count) AS total_renewals_used
FROM loans
WHERE returned_at IS NOT NULL;

-- Q6. GROUP BY + HAVING: Students with at least 3 historical/active loans
SELECT
  u.user_id,
  u.full_name,
  u.student_id,
  COUNT(l.loan_id) AS total_loans
FROM users u
INNER JOIN loans l ON l.member_id = u.user_id
WHERE u.role = 'student'
GROUP BY u.user_id, u.full_name, u.student_id
HAVING COUNT(l.loan_id) >= 3
ORDER BY total_loans DESC;

-- Q7. IN Subquery: Books that belong to Computer Science or Database Systems
SELECT book_id, isbn, title
FROM books
WHERE is_archived = 0
  AND category_id IN (
    SELECT category_id
    FROM categories
    WHERE category_name IN ('Computer Science', 'Database Systems')
  )
ORDER BY title;

-- Q8. EXISTS Subquery: Active students who currently hold at least one overdue book
SELECT u.user_id, u.full_name, u.student_id
FROM users u
WHERE u.role = 'student'
  AND u.is_active = 1
  AND EXISTS (
    SELECT 1
    FROM loans l
    WHERE l.member_id = u.user_id
      AND l.returned_at IS NULL
      AND l.due_date < CURDATE()
  );

-- Q9. NOT EXISTS Subquery: Active students with zero currently open visits
SELECT u.user_id, u.full_name, u.student_id
FROM users u
WHERE u.role = 'student'
  AND u.is_active = 1
  AND NOT EXISTS (
    SELECT 1
    FROM visits v
    WHERE v.member_id = u.user_id
      AND v.check_out IS NULL
  );

-- Q10. Correlated Subquery: Books whose loan count exceeds the per-book average
SELECT b.book_id, b.title,
  (SELECT COUNT(*)
   FROM book_copies bc
   INNER JOIN loans l ON l.copy_id = bc.copy_id
   WHERE bc.book_id = b.book_id) AS book_loans
FROM books b
WHERE b.is_archived = 0
  AND (
    SELECT COUNT(*)
    FROM book_copies bc
    INNER JOIN loans l ON l.copy_id = bc.copy_id
    WHERE bc.book_id = b.book_id
  ) > (
    SELECT COUNT(*) / COUNT(DISTINCT b2.book_id)
    FROM books b2
    LEFT JOIN book_copies bc2 ON bc2.book_id = b2.book_id
    LEFT JOIN loans l2 ON l2.copy_id = bc2.copy_id
    WHERE b2.is_archived = 0
  )
ORDER BY book_loans DESC;

-- Q11. CASE Expression: Classify every loan status and compute aging bucket
SELECT
  l.loan_id,
  bc.accession_number,
  CASE
    WHEN l.returned_at IS NOT NULL THEN 'Returned'
    WHEN l.due_date < CURDATE() THEN 'Overdue'
    WHEN DATEDIFF(l.due_date, CURDATE()) <= 3 THEN 'Due Soon'
    ELSE 'On Time'
  END AS circulation_state,
  CASE
    WHEN l.returned_at IS NULL AND l.due_date < CURDATE()
      THEN DATEDIFF(CURDATE(), l.due_date)
    ELSE 0
  END AS days_overdue
FROM loans l
INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
ORDER BY days_overdue DESC, l.loan_id DESC;

-- Q12. Date Functions (DATE_FORMAT, DATE_ADD, TIMESTAMPDIFF): Visit durations by month
SELECT
  DATE_FORMAT(check_in, '%Y-%m') AS month_key,
  COUNT(*) AS total_visits,
  ROUND(AVG(TIMESTAMPDIFF(MINUTE, check_in, check_out)), 1) AS avg_minutes
FROM visits
WHERE check_out IS NOT NULL
GROUP BY DATE_FORMAT(check_in, '%Y-%m')
ORDER BY month_key ASC;

-- Q13. View Query (v_book_availability): Find available Database Systems titles
SELECT book_id, title, authors, available_copies, total_copies
FROM v_book_availability
WHERE is_archived = 0
  AND category_name = 'Database Systems'
  AND available_copies > 0;

-- Q14. View Query (v_overdue_loans): Current overdue report
SELECT loan_id, accession_number, title, member_name, member_student_id, due_date, days_overdue
FROM v_overdue_loans;

-- Q15. View Query (v_category_borrowing): Active titles vs all copies vs active-book loans
SELECT category_name, total_titles, total_copies, total_loans
FROM v_category_borrowing;

-- Q16. View Query (v_member_activity): Students eligible to borrow (active, <3 loans, 0 overdue)
SELECT member_id, full_name, student_id, active_loans, (3 - active_loans) AS remaining_quota
FROM v_member_activity
WHERE is_active = 1
  AND overdue_loans = 0
  AND active_loans < 3;

-- Q17. M:N Author Aggregation: Titles with multiple authors using GROUP_CONCAT
SELECT
  b.book_id,
  b.title,
  COUNT(ba.author_id) AS author_count,
  GROUP_CONCAT(a.author_name ORDER BY a.author_name SEPARATOR ', ') AS author_list
FROM books b
INNER JOIN book_authors ba ON ba.book_id = b.book_id
INNER JOIN authors a ON a.author_id = ba.author_id
GROUP BY b.book_id, b.title
HAVING COUNT(ba.author_id) > 1;

-- Q18. Reconciliation Audit: Detect any mismatch between copy status and open loans
SELECT bc.copy_id, bc.accession_number, bc.status, l.loan_id
FROM book_copies bc
LEFT JOIN loans l ON l.copy_id = bc.copy_id AND l.returned_at IS NULL
WHERE (bc.status = 'issued' AND l.loan_id IS NULL)
   OR (bc.status <> 'issued' AND l.loan_id IS NOT NULL);

-- Q19. EXPLAIN Index Rationale 1: Overdue loan lookup using idx_loans_returned_due
EXPLAIN
SELECT loan_id, copy_id, member_id, due_date
FROM loans
WHERE returned_at IS NULL AND due_date < CURDATE();

-- Q20. EXPLAIN Index Rationale 2: Active catalogue filter using idx_books_category_archived
EXPLAIN
SELECT book_id, title
FROM books
WHERE category_id = 2 AND is_archived = 0;

-- Q21. Transactional Issue Walkthrough (rolled back cleanly after verification)
START TRANSACTION;
  SELECT user_id, role, is_active FROM users WHERE user_id = 8 FOR UPDATE;
  SELECT COUNT(*) AS active_loans FROM loans WHERE member_id = 8 AND returned_at IS NULL FOR UPDATE;
  SELECT bc.copy_id, bc.status, b.is_archived
  FROM book_copies bc
  INNER JOIN books b ON b.book_id = bc.book_id
  WHERE bc.copy_id = 14 FOR UPDATE;
  INSERT INTO loans (copy_id, member_id, issued_by, issue_date, due_date, returned_at, renewal_count)
  VALUES (14, 8, 2, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 14 DAY), NULL, 0);
  UPDATE book_copies SET status = 'issued' WHERE copy_id = 14;
ROLLBACK;

-- Q22. Transactional Return Walkthrough (rolled back cleanly after verification)
START TRANSACTION;
  SELECT loan_id, copy_id, returned_at FROM loans WHERE loan_id = 17 FOR UPDATE;
  SELECT copy_id, status FROM book_copies WHERE copy_id = 2 FOR UPDATE;
  UPDATE loans SET returned_at = NOW() WHERE loan_id = 17;
  UPDATE book_copies SET status = 'available' WHERE copy_id = 2;
ROLLBACK;
