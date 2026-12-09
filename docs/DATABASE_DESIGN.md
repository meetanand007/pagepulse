# Database Design Specification

## 1. Database

- Database name: `pagepulse`
- Character set / Collation: `utf8mb4` / `utf8mb4_unicode_ci`
- Engine: `InnoDB`
- SQL dialect: MySQL 8 (`8.0.46+`)
- IDs: `BIGINT UNSIGNED AUTO_INCREMENT`
- Use parameterized SQL through `mysql2/promise`
- Schema is normalized to 3NF, with intentional derived operational columns documented.

## 2. Core tables (8 tables)

### `users`
Purpose: admin, librarian, and student accounts.
- `user_id` `BIGINT UNSIGNED` PK `AUTO_INCREMENT`
- `full_name` `VARCHAR(120)` `NOT NULL`
- `email` `VARCHAR(254)` `NOT NULL` `UNIQUE`
- `password_hash` `VARCHAR(255)` `NOT NULL`
- `student_id` `VARCHAR(30)` `NULL` `UNIQUE`
- `department` `VARCHAR(100)` `NULL`
- `role` `ENUM('admin','librarian','student')` `NOT NULL DEFAULT 'student'`
- `is_active` `TINYINT(1)` `NOT NULL DEFAULT 1`
- `created_at` `TIMESTAMP` `NOT NULL DEFAULT CURRENT_TIMESTAMP`

Constraints:
- `chk_users_student_id`: `(role = 'student' AND student_id IS NOT NULL) OR (role IN ('admin', 'librarian'))`
- `chk_users_active_bool`: `is_active IN (0, 1)`

### `categories`
- `category_id` `BIGINT UNSIGNED` PK `AUTO_INCREMENT`
- `category_name` `VARCHAR(100)` `NOT NULL` `UNIQUE`
- `description` `TEXT` `NULL`

### `authors`
- `author_id` `BIGINT UNSIGNED` PK `AUTO_INCREMENT`
- `author_name` `VARCHAR(160)` `NOT NULL`

### `books`
- `book_id` `BIGINT UNSIGNED` PK `AUTO_INCREMENT`
- `isbn` `VARCHAR(17)` `NOT NULL` `UNIQUE`
- `title` `VARCHAR(255)` `NOT NULL`
- `publisher` `VARCHAR(160)` `NULL`
- `publication_year` `SMALLINT UNSIGNED` `NULL`
- `category_id` `BIGINT UNSIGNED` `NOT NULL` FK → `categories(category_id)` (`ON DELETE RESTRICT ON UPDATE RESTRICT`)
- `description` `TEXT` `NULL`
- `is_archived` `TINYINT(1)` `NOT NULL DEFAULT 0`
- `created_at` `TIMESTAMP` `NOT NULL DEFAULT CURRENT_TIMESTAMP`

Constraints:
- `chk_books_archived_bool`: `is_archived IN (0, 1)`

### `book_authors`
- `book_id` `BIGINT UNSIGNED` `NOT NULL` FK → `books(book_id)` (`ON DELETE RESTRICT ON UPDATE RESTRICT`)
- `author_id` `BIGINT UNSIGNED` `NOT NULL` FK → `authors(author_id)` (`ON DELETE RESTRICT ON UPDATE RESTRICT`)
- PK (`book_id`, `author_id`)

Resolves the many-to-many relationship between book titles and authors.

### `book_copies`
- `copy_id` `BIGINT UNSIGNED` PK `AUTO_INCREMENT`
- `book_id` `BIGINT UNSIGNED` `NOT NULL` FK → `books(book_id)` (`ON DELETE RESTRICT ON UPDATE RESTRICT`)
- `accession_number` `VARCHAR(50)` `NOT NULL` `UNIQUE`
- `status` `ENUM('available','issued','maintenance','lost')` `NOT NULL DEFAULT 'available'`
- `created_at` `TIMESTAMP` `NOT NULL DEFAULT CURRENT_TIMESTAMP`

### `loans`
- `loan_id` `BIGINT UNSIGNED` PK `AUTO_INCREMENT`
- `copy_id` `BIGINT UNSIGNED` `NOT NULL` FK → `book_copies(copy_id)` (`ON DELETE RESTRICT ON UPDATE RESTRICT`)
- `member_id` `BIGINT UNSIGNED` `NOT NULL` FK → `users(user_id)` (`ON DELETE RESTRICT ON UPDATE RESTRICT`)
- `issued_by` `BIGINT UNSIGNED` `NOT NULL` FK → `users(user_id)` (`ON DELETE RESTRICT ON UPDATE RESTRICT`)
- `issue_date` `DATE` `NOT NULL`
- `due_date` `DATE` `NOT NULL`
- `returned_at` `DATETIME` `NULL`
- `renewal_count` `TINYINT UNSIGNED` `NOT NULL DEFAULT 0`
- `active_copy_id` `BIGINT UNSIGNED` `GENERATED ALWAYS AS (CASE WHEN returned_at IS NULL THEN copy_id ELSE NULL END) VIRTUAL` `UNIQUE`

