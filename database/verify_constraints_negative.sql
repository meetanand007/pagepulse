-- ============================================================================
-- PagePulse — Negative Constraint & Integrity Tests
-- File: database/verify_constraints_negative.sql
-- Purpose: Run EACH statement ONE BY ONE in MySQL Workbench (Ctrl+Enter)
--          and confirm MySQL rejects every invalid operation.
--          Do NOT run all at once with Execute All (each should fail!).
-- ============================================================================

USE pagepulse;

-- Test 1: Student without student_id must fail CHECK (chk_users_student_id)
-- Expected: Error Code 3819 (Check constraint 'chk_users_student_id' is violated)
INSERT INTO users (full_name, email, password_hash, student_id, role)
VALUES ('Bad Student', 'bad.student@pagepulse.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', NULL, 'student');

-- Test 2: Duplicate active loan on already-issued copy_id = 2 must fail UNIQUE (uq_loans_active_copy)
-- Expected: Error Code 1062 (Duplicate entry '2' for key 'loans.uq_loans_active_copy')
INSERT INTO loans (copy_id, member_id, issued_by, issue_date, due_date)
VALUES (2, 7, 2, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 14 DAY));

-- Test 3: Second open visit for member_id = 4 must fail UNIQUE (uq_visits_open_member)
-- Expected: Error Code 1062 (Duplicate entry '4' for key 'visits.uq_visits_open_member')
INSERT INTO visits (member_id, check_in, check_out)
VALUES (4, NOW(), NULL);

-- Test 4: Renewal count > 2 must fail CHECK (chk_loans_renewal_limit)
-- Expected: Error Code 3819 (Check constraint 'chk_loans_renewal_limit' is violated)
UPDATE loans SET renewal_count = 3 WHERE loan_id = 17;

-- Test 5: due_date earlier than issue_date must fail CHECK (chk_loans_due_after_issue)
-- Expected: Error Code 3819 (Check constraint 'chk_loans_due_after_issue' is violated)
INSERT INTO loans (copy_id, member_id, issued_by, issue_date, due_date)
VALUES (3, 7, 2, CURDATE(), DATE_SUB(CURDATE(), INTERVAL 1 DAY));

-- Test 6: check_out earlier than check_in must fail CHECK (chk_visits_checkout_after_checkin)
-- Expected: Error Code 3819 (Check constraint 'chk_visits_checkout_after_checkin' is violated)
UPDATE visits SET check_out = DATE_SUB(check_in, INTERVAL 10 MINUTE) WHERE visit_id = 17;

-- Test 7: Deleting a referenced category must fail FK RESTRICT (fk_books_category)
-- Expected: Error Code 1451 (Cannot delete or update a parent row: a foreign key constraint fails)
DELETE FROM categories WHERE category_id = 1;

-- Test 8: Deleting a user with loan history must fail FK RESTRICT (fk_loans_member)
-- Expected: Error Code 1451 (Cannot delete or update a parent row: a foreign key constraint fails)
DELETE FROM users WHERE user_id = 4;
