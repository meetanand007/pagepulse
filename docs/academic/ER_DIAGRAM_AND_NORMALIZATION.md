# PagePulse — ER Diagram, Normalization & Data Dictionary

## 1. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    CATEGORIES ||--o{ BOOKS : "classifies (1:N)"
    BOOKS ||--o{ BOOK_AUTHORS : "written_by (1:N)"
    AUTHORS ||--o{ BOOK_AUTHORS : "authors (1:N)"
    BOOKS ||--o{ BOOK_COPIES : "has_physical (1:N)"
    BOOK_COPIES ||--o{ LOANS : "circulates_via (1:N)"
    USERS ||--o{ LOANS : "borrows member_id (1:N)"
    USERS ||--o{ LOANS : "issues issued_by (1:N)"
    USERS ||--o{ VISITS : "logs_visit (1:N)"

    USERS {
        BIGINT_UNSIGNED user_id PK
        VARCHAR_120 full_name
        VARCHAR_254 email UK
        VARCHAR_255 password_hash
        VARCHAR_30 student_id UK
        VARCHAR_100 department
        ENUM role "admin|librarian|student"
        TINYINT_1 is_active
        TIMESTAMP created_at
    }

    CATEGORIES {
        BIGINT_UNSIGNED category_id PK
        VARCHAR_100 category_name UK
        TEXT description
    }

    AUTHORS {
        BIGINT_UNSIGNED author_id PK
        VARCHAR_160 author_name
    }

    BOOKS {
        BIGINT_UNSIGNED book_id PK
        VARCHAR_17 isbn UK
        VARCHAR_255 title
        VARCHAR_160 publisher
        SMALLINT_UNSIGNED publication_year
        BIGINT_UNSIGNED category_id FK
        TEXT description
        TINYINT_1 is_archived
        TIMESTAMP created_at
    }

    BOOK_AUTHORS {
        BIGINT_UNSIGNED book_id PK,FK
        BIGINT_UNSIGNED author_id PK,FK
    }

    BOOK_COPIES {
        BIGINT_UNSIGNED copy_id PK
        BIGINT_UNSIGNED book_id FK
        VARCHAR_50 accession_number UK
        ENUM status "available|issued|maintenance|lost"
        TIMESTAMP created_at
    }

    LOANS {
        BIGINT_UNSIGNED loan_id PK
        BIGINT_UNSIGNED copy_id FK
        BIGINT_UNSIGNED member_id FK
        BIGINT_UNSIGNED issued_by FK
        DATE issue_date
        DATE due_date
        DATETIME returned_at
        TINYINT_UNSIGNED renewal_count
        BIGINT_UNSIGNED active_copy_id UK "VIRTUAL GENERATED"
    }

    VISITS {
        BIGINT_UNSIGNED visit_id PK
        BIGINT_UNSIGNED member_id FK
        DATETIME check_in
        DATETIME check_out
        BIGINT_UNSIGNED open_member_id UK "VIRTUAL GENERATED"
    }
```

---

## 2. Data Dictionary (8 Core Tables, InnoDB, `utf8mb4_unicode_ci`)

### `users`
| Column | Type | Null | Default | Constraints / Purpose |
|---|---|---|---|---|
| `user_id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | Primary Key |
| `full_name` | `VARCHAR(120)` | NO | — | Account display name |
| `email` | `VARCHAR(254)` | NO | — | `UNIQUE` (`uq_users_email`), login identifier |
| `password_hash` | `VARCHAR(255)` | NO | — | `bcryptjs` hash (never returned via API) |
| `student_id` | `VARCHAR(30)` | YES | `NULL` | `UNIQUE` (`uq_users_student_id`); required when `role='student'` via `chk_users_student_id` |
| `department` | `VARCHAR(100)` | YES | `NULL` | Academic department |
| `role` | `ENUM('admin','librarian','student')` | NO | `'student'` | RBAC role |
| `is_active` | `TINYINT(1)` | NO | `1` | `CHECK (is_active IN (0, 1))`; soft deactivation |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | Registration timestamp |

### `categories`
| Column | Type | Null | Default | Constraints / Purpose |
|---|---|---|---|---|
| `category_id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | Primary Key |
| `category_name` | `VARCHAR(100)` | NO | — | `UNIQUE` (`uq_categories_name`) |
| `description` | `TEXT` | YES | `NULL` | Category overview |

### `authors`
| Column | Type | Null | Default | Constraints / Purpose |
|---|---|---|---|---|
| `author_id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | Primary Key |
| `author_name` | `VARCHAR(160)` | NO | — | Indexed via `idx_authors_name` |

### `books`
| Column | Type | Null | Default | Constraints / Purpose |
|---|---|---|---|---|
| `book_id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | Primary Key |
| `isbn` | `VARCHAR(17)` | NO | — | `UNIQUE` (`uq_books_isbn`) |
| `title` | `VARCHAR(255)` | NO | — | Indexed via `idx_books_title` |
| `publisher` | `VARCHAR(160)` | YES | `NULL` | Publisher name |
| `publication_year` | `SMALLINT UNSIGNED` | YES | `NULL` | `CHECK (publication_year IS NULL OR (publication_year >= 1450 AND publication_year <= 2100))` |
| `category_id` | `BIGINT UNSIGNED` | NO | — | FK -> `categories(category_id)` (`RESTRICT`) |
| `description` | `TEXT` | YES | `NULL` | Synopsis |
| `is_archived` | `TINYINT(1)` | NO | `0` | `CHECK (is_archived IN (0, 1))`; soft archive preserving history |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | Creation timestamp |

### `book_authors`
| Column | Type | Null | Default | Constraints / Purpose |
|---|---|---|---|---|
| `book_id` | `BIGINT UNSIGNED` | NO | — | Composite PK, FK -> `books(book_id)` (`RESTRICT`) |
| `author_id` | `BIGINT UNSIGNED` | NO | — | Composite PK, FK -> `authors(author_id)` (`RESTRICT`) |

### `book_copies`
| Column | Type | Null | Default | Constraints / Purpose |
|---|---|---|---|---|
| `copy_id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | Primary Key |
| `book_id` | `BIGINT UNSIGNED` | NO | — | FK -> `books(book_id)` (`RESTRICT`) |
| `accession_number` | `VARCHAR(50)` | NO | — | `UNIQUE` (`uq_book_copies_accession`) |
| `status` | `ENUM('available','issued','maintenance','lost')` | NO | `'available'` | Physical copy circulation state |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | Creation timestamp |

### `loans`
| Column | Type | Null | Default | Constraints / Purpose |
|---|---|---|---|---|
| `loan_id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | Primary Key |
| `copy_id` | `BIGINT UNSIGNED` | NO | — | FK -> `book_copies(copy_id)` (`RESTRICT`) |
| `member_id` | `BIGINT UNSIGNED` | NO | — | FK -> `users(user_id)` (`RESTRICT`) borrower |
| `issued_by` | `BIGINT UNSIGNED` | NO | — | FK -> `users(user_id)` (`RESTRICT`) staff |
| `issue_date` | `DATE` | NO | — | Issue calendar date (`+05:30`) |
| `due_date` | `DATE` | NO | — | `CHECK (due_date >= issue_date)` |
| `returned_at` | `DATETIME` | YES | `NULL` | `CHECK (returned_at IS NULL OR returned_at >= CAST(issue_date AS DATETIME))` |
| `renewal_count` | `TINYINT UNSIGNED` | NO | `0` | `CHECK (renewal_count <= 2)` |
| `active_copy_id` | `BIGINT UNSIGNED` | YES | `VIRTUAL GENERATED` | `CASE WHEN returned_at IS NULL THEN copy_id ELSE NULL END`; `UNIQUE` (`uq_loans_active_copy`) enforces 1 active loan per copy |

### `visits`
| Column | Type | Null | Default | Constraints / Purpose |
|---|---|---|---|---|
| `visit_id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | Primary Key |
| `member_id` | `BIGINT UNSIGNED` | NO | — | FK -> `users(user_id)` (`RESTRICT`) |
| `check_in` | `DATETIME` | NO | — | Check-in timestamp (`+05:30`) |
| `check_out` | `DATETIME` | YES | `NULL` | `CHECK (check_out IS NULL OR check_out >= check_in)` |
| `open_member_id` | `BIGINT UNSIGNED` | YES | `VIRTUAL GENERATED` | `CASE WHEN check_out IS NULL THEN member_id ELSE NULL END`; `UNIQUE` (`uq_visits_open_member`) enforces 1 open visit per member |

---

## 3. Normalization Walkthrough (UNF -> 1NF -> 2NF -> 3NF)

### Unnormalized Form (UNF)
Suppose a library spreadsheet stores each circulation entry as a single flat record:
`LibraryRegister(loan_id, isbn, title, authors_list, category_name, category_desc, copy_accession_numbers, copy_status, student_id, member_name, member_email, department, issued_by_name, issue_date, due_date, returned_at, visit_times)`
Problems: repeating groups (`authors_list`, `copy_accession_numbers`, `visit_times`), insertion/update/deletion anomalies (e.g., updating a category description across 100 rows or losing book metadata if the last loan is removed).

### First Normal Form (1NF)
- Eliminate repeating groups and enforce atomic attributes.
- Separate physical copies into `book_copies`, visit events into `visits`, and author links into `book_authors` instead of comma-separated strings.
- Result: Every cell contains a single atomic value and every table has a primary key.

### Second Normal Form (2NF)
- Eliminate partial dependencies on composite primary keys.
- In `book_authors(book_id, author_id)`, the composite PK has zero non-key attributes.
- Title/ISBN/publisher depend only on `book_id` (stored in `books`), and `author_name` depends only on `author_id` (stored in `authors`), preventing partial dependencies.

### Third Normal Form (3NF)
- Eliminate transitive dependencies among non-key attributes:
  - `books`: `book_id -> category_id`, and `category_id -> {category_name, description}` is isolated in `categories`.
  - `book_copies`: `copy_id -> {book_id, accession_number, status}` isolates physical copy attributes from bibliographic attributes in `books`.
  - `loans`: `loan_id -> {copy_id, member_id, issued_by, issue_date, due_date, returned_at, renewal_count}` references `users` and `book_copies` by surrogate PKs without duplicating borrower names or book titles.
  - `users`: `user_id -> {full_name, email, password_hash, student_id, department, role, is_active, created_at}` (note: `email` and `student_id` are candidate keys enforced via `UNIQUE`).
- **Intentional Derived Operational Columns:** `loans.active_copy_id` and `visits.open_member_id` are deterministic `VIRTUAL` generated columns computed strictly from `(returned_at, copy_id)` and `(check_out, member_id)` to enforce conditional uniqueness in MySQL 8 without update anomalies. `book_copies.status` is maintained alongside `loans` inside ACID transactions (`SELECT ... FOR UPDATE`) to support fast circulation availability checks and non-loan states (`maintenance`, `lost`).

---

## 4. Views & Indexes Rationale

- **8 Views (`database/views.sql`):**
  - `v_book_availability`: pre-aggregates `book_authors` and `book_copies` in separate subqueries so M:N author links never multiply physical copy counts.
  - `v_active_loans` & `v_overdue_loans`: centralize active (`returned_at IS NULL`) and overdue (`due_date < CURDATE()`) join logic.
  - `v_monthly_borrowing`, `v_popular_books`, `v_category_borrowing`, `v_peak_visiting_hours`, `v_member_activity`: standardize analytics grain and archived-book rules (`total_titles` & `total_loans` exclude `is_archived = 1`; `total_copies` includes all physical copies).
- **Key Indexes:**
  - `idx_loans_returned_due(returned_at, due_date)`: `EXPLAIN` confirms `type = range` (`Using index condition`) for overdue loan scans.
  - `idx_books_category_archived(category_id, is_archived)`: `EXPLAIN` confirms `type = ref` for active catalogue filtering.
  - `idx_loans_issue_date(issue_date)` and `idx_visits_checkin(check_in)`: accelerate date-range analytics and peak-hour grouping.

---

## 5. Transaction & Row-Locking Walkthrough

### Issue (`POST /api/v1/loans`)
1. Pool connection sets `SET time_zone = '+05:30'`.
2. `START TRANSACTION`.
3. Lock borrower row (`SELECT ... FROM users WHERE user_id = ? FOR UPDATE`) to serialize concurrent borrows by the same student (`role = 'student'`, `is_active = 1`).
4. Lock borrower's active loans (`SELECT ... FROM loans WHERE member_id = ? AND returned_at IS NULL FOR UPDATE`) to block if overdue (`due_date < CURDATE()`) or `>= 3` active loans.
5. Lock copy + book (`SELECT ... FROM book_copies bc JOIN books b ... WHERE bc.copy_id = ? FOR UPDATE`) to verify `is_archived = 0` and `status = 'available'`.
6. `INSERT INTO loans` (`due_date = DATE_ADD(CURDATE(), INTERVAL 14 DAY)`) and `UPDATE book_copies SET status = 'issued'`.
7. `COMMIT` (or `ROLLBACK` on any error).

### Return (`POST /api/v1/loans/:id/return`) & Staff Renew (`POST /api/v1/loans/:id/renew`)
- Both acquire `FOR UPDATE` row locks on the loan, copy/member rows before validating `returned_at IS NULL`, `renewal_count < 2`, and non-overdue eligibility, updating atomically within a single transaction.