Constraints:
- `chk_loans_due_after_issue`: `due_date >= issue_date`
- `chk_loans_return_after_issue`: `returned_at IS NULL OR returned_at >= CAST(issue_date AS DATETIME)`
- `chk_loans_renewal_limit`: `renewal_count <= 2`
- `uq_loans_active_copy`: `UNIQUE (active_copy_id)` — guarantees at most one active loan per physical copy in MySQL 8 (since MySQL ignores `NULL` duplicates in `UNIQUE` indexes).

### `visits`
- `visit_id` `BIGINT UNSIGNED` PK `AUTO_INCREMENT`
- `member_id` `BIGINT UNSIGNED` `NOT NULL` FK → `users(user_id)` (`ON DELETE RESTRICT ON UPDATE RESTRICT`)
- `check_in` `DATETIME` `NOT NULL`
- `check_out` `DATETIME` `NULL`
- `open_member_id` `BIGINT UNSIGNED` `GENERATED ALWAYS AS (CASE WHEN check_out IS NULL THEN member_id ELSE NULL END) VIRTUAL` `UNIQUE`

Constraints:
- `chk_visits_checkout_after_checkin`: `check_out IS NULL OR check_out >= check_in`
- `uq_visits_open_member`: `UNIQUE (open_member_id)` — guarantees at most one open (un-checked-out) visit per member.

## 3. Relationships

- `categories` 1:N `books`
- `books` M:N `authors` through `book_authors`
- `books` 1:N `book_copies`
- `book_copies` 1:N `loans` over time
- `users` 1:N `loans` as borrower (`member_id`)
- `users` 1:N `loans` as issuing staff (`issued_by`)
- `users` 1:N `visits`

## 4. Referential actions

- All foreign keys use `ON DELETE RESTRICT ON UPDATE RESTRICT` to preserve historical circulation and visit records.
- Deactivate users (`is_active = 0`) instead of deleting them.
- Archive books (`is_archived = 1`) instead of hard-deleting titles that have copies or loan history.
- Category deletion is permitted for `admin` only when zero books reference the category.

## 5. Indexes and rationale

- `users(email)` UNIQUE — fast login lookup and email uniqueness.
- `users(student_id)` UNIQUE — fast student ID search and uniqueness.
- `users(role, is_active)` — member/staff directory filtering.
- `books(isbn)` UNIQUE — ISBN lookup and uniqueness.
- `books(title)` — title prefix search and sorting.
- `books(category_id, is_archived)` — catalogue filtering by category and active status.
- `book_copies(accession_number)` UNIQUE — circulation desk copy lookup.
- `book_copies(book_id, status)` — book availability aggregation and available-copy lookup.
- `book_authors(author_id)` — author-to-books reverse lookup.
- `loans(active_copy_id)` UNIQUE — prevents duplicate active loans per copy.
- `loans(member_id, issue_date)` — member loan history and active loan cap checks.
- `loans(copy_id, issue_date)` — copy circulation history.
- `loans(issue_date)` — dashboard date-range borrowing trend queries.
- `loans(returned_at, due_date)` — active (`returned_at IS NULL`) and overdue (`returned_at IS NULL AND due_date < CURDATE()`) queries.
- `visits(open_member_id)` UNIQUE — prevents duplicate open visits per member.
- `visits(member_id, check_in)` — member visit history.
- `visits(check_in)` — date-range visit counts and peak visiting hour queries.

## 6. Normalization notes

- **1NF:** All attributes are atomic; no repeating author lists or copy lists in a single column.
- **2NF:** `book_authors` has composite PK `(book_id, author_id)` with no partial dependencies; book and author attributes reside in their own entity tables.
- **3NF:** `category_name`/`description` live in `categories`, not `books`; `author_name` lives in `authors`; physical `accession_number`/`status` live in `book_copies`.
- **Derived operational columns:** `loans.active_copy_id` and `visits.open_member_id` are `VIRTUAL` generated columns used solely to enforce partial uniqueness in MySQL 8; they do not introduce update anomalies. `book_copies.status` is maintained transactionally alongside `loans` for fast circulation checks and copy-state tracking (`maintenance`, `lost`).

## 7. Academic deliverables

- Mermaid ER diagram (Milestone 8).
- Data dictionary.
- Functional dependency explanation.
- UNF → 1NF → 2NF → 3NF walkthrough.
- MySQL DDL (`database/schema.sql`), Views (`database/views.sql`), Seed (`database/seed.sql`).
- At least 20 SQL demonstration queries.
- Transaction walkthrough for issue, return, and renew.
- Screenshot or output evidence from MySQL Workbench.
