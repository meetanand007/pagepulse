-- ============================================================================
-- PagePulse — Library Usage Analytics & Management System
-- File: database/seed.sql
-- Target: MySQL 8.0.46+
-- Note: Uses relative dates from CURDATE() / NOW() so trends, active loans,
--       overdue loans, and peak hours stay realistic regardless of run date.
--       Demo password hashes use a valid 60-char bcrypt placeholder; Milestone 2
--       backend setup includes a script to set known dev login passwords.
-- ============================================================================

USE pagepulse;

SET time_zone = '+05:30';

-- Clean existing seed data in reverse dependency order
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE visits;
TRUNCATE TABLE loans;
TRUNCATE TABLE book_copies;
TRUNCATE TABLE book_authors;
TRUNCATE TABLE books;
TRUNCATE TABLE authors;
TRUNCATE TABLE categories;
TRUNCATE TABLE users;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. Users (1 admin, 2 librarians, 7 students including 1 inactive)
-- ----------------------------------------------------------------------------
INSERT INTO users (user_id, full_name, email, password_hash, student_id, department, role, is_active) VALUES
  (1,  'Dr. Kavita Nair',  'admin@pagepulse.edu',      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', NULL,        'Administration',         'admin',     1),
  (2,  'Rajesh Kulkarni',  'rajesh.lib@pagepulse.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', NULL,        'Central Library',        'librarian', 1),
  (3,  'Meera Deshmukh',   'meera.lib@pagepulse.edu',  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', NULL,        'Central Library',        'librarian', 1),
  (4,  'Aarav Sharma',     'aarav.s@pagepulse.edu',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'CS2024001', 'Computer Science',       'student',   1),
  (5,  'Priya Patel',      'priya.p@pagepulse.edu',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'CS2024002', 'Computer Science',       'student',   1),
  (6,  'Rohan Verma',      'rohan.v@pagepulse.edu',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'EC2024014', 'Electronics',            'student',   1),
  (7,  'Sneha Iyer',       'sneha.i@pagepulse.edu',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'IT2024008', 'Information Technology', 'student',   1),
  (8,  'Vikram Joshi',     'vikram.j@pagepulse.edu',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'ME2024021', 'Mechanical Engineering', 'student',   1),
  (9,  'Ananya Rao',       'ananya.r@pagepulse.edu',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'DS2024005', 'Data Science',           'student',   1),
  (10, 'Kabir Mehta',      'kabir.m@pagepulse.edu',    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'CE2023019', 'Civil Engineering',      'student',   0);

-- ----------------------------------------------------------------------------
-- 2. Categories (6 categories)
-- ----------------------------------------------------------------------------
INSERT INTO categories (category_id, category_name, description) VALUES
  (1, 'Computer Science',     'Algorithms, programming, software engineering, and computer networks'),
  (2, 'Database Systems',     'Relational databases, SQL, distributed data systems, and internals'),
  (3, 'Mathematics',          'Linear algebra, discrete mathematics, probability, and calculus'),
  (4, 'Electronics',          'Analog/digital circuits, signals, and communication engineering'),
  (5, 'Productivity & Study', 'Academic focus, research habits, and technical writing'),
  (6, 'Software Engineering', 'Design patterns, architecture, and legacy computing');

-- ----------------------------------------------------------------------------
-- 3. Authors (12 authors)
-- ----------------------------------------------------------------------------
INSERT INTO authors (author_id, author_name) VALUES
  (1,  'Abraham Silberschatz'),
  (2,  'Henry F. Korth'),
  (3,  'S. Sudarshan'),
  (4,  'Thomas H. Cormen'),
  (5,  'Charles E. Leiserson'),
  (6,  'Robert C. Martin'),
  (7,  'Martin Kleppmann'),
  (8,  'Gilbert Strang'),
  (9,  'Behrouz A. Forouzan'),
  (10, 'Simon Haykin'),
  (11, 'Cal Newport'),
  (12, 'Raghu Ramakrishnan');

-- ----------------------------------------------------------------------------
-- 4. Books (10 titles, including 1 archived title)
-- ----------------------------------------------------------------------------
INSERT INTO books (book_id, isbn, title, publisher, publication_year, category_id, description, is_archived) VALUES
  (1,  '978-0078022159', 'Database System Concepts',              'McGraw-Hill',      2019, 2, 'Comprehensive textbook on relational databases, SQL, normalization, and transactions.', 0),
  (2,  '978-0262046305', 'Introduction to Algorithms',            'MIT Press',        2022, 1, 'Standard reference for data structures, graph algorithms, and complexity analysis.',    0),
  (3,  '978-0132350884', 'Clean Code',                            'Prentice Hall',    2008, 1, 'Practical handbook of agile software craftsmanship and maintainable code.',             0),
  (4,  '978-1449373320', 'Designing Data-Intensive Applications', 'O''Reilly Media',  2017, 2, 'Deep dive into scalable, reliable, and maintainable data architectures.',               0),
  (5,  '978-0980232776', 'Linear Algebra and Its Applications',   'Wellesley Press',  2016, 3, 'Core linear algebra theory with engineering and data science applications.',          0),
  (6,  '978-0073376226', 'Data Communications and Networking',    'McGraw-Hill',      2012, 1, 'Layered networking fundamentals covering TCP/IP, routing, and transport protocols.',   0),
  (7,  '978-0471697909', 'Communication Systems',                 'Wiley',            2009, 4, 'Signal modulation, noise analysis, and digital communication principles.',              0),
  (8,  '978-1455586691', 'Deep Work',                             'Grand Central',    2016, 5, 'Rules for focused academic and technical mastery in a distracted world.',               0),
  (9,  '978-0072465631', 'Database Management Systems',           'McGraw-Hill',      2002, 2, 'Relational algebra, query optimization, indexing, and concurrency control.',            0),
  (10, '978-0136520177', 'Structured Systems Classic',            'Prentice Hall',    1995, 6, 'Archived legacy syllabus reference retained for historical circulation logs.',         1);

-- ----------------------------------------------------------------------------
-- 5. Book Authors (M:N links, including multi-author titles)
-- ----------------------------------------------------------------------------
INSERT INTO book_authors (book_id, author_id) VALUES
  (1, 1), (1, 2), (1, 3),
  (2, 4), (2, 5),
  (3, 6),
  (4, 7),
  (5, 8),
  (6, 9),
  (7, 10),
  (8, 11),
  (9, 12),
  (10, 6);

-- ----------------------------------------------------------------------------
-- 6. Book Copies (24 physical copies: 15 available, 6 issued, 2 maintenance, 1 lost)
-- ----------------------------------------------------------------------------
INSERT INTO book_copies (copy_id, book_id, accession_number, status) VALUES
  (1,  1,  'ACC-1001', 'available'),
  (2,  1,  'ACC-1002', 'issued'),
  (3,  1,  'ACC-1003', 'available'),
  (4,  1,  'ACC-1004', 'available'),
  (5,  2,  'ACC-1005', 'issued'),
  (6,  2,  'ACC-1006', 'available'),
  (7,  2,  'ACC-1007', 'maintenance'),
  (8,  3,  'ACC-1008', 'issued'),
  (9,  3,  'ACC-1009', 'available'),
  (10, 3,  'ACC-1010', 'available'),
  (11, 4,  'ACC-1011', 'issued'),
  (12, 4,  'ACC-1012', 'available'),
  (13, 4,  'ACC-1013', 'lost'),
  (14, 5,  'ACC-1014', 'available'),
  (15, 5,  'ACC-1015', 'available'),
  (16, 6,  'ACC-1016', 'issued'),
  (17, 6,  'ACC-1017', 'available'),
  (18, 7,  'ACC-1018', 'available'),
  (19, 7,  'ACC-1019', 'available'),
  (20, 8,  'ACC-1020', 'issued'),
  (21, 8,  'ACC-1021', 'available'),
  (22, 9,  'ACC-1022', 'available'),
  (23, 9,  'ACC-1023', 'available'),
  (24, 10, 'ACC-1024', 'maintenance');

-- ----------------------------------------------------------------------------
-- 7. Loans (22 total: 16 returned across ~6 months + 6 active matching issued copies)
--    Active loans: 4 on-time, 2 overdue (copies 5 & 11)
-- ----------------------------------------------------------------------------
INSERT INTO loans (loan_id, copy_id, member_id, issued_by, issue_date, due_date, returned_at, renewal_count) VALUES
  -- Historical returned loans (months -5 to -1)
  (1,  1,  4,  2, DATE_SUB(CURDATE(), INTERVAL 162 DAY), DATE_SUB(CURDATE(), INTERVAL 148 DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 150 DAY) AS DATETIME), INTERVAL 11 HOUR), 0),
  (2,  6,  5,  2, DATE_SUB(CURDATE(), INTERVAL 155 DAY), DATE_SUB(CURDATE(), INTERVAL 141 DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 143 DAY) AS DATETIME), INTERVAL 15 HOUR), 0),
  (3,  9,  6,  3, DATE_SUB(CURDATE(), INTERVAL 140 DAY), DATE_SUB(CURDATE(), INTERVAL 126 DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 128 DAY) AS DATETIME), INTERVAL 10 HOUR), 0),
  (4,  12, 7,  2, DATE_SUB(CURDATE(), INTERVAL 128 DAY), DATE_SUB(CURDATE(), INTERVAL 107 DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 110 DAY) AS DATETIME), INTERVAL 16 HOUR), 1),
  (5,  2,  8,  3, DATE_SUB(CURDATE(), INTERVAL 118 DAY), DATE_SUB(CURDATE(), INTERVAL 104 DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 106 DAY) AS DATETIME), INTERVAL 14 HOUR), 0),
  (6,  14, 9,  2, DATE_SUB(CURDATE(), INTERVAL 105 DAY), DATE_SUB(CURDATE(), INTERVAL 91  DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 93  DAY) AS DATETIME), INTERVAL 12 HOUR), 0),
  (7,  3,  4,  2, DATE_SUB(CURDATE(), INTERVAL 92  DAY), DATE_SUB(CURDATE(), INTERVAL 78  DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 81  DAY) AS DATETIME), INTERVAL 17 HOUR), 0),
  (8,  17, 6,  3, DATE_SUB(CURDATE(), INTERVAL 84  DAY), DATE_SUB(CURDATE(), INTERVAL 70  DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 72  DAY) AS DATETIME), INTERVAL 13 HOUR), 0),
  (9,  18, 8,  2, DATE_SUB(CURDATE(), INTERVAL 74  DAY), DATE_SUB(CURDATE(), INTERVAL 60  DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 64  DAY) AS DATETIME), INTERVAL 11 HOUR), 0),
  (10, 1,  5,  3, DATE_SUB(CURDATE(), INTERVAL 63  DAY), DATE_SUB(CURDATE(), INTERVAL 42  DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 45  DAY) AS DATETIME), INTERVAL 16 HOUR), 1),
  (11, 22, 9,  2, DATE_SUB(CURDATE(), INTERVAL 52  DAY), DATE_SUB(CURDATE(), INTERVAL 38  DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 41  DAY) AS DATETIME), INTERVAL 15 HOUR), 0),
  (12, 12, 4,  3, DATE_SUB(CURDATE(), INTERVAL 44  DAY), DATE_SUB(CURDATE(), INTERVAL 23  DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 25  DAY) AS DATETIME), INTERVAL 10 HOUR), 1),
  (13, 21, 7,  2, DATE_SUB(CURDATE(), INTERVAL 36  DAY), DATE_SUB(CURDATE(), INTERVAL 22  DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 26  DAY) AS DATETIME), INTERVAL 14 HOUR), 0),
  (14, 15, 5,  2, DATE_SUB(CURDATE(), INTERVAL 27  DAY), DATE_SUB(CURDATE(), INTERVAL 13  DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 17  DAY) AS DATETIME), INTERVAL 12 HOUR), 0),
  (15, 1,  9,  3, DATE_SUB(CURDATE(), INTERVAL 19  DAY), DATE_SUB(CURDATE(), INTERVAL 5   DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 8   DAY) AS DATETIME), INTERVAL 16 HOUR), 0),
  (16, 24, 10, 2, DATE_SUB(CURDATE(), INTERVAL 170 DAY), DATE_SUB(CURDATE(), INTERVAL 156 DAY), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 158 DAY) AS DATETIME), INTERVAL 11 HOUR), 0),

  -- Currently active loans (6 total, matching copies 2, 5, 8, 11, 16, 20)
  (17, 2,  4,  2, DATE_SUB(CURDATE(), INTERVAL 4  DAY),  DATE_ADD(CURDATE(), INTERVAL 10 DAY), NULL, 0),
  (18, 5,  5,  3, DATE_SUB(CURDATE(), INTERVAL 25 DAY),  DATE_SUB(CURDATE(), INTERVAL 4  DAY), NULL, 1),
  (19, 8,  4,  2, DATE_SUB(CURDATE(), INTERVAL 8  DAY),  DATE_ADD(CURDATE(), INTERVAL 6  DAY), NULL, 0),
  (20, 11, 6,  2, DATE_SUB(CURDATE(), INTERVAL 22 DAY),  DATE_SUB(CURDATE(), INTERVAL 8  DAY), NULL, 0),
  (21, 16, 7,  3, DATE_SUB(CURDATE(), INTERVAL 2  DAY),  DATE_ADD(CURDATE(), INTERVAL 12 DAY), NULL, 0),
  (22, 20, 9,  2, DATE_SUB(CURDATE(), INTERVAL 10 DAY),  DATE_ADD(CURDATE(), INTERVAL 11 DAY), NULL, 1);

