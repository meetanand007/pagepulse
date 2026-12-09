-- ============================================================================
-- PagePulse — Library Usage Analytics & Management System
-- File: database/schema.sql
-- Target: MySQL 8.0.46+ (InnoDB, utf8mb4)
-- Note: Re-running this script drops and recreates all 8 PagePulse tables.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS pagepulse
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pagepulse;

SET time_zone = '+05:30';

-- Drop in reverse dependency order for clean idempotent execution
DROP VIEW IF EXISTS
  v_member_activity,
  v_peak_visiting_hours,
  v_category_borrowing,
  v_popular_books,
  v_monthly_borrowing,
  v_overdue_loans,
  v_active_loans,
  v_book_availability;

DROP TABLE IF EXISTS
  visits,
  loans,
  book_copies,
  book_authors,
  books,
  authors,
  categories,
  users;

-- ----------------------------------------------------------------------------
-- 1. users: admin, librarian, and student accounts
-- ----------------------------------------------------------------------------
CREATE TABLE users (
  user_id       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name     VARCHAR(120)    NOT NULL,
  email         VARCHAR(254)    NOT NULL,
  password_hash VARCHAR(255)    NOT NULL,
  student_id    VARCHAR(30)     NULL,
  department    VARCHAR(100)    NULL,
  role          ENUM('admin', 'librarian', 'student') NOT NULL DEFAULT 'student',
  is_active     TINYINT(1)      NOT NULL DEFAULT 1,
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_student_id (student_id),
  KEY idx_users_role_active (role, is_active),
  CONSTRAINT chk_users_student_id
    CHECK ((role = 'student' AND student_id IS NOT NULL AND student_id <> '') OR (role IN ('admin', 'librarian'))),
  CONSTRAINT chk_users_active_bool
    CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. categories: subject classification for books
-- ----------------------------------------------------------------------------
CREATE TABLE categories (
  category_id   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_name VARCHAR(100)    NOT NULL,
  description   TEXT            NULL,
  PRIMARY KEY (category_id),
  UNIQUE KEY uq_categories_name (category_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. authors: book authors
-- ----------------------------------------------------------------------------
CREATE TABLE authors (
  author_id   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  author_name VARCHAR(160)    NOT NULL,
  PRIMARY KEY (author_id),
  KEY idx_authors_name (author_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. books: bibliographic titles
-- ----------------------------------------------------------------------------
CREATE TABLE books (
  book_id          BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT,
  isbn             VARCHAR(17)       NOT NULL,
  title            VARCHAR(255)      NOT NULL,
  publisher        VARCHAR(160)      NULL,
  publication_year SMALLINT UNSIGNED NULL,
  category_id      BIGINT UNSIGNED   NOT NULL,
  description      TEXT              NULL,
  is_archived      TINYINT(1)        NOT NULL DEFAULT 0,
  created_at       TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (book_id),
  UNIQUE KEY uq_books_isbn (isbn),
  KEY idx_books_title (title),
  KEY idx_books_category_archived (category_id, is_archived),
  CONSTRAINT fk_books_category
    FOREIGN KEY (category_id) REFERENCES categories (category_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_books_archived_bool
    CHECK (is_archived IN (0, 1)),
  CONSTRAINT chk_books_pub_year
    CHECK (publication_year IS NULL OR (publication_year >= 1450 AND publication_year <= 2100))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. book_authors: M:N resolution between books and authors
-- ----------------------------------------------------------------------------
CREATE TABLE book_authors (
  book_id   BIGINT UNSIGNED NOT NULL,
  author_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (book_id, author_id),
  KEY idx_book_authors_author (author_id),
  CONSTRAINT fk_book_authors_book
    FOREIGN KEY (book_id) REFERENCES books (book_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_book_authors_author
    FOREIGN KEY (author_id) REFERENCES authors (author_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. book_copies: individual physical copies tracked by accession number
-- ----------------------------------------------------------------------------
CREATE TABLE book_copies (
  copy_id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  book_id          BIGINT UNSIGNED NOT NULL,
  accession_number VARCHAR(50)     NOT NULL,
  status           ENUM('available', 'issued', 'maintenance', 'lost') NOT NULL DEFAULT 'available',
  created_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (copy_id),
  UNIQUE KEY uq_book_copies_accession (accession_number),
  KEY idx_book_copies_book_status (book_id, status),
  CONSTRAINT fk_book_copies_book
    FOREIGN KEY (book_id) REFERENCES books (book_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. loans: circulation records (one active loan per copy enforced via active_copy_id)
-- ----------------------------------------------------------------------------
CREATE TABLE loans (
  loan_id        BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  copy_id        BIGINT UNSIGNED  NOT NULL,
  member_id      BIGINT UNSIGNED  NOT NULL,
  issued_by      BIGINT UNSIGNED  NOT NULL,
  issue_date     DATE             NOT NULL,
  due_date       DATE             NOT NULL,
  returned_at    DATETIME         NULL,
  renewal_count  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  active_copy_id BIGINT UNSIGNED  GENERATED ALWAYS AS (
    CASE WHEN returned_at IS NULL THEN copy_id ELSE NULL END
  ) VIRTUAL,
  PRIMARY KEY (loan_id),
  UNIQUE KEY uq_loans_active_copy (active_copy_id),
  KEY idx_loans_member_issue (member_id, issue_date),
  KEY idx_loans_copy_issue (copy_id, issue_date),
  KEY idx_loans_issue_date (issue_date),
  KEY idx_loans_returned_due (returned_at, due_date),
  CONSTRAINT fk_loans_copy
    FOREIGN KEY (copy_id) REFERENCES book_copies (copy_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_loans_member
    FOREIGN KEY (member_id) REFERENCES users (user_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_loans_issued_by
    FOREIGN KEY (issued_by) REFERENCES users (user_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_loans_due_after_issue
    CHECK (due_date >= issue_date),
  CONSTRAINT chk_loans_return_after_issue
    CHECK (returned_at IS NULL OR returned_at >= CAST(issue_date AS DATETIME)),
  CONSTRAINT chk_loans_renewal_limit
    CHECK (renewal_count <= 2)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. visits: library check-in/check-out records (one open visit per member)
-- ----------------------------------------------------------------------------
CREATE TABLE visits (
  visit_id       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  member_id      BIGINT UNSIGNED NOT NULL,
  check_in       DATETIME        NOT NULL,
  check_out      DATETIME        NULL,
  open_member_id BIGINT UNSIGNED GENERATED ALWAYS AS (
    CASE WHEN check_out IS NULL THEN member_id ELSE NULL END
  ) VIRTUAL,
  PRIMARY KEY (visit_id),
  UNIQUE KEY uq_visits_open_member (open_member_id),
  KEY idx_visits_member_checkin (member_id, check_in),
  KEY idx_visits_checkin (check_in),
  CONSTRAINT fk_visits_member
    FOREIGN KEY (member_id) REFERENCES users (user_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_visits_checkout_after_checkin
    CHECK (check_out IS NULL OR check_out >= check_in)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
