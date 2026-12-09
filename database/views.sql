-- ============================================================================
-- PagePulse — Library Usage Analytics & Management System
-- File: database/views.sql
-- Target: MySQL 8.0.46+ (ONLY_FULL_GROUP_BY safe)
-- Timezone policy: Asia/Kolkata (+05:30)
-- ============================================================================

USE pagepulse;

SET time_zone = '+05:30';

-- ----------------------------------------------------------------------------
-- 1. v_book_availability: catalogue availability without M:N author fan-out
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_book_availability AS
SELECT
  b.book_id,
  b.isbn,
  b.title,
  b.publisher,
  b.publication_year,
  b.category_id,
  c.category_name,
  b.is_archived,
  COALESCE(au.authors, 'Unknown Author') AS authors,
  COALESCE(cp.total_copies, 0)           AS total_copies,
  COALESCE(cp.available_copies, 0)       AS available_copies,
  COALESCE(cp.issued_copies, 0)          AS issued_copies,
  COALESCE(cp.maintenance_copies, 0)     AS maintenance_copies,
  COALESCE(cp.lost_copies, 0)            AS lost_copies,
  b.created_at
FROM books b
INNER JOIN categories c
  ON c.category_id = b.category_id
LEFT JOIN (
  SELECT
    ba.book_id,
    GROUP_CONCAT(a.author_name ORDER BY a.author_name SEPARATOR ', ') AS authors
  FROM book_authors ba
  INNER JOIN authors a ON a.author_id = ba.author_id
  GROUP BY ba.book_id
) au ON au.book_id = b.book_id
LEFT JOIN (
  SELECT
    bc.book_id,
    COUNT(*)                                           AS total_copies,
    SUM(CASE WHEN bc.status = 'available'   THEN 1 ELSE 0 END) AS available_copies,
    SUM(CASE WHEN bc.status = 'issued'      THEN 1 ELSE 0 END) AS issued_copies,
    SUM(CASE WHEN bc.status = 'maintenance' THEN 1 ELSE 0 END) AS maintenance_copies,
    SUM(CASE WHEN bc.status = 'lost'        THEN 1 ELSE 0 END) AS lost_copies
  FROM book_copies bc
  GROUP BY bc.book_id
) cp ON cp.book_id = b.book_id;

-- ----------------------------------------------------------------------------
-- 2. v_active_loans: currently unreturned circulation records
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_active_loans AS
SELECT
  l.loan_id,
  l.copy_id,
  bc.accession_number,
  b.book_id,
  b.isbn,
  b.title,
  c.category_id,
  c.category_name,
  l.member_id,
  m.full_name   AS member_name,
  m.student_id  AS member_student_id,
  m.department  AS member_department,
  l.issued_by,
  s.full_name   AS issued_by_name,
  l.issue_date,
  l.due_date,
  l.renewal_count,
  CASE WHEN l.due_date < CURDATE() THEN 1 ELSE 0 END AS is_overdue,
  DATEDIFF(l.due_date, CURDATE()) AS days_remaining
FROM loans l
INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
INNER JOIN books b        ON b.book_id = bc.book_id
INNER JOIN categories c   ON c.category_id = b.category_id
INNER JOIN users m        ON m.user_id = l.member_id
INNER JOIN users s        ON s.user_id = l.issued_by
WHERE l.returned_at IS NULL;

-- ----------------------------------------------------------------------------
-- 3. v_overdue_loans: active loans past their due date
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_overdue_loans AS
SELECT
  loan_id,
  copy_id,
  accession_number,
  book_id,
  isbn,
  title,
  category_name,
  member_id,
  member_name,
  member_student_id,
  member_department,
  issued_by_name,
  issue_date,
  due_date,
  renewal_count,
  DATEDIFF(CURDATE(), due_date) AS days_overdue
FROM v_active_loans
WHERE due_date < CURDATE()
ORDER BY days_overdue DESC, due_date ASC;

-- ----------------------------------------------------------------------------
-- 4. v_monthly_borrowing: monthly loan circulation summary
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_monthly_borrowing AS
SELECT
  DATE_FORMAT(l.issue_date, '%Y-%m') AS month_key,
  DATE_FORMAT(l.issue_date, '%b %Y') AS month_label,
  COUNT(*)                           AS loan_count,
  SUM(CASE WHEN l.returned_at IS NOT NULL THEN 1 ELSE 0 END) AS returned_count,
  SUM(CASE WHEN l.returned_at IS NULL     THEN 1 ELSE 0 END) AS active_count,
  COUNT(DISTINCT l.member_id)        AS unique_borrowers