-- ----------------------------------------------------------------------------
-- 8. Visits (18 total: 16 completed across varied hours + 2 currently open)
-- ----------------------------------------------------------------------------
INSERT INTO visits (visit_id, member_id, check_in, check_out) VALUES
  (1,  4, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 120 DAY) AS DATETIME), INTERVAL 9  HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 120 DAY) AS DATETIME), INTERVAL 11 HOUR)),
  (2,  5, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 95  DAY) AS DATETIME), INTERVAL 10 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 95  DAY) AS DATETIME), INTERVAL 13 HOUR)),
  (3,  6, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 80  DAY) AS DATETIME), INTERVAL 11 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 80  DAY) AS DATETIME), INTERVAL 14 HOUR)),
  (4,  7, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 65  DAY) AS DATETIME), INTERVAL 14 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 65  DAY) AS DATETIME), INTERVAL 16 HOUR)),
  (5,  8, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 50  DAY) AS DATETIME), INTERVAL 15 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 50  DAY) AS DATETIME), INTERVAL 17 HOUR)),
  (6,  9, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 42  DAY) AS DATETIME), INTERVAL 10 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 42  DAY) AS DATETIME), INTERVAL 12 HOUR)),
  (7,  4, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 35  DAY) AS DATETIME), INTERVAL 11 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 35  DAY) AS DATETIME), INTERVAL 13 HOUR)),
  (8,  5, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 29  DAY) AS DATETIME), INTERVAL 16 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 29  DAY) AS DATETIME), INTERVAL 18 HOUR)),
  (9,  6, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 24  DAY) AS DATETIME), INTERVAL 11 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 24  DAY) AS DATETIME), INTERVAL 13 HOUR)),
  (10, 7, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 20  DAY) AS DATETIME), INTERVAL 10 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 20  DAY) AS DATETIME), INTERVAL 12 HOUR)),
  (11, 8, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 15  DAY) AS DATETIME), INTERVAL 15 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 15  DAY) AS DATETIME), INTERVAL 17 HOUR)),
  (12, 9, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 12  DAY) AS DATETIME), INTERVAL 14 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 12  DAY) AS DATETIME), INTERVAL 16 HOUR)),
  (13, 4, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 8   DAY) AS DATETIME), INTERVAL 11 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 8   DAY) AS DATETIME), INTERVAL 12 HOUR)),
  (14, 5, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 5   DAY) AS DATETIME), INTERVAL 17 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 5   DAY) AS DATETIME), INTERVAL 19 HOUR)),
  (15, 6, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 3   DAY) AS DATETIME), INTERVAL 10 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 3   DAY) AS DATETIME), INTERVAL 11 HOUR)),
  (16, 9, DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 1   DAY) AS DATETIME), INTERVAL 15 HOUR), DATE_ADD(CAST(DATE_SUB(CURDATE(), INTERVAL 1   DAY) AS DATETIME), INTERVAL 17 HOUR)),
  -- Currently open visits (2 members checked in right now)
  (17, 4, DATE_SUB(NOW(), INTERVAL 50 MINUTE), NULL),
  (18, 7, DATE_SUB(NOW(), INTERVAL 25 MINUTE), NULL);