FROM loans l
GROUP BY
  DATE_FORMAT(l.issue_date, '%Y-%m'),
  DATE_FORMAT(l.issue_date, '%b %Y')
ORDER BY month_key ASC;

-- ----------------------------------------------------------------------------
-- 5. v_popular_books: all-time circulation demand per book title
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_popular_books AS
SELECT
  b.book_id,
  b.isbn,
  b.title,
  c.category_name,
  b.is_archived,
  COUNT(l.loan_id)            AS loan_count,
  COUNT(DISTINCT l.member_id) AS unique_borrowers
FROM books b
INNER JOIN categories c ON c.category_id = b.category_id
LEFT JOIN book_copies bc ON bc.book_id = b.book_id
LEFT JOIN loans l ON l.copy_id = bc.copy_id
GROUP BY
  b.book_id,
  b.isbn,
  b.title,
  c.category_name,
  b.is_archived
ORDER BY loan_count DESC, unique_borrowers DESC, b.title ASC;

-- ----------------------------------------------------------------------------
-- 6. v_category_borrowing: active titles, all physical copies, and active-book loans
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_category_borrowing AS
SELECT
  c.category_id,
  c.category_name,
  COUNT(DISTINCT CASE WHEN b.is_archived = 0 THEN b.book_id END) AS total_titles,
  COUNT(DISTINCT bc.copy_id)                                     AS total_copies,
  COUNT(DISTINCT CASE WHEN b.is_archived = 0 THEN l.loan_id END) AS total_loans
FROM categories c
LEFT JOIN books b        ON b.category_id = c.category_id
LEFT JOIN book_copies bc ON bc.book_id = b.book_id
LEFT JOIN loans l        ON l.copy_id = bc.copy_id
GROUP BY
  c.category_id,
  c.category_name
ORDER BY total_loans DESC, c.category_name ASC;

-- ----------------------------------------------------------------------------
-- 7. v_peak_visiting_hours: visit distribution by hour (Asia/Kolkata)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_peak_visiting_hours AS
SELECT
  HOUR(v.check_in) AS visit_hour,
  CONCAT(LPAD(HOUR(v.check_in), 2, '0'), ':00') AS hour_label,
  COUNT(*) AS visit_count
FROM visits v
GROUP BY
  HOUR(v.check_in),
  CONCAT(LPAD(HOUR(v.check_in), 2, '0'), ':00')
ORDER BY visit_hour ASC;

-- ----------------------------------------------------------------------------
-- 8. v_member_activity: student borrowing & visit engagement summary
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_member_activity AS
SELECT
  u.user_id AS member_id,
  u.full_name,
  u.email,
  u.student_id,
  u.department,
  u.is_active,
  COALESCE(ln.total_loans, 0)   AS total_loans,
  COALESCE(ln.active_loans, 0)  AS active_loans,
  COALESCE(ln.overdue_loans, 0) AS overdue_loans,
  ln.last_loan_date,
  COALESCE(vs.total_visits, 0)  AS total_visits,
  COALESCE(vs.open_visits, 0)   AS open_visits,
  vs.last_visit_at
FROM users u
LEFT JOIN (
  SELECT
    l.member_id,
    COUNT(*) AS total_loans,
    SUM(CASE WHEN l.returned_at IS NULL THEN 1 ELSE 0 END) AS active_loans,
    SUM(CASE WHEN l.returned_at IS NULL AND l.due_date < CURDATE() THEN 1 ELSE 0 END) AS overdue_loans,
    MAX(l.issue_date) AS last_loan_date
  FROM loans l
  GROUP BY l.member_id
) ln ON ln.member_id = u.user_id
LEFT JOIN (
  SELECT
    v.member_id,
    COUNT(*) AS total_visits,
    SUM(CASE WHEN v.check_out IS NULL THEN 1 ELSE 0 END) AS open_visits,
    MAX(v.check_in) AS last_visit_at
  FROM visits v
  GROUP BY v.member_id
) vs ON vs.member_id = u.user_id
WHERE u.role = 'student';
